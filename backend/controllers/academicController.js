const Note = require('../models/Note');
const Attendance = require('../models/Attendance');
const Timetable = require('../models/Timetable');
const User = require('../models/User');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const AcademicRecord = require('../models/AcademicRecord');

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
                date: record.date,
                subject: record.subject,
                slotNumber: record.slotNumber,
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
            tt.publishedSchedule.forEach(divSched => {
                divSched.schedule.forEach(day => {
                    day.slots.forEach(slot => {
                        if (
                            !slot.isEmpty &&
                            slot.subject &&
                            !slot.subject.endsWith('(cont.)') &&
                            slot.teachingStaff?.toString() === facultyId.toString()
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
        const studentQuery = {
            role: 'student',
            department,
            division: { $in: Array.from(divisionsSet) },
            semester: { $in: Array.from(semestersSet) }
        };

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

        // 1. Get faculty-assigned subject/division combos from published timetable
        const timetables = await Timetable.find({ department, status: 'published' });
        const assignmentsMap = new Map();

        timetables.forEach(tt => {
            if (!tt.publishedSchedule) return;
            tt.publishedSchedule.forEach(divSched => {
                (divSched.schedule || []).forEach(daySched => {
                    (daySched.slots || []).forEach(slot => {
                        if (
                            !slot.isEmpty &&
                            slot.subject &&
                            !slot.subject.endsWith('(cont.)') &&
                            slot.teachingStaff?.toString() === facultyId.toString()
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

// @desc    Get all faculty in HOD's department with workload
// @route   GET /api/academic/faculty/list
// @access  Private (HOD)
const getFacultyList = async (req, res) => {
    try {
        const hodId = req.user._id;
        const department = req.user.department;

        // 1. Fetch all teaching staff in this department EXCEPT the HOD
        const facultyMembers = await User.find({
            role: 'faculty',
            department: department,
            _id: { $ne: hodId },
            facultyPosition: { $in: ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Lab Instructor', 'Teaching Assistant'] }
        }).select('_id staffId name facultyPosition department specialization email phoneNumber joiningDate');

        // 2. Fetch all published timetables for this department
        const timetables = await Timetable.find({ department, status: 'published' });

        // 3. Compute workload for each faculty
        const facultyWorkloads = facultyMembers.map(faculty => {
            const facultyIdStr = faculty._id.toString();
            const subjectsSet = new Set();
            const divisionsSet = new Set();
            let totalWeeklyClasses = 0;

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
                    totalWeeklyClasses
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
    getFacultyWorkload
};
