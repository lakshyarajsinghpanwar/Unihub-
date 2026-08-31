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
    const internalMarks = record.midSemMarks ?? 0;
    const internalMax = record.midSemMaxMarks ?? 0;
    const examMarks = record.examMarks ?? 0;
    const examMax = record.examMaxMarks ?? 0;
    const total = internalMarks + examMarks;
    const outOf = internalMax + examMax;
    const percentage = outOf > 0 ? Math.round((total / outOf) * 10000) / 100 : 0;
    return {
        student: record.student,
        rollNumber: student?.rollNumber || student?.enrollmentNumber || '',
        studentName: student?.name || '',
        internalMarks,
        internalMax,
        examMarks,
        examMax,
        total,
        outOf,
        percentage,
        grade: gradeFor(percentage),
        result: percentage >= PASS_PERCENT ? 'PASS' : 'FAIL',
        remarks: outOf === 0 ? 'No component marks recorded' : '',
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
                internalMarks: 0,
                internalMax: 0,
                examMarks: 0,
                examMax: 0,
                total: 0,
                outOf: 0,
                percentage: 0,
                grade: 'F',
                result: 'FAIL',
                remarks: 'No marks recorded for this student — faculty must enter internal and exam marks.',
                complete: false,
            };
        }
        const entry = computeEntry(record, s);
        return {
            ...entry,
            complete: record.examMarks != null,
            remarks: record.examMarks == null
                ? 'Exam marks not recorded — sheet cannot be finalized until faculty enters them.'
                : (record.midSemMarks == null ? 'Internal (mid-sem) marks not recorded.' : ''),
        };
    });
};

const missingMarks = (entries) => entries.filter(e => !e.complete).length;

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
        if (result.status === 'published') return res.status(409).json({ message: 'Already published' });
        // Refresh entries from live mark records before locking. Compute the plain array
        // first (assigning through the Mongoose subdocument cast would strip non-schema
        // fields like `complete`), THEN check for missing marks, THEN persist.
        const refreshed = await buildEntries(result).catch(() => result.entries.map(e => e));
        const missing = missingMarks(refreshed);
        if (missing > 0) {
            return res.status(409).json({ message: `Cannot move to under review: ${missing} roster student(s) have no exam marks recorded. Complete marks entry first.` });
        }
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
        if (result.status === 'published') return res.status(409).json({ message: 'Already published' });
        const missing = missingMarks(result.entries);
        if (missing > 0) {
            return res.status(409).json({ message: `Cannot finalize: ${missing} roster student(s) have no exam marks recorded.` });
        }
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
        result.status = 'prepared';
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
        const [examByStatus, rooms, seatingCount, internalStats, results] = await Promise.all([
            ExamSchedule.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
            Room.aggregate([
                { $group: { _id: null, count: { $sum: 1 }, capacity: { $sum: '$capacity' } } },
                { $project: { _id: 0 } },
            ]),
            ExamSeating.countDocuments({}),
            AcademicRecord.aggregate([
                { $match: { midSemMarks: { $ne: null } } },
                { $group: { _id: null, count: { $sum: 1 }, avg: { $avg: '$midSemMarks' } } },
                { $project: { _id: 0 } },
            ]),
            Result.find().lean(),
        ]);

        const byExamStatus = {};
        examByStatus.forEach(e => { byExamStatus[e._id || 'draft'] = e.n; });

        const resCount = {};
        results.forEach(r => { resCount[r.status] = (resCount[r.status] || 0) + 1; });

        res.json({
            exams: byExamStatus,
            examsTotal: examByStatus.reduce((a, e) => a + e.n, 0),
            facilities: {
                rooms: rooms[0]?.count || 0,
                totalCapacity: rooms[0]?.capacity || 0,
            },
            seating: { allocated: seatingCount },
            internalMarks: {
                records: internalStats[0]?.count || 0,
                average: internalStats[0]?.avg ? Math.round(internalStats[0].avg * 100) / 100 : 0,
            },
            results: {
                byStatus: resCount,
                total: results.length,
                publishedEntries: results.filter(r => r.status === 'published').reduce((a, r) => a + r.entries.length, 0),
                passes: results.filter(r => r.status === 'published').reduce((a, r) => a + r.entries.filter(e => e.result === 'PASS').length, 0),
                passRate: results.filter(r => r.status === 'published').reduce((a, r) => {
                    const n = r.entries.length; return n ? a + r.entries.filter(e => e.result === 'PASS').length / n : a;
                }, 0) / Math.max(results.filter(r => r.status === 'published').length, 1) * 100,
                avgPct: results.filter(r => r.status === 'published').length
                    ? Math.round(results.filter(r => r.status === 'published').reduce((a, r) => a + (r.entries.reduce((x, e) => x + e.percentage, 0) / Math.max(r.entries.length, 1)), 0) / results.filter(r => r.status === 'published').length * 100) / 100
                    : 0,
            },
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getExamPerformance = async (req, res) => {
    try {
        const published = await Result.find({ status: 'published' }).lean();

        const subjectWise = {};
        const deptWise = {};
        const divisionWise = {};

        published.forEach(r => {
            const passes = r.entries.filter(e => e.result === 'PASS').length;
            const n = r.entries.length || 1;
            const avg = Math.round(r.entries.reduce((a, e) => a + e.percentage, 0) / n * 100) / 100;
            const line = { subject: r.subject, subjectCode: r.subjectCode, division: r.division, semester: r.semester, total: r.entries.length, pass: passes, fail: r.entries.length - passes, passRate: Math.round(passes / n * 10000) / 100, average: avg };
            (subjectWise[r.department + '||' + r.subject] = subjectWise[r.department + '||' + r.subject] || { subject: r.subject, subjectCode: r.subjectCode, department: r.department, sheets: 0, total: 0, pass: 0 })
            ; const sw = subjectWise[r.department + '||' + r.subject];
            sw.sheets += 1; sw.total += r.entries.length; sw.pass += passes;
            (deptWise[r.department] = deptWise[r.department] || { department: r.department, sheets: 0, total: 0, pass: 0 });
            const dw = deptWise[r.department]; dw.sheets += 1; dw.total += r.entries.length; dw.pass += passes;
            (divisionWise[r.department + '||' + r.division] = divisionWise[r.department + '||' + r.division] || { department: r.department, division: r.division, sheets: 0, total: 0, pass: 0 });
            const vw = divisionWise[r.department + '||' + r.division]; vw.sheets += 1; vw.total += r.entries.length; vw.pass += passes;
        });

        res.json({
            subjectWise: Object.values(subjectWise).map(x => ({ ...x, passRate: x.total ? Math.round(x.pass / x.total * 10000) / 100 : 0 })),
            deptWise: Object.values(deptWise).map(x => ({ ...x, passRate: x.total ? Math.round(x.pass / x.total * 10000) / 100 : 0 })),
            divisionWise: Object.values(divisionWise).map(x => ({ ...x, passRate: x.total ? Math.round(x.pass / x.total * 10000) / 100 : 0 })),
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