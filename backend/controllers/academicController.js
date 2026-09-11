const Note = require('../models/Note');
const Attendance = require('../models/Attendance');
const Timetable = require('../models/Timetable');
const User = require('../models/User');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const AcademicRecord = require('../models/AcademicRecord');
const Curriculum = require('../models/Curriculum');
const CourseAllocation = require('../models/CourseAllocation');
const Room = require('../models/Room');
const AcademicYear = require('../models/AcademicYear');

// --- HELPER ---
const getDayName = (date) => {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[new Date(date).getDay()];
};

// --- NOTES ---

const uploadNote = async (req, res) => {
    const { title, description, subject, department } = req.body;

    if (!req.file) {
        console.error('[Upload ERROR] No file received in request');
        return res.status(400).json({ message: 'Please upload a file' });
    }

    console.log(`[Upload] User: ${req.user._id}, Title: ${title}, File: ${req.file.originalname}, Size: ${req.file.size}`);

    if (!title || !subject) {
        return res.status(400).json({ message: 'Please add title and subject' });
    }

    try {
        let fileUrl = req.file.path;

        // If it's a local file, we need to store the relative path or full URL
        if (!process.env.CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME === 'your_cloud_name') {
            fileUrl = `/uploads/${req.file.filename}`;
        }

        const note = await Note.create({
            title,
            description,
            subject,
            department: department || req.user.department,
            faculty: req.user._id,
            fileUrl: fileUrl,
            originalFileName: req.file.originalname
        });

        console.log(`[Upload Success] Note ID: ${note._id}, URL: ${note.fileUrl}`);
        res.status(201).json(note);
    } catch (error) {
        console.error(`[Upload DATABASE ERROR]`, error);
        res.status(500).json({ message: 'Database error while saving note' });
    }
};

const getNotes = async (req, res) => {
    const { subject, department, mine } = req.query;
    let query = {};

    console.log(`[GetNotes DEBUG] UserID: ${req.user?._id}, Role: ${req.user?.role}, Dept: ${req.user?.department}, Mine: ${mine}`);

    // Enforce department filtering for students
    if (req.user.role === 'student') {
        const studentDept = req.user.department;
        if (studentDept) {
            query.department = { $regex: new RegExp('^' + studentDept + '$', 'i') };
        } else {
            console.log('[GetNotes WARNING] Student has no department assigned');
        }
    } else if (mine === 'true') {
        query.faculty = req.user._id;
    } else if (department) {
        query.department = { $regex: new RegExp('^' + department + '$', 'i') };
    }

    if (subject) query.subject = subject;

    console.log(`[GetNotes Query]`, JSON.stringify(query));

    try {
        const notes = await Note.find(query).populate('faculty', 'name').sort({ createdAt: -1 });
        console.log(`[GetNotes Success] Found: ${notes.length} notes`);
        res.json(notes);
    } catch (error) {
        console.error(`[GetNotes ERROR]`, error);
        res.status(500).json({ message: 'Error fetching notes' });
    }
};

const updateNote = async (req, res) => {
    const note = await Note.findById(req.params.id);

    if (!note) {
        res.status(404);
        throw new Error('Note not found');
    }

    // Check ownership (only faculty who uploaded it or admin can update)
    if (note.faculty.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
        res.status(401);
        throw new Error('Not authorized to update this material');
    }

    const updatedNote = await Note.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updatedNote);
};

const deleteNote = async (req, res) => {
    const note = await Note.findById(req.params.id);

    if (!note) {
        res.status(404);
        throw new Error('Note not found');
    }

    // Check ownership
    if (note.faculty.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
        res.status(401);
        throw new Error('Not authorized to delete this material');
    }

    await note.deleteOne();
    res.json({ message: 'Material removed successfully' });
};

// --- ATTENDANCE ---

