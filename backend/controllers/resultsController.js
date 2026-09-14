const AcademicRecord = require('../models/AcademicRecord');
const User = require('../models/User');
const Result = require('../models/Result');
const ExamSchedule = require('../models/ExamSchedule');
const ExamSeating = require('../models/ExamSeating');
const Room = require('../models/Room');
const Notification = require('../models/Notification');
const mongoose = require('mongoose');

// ── Grading ────────────────────────────────────────────────────────────────
const gradeFor = (pct) => {
    if (pct >= 90) return 'A+';
    if (pct >= 80) return 'A';
    if (pct >= 70) return 'B+';
    if (pct >= 60) return 'B';
    if (pct >= 50) return 'C';
    if (pct >= 40) return 'D';
    return 'F';
};

const PASS_PERCENT = 40;

const computeEntry = (record, student) => {
    const hasInternal = record && record.midSemMarks != null;
    const hasExam = record && record.examMarks != null;

    const internalMarks = hasInternal ? record.midSemMarks : null;
    const internalMax = (record && record.midSemMaxMarks) ? record.midSemMaxMarks : 25;
    const examMarks = hasExam ? record.examMarks : null;
    const examMax = (record && record.examMaxMarks) ? record.examMaxMarks : 100;

    let total = 0;
    let outOf = (internalMax || 0) + (examMax || 0);
    let percentage = 0;
    let grade = '—';
    let result = 'FAIL';
    let remarks = '';

    if (hasExam) {
        const intVal = hasInternal ? internalMarks : 0;
        const intMaxVal = hasInternal ? internalMax : 0;
        total = intVal + examMarks;
        outOf = intMaxVal + examMax;
        percentage = outOf > 0 ? Math.round((total / outOf) * 10000) / 100 : 0;
        grade = gradeFor(percentage);
        result = percentage >= PASS_PERCENT ? 'PASS' : 'FAIL';
        if (!hasInternal) {
            remarks = 'Internal (mid-sem) marks not entered.';
        }
    } else {
        remarks = 'Exam marks not recorded — sheet cannot be finalized until faculty enters them.';
    }

    return {
        student: record?.student || student?._id,
        rollNumber: student?.rollNumber || student?.enrollmentNumber || '',
        studentName: student?.name || '',
        internalMarks,
        internalMax,
        examMarks,
        examMax,
        total,
        outOf,
        percentage,
        grade,
        result: hasExam ? result : 'FAIL',
        remarks,
        complete: hasExam,
    };
};

// Compute entries snapshot for a subject/class scope from the enrolled roster joined with
// real AcademicRecord data. Every roster student appears in the sheet; entries without exam
// marks carry `complete:false` and a remark, which blocks finalization until marks are entered.
const buildEntries = async (scope) => {
    const students = await User.find({
        role: 'student',
        department: scope.department,
        semester: scope.semester,
        division: scope.division,
    }).select('name rollNumber enrollmentNumber').sort('name').lean();

    if (students.length === 0) {
        throw new Error('No students found for the selected class (department / division / semester)');
    }

    const records = await AcademicRecord.find({
        department: scope.department,
        semester: scope.semester,
        division: scope.division,
        subject: scope.subject,
    }).lean();
    const recordMap = new Map(records.map(r => [String(r.student), r]));

    return students.map((s) => {
        const record = recordMap.get(String(s._id));
        if (!record || (record.midSemMarks == null && record.examMarks == null)) {
            return {
                student: s._id,
                rollNumber: s.rollNumber || s.enrollmentNumber || '',
                studentName: s.name,
                internalMarks: null,
                internalMax: 25,
                examMarks: null,
                examMax: 100,
                total: 0,
                outOf: 125,
                percentage: 0,
                grade: '—',
                result: 'FAIL',
                remarks: 'Internal and examination marks not recorded.',
                complete: false,
            };
        }
        return computeEntry(record, s);
    });
};

const isEntryComplete = (e) => {
    if (!e) return false;
    if (e.complete === true) return true;
    if (e.complete === false) return false;
    // Fallback for legacy documents where complete was undefined
    return e.examMarks != null && Number.isFinite(Number(e.examMarks));
};

const missingMarks = (entries) => (entries || []).filter(e => !isEntryComplete(e)).length;

