const asyncHandler = fn => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

const mongoose = require('mongoose');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const AcademicRecord = require('../models/AcademicRecord');
const User = require('../models/User');
const Timetable = require('../models/Timetable');
const { syncAssignmentToCalendar } = require('../hooks/assignmentCalendarHook');

// ─────────────────────────────────────────────
// @desc    Get all subjects/divisions assigned to logged-in faculty via Timetable
// @route   GET /api/assignments/my-subjects
// @access  Private/Faculty
// ─────────────────────────────────────────────
const getFacultySubjects = asyncHandler(async (req, res) => {
    const facultyId = req.user._id;
    const department = req.user.department;

    const timetables = await Timetable.find({
        department: department,
        status: 'published'
    });

    const combosMap = new Map();

    timetables.forEach(tt => {
        if (!tt.publishedSchedule) return;
        tt.publishedSchedule.forEach(divSched => {
            if (!divSched.schedule) return;
            divSched.schedule.forEach(day => {
                if (!day.slots) return;
                day.slots.forEach(slot => {
                    if (
                        slot.teachingStaff &&
                        slot.teachingStaff.toString() === facultyId.toString() &&
                        !slot.isEmpty &&
                        slot.subject &&
                        !slot.subject.endsWith('(cont.)')   // skip continuation lab slots
                    ) {
                        const key = `${slot.subject}|${divSched.division}`;
                        if (!combosMap.has(key)) {
                            combosMap.set(key, {
                                subject: slot.subject,
                                division: divSched.division,
                                semester: tt.semester,
                                department: tt.department,
                                isLab: slot.isLab || false
                            });
                        }
                    }
                });
            });
        });
    });

    const combos = Array.from(combosMap.values());
    res.json(combos);
});

// ─────────────────────────────────────────────
// @desc    Create a new assignment
// @route   POST /api/assignments
// @access  Private/Faculty
// ─────────────────────────────────────────────
const createAssignment = asyncHandler(async (req, res) => {
    const { title, description, subject, division, semester, department, maxMarks, deadline } = req.body;

    if (!title || !subject || !division || !semester || !department || !deadline) {
        res.status(400);
        throw new Error('Please provide all required fields');
    }

    const assignment = await Assignment.create({
        title,
        description,
        subject,
        division,
        semester: Number(semester),
        department,
        faculty: req.user._id,
        fileUrl: req.file ? `/uploads/${req.file.filename}` : null,
        originalFileName: req.file ? req.file.originalname : null,
        maxMarks: maxMarks || 100,
        deadline
    });

    // Auto-sync assignment deadline to Academic Calendar (non-blocking)
    syncAssignmentToCalendar(assignment, req.user).catch(err =>
        console.error('[CalendarSync] Assignment sync failed:', err.message)
    );

    res.status(201).json(assignment);
});

// ─────────────────────────────────────────────
// @desc    Get assignments created by logged-in faculty
// @route   GET /api/assignments/faculty
// @access  Private/Faculty
// ─────────────────────────────────────────────
const getFacultyAssignments = asyncHandler(async (req, res) => {
    const assignments = await Assignment.find({ faculty: req.user._id })
        .sort({ createdAt: -1 });
    res.json(assignments);
});

// ─────────────────────────────────────────────
// @desc    Get assignments for logged-in student
// @route   GET /api/assignments/student
// @access  Private/Student
// ─────────────────────────────────────────────
const getStudentAssignments = asyncHandler(async (req, res) => {
    const student = await User.findById(req.user._id);

    const assignments = await Assignment.find({
        division: student.division,
        semester: student.semester,
        department: student.department
    }).populate('faculty', 'name').sort({ deadline: 1 });

    const submissions = await Submission.find({ student: req.user._id });

    const assignmentsWithStatus = assignments.map(assignment => {
        const submission = submissions.find(s => s.assignment.toString() === assignment._id.toString());
        return {
            ...assignment._doc,
            submissionStatus: submission ? (submission.status === 'evaluated' ? 'Evaluated' : 'Submitted') : 'Pending',
            marks: submission ? submission.marks : null,
            remarks: submission ? submission.remarks : null
        };
    });

    res.json(assignmentsWithStatus);
});

// ─────────────────────────────────────────────
// @desc    Student submits an assignment file
// @route   POST /api/assignments/:id/submit
// @access  Private/Student
// ─────────────────────────────────────────────
const submitAssignment = asyncHandler(async (req, res) => {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
        res.status(404);
        throw new Error('Assignment not found');
    }

    const existingSubmission = await Submission.findOne({
        assignment: req.params.id,
        student: req.user._id
    });

    if (existingSubmission) {
        res.status(400);
        throw new Error('Assignment already submitted');
    }

    if (!req.file) {
        res.status(400);
        throw new Error('Please upload a file');
    }

    const submission = await Submission.create({
        assignment: req.params.id,
        student: req.user._id,
        fileUrl: `/uploads/${req.file.filename}`,
        originalFileName: req.file.originalname,
        status: 'submitted'
    });

    res.status(201).json(submission);
});

