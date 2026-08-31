const AcademicEvent = require('../models/AcademicEvent');
const AcademicYear = require('../models/AcademicYear');
const { sendCalendarNotification } = require('../services/calendarNotificationService');

/* ─── Helpers ───────────────────────────────────────────────── */
const getPosition = (user) => user.facultyPosition || user.staffPosition || user.role;

const getUserName = (user) => user.name || 'Unknown';

// Categories that require Dean approval before publishing
const APPROVAL_REQUIRED_CATEGORIES = ['University', 'Department', 'Examination'];

// Positions that can create events, mapped to allowed categories
const CREATOR_PERMISSIONS = {
    'HOD': ['Department'],
    'Dean': [],
    'Professor': ['Faculty'],
    'Associate Professor': ['Faculty'],
    'Assistant Professor': ['Faculty'],
    'Lecturer': ['Faculty'],
    'Lab Instructor': ['Faculty'],
    'Teaching Assistant': ['Faculty'],
    'Registrar': ['University', 'Holiday'],
    'Examination Officer': ['Examination'],
    'Placement Officer': ['Placement'],
    'Hostel Warden': ['Hostel'],
    'Transport Manager': ['Transport'],
    'Librarian': ['Library'],
    'Finance Officer': ['Finance'],
    'admin': ['University', 'Department', 'Examination', 'Faculty', 'Placement', 'Hostel', 'Transport', 'Library', 'Finance', 'Holiday', 'Other']
};

const canCreate = (user, category) => {
    if (user.role === 'admin') return true;
    const position = getPosition(user);
    const allowed = CREATOR_PERMISSIONS[position] || [];
    return allowed.includes(category);
};