// ── Internal Marks (Examination Officer view) ─────────────────────────────
const getInternalMarks = async (req, res) => {
    try {
        const { department, semester, division, subject, hasMarks } = req.query;
        const filter = {};
        if (department) filter.department = department;
        if (semester) filter.semester = Number(semester);
        if (division) filter.division = division;
        if (subject) filter.subject = subject;
        if (hasMarks === 'true') filter.midSemMarks = { $ne: null };
        if (hasMarks === 'false') filter.midSemMarks = null;

        const records = await AcademicRecord.find(filter)
            .populate('student', 'name rollNumber enrollmentNumber division semester')
            .sort({ department: 1, division: 1, subject: 1, 'student.name': 1 });

        const marked = records.filter(r => r.midSemMarks != null).length;
        const average = marked > 0
            ? Math.round(records.filter(r => r.midSemMarks != null).reduce((a, r) => a + (r.midSemMarks || 0), 0) / marked * 100) / 100
            : 0;

        const subjects = [...new Set(records.map(r => r.subject))];
        const divisions = [...new Set(records.map(r => r.division))];

        res.json({
            records,
            stats: { total: records.length, marked, average, subjects: subjects.length, divisions: divisions.length },
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── Correction request for an internal mark record ────────────────────────
const requestCorrection = async (req, res) => {
    try {
        const record = await AcademicRecord.findById(req.params.id).populate('student', 'name rollNumber');
        if (!record) return res.status(404).json({ message: 'Record not found' });

        if (['requested', 'resubmitted'].includes(record.correctionStatus || 'none')) {
            return res.status(409).json({ message: 'A correction is already pending on this record. Faculty must resubmit the corrected mark for verification.' });
        }

        const reason = req.body.reason || 'Requested correction';
        record.correctionStatus = 'requested';
        record.correctionReason = reason;
        record.correctionRequestedBy = req.user._id;
        record.correctionRequestedAt = new Date();
        record.correctionHistory = record.correctionHistory || [];
        record.correctionHistory.push({
            status: 'requested',
            note: reason,
            by: req.user._id,
            at: new Date(),
        });
        await record.save();

        await Notification.create({
            title: 'Internal Marks Correction Request',
            message: `Correction requested for ${record.student?.name || record.student} - ${record.subject} (${record.division}, Sem ${record.semester}): ${reason}. Please update the mark and resubmit.`,
            targetRole: 'faculty',
            targetDepartment: record.department,
            createdBy: req.user._id,
        });

        res.status(201).json({ message: 'Correction request raised and notified to the department' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── Verify a corrected (resubmitted) internal mark record ─────────────────
const verifyCorrection = async (req, res) => {
    try {
        const record = await AcademicRecord.findById(req.params.id).populate('student', 'name rollNumber');
        if (!record) return res.status(404).json({ message: 'Record not found' });
        if ((record.correctionStatus || 'none') !== 'resubmitted') {
            return res.status(400).json({ message: 'No resubmitted correction to verify on this record' });
        }

        record.correctionStatus = 'resolved';
        record.correctionResolvedBy = req.user._id;
        record.correctionResolvedAt = new Date();
        record.correctionHistory = record.correctionHistory || [];
        record.correctionHistory.push({
            status: 'resolved',
            note: req.body.note || 'Correction verified and adopted by Examination Officer.',
            by: req.user._id,
            at: new Date(),
        });
        await record.save();

        await Notification.create({
            title: 'Marks Correction Verified',
            message: `Marks correction for ${record.student?.name || record.student} - ${record.subject} (${record.division}, Sem ${record.semester}) has been verified and adopted.`,
            targetRole: 'faculty',
            targetDepartment: record.department,
            createdBy: req.user._id,
        });

        res.json({ message: 'Correction verified and adopted' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── Exam marks entry (Faculty or Examination Officer) ─────────────────────
const upsertExamMarks = async (req, res) => {
    const { semester, department, division, subject, subjectCode, examMaxMarks, entries } = req.body;
    const academicYear = req.body.academicYear || '2026-2027';
    if (!semester || !department || !division || !subject) {
        return res.status(400).json({ message: 'semester, department, division and subject are required' });
    }
    if (!Array.isArray(entries) || entries.length === 0) {
        return res.status(400).json({ message: 'entries array is required' });
    }
    const max = Number(examMaxMarks) || Number(req.body.examMax) || 100;
    if (max <= 0) return res.status(400).json({ message: 'Invalid examMaxMarks' });

    // A finalized/published sheet locks the underlying marks for its scope
    const locked = await Result.findOne({
        academicYear, semester: Number(semester), department, division, subject,
        status: { $in: ['finalized', 'published'] },
    }).select('status');
    if (locked) {
        return res.status(409).json({ message: `Result sheet for this subject/class is ${locked.status} and locked. Changes require the sheet to be reopened first.` });
    }

    for (const e of entries) {
        if (!mongoose.Types.ObjectId.isValid(e.studentId)) {
            return res.status(400).json({ message: 'Invalid studentId in entries' });
        }
        if (e.examMarks == null || !Number.isFinite(Number(e.examMarks)) || Number(e.examMarks) < 0) {
            return res.status(400).json({ message: 'examMarks must be a non-negative number for every student' });
        }
        if (Number(e.examMarks) > max) {
            return res.status(400).json({ message: `examMarks cannot exceed examMaxMarks (${max})` });
        }
    }

    const ids = entries.map(e => e.studentId);
    if (new Set(ids.map(String)).size !== ids.length) {
        return res.status(400).json({ message: 'Duplicate studentId in entries' });
    }

    const enrolled = await User.find({
        _id: { $in: ids },
        role: 'student',
        department,
        semester: Number(semester),
        division,
    }).select('_id');
    if (enrolled.length !== ids.length) {
        return res.status(400).json({ message: 'Every entry must belong to an enrolled student of this class (department/division/semester)' });
    }

    try {
        const ops = entries.map((e) => ({
            updateOne: {
                filter: { student: e.studentId, subject, semester: Number(semester), division, department },
                update: {
                    $set: {
                        student: e.studentId,
                        subject,
                        semester: Number(semester),
                        division,
                        department,
                        examMarks: e.examMarks,
                        examMaxMarks: max,
                    },
                    $setOnInsert: { midSemMarks: null, midSemMaxMarks: null },
                },
                upsert: true,
            },
        }));
        await AcademicRecord.bulkWrite(ops);

        // Recompute any prepared / under-review result sheet for this scope
        await recomputeScopeResults({ semester: Number(semester), department, division, subject, subjectCode });

        res.json({ message: `Exam marks recorded for ${entries.length} student(s)` });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const recomputeScopeResults = async (scope) => {
    const results = await Result.find({ ...scope, status: { $in: ['prepared', 'under_review'] } });
    for (const result of results) {
        try {
            result.entries = await buildEntries(scope);
            result.status = 'prepared';
            await result.save();
        } catch (e) { /* keep stale sheet if no data -> log */ }
    }
};

// ── Prepare / recompute a result sheet ────────────────────────────────────
const prepareResult = async (req, res) => {
    try {
        const scope = {
            academicYear: req.body.academicYear || '2026-2027',
            semester: Number(req.body.semester),
            department: req.body.department,
            division: req.body.division,
            subject: req.body.subject,
            subjectCode: req.body.subjectCode,
        };
        if (!scope.semester || !scope.department || !scope.division || !scope.subject) {
            return res.status(400).json({ message: 'academicYear, semester, department, division and subject are required' });
        }

        const existing = await Result.findOne({
            academicYear: scope.academicYear, semester: scope.semester,
            department: scope.department, division: scope.division, subject: scope.subject,
        });
        if (existing && existing.status === 'published') {
            return res.status(409).json({ message: 'Result is already published. Reopen it before making changes.' });
        }

        const examination = await ExamSchedule.findOne({
            academicYear: scope.academicYear, semester: scope.semester,
            department: scope.department, division: scope.division, subject: scope.subject,
            status: { $nin: ['cancelled', 'archived'] },
        }).sort({ examDate: -1 }).select('_id');

        const entries = await buildEntries(scope);

        if (existing) {
            existing.entries = entries;
            existing.status = 'prepared';
            existing.preparedBy = req.user._id;
            existing.preparedAt = new Date();
            existing.examination = examination?._id || existing.examination;
            await existing.save();
            return res.json(existing);
        }

        const result = await Result.create({
            ...scope,
            examination: examination?._id || null,
            entries,
            status: 'prepared',
            preparedBy: req.user._id,
            preparedAt: new Date(),
        });
        res.status(201).json(result);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── List result sheets ────────────────────────────────────────────────────
const getResultSummary = async (req, res) => {
    try {
        const { department, semester, division, status, academicYear } = req.query;
        const filter = {};
        if (department) filter.department = department;
        if (semester) filter.semester = Number(semester);
        if (division) filter.division = division;
        if (status) filter.status = status;
        if (academicYear) filter.academicYear = academicYear;

        const results = await Result.find(filter).sort({ updatedAt: -1 }).lean();

        const enriched = results.map(r => {
            const passes = r.entries.filter(e => e.result === 'PASS').length;
            const fails = r.entries.length - passes;
            const total = r.entries.reduce((a, e) => a + e.total, 0);
            const count = r.entries.length || 1;
            const avg = Math.round((total / count) * 100) / 100;
            return {
                _id: r._id,
                academicYear: r.academicYear,
                semester: r.semester,
                department: r.department,
                division: r.division,
                subject: r.subject,
                subjectCode: r.subjectCode,
                status: r.status,
                totalStudents: r.entries.length,
                pass: passes,
                fail: fails,
                passRate: r.entries.length ? Math.round((passes / r.entries.length) * 10000) / 100 : 0,
                average: avg,
                preparedAt: r.preparedAt,
                finalizedAt: r.finalizedAt,
                publishedAt: r.publishedAt,
                publicationNote: r.publicationNote || '',
            };
        });

        const byStatus = {};
        results.forEach(r => { byStatus[r.status] = (byStatus[r.status] || 0) + 1; });

        res.json({ results: enriched, byStatus });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── Result detail (officer) ───────────────────────────────────────────────
const getResultDetail = async (req, res) => {
    try {
        const result = await Result.findById(req.params.id).populate('preparedBy finalizedBy publishedBy', 'name');
        if (!result) return res.status(404).json({ message: 'Result not found' });
        const studentIds = result.entries.map(e => e.student);
        const students = await User.find({ _id: { $in: studentIds } }).select('name rollNumber enrollmentNumber').lean();
        const studentMap = new Map(students.map(s => [String(s._id), s]));
        const rows = result.entries.map(e => {
            const s = studentMap.get(String(e.student)) || {};
            const plain = (typeof e.toObject === 'function') ? e.toObject() : e;
            return { ...plain, studentDetails: { name: s.name, rollNumber: s.rollNumber || s.enrollmentNumber } };
        });
        res.json({ ...result.toObject(), entries: rows });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── Finalize / Reopen / Publish lifecycle ─────────────────────────────────
const finalizeResult = async (req, res) => {
    try {
        const result = await Result.findById(req.params.id);
        if (!result) return res.status(404).json({ message: 'Result not found' });
        if (result.status === 'published') return res.status(409).json({ message: 'Result is already published' });
        if (result.status === 'finalized') return res.status(409).json({ message: 'Result is already finalized (Ready to Publish)' });
        
        // Refresh entries from live mark records before placing under review
        const refreshed = await buildEntries(result).catch(() => result.entries);
        result.entries = refreshed;
        result.status = 'under_review';
        await result.save();
        return resultDoc(res, result);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const confirmFinalize = async (req, res) => {
    try {
        const result = await Result.findById(req.params.id);
        if (!result) return res.status(404).json({ message: 'Result not found' });
        if (result.status === 'published') return res.status(409).json({ message: 'Result is already published' });
        
        // Refresh entries to ensure all marks are up to date
        const refreshed = await buildEntries(result).catch(() => result.entries);
        const missing = missingMarks(refreshed);
        if (missing > 0) {
            return res.status(409).json({ message: `Cannot finalize: ${missing} roster student(s) have no exam marks recorded. Complete marks entry first.` });
        }
        result.entries = refreshed;
        result.status = 'finalized';
        result.finalizedBy = req.user._id;
        result.finalizedAt = new Date();
        await result.save();
        return resultDoc(res, result);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const unfinalizeResult = async (req, res) => {
    try {
        const result = await Result.findById(req.params.id);
        if (!result) return res.status(404).json({ message: 'Result not found' });
        
        const wasPublished = result.status === 'published';
        result.status = wasPublished ? 'reopened' : 'prepared';
        result.finalizedBy = undefined;
        result.finalizedAt = undefined;
        result.publishedBy = undefined;
        result.publishedAt = undefined;
        await result.save();
        return resultDoc(res, result);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const publishResult = async (req, res) => {
    try {
        const result = await Result.findById(req.params.id);
        if (!result) return res.status(404).json({ message: 'Result not found' });

        if (result.status !== 'published') {
            if (result.status !== 'finalized') {
                return res.status(400).json({ message: 'Result must be finalized before publication' });
            }
            // Refresh entries one final time before the public snapshot
            const refreshed = await buildEntries(result).catch(() => result.entries);
            const missing = missingMarks(refreshed);
            if (missing > 0) {
                return res.status(409).json({ message: `Cannot publish: ${missing} roster student(s) have no exam marks recorded.` });
            }
            result.entries = refreshed;
            if (req.body.note !== undefined) result.publicationNote = req.body.note;
            result.status = 'published';
            result.publishedBy = req.user._id;
            result.publishedAt = new Date();
            await result.save();

            await Notification.create({
                title: `Result Published: ${result.subject}`,
                message: `${result.subject} (${result.subjectCode || ''}) results for ${result.division} (Sem ${result.semester}, ${result.academicYear}) are now available. Check Results on your dashboard.`,
                targetRole: 'student',
                targetDepartment: result.department,
                targetDivision: result.division,
                createdBy: req.user._id,
            });
        }

        return resultDoc(res, result);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const resultDoc = (res, result) => {
    const passes = result.entries.filter(e => e.result === 'PASS').length;
    const total = result.entries.reduce((a, e) => a + e.total, 0);
    const count = result.entries.length || 1;
    res.json({
        _id: result._id,
        academicYear: result.academicYear,
        semester: result.semester,
        department: result.department,
        division: result.division,
        subject: result.subject,
        subjectCode: result.subjectCode,
        status: result.status,
        entries: result.entries,
        totalStudents: result.entries.length,
        pass: passes,
        fail: result.entries.length - passes,
        passRate: result.entries.length ? Math.round((passes / result.entries.length) * 10000) / 100 : 0,
        average: Math.round((total / count) * 100) / 100,
        gradingScale: result.gradingScale,
        publicationNote: result.publicationNote,
        publishedAt: result.publishedAt,
    });
};

// ── Archive a result sheet (history) ──────────────────────────────────────
const archiveResult = async (req, res) => {
    try {
        const result = await Result.findById(req.params.id);
        if (!result) return res.status(404).json({ message: 'Result not found' });
        if (result.status === 'archived') return res.status(400).json({ message: 'Result is already archived' });
        result.status = 'archived';
        result.archivedBy = req.user._id;
        result.archivedAt = new Date();
        await result.save();
        return resultDoc(res, result);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── Student: my published results ─────────────────────────────────────────
const getMyPublishedResults = async (req, res) => {
    try {
        const student = req.user;
        const results = await Result.find({
            status: 'published',
            department: student.department,
            division: student.division,
            semester: student.semester,
        }).sort({ publishedAt: -1 }).lean();

        const mine = results.map(r => ({
            _id: r._id,
            academicYear: r.academicYear,
            semester: r.semester,
            department: r.department,
            division: r.division,
            subject: r.subject,
            subjectCode: r.subjectCode,
            publishedAt: r.publishedAt,
            gradingScale: r.gradingScale,
            entry: r.entries.find(e => String(e.student) === String(student._id)) || null,
        }));

        const passed = mine.filter(r => r.entry?.result === 'PASS').length;
        res.json({ results: mine, stats: { total: mine.length, passed, failed: mine.length - passed } });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── Candidates for a result sheet (students in scope) ─────────────────────
const getResultCandidates = async (req, res) => {
    try {
        const { semester, department, division } = req.query;
        if (!semester || !department || !division) {
            return res.status(400).json({ message: 'semester, department and division are required' });
        }
        const students = await User.find({
            role: 'student',
            department,
            division,
            semester: Number(semester),
        }).select('name rollNumber enrollmentNumber department division semester').sort('name');
        res.json(students);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── Exam Reports ───────────────────────────────────────────────────────────
const getExamReports = async (req, res) => {
    try {
        const { academicYear, semester, department, division, subject, examType } = req.query;
        const examFilter = {};
        if (academicYear) examFilter.academicYear = academicYear;
        if (semester) examFilter.semester = Number(semester);
        if (department) examFilter.department = department;
        if (division) examFilter.division = division;
        if (subject) examFilter.subject = subject;
        if (examType) examFilter.examType = examType;

        const resultFilter = {};
        if (academicYear) resultFilter.academicYear = academicYear;
        if (semester) resultFilter.semester = Number(semester);
        if (department) resultFilter.department = department;
        if (division) resultFilter.division = division;
        if (subject) resultFilter.subject = subject;

        const [examList, rooms, seatings, internalStats, results] = await Promise.all([
            ExamSchedule.find(examFilter).lean(),
            Room.find({ status: 'Active' }).lean(),
            ExamSeating.find().lean(),
            AcademicRecord.aggregate([
                { $match: { midSemMarks: { $ne: null } } },
                { $group: { _id: null, count: { $sum: 1 }, avg: { $avg: '$midSemMarks' } } },
                { $project: { _id: 0 } },
            ]),
            Result.find(resultFilter).lean(),
        ]);

        const byExamStatus = {
            draft: 0,
            pending_registrar: 0,
            pending_approval: 0,
            approved: 0,
            scheduled: 0,
            completed: 0,
            cancelled: 0,
            published: 0,
            archived: 0,
        };
        examList.forEach(e => {
            const st = e.status || 'draft';
            byExamStatus[st] = (byExamStatus[st] || 0) + 1;
        });

        const resCount = {
            prepared: 0,
            under_review: 0,
            finalized: 0,
            published: 0,
            reopened: 0,
            archived: 0,
        };
        results.forEach(r => {
            const st = r.status || 'prepared';
            resCount[st] = (resCount[st] || 0) + 1;
        });

        // Facilities and seating computations
        const totalCapacity = rooms.reduce((acc, r) => acc + (r.capacity || 0), 0);
        const usedRoomIds = new Set(seatings.map(s => String(s.room)).filter(Boolean));
        const usedCapacity = rooms
            .filter(r => usedRoomIds.has(String(r._id)))
            .reduce((acc, r) => acc + (r.capacity || 0), 0);
        const totalSeated = seatings.length;

        // Calculate unseated candidates for filtered exams
        let totalExamCandidates = 0;
        let seatedInFilteredExams = 0;
        const examIds = new Set(examList.map(e => String(e._id)));
        const relevantSeatings = seatings.filter(s => examIds.has(String(s.examination)));
        seatedInFilteredExams = relevantSeatings.length;

        for (const ex of examList) {
            totalExamCandidates += (ex.totalStudents || 0);
        }
        const unseatedCandidates = Math.max(0, totalExamCandidates - seatedInFilteredExams);

        const publishedResults = results.filter(r => r.status === 'published');
        const allResultEntries = results.reduce((acc, r) => acc + (r.entries?.length || 0), 0);
        const allPasses = results.reduce((acc, r) => acc + (r.entries?.filter(e => e.result === 'PASS').length || 0), 0);

        res.json({
            exams: byExamStatus,
            examsTotal: examList.length,
            facilities: {
                rooms: rooms.length,
                totalCapacity,
                usedCapacity,
                availableCapacity: Math.max(0, totalCapacity - usedCapacity),
                studentsSeated: totalSeated,
                unseatedCandidates,
            },
            seating: {
                allocated: totalSeated,
                roomsUsed: usedRoomIds.size,
            },
            internalMarks: {
                records: internalStats[0]?.count || 0,
                average: internalStats[0]?.avg ? Math.round(internalStats[0].avg * 100) / 100 : 0,
            },
            results: {
                byStatus: resCount,
                total: results.length,
                totalEntries: allResultEntries,
                totalPasses: allPasses,
                totalFails: Math.max(0, allResultEntries - allPasses),
                overallPassRate: allResultEntries ? Math.round((allPasses / allResultEntries) * 10000) / 100 : 0,
                publishedEntries: publishedResults.reduce((a, r) => a + r.entries.length, 0),
                passes: publishedResults.reduce((a, r) => a + r.entries.filter(e => e.result === 'PASS').length, 0),
                passRate: publishedResults.length
                    ? Math.round((publishedResults.reduce((a, r) => {
                        const n = r.entries.length; return n ? a + r.entries.filter(e => e.result === 'PASS').length / n : a;
                    }, 0) / publishedResults.length) * 10000) / 100
                    : 0,
                avgPct: publishedResults.length
                    ? Math.round(publishedResults.reduce((a, r) => a + (r.entries.reduce((x, e) => x + e.percentage, 0) / Math.max(r.entries.length, 1)), 0) / publishedResults.length * 100) / 100
                    : 0,
            },
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getExamPerformance = async (req, res) => {
    try {
        const { academicYear, semester, department, division, subject, examType } = req.query;
        const resultFilter = {};
        if (academicYear) resultFilter.academicYear = academicYear;
        if (semester) resultFilter.semester = Number(semester);
        if (department) resultFilter.department = department;
        if (division) resultFilter.division = division;
        if (subject) resultFilter.subject = subject;

        const examFilter = {};
        if (academicYear) examFilter.academicYear = academicYear;
        if (semester) examFilter.semester = Number(semester);
        if (department) examFilter.department = department;
        if (division) examFilter.division = division;
        if (subject) examFilter.subject = subject;
        if (examType) examFilter.examType = examType;

        const [results, exams, seatings] = await Promise.all([
            Result.find(resultFilter).lean(),
            ExamSchedule.find(examFilter).lean(),
            ExamSeating.find().lean(),
        ]);

        // Map exam schedule by subject + department + division + semester
        const examMap = new Map();
        exams.forEach(ex => {
            const key = `${ex.department}||${ex.subject}||${ex.division || ''}||${ex.semester || ''}`;
            if (!examMap.has(key)) examMap.set(key, ex);
        });

        // Map seatings count by examination ID
        const seatingsByExam = {};
        const roomsByDept = {};
        seatings.forEach(s => {
            const exId = String(s.examination);
            seatingsByExam[exId] = (seatingsByExam[exId] || 0) + 1;
        });

        // 1. Subject-Wise Records
        const subjectWise = [];
        // Combine from Result sheets
        results.forEach(r => {
            const key = `${r.department}||${r.subject}||${r.division || ''}||${r.semester || ''}`;
            const matchedExam = examMap.get(key) || {};
            const passes = r.entries.filter(e => e.result === 'PASS').length;
            const count = r.entries.length || 0;
            const totalMarks = r.entries.reduce((a, e) => a + (e.percentage || 0), 0);
            const avg = count ? Math.round((totalMarks / count) * 100) / 100 : 0;
            const passRate = count ? Math.round((passes / count) * 10000) / 100 : 0;

            subjectWise.push({
                _id: r._id,
                subject: r.subject,
                subjectCode: r.subjectCode || matchedExam.subjectCode || '—',
                department: r.department,
                division: r.division || '—',
                semester: r.semester || 1,
                academicYear: r.academicYear || '2026-2027',
                examDate: matchedExam.examDate || r.preparedAt || null,
                examType: matchedExam.examType || 'End Semester',
                students: count,
                appeared: r.entries.filter(e => e.examMarks != null).length,
                passed: passes,
                failed: Math.max(0, count - passes),
                passRate,
                averageMarks: avg,
                resultStatus: r.status || 'prepared',
            });
        });

        // If some exams have no result sheets prepared yet, list them too with unresulted status
        exams.forEach(ex => {
            const found = results.find(r =>
                r.subject === ex.subject &&
                r.department === ex.department &&
                r.division === ex.division &&
                r.semester === ex.semester
            );
            if (!found) {
                subjectWise.push({
                    _id: ex._id,
                    subject: ex.subject,
                    subjectCode: ex.subjectCode || '—',
                    department: ex.department,
                    division: ex.division || '—',
                    semester: ex.semester || 1,
                    academicYear: ex.academicYear || '2026-2027',
                    examDate: ex.examDate || null,
                    examType: ex.examType || 'End Semester',
                    students: ex.totalStudents || 0,
                    appeared: seatingsByExam[String(ex._id)] || 0,
                    passed: 0,
                    failed: 0,
                    passRate: 0,
                    averageMarks: 0,
                    resultStatus: 'Pending Preparation',
                });
            }
        });

        // 2. Department-Wise Aggregation
        const deptMap = {};
        // Collect departments from both exams and results
        const allDepts = new Set([...exams.map(e => e.department), ...results.map(r => r.department)].filter(Boolean));
        allDepts.forEach(d => {
            deptMap[d] = {
                department: d,
                examEntries: 0,
                students: 0,
                hallsUsed: new Set(),
                seatAllocations: 0,
                resultSheets: 0,
                passed: 0,
                failed: 0,
                totalEntries: 0,
            };
        });

        exams.forEach(ex => {
            if (deptMap[ex.department]) {
                deptMap[ex.department].examEntries += 1;
                deptMap[ex.department].students += (ex.totalStudents || 0);
                if (ex.room) deptMap[ex.department].hallsUsed.add(String(ex.room));
            }
        });

        seatings.forEach(s => {
            const ex = exams.find(e => String(e._id) === String(s.examination));
            if (ex && deptMap[ex.department]) {
                deptMap[ex.department].seatAllocations += 1;
                if (s.room) deptMap[ex.department].hallsUsed.add(String(s.room));
            }
        });

        results.forEach(r => {
            if (deptMap[r.department]) {
                deptMap[r.department].resultSheets += 1;
                const p = r.entries.filter(e => e.result === 'PASS').length;
                deptMap[r.department].passed += p;
                deptMap[r.department].failed += (r.entries.length - p);
                deptMap[r.department].totalEntries += r.entries.length;
            }
        });

        const deptWise = Object.values(deptMap).map(d => ({
            department: d.department,
            examEntries: d.examEntries,
            students: d.students || d.totalEntries,
            hallsUsed: d.hallsUsed.size,
            seatAllocations: d.seatAllocations,
            resultSheets: d.resultSheets,
            passed: d.passed,
            failed: d.failed,
            passRate: d.totalEntries ? Math.round((d.passed / d.totalEntries) * 10000) / 100 : 0,
        }));

        // 3. Division-Wise Aggregation
        const divMap = {};
        results.forEach(r => {
            const key = `${r.department}||${r.division || 'A'}||${r.semester || 1}`;
            if (!divMap[key]) {
                divMap[key] = {
                    department: r.department,
                    division: r.division || 'A',
                    semester: r.semester || 1,
                    students: 0,
                    examEntries: 0,
                    passed: 0,
                    failed: 0,
                    totalPercentage: 0,
                    totalEntries: 0,
                };
            }
            const p = r.entries.filter(e => e.result === 'PASS').length;
            divMap[key].students = Math.max(divMap[key].students, r.entries.length);
            divMap[key].examEntries += 1;
            divMap[key].passed += p;
            divMap[key].failed += (r.entries.length - p);
            divMap[key].totalEntries += r.entries.length;
            divMap[key].totalPercentage += r.entries.reduce((acc, e) => acc + (e.percentage || 0), 0);
        });

        const divisionWise = Object.values(divMap).map(v => ({
            department: v.department,
            division: v.division,
            semester: v.semester,
            students: v.students,
            examEntries: v.examEntries,
            passed: v.passed,
            failed: v.failed,
            passRate: v.totalEntries ? Math.round((v.passed / v.totalEntries) * 10000) / 100 : 0,
            average: v.totalEntries ? Math.round((v.totalPercentage / v.totalEntries) * 100) / 100 : 0,
        }));

        res.json({
            subjectWise,
            deptWise,
            divisionWise,
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    getInternalMarks,
    requestCorrection,
    verifyCorrection,
    upsertExamMarks,
    prepareResult,
    getResultSummary,
    getResultDetail,
    finalizeResult,
    confirmFinalize,
    unfinalizeResult,
    publishResult,
    archiveResult,
    getMyPublishedResults,
    getResultCandidates,
    getExamReports,
    getExamPerformance,
    recomputeScopeResults,
};