// ─────────────────────────────────────────────
// @desc    Get full student roster for an assignment (merged with submissions)
// @route   GET /api/assignments/:id/submission-roster
// @access  Private/Faculty
// ─────────────────────────────────────────────
const getSubmissionRoster = asyncHandler(async (req, res) => {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
        res.status(404);
        throw new Error('Assignment not found');
    }

    if (assignment.faculty.toString() !== req.user._id.toString()) {
        res.status(401);
        throw new Error('Not authorized');
    }

    const students = await User.find({
        role: 'student',
        division: assignment.division,
        semester: assignment.semester,
        department: assignment.department
    }).select('name rollNumber enrollmentNo _id').sort({ rollNumber: 1 });

    const submissions = await Submission.find({ assignment: req.params.id });

    const roster = students.map(student => {
        const sub = submissions.find(s => s.student.toString() === student._id.toString());
        return {
            studentId: student._id,
            rollNumber: student.rollNumber,
            name: student.name,
            enrollmentNo: student.enrollmentNo,
            submissionId: sub ? sub._id : null,
            status: sub ? (sub.status === 'evaluated' ? 'Evaluated' : 'Submitted') : 'Pending',
            marks: sub ? sub.marks : null,
            remarks: sub ? sub.remarks : '',
            fileUrl: sub ? sub.fileUrl : null,
            originalFileName: sub ? sub.originalFileName : null,
            submittedAt: sub ? sub.createdAt : null
        };
    });

    res.json({ assignment, roster });
});

// ─────────────────────────────────────────────
// @desc    Save/update evaluation for a student on an assignment (upsert)
// @route   POST /api/assignments/:id/evaluate
// @access  Private/Faculty
// ─────────────────────────────────────────────
const saveEvaluation = asyncHandler(async (req, res) => {
    const { studentId, marks, remarks, status } = req.body;
    const assignmentId = req.params.id;

    if (!studentId) {
        res.status(400);
        throw new Error('studentId is required');
    }

    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
        res.status(404);
        throw new Error('Assignment not found');
    }

    if (assignment.faculty.toString() !== req.user._id.toString()) {
        res.status(401);
        throw new Error('Not authorized');
    }

    let submission = await Submission.findOne({ assignment: assignmentId, student: studentId });

    if (submission) {
        if (marks !== undefined) submission.marks = marks;
        if (remarks !== undefined) submission.remarks = remarks;
        submission.status = status || 'evaluated';
        await submission.save();
    } else {
        submission = await Submission.create({
            assignment: assignmentId,
            student: studentId,
            marks: marks || null,
            remarks: remarks || '',
            status: status || 'submitted',
            fileUrl: null
        });
    }

    res.json(submission);
});

// ─────────────────────────────────────────────
// @desc    Get mid-sem roster for a subject + division
// @route   GET /api/assignments/mid-sem-roster?subject=X&division=Y
// @access  Private/Faculty
// ─────────────────────────────────────────────
const getMidSemRoster = asyncHandler(async (req, res) => {
    const { subject, division } = req.query;

    if (!subject || !division) {
        res.status(400);
        throw new Error('subject and division are required');
    }

    // Find semester/department from the faculty's timetable combos
    const facultyId = req.user._id;
    const department = req.user.department;

    const timetables = await Timetable.find({ department, status: 'published' });
    let semester = null;

    outer: for (const tt of timetables) {
        if (!tt.publishedSchedule) continue;
        for (const divSched of tt.publishedSchedule) {
            if (divSched.division !== division) continue;
            for (const day of divSched.schedule || []) {
                for (const slot of day.slots || []) {
                    if (slot.subject === subject && slot.teachingStaff && slot.teachingStaff.toString() === facultyId.toString()) {
                        semester = tt.semester;
                        break outer;
                    }
                }
            }
        }
    }

    const students = await User.find({
        role: 'student',
        division,
        department,
        ...(semester ? { semester } : {})
    }).select('name rollNumber enrollmentNo _id').sort({ rollNumber: 1 });

    const records = await AcademicRecord.find({
        student: { $in: students.map(s => s._id) },
        subject,
        division
    });

    const roster = students.map(student => {
        const record = records.find(r => r.student.toString() === student._id.toString());
        return {
            studentId: student._id,
            rollNumber: student.rollNumber,
            name: student.name,
            enrollmentNo: student.enrollmentNo,
            midSemMarks: record ? record.midSemMarks : null,
            midSemMaxMarks: record ? record.midSemMaxMarks : 25,
            recordId: record ? record._id : null
        };
    });

    res.json({ subject, division, semester, roster });
});

