const User = require('../models/User');
const HostelAllocation = require('../models/HostelAllocation');
const Hostel = require('../models/Hostel');
const MessMenu = require('../models/MessMenu');
const HostelWardenAssignment = require('../models/HostelWardenAssignment');
const HostelLeave = require('../models/HostelLeave');
const Notification = require('../models/Notification');

const asyncHandler = fn => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

// Authorization guard for every student hostel route: the account must be a
// student WITH an active hostel allocation. Non-hostelites (and non-students)
// are rejected server-side so hiding the menu is never the only safety layer.
const requireHostelite = async (req, res) => {
    if (req.user.role !== 'student' || !req.user.isHostelite) {
        res.status(403);
        throw new Error('Access denied: Hostel facility is only available to hostelite students');
    }
    const allocation = await HostelAllocation.findOne({ student: req.user._id, isActive: true }).lean();
    if (!allocation) {
        res.status(403);
        throw new Error('Access denied: no active hostel allocation on your account');
    }
    return allocation;
};

// @desc    Student hostel overview (allocation + hostel + membership)
// @route   GET /api/student/hostel/overview
const getMyHostelOverview = asyncHandler(async (req, res) => {
    const allocation = await requireHostelite(req, res);
    const [user, hostel] = await Promise.all([
        User.findById(req.user._id).select('isHostelite hostelName hostelBlock roomNumber bedNumber hostelStatus department course semester year division').lean(),
        Hostel.findById(allocation.hostel).select('name code gender status capacity locationArea description').lean()
    ]);
    res.json({
        hostelite: true,
        allocation: {
            hostelName: allocation.hostelName,
            blockName: allocation.blockName,
            floorNumber: allocation.floorNumber,
            roomNumber: allocation.roomNumber,
            bedNumber: allocation.bedNumber,
            updatedAt: allocation.updatedAt
        },
        hostel: hostel || { _id: allocation.hostel, name: allocation.hostelName },
        membership: {
            isHostelite: user.isHostelite,
            hostelStatus: user.hostelStatus,
            hostelName: user.hostelName,
            block: user.hostelBlock,
            roomNumber: user.roomNumber,
            bedNumber: user.bedNumber
        }
    });
});

// @desc    Published mess menu of the student's own hostel
// @route   GET /api/student/hostel/mess
const getMyMessMenu = asyncHandler(async (req, res) => {
    const allocation = await requireHostelite(req, res);
    const [hostel, rawMenus] = await Promise.all([
        Hostel.findById(allocation.hostel).select('name code gender').lean(),
        MessMenu.find({
            published: true,
            $or: [
                { hostel: allocation.hostel },
                { hostels: allocation.hostel },
                { scope: 'all' }
            ]
        })
        .populate('hostel', 'name code')
        .populate('hostels', 'name code')
        .sort({ dayOfWeek: 1, meal: 1 })
        .lean()
    ]);

    // Precedence: Single/direct hostel (3) > Selected hostels (2) > All hostels (1)
    const slotMap = new Map();
    for (const m of rawMenus) {
        const key = `${m.dayOfWeek}_${m.meal}`;
        const existing = slotMap.get(key);
        if (!existing) {
            slotMap.set(key, m);
        } else {
            const getScore = (item) => {
                if (String(item.hostel?._id || item.hostel) === String(allocation.hostel)) return 3;
                if (item.scope === 'selected' && (item.hostels || []).some(h => String(h._id || h) === String(allocation.hostel))) return 2;
                if (item.scope === 'all') return 1;
                return 0;
            };
            if (getScore(m) > getScore(existing)) {
                slotMap.set(key, m);
            }
        }
    }

    const resolvedMenus = Array.from(slotMap.values()).sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.meal.localeCompare(b.meal));

    res.json({
        hostel: hostel || { _id: allocation.hostel },
        roomNumber: allocation.roomNumber,
        bedNumber: allocation.bedNumber,
        menus: resolvedMenus
    });
});

// @desc    Hostel announcements addressed to the student's floor
// @route   GET /api/student/hostel/announcements
const getMyHostelAnnouncements = asyncHandler(async (req, res) => {
    const allocation = await requireHostelite(req, res);
    const announcements = await Notification.find({
        hostelOnly: true,
        floorIds: allocation.floor
    })
        .sort({ createdAt: -1 })
        .populate('createdBy', 'name')
        .lean();
    res.json(announcements);
});

// @desc    Apply for hostel leave / outpass
// @route   POST /api/student/hostel/leaves
const applyHostelLeave = asyncHandler(async (req, res) => {
    const allocation = await requireHostelite(req, res);
    const { type, fromDate, toDate, reason, destination, contactNumber } = req.body;
    if (!fromDate || !toDate || !reason) {
        res.status(400);
        throw new Error('Start date, end date and reason are required');
    }
    const from = new Date(fromDate);
    const to = new Date(toDate);
    if (isNaN(from) || isNaN(to)) {
        res.status(400);
        throw new Error('Invalid leave dates');
    }
    if (to < from) {
        res.status(400);
        throw new Error('End date cannot be before start date');
    }
    const leaveType = type === 'Outpass' ? 'Outpass' : 'Leave';
    const leave = await HostelLeave.create({
        student: req.user._id,
        studentName: req.user.name,
        enrollmentNo: req.user.enrollmentNo,
        department: req.user.department,
        hostel: allocation.hostel,
        hostelName: allocation.hostelName,
        floor: allocation.floor,
        floorNumber: allocation.floorNumber,
        roomNumber: allocation.roomNumber,
        bedNumber: allocation.bedNumber,
        type: leaveType,
        fromDate: from,
        toDate: to,
        reason,
        destination: destination || '',
        contactNumber: contactNumber || '',
        status: 'Pending'
    });

    const range = `${from.toLocaleDateString('en-IN')} → ${to.toLocaleDateString('en-IN')}`;
    const message = `${req.user.name} (${req.user.enrollmentNo}, ${allocation.hostelName} Room ${allocation.roomNumber}-${allocation.bedNumber}) has requested ${leaveType.toLowerCase()}: ${range}. Reason: ${reason}`;

    // Notify the warden(s) assigned to the student's floor; fall back to every
    // Hostel Warden when no assignment exists so no request is ever lost.
    const assignments = await HostelWardenAssignment.find({
        status: 'Active',
        hostel: allocation.hostel,
        floor: allocation.floor
    }).select('warden').lean();
    if (assignments.length > 0) {
        await Notification.insertMany(assignments.map(a => ({
            title: 'Hostel Leave / Outpass Request',
            message,
            targetRole: 'staff',
            targetUser: a.warden,
            source: 'hostel',
            createdBy: req.user._id
        })));
    } else {
        await Notification.create({
            title: 'Hostel Leave / Outpass Request',
            message,
            targetRole: 'staff',
            targetPosition: 'Hostel Warden',
            source: 'hostel',
            createdBy: req.user._id
        });
    }

    res.status(201).json(leave);
});

// @desc    Student's own leave/outpass requests
// @route   GET /api/student/hostel/leaves
const getMyHostelLeaves = asyncHandler(async (req, res) => {
    await requireHostelite(req, res);
    const leaves = await HostelLeave.find({ student: req.user._id })
        .sort({ createdAt: -1 })
        .populate('decidedBy', 'name')
        .lean();
    res.json(leaves);
});

// @desc    Cancel a pending leave/outpass request
// @route   PATCH /api/student/hostel/leaves/:id/cancel
const cancelMyHostelLeave = asyncHandler(async (req, res) => {
    await requireHostelite(req, res);
    const leave = await HostelLeave.findOne({ _id: req.params.id, student: req.user._id });
    if (!leave) {
        res.status(404);
        throw new Error('Leave request not found');
    }
    if (leave.status !== 'Pending') {
        res.status(400);
        throw new Error(`Leave cannot be cancelled (current: ${leave.status})`);
    }
    leave.status = 'Cancelled';
    await leave.save();
    res.json(leave);
});

module.exports = {
    getMyHostelOverview,
    getMyMessMenu,
    getMyHostelAnnouncements,
    applyHostelLeave,
    getMyHostelLeaves,
    cancelMyHostelLeave
};