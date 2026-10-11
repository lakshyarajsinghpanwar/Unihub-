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
// categories a given staff circle is allowed to receive.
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

// Build the visibility query for the authenticated user.
// Returns notifications the user is allowed to see (same logic as getNotificationsByRole).
const buildVisibilityQuery = async (user) => {
    const ors = [];

    // 1. Individual notifications
    ors.push({ targetUser: user._id });

    // 2. Global university announcements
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
    const scopeClauses = [{
        $or: [
            ...(staffPolicy
                ? [{ targetPosition: { $exists: false }, ...staffCategoryCondition(staffPolicy) }]
                : [{ targetPosition: { $exists: false } }]),
            ...(user.facultyPosition ? [{ targetPosition: user.facultyPosition }] : []),
            ...(user.staffPosition ? [{ targetPosition: user.staffPosition }] : [])
        ]
    }];
    const userDept = user.department || user.staffDepartment || user.adminDepartment;
    if (user.role === 'student' || user.role === 'faculty') {
        if (userDept) {
            scopeClauses.push({
                $or: [
                    { targetDepartment: { $exists: false } },
                    { targetDepartment: userDept }
                ]
            });
        } else {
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
        scopeClauses.push({ targetDivision: { $exists: false } });
    }

    // Transport route targeting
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

    // Hostel-only announcements
    if (user.role === 'student') {
        const allocation = await HostelAllocation.findOne({ student: user._id, isActive: true }).lean();
        if (allocation) {
            const floorMatch = { floorIds: allocation.floor };
            query.$or.push({ targetRole: 'student', hostelOnly: true, ...floorMatch });
            query.$or.push({ targetRole: 'all', hostelOnly: true, ...floorMatch });
        }
    }

    // Exclude dismissed notifications
    query.dismissedBy = { $ne: user._id };

    return query;
};

// @desc    Create a new notification
// @route   POST /api/notifications
// @access  Private/Admin or Faculty
const createNotification = async (req, res) => {
    const { 
        title, message, targetRole, targetDivision, targetPosition, 
        targetDepartment, targetUser, source, actionUrl, actionLabel, 
        targetType, targetId 
    } = req.body;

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
        source: source || 'general',
        actionUrl,
        actionLabel,
        targetType,
        targetId,
        createdBy: req.user._id
    });

    const io = req.app.get('io');
    if (io) {
        io.emit('new_notification', notification);
    }

    res.status(201).json(notification);
};

// @desc    Get notifications for the authenticated user (with isRead computed)
// @route   GET /api/notifications/:role
// @access  Private
const getNotificationsByRole = async (req, res) => {
    const user = req.user;
    const query = await buildVisibilityQuery(user);

    const notifications = await Notification.find(query)
        .sort({ createdAt: -1 })
        .populate('createdBy', 'name email');

    // Attach per-user isRead computed field
    const userId = String(user._id);
    const result = notifications.map(n => {
        const obj = n.toObject();
        obj.isRead = n.readBy ? n.readBy.some(id => String(id) === userId) : false;
        return obj;
    });

    res.json(result);
};

// @desc    Get unread notification count for the authenticated user
// @route   GET /api/notifications/unread-count
// @access  Private
const getUnreadCount = async (req, res) => {
    const user = req.user;
    const query = await buildVisibilityQuery(user);

    // Add filter: not read by this user
    const unreadQuery = {
        ...query,
        readBy: { $ne: user._id }
    };

    const count = await Notification.countDocuments(unreadQuery);
    res.json({ count });
};

// @desc    Mark a notification as read for the authenticated user
// @route   PUT /api/notifications/:id/read
// @access  Private
const markAsRead = async (req, res) => {
    const notification = await Notification.findById(req.params.id);

    if (!notification) {
        return res.status(404).json({ message: 'Notification not found' });
    }

    // Security: ensure the notification is actually visible to this user
    const query = await buildVisibilityQuery(req.user);
    const isVisible = await Notification.findOne({ _id: req.params.id, ...query });
    if (!isVisible) {
        return res.status(403).json({ message: 'Not authorized to modify this notification' });
    }

    const userId = req.user._id;
    if (!notification.readBy.some(id => String(id) === String(userId))) {
        notification.readBy.push(userId);
        await notification.save();
    }

    res.json({ message: 'Notification marked as read', isRead: true });
};

// @desc    Mark a notification as unread for the authenticated user
// @route   PUT /api/notifications/:id/unread
// @access  Private
const markAsUnread = async (req, res) => {
    const notification = await Notification.findById(req.params.id);

    if (!notification) {
        return res.status(404).json({ message: 'Notification not found' });
    }

    // Security: ensure the notification is actually visible to this user
    const query = await buildVisibilityQuery(req.user);
    const isVisible = await Notification.findOne({ _id: req.params.id, ...query });
    if (!isVisible) {
        return res.status(403).json({ message: 'Not authorized to modify this notification' });
    }

    const userId = String(req.user._id);
    notification.readBy = notification.readBy.filter(id => String(id) !== userId);
    await notification.save();

    res.json({ message: 'Notification marked as unread', isRead: false });
};

// @desc    Mark all visible notifications as read for the authenticated user
// @route   PUT /api/notifications/mark-all-read
// @access  Private
const markAllAsRead = async (req, res) => {
    const user = req.user;
    const query = await buildVisibilityQuery(user);

    // Find all visible, unread notifications for this user
    const unreadQuery = {
        ...query,
        readBy: { $ne: user._id }
    };

    const result = await Notification.updateMany(
        unreadQuery,
        { $addToSet: { readBy: user._id } }
    );

    res.json({
        message: `Marked ${result.modifiedCount} notification(s) as read`,
        modifiedCount: result.modifiedCount
    });
};

// @desc    Dismiss a notification for the authenticated user (hide it — per-user soft delete)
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

// @desc    Dismiss all visible notifications for the authenticated user
// @route   PUT /api/notifications/dismiss-all
// @access  Private
const dismissAllNotifications = async (req, res) => {
    try {
        const user = req.user;
        const query = await buildVisibilityQuery(user);

        // Only update notifications not already dismissed by this user
        const notDismissedQuery = {
            ...query,
            dismissedBy: { $ne: user._id }
        };

        const result = await Notification.updateMany(
            notDismissedQuery,
            { $addToSet: { dismissedBy: user._id } }
        );

        res.json({
            message: `Dismissed ${result.modifiedCount} notification(s)`,
            modifiedCount: result.modifiedCount
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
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

// @desc    Delete a notification (hard delete — admin only)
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
    buildVisibilityQuery,
    createNotification,
    getNotificationsByRole,
    getUnreadCount,
    markAsRead,
    markAsUnread,
    markAllAsRead,
    dismissNotification,
    dismissAllNotifications,
    getSentNotifications,
    getAllNotifications,
    deleteNotification,
    deleteAllNotifications
};