// ─────────────────────────────────────────────
// @desc    Upsert mid-semester marks for a student
// @route   POST /api/assignments/mid-sem
// @access  Private/Faculty
// ─────────────────────────────────────────────
const upsertMidSemMarks = asyncHandler(async (req, res) => {
    const { studentId, subject, division, semester, department, marks, maxMarks } = req.body;

    if (!studentId || !subject || !division) {
        res.status(400);
        throw new Error('studentId, subject, and division are required');
    }

    const record = await AcademicRecord.findOneAndUpdate(
        { student: studentId, subject, division },
        {
            $set: {
                midSemMarks: marks,
                midSemMaxMarks: maxMarks || 25,
                semester: semester || 1,
                department: department || req.user.department
            }
        },
        { upsert: true, new: true }
    );

    res.json(record);
});

// ─────────────────────────────────────────────
// @desc    Get lab manual roster for a subject + division
// @route   GET /api/assignments/lab-manual-roster?subject=X&division=Y
// @access  Private/Faculty
// ─────────────────────────────────────────────
const getLabManualRoster = asyncHandler(async (req, res) => {
    const { subject, division } = req.query;

    if (!subject || !division) {
        res.status(400);
        throw new Error('subject and division are required');
    }

    const department = req.user.department;

    const students = await User.find({
        role: 'student',
        division,
        department
    }).select('name rollNumber enrollmentNo _id').sort({ rollNumber: 1 });

    const records = await AcademicRecord.find({
        student: { $in: students.map(s => s._id) },
        subject,
        division
    });

    const roster = students.map(student => {
        const record = records.find(r => r.student.toString() === student._id.toString());
        return {
            studentId: student._id,
            rollNumber: student.rollNumber,
            name: student.name,
            enrollmentNo: student.enrollmentNo,
            labManualStatus: record ? record.labManualStatus : 'Unchecked',
            recordId: record ? record._id : null
        };
    });

    res.json({ subject, division, roster });
});

// ─────────────────────────────────────────────
// @desc    Update lab manual status for a student
// @route   PUT /api/assignments/lab-manual
// @access  Private/Faculty
// ─────────────────────────────────────────────
const updateLabManualStatus = asyncHandler(async (req, res) => {
    const { studentId, subject, division, semester, department, status } = req.body;

    if (!studentId || !subject || !division) {
        res.status(400);
        throw new Error('studentId, subject, and division are required');
    }

    const record = await AcademicRecord.findOneAndUpdate(
        { student: studentId, subject, division },
        {
            $set: {
                labManualStatus: status,
                semester: semester || 1,
                department: department || req.user.department
            }
        },
        { upsert: true, new: true }
    );

    res.json(record);
});

// ─────────────────────────────────────────────
// @desc    Delete an assignment and its submissions
// @route   DELETE /api/assignments/:id
// @access  Private/Faculty
// ─────────────────────────────────────────────
const deleteAssignment = asyncHandler(async (req, res) => {
    const assignment = await Assignment.findById(req.params.id);

    if (!assignment) {
        res.status(404);
        throw new Error('Assignment not found');
    }

    if (assignment.faculty.toString() !== req.user._id.toString()) {
        res.status(401);
        throw new Error('Not authorized to delete this assignment');
    }

    await Submission.deleteMany({ assignment: req.params.id });
    await assignment.deleteOne();

    res.json({ message: 'Assignment and associated submissions removed' });
});

// ─────────────────────────────────────────────
// @desc    Get academic records for logged-in student (mid-sem, lab manual)
// @route   GET /api/assignments/student/coursework
// @access  Private/Student
// ─────────────────────────────────────────────
const getStudentCoursework = asyncHandler(async (req, res) => {
    const student = await User.findById(req.user._id);
    if (!student) {
        res.status(404);
        throw new Error('Student not found');
    }

    const records = await AcademicRecord.find({
        student: req.user._id,
        semester: student.semester,
        department: student.department
    });

    res.json(records);
});

module.exports = {
    getFacultySubjects,
    createAssignment,
    getFacultyAssignments,
    getStudentAssignments,
    getStudentCoursework,
    submitAssignment,
    getSubmissionRoster,
    saveEvaluation,
    getMidSemRoster,
    upsertMidSemMarks,
    getLabManualRoster,
    updateLabManualStatus,
    deleteAssignment
};
