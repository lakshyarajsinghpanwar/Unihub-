const ExamSchedule = require('../models/ExamSchedule');
const User = require('../models/User');
const Subject = require('../models/Subject');
const AcademicYear = require('../models/AcademicYear');
const CourseAllocation = require('../models/CourseAllocation');
const AcademicEvent = require('../models/AcademicEvent');
const Notification = require('../models/Notification');
const { normalizeDepartmentName: _normDept } = require('../utils/departmentUtils');

function escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Shared room-booking conflict filter: room is booked if another live exam on the same
// date claims it (via `room` or its room-number `venue`) during an overlapping slot.
const buildRoomConflictFilter = (roomDoc, date, startTime, endTime, excludeId) => {
    const filter = {
        examDate: date,
        isActive: true,
        status: { $nin: ['archived', 'rejected'] },
        $and: [
            { $or: [{ room: roomDoc._id }, { venue: new RegExp(`^${escapeRegex(String(roomDoc.roomNumber))}$`, 'i') }] },
            {
                $or: [
                    { startTime: { $lt: endTime, $gte: startTime } },
                    { endTime: { $gt: startTime, $lte: endTime } },
                    { startTime: { $lte: startTime }, endTime: { $gte: endTime } },
                ],
            },
        ],
    };
    if (excludeId) filter._id = { $ne: excludeId };
    return filter;
};

const buildFilter = (query, user) => {
    const filter = { isActive: true };
    if (query.academicYear) filter.academicYear = query.academicYear;
    if (query.semester) filter.semester = Number(query.semester);
    if (query.department) filter.department = query.department;
    if (query.division) filter.division = query.division;
    if (query.subject) filter.subject = query.subject;
    if (query.examType) filter.examType = query.examType;
    if (query.status) filter.status = query.status;
    if (query.priority) filter.priority = query.priority;
    if (query.approvalLevel) filter.approvalLevel = query.approvalLevel;
    return filter;
};

const syncAcademicCalendar = async (exam, action, reqUser) => {
    if (action === 'delete' && exam.academicEventRef) {
        await AcademicEvent.findByIdAndDelete(exam.academicEventRef);
        return;
    }
    if (action === 'publish') {
        const eventData = {
            title: `${exam.examType} - ${exam.subject}`,
            description: `${exam.examType} exam for ${exam.subject} (${exam.division})`,
            startDate: exam.examDate,
            endDate: exam.examDate,
            startTime: exam.startTime,
            endTime: exam.endTime,
            eventCategory: 'Examination',
            eventType: exam.examType,
            department: exam.department,
            targetSemester: exam.semester,
            division: exam.division,
            subjectName: exam.subject,
            venue: exam.venue,
            creatorId: exam.createdBy,
            sourceModule: 'ExamSchedule',
            sourceId: exam._id,
            approvalStatus: 'Approved',
            isPublished: true,
            autoPublish: true,
            visibilityScope: 'Department',
        };
        if (exam.academicEventRef) {
            await AcademicEvent.findByIdAndUpdate(exam.academicEventRef, eventData);
        } else {
            const event = await AcademicEvent.create(eventData);
            await ExamSchedule.findByIdAndUpdate(exam._id, { academicEventRef: event._id });
        }
    }
    if (action === 'unpublish' && exam.academicEventRef) {
        await AcademicEvent.findByIdAndUpdate(exam.academicEventRef, { isPublished: false, isArchived: true, archivedAt: new Date() });
    }
};

const notifyExamAction = async (action, exam, actor) => {
    try {
        const titleMap = {
            created: 'Exam Draft Created',
            sent_to_registrar: 'Exam Sent to Registrar',
            sent_to_dean: 'Exam Sent for Dean Approval',
            approved: 'Exam Approved',
            rejected: 'Exam Rejected',
            published: 'Exam Published',
            archived: 'Exam Archived',
            updated: 'Exam Updated',
            cancelled: 'Exam Cancelled',
        };
        const title = titleMap[action] || 'Exam Update';
        const message = `${title}: ${exam.subject} (${exam.examType}) for ${exam.division} on ${exam.examDate?.toISOString?.()?.split('T')[0] || exam.examDate}`;

        const targets = [];
        if (action === 'sent_to_registrar') {
            const registrars = await User.find({ role: 'staff', staffPosition: 'Registrar' });
            targets.push(...registrars.map(u => u._id));
        } else if (action === 'sent_to_dean') {
            const deans = await User.find({ role: 'faculty', facultyPosition: 'Dean' });
            targets.push(...deans.map(u => u._id));
        } else if (action === 'approved' || action === 'rejected') {
            targets.push(exam.managedBy || exam.createdBy);
        } else if (action === 'published') {
            const faculty = await User.find({
                role: 'faculty',
                department: exam.department,
                divisions: exam.division,
            });
            targets.push(...faculty.map(u => u._id));
            const students = await User.find({
                role: 'student',
                department: exam.department,
                semester: exam.semester,
                division: exam.division,
            });
            targets.push(...students.map(u => u._id));
        } else if (action === 'cancelled') {
            targets.push(exam.managedBy || exam.createdBy);
            const students = await User.find({
                role: 'student',
                department: exam.department,
                semester: exam.semester,
                division: exam.division,
            });
            targets.push(...students.map(u => u._id));
        }

        for (const userId of targets) {
            await Notification.create({
                title,
                message,
                targetUser: userId,
                createdBy: actor._id,
                targetRole: 'all',
            });
        }
    } catch (err) {
        console.error('Notify error:', err.message);
    }
};