/* ─── CREATE EVENT ──────────────────────────────────────────── */
const createEvent = async (req, res) => {
    try {
        const user = req.user;
        const { eventCategory, academicYear, semester } = req.body;

        if (!canCreate(user, eventCategory)) {
            return res.status(403).json({
                success: false,
                message: `Your position (${getPosition(user)}) is not authorized to create ${eventCategory} events.`
            });
        }

        // Auto-publish settings
        const autoPublishCategories = ['Faculty', 'Placement', 'Hostel', 'Transport', 'Library', 'Finance'];
        const shouldAutoPublish = autoPublishCategories.includes(eventCategory);

        // Find parent semester status if University, Exam or Dept category
        let eventStatus = shouldAutoPublish ? 'Approved' : 'Draft';
        let isPub = shouldAutoPublish;

        if (!shouldAutoPublish && academicYear && semester) {
            const ay = await AcademicYear.findOne({ label: academicYear }).lean();
            if (ay) {
                const sem = ay.semesters.find(s => s.name === semester);
                if (sem && sem.status === 'Published') {
                    eventStatus = 'Approved';
                    isPub = true;
                }
            }
        }

        const eventData = {
            ...req.body,
            attachmentUrl: req.file ? `/uploads/${req.file.filename}` : undefined,
            creatorId: user._id,
            creatorName: getUserName(user),
            creatorPosition: getPosition(user),
            creatorRole: user.role,
            autoPublish: shouldAutoPublish,
            approvalStatus: eventStatus,
            isPublished: isPub,
            publishedAt: isPub ? new Date() : undefined,
            publishedBy: isPub ? user._id : undefined,
            publishedByName: isPub ? getUserName(user) : undefined,
        };

        const event = new AcademicEvent(eventData);
        event.addAudit('Created', user._id, getUserName(user), `Event created as ${eventData.approvalStatus}`);
        await event.save();

        if (isPub) {
            sendCalendarNotification('published', event, user).catch(console.error);
        }

        res.status(201).json({ success: true, data: event });
    } catch (err) {
        console.error('[CalendarCtrl] createEvent:', err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── GET EVENTS (Student personalized merged view) ─────────── */
const getStudentCalendar = async (req, res) => {
    try {
        const user = req.user;
        const { academicYear, semester, category } = req.query;

        // Build category filter
        let categoryFilter = {};
        if (category) categoryFilter = { eventCategory: category };

        // Determine matching AcademicYear and Semester if none provided
        let targetYear = academicYear;
        let targetSemester = semester;

        if (!targetYear || !targetSemester) {
            const today = new Date();
            const activeYear = await AcademicYear.findOne({
                startDate: { $lte: today },
                endDate: { $gte: today }
            }).lean() || await AcademicYear.findOne().sort({ startDate: -1 }).lean();

            if (activeYear) {
                targetYear = activeYear.label;
                const matchSem = activeYear.semesters.find(s => s.startDate <= today && s.endDate >= today) || activeYear.semesters[0];
                targetSemester = matchSem ? matchSem.name : 'Semester I';
            }
        }

        const baseFilter = {
            isPublished: true,
            isArchived: false,
            ...categoryFilter,
            $or: [
                // Merges standard events for this academic period
                {
                    academicYear: targetYear,
                    semester: targetSemester,
                    visibilityScope: 'All'
                },
                // Dept events
                {
                    academicYear: targetYear,
                    semester: targetSemester,
                    visibilityScope: 'Department',
                    department: user.department
                },
                // Division & class coursework events
                {
                    academicYear: targetYear,
                    semester: targetSemester,
                    visibilityScope: 'Division',
                    department: user.department,
                    targetSemester: user.semester,
                    division: user.division
                },
                {
                    academicYear: targetYear,
                    semester: targetSemester,
                    visibilityScope: 'Subject',
                    department: user.department
                },
                // Hostel events
                ...(user.isHostelite ? [{ visibilityScope: 'Hostel' }] : []),
                // Transport events
                { visibilityScope: 'Transport' },
                // Placement drives
                { visibilityScope: 'Placement-Eligible', department: user.department }
            ]
        };

        const events = await AcademicEvent.find(baseFilter)
            .sort({ startDate: 1 })
            .select('-versions -auditLog')
            .lean();

        res.json({
            success: true,
            data: events,
            currentPeriod: { academicYear: targetYear, semester: targetSemester }
        });
    } catch (err) {
        console.error('[CalendarCtrl] getStudentCalendar:', err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── GET EVENTS (Creator's own events) ─────────────────────── */
const getMyEvents = async (req, res) => {
    try {
        const events = await AcademicEvent.find({
            creatorId: req.user._id,
            isArchived: false
        })
            .sort({ startDate: 1 })
            .select('-versions -auditLog')
            .lean();

        res.json({ success: true, data: events });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── GET EVENTS (Admin — all events) ───────────────────────── */
const getAllEvents = async (req, res) => {
    try {
        const { status, category, archived, search, academicYear, semester } = req.query;
        const filter = {};

        if (status) filter.approvalStatus = status;
        if (category) filter.eventCategory = category;
        if (academicYear) filter.academicYear = academicYear;
        if (semester) filter.semester = semester;
        if (archived !== undefined) filter.isArchived = archived === 'true';
        else filter.isArchived = false;
        if (search) filter.title = { $regex: search, $options: 'i' };

        const events = await AcademicEvent.find(filter)
            .sort({ startDate: 1 })
            .select('-versions')
            .lean();

        res.json({ success: true, data: events });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── GET EVENTS (Dean dashboard) ───────────────────────────── */
const getDeanDashboard = async (req, res) => {
    try {
        const years = await AcademicYear.find().lean();
        const pendingSemesters = [];
        const publishedSemesters = [];
        const rejectedSemesters = [];

        for (const y of years) {
            for (const sem of y.semesters) {
                const eventCount = await AcademicEvent.countDocuments({
                    academicYear: y.label,
                    semester: sem.name,
                    isArchived: false
                });

                const semObj = {
                    academicYearLabel: y.label,
                    academicYearId: y._id,
                    semesterId: sem._id,
                    semesterName: sem.name,
                    status: sem.status,
                    totalEvents: eventCount,
                    submittedAt: sem.submittedAt,
                    submittedBy: sem.submittedBy,
                    approvedAt: sem.approvedAt,
                    approvedBy: sem.approvedBy,
                    rejectionReason: sem.rejectionReason,
                    changesRequested: sem.changesRequested
                };

                if (sem.status === 'Under Review') {
                    pendingSemesters.push(semObj);
                } else if (sem.status === 'Published') {
                    publishedSemesters.push(semObj);
                } else if (sem.status === 'Rejected' || sem.status === 'Changes-Requested') {
                    rejectedSemesters.push(semObj);
                }
            }
        }

        res.json({
            success: true,
            data: {
                pending: pendingSemesters,
                published: publishedSemesters,
                rejected: rejectedSemesters,
                total: pendingSemesters.length + publishedSemesters.length + rejectedSemesters.length
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── GET EVENTS (Registrar dashboard) ──────────────────────── */
const getRegistrarDashboard = async (req, res) => {
    try {
        const today = new Date();
        const academicYears = await AcademicYear.find().lean();

        // Calculate stats
        let currentYearLabel = 'None';
        let currentSemesterName = 'None';
        let totalEvents = 0;
        let pendingCount = 0;
        let publishedCount = 0;
        let archivedCount = 0;

        const yearsWithDetails = await Promise.all(academicYears.map(async (y) => {
            const isCurrent = y.startDate <= today && y.endDate >= today;
            if (isCurrent) currentYearLabel = y.label;

            let yearEventsCount = 0;
            const updatedSemesters = await Promise.all(y.semesters.map(async (s) => {
                const eventCount = await AcademicEvent.countDocuments({
                    academicYear: y.label,
                    semester: s.name,
                    isArchived: false
                });
                yearEventsCount += eventCount;

                if (isCurrent && s.startDate <= today && s.endDate >= today) {
                    currentSemesterName = s.name;
                    totalEvents = eventCount;
                }

                if (s.status === 'Under Review') pendingCount++;
                if (s.status === 'Published') publishedCount++;
                if (s.status === 'Archived') archivedCount++;

                return {
                    ...s,
                    totalEvents: eventCount
                };
            }));

            return {
                ...y,
                semesters: updatedSemesters,
                totalEvents: yearEventsCount
            };
        }));

        res.json({
            success: true,
            data: {
                stats: {
                    totalAcademicYears: academicYears.length,
                    currentAcademicYear: currentYearLabel,
                    currentSemester: currentSemesterName,
                    totalSemesterEvents: totalEvents,
                    pendingApproval: pendingCount,
                    publishedSemesters: publishedCount,
                    archivedSemesters: archivedCount
                },
                academicYears: yearsWithDetails
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── GET EVENTS (HOD dept calendar) ────────────────────────── */
const getHODCalendar = async (req, res) => {
    try {
        const user = req.user;
        const department = user.department;

        const [myEvents, deptPublished] = await Promise.all([
            AcademicEvent.find({ creatorId: user._id, isArchived: false })
                .select('-versions -auditLog').lean(),
            AcademicEvent.find({
                isPublished: true,
                isArchived: false,
                $or: [
                    { eventCategory: 'University' },
                    { eventCategory: 'Holiday' },
                    { eventCategory: 'Examination' },
                    { eventCategory: 'Department', department }
                ]
            }).select('-versions -auditLog').lean()
        ]);

        res.json({ success: true, data: { myEvents, deptPublished } });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── GET EVENTS (Faculty calendar) ─────────────────────────── */
const getFacultyCalendar = async (req, res) => {
    try {
        const user = req.user;
        const { academicYear, semester } = req.query;
        const base = { isArchived: false };
        if (academicYear) base.academicYear = academicYear;
        if (semester) base.semester = semester;

        const [myEvents, universityEvents, deptEvents, examEvents] = await Promise.all([
            AcademicEvent.find({ ...base, creatorId: user._id })
                .select('-versions -auditLog').lean(),
            AcademicEvent.find({ ...base, eventCategory: { $in: ['University', 'Holiday'] }, isPublished: true })
                .select('-versions -auditLog').lean(),
            AcademicEvent.find({ ...base, eventCategory: 'Department', department: user.department, isPublished: true })
                .select('-versions -auditLog').lean(),
            AcademicEvent.find({ ...base, eventCategory: 'Examination', isPublished: true })
                .select('-versions -auditLog').lean()
        ]);

        res.json({ success: true, data: { myEvents, universityEvents, deptEvents, examEvents } });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── GET SINGLE EVENT ──────────────────────────────────────── */
const getEventById = async (req, res) => {
    try {
        const event = await AcademicEvent.findById(req.params.id).lean();
        if (!event) return res.status(404).json({ success: false, message: 'Event not found' });
        res.json({ success: true, data: event });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── UPDATE EVENT ──────────────────────────────────────────── */
const updateEvent = async (req, res) => {
    try {
        const user = req.user;
        const event = await AcademicEvent.findById(req.params.id);
        if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

        if (event.creatorId.toString() !== user._id.toString() && user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Not authorized to edit this event' });
        }

        event.takeSnapshot(user._id, getUserName(user), req.body.changeNote || 'Updated');
        event.addAudit('Updated', user._id, getUserName(user), req.body.changeNote || 'Event updated');

        const { approvalStatus, isPublished, approvedBy, publishedBy, versions, auditLog, ...updates } = req.body;
        if (req.file) updates.attachmentUrl = `/uploads/${req.file.filename}`;
        Object.assign(event, updates);

        if (event.approvalStatus === 'Rejected' || event.approvalStatus === 'Changes-Requested') {
            event.approvalStatus = 'Draft';
        }

        await event.save();
        res.json({ success: true, data: event });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── DELETE EVENT (soft delete) ────────────────────────────── */
const deleteEvent = async (req, res) => {
    try {
        const user = req.user;
        const event = await AcademicEvent.findById(req.params.id);
        if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

        if (event.creatorId.toString() !== user._id.toString() && user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        event.isArchived = true;
        event.archivedAt = new Date();
        event.archivedBy = user._id;
        event.addAudit('Deleted', user._id, getUserName(user), 'Soft deleted');
        await event.save();

        res.json({ success: true, message: 'Event removed' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── SUBMIT SEMESTER FOR APPROVAL ──────────────────────────── */
const submitSemesterForApproval = async (req, res) => {
    try {
        const { academicYear, semesterName } = req.body;

        const ay = await AcademicYear.findOne({ label: academicYear });
        if (!ay) return res.status(404).json({ success: false, message: 'Academic Year not found' });

        const sem = ay.semesters.find(s => s.name === semesterName);
        if (!sem) return res.status(404).json({ success: false, message: 'Semester not found' });

        // Update semester status
        sem.status = 'Under Review';
        sem.submittedAt = new Date();
        sem.submittedBy = req.user._id;

        if (ay.status === 'Not Started' || ay.status === 'Draft') {
            ay.status = 'Under Review';
        }

        await ay.save();

        // Update events
        const result = await AcademicEvent.updateMany(
            { academicYear, semester: semesterName, isArchived: false, approvalStatus: { $in: ['Draft', 'Rejected', 'Changes-Requested'] } },
            { $set: { approvalStatus: 'Pending', submittedAt: new Date() } }
        );

        // Send Notification to Dean
        const eventMock = { title: `${semesterName} Plan`, eventCategory: 'University', creatorId: req.user._id };
        sendCalendarNotification('submitted', eventMock, req.user).catch(console.error);

        res.json({ success: true, message: `Semester submitted for Dean approval. Updated ${result.modifiedCount} events.` });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── DEAN APPROVE SEMESTER (Publish) ────────────────────────── */
const approveSemester = async (req, res) => {
    try {
        const { academicYear, semesterName } = req.body;
        const user = req.user;

        const ay = await AcademicYear.findOne({ label: academicYear });
        if (!ay) return res.status(404).json({ success: false, message: 'Academic Year not found' });

        const sem = ay.semesters.find(s => s.name === semesterName);
        if (!sem) return res.status(404).json({ success: false, message: 'Semester not found' });

        sem.status = 'Published';
        sem.approvedAt = new Date();
        sem.approvedBy = user._id;

        ay.status = 'Published';
        await ay.save();

        // Approve and publish all events
        await AcademicEvent.updateMany(
            { academicYear, semester: semesterName, isArchived: false },
            {
                $set: {
                    approvalStatus: 'Approved',
                    isPublished: true,
                    approvedBy: user._id,
                    approvedByName: getUserName(user),
                    approvedAt: new Date(),
                    publishedBy: user._id,
                    publishedByName: getUserName(user),
                    publishedAt: new Date()
                }
            }
        );

        // Send notifications
        const eventMock = { title: `${semesterName} Plan`, eventCategory: 'University', creatorId: sem.submittedBy || user._id };
        sendCalendarNotification('approved', eventMock, user).catch(console.error);

        // Also trigger general notification
        const pubMock = { title: `Semester Calendar for ${academicYear} - ${semesterName}`, eventCategory: 'University', visibilityScope: 'All' };
        sendCalendarNotification('published', pubMock, user).catch(console.error);

        res.json({ success: true, message: `${semesterName} has been approved and published.` });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── DEAN REJECT SEMESTER ─────────────────────────────────── */
const rejectSemester = async (req, res) => {
    try {
        const { academicYear, semesterName, reason } = req.body;
        const user = req.user;

        const ay = await AcademicYear.findOne({ label: academicYear });
        if (!ay) return res.status(404).json({ success: false, message: 'Academic Year not found' });

        const sem = ay.semesters.find(s => s.name === semesterName);
        if (!sem) return res.status(404).json({ success: false, message: 'Semester not found' });

        sem.status = 'Rejected';
        sem.rejectionReason = reason || 'No reason provided';
        await ay.save();

        // Mark events rejected
        await AcademicEvent.updateMany(
            { academicYear, semester: semesterName, isArchived: false, approvalStatus: 'Pending' },
            { $set: { approvalStatus: 'Rejected', rejectionReason: reason } }
        );

        const eventMock = { title: `${semesterName} Plan`, eventCategory: 'University', creatorId: sem.submittedBy || user._id, rejectionReason: reason };
        sendCalendarNotification('rejected', eventMock, user).catch(console.error);

        res.json({ success: true, message: `${semesterName} has been rejected.` });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── DEAN REQUEST CHANGES ──────────────────────────────────── */
const requestChangesSemester = async (req, res) => {
    try {
        const { academicYear, semesterName, comment } = req.body;
        const user = req.user;

        const ay = await AcademicYear.findOne({ label: academicYear });
        if (!ay) return res.status(404).json({ success: false, message: 'Academic Year not found' });

        const sem = ay.semesters.find(s => s.name === semesterName);
        if (!sem) return res.status(404).json({ success: false, message: 'Semester not found' });

        sem.status = 'Changes-Requested';
        sem.changesRequested = comment || 'No comments';
        await ay.save();

        await AcademicEvent.updateMany(
            { academicYear, semester: semesterName, isArchived: false, approvalStatus: 'Pending' },
            { $set: { approvalStatus: 'Changes-Requested', adminComment: comment } }
        );

        const eventMock = { title: `${semesterName} Plan`, eventCategory: 'University', creatorId: sem.submittedBy || user._id, adminComment: comment };
        sendCalendarNotification('changes_requested', eventMock, user).catch(console.error);

        res.json({ success: true, message: 'Changes requested.' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── RESTORE EVENT (Admin undelete) ───────────────────────── */
const restoreEvent = async (req, res) => {
    try {
        const user = req.user;
        if (user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Only admin can restore archived events' });
        }
        const event = await AcademicEvent.findById(req.params.id);
        if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

        event.isArchived = false;
        event.archivedAt = undefined;
        event.archivedBy = undefined;
        event.addAudit('Restored', user._id, getUserName(user), 'Admin restored archived event');
        await event.save();

        res.json({ success: true, message: 'Event restored', data: event });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── ARCHIVE SEMESTER ─────────────────────────────────────── */
const archiveSemester = async (req, res) => {
    try {
        const position = getPosition(req.user);
        if (position !== 'Registrar' && req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Only Registrar can archive semesters' });
        }

        const { academicYear, semesterName } = req.body;

        const ay = await AcademicYear.findOne({ label: academicYear });
        if (!ay) return res.status(404).json({ success: false, message: 'Academic Year not found' });

        const sem = ay.semesters.find(s => s.name === semesterName);
        if (!sem) return res.status(404).json({ success: false, message: 'Semester not found' });

        sem.status = 'Archived';
        sem.isArchived = true;
        sem.archivedAt = new Date();
        await ay.save();

        await AcademicEvent.updateMany(
            { academicYear, semester: semesterName },
            { $set: { isArchived: true, isPublished: false } }
        );

        res.json({ success: true, message: `Semester archived successfully.` });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── GET EVENTS PREVIEW ────────────────────────────────────── */
const getEventsPreview = async (req, res) => {
    try {
        const { academicYear, semester } = req.query;
        const events = await AcademicEvent.find({
            academicYear,
            semester,
            isArchived: false
        }).sort({ startDate: 1 }).lean();

        res.json({ success: true, data: events });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── GET VERSION HISTORY ───────────────────────────────────── */
const getVersionHistory = async (req, res) => {
    try {
        const event = await AcademicEvent.findById(req.params.id).select('versions versionNumber title');
        if (!event) return res.status(404).json({ success: false, message: 'Event not found' });
        res.json({ success: true, data: event.versions, currentVersion: event.versionNumber });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── GET AUDIT LOG ─────────────────────────────────────────── */
const getAuditLog = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            const position = getPosition(req.user);
            if (position !== 'Dean') {
                return res.status(403).json({ success: false, message: 'Not authorized' });
            }
        }
        const events = await AcademicEvent.find({ isArchived: false })
            .select('title auditLog eventCategory createdAt')
            .lean();

        const log = events.flatMap(e =>
            (e.auditLog || []).map(a => ({ ...a, eventTitle: e.title, eventId: e._id, eventCategory: e.eventCategory }))
        ).sort((a, b) => new Date(b.performedAt) - new Date(a.performedAt));

        res.json({ success: true, data: log });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── DUPLICATE SEMESTER (Registrar) ───────────────────────── */
const duplicateSemester = async (req, res) => {
    try {
        const { sourceAcademicYear, sourceSemester, targetAcademicYear, targetSemester } = req.body;

        const sourceEvents = await AcademicEvent.find({
            academicYear: sourceAcademicYear,
            semester: sourceSemester,
            isArchived: false,
            eventCategory: { $in: ['University', 'Holiday'] }
        }).lean();

        // Clear existing drafts in target first
        await AcademicEvent.deleteMany({
            academicYear: targetAcademicYear,
            semester: targetSemester,
            approvalStatus: 'Draft'
        });

        const newEvents = sourceEvents.map(e => ({
            ...e,
            _id: undefined,
            academicYear: targetAcademicYear,
            semester: targetSemester,
            approvalStatus: 'Draft',
            isPublished: false,
            approvedBy: undefined,
            approvedAt: undefined,
            publishedBy: undefined,
            publishedAt: undefined,
            versions: [],
            auditLog: [{
                action: 'Created',
                performedBy: req.user._id,
                performedByName: getUserName(req.user),
                performedAt: new Date(),
                details: `Duplicated from ${sourceAcademicYear} Sem ${sourceSemester}`
            }],
            versionNumber: 1,
            creatorId: req.user._id,
            creatorName: getUserName(req.user)
        }));

        const created = await AcademicEvent.insertMany(newEvents);
        res.status(201).json({ success: true, count: created.length, data: created });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── GENERATE TEMPLATE (Registrar) ─────────────────────────── */
const generateTemplate = async (req, res) => {
    try {
        const { academicYear, semester, startDate } = req.body;
        const start = new Date(startDate);

        // Delete existing Draft events for this semester before generating to avoid duplication
        await AcademicEvent.deleteMany({
            academicYear,
            semester,
            approvalStatus: 'Draft'
        });

        const templateEvents = [
            { title: 'Semester Start', eventType: 'Semester Start', offsetDays: 0, category: 'University', colorCode: '#2563eb' },
            { title: 'Registration Period', eventType: 'Registration', offsetDays: 1, category: 'University', colorCode: '#2563eb' },
            { title: 'Student Orientation', eventType: 'Orientation', offsetDays: 3, category: 'University', colorCode: '#2563eb' },
            { title: 'Mid Semester Examination Begin', eventType: 'Mid Semester Exam', offsetDays: 60, category: 'Examination', colorCode: '#dc2626' },
            { title: 'Mid Semester Examination End', eventType: 'Mid Semester Exam', offsetDays: 66, category: 'Examination', colorCode: '#dc2626' },
            { title: 'Practical Examination', eventType: 'Practical Exam', offsetDays: 90, category: 'Examination', colorCode: '#dc2626' },
            { title: 'Viva Schedule', eventType: 'Viva', offsetDays: 95, category: 'Examination', colorCode: '#dc2626' },
            { title: 'Departmental Workshops & Seminars', eventType: 'Workshop', offsetDays: 100, category: 'Department', colorCode: '#7c3aed' },
            { title: 'End Semester Examination Begin', eventType: 'End Semester Exam', offsetDays: 120, category: 'Examination', colorCode: '#dc2626' },
            { title: 'End Semester Examination End', eventType: 'End Semester Exam', offsetDays: 135, category: 'Examination', colorCode: '#dc2626' },
            { title: 'Result Declaration', eventType: 'Result Declaration', offsetDays: 145, category: 'Examination', colorCode: '#dc2626' },
            { title: 'Semester End', eventType: 'Semester End', offsetDays: 159, category: 'University', colorCode: '#2563eb' },
            { title: 'Winter/Summer Vacation', eventType: 'Vacation', offsetDays: 160, category: 'Holiday', colorCode: '#eab308' }
        ];

        const events = templateEvents.map(t => ({
            academicYear,
            semester,
            title: t.title,
            eventType: t.eventType,
            eventCategory: t.category,
            colorCode: t.colorCode,
            startDate: new Date(start.getTime() + t.offsetDays * 86400000),
            endDate: new Date(start.getTime() + t.offsetDays * 86400000),
            approvalStatus: 'Draft',
            isPublished: false,
            autoPublish: false,
            visibilityScope: 'All',
            creatorId: req.user._id,
            creatorName: getUserName(req.user),
            creatorPosition: getPosition(req.user),
            creatorRole: req.user.role,
            priority: 'High',
            versionNumber: 1,
            auditLog: [{
                action: 'Created',
                performedBy: req.user._id,
                performedByName: getUserName(req.user),
                performedAt: new Date(),
                details: 'Generated from standard template'
            }]
        }));

        const created = await AcademicEvent.insertMany(events);
        res.status(201).json({ success: true, count: created.length, data: created });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── ACADEMIC YEAR CRUD ─────────────────────────────────────── */
const createAcademicYear = async (req, res) => {
    try {
        const position = getPosition(req.user);
        if (position !== 'Registrar' && req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Only Registrar can create academic years' });
        }

        const { label } = req.body;
        const existing = await AcademicYear.findOne({ label });
        if (existing) {
            return res.status(400).json({ success: false, message: `Academic Year ${label} already exists` });
        }

        const years = label.split('-');
        const year1 = parseInt(years[0]) || new Date(req.body.startDate).getFullYear();
        const year2 = parseInt(years[1]) || (year1 + 1);

        const semesters = [
            {
                name: 'Semester I',
                startDate: new Date(year1, 6, 1),
                endDate: new Date(year1, 11, 31, 23, 59, 59),
                status: 'Draft',
                isArchived: false
            },
            {
                name: 'Semester II',
                startDate: new Date(year2, 0, 1),
                endDate: new Date(year2, 5, 30, 23, 59, 59),
                status: 'Draft',
                isArchived: false
            }
        ];

        const year = await AcademicYear.create({
            ...req.body,
            semesters,
            status: 'Draft',
            createdBy: req.user._id
        });

        res.status(201).json({ success: true, data: year });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(400).json({ success: false, message: `Academic Year ${req.body.label} already exists` });
        }
        res.status(500).json({ success: false, message: err.message });
    }
};

const getAcademicYears = async (req, res) => {
    try {
        const years = await AcademicYear.find().sort({ startDate: -1 }).lean();
        res.json({ success: true, data: years });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

const updateAcademicYear = async (req, res) => {
    try {
        const year = await AcademicYear.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!year) return res.status(404).json({ success: false, message: 'Academic year not found' });
        res.json({ success: true, data: year });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

const deleteAcademicYear = async (req, res) => {
    try {
        const position = getPosition(req.user);
        if (position !== 'Registrar' && req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Only Registrar can delete academic years' });
        }
        const year = await AcademicYear.findById(req.params.id);
        if (!year) return res.status(404).json({ success: false, message: 'Academic year not found' });

        // Remove all events belonging to this academic year
        await AcademicEvent.deleteMany({ academicYear: year.label });
        await AcademicYear.findByIdAndDelete(req.params.id);

        res.json({ success: true, message: `Academic Year ${year.label} and all associated events deleted` });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

/* ─── CALENDAR ANALYTICS (Admin) ────────────────────────────── */
const getAnalytics = async (req, res) => {
    try {
        const [byCategory, byStatus, byMonth, recentActivity] = await Promise.all([
            AcademicEvent.aggregate([
                { $match: { isArchived: false } },
                { $group: { _id: '$eventCategory', count: { $sum: 1 }, published: { $sum: { $cond: ['$isPublished', 1, 0] } } } }
            ]),
            AcademicEvent.aggregate([
                { $match: { isArchived: false } },
                { $group: { _id: '$approvalStatus', count: { $sum: 1 } } }
            ]),
            AcademicEvent.aggregate([
                { $match: { isArchived: false, startDate: { $gte: new Date(new Date().getFullYear(), 0, 1) } } },
                { $group: { _id: { month: { $month: '$startDate' } }, count: { $sum: 1 } } },
                { $sort: { '_id.month': 1 } }
            ]),
            AcademicEvent.find({ isArchived: false })
                .sort({ updatedAt: -1 })
                .limit(10)
                .select('title eventCategory approvalStatus isPublished updatedAt')
                .lean()
        ]);

        res.json({ success: true, data: { byCategory, byStatus, byMonth, recentActivity } });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

const getCurrentAcademicPeriod = async (req, res) => {
    try {
        const today = new Date();
        let academicYear = await AcademicYear.findOne({
            startDate: { $lte: today },
            endDate: { $gte: today }
        }).lean();

        if (!academicYear) {
            academicYear = await AcademicYear.findOne().sort({ startDate: -1 }).lean();
        }

        if (!academicYear) {
            return res.json({ success: true, data: null });
        }

        const currentSem = academicYear.semesters.find(s =>
            s.startDate <= today && s.endDate >= today
        ) || academicYear.semesters[0];

        res.json({
            success: true,
            data: {
                academicYearLabel: academicYear.label,
                academicYearId: academicYear._id,
                semesterName: currentSem ? currentSem.name : 'Semester I'
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

module.exports = {
    createEvent,
    getStudentCalendar,
    getMyEvents,
    getAllEvents,
    getDeanDashboard,
    getRegistrarDashboard,
    getHODCalendar,
    getFacultyCalendar,
    getEventById,
    updateEvent,
    deleteEvent,
    restoreEvent,
    submitSemesterForApproval,
    approveSemester,
    rejectSemester,
    requestChangesSemester,
    archiveSemester,
    getEventsPreview,
    getVersionHistory,
    getAuditLog,
    duplicateSemester,
    generateTemplate,
    createAcademicYear,
    getAcademicYears,
    updateAcademicYear,
    deleteAcademicYear,
    getAnalytics,
    getCurrentAcademicPeriod
};
