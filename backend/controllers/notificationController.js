const Notification = require('../models/Notification');
const HostelAllocation = require('../models/HostelAllocation');
const TransportRegistration = require('../models/TransportRegistration');

// Position-scoped audience policy for staff notification feeds.
//
// Staff positions are institutional, so a staff user only ever receives:
//   - individual (targetUser) notifications,
//   - global university announcements,
//   - role-wide broadcasts whose position-less rows belong to a category the
//     position actually owns, plus broadcasts explicitly targeting the exact
//     position.
// Roles absent from this map (or staff with no position) keep the original
// behaviour of receiving every position-less role-wide broadcast.
const STAFF_POSITION_CATEGORIES = {
    'Placement Officer': ['placement'],
    'Transport Manager': ['transport', 'placement'],
    'Hostel Warden': ['hostel'],
    'Finance Officer': ['finance'],
    'Librarian': ['library'],
    'Examination Officer': ['exam'],
    'Registrar': ['registrar'],
    'Administrative Officer': ['adminofficer', 'hostel', 'finance'],
    'Security Officer': ['security'],
    'IT Administrator': ['it']
};

// Build the Mongo conditions that match the position-less role-broadcast
// categories a given staff circle is allowed to receive. Categories map to the
// module that produced a notification (`source`, hostel-only exposure, transport
// route targeting) or 'general' for unsourced core academic/administrative
// broadcasts (calendar, exams, results, registrar, finance reminders).
const staffCategoryCondition = (allowed) => {
    const or = allowed.map(cat => {
        if (cat === 'general') {
            return {
                source: { $exists: false },
                hostelOnly: { $ne: true },
                targetRoute: { $exists: false }
            };
        }
        if (cat === 'hostel') {
            return { $or: [{ source: 'hostel' }, { hostelOnly: true }] };
        }
        if (cat === 'transport') {
            return { $or: [{ source: 'transport' }, { targetRoute: { $exists: true } }] };
        }
        return { source: cat };
    });
    return { $or: or };
};

// @desc    Create a new notification
// @route   POST /api/notifications
// @access  Private/Admin
const createNotification = async (req, res) => {
    const { title, message, targetRole, targetDivision, targetPosition, targetDepartment, targetUser } = req.body;

    if (!title || !message || !targetRole) {
        res.status(400);
        throw new Error('Please provide title, message, and target role');
    }

    const notification = await Notification.create({
        title,
        message,
        targetRole,
        targetDivision,
        targetPosition,
        targetDepartment,
        targetUser,
        createdBy: req.user._id
    });

    res.status(201).json(notification);
};

// @desc    Get notifications for the authenticated user
// @route   GET /api/notifications/:role
// @access  Private
// Filtering is derived from the authenticated user's identity (req.user) —
// the :role path param is ignored for authorization. A notification is
// visible only when at least one of its intended recipient scopes matches the
// logged-in user:
//   - individual (targetUser)
//   - global announcement (targetRole 'all')
//   - role-wide broadcast (targetRole matches + no position/dept/division
//     restriction) OR
//   - scoped broadcast where position/department/division all match
const getNotificationsByRole = async (req, res) => {
    const user = req.user;

    const ors = [];

    // 1. Individual notifications
    ors.push({ targetUser: user._id });

    // 2. Global university announcements — visible to staff only if truly global or matching staff category
    const staffPolicy = user.role === 'staff' && user.staffPosition
        ? STAFF_POSITION_CATEGORIES[user.staffPosition]
        : null;

    if (user.role === 'staff' && staffPolicy) {
        ors.push({
            targetRole: 'all',
            hostelOnly: { $ne: true },
            targetUser: { $exists: false },
            $or: [
                { source: { $exists: false } },
                { source: { $in: ['general', 'admin', 'announcement', 'calendar', ...staffPolicy] } }
            ]
        });
    } else {
        ors.push({ targetRole: 'all', hostelOnly: { $ne: true }, targetUser: { $exists: false } });
    }

    // 3. Role/broadcast notifications scoped by position, department and division.
    //    Staff positions are position-scoped: a position-less role-wide broadcast
    //    (e.g. a transport announcement, a placement broadcast) is only delivered
    //    to a staff circle if that circle owns the module the notification came
    //    from. Assignments explicitly targeting the user's exact position (or
    //    faculty position) are always delivered.
    const scopeClauses = [{
        $or: [
            // Position-less role-wide broadcasts, category-restricted for
            // module-scoped staff circles.
            ...(staffPolicy
                ? [{ targetPosition: { $exists: false }, ...staffCategoryCondition(staffPolicy) }]
                : [{ targetPosition: { $exists: false } }]),
            ...(user.facultyPosition ? [{ targetPosition: user.facultyPosition }] : []),
            ...(user.staffPosition ? [{ targetPosition: user.staffPosition }] : [])
        ]
    }];
    const userDept = user.department || user.staffDepartment || user.adminDepartment;
    // Department scoping is honoured for students and faculty (staff positions
    // are institutional and are isolated purely by staffPosition).
    if (user.role === 'student' || user.role === 'faculty') {
        if (userDept) {
            scopeClauses.push({
                $or: [
                    { targetDepartment: { $exists: false } },
                    { targetDepartment: userDept }
                ]
            });
        } else {
            // User belongs to no department: only department-less broadcasts apply.
            scopeClauses.push({ targetDepartment: { $exists: false } });
        }
    }
    if (user.role === 'student' && user.division) {
        scopeClauses.push({
            $or: [
                { targetDivision: { $exists: false } },
                { targetDivision: user.division }
            ]
        });
    } else if (user.role === 'student') {
        // Division-less students never receive division-targeted broadcasts.
        scopeClauses.push({ targetDivision: { $exists: false } });
    }

    // Transport route targeting: a broadcast restricted to a specific route is
    // only visible to users who hold an approved/active registration on it.
    const formers = await TransportRegistration.find({
        user: user._id,
        status: { $in: ['Approved', 'Active'] }
    }).select('route').lean();
    const userRouteIds = formers.map(r => String(r.route));
    scopeClauses.push({
        $or: [
            { targetRoute: { $exists: false } },
            ...(userRouteIds.length > 0
                ? [{ targetRoute: { $in: userRouteIds } }]
                : [])
        ]
    });

    ors.push({
        targetRole: user.role,
        hostelOnly: { $ne: true },
        targetUser: { $exists: false },
        $and: scopeClauses
    });

    let query = { $or: ors };

    // Hostel-only announcements are delivered only to hostelites housed on the target floor
    if (user.role === 'student') {
        const allocation = await HostelAllocation.findOne({ student: user._id, isActive: true }).lean();
        if (allocation) {
            const floorMatch = { floorIds: allocation.floor };
            query.$or.push({ targetRole: 'student', hostelOnly: true, ...floorMatch });
            query.$or.push({ targetRole: 'all', hostelOnly: true, ...floorMatch });
        }
    }

    // Exclude notifications dismissed by the current user
    query.dismissedBy = { $ne: user._id };

    const notifications = await Notification.find(query).sort({ createdAt: -1 }).populate('createdBy', 'name email');

    res.json(notifications);
};

// @desc    Get all notifications (admin only)
// @route   GET /api/notifications
// @access  Private/Admin
const getAllNotifications = async (req, res) => {
    const notifications = await Notification.find()
        .sort({ createdAt: -1 })
        .populate('createdBy', 'name email');

    res.json(notifications);
};

// @desc    Delete a notification
// @route   DELETE /api/notifications/:id
// @access  Private/Admin
const deleteNotification = async (req, res) => {
    const notification = await Notification.findById(req.params.id);

    if (!notification) {
        res.status(404);
        throw new Error('Notification not found');
    }

    await notification.deleteOne();
    res.json({ message: 'Notification removed' });
};

// @desc    Get notifications sent by the current user
// @route   GET /api/notifications/sent
// @access  Private
const getSentNotifications = async (req, res) => {
    try {
        const notifications = await Notification.find({ createdBy: req.user._id })
            .sort({ createdAt: -1 })
            .populate('createdBy', 'name email');
        res.json(notifications);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching sent notifications' });
    }
};

// @desc    Dismiss a notification (hide for current user)
// @route   PUT /api/notifications/:id/dismiss
// @access  Private
const dismissNotification = async (req, res) => {
    try {
        const notification = await Notification.findById(req.params.id);

        if (!notification) {
            return res.status(404).json({ message: 'Notification not found' });
        }

        // Add user to dismissedBy array if not already there
        if (!notification.dismissedBy.includes(req.user._id)) {
            notification.dismissedBy.push(req.user._id);
            await notification.save();
        }

        res.json({ message: 'Notification dismissed' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Delete all global notifications/announcements (admin only)
// @route   DELETE /api/notifications
// @access  Private/Admin
const deleteAllNotifications = async (req, res) => {
    try {
        const result = await Notification.deleteMany({ targetUser: { $exists: false } });
        res.json({ message: `Successfully deleted all ${result.deletedCount} global announcements` });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    createNotification,
    getNotificationsByRole,
    getSentNotifications,
    getAllNotifications,
    deleteNotification,
    dismissNotification,
    deleteAllNotifications
};