const calculateDuration = (start, end) => {
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    return (eh * 60 + em) - (sh * 60 + sm);
};

const { normalizeDepartmentName, MASTER_DEPARTMENTS } = require('../utils/departmentUtils');

const getDepartments = async (req, res) => {
    try {
        const rawDepts = await Subject.distinct('department');
        const deptSet = new Set();

        // Always include master canonical departments
        MASTER_DEPARTMENTS.forEach(d => deptSet.add(d));

        // Add normalized distinct departments from Subject collection
        rawDepts.filter(Boolean).forEach(d => {
            deptSet.add(normalizeDepartmentName(d));
        });

        res.json(Array.from(deptSet).sort());
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getDivisions = async (req, res) => {
    try {
        const { department, semester, academicYear } = req.query;
        const divisionSet = new Set();

        // Source 1: Students registered with this department + semester
        const studentFilter = { role: 'student' };
        if (department) studentFilter.department = department;
        if (semester) studentFilter.semester = Number(semester);
        const studentDivisions = await User.distinct('division', studentFilter);
        studentDivisions.filter(Boolean).forEach(d => divisionSet.add(d));

        // Source 2: Timetable published schedules for this department + semester
        const Timetable = require('../models/Timetable');
        const timetableFilter = {};
        if (department) timetableFilter.department = department;
        if (semester) timetableFilter.semester = Number(semester);
        const timetables = await Timetable.find(timetableFilter, 'publishedSchedule previousPublishedSchedule').lean();
        timetables.forEach(tt => {
            const schedules = [...(tt.publishedSchedule || []), ...(tt.previousPublishedSchedule || [])];
            schedules.forEach(s => { if (s.division) divisionSet.add(s.division); });
        });

        // Source 3: Existing ExamSchedule records (historical divisions) for this academic period
        const examFilter = { isActive: true };
        if (department) examFilter.department = department;
        if (semester) examFilter.semester = Number(semester);
        if (academicYear) examFilter.academicYear = academicYear;
        const examDivisions = await ExamSchedule.distinct('division', examFilter);
        examDivisions.filter(Boolean).forEach(d => divisionSet.add(d));

        // Source 4: Authoritative course allocation divisions for the academic year + department + semester
        const caFilter = { isActive: true };
        if (department) caFilter.department = department;
        if (semester) caFilter.semester = Number(semester);
        if (academicYear) caFilter.academicYear = academicYear;
        const caDivisions = await CourseAllocation.distinct('divisions', caFilter);
        caDivisions.flat().filter(Boolean).forEach(d => divisionSet.add(d));

        const divisions = Array.from(divisionSet).filter(Boolean).sort();
        res.json(divisions);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Subjects offered for a class, sourced from the existing course allocation master so that
// only real subject/division combinations can be selected for an exam.
const getSubjects = async (req, res) => {
    try {
        const { department, semester, division, academicYear, subjectType } = req.query;
        if (!department || !semester) {
            return res.status(400).json({ message: 'department and semester are required' });
        }
        const filter = {
            isActive: true,
            department,
            semester: Number(semester),
        };
        if (academicYear) filter.academicYear = academicYear;
        if (subjectType) filter.subjectType = subjectType;
        const allocations = await CourseAllocation.find(filter)
            .select('subjectName subjectCode credits subjectType divisions')
            .sort('subjectName')
            .lean();

        const subjects = allocations
            .filter(a => !division || a.divisions.length === 0 || a.divisions.includes(division))
            .map(a => ({
                subject: a.subjectName,
                subjectCode: a.subjectCode,
                credits: a.credits,
                subjectType: a.subjectType,
                divisions: a.divisions || [],
            }));

        res.json(subjects);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Active academic years with their semesters (from the authoritative academic calendar store)
const getAcademicYears = async (req, res) => {
    try {
        const years = await AcademicYear.find({ isActive: true })
            .select('label status semesters startDate endDate')
            .sort('-label')
            .lean();
        const now = new Date();
        const enriched = years.map(y => ({
            _id: y._id,
            label: y.label,
            status: y.status,
            startDate: y.startDate,
            endDate: y.endDate,
            semesters: (y.semesters || []).map(s => ({
                _id: s._id,
                name: s.name,
                status: s.status,
                startDate: s.startDate,
                endDate: s.endDate,
            })),
            isCurrent: y.startDate <= now && y.endDate >= now,
        }));
        res.json(enriched);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getSubjectDetails = async (req, res) => {
    try {
        const { department, semester, subjectName } = req.query;
        if (!department || !semester || !subjectName) {
            return res.status(400).json({ message: 'department, semester, and subjectName are required' });
        }
        const sub = await Subject.findOne({
            department,
            semester: Number(semester),
            subjectName: { $regex: `^${escapeRegex(subjectName)}$`, $options: 'i' }
        });
        if (!sub) return res.status(404).json({ message: 'Subject not found' });
        res.json({ subjectCode: sub.subjectCode, credits: sub.isLab ? 2 : 4, subjectName: sub.subjectName });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Verify a subject/subjectCode selection against the course allocation master for that class,
// falling back to the Subject master when no allocation row covers the division.
// Returns { ok, message, subjectCode, credits }.
const validateExamSubject = async ({ department, semester, division, subject, subjectCode }) => {
    const sem = Number(semester);
    const allocations = await CourseAllocation.find({
        isActive: true, department, semester: sem,
    }).select('subjectName subjectCode credits divisions').lean();

    const norm = s => (s || '').toString().trim().toLowerCase().replace(/\s+/g, ' ');
    const base = norm(subject);
    const eligible = allocations.filter(a =>
        !division || !Array.isArray(a.divisions) || a.divisions.length === 0 || a.divisions.includes(division)
    );

    const byName = eligible.find(a => norm(a.subjectName) === base);
    if (byName) {
        if (subjectCode && norm(subjectCode) !== norm(byName.subjectCode)) {
            return { ok: false, message: `Subject code "${subjectCode}" does not match "${byName.subjectName}" (expected "${byName.subjectCode}")` };
        }
        return { ok: true, subjectCode: byName.subjectCode, credits: byName.credits };
    }

    // Fallback authority: Subject master (used when allocations are not yet mirrored for a division)
    const master = await Subject.findOne({
        department, semester: sem,
        subjectName: { $regex: `^${escapeRegex(subject)}$`, $options: 'i' }
    });
    if (master) {
        if (subjectCode && norm(subjectCode) !== norm(master.subjectCode)) {
            return { ok: false, message: `Subject code "${subjectCode}" does not match "${master.subjectName}" (expected "${master.subjectCode}")` };
        }
        return { ok: true, subjectCode: master.subjectCode, credits: master.isLab ? 2 : 4 };
    }

    const hints = eligible.map(a => a.subjectName).slice(0, 5).join(', ');
    return {
        ok: false,
        message: `"${subject}" is not an allocated subject for ${department} Semester ${sem}${division ? ` / ${division}` : ''}.${hints ? ` Pick from: ${hints}` : ''}`
    };
};

// ── CREATE EXAM ──────────────────────────────────────────────────────────

const createExam = async (req, res) => {
    try {
        const { academicYear, semester, division, subject, subjectCode, credits, examType, examDate, startTime, endTime, venue, duration, maxMarks, passingMarks, instructions, priority } = req.body;
        // Normalize department to canonical form before any DB operation
        const department = _normDept(req.body.department);

        if (!academicYear || !semester || !division || !subject || !examType || !examDate || !startTime || !endTime) {
            return res.status(400).json({ message: 'academicYear, semester, division, subject, examType, examDate, startTime and endTime are required' });
        }
        const mMax = Number(maxMarks) || 100;
        const pMax = Number(passingMarks) || 40;
        if (mMax <= 0) return res.status(400).json({ message: 'maxMarks must be greater than 0' });
        if (!Number.isFinite(pMax) || pMax <= 0 || pMax > mMax) {
            return res.status(400).json({ message: `passingMarks must be between 1 and maxMarks (${mMax})` });
        }

        const vSubject = await validateExamSubject({ department, semester, division, subject, subjectCode });
        if (!vSubject.ok) return res.status(400).json({ message: vSubject.message });
        const finalSubjectCode = subjectCode || vSubject.subjectCode || '';
        const finalCredits = credits || vSubject.credits || null;

        const existing = await ExamSchedule.findOne({
            semester, department, division, subject, examType, examDate: new Date(examDate), isActive: true,
            status: { $nin: ['archived', 'rejected'] }
        });
        if (existing) return res.status(400).json({ message: 'Exam already exists for this subject/date combination' });

        const overlap = await ExamSchedule.findOne({
            department, division, examDate: new Date(examDate), isActive: true,
            status: { $nin: ['archived', 'rejected'] },
            $or: [
                { startTime: { $lt: endTime, $gte: startTime } },
                { endTime: { $gt: startTime, $lte: endTime } },
                { startTime: { $lte: startTime }, endTime: { $gte: endTime } },
            ]
        });
        if (overlap) return res.status(400).json({ message: 'This class already has an exam scheduled during this time slot' });

        if (startTime >= endTime) return res.status(400).json({ message: 'Start time must be before end time' });

        // Room & Venue validation + conflict checking
        let resolvedRoomId = req.body.room || null;
        let resolvedVenue = venue || '';

        if (resolvedRoomId) {
            const Room = require('../models/Room');
            const roomDoc = await Room.findById(resolvedRoomId).populate('building');
            if (roomDoc) {
                if (roomDoc.status !== 'Active') {
                    return res.status(400).json({ message: `Selected room "${roomDoc.roomNumber}" is currently ${roomDoc.status}` });
                }
                resolvedVenue = roomDoc.roomNumber;

                // Check room double booking conflict on the same date and overlapping time
                const roomConflict = await ExamSchedule.findOne(
                    buildRoomConflictFilter(roomDoc, new Date(examDate), startTime, endTime)
                );

                if (roomConflict) {
                    return res.status(400).json({
                        message: `Room Conflict: "${roomDoc.roomNumber}" is already booked for ${roomConflict.subject} (${roomConflict.division}) from ${roomConflict.startTime} to ${roomConflict.endTime}`
                    });
                }

                // Check room capacity against division student count
                const divisionSize = await User.countDocuments({
                    role: 'student',
                    department,
                    semester: Number(semester),
                    division
                });
                if (divisionSize > 0 && divisionSize > roomDoc.capacity) {
                    return res.status(400).json({
                        message: `Capacity Warning: Division "${division}" has ${divisionSize} students, which exceeds room "${roomDoc.roomNumber}" capacity (${roomDoc.capacity})`
                    });
                }
            }
        }

        const user = await User.findById(req.user._id);
        const isExamOfficer = user.staffPosition === 'Examination Officer';

        const exam = await ExamSchedule.create({
            academicYear, semester, department, division, subject,
            subjectCode: finalSubjectCode,
            credits: finalCredits,
            managedBy: isExamOfficer ? req.user._id : undefined,
            examType,
            examDate: new Date(examDate), startTime, endTime,
            venue: resolvedVenue,
            room: resolvedRoomId,
            duration: duration || calculateDuration(startTime, endTime),
            maxMarks: maxMarks || 100, passingMarks: passingMarks || 40,
            instructions: instructions || '', priority: priority || 'Normal',
            createdBy: req.user._id, status: 'draft',
            auditLog: [{
                action: 'Created',
                performedBy: req.user._id,
                performedByName: user.name,
                performedAt: new Date(),
                details: `Exam created as draft for ${subject} (${division})`
            }]
        });

        await notifyExamAction('created', exam, req.user);

        res.status(201).json(exam);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── GET EXAMS ─────────────────────────────────────────────────────────────

const getExams = async (req, res) => {
    try {
        const filter = buildFilter(req.query, req.user);
        if (req.query.search) {
            const term = req.query.search;
            filter.$or = [
                { subject: { $regex: term, $options: 'i' } },
                { subjectCode: { $regex: term, $options: 'i' } },
                { venue: { $regex: term, $options: 'i' } },
                { division: { $regex: term, $options: 'i' } },
                { examType: { $regex: term, $options: 'i' } },
            ];
        }
        const exams = await ExamSchedule.find(filter)
            .populate('createdBy', 'name email')
            .populate('approvedBy', 'name email')
            .populate('managedBy', 'name email')
            .sort({ examDate: 1, startTime: 1 });
        res.json(exams);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── GET EXAM BY ID ────────────────────────────────────────────────────────

const getExamById = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.id)
            .populate('createdBy', 'name email')
            .populate('approvedBy', 'name email')
            .populate('managedBy', 'name email');
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        res.json(exam);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── UPDATE EXAM ───────────────────────────────────────────────────────────

const updateExam = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.id);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        if (!['draft', 'rejected', 'pending_registrar'].includes(exam.status)) {
            return res.status(400).json({ message: 'Can only edit draft, rejected, or pending-registrar exams' });
        }

        const updates = { ...req.body };
        // Normalize department if it's being updated
        const targetDate = updates.examDate ? new Date(updates.examDate) : exam.examDate;
        const targetStart = updates.startTime || exam.startTime;
        const targetEnd = updates.endTime || exam.endTime;
        const targetDept = updates.department || exam.department;
        const targetSem = updates.semester || exam.semester;
        const targetDiv = updates.division || exam.division;

        if (updates.maxMarks !== undefined || updates.passingMarks !== undefined) {
            const mMax = Number(updates.maxMarks !== undefined ? updates.maxMarks : exam.maxMarks) || 100;
            const pMax = Number(updates.passingMarks !== undefined ? updates.passingMarks : exam.passingMarks) || 40;
            if (mMax <= 0) return res.status(400).json({ message: 'maxMarks must be greater than 0' });
            if (!Number.isFinite(pMax) || pMax <= 0 || pMax > mMax) {
                return res.status(400).json({ message: `passingMarks must be between 1 and maxMarks (${mMax})` });
            }
        }

        if (updates.subject !== undefined || updates.subjectCode !== undefined) {
            const vSubject = await validateExamSubject({
                department: targetDept,
                semester: Number(targetSem),
                division: targetDiv,
                subject: updates.subject !== undefined ? updates.subject : exam.subject,
                subjectCode: updates.subjectCode !== undefined ? updates.subjectCode : exam.subjectCode,
            });
            if (!vSubject.ok) return res.status(400).json({ message: vSubject.message });
            if (updates.subjectCode === undefined && !exam.subjectCode) updates.subjectCode = vSubject.subjectCode || '';
            if (updates.credits === undefined && !exam.credits) updates.credits = vSubject.credits || null;
        }

        if (updates.room !== undefined) {
            if (updates.room) {
                const Room = require('../models/Room');
                const roomDoc = await Room.findById(updates.room).populate('building');
                if (roomDoc) {
                    if (roomDoc.status !== 'Active') {
                        return res.status(400).json({ message: `Selected room "${roomDoc.roomNumber}" is currently ${roomDoc.status}` });
                    }
                    updates.venue = roomDoc.roomNumber;

                    // Check room conflict
                    const roomConflict = await ExamSchedule.findOne(
                        buildRoomConflictFilter(roomDoc, targetDate, targetStart, targetEnd, exam._id)
                    );

                    if (roomConflict) {
                        return res.status(400).json({
                            message: `Room Conflict: "${roomDoc.roomNumber}" is already booked for ${roomConflict.subject} (${roomConflict.division}) from ${roomConflict.startTime} to ${roomConflict.endTime}`
                        });
                    }

                    // Check capacity
                    const divisionSize = await User.countDocuments({
                        role: 'student',
                        department: targetDept,
                        semester: Number(targetSem),
                        division: targetDiv
                    });
                    if (divisionSize > 0 && divisionSize > roomDoc.capacity) {
                        return res.status(400).json({
                            message: `Capacity Warning: Division "${targetDiv}" has ${divisionSize} students, which exceeds room "${roomDoc.roomNumber}" capacity (${roomDoc.capacity})`
                        });
                    }
                }
            } else {
                updates.room = null;
            }
        }

        const user = await User.findById(req.user._id);
        const updated = await ExamSchedule.findByIdAndUpdate(
            req.params.id,
            { ...updates, status: exam.status === 'pending_registrar' ? 'pending_registrar' : 'draft' },
            { new: true }
        );
        updated.addAudit('Updated', req.user._id, user.name, `Exam details updated`);
        await updated.save();

        await notifyExamAction('updated', updated, req.user);

        res.json(updated);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── DELETE EXAM ───────────────────────────────────────────────────────────

const deleteExam = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.id);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        if (!['draft', 'rejected', 'archived'].includes(exam.status)) {
            return res.status(400).json({ message: 'Can only delete draft, rejected, or archived exams' });
        }
        exam.isActive = false;
        await exam.save();
        await syncAcademicCalendar(exam, 'delete', req.user);
        res.json({ message: 'Exam deleted' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── SEND TO REGISTRAR (Exam Officer → Registrar) ──────────────────────────

const sendToRegistrar = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.id);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        if (exam.status !== 'draft' && exam.status !== 'rejected') {
            return res.status(400).json({ message: 'Exam must be in draft or rejected status' });
        }
        exam.status = 'pending_registrar';
        exam.submittedAt = new Date();
        exam.submittedToRegistrarAt = new Date();
        const user = await User.findById(req.user._id);
        exam.addAudit('Sent to Registrar', req.user._id, user.name, 'Exam submitted for Registrar review');
        await exam.save();

        await notifyExamAction('sent_to_registrar', exam, req.user);

        res.json(exam);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── SEND TO DEAN (Registrar → Dean) ───────────────────────────────────────

const sendToDean = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.id);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        if (exam.status !== 'pending_registrar' && exam.status !== 'draft') {
            return res.status(400).json({ message: 'Exam must be in pending_registrar or draft status' });
        }
        exam.status = 'pending_approval';
        exam.submittedAt = new Date();
        const user = await User.findById(req.user._id);
        exam.addAudit('Sent to Dean', req.user._id, user.name, 'Exam forwarded for Dean approval');
        await exam.save();

        await notifyExamAction('sent_to_dean', exam, req.user);

        res.json(exam);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── SEND FOR APPROVAL (Legacy: draft → pending_approval) ───────────────────

const sendForApproval = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.id);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        if (exam.status !== 'draft' && exam.status !== 'rejected' && exam.status !== 'pending_registrar') {
            return res.status(400).json({ message: 'Exam must be in draft, rejected, or pending_registrar status' });
        }
        exam.status = 'pending_approval';
        exam.submittedAt = new Date();
        const user = await User.findById(req.user._id);
        exam.addAudit('Sent for approval', req.user._id, user.name, 'Exam submitted for Dean approval');
        await exam.save();
        res.json(exam);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── APPROVE EXAM ──────────────────────────────────────────────────────────

const approveExam = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.id);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        if (exam.status !== 'pending_approval') return res.status(400).json({ message: 'Exam must be pending approval' });
        exam.status = 'approved';
        exam.approvedBy = req.user._id;
        exam.approvedAt = new Date();
        const user = await User.findById(req.user._id);
        exam.addAudit('Approved', req.user._id, user.name, 'Exam approved by Dean');
        await exam.save();

        await notifyExamAction('approved', exam, req.user);

        res.json(exam);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── REJECT EXAM ───────────────────────────────────────────────────────────

const rejectExam = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.id);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        if (exam.status !== 'pending_approval' && exam.status !== 'pending_registrar') {
            return res.status(400).json({ message: 'Exam must be pending approval or pending registrar' });
        }
        exam.status = 'rejected';
        exam.rejectionReason = req.body.reason || 'No reason provided';
        const user = await User.findById(req.user._id);
        exam.addAudit('Rejected', req.user._id, user.name, `Exam rejected: ${exam.rejectionReason}`);
        await exam.save();

        await notifyExamAction('rejected', exam, req.user);

        res.json(exam);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── PUBLISH EXAM ──────────────────────────────────────────────────────────

const publishExam = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.id);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        if (exam.status !== 'approved') return res.status(400).json({ message: 'Exam must be approved first' });
        exam.status = 'published';
        exam.publishedAt = new Date();
        const user = await User.findById(req.user._id);
        exam.addAudit('Published', req.user._id, user.name, 'Exam published');
        await exam.save();
        await syncAcademicCalendar(exam, 'publish', req.user);

        await notifyExamAction('published', exam, req.user);

        res.json(exam);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── ARCHIVE EXAM ──────────────────────────────────────────────────────────

const archiveExam = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.id);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        exam.status = 'archived';
        exam.archivedAt = new Date();
        const user = await User.findById(req.user._id);
        exam.addAudit('Archived', req.user._id, user.name, 'Exam archived');
        await exam.save();
        await syncAcademicCalendar(exam, 'unpublish', req.user);

        await notifyExamAction('archived', exam, req.user);

        res.json(exam);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── CANCEL EXAM ───────────────────────────────────────────────────────────

const cancelExam = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.id);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        if (exam.status === 'archived' || exam.status === 'cancelled') {
            return res.status(400).json({ message: 'Exam is already archived or cancelled' });
        }
        exam.status = 'cancelled';
        const user = await User.findById(req.user._id);
        exam.addAudit('Cancelled', req.user._id, user.name, req.body.reason || 'Exam cancelled by Examination Officer');
        await exam.save();
        await syncAcademicCalendar(exam, 'unpublish', req.user);

        await notifyExamAction('cancelled', exam, req.user);

        res.json(exam);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── DUPLICATE EXAM ────────────────────────────────────────────────────────

const duplicateExam = async (req, res) => {
    try {
        const source = await ExamSchedule.findById(req.params.id);
        if (!source) return res.status(404).json({ message: 'Source exam not found' });
        if (source.status !== 'published' && source.status !== 'archived') {
            return res.status(400).json({ message: 'Can only duplicate published or archived exams' });
        }
        const user = await User.findById(req.user._id);
        const dup = await ExamSchedule.create({
            academicYear: req.body.academicYear || source.academicYear,
            semester: req.body.semester || source.semester,
            department: source.department, division: source.division, subject: source.subject,
            subjectCode: source.subjectCode, credits: source.credits,
            examType: source.examType, examDate: req.body.examDate || source.examDate,
            startTime: source.startTime, endTime: source.endTime, venue: source.venue,
            duration: source.duration, maxMarks: source.maxMarks, passingMarks: source.passingMarks,
            instructions: source.instructions, priority: source.priority,
            createdBy: req.user._id, status: 'draft',
            auditLog: [{
                action: 'Duplicated',
                performedBy: req.user._id,
                performedByName: user.name,
                performedAt: new Date(),
                details: `Duplicated from ${source.subject} (${source.division})`
            }]
        });
        res.status(201).json(dup);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── REGISTRAR STATS ───────────────────────────────────────────────────────

const getRegistrarStats = async (req, res) => {
    try {
        const filter = { isActive: true };
        if (req.query.department) filter.department = req.query.department;
        const [total, draft, pendingRegistrar, pendingApproval, approved, published, archived] = await Promise.all([
            ExamSchedule.countDocuments(filter),
            ExamSchedule.countDocuments({ ...filter, status: 'draft' }),
            ExamSchedule.countDocuments({ ...filter, status: 'pending_registrar' }),
            ExamSchedule.countDocuments({ ...filter, status: 'pending_approval' }),
            ExamSchedule.countDocuments({ ...filter, status: 'approved' }),
            ExamSchedule.countDocuments({ ...filter, status: 'published' }),
            ExamSchedule.countDocuments({ ...filter, status: 'archived' }),
        ]);
        res.json({ total, draft, pendingRegistrar, pendingApproval, approved, published, archived, pending: pendingRegistrar + pendingApproval });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── OFFICER STATS ─────────────────────────────────────────────────────────

const getOfficerStats = async (req, res) => {
    try {
        const filter = { isActive: true, managedBy: req.user._id };
        const [total, draft, pendingRegistrar, rejected, published, archived] = await Promise.all([
            ExamSchedule.countDocuments(filter),
            ExamSchedule.countDocuments({ ...filter, status: 'draft' }),
            ExamSchedule.countDocuments({ ...filter, status: 'pending_registrar' }),
            ExamSchedule.countDocuments({ ...filter, status: 'rejected' }),
            ExamSchedule.countDocuments({ ...filter, status: 'published' }),
            ExamSchedule.countDocuments({ ...filter, status: 'archived' }),
        ]);
        res.json({ total, draft, pendingRegistrar, rejected, published, archived });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── DEAN STATS ────────────────────────────────────────────────────────────

const getDeanStats = async (req, res) => {
    try {
        const filter = { isActive: true, approvalLevel: 'university' };
        const [pending, approved, rejected, published] = await Promise.all([
            ExamSchedule.countDocuments({ ...filter, status: 'pending_approval' }),
            ExamSchedule.countDocuments({ ...filter, status: 'approved' }),
            ExamSchedule.countDocuments({ ...filter, status: 'rejected' }),
            ExamSchedule.countDocuments({ ...filter, status: 'published' }),
        ]);
        res.json({ pending, approved, rejected, published });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── HOD STATS ─────────────────────────────────────────────────────────────

const getHODStats = async (req, res) => {
    try {
        const filter = { isActive: true, department: req.user.department, approvalLevel: 'department' };
        const [total, pending, published, upcoming] = await Promise.all([
            ExamSchedule.countDocuments(filter),
            ExamSchedule.countDocuments({ ...filter, status: 'pending_approval' }),
            ExamSchedule.countDocuments({ ...filter, status: 'published' }),
            ExamSchedule.countDocuments({ ...filter, status: 'published', examDate: { $gte: new Date() } }),
        ]);
        res.json({ total, pending, published, upcoming });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── FACULTY EXAMS ─────────────────────────────────────────────────────────

const getFacultyExams = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const position = user.facultyPosition;
        const isDean = position === 'Dean';
        const isHOD = position === 'HOD';

        let filter = { isActive: { $ne: false } };

        const deptVariants = user.department ? [_normDept(user.department), user.department].filter(Boolean) : [];

        if (isDean) {
            // Dean: view all exams across all departments, all statuses
        } else if (isHOD) {
            // HOD: view all exams for their own department, all statuses
            if (deptVariants.length > 0) filter.department = { $in: deptVariants };
        } else {
            // Teaching staff: view only published exams matching their assignment
            filter.status = 'published';
            if (deptVariants.length > 0) filter.department = { $in: deptVariants };
            if (user.assignedSemester) filter.semester = user.assignedSemester;
            if (user.divisions?.length) filter.division = { $in: user.divisions };
            if (user.subjects?.length) filter.subject = { $in: user.subjects };
        }

        // Override/add optional query params
        if (req.query.academicYear) filter.academicYear = req.query.academicYear;
        if (req.query.semester) filter.semester = Number(req.query.semester);
        if (req.query.division) filter.division = req.query.division;
        if (req.query.subject) filter.subject = req.query.subject;
        if (req.query.examType) filter.examType = req.query.examType;
        if (req.query.status && (isDean || isHOD)) filter.status = req.query.status;
        if (req.query.department && isDean) filter.department = req.query.department;

        const exams = await ExamSchedule.find(filter)
            .populate('createdBy', 'name')
            .populate('approvedBy', 'name')
            .sort({ examDate: 1, startTime: 1 });

        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const upcoming = exams.filter(e => new Date(e.examDate) >= todayStart);
        const completed = exams.filter(e => new Date(e.examDate) < todayStart);

        res.json({ exams, upcoming: upcoming.length, completed: completed.length, total: exams.length });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};


// ── STUDENT EXAMS ─────────────────────────────────────────────────────────

const getStudentExams = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        const filter = {
            isActive: true,
            status: 'published',
            department: user.department,
            semester: user.semester,
            division: user.division,
        };
        if (req.query.academicYear) filter.academicYear = req.query.academicYear;
        if (req.query.semester) filter.semester = Number(req.query.semester);
        if (req.query.subject) filter.subject = req.query.subject;
        if (req.query.examType) filter.examType = req.query.examType;

        const exams = await ExamSchedule.find(filter)
            .populate('createdBy', 'name')
            .sort({ examDate: 1, startTime: 1 });

        res.json(exams);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── STUDENT DASHBOARD STATS ──────────────────────────────────────────────

const getStudentDashboardStats = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        const filter = { isActive: true, status: 'published', department: user.department, semester: user.semester, division: user.division };
        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

        const all = await ExamSchedule.find(filter).sort({ examDate: 1 });

        const upcoming = all.filter(e => new Date(e.examDate) >= todayEnd);
        const todayExams = all.filter(e => {
            const ed = new Date(e.examDate);
            return ed >= todayStart && ed < todayEnd;
        });
        const completed = all.filter(e => new Date(e.examDate) < todayStart);
        const nextExam = upcoming.length > 0 ? upcoming[0] : null;

        const subjects = [...new Set(all.map(e => e.subject))];

        let countdown = null;
        if (nextExam) {
            countdown = Math.ceil((new Date(nextExam.examDate) - now) / (1000 * 60 * 60 * 24));
        }

        res.json({
            total: all.length,
            upcoming: upcoming.length,
            todayExams: todayExams.length,
            completed: completed.length,
            nextExam: nextExam ? { subject: nextExam.subject, subjectCode: nextExam.subjectCode, examType: nextExam.examType, examDate: nextExam.examDate, startTime: nextExam.startTime, venue: nextExam.venue } : null,
            countdown,
            totalSubjects: subjects.length,
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── EXPORTS ────────────────────────────────────────────────────────────────

module.exports = {
    createExam, getExams, getExamById, updateExam, deleteExam,
    sendForApproval, sendToRegistrar, sendToDean,
    approveExam, rejectExam, publishExam, archiveExam, cancelExam, duplicateExam,
    getRegistrarStats, getDeanStats, getHODStats, getOfficerStats,
    getFacultyExams, getStudentExams, getStudentDashboardStats,
    getDepartments, getDivisions, getSubjectDetails, getSubjects, getAcademicYears,
};