// @desc    Get faculty's assigned slots for TODAY from published timetable
// @route   GET /api/academic/attendance/daily-slots
// @access  Private (Faculty)
const getFacultyDailySlots = async (req, res) => {
    try {
        const today = getDayName(new Date());
        const facultyId = req.user._id;

        // Find all published timetables for the faculty's department (any semester)
        const timetables = await Timetable.find({
            department: req.user.department,
            status: 'published'
        });

        const dailySlots = [];

        timetables.forEach(tt => {
            tt.publishedSchedule.forEach(divSched => {
                const daySched = divSched.schedule.find(s => s.day === today);
                if (daySched) {
                    daySched.slots.forEach((slot, index) => {
                        if (!slot.isEmpty && slot.teachingStaff?.toString() === facultyId.toString()) {
                            // Check if this slot is already part of a multi-slot lab we've added
                            const isAlreadyAdded = dailySlots.find(d => 
                                d.division === divSched.division && 
                                d.semester === tt.semester &&
                                index + 1 > d.slotNumber && index + 1 <= (d.slotEnd || d.slotNumber)
                            );

                            if (!isAlreadyAdded) {
                                dailySlots.push({
                                    division: divSched.division,
                                    semester: tt.semester,
                                    subject: slot.subject,
                                    slotNumber: index + 1,
                                    slotEnd: slot.isLab && slot.labSlotLength > 1 ? index + slot.labSlotLength : index + 1,
                                    isLab: slot.isLab,
                                    slotPattern: tt.slotPattern
                                });
                            }
                        }
                    });
                }
            });
        });

        // Add existence check for attendance records
        const results = await Promise.all(dailySlots.map(async (slot) => {
            const attendance = await Attendance.findOne({
                date: {
                    $gte: new Date().setUTCHours(0, 0, 0, 0),
                    $lt: new Date().setUTCHours(23, 59, 59, 999)
                },
                division: slot.division,
                slotNumber: slot.slotNumber,
                subject: slot.subject
            });

            return {
                ...slot,
                attendanceId: attendance?._id || null,
                isLocked: attendance ? (new Date() - new Date(attendance.createdAt)) / (1000 * 60 * 60) > 30 : false,
                lastSavedAt: attendance?.updatedAt || null
            };
        }));

        res.json(results.sort((a, b) => a.slotNumber - b.slotNumber));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get attendance session (check if exists)
// @route   GET /api/academic/attendance/session
// @access  Private (Faculty)
const getAttendanceSession = async (req, res) => {
    const { date, division, subject, slotNumber } = req.query;

    if (!date || !division || !subject || !slotNumber) {
        return res.status(400).json({ message: 'Missing required parameters' });
    }

    try {
        const attendance = await Attendance.findOne({
            date: new Date(date),
            division,
            subject,
            slotNumber: parseInt(slotNumber)
        }).populate('records.student', 'name rollNumber');

        if (attendance) {
            res.json(attendance);
        } else {
            res.status(404).json({ message: 'No attendance record found' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Mark or Update attendance
// @route   POST /api/academic/attendance
// @access  Private (Faculty)
const markAttendance = async (req, res) => {
    const { date, division, subject, slotNumber, slotEnd, isLab, records, semester } = req.body;
    const facultyId = req.user._id;

    if (!date || !division || !subject || !slotNumber || !records || !semester) {
        return res.status(400).json({ message: 'Missing required fields' });
    }

    try {
        let attendance = await Attendance.findOne({
            date: new Date(date),
            division,
            subject,
            slotNumber: parseInt(slotNumber)
        });

        if (attendance) {
            // 30-hour Edit Lock Rule
            const now = new Date();
            const createdTime = new Date(attendance.createdAt);
            const hoursDiff = (now - createdTime) / (1000 * 60 * 60);

            if (hoursDiff > 30) {
                return res.status(403).json({ message: 'Attendance is locked. Editing is allowed only within 30 hours of saving.' });
            }

            attendance.records = records;
            attendance.semester = semester;
            attendance.lastEditedAt = Date.now();
            await attendance.save();
            res.status(200).json(attendance);
        } else {
            // Strict Timetable Verification for new records
            const dayOfWeek = getDayName(date);
            const timetable = await Timetable.findOne({
                department: req.user.department,
                semester: parseInt(semester),
                status: 'published'
            });

            if (!timetable) {
                return res.status(403).json({ message: 'No published timetable found for this department/semester.' });
            }

            const divSched = timetable.publishedSchedule.find(d => d.division === division);
            const daySched = divSched?.schedule.find(s => s.day === dayOfWeek);
            const slotEntry = daySched?.slots[parseInt(slotNumber) - 1];

            if (!slotEntry || slotEntry.isEmpty || slotEntry.teachingStaff?.toString() !== facultyId.toString() || slotEntry.subject !== subject) {
                return res.status(403).json({ message: 'Timetable verification failed. You are not scheduled for this slot.' });
            }

            attendance = await Attendance.create({
                faculty: facultyId,
                date: new Date(date),
                division,
                subject,
                slotNumber: parseInt(slotNumber),
                slotEnd: slotEnd || parseInt(slotNumber),
                isLab: isLab || false,
                records,
                semester,
                lastEditedAt: Date.now()
            });
            res.status(201).json(attendance);
        }
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ message: 'Attendance already exists for this slot.' });
        }
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get student attendance
// @route   GET /api/academic/attendance/my
// @access  Private (Student)
const getMyAttendance = async (req, res) => {
    try {
        const attendanceRecords = await Attendance.find({
            'records.student': req.user._id
        }).sort({ date: -1, slotNumber: 1 });

        const myAttendance = attendanceRecords.map(record => {
            const myRecord = record.records.find(r => r.student.toString() === req.user._id.toString());
            return {
                _id: record._id,
                date: record.date,
                subject: record.subject,
                slotNumber: record.slotNumber,
                status: myRecord ? myRecord.status : 'N/A',
                semester: record.semester
            };
        });

        res.json(myAttendance);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getStudentAttendance = async (req, res) => {
    try {
        const studentId = req.user._id;
        const { semester, subject, startDate, endDate } = req.query;

        let query = { 'records.student': studentId };

        if (semester) query.semester = parseInt(semester);
        if (subject) query.subject = subject;
        if (startDate || endDate) {
            query.date = {};
            if (startDate) query.date.$gte = new Date(startDate);
            if (endDate) query.date.$lte = new Date(endDate);
        }

        const attendanceRecords = await Attendance.find(query)
            .populate('faculty', 'name')
            .sort({ date: -1, slotNumber: 1 });

        const formattedRecords = attendanceRecords.map(record => {
            const myRecord = record.records.find(r => r.student.toString() === studentId.toString());
            return {
                _id: record._id,
                date: record.date,
                subject: record.subject,
                division: record.division,
                slotNumber: record.slotNumber,
                slotEnd: record.slotEnd,
                isLab: record.isLab,
                status: myRecord ? myRecord.status : 'N/A',
                semester: record.semester,
                facultyName: record.faculty ? record.faculty.name : 'Unknown'
            };
        });

        res.json(formattedRecords);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get students assigned to faculty's divisions/subjects
// @route   GET /api/academic/faculty/students
// @access  Private (Faculty)
const getFacultyStudents = async (req, res) => {
    try {
        const facultyId = req.user._id;
        const department = req.user.department;
        const isManagement = req.user.facultyPosition === 'HOD' || req.user.facultyPosition === 'Dean';

        // 1. Find all published timetables for the faculty's department
        const timetables = await Timetable.find({
            department,
            status: 'published'
        });

        // 2. Extract unique assignments (division, semester, subject)
        const assignmentsMap = new Map();
        const divisionsSet = new Set();
        const semestersSet = new Set();

        timetables.forEach(tt => {
            (tt.publishedSchedule || []).forEach(divSched => {
                (divSched.schedule || []).forEach(day => {
                    (day.slots || []).forEach(slot => {
                        const isAssigned = isManagement || (slot.teachingStaff?.toString() === facultyId.toString());
                        if (
                            !slot.isEmpty &&
                            slot.subject &&
                            !slot.subject.endsWith('(cont.)') &&
                            isAssigned
                        ) {
                            const key = `${divSched.division}-${tt.semester}-${slot.subject}`;
                            if (!assignmentsMap.has(key)) {
                                assignmentsMap.set(key, {
                                    division: divSched.division,
                                    semester: tt.semester,
                                    subject: slot.subject
                                });
                                divisionsSet.add(divSched.division);
                                semestersSet.add(tt.semester);
                            }
                        }
                    });
                });
            });
        });

        const assignments = Array.from(assignmentsMap.values());

        // 3. Fetch students belonging to the discovered divisions and semesters
        let studentQuery = { role: 'student', department };
        if (divisionsSet.size > 0 && semestersSet.size > 0) {
            studentQuery.division = { $in: Array.from(divisionsSet) };
            studentQuery.semester = { $in: Array.from(semestersSet) };
        } else if (req.user.divisions?.length) {
            studentQuery.division = { $in: req.user.divisions };
        }

        const students = await User.find(studentQuery)
            .select('rollNumber enrollmentNo name division department semester programs course email phoneNumber currentAddress permanentAddress')
            .sort({ division: 1, rollNumber: 1 });

        res.json({
            students,
            assignments
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get student progress analytics for faculty
// @route   GET /api/academic/faculty/student-progress
// @access  Private (Faculty)
const getFacultyStudentProgress = async (req, res) => {
    try {
        const facultyId = req.user._id;
        const department = req.user.department;
        const isManagement = req.user.facultyPosition === 'HOD' || req.user.facultyPosition === 'Dean';

        // 1. Get faculty-assigned subject/division combos from published timetable
        const timetables = await Timetable.find({ department, status: 'published' });
        const assignmentsMap = new Map();

        timetables.forEach(tt => {
            (tt.publishedSchedule || []).forEach(divSched => {
                (divSched.schedule || []).forEach(daySched => {
                    (daySched.slots || []).forEach(slot => {
                        const isAssigned = isManagement || (slot.teachingStaff?.toString() === facultyId.toString());
                        if (
                            !slot.isEmpty &&
                            slot.subject &&
                            !slot.subject.endsWith('(cont.)') &&
                            isAssigned
                        ) {
                            const key = `${divSched.division}|${tt.semester}|${slot.subject}`;
                            if (!assignmentsMap.has(key)) {
                                assignmentsMap.set(key, {
                                    division: divSched.division,
                                    semester: tt.semester,
                                    subject: slot.subject,
                                    isLab: slot.isLab || false
                                });
                            }
                        }
                    });
                });
            });
        });

        const combos = Array.from(assignmentsMap.values());
        if (combos.length === 0) {
            return res.json({ rows: [], combos: [] });
        }

        const divisions = [...new Set(combos.map(c => c.division))];
        const semesters = [...new Set(combos.map(c => c.semester))];
        const subjects = [...new Set(combos.map(c => c.subject))];

        // 2. Fetch all students in assigned divisions
        const students = await User.find({
            role: 'student',
            department,
            division: { $in: divisions },
            semester: { $in: semesters }
        }).select('name rollNumber enrollmentNo division semester department').sort({ rollNumber: 1 });

        // 3. Pre-fetch all data in bulk
        const [attendanceRecords, assignments, submissions, academicRecords] = await Promise.all([
            Attendance.find({ division: { $in: divisions }, semester: { $in: semesters }, subject: { $in: subjects } }),
            Assignment.find({ faculty: facultyId, division: { $in: divisions } }),
            Submission.find({ assignment: { $in: [] } }), // will recompute below
            AcademicRecord.find({ student: { $in: students.map(s => s._id) }, subject: { $in: subjects } })
        ]);

        // Re-fetch submissions for all faculty assignments properly
        const facultyAssignments = await Assignment.find({ faculty: facultyId });
        const allSubmissions = await Submission.find({
            assignment: { $in: facultyAssignments.map(a => a._id) }
        });

        // 4. Build one row per student per subject combo
        const rows = [];

        students.forEach(student => {
            const studentCombos = combos.filter(c => c.division === student.division && c.semester === student.semester);

            studentCombos.forEach(combo => {
                // ── Attendance ────────────────────────────────
                const subjectAttendance = attendanceRecords.filter(r =>
                    r.division === student.division &&
                    r.semester === student.semester &&
                    r.subject === combo.subject
                );
                const totalClasses = subjectAttendance.length;
                const attendedClasses = subjectAttendance.filter(r =>
                    r.records.some(rec => rec.student.toString() === student._id.toString() && rec.status === 'Present')
                ).length;
                const attendancePct = totalClasses > 0 ? Math.round((attendedClasses / totalClasses) * 100) : 0;

                // ── Mid-Sem Marks ─────────────────────────────
                const academicRecord = academicRecords.find(r =>
                    r.student.toString() === student._id.toString() &&
                    r.subject === combo.subject &&
                    r.division === student.division
                );
                const midSemMarks = academicRecord?.midSemMarks ?? null;
                const midSemMaxMarks = academicRecord?.midSemMaxMarks ?? 25;
                const labManualStatus = academicRecord?.labManualStatus ?? 'N/A';

                // ── Assignment Status & Marks ─────────────────
                // Find the most recent/relevant assignment for this subject+division
                const subjectAssignment = facultyAssignments.find(a =>
                    a.subject === combo.subject && a.division === combo.division
                );
                let assignmentStatus = 'No Assignment';
                let assignmentMarks = null;
                let assignmentMaxMarks = null;

                if (subjectAssignment) {
                    assignmentMaxMarks = subjectAssignment.maxMarks;
                    const submission = allSubmissions.find(s =>
                        s.assignment.toString() === subjectAssignment._id.toString() &&
                        s.student.toString() === student._id.toString()
                    );
                    if (submission) {
                        assignmentStatus = submission.status === 'evaluated' ? 'Evaluated' : 'Submitted';
                        assignmentMarks = submission.marks;
                    } else {
                        assignmentStatus = 'Pending';
                    }
                }

                // ── Overall Status ────────────────────────────
                let status;
                if (attendancePct >= 85) status = 'Excellent';
                else if (attendancePct >= 75) status = 'Good';
                else if (attendancePct >= 65) status = 'Average';
                else status = 'Needs Improvement';

                rows.push({
                    studentId: student._id,
                    rollNumber: student.rollNumber,
                    enrollmentNo: student.enrollmentNo,
                    name: student.name,
                    division: student.division,
                    semester: student.semester,
                    department: student.department,
                    subject: combo.subject,
                    isLab: combo.isLab,
                    // Attendance
                    totalClasses,
                    attendedClasses,
                    attendancePct,
                    // Mid-sem
                    midSemMarks,
                    midSemMaxMarks,
                    // Assignment
                    assignmentStatus,
                    assignmentMarks,
                    assignmentMaxMarks,
                    // Lab manual
                    labManualStatus,
                    // Overall
                    status
                });
            });
        });

        res.json({ rows, combos });
    } catch (error) {
        console.error('Student progress error:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get all faculty in HOD's/Dean's department with workload
// @route   GET /api/academic/faculty/list
// @access  Private (HOD, Dean)
const getFacultyList = async (req, res) => {
    try {
        const callerId = req.user._id;
        const department = req.user.department;

        // 1. Fetch all teaching staff in this department (exclude HODs/Deans from the list)
        const facultyMembers = await User.find({
            role: 'faculty',
            department: department,
            _id: { $ne: callerId },
            facultyPosition: { $in: ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Lab Instructor', 'Teaching Assistant'] }
        }).select('_id staffId name facultyPosition department specialization email phoneNumber joiningDate subjects divisions');

        // 2. Fetch all PUBLISHED timetables for this department (source of truth for weekly classes)
        const timetables = await Timetable.find({ department, status: 'published' });

        // 3. Fetch all course allocations with faculty assigned in this department
        const CourseAllocation = require('../models/CourseAllocation');
        const courseAllocations = await CourseAllocation.find({ department, faculty: { $ne: null } });

        // 3. Compute workload for each faculty
        const facultyWorkloads = facultyMembers.map(faculty => {
            const facultyIdStr = faculty._id.toString();
            const subjectsSet = new Set();
            const divisionsSet = new Set();
            let totalWeeklyClasses = 0;

            // --- PRIMARY SOURCE: Published Timetable ---
            timetables.forEach(tt => {
                if (!tt.publishedSchedule) return;
                tt.publishedSchedule.forEach(divSched => {
                    const division = divSched.division;
                    (divSched.schedule || []).forEach(daySched => {
                        (daySched.slots || []).forEach(slot => {
                            if (!slot.isEmpty && slot.teachingStaff?.toString() === facultyIdStr) {
                                if (slot.subject && !slot.subject.endsWith('(cont.)')) {
                                    subjectsSet.add(slot.subject);
                                }
                                divisionsSet.add(division);
                                totalWeeklyClasses++;
                            }
                        });
                    });
                });
            });

            // --- SECONDARY SOURCE: Course Allocation (faculty assigned but may not have timetable yet) ---
            if (subjectsSet.size === 0) {
                courseAllocations.forEach(alloc => {
                    if (alloc.faculty?.toString() === facultyIdStr) {
                        subjectsSet.add(alloc.subjectName);
                        (alloc.divisions || []).forEach(div => divisionsSet.add(div));
                    }
                });
            }

            // --- TERTIARY SOURCE: User registration subjects/divisions (set at account creation) ---
            if (subjectsSet.size === 0 && Array.isArray(faculty.subjects) && faculty.subjects.length > 0) {
                faculty.subjects.forEach(s => {
                    // Strip subject code in parentheses e.g. "Mathematics I (MTH101)" → "Mathematics I"
                    const cleaned = s.replace(/\s*\([^)]*\)\s*$/, '').trim();
                    subjectsSet.add(cleaned || s);
                });
                if (Array.isArray(faculty.divisions)) {
                    faculty.divisions.forEach(d => divisionsSet.add(d));
                }
            }

            return {
                _id: faculty._id,
                staffId: faculty.staffId || 'N/A',
                name: faculty.name,
                position: faculty.facultyPosition,
                department: faculty.department,
                specialization: faculty.specialization || 'N/A',
                email: faculty.email,
                phoneNumber: faculty.phoneNumber || 'N/A',
                joiningDate: faculty.joiningDate,
                workload: {
                    subjectsAssigned: Array.from(subjectsSet),
                    divisionsAssigned: Array.from(divisionsSet),
                    totalWeeklyClasses,
                    // Surface which source was used for transparency
                    assignmentSource: totalWeeklyClasses > 0 ? 'timetable' : (subjectsSet.size > 0 ? 'courseAllocationOrRegistration' : 'none')
                }
            };
        });

        res.json(facultyWorkloads);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get faculty workload for HOD
// @route   GET /api/academic/faculty/workload
// @access  Private (HOD)
const getFacultyWorkload = async (req, res) => {
    try {
        const hodId = req.user._id;
        const department = req.user.department;

        // 1. Fetch teaching staff in department (except HOD)
        const facultyMembers = await User.find({
            role: 'faculty',
            department: department,
            _id: { $ne: hodId },
            facultyPosition: { $in: ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Lab Instructor', 'Teaching Assistant'] }
        }).select('_id staffId name facultyPosition department');

        // 2. Fetch all published timetables for this department
        const timetables = await Timetable.find({ department, status: 'published' });

        // 3. Compute workload for each faculty
        const workloadData = facultyMembers.map(faculty => {
            const facultyIdStr = faculty._id.toString();
            const subjectsSet = new Set();
            const divisionsSet = new Set();
            let theoryClasses = 0;
            let labSessions = 0;
            
            // Map to store weekly schedule details for the "View Details" modal
            // Format: { Monday: [ { startTime, endTime, subject, division, type } ] }
            const weeklyScheduleMap = { Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [], Saturday: [] };

            timetables.forEach(tt => {
                if (!tt.publishedSchedule) return;
                tt.publishedSchedule.forEach(divSched => {
                    const division = divSched.division;
                    (divSched.schedule || []).forEach(daySched => {
                        const dayName = daySched.day;
                        let currentLabGroup = null; // Used to group consecutive lab slots

                        (daySched.slots || []).forEach(slot => {
                            if (!slot.isEmpty && slot.teachingStaff?.toString() === facultyIdStr) {
                                const isLab = slot.subject && (slot.subject.toLowerCase().includes('lab') || slot.subject.endsWith('(cont.)'));
                                
                                // Base subject name extraction (remove (cont.) if present)
                                const baseSubject = slot.subject ? slot.subject.replace(' (cont.)', '').trim() : 'Unknown';
                                subjectsSet.add(baseSubject);
                                divisionsSet.add(division);

                                // Schedule entry for details modal
                                if (weeklyScheduleMap[dayName]) {
                                    weeklyScheduleMap[dayName].push({
                                        startTime: slot.startTime,
                                        endTime: slot.endTime,
                                        subject: baseSubject,
                                        division: division,
                                        type: isLab ? 'Lab' : 'Theory'
                                    });
                                }

                                // Metrics Calculation
                                if (isLab) {
                                    // Lab Grouping: If consecutive slots have the same subject and division, treat as 1 session
                                    const labGroupKey = `${baseSubject}-${division}`;
                                    if (currentLabGroup !== labGroupKey) {
                                        labSessions++;
                                        currentLabGroup = labGroupKey;
                                    }
                                } else {
                                    theoryClasses++;
                                    currentLabGroup = null; // Reset lab group on theory class
                                }
                            } else {
                                currentLabGroup = null; // Reset if blank slot or different teacher
                            }
                        });
                    });
                });
            });

            // Total Teaching Hours assumption: a theory class is 1 hour, a lab session is 2 hours.
            // If the application defines labs as 2 slots (2 hours), we can do:
            // Since we know labs span multiple slots but count as 1 *session*, we multiply by 2.
            const totalWeeklyHours = theoryClasses + (labSessions * 2);

            // Determine Load Status
            let loadStatus = 'Normal Load';
            if (totalWeeklyHours <= 10) loadStatus = 'Light Load';
            else if (totalWeeklyHours > 16) loadStatus = 'Heavy Load';

            return {
                _id: faculty._id,
                staffId: faculty.staffId || 'N/A',
                name: faculty.name,
                position: faculty.facultyPosition,
                department: faculty.department,
                metrics: {
                    subjectsAssigned: Array.from(subjectsSet),
                    divisionsAssigned: Array.from(divisionsSet),
                    theoryClasses,
                    labSessions,
                    totalWeeklyHours,
                    loadStatus
                },
                weeklySchedule: weeklyScheduleMap
            };
        });

        res.json(workloadData);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Helper to enforce strict department scoping for users with assigned departments
const resolveUserDepartment = (req) => {
    const userDept = req.user?.department;
    const isRestricted = req.user?.facultyPosition === 'HOD' ||
                         req.user?.adminRole === 'Department Admin' ||
                         (req.user?.role === 'faculty' && req.user?.facultyPosition !== 'Dean');

    if (userDept && isRestricted) {
        if (req.query?.department && req.query.department !== userDept) {
            const err = new Error(`Access denied: You are restricted to your assigned department (${userDept})`);
            err.statusCode = 403;
            throw err;
        }
        if (req.body?.department && req.body.department !== userDept) {
            const err = new Error(`Access denied: You are restricted to your assigned department (${userDept})`);
            err.statusCode = 403;
            throw err;
        }
        return userDept;
    }

    return req.query?.department || req.body?.department || userDept || null;
};

// @desc    Get metadata (years, programs, courses, faculty, rooms, divisions) for Course Allocation form
// @route   GET /api/academic/faculty/course-allocation/meta
// @access  Private (HOD, Dean, Admin)
const getCourseAllocationMeta = async (req, res) => {
    try {
        let department;
        try {
            department = resolveUserDepartment(req);
        } catch (authErr) {
            return res.status(authErr.statusCode || 403).json({ message: authErr.message });
        }

        const deptFilter = department ? { department } : {};

        // 1. Academic Years
        let years = [];
        try {
            const yDocs = await AcademicYear.find().sort({ startDate: -1 });
            years = yDocs.map(y => y.label || y.year);
        } catch {
            years = ['2026-2027', '2025-2026'];
        }
        if (years.length === 0) years = ['2026-2027', '2025-2026'];

        // 2. Curriculums for academic hierarchy & subjects (strictly department-scoped)
        const curriculums = await Curriculum.find({ ...deptFilter, isActive: true }).lean();

        // 3. Faculty in department (strictly department-scoped)
        const faculty = await User.find({
            role: 'faculty',
            ...deptFilter,
            facultyPosition: { $in: ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Lab Instructor', 'Teaching Assistant'] }
        }).select('_id name facultyPosition staffId email department').sort({ name: 1 });

        // 4. Active Rooms from Campus Facilities
        const rooms = await Room.find({ status: 'Active' })
            .populate('building', 'name code')
            .sort({ roomNumber: 1 })
            .lean();

        // 5. Divisions for department (strictly department-scoped)
        const studentDivisions = await User.distinct('division', { role: 'student', ...deptFilter });
        const divisions = studentDivisions.filter(Boolean).sort();

        res.json({
            department,
            academicYears: years,
            curriculums,
            faculty,
            rooms: rooms.map(r => ({
                _id: r._id,
                roomNumber: r.roomNumber,
                capacity: r.capacity,
                roomType: r.roomType,
                buildingName: r.building?.name || 'Main Campus',
                buildingCode: r.building?.code || ''
            })),
            divisions
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get course allocations for department
// @route   GET /api/academic/faculty/course-allocation
// @access  Private (HOD, Dean, Admin)
const getCourseAllocations = async (req, res) => {
    try {
        let department;
        try {
            department = resolveUserDepartment(req);
        } catch (authErr) {
            return res.status(authErr.statusCode || 403).json({ message: authErr.message });
        }

        const deptFilter = department ? { department } : {};

        // 1. Fetch existing CourseAllocation documents from database
        let allocations = await CourseAllocation.find({ ...deptFilter, isActive: true })
            .populate('faculty', '_id name facultyPosition staffId email')
            .populate({ path: 'room', populate: { path: 'building', select: 'name code' } })
            .sort({ semester: 1, subjectName: 1 });

        // 2. Fetch Curriculums and Timetables to ensure any new subjects are synced
        const curriculums = await Curriculum.find({ ...deptFilter, isActive: true }).lean();
        const timetables = await Timetable.find({ ...deptFilter, status: 'published' }).lean();

        // Build timetable map of subject -> { facultyId, divisions, roomName }
        const ttAssignmentMap = new Map();
        for (const tt of timetables) {
            for (const divSched of (tt.publishedSchedule || [])) {
                const division = divSched.division;
                for (const daySched of (divSched.schedule || [])) {
                    for (const slot of (daySched.slots || [])) {
                        if (!slot.isEmpty && slot.subject) {
                            const baseSubj = slot.subject.replace(' (cont.)', '').trim();
                            const key = `${tt.department}|${tt.semester}|${baseSubj.toLowerCase()}`;
                            if (!ttAssignmentMap.has(key)) {
                                ttAssignmentMap.set(key, {
                                    teachingStaff: slot.teachingStaff,
                                    divisions: new Set(),
                                    roomName: slot.roomName || ''
                                });
                            }
                            const entry = ttAssignmentMap.get(key);
                            entry.divisions.add(division);
                            if (slot.teachingStaff && !entry.teachingStaff) entry.teachingStaff = slot.teachingStaff;
                        }
                    }
                }
            }
        }

        // Build in-memory set of existing keys to guarantee no duplicates
        const existingKeySet = new Set(
            allocations.map(a => `${a.department}|${a.semester}|${a.subjectName.trim().toLowerCase()}|${a.subjectType}`)
        );

        let needsRefetch = false;
        for (const cur of curriculums) {
            for (const subj of (cur.subjects || [])) {
                const type = subj.isLab || subj.subjectType === 'Lab' ? 'Lab' : 'Theory';
                const key = `${cur.department}|${cur.semester}|${subj.subjectName.trim().toLowerCase()}|${type}`;

                if (!existingKeySet.has(key)) {
                    existingKeySet.add(key); // prevent duplicate across different specializations

                    const ttKey = `${cur.department}|${cur.semester}|${subj.subjectName.trim().toLowerCase()}`;
                    const ttMatch = ttAssignmentMap.get(ttKey);

                    try {
                        await CourseAllocation.create({
                            academicYear: cur.academicSession || '2026-2027',
                            program: cur.program,
                            course: cur.course,
                            department: cur.department,
                            specialization: cur.specialization || 'Core',
                            year: cur.year || Math.ceil(cur.semester / 2),
                            semester: cur.semester,
                            subjectCode: subj.subjectCode || '',
                            subjectName: subj.subjectName.trim(),
                            subjectType: type,
                            credits: subj.credits || (type === 'Lab' ? 2 : 3),
                            faculty: ttMatch?.teachingStaff || null,
                            divisions: ttMatch ? Array.from(ttMatch.divisions) : [],
                            allocatedBy: req.user._id,
                            isActive: true
                        });
                        needsRefetch = true;
                    } catch (dupErr) {
                        // Unique index caught it; proceed cleanly
                    }
                }
            }
        }

        if (needsRefetch) {
            allocations = await CourseAllocation.find({ ...deptFilter, isActive: true })
                .populate('faculty', '_id name facultyPosition staffId email')
                .populate({ path: 'room', populate: { path: 'building', select: 'name code' } })
                .sort({ semester: 1, subjectName: 1 });
        }

        // Format and return response
        const formatted = allocations.map(a => ({
            _id: a._id,
            academicYear: a.academicYear,
            program: a.program,
            course: a.course,
            department: a.department,
            specialization: a.specialization,
            year: a.year,
            semester: a.semester,
            subjectCode: a.subjectCode,
            subject: a.subjectName,
            subjectName: a.subjectName,
            subjectType: a.subjectType,
            isLab: a.subjectType === 'Lab',
            credits: a.credits,
            divisions: a.divisions || [],
            roomNames: a.room ? [`${a.room.roomNumber}${a.room.building?.name ? ` (${a.room.building.name})` : ''}`] : [],
            room: a.room ? {
                _id: a.room._id,
                roomNumber: a.room.roomNumber,
                capacity: a.room.capacity,
                roomType: a.room.roomType,
                buildingName: a.room.building?.name || ''
            } : null,
            faculty: a.faculty ? {
                _id: a.faculty._id,
                name: a.faculty.name,
                position: a.faculty.facultyPosition,
                staffId: a.faculty.staffId || '',
                email: a.faculty.email || ''
            } : null
        }));

        res.json(formatted);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Create a new course allocation
// @route   POST /api/academic/faculty/course-allocation
// @access  Private (HOD, Dean, Super Admin)
const createCourseAllocation = async (req, res) => {
    try {
        let dept;
        try {
            dept = resolveUserDepartment(req);
        } catch (authErr) {
            return res.status(authErr.statusCode || 403).json({ message: authErr.message });
        }

        const {
            academicYear, program, course, specialization,
            year, semester, subjectCode, subjectName, subjectType,
            credits, facultyId, divisions, roomId
        } = req.body;

        if (!dept || !semester || !subjectName) {
            return res.status(400).json({ message: 'Department, semester, and subject name are required' });
        }

        // 2. Validate Faculty if supplied (must be in department)
        let validFacultyId = null;
        if (facultyId) {
            const facUser = await User.findOne({ _id: facultyId, role: 'faculty', department: dept });
            if (!facUser) {
                return res.status(400).json({ message: `Selected faculty member does not exist in ${dept}` });
            }
            validFacultyId = facUser._id;
        }

        // 3. Validate Room if supplied
        let validRoomId = null;
        if (roomId) {
            const roomDoc = await Room.findById(roomId);
            if (!roomDoc || roomDoc.status !== 'Active') {
                return res.status(400).json({ message: 'Selected room is not active or does not exist' });
            }
            validRoomId = roomDoc._id;
        }

        // 4. Duplicate Check & Upsert
        const normalizedType = subjectType === 'Lab' ? 'Lab' : 'Theory';
        const existing = await CourseAllocation.findOne({
            academicYear: academicYear || '2026-2027',
            department: dept,
            semester: Number(semester),
            subjectName: { $regex: `^${subjectName.trim()}$`, $options: 'i' },
            subjectType: normalizedType,
            isActive: true
        });

        let allocation;
        if (existing) {
            // Update existing allocation
            if (validFacultyId) existing.faculty = validFacultyId;
            if (Array.isArray(divisions) && divisions.length > 0) existing.divisions = divisions;
            if (validRoomId) existing.room = validRoomId;
            if (credits) existing.credits = Number(credits);
            if (program) existing.program = program;
            if (course) existing.course = course;
            existing.allocatedBy = req.user._id;
            allocation = await existing.save();
        } else {
            allocation = await CourseAllocation.create({
                academicYear: academicYear || '2026-2027',
                program: program || 'UG',
                course: course || 'B.Tech',
                department: dept,
                specialization: specialization || 'Core',
                year: year ? Number(year) : Math.ceil(Number(semester) / 2),
                semester: Number(semester),
                subjectCode: subjectCode || '',
                subjectName: subjectName.trim(),
                subjectType: normalizedType,
                credits: credits ? Number(credits) : (normalizedType === 'Lab' ? 2 : 3),
                faculty: validFacultyId,
                divisions: Array.isArray(divisions) ? divisions : (divisions ? [divisions] : []),
                room: validRoomId,
                allocatedBy: req.user._id,
                isActive: true
            });
        }

        const populated = await CourseAllocation.findById(allocation._id)
            .populate('faculty', '_id name facultyPosition staffId email')
            .populate({ path: 'room', populate: { path: 'building', select: 'name code' } });

        res.status(201).json(populated);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Update an existing course allocation (assign/change faculty, room, divisions)
// @route   PUT /api/academic/faculty/course-allocation/:id
// @access  Private (HOD, Dean, Super Admin)
const updateCourseAllocation = async (req, res) => {
    try {
        const { id } = req.params;
        const { facultyId, divisions, roomId, credits, subjectType, specialization } = req.body;

        const allocation = await CourseAllocation.findById(id);
        if (!allocation) {
            return res.status(404).json({ message: 'Course allocation record not found' });
        }

        // Strict Department Scope Validation
        const userDept = req.user?.department;
        const isRestricted = req.user?.facultyPosition === 'HOD' ||
                             req.user?.adminRole === 'Department Admin' ||
                             (req.user?.role === 'faculty' && req.user?.facultyPosition !== 'Dean');

        if (userDept && isRestricted && allocation.department !== userDept) {
            return res.status(403).json({ message: `Access denied: You can only modify allocations within your assigned department (${userDept})` });
        }

        // Validate Faculty if provided
        if (facultyId !== undefined) {
            if (facultyId === null || facultyId === '') {
                allocation.faculty = null;
            } else {
                const facUser = await User.findOne({ _id: facultyId, role: 'faculty' });
                if (!facUser) {
                    return res.status(400).json({ message: 'Selected faculty member does not exist' });
                }
                allocation.faculty = facUser._id;
            }
        }

        // Validate Room if provided
        if (roomId !== undefined) {
            if (roomId === null || roomId === '') {
                allocation.room = null;
            } else {
                const roomDoc = await Room.findById(roomId);
                if (!roomDoc || roomDoc.status !== 'Active') {
                    return res.status(400).json({ message: 'Selected room is not active or does not exist' });
                }
                allocation.room = roomDoc._id;
            }
        }

        if (Array.isArray(divisions)) allocation.divisions = divisions;
        if (credits) allocation.credits = Number(credits);
        if (subjectType) allocation.subjectType = subjectType;
        if (specialization) allocation.specialization = specialization;
        allocation.allocatedBy = req.user._id;

        await allocation.save();

        const populated = await CourseAllocation.findById(allocation._id)
            .populate('faculty', '_id name facultyPosition staffId email')
            .populate({ path: 'room', populate: { path: 'building', select: 'name code' } });

        res.json(populated);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Delete or unassign a course allocation
// @route   DELETE /api/academic/faculty/course-allocation/:id
// @access  Private (HOD, Dean, Super Admin)
const deleteCourseAllocation = async (req, res) => {
    try {
        const { id } = req.params;
        const allocation = await CourseAllocation.findById(id);
        if (!allocation) {
            return res.status(404).json({ message: 'Course allocation record not found' });
        }

        const userDept = req.user?.department;
        const isRestricted = req.user?.facultyPosition === 'HOD' ||
                             req.user?.adminRole === 'Department Admin' ||
                             (req.user?.role === 'faculty' && req.user?.facultyPosition !== 'Dean');

        if (userDept && isRestricted && allocation.department !== userDept) {
            return res.status(403).json({ message: `Access denied: You can only modify allocations within your assigned department (${userDept})` });
        }

        // Reset assignments
        allocation.faculty = null;
        allocation.divisions = [];
        allocation.room = null;
        await allocation.save();

        res.json({ message: 'Course allocation unassigned successfully', allocation });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get academic reports for department (HOD / Dean)
// @route   GET /api/academic/faculty/reports
// @access  Private (HOD, Dean)
const getAcademicReports = async (req, res) => {
    try {
        const department = req.user.department;

        // 1. Students in department
        const students = await User.find({ role: 'student', department }).select('_id name division semester rollNumber');
        const studentIds = students.map(s => s._id);

        // 2. Teaching staff in department
        const faculty = await User.find({
            role: 'faculty',
            department,
            facultyPosition: { $in: ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Lab Instructor', 'Teaching Assistant'] }
        }).select('_id name facultyPosition');

        // 3. Published timetables
        const timetables = await Timetable.find({ department, status: 'published' });

        // 4. Attendance aggregation per division/semester
        const allDivisions = [...new Set(students.map(s => s.division).filter(Boolean))];
        const allSemesters = [...new Set(students.map(s => s.semester).filter(Boolean))];

        const attendanceRecords = await Attendance.find({
            division: { $in: allDivisions },
            semester: { $in: allSemesters }
        });

        // Compute per-student attendance pct
        const studentAttMap = new Map(); // studentId -> { attended, total }
        for (const ar of attendanceRecords) {
            for (const rec of (ar.records || [])) {
                const sid = rec.student?.toString();
                if (!sid) continue;
                if (!studentAttMap.has(sid)) studentAttMap.set(sid, { attended: 0, total: 0 });
                const entry = studentAttMap.get(sid);
                entry.total++;
                if (rec.status === 'Present') entry.attended++;
            }
        }

        let totalAttPct = 0;
        let attCount = 0;
        let below75 = 0;
        for (const [, v] of studentAttMap) {
            const pct = v.total > 0 ? (v.attended / v.total) * 100 : 0;
            totalAttPct += pct;
            attCount++;
            if (pct < 75) below75++;
        }
        const avgAttendance = attCount > 0 ? (totalAttPct / attCount).toFixed(1) : 0;

        // 5. Assignment stats
        const facultyIds = faculty.map(f => f._id);
        const assignments = await Assignment.find({ faculty: { $in: facultyIds } });
        const assignmentIds = assignments.map(a => a._id);
        const submissions = await Submission.find({ assignment: { $in: assignmentIds } });

        const totalAssignments = assignments.length;
        const totalSubmissions = submissions.length;
        const submissionRate = totalAssignments > 0 && studentIds.length > 0
            ? ((totalSubmissions / (totalAssignments * studentIds.length)) * 100).toFixed(1)
            : 0;

        // 6. Workload summary per faculty from timetable
        const facultyWorkloadSummary = faculty.map(fac => {
            const facIdStr = fac._id.toString();
            let weeklyClasses = 0;
            const subjectsSet = new Set();
            const divisionsSet = new Set();
            for (const tt of timetables) {
                if (!tt.publishedSchedule) continue;
                for (const divSched of tt.publishedSchedule) {
                    for (const daySched of (divSched.schedule || [])) {
                        for (const slot of (daySched.slots || [])) {
                            if (!slot.isEmpty && slot.teachingStaff?.toString() === facIdStr) {
                                weeklyClasses++;
                                if (slot.subject && !slot.subject.endsWith('(cont.)')) subjectsSet.add(slot.subject);
                                divisionsSet.add(divSched.division);
                            }
                        }
                    }
                }
            }
            return {
                name: fac.name,
                position: fac.facultyPosition,
                weeklyClasses,
                subjects: Array.from(subjectsSet),
                divisions: Array.from(divisionsSet)
            };
        });

        // 7. Division-wise breakdown
        const divisionBreakdown = allDivisions.map(div => {
            const divStudents = students.filter(s => s.division === div);
            let attSum = 0; let attN = 0;
            for (const s of divStudents) {
                const v = studentAttMap.get(s._id.toString());
                if (v && v.total > 0) {
                    attSum += (v.attended / v.total) * 100;
                    attN++;
                }
            }
            return {
                division: div,
                studentCount: divStudents.length,
                avgAttendance: attN > 0 ? (attSum / attN).toFixed(1) : 0
            };
        }).sort((a, b) => a.division.localeCompare(b.division));

        res.json({
            summary: {
                totalStudents: students.length,
                totalFaculty: faculty.length,
                totalAssignments,
                totalSubmissions,
                submissionRate: parseFloat(submissionRate),
                avgAttendance: parseFloat(avgAttendance),
                studentsBelow75Pct: below75
            },
            divisionBreakdown,
            facultyWorkloadSummary
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    uploadNote,
    getNotes,
    updateNote,
    deleteNote,
    getAttendanceSession,
    getFacultyDailySlots,
    markAttendance,
    getMyAttendance,
    getStudentAttendance,
    getFacultyStudents,
    getFacultyStudentProgress,
    getFacultyList,
    getFacultyWorkload,
    getCourseAllocations,
    getCourseAllocationMeta,
    createCourseAllocation,
    updateCourseAllocation,
    deleteCourseAllocation,
    getAcademicReports
};
