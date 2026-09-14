const mongoose = require('mongoose');
const User = require('../models/User');
const HostelAllocation = require('../models/HostelAllocation');
const HostelVisitor = require('../models/HostelVisitor');
const MessMenu = require('../models/MessMenu');
const Notification = require('../models/Notification');
const Complaint = require('../models/Complaint');
const HostelLeave = require('../models/HostelLeave');
const Hostel = require('../models/Hostel');
const HostelBed = require('../models/HostelBed');

const asyncHandler = fn => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

const isWarden = (req) =>
    req.user && req.user.role === 'staff' && req.user.staffPosition === 'Hostel Warden';

// Resolve the student's active allocation and validate it sits inside the
// warden's assigned floors. Returns the allocation or throws 403/404.
const requireStudentInScope = async (req, res, studentId) => {
    const scope = req.wardenScope;
    if (!isWarden(req) || !scope) {
        res.status(403);
        throw new Error('Access denied: Hostel Warden scope required');
    }
    if (!mongoose.isValidObjectId(studentId)) {
        res.status(404);
        throw new Error('Student not found');
    }
    const allocation = await HostelAllocation.findOne({
        student: studentId,
        isActive: true,
        floor: { $in: scope.floorIds }
    });
    if (!allocation) {
        res.status(404);
        throw new Error('Student not found in your assigned floors');
    }
    return allocation;
};

// @desc    Get the warden's assigned scope summary
// @route   GET /api/hostel/scope
const getScope = asyncHandler(async (req, res) => {
    const scope = req.wardenScope;
    const hostels = await Hostel.find({ _id: { $in: scope.hostelIds } })
        .select('name code gender status capacity').lean();
    res.json({
        scope,
        hostels,
        warden: { name: req.user.name, staffId: req.user.staffId }
    });
});

// @desc    Get hostel students (floor-scoped, read-only)
// @route   GET /api/hostel/students
const getHostelStudents = asyncHandler(async (req, res) => {
    const scope = req.wardenScope;

    const filter = { isActive: true, floor: { $in: scope.floorIds } };
    const allocs = await HostelAllocation.find(filter)
        .populate('student', 'name email enrollmentNo department course semester year division gender phoneNumber parentPhoneNumber studentStatus hostelStatus')
        .sort({ floorNumber: 1, roomNumber: 1, bedNumber: 1 })
        .lean();

    let students = allocs.map(a => ({
        _id: a.student._id,
        name: a.student.name,
        email: a.student.email,
        enrollmentNo: a.student.enrollmentNo,
        department: a.student.department,
        course: a.student.course,
        semester: a.student.semester,
        year: a.student.year,
        division: a.student.division,
        gender: a.student.gender,
        phoneNumber: a.student.phoneNumber,
        parentPhoneNumber: a.student.parentPhoneNumber,
        studentStatus: a.student.studentStatus,
        hostelStatus: a.student.hostelStatus,
        hostelName: a.hostelName,
        blockName: a.blockName,
        floorNumber: a.floorNumber,
        roomNumber: a.roomNumber,
        bedNumber: a.bedNumber
    }));

    const status = req.query.status;
    if (status && status !== 'All') {
        students = students.filter(s => s.hostelStatus === status);
    }
    if (req.query.gender) {
        students = students.filter(s => s.gender === req.query.gender);
    }
    if (req.query.floor) {
        students = students.filter(s => String(s.floorNumber) === String(req.query.floor));
    }
    if (req.query.search) {
        const rx = new RegExp(req.query.search, 'i');
        students = students.filter(s =>
            rx.test(s.name) || rx.test(s.enrollmentNo || '') || rx.test(s.roomNumber || '') || rx.test(s.department || '')
        );
    }

    res.json({ scope, total: students.length, students });
});

// @desc    Get a single student's full details + activity history
// @route   GET /api/hostel/students/:id
const getStudentDetails = asyncHandler(async (req, res) => {
    const allocation = await requireStudentInScope(req, res, req.params.id);

    const student = await User.findById(req.params.id).select(
        'name email enrollmentNo department course semester year division gender phoneNumber parentPhoneNumber address dateOfBirth admissionBatch hostelStatus studentStatus'
    );
    if (!student) {
        res.status(404);
        throw new Error('Student not found');
    }

    const [history, visitors] = await Promise.all([
        HostelAllocation.find({ student: student._id })
            .sort({ createdAt: -1 })
            .limit(100)
            .populate('performedBy', 'name')
            .lean(),
        HostelVisitor.find({ student: student._id })
            .sort({ checkInTime: -1 })
            .limit(50)
            .lean()
    ]);

    res.json({
        student,
        current: {
            hostelName: allocation.hostelName,
            blockName: allocation.blockName,
            floorNumber: allocation.floorNumber,
            roomNumber: allocation.roomNumber,
            bedNumber: allocation.bedNumber,
            hostelStatus: student.hostelStatus,
            checkedInAt: allocation.updatedAt
        },
        history,
        visitors
    });
});

// @desc    Room/bed availability per assigned floor (read-only)
// @route   GET /api/hostel/availability
const getRoomAvailability = asyncHandler(async (req, res) => {
    const scope = req.wardenScope;

    const beds = await HostelBed.find({ floor: { $in: scope.floorIds } })
        .select('floor room bedNumber status occupiedBy')
        .lean();

    const aggregates = await HostelBed.aggregate([
        { $match: { floor: { $in: scope.floorIds.map(id => new mongoose.Types.ObjectId(id)) } } },
        {
            $group: {
                _id: '$floor',
                totalBeds: { $sum: 1 },
                occupied: { $sum: { $cond: [{ $eq: ['$status', 'Occupied'] }, 1, 0] } },
                inactive: { $sum: { $cond: [{ $eq: ['$status', 'Inactive'] }, 1, 0] } }
            }
        }
    ]);

    const roomAggregates = await HostelBed.aggregate([
        { $match: { floor: { $in: scope.floorIds.map(id => new mongoose.Types.ObjectId(id)) } } },
        {
            $group: {
                _id: '$room',
                floor: { $first: '$floor' },
                roomNumber: { $first: '$roomNumber' },
                totalBeds: { $sum: 1 },
                occupied: { $sum: { $cond: [{ $eq: ['$status', 'Occupied'] }, 1, 0] } }
            }
        },
        { $sort: { roomNumber: 1 } }
    ]);

    const floorInfo = await require('../models/HostelFloor').find({ _id: { $in: scope.floorIds } })
        .select('floorNumber floorName status').sort({ floorNumber: 1 }).lean();

    const roomNumbers = await require('../models/HostelRoom').find({ floor: { $in: scope.floorIds } })
        .select('roomNumber').lean()
        .then(rooms => rooms.reduce((m, r) => { m[String(r._id)] = r.roomNumber; return m; }, {}));

    const floorStats = floorInfo.map(f => {
        const agg = aggregates.find(a => String(a._id) === String(f._id)) || { totalBeds: 0, occupied: 0, inactive: 0 };
        const rooms = roomAggregates
            .filter(r => String(r.floor) === String(f._id))
            .map(r => ({
                roomNumber: roomNumbers[String(r._id)] || r._id,
                totalBeds: r.totalBeds,
                occupied: r.occupied,
                available: r.totalBeds - r.occupied
            }));
        return {
            floorNumber: f.floorNumber,
            floorName: f.floorName,
            status: f.status,
            totalBeds: agg.totalBeds,
            occupied: agg.occupied,
            inactive: agg.inactive,
            available: Math.max(agg.totalBeds - agg.occupied, 0),
            rooms
        };
    });

    const totalBeds = floorStats.reduce((s, f) => s + f.totalBeds, 0);
    const occupied = floorStats.reduce((s, f) => s + f.occupied, 0);

    res.json({
        scope,
        totalBeds,
        occupied,
        available: Math.max(totalBeds - occupied, 0),
        floors: floorStats
    });
});

// @desc    Check-in a student (single operational module)
// @route   POST /api/hostel/checkin
const checkIn = asyncHandler(async (req, res) => {
    const { studentId } = req.body;
    const allocation = await requireStudentInScope(req, res, studentId);

    const student = await User.findById(studentId);
    if (student.hostelStatus === 'CheckedIn') {
        res.status(400);
        throw new Error('Student is already checked in');
    }

    student.hostelStatus = 'CheckedIn';
    await student.save();

    await HostelAllocation.create({
        student: student._id,
        hostel: allocation.hostel,
        block: allocation.block,
        floor: allocation.floor,
        room: allocation.room,
        bed: allocation.bed,
        hostelName: allocation.hostelName,
        blockName: allocation.blockName,
        floorNumber: allocation.floorNumber,
        roomNumber: allocation.roomNumber,
        bedNumber: allocation.bedNumber,
        action: 'CheckIn',
        status: 'Active',
        performedBy: req.user._id
    });

    res.json({ message: 'Student checked in', student });
});

// @desc    Check-out a student (single operational module)
// @route   POST /api/hostel/checkout
const checkOut = asyncHandler(async (req, res) => {
    const { studentId } = req.body;
    const allocation = await requireStudentInScope(req, res, studentId);

    const student = await User.findById(studentId);
    if (student.hostelStatus === 'Out') {
        res.status(400);
        throw new Error('Student is already checked out');
    }

    student.hostelStatus = 'Out';
    await student.save();

    await HostelAllocation.create({
        student: student._id,
        hostel: allocation.hostel,
        block: allocation.block,
        floor: allocation.floor,
        room: allocation.room,
        bed: allocation.bed,
        hostelName: allocation.hostelName,
        blockName: allocation.blockName,
        floorNumber: allocation.floorNumber,
        roomNumber: allocation.roomNumber,
        bedNumber: allocation.bedNumber,
        action: 'CheckOut',
        status: 'Active',
        performedBy: req.user._id
    });

    res.json({ message: 'Student checked out', student });
});

// @desc    Get visitor log for the warden's floors
// @route   GET /api/hostel/visitors
const getVisitors = asyncHandler(async (req, res) => {
    const scope = req.wardenScope;
    const filter = { floor: { $in: scope.floorIds } };
    if (req.query.status && req.query.status !== 'All') filter.status = req.query.status;
    if (req.query.search) {
        const rx = { $regex: req.query.search, $options: 'i' };
        filter.$or = [{ visitorName: rx }, { phone: rx }, { purpose: rx }];
    }
    const visitors = await HostelVisitor.find(filter)
        .sort({ checkInTime: -1 })
        .populate('student', 'name enrollmentNo roomNumber bedNumber')
        .populate('enteredBy', 'name');
    res.json(visitors);
});

// @desc    Add visitor (tied to warden's hostel/floor; student must be in scope)
// @route   POST /api/hostel/visitors
const addVisitor = asyncHandler(async (req, res) => {
    const scope = req.wardenScope;
    const { visitorName, phone, purpose, vehicleNo, relation, studentId, note, hostel, floor } = req.body;

    const trimmedName = visitorName ? String(visitorName).trim() : '';
    const trimmedPhone = phone ? String(phone).trim() : '';
    const trimmedPurpose = purpose ? String(purpose).trim() : '';

    if (!trimmedName || !trimmedPhone || !trimmedPurpose) {
        res.status(400);
        throw new Error('Visitor Name, Phone Number, and Purpose are required');
    }

    const cleanPhone = trimmedPhone.replace(/[\s\-()]/g, '');
    if (!/^\d{10}$/.test(cleanPhone)) {
        res.status(400);
        throw new Error('Please enter a valid 10-digit mobile number');
    }

    let borderAlloc = null;
    if (studentId) {
        borderAlloc = await requireStudentInScope(req, res, studentId);
    }

    const resolvedFloor = borderAlloc ? borderAlloc.floor : (floor || scope.floorIds[0]);
    if (!scope.floorIds.includes(String(resolvedFloor))) {
        res.status(403);
        throw new Error('Access denied: floor is outside your assigned hostel floors');
    }
    const resolvedHostel = borderAlloc ? borderAlloc.hostel : (hostel || scope.hostelIds[0]);
    if (!scope.hostelIds.includes(String(resolvedHostel))) {
        res.status(403);
        throw new Error('Access denied: hostel is outside your assignment');
    }

    const visitor = await HostelVisitor.create({
        visitorName: trimmedName,
        phone: cleanPhone,
        purpose: trimmedPurpose,
        vehicleNo: vehicleNo ? String(vehicleNo).trim().toUpperCase() : '',
        relation: relation ? String(relation).trim() : '',
        student: studentId && borderAlloc ? studentId : undefined,
        hostel: resolvedHostel,
        floor: resolvedFloor,
        roomNumber: borderAlloc ? borderAlloc.roomNumber : (req.body.roomNumber ? String(req.body.roomNumber).trim() : ''),
        note: note ? String(note).trim() : '',
        status: 'Checked In',
        enteredBy: req.user._id
    });

    const populated = await HostelVisitor.findById(visitor._id)
        .populate('student', 'name enrollmentNo roomNumber bedNumber')
        .populate('enteredBy', 'name');
    res.status(201).json(populated);
});

// @desc    Check out visitor (must belong to warden's floors)
// @route   PUT /api/hostel/visitors/:id/checkout
const checkOutVisitor = asyncHandler(async (req, res) => {
    const scope = req.wardenScope;
    const visitor = await HostelVisitor.findById(req.params.id);
    if (!visitor) {
        res.status(404);
        throw new Error('Visitor not found');
    }
    if (!scope.floorIds.includes(String(visitor.floor))) {
        res.status(403);
        throw new Error('Access denied: visitor is outside your assigned hostel floors');
    }
    if (visitor.status === 'Out') {
        res.status(400);
        throw new Error('Visitor already checked out');
    }

    visitor.status = 'Out';
    visitor.checkOutTime = new Date();
    await visitor.save();
    res.json(visitor);
});

// @desc    Get mess menu (read-only, published entries for assigned hostels)
// @route   GET /api/hostel/mess
const getMessMenu = asyncHandler(async (req, res) => {
    const scope = req.wardenScope;
    const rawMenus = await MessMenu.find({
        published: true,
        $or: [
            { hostel: { $in: scope.hostelIds } },
            { hostels: { $in: scope.hostelIds } },
            { scope: 'all' }
        ]
    })
    .populate('hostel', 'name code')
    .populate('hostels', 'name code')
    .sort({ dayOfWeek: 1, meal: 1 })
    .lean();

    res.json(rawMenus);
});

// @desc    Get complaints from students in the warden's floors
// @route   GET /api/hostel/complaints
const getHostelComplaints = asyncHandler(async (req, res) => {
    const scope = req.wardenScope;
    const studentIds = await HostelAllocation.find({
        isActive: true,
        floor: { $in: scope.floorIds }
    }).distinct('student');

    const query = { student: { $in: studentIds }, recipient: 'Hostel Warden' };
    if (req.query.status && req.query.status !== 'All') query.status = req.query.status;
    if (req.query.category && req.query.category !== 'All') query.category = req.query.category;
    if (req.query.priority && req.query.priority !== 'All') query.priority = req.query.priority;
    if (req.query.search) {
        const rx = { $regex: req.query.search, $options: 'i' };
        query.$or = [{ subject: rx }, { studentName: rx }, { enrollmentNo: rx }];
    }

    const complaints = await Complaint.find(query)
        .populate('student', 'name email enrollmentNo department division roomNumber bedNumber')
        .sort({ createdAt: -1 });

    const priorityMap = { High: 1, Medium: 2, Low: 3 };
    complaints.sort((a, b) =>
        priorityMap[a.priority] - priorityMap[b.priority] ||
        new Date(b.createdAt) - new Date(a.createdAt)
    );
    res.json(complaints);
});

// @desc    Create hostel announcement scoped to the warden's assigned floors
// @route   POST /api/hostel/announcements
const createAnnouncement = asyncHandler(async (req, res) => {
    const scope = req.wardenScope;
    const { title, message } = req.body;
    const trimmedTitle = title ? String(title).trim() : '';
    const trimmedMessage = message ? String(message).trim() : '';

    if (!trimmedTitle || !trimmedMessage) {
        res.status(400);
        throw new Error('Title and Message are required');
    }

    if (trimmedTitle.length < 3) {
        res.status(400);
        throw new Error('Title must be at least 3 characters');
    }

    if (trimmedMessage.length < 5) {
        res.status(400);
        throw new Error('Message must be at least 5 characters');
    }

    // Debounce duplicate submissions within 15 seconds
    const recentDuplicate = await Notification.findOne({
        title: trimmedTitle,
        createdBy: req.user._id,
        createdAt: { $gte: new Date(Date.now() - 15 * 1000) }
    });
    if (recentDuplicate) {
        return res.status(200).json(recentDuplicate);
    }

    // audience derived server-side from the warden's assignment; ignores any client-sent target
    const notification = await Notification.create({
        title: trimmedTitle,
        message: trimmedMessage,
        targetRole: 'student',
        hostelOnly: true,
        hostel: scope.hostelIds[0],
        floorIds: scope.floorIds,
        createdBy: req.user._id
    });
    res.status(201).json(notification);
});

// @desc    Get announcements visible to this warden (scoped floors + own posts)
// @route   GET /api/hostel/announcements
const getAnnouncements = asyncHandler(async (req, res) => {
    const scope = req.wardenScope;
    const announcements = await Notification.find({
        hostelOnly: true,
        $or: [
            { floorIds: { $in: scope.floorIds } },
            { createdBy: req.user._id }
        ]
    })
        .sort({ createdAt: -1 })
        .populate('createdBy', 'name');
    res.json(announcements);
});

// @desc    Delete own (or in-scope) announcement
// @route   DELETE /api/hostel/announcements/:id
const deleteAnnouncement = asyncHandler(async (req, res) => {
    const scope = req.wardenScope;
    const announcement = await Notification.findOne({ _id: req.params.id, hostelOnly: true });
    if (!announcement) {
        res.status(404);
        throw new Error('Announcement not found');
    }
    const inScope = scope.floorIds.some(f => (announcement.floorIds || []).map(String).includes(String(f)));
    if (!inScope && String(announcement.createdBy) !== String(req.user._id)) {
        res.status(403);
        throw new Error('Access denied: announcement is outside your assigned floors');
    }
    await announcement.deleteOne();
    res.json({ message: 'Announcement removed' });
});

// @desc    Get leave/outpass requests from students in the warden's floors
// @route   GET /api/hostel/leaves
const getHostelLeaveRequests = asyncHandler(async (req, res) => {
    const scope = req.wardenScope;
    const filter = { floor: { $in: scope.floorIds } };
    if (req.query.status && req.query.status !== 'All') filter.status = req.query.status;
    if (req.query.search) {
        const rx = { $regex: req.query.search, $options: 'i' };
        filter.$or = [{ studentName: rx }, { enrollmentNo: rx }, { roomNumber: rx }];
    }
    const leaves = await HostelLeave.find(filter)
        .populate('student', 'name email enrollmentNo department course')
        .populate('decidedBy', 'name')
        .sort({ createdAt: -1 });
    res.json(leaves);
});

// @desc    Approve or reject a leave/outpass request in the warden's floors
// @route   POST /api/hostel/leaves/:id/decide
const decideHostelLeave = asyncHandler(async (req, res) => {
    const scope = req.wardenScope;
    const leave = await HostelLeave.findById(req.params.id);
    if (!leave) {
        res.status(404);
        throw new Error('Leave request not found');
    }
    if (!scope.floorIds.includes(String(leave.floor))) {
        res.status(403);
        throw new Error('Access denied: leave request is outside your assigned hostel floors');
    }
    if (leave.status !== 'Pending') {
        res.status(400);
        throw new Error(`Leave request already ${leave.status}`);
    }
    const decision = req.body.decision;
    if (!['approve', 'reject'].includes(decision)) {
        res.status(400);
        throw new Error('Decision must be approve or reject');
    }
    const verb = decision === 'approve' ? 'Approved' : 'Rejected';
    leave.status = verb;
    leave.decisionNote = req.body.note || '';
    leave.decidedBy = req.user._id;
    leave.decidedAt = new Date();
    await leave.save();

    await Notification.create({
        title: `Hostel Leave ${verb}`,
        message: `Your ${leave.type} request (${new Date(leave.fromDate).toLocaleDateString('en-IN')} → ${new Date(leave.toDate).toLocaleDateString('en-IN')}) was ${verb.toLowerCase()}${leave.decisionNote ? `. Note: ${leave.decisionNote}` : ''}.${verb === 'Approved' ? ' Return by its end date.' : ''}`,
        targetRole: 'student',
        targetUser: leave.student,
        source: 'hostel',
        createdBy: req.user._id
    });

    res.json(leave);
});

// @desc    Mark a leave as completed (student returned)
// @route   POST /api/hostel/leaves/:id/complete
const completeHostelLeave = asyncHandler(async (req, res) => {
    const scope = req.wardenScope;
    const leave = await HostelLeave.findById(req.params.id);
    if (!leave) {
        res.status(404);
        throw new Error('Leave request not found');
    }
    if (!scope.floorIds.includes(String(leave.floor))) {
        res.status(403);
        throw new Error('Access denied: leave request is outside your assigned hostel floors');
    }
    if (leave.status !== 'Approved') {
        res.status(400);
        throw new Error(`Only approved leaves can be completed (current: ${leave.status})`);
    }
    leave.status = 'Completed';
    leave.completedAt = new Date();
    await leave.save();

    await Notification.create({
        title: 'Hostel Leave Completed',
        message: `Your ${leave.type} request has been marked complete on return. Welcome back.`,
        targetRole: 'student',
        targetUser: leave.student,
        source: 'hostel',
        createdBy: req.user._id
    });

    res.json(leave);
});

module.exports = {
    getScope,
    getHostelStudents,
    getStudentDetails,
    getRoomAvailability,
    checkIn,
    checkOut,
    getVisitors,
    addVisitor,
    checkOutVisitor,
    getMessMenu,
    getHostelComplaints,
    createAnnouncement,
    getAnnouncements,
    deleteAnnouncement,
    getHostelLeaveRequests,
    decideHostelLeave,
    completeHostelLeave
};