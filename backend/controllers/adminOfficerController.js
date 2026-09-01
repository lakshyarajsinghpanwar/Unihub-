const User = require('../models/User');
const LeaveRequest = require('../models/LeaveRequest');
const DocumentVerification = require('../models/DocumentVerification');
const Circular = require('../models/Circular');
const Meeting = require('../models/Meeting');
const Notification = require('../models/Notification');
const Room = require('../models/Room');
const Building = require('../models/Building');
const Floor = require('../models/Floor');
const Hostel = require('../models/Hostel');
const HostelBlock = require('../models/HostelBlock');
const HostelFloor = require('../models/HostelFloor');
const HostelRoom = require('../models/HostelRoom');
const HostelBed = require('../models/HostelBed');
const HostelAllocation = require('../models/HostelAllocation');
const HostelWardenAssignment = require('../models/HostelWardenAssignment');
const MessMenu = require('../models/MessMenu');
const { notifyUser, notifyAdministrativeOfficers } = require('../utils/notificationHelpers');
const { circularAppliesToUser, scopeToRole } = require('../utils/circularAudience');

/* ─── Helpers ─────────────────────────────────────────────────────────────── */
const getEmploymentStatus = (u) => u.workStatus || u.adminWorkStatus || 'Active';

const STAFF_EDITABLE_FIELDS = [
    'phoneNumber',
    'personalEmail',
    'officeLocation',
    'officeRoomNumber',
    'shiftTiming',
    'adminShiftTiming',
    'staffType',
    'employmentType',
    'employmentStatus'
];

const setEmploymentStatus = (user, status) => {
    const value = status === 'Retired' ? 'Retired' : status === 'On Leave' ? 'On Leave' : status === 'Suspended' ? 'Suspended' : 'Active';
    if (user.role === 'faculty') {
        user.workStatus = value === 'Suspended' ? 'On Leave' : value;
    } else {
        user.adminWorkStatus = value;
        if (value === 'Active') user.workStatus = undefined;
    }
};

const normalizeTime = (t) => {
    if (!t) return null;
    const parts = String(t).trim().toLowerCase().match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
    if (!parts) return null;
    let h = Number(parts[1]);
    const m = parts[2] ? Number(parts[2]) : 0;
    const ampm = parts[3];
    if (ampm === 'pm' && h !== 12) h += 12;
    if (ampm === 'am' && h === 12) h = 0;
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
};

const isTimeOverlapping = (startA, endA, startB, endB) => {
    const a = normalizeTime(startA), b = normalizeTime(endA), c = normalizeTime(startB), d = normalizeTime(endB);
    if (a == null || b == null || c == null || d == null) return false;
    return a < d && b > c;
};

const sameDay = (d1, d2) => {
    const a = new Date(d1), b = new Date(d2);
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
};

// Resolve a tested Room reference to a readable venue string.
const resolveRoomVenue = async (roomId) => {
    if (!roomId) return null;
    const room = await Room.findById(roomId).populate('building', 'name code').populate('floor', 'floorNumber floorName');
    if (!room || room.status !== 'Active') return null;
    return {
        roomId: room._id,
        venue: `${room.building?.name || ''} – ${room.floor?.floorName || ''} – ${room.roomNumber}`.replace(/^\s*–\s*/, ''),
        capacity: room.capacity,
        roomType: room.roomType
    };
};

// Block double-booking of a room for same-day overlapping meeting times.
const findRoomConflict = async ({ roomId, scheduledDate, startTime, endTime, excludeId }) => {
    if (!roomId) return null;
    const meetings = await Meeting.find({
        roomId,
        status: 'Scheduled',
        _id: { $ne: excludeId }
    });
    const candidateStart = new Date(scheduledDate);
    return meetings.find(m => sameDay(m.scheduledDate, candidateStart) && isTimeOverlapping(m.startTime, m.endTime, startTime, endTime)) || null;
};

// Audience-targeted notifications for a published circular.
const notifyCircularAudience = async (circular, actorId) => {
    const audienceScope = circular.audienceScope || 'All';

    // Exact per-user targeting when a department is specified.
    if (circular.department) {
        const dept = circular.department.trim();
        const re = new RegExp(dept.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        const accounts = await User.find({
            $or: [
                { role: 'student', department: { $regex: re } },
                { role: 'faculty', department: { $regex: re } },
                { role: 'staff', staffDepartment: { $regex: re } }
            ]
        }).select('_id role department staffDepartment');
        const candidateUsers = accounts.filter(u => circularAppliesToUser(circular, u));
        for (const u of candidateUsers) {
            await notifyUser(u._id, {
                title: `New circular: ${circular.title}`,
                message: circular.content,
                createdBy: actorId
            });
        }
        return;
    }

    // Role-wide notification for audiences without a department narrowing.
    const role = scopeToRole(audienceScope);
    if (role) {
        await Notification.create({
            title: `New circular: ${circular.title}`,
            message: circular.content,
            targetRole: role,
            createdBy: actorId
        });
    }
};

/* ─── Staff Management ────────────────────────────────────────────────────── */
// @desc    List staff (teaching + non-teaching) with backend filters
// @route   GET /api/admin-officer/staff
// @access  Private/AO
const getStaff = async (req, res) => {
    const { category, department, position, status, search } = req.query;
    const catLower = (category || '').toLowerCase().trim();
    const roles = catLower.includes('teaching') && !catLower.includes('non')
        ? ['faculty']
        : catLower.includes('non')
            ? ['staff']
            : ['faculty', 'staff'];
    const filter = { role: { $in: roles } };

    if (department) {
        filter.$or = [
            { department: { $regex: new RegExp(department, 'i') } },
            { staffDepartment: { $regex: new RegExp(department, 'i') } }
        ];
    }
    if (position) {
        filter.$or = [
            ...(filter.$or || []),
            { facultyPosition: position },
            { staffPosition: position }
        ];
    }
    if (search) {
        filter.$and = [
            ...(filter.$and || []),
            {
                $or: [
                    { name: { $regex: new RegExp(search, 'i') } },
                    { staffId: { $regex: new RegExp(search, 'i') } },
                    { email: { $regex: new RegExp(search, 'i') } }
                ]
            }
        ];
    }

    const staff = await User.find(filter)
        .select(
            'role name staffId email personalEmail phoneNumber staffDepartment department ' +
            'staffPosition facultyPosition staffType employmentType workStatus adminWorkStatus ' +
            'joiningDate officeLocation officeRoomNumber shiftTiming adminShiftTiming gender'
        )
        .sort({ name: 1 });

    const withStatus = staff.map(u => {
        const doc = u.toObject();
        const isTeaching = u.role === 'faculty';
        return {
            ...doc,
            role: u.role,
            category: isTeaching ? 'Teaching Staff' : 'Non-Teaching Staff',
            position: isTeaching ? (u.facultyPosition || 'Faculty') : (u.staffPosition || 'Staff'),
            department: isTeaching ? (u.department || 'Academic') : (u.staffDepartment || u.department || 'Administration'),
            employmentStatus: getEmploymentStatus(u)
        };
    });

    const filtered = status ? withStatus.filter(s => s.employmentStatus === status) : withStatus;
    res.json(filtered);
};

// @desc    Get one staff member
// @route   GET /api/admin-officer/staff/:id
// @access  Private/AO
const getStaffById = async (req, res) => {
    const user = await User.findById(req.params.id).select('-password');
    if (!user || !['staff', 'faculty'].includes(user.role)) {
        res.status(404);
        throw new Error('Staff member not found');
    }
    const doc = user.toObject();
    const isTeaching = user.role === 'faculty';
    doc.role = user.role;
    doc.category = isTeaching ? 'Teaching Staff' : 'Non-Teaching Staff';
    doc.position = isTeaching ? (user.facultyPosition || 'Faculty') : (user.staffPosition || 'Staff');
    doc.department = isTeaching ? (user.department || 'Academic') : (user.staffDepartment || user.department || 'Administration');
    doc.employmentStatus = getEmploymentStatus(user);
    res.json(doc);
};

// @desc    Update non-sensitive staff details (authority model: no salary/payroll/passwords)
// @route   PUT /api/admin-officer/staff/:id
// @access  Private/AO
const updateStaff = async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user || !['staff', 'faculty'].includes(user.role)) {
        res.status(404);
        throw new Error('Staff member not found');
    }

    for (const field of STAFF_EDITABLE_FIELDS) {
        if (field === 'employmentStatus' && req.body.employmentStatus !== undefined) {
            setEmploymentStatus(user, req.body.employmentStatus);
        } else if (req.body[field] !== undefined && field !== 'employmentStatus') {
            user[field] = req.body[field];
        }
    }

    await user.save();
    const doc = user.toObject();
    const isTeaching = user.role === 'faculty';
    doc.role = user.role;
    doc.category = isTeaching ? 'Teaching Staff' : 'Non-Teaching Staff';
    doc.position = isTeaching ? (user.facultyPosition || 'Faculty') : (user.staffPosition || 'Staff');
    doc.department = isTeaching ? (user.department || 'Academic') : (user.staffDepartment || user.department || 'Administration');
    doc.employmentStatus = getEmploymentStatus(user);
    res.json(doc);
};

// @desc    Soft-deactivate a staff member (never hard delete)
// @route   PATCH /api/admin-officer/staff/:id/deactivate
// @access  Private/AO
const deactivateStaff = async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user || !['staff', 'faculty'].includes(user.role)) {
        res.status(404);
        throw new Error('Staff member not found');
    }
    if (user._id.toString() === req.user._id.toString()) {
        res.status(400);
        throw new Error('You cannot deactivate your own account');
    }
    setEmploymentStatus(user, 'Retired');
    await user.save();
    res.json({ message: 'Staff member deactivated', employmentStatus: getEmploymentStatus(user) });
};

/* ─── Leave Management ────────────────────────────────────────────────────── */
// @desc    List leave requests with backend filters
// @route   GET /api/admin-officer/leave
// @access  Private/AO
const getLeaveRequests = async (req, res) => {
    const { status, type, department, search, staff, from, to } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (type) filter.leaveType = type;
    if (department) filter.staffDepartment = { $regex: new RegExp(department, 'i') };
    if (staff) {
        filter.$or = [
            { staffName: { $regex: new RegExp(staff, 'i') } },
            { staffId: { $regex: new RegExp(staff, 'i') } }
        ];
    }
    if (from || to) {
        filter.$and = [
            ...(filter.$and || []),
            {
                $or: [
                    { startDate: { $gte: from ? new Date(from) : new Date(0) } },
                    ...(to ? [{ endDate: { $lte: new Date(to) } }] : [])
                ]
            }
        ];
    }
    if (search) {
        filter.$and = [
            ...(filter.$and || []),
            {
                $or: [
                    { staffName: { $regex: new RegExp(search, 'i') } },
                    { staffId: { $regex: new RegExp(search, 'i') } }
                ]
            }
        ];
    }

    const leave = await LeaveRequest.find(filter).sort({ createdAt: -1 });
    res.json(leave);
};

// @desc    Get single leave request
// @route   GET /api/admin-officer/leave/:id
// @access  Private/AO
const getLeaveById = async (req, res) => {
    const leave = await LeaveRequest.findById(req.params.id);
    if (!leave) {
        res.status(404);
        throw new Error('Leave request not found');
    }
    res.json(leave);
};

// @desc    Approve / reject a leave request
// @route   PATCH /api/admin-officer/leave/:id/decision
// @access  Private/AO
const decideLeave = async (req, res) => {
    const { decision, rejectionReason, remarks } = req.body;
    if (!['Approved', 'Rejected'].includes(decision)) {
        res.status(400);
        throw new Error('Decision must be Approved or Rejected');
    }
    if (decision === 'Rejected' && !rejectionReason) {
        res.status(400);
        throw new Error('Rejection reason is required when rejecting');
    }

    const leave = await LeaveRequest.findById(req.params.id);
    if (!leave) {
        res.status(404);
        throw new Error('Leave request not found');
    }
    if (leave.status !== 'Pending') {
        res.status(400);
        throw new Error(`Cannot re-process a finalized request (current status: ${leave.status})`);
    }

    leave.status = decision;
    leave.decision = decision;
    leave.reviewedBy = req.user._id;
    leave.reviewedByName = req.user.name;
    leave.reviewedAt = new Date();
    if (decision === 'Rejected') leave.rejectionReason = rejectionReason;
    if (remarks) leave.remarks = remarks;

    await leave.save();

    // Notify the applicant about the decision
    await notifyUser(leave.staff, {
        title: `Leave ${decision.toLowerCase()}`,
        message: decision === 'Approved'
            ? `Your ${leave.leaveType} leave request (${new Date(leave.startDate).toLocaleDateString()} to ${new Date(leave.endDate).toLocaleDateString()}) was approved.`
            : `Your ${leave.leaveType} leave request was rejected.${rejectionReason ? ` Reason: ${rejectionReason}` : ''}`,
        createdBy: req.user._id
    });

    res.json(leave);
};

/* ─── Document Verification ───────────────────────────────────────────────── */
// @desc    List documents with filters
// @route   GET /api/admin-officer/documents
// @access  Private/AO
const getDocuments = async (req, res) => {
    const { status, type, source, search } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (type) filter.documentType = type;
    if (source) filter.source = source;
    if (search) {
        filter.$or = [
            { ownerName: { $regex: new RegExp(search, 'i') } },
            { title: { $regex: new RegExp(search, 'i') } },
            { referenceNo: { $regex: new RegExp(search, 'i') } },
            { ownerIdentifier: { $regex: new RegExp(search, 'i') } }
        ];
    }

    const docs = await DocumentVerification.find(filter).sort({ createdAt: -1 });
    res.json(docs);
};

// @desc    Get single document
// @route   GET /api/admin-officer/documents/:id
// @access  Private/AO
const getDocumentById = async (req, res) => {
    const doc = await DocumentVerification.findById(req.params.id);
    if (!doc) {
        res.status(404);
        throw new Error('Document not found');
    }
    res.json(doc);
};

// @desc    Register a document for verification (optional file upload)
// @route   POST /api/admin-officer/documents
// @access  Private/AO
const createDocument = async (req, res) => {
    const { ownerId, documentType, title, description, referenceNo } = req.body;
    if (!title) {
        res.status(400);
        throw new Error('Document title is required');
    }

    let owner = req.user;
    if (ownerId) {
        const target = await User.findById(ownerId);
        if (!target) {
            res.status(400);
            throw new Error('Selected owner not found');
        }
        owner = target;
    }

    const doc = await DocumentVerification.create({
        owner: owner._id,
        ownerName: owner.name,
        ownerIdentifier: owner.staffId || owner.enrollmentNo || '',
        ownerDepartment: owner.staffDepartment || owner.department || '',
        ownerPosition: owner.staffPosition || owner.facultyPosition || '',
        documentType,
        title,
        description,
        referenceNo,
        fileUrl: req.file ? `/uploads/${req.file.filename}` : undefined,
        status: 'Pending'
    });

    res.status(201).json(doc);
};

// @desc    Verify / reject / request correction on a document
// @route   PATCH /api/admin-officer/documents/:id/decision
// @access  Private/AO
const decideDocument = async (req, res) => {
    const { status, remarks, rejectionReason } = req.body;
    const allowed = ['Verified', 'Rejected', 'Correction Required'];
    if (!allowed.includes(status)) {
        res.status(400);
        throw new Error('Decision must be Verified, Rejected or Correction Required');
    }
    if ((status === 'Rejected' || status === 'Correction Required') && !rejectionReason) {
        res.status(400);
        throw new Error('Remark/reason is required for this decision');
    }

    const doc = await DocumentVerification.findById(req.params.id);
    if (!doc) {
        res.status(404);
        throw new Error('Document not found');
    }
    if (doc.status === 'Verified' || doc.status === 'Rejected') {
        res.status(400);
        throw new Error(`Cannot modify a finalized verification (current status: ${doc.status})`);
    }

    doc.status = status;
    doc.reviewedBy = req.user._id;
    doc.reviewedByName = req.user.name;
    doc.reviewedAt = new Date();
    if (remarks) doc.remarks = remarks;
    if (rejectionReason) doc.rejectionReason = rejectionReason;

    await doc.save();

    // Notify the owner about the verification decision
    await notifyUser(doc.owner, {
        title: `Document ${status.toLowerCase()}`,
        message: status === 'Verified'
            ? `Your document "${doc.title}" (${doc.documentType || 'General'}) was verified successfully.`
            : status === 'Rejected'
                ? `Your document "${doc.title}" was rejected.${rejectionReason ? ` Reason: ${rejectionReason}` : ''}`
                : `Your document "${doc.title}" needs correction.${rejectionReason ? ` Note: ${rejectionReason}` : ''}`,
        createdBy: req.user._id
    });

    res.json(doc);
};

/* ─── Circulars & Notices ─────────────────────────────────────────────────── */
// @desc    List circulars & notices
// @route   GET /api/admin-officer/circulars
// @access  Private/AO
const getCirculars = async (req, res) => {
    const { category, scope, status, published } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (scope) filter.audienceScope = scope;
    if (published !== undefined) filter.isPublished = published === 'true';

    let circulars = await Circular.find(filter).sort({ createdAt: -1 }).lean();

    // Effective lifecycle: a Published circular whose expiry date has passed is
    // served/reported as Expired even when the stored status lags behind.
    const now = new Date();
    circulars = circulars.map(c => {
        const isPublished = c.isPublished || c.status === 'Published';
        let eff = c.status || (isPublished ? 'Published' : 'Draft');
        if (isPublished && c.expiryDate && new Date(c.expiryDate) < now) eff = 'Expired';
        return { ...c, status: eff };
    });

    if (status) circulars = circulars.filter(c => c.status === status);

    res.json(circulars);
};

// @desc    Create a circular / notice
// @route   POST /api/admin-officer/circulars
// @access  Private/AO
const createCircular = async (req, res) => {
    const { title, content, category, audienceScope, department, priority, expiryDate } = req.body;
    if (!title || !content) {
        res.status(400);
        throw new Error('Title and content are required');
    }

    const circular = await Circular.create({
        title,
        content,
        category: category || 'Circular',
        audienceScope: audienceScope || 'All',
        department,
        priority: priority || 'Medium',
        expiryDate,
        attachmentUrl: req.file ? `/uploads/${req.file.filename}` : undefined,
        createdBy: req.user._id,
        createdByName: req.user.name,
        createdByPosition: req.user.staffPosition
    });

    res.status(201).json(circular);
};

// @desc    Update a circular / notice
// @route   PUT /api/admin-officer/circulars/:id
// @access  Private/AO
const updateCircular = async (req, res) => {
    const circular = await Circular.findById(req.params.id);
    if (!circular) {
        res.status(404);
        throw new Error('Circular not found');
    }

    const { title, content, category, audienceScope, department, priority, expiryDate } = req.body;
    if (title !== undefined) circular.title = title;
    if (content !== undefined) circular.content = content;
    if (category !== undefined) circular.category = category;
    if (audienceScope !== undefined) circular.audienceScope = audienceScope;
    if (department !== undefined) circular.department = department;
    if (priority !== undefined) circular.priority = priority;
    if (expiryDate !== undefined) circular.expiryDate = expiryDate;
    if (req.file) circular.attachmentUrl = `/uploads/${req.file.filename}`;

    await circular.save();
    res.json(circular);
};

// @desc    Delete a circular / notice
// @route   DELETE /api/admin-officer/circulars/:id
// @access  Private/AO
const deleteCircular = async (req, res) => {
    const circular = await Circular.findById(req.params.id);
    if (!circular) {
        res.status(404);
        throw new Error('Circular not found');
    }
    await circular.deleteOne();
    res.json({ message: 'Circular removed' });
};

// @desc    Publish / unpublish a circular (creates a notification on publish)
// @route   PATCH /api/admin-officer/circulars/:id/publish
// @access  Private/AO
const togglePublishCircular = async (req, res) => {
    const circular = await Circular.findById(req.params.id);
    if (!circular) {
        res.status(404);
        throw new Error('Circular not found');
    }
    if (circular.status === 'Archived') {
        res.status(400);
        throw new Error('An archived circular cannot be re-published');
    }

    circular.isPublished = req.body.isPublished !== undefined ? !!req.body.isPublished : !circular.isPublished;
    if (circular.isPublished) {
        circular.status = 'Published';
        circular.publishedBy = req.user._id;
        circular.publishedByName = req.user.name;
        circular.publishedAt = circular.publishedAt || new Date();
        try {
            await notifyCircularAudience(circular, req.user._id);
        } catch (err) {
            // Notification delivery failures must not block publishing.
            console.error('Circular audience notification failed:', err.message);
        }
    } else {
        circular.status = 'Draft';
        circular.publishedBy = undefined;
        circular.publishedByName = undefined;
        circular.publishedAt = undefined;
    }

    await circular.save();
    res.json(circular);
};

// @desc    Archive a circular (final, unpublished-only-from-history state)
// @route   PATCH /api/admin-officer/circulars/:id/archive
// @access  Private/AO
const archiveCircular = async (req, res) => {
    const circular = await Circular.findById(req.params.id);
    if (!circular) {
        res.status(404);
        throw new Error('Circular not found');
    }
    if (circular.status === 'Archived') {
        res.status(400);
        throw new Error('Circular is already archived');
    }

    circular.status = 'Archived';
    circular.isPublished = false;
    circular.archivedAt = new Date();
    await circular.save();
    res.json(circular);
};

// @desc    Expire a circular (published items whose validity window has ended)
// @route   PATCH /api/admin-officer/circulars/:id/expire
// @access  Private/AO
const expireCircular = async (req, res) => {
    const circular = await Circular.findById(req.params.id);
    if (!circular) {
        res.status(404);
        throw new Error('Circular not found');
    }
    if (circular.status === 'Archived') {
        res.status(400);
        throw new Error('An archived circular cannot be expired');
    }
    if (!circular.isPublished && circular.status !== 'Published') {
        res.status(400);
        throw new Error('Only published circulars can be expired');
    }

    circular.status = 'Expired';
    circular.isPublished = true;
    circular.expiredAt = new Date();
    await circular.save();
    res.json(circular);
};

/* ─── Meeting Schedule ────────────────────────────────────────────────────── */
// @desc    List meetings
// @route   GET /api/admin-officer/meetings
// @access  Private/AO
const getMeetings = async (req, res) => {
    const { status, from, to } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (from || to) {
        filter.scheduledDate = {
            ...(from ? { $gte: new Date(from) } : {}),
            ...(to ? { $lte: new Date(new Date(to).setHours(23, 59, 59, 999)) } : {})
        };
    }

    const meetings = await Meeting.find(filter)
        .populate('attendees', 'name staffId staffPosition facultyPosition email')
        .sort({ scheduledDate: -1 });
    res.json(meetings);
};

// @desc    Schedule a meeting
// @route   POST /api/admin-officer/meetings
// @access  Private/AO
const createMeeting = async (req, res) => {
    const { title, agenda, scheduledDate, startTime, endTime, roomId, venue, meetingLink, attendees } = req.body;
    if (!title || !scheduledDate) {
        res.status(400);
        throw new Error('Title and scheduled date are required');
    }

    // Facility venue: resolve a real Room record (falls back to free text when absent).
    let resolvedVenue = null;
    if (roomId) {
        resolvedVenue = await resolveRoomVenue(roomId);
        if (!resolvedVenue) {
            res.status(400);
            throw new Error('Selected room does not exist or is not active');
        }
    }

    const conflict = await findRoomConflict({ roomId, scheduledDate, startTime, endTime });
    if (conflict) {
        res.status(409);
        throw new Error(`Room ${resolvedVenue?.venue || roomId} is already booked for ${conflict.title} (${conflict.startTime} - ${conflict.endTime})`);
    }

    const attendeeList = Array.isArray(attendees) ? attendees : [];
    const meeting = await Meeting.create({
        title,
        agenda,
        scheduledDate,
        startTime,
        endTime,
        roomId: resolvedVenue?.roomId,
        venue: resolvedVenue?.venue || venue,
        meetingLink,
        attendees: attendeeList,
        status: 'Scheduled',
        createdBy: req.user._id,
        createdByName: req.user.name
    });

    // Invite notifications to every attendee
    for (const attendeeId of attendeeList) {
        await notifyUser(attendeeId, {
            title: `Meeting invite: ${title}`,
            message: `You have been invited to "${title}" on ${new Date(scheduledDate).toDateString()}${startTime ? ` at ${startTime}` : ''}${resolvedVenue?.venue ? ` (${resolvedVenue.venue})` : ''}.`,
            createdBy: req.user._id
        });
    }

    const populated = await Meeting.findById(meeting._id).populate('attendees', 'name staffId staffPosition facultyPosition email');
    res.status(201).json(populated);
};

// @desc    Update a meeting
// @route   PUT /api/admin-officer/meetings/:id
// @access  Private/AO
const updateMeeting = async (req, res) => {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
        res.status(404);
        throw new Error('Meeting not found');
    }
    if (meeting.status === 'Completed' || meeting.status === 'Cancelled') {
        res.status(400);
        throw new Error(`A ${meeting.status.toLowerCase()} meeting cannot be edited`);
    }

    const { title, agenda, scheduledDate, startTime, endTime, roomId, venue, meetingLink, attendees, minutes, followUp } = req.body;

    // If the facility room changed, re-resolve the venue & block conflicts.
    const nextRoomId = roomId !== undefined ? roomId : meeting.roomId;
    if (nextRoomId) {
        const conflict = await findRoomConflict({
            roomId: nextRoomId,
            scheduledDate: scheduledDate || meeting.scheduledDate,
            startTime: startTime || meeting.startTime,
            endTime: endTime || meeting.endTime,
            excludeId: meeting._id
        });
        if (conflict) {
            res.status(409);
            throw new Error('The selected room is already booked for an overlapping time');
        }
    }

    if (title !== undefined) meeting.title = title;
    if (agenda !== undefined) meeting.agenda = agenda;
    if (scheduledDate !== undefined) meeting.scheduledDate = scheduledDate;
    if (startTime !== undefined) meeting.startTime = startTime;
    if (endTime !== undefined) meeting.endTime = endTime;
    if (meetingLink !== undefined) meeting.meetingLink = meetingLink;
    if (attendees !== undefined) meeting.attendees = attendees;
    if (minutes !== undefined) meeting.minutes = minutes;
    if (followUp !== undefined) meeting.followUp = followUp;

    if (roomId !== undefined) {
        if (roomId) {
            const resolved = await resolveRoomVenue(roomId);
            if (!resolved) {
                res.status(400);
                throw new Error('Selected room does not exist or is not active');
            }
            meeting.roomId = resolved.roomId;
            meeting.venue = resolved.venue;
        } else {
            meeting.roomId = undefined;
            if (venue !== undefined) meeting.venue = venue;
        }
    } else if (venue !== undefined) {
        meeting.venue = venue;
    }

    await meeting.save();

    // Change notification to attendees
    for (const attendeeId of meeting.attendees) {
        await notifyUser(attendeeId, {
            title: `Meeting updated: ${meeting.title}`,
            message: `Details for "${meeting.title}" were updated.${meeting.scheduledDate ? ` New date: ${new Date(meeting.scheduledDate).toDateString()}` : ''}`,
            createdBy: req.user._id
        });
    }

    const populated = await Meeting.findById(meeting._id).populate('attendees', 'name staffId staffPosition facultyPosition email');
    res.json(populated);
};

// @desc    Delete a meeting
// @route   DELETE /api/admin-officer/meetings/:id
// @access  Private/AO
const deleteMeeting = async (req, res) => {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
        res.status(404);
        throw new Error('Meeting not found');
    }
    await meeting.deleteOne();
    res.json({ message: 'Meeting removed' });
};

// @desc    Update meeting status (cancel / complete / reschedule)
// @route   PATCH /api/admin-officer/meetings/:id/status
// @access  Private/AO
const setMeetingStatus = async (req, res) => {
    const { status, minutes, followUp } = req.body;
    if (!['Scheduled', 'Completed', 'Cancelled', 'Rescheduled'].includes(status)) {
        res.status(400);
        throw new Error('Invalid meeting status');
    }

    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
        res.status(404);
        throw new Error('Meeting not found');
    }

    // Transition guards: completed/cancelled are terminal; only Scheduled may move.
    if (meeting.status === 'Completed' || meeting.status === 'Cancelled') {
        res.status(400);
        throw new Error(`A ${meeting.status.toLowerCase()} meeting cannot be re-processed`);
    }
    if (status === 'Rescheduled') {
        res.status(400);
        throw new Error('Rescheduling must be done by editing the meeting date/time');
    }

    meeting.status = status;
    if (minutes !== undefined) meeting.minutes = minutes;
    if (followUp !== undefined) meeting.followUp = followUp;

    await meeting.save();

    // Status notifications to attendees
    if (status === 'Cancelled') {
        for (const attendeeId of meeting.attendees) {
            await notifyUser(attendeeId, {
                title: `Meeting cancelled: ${meeting.title}`,
                message: `The meeting "${meeting.title}" scheduled for ${new Date(meeting.scheduledDate).toDateString()} was cancelled.`,
                createdBy: req.user._id
            });
        }
    } else if (status === 'Completed') {
        for (const attendeeId of meeting.attendees) {
            await notifyUser(attendeeId, {
                title: `Meeting completed: ${meeting.title}`,
                message: `Minutes for "${meeting.title}" are now available.`,
                createdBy: req.user._id
            });
        }
    }

    const populated = await Meeting.findById(meeting._id).populate('attendees', 'name staffId staffPosition facultyPosition email');
    res.json(populated);
};

/* ─── Admin Reports ───────────────────────────────────────────────────────── */
// Shared aggregation helpers (all backend-computed, divide-by-zero safe).

const countBy = (list, keyFn) => list.reduce((acc, item) => {
    const k = keyFn(item);
    acc[k] = (acc[k] || 0) + 1;
    return acc;
}, {});

const pct = (numerator, denominator) =>
    denominator > 0 ? Math.round((numerator / denominator) * 1000) / 10 : 0;

const inDateRange = (date, from, to) => {
    const d = new Date(date);
    if (from && d < new Date(new Date(from).setHours(0, 0, 0, 0))) return false;
    if (to && d > new Date(new Date(to).setHours(23, 59, 59, 999))) return false;
    return true;
};

const buildHostelReport = async () => {
    const [hostels, blocks, floors, rooms, beds, activeBeds, occupiedBeds, activeAllocations] = await Promise.all([
        Hostel.find().lean(),
        HostelBlock.find().lean(),
        HostelFloor.find().lean(),
        HostelRoom.find().lean(),
        HostelBed.countDocuments(),
        HostelBed.countDocuments({ status: 'Available' }),
        HostelBed.countDocuments({ status: 'Occupied' }),
        HostelAllocation.countDocuments({ isActive: true })
    ]);

    return {
        hostels: hostels.length,
        activeHostels: hostels.filter(h => h.status === 'Active').length,
        blocks: blocks.length,
        floors: floors.length,
        rooms: rooms.length,
        beds: beds,
        activeBeds,
        occupiedBeds,
        activeAllocations,
        occupancyRate: pct(occupiedBeds, activeBeds),
        bedsByStatus: {
            Available: activeBeds,
            Occupied: occupiedBeds,
            Inactive: Math.max(beds - activeBeds - occupiedBeds, 0)
        },
        byHostel: await Promise.all(hostels.map(async (h) => {
            const [hb, hf, hr, hbed, hOcc] = await Promise.all([
                HostelBlock.countDocuments({ hostel: h._id }),
                HostelFloor.countDocuments({ hostel: h._id }),
                HostelRoom.countDocuments({ hostel: h._id }),
                HostelBed.countDocuments({ hostel: h._id }),
                HostelBed.countDocuments({ hostel: h._id, status: 'Occupied' })
            ]);
            return { name: h.name, code: h.code, blocks: hb, floors: hf, rooms: hr, beds: hbed, occupied: hOcc };
        }))
    };
};

const buildFacilitiesReport = async () => {
    const [buildings, activeBuildings, floors, rooms, activeRooms, roomsByType, totalCapacity] = await Promise.all([
        Building.countDocuments(),
        Building.countDocuments({ status: 'Active' }),
        Floor.countDocuments(),
        Room.countDocuments(),
        Room.countDocuments({ status: 'Active' }),
        Room.aggregate([
            { $group: { _id: '$roomType', count: { $sum: 1 }, totalCapacity: { $sum: '$capacity' } } },
            { $sort: { count: -1 } }
        ]),
        Room.aggregate([
            { $match: { status: 'Active' } },
            { $group: { _id: null, total: { $sum: '$capacity' } } }
        ])
    ]);

    return {
        buildings,
        activeBuildings,
        floors,
        rooms,
        activeRooms,
        totalActiveCapacity: totalCapacity[0]?.total || 0,
        roomsByType
    };
};

const buildMessReport = async () => {
    const menus = await MessMenu.find().lean();
    const published = menus.filter(m => m.published);
    return {
        totalEntries: menus.length,
        publishedEntries: published.length,
        publishedRate: pct(published.length, menus.length),
        byMeal: countBy(menus, m => m.meal),
        publishedByMeal: countBy(published, m => m.meal),
        byDay: countBy(menus, m => `Day ${m.dayOfWeek}`),
        coverage: published.length / Math.max(menus.length, 1) * 100
    };
};

// @desc    Overview report aggregating all AO modules
// @route   GET /api/admin-officer/reports/overview
// @access  Private/AO
const getOverviewReport = async (req, res) => {
    const [teaching, nonTeaching, leave, docs, circulars, meetings, hostelReport, facilitiesReport, messReport] = await Promise.all([
        User.find({ role: 'faculty' }).select('workStatus facultyPosition department name'),
        User.find({ role: 'staff' }).select('workStatus adminWorkStatus staffPosition staffDepartment name'),
        LeaveRequest.find().lean(),
        DocumentVerification.find().lean(),
        Circular.find().lean(),
        Meeting.find().lean(),
        buildHostelReport(),
        buildFacilitiesReport(),
        buildMessReport()
    ]);

    const reports = {
        staff: {
            totalTeaching: teaching.length,
            totalNonTeaching: nonTeaching.length,
            totalStaff: teaching.length + nonTeaching.length,
            activeTeaching: teaching.filter(u => getEmploymentStatus(u) === 'Active').length,
            activeNonTeaching: nonTeaching.filter(u => getEmploymentStatus(u) === 'Active').length,
            byFacultyPosition: countBy(teaching, u => u.facultyPosition || 'Unassigned'),
            byStaffPosition: countBy(nonTeaching, u => u.staffPosition || 'Unassigned')
        },
        leave: {
            total: leave.length,
            pending: leave.filter(l => l.status === 'Pending').length,
            approved: leave.filter(l => l.status === 'Approved').length,
            rejected: leave.filter(l => l.status === 'Rejected').length,
            cancelled: leave.filter(l => l.status === 'Cancelled').length,
            daysRequested: leave.reduce((s, l) => s + (Number(l.days) || 0), 0),
            byType: countBy(leave, l => l.leaveType || 'Other'),
            byDepartment: countBy(leave, l => l.staffDepartment || 'Unassigned')
        },
        documents: {
            total: docs.length,
            pending: docs.filter(d => d.status === 'Pending').length,
            verified: docs.filter(d => d.status === 'Verified').length,
            rejected: docs.filter(d => d.status === 'Rejected').length,
            correctionRequired: docs.filter(d => d.status === 'Correction Required').length,
            byType: countBy(docs, d => d.documentType || 'General'),
            bySource: countBy(docs, d => d.source || 'ao-registration')
        },
        circulars: {
            total: circulars.length,
            published: circulars.filter(c => c.isPublished).length,
            drafts: circulars.filter(c => !c.isPublished).length,
            byStatus: countBy(circulars, c => c.status || (c.isPublished ? 'Published' : 'Draft'))
        },
        meetings: {
            total: meetings.length,
            scheduled: meetings.filter(m => m.status === 'Scheduled').length,
            completed: meetings.filter(m => m.status === 'Completed').length,
            cancelled: meetings.filter(m => m.status === 'Cancelled').length,
            rescheduled: meetings.filter(m => m.status === 'Rescheduled').length,
            upcoming: meetings.filter(m => m.status === 'Scheduled' && new Date(m.scheduledDate) >= new Date()).length
        },
        hostel: hostelReport,
        facilities: facilitiesReport,
        mess: messReport
    };

    res.json(reports);
};

// @desc    Staff report (position / employment distribution)
// @route   GET /api/admin-officer/reports/staff
// @access  Private/AO
const getStaffReport = async (req, res) => {
    const [teaching, nonTeaching] = await Promise.all([
        User.find({ role: 'faculty' }).select('workStatus facultyPosition department gender'),
        User.find({ role: 'staff' }).select('workStatus adminWorkStatus staffPosition staffDepartment gender')
    ]);

    const count = (list, keyFn) => list.reduce((acc, u) => {
        const k = keyFn(u);
        acc[k] = (acc[k] || 0) + 1;
        return acc;
    }, {});

    res.json({
        teaching: {
            byPosition: count(teaching, u => u.facultyPosition || 'Unassigned'),
            byDepartment: count(teaching, u => u.department || 'Unassigned'),
            byStatus: count(teaching, u => getEmploymentStatus(u)),
            byGender: count(teaching, u => u.gender || 'Unknown'),
            total: teaching.length
        },
        nonTeaching: {
            byPosition: count(nonTeaching, u => u.staffPosition || 'Unassigned'),
            byDepartment: count(nonTeaching, u => u.staffDepartment || 'Unassigned'),
            byStatus: count(nonTeaching, u => getEmploymentStatus(u)),
            byGender: count(nonTeaching, u => u.gender || 'Unknown'),
            total: nonTeaching.length
        }
    });
};

// @desc    Full aggregated report (all AO modules incl. hostel/facilities/mess) with filters
// @route   GET /api/admin-officer/reports/full
// @access  Private/AO
const getFullReport = async (req, res) => {
    const { from, to, department } = req.query;

    const [teaching, nonTeaching, leave, docs, circulars, meetings, hostelReport, facilitiesReport, messReport] = await Promise.all([
        User.find({ role: 'faculty' }).select('workStatus facultyPosition department gender'),
        User.find({ role: 'staff' }).select('workStatus adminWorkStatus staffPosition staffDepartment gender'),
        LeaveRequest.find().lean(),
        DocumentVerification.find().lean(),
        Circular.find().lean(),
        Meeting.find().lean(),
        buildHostelReport(),
        buildFacilitiesReport(),
        buildMessReport()
    ]);

    const deptFilter = (dept) => {
        if (!department) return true;
        return (dept || '').toLowerCase().includes(department.toLowerCase());
    };

    const leaveFiltered = leave.filter(l => inDateRange(l.startDate, from, to) && deptFilter(l.staffDepartment));
    const docsFiltered = docs.filter(d => inDateRange(d.createdAt, from, to) && deptFilter(d.ownerDepartment));
    const meetingsFiltered = meetings.filter(m => inDateRange(m.scheduledDate, from, to));
    const circularsFiltered = circulars.filter(c => inDateRange(c.createdAt, from, to));

    const now = new Date();
    const circularByStatus = countBy(circularsFiltered, c => {
        const isPublished = c.isPublished || c.status === 'Published';
        if (isPublished && c.expiryDate && new Date(c.expiryDate) < now) return 'Expired';
        return c.status || (isPublished ? 'Published' : 'Draft');
    });

    const meetingsByMonth = countBy(meetingsFiltered, m => {
        const d = new Date(m.scheduledDate);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });

    res.json({
        generatedAt: new Date(),
        filters: { from: from || null, to: to || null, department: department || null },
        staff: {
            totalTeaching: teaching.length,
            totalNonTeaching: nonTeaching.length,
            totalStaff: teaching.length + nonTeaching.length,
            teaching: {
                byPosition: countBy(teaching, u => u.facultyPosition || 'Unassigned'),
                byDepartment: countBy(teaching, u => u.department || 'Unassigned'),
                byStatus: countBy(teaching, u => getEmploymentStatus(u)),
                byGender: countBy(teaching, u => u.gender || 'Unknown')
            },
            nonTeaching: {
                byPosition: countBy(nonTeaching, u => u.staffPosition || 'Unassigned'),
                byDepartment: countBy(nonTeaching, u => u.staffDepartment || 'Unassigned'),
                byStatus: countBy(nonTeaching, u => getEmploymentStatus(u)),
                byGender: countBy(nonTeaching, u => u.gender || 'Unknown')
            }
        },
        leave: {
            total: leaveFiltered.length,
            pending: leaveFiltered.filter(l => l.status === 'Pending').length,
            approved: leaveFiltered.filter(l => l.status === 'Approved').length,
            rejected: leaveFiltered.filter(l => l.status === 'Rejected').length,
            cancelled: leaveFiltered.filter(l => l.status === 'Cancelled').length,
            daysRequested: leaveFiltered.reduce((s, l) => s + (Number(l.days) || 0), 0),
            byType: countBy(leaveFiltered, l => l.leaveType || 'Other'),
            byDepartment: countBy(leaveFiltered, l => l.staffDepartment || 'Unassigned')
        },
        documents: {
            total: docsFiltered.length,
            pending: docsFiltered.filter(d => d.status === 'Pending').length,
            verified: docsFiltered.filter(d => d.status === 'Verified').length,
            rejected: docsFiltered.filter(d => d.status === 'Rejected').length,
            correctionRequired: docsFiltered.filter(d => d.status === 'Correction Required').length,
            byType: countBy(docsFiltered, d => d.documentType || 'General'),
            bySource: countBy(docsFiltered, d => d.source || 'ao-registration')
        },
        circulars: {
            total: circularsFiltered.length,
            byStatus: circularByStatus
        },
        meetings: {
            total: meetingsFiltered.length,
            scheduled: meetingsFiltered.filter(m => m.status === 'Scheduled').length,
            completed: meetingsFiltered.filter(m => m.status === 'Completed').length,
            cancelled: meetingsFiltered.filter(m => m.status === 'Cancelled').length,
            rescheduled: meetingsFiltered.filter(m => m.status === 'Rescheduled').length,
            upcoming: meetingsFiltered.filter(m => m.status === 'Scheduled' && new Date(m.scheduledDate) >= now).length,
            byMonth: meetingsByMonth
        },
        hostel: hostelReport,
        facilities: facilitiesReport,
        mess: messReport
    });
};

module.exports = {
    getStaff,
    getStaffById,
    updateStaff,
    deactivateStaff,
    getLeaveRequests,
    getLeaveById,
    decideLeave,
    getDocuments,
    getDocumentById,
    createDocument,
    decideDocument,
    getCirculars,
    createCircular,
    updateCircular,
    deleteCircular,
    togglePublishCircular,
    archiveCircular,
    expireCircular,
    getMeetings,
    createMeeting,
    updateMeeting,
    deleteMeeting,
    setMeetingStatus,
    getOverviewReport,
    getStaffReport,
    getFullReport
};