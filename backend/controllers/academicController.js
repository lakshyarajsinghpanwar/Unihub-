const Note = require('../models/Note');
const Attendance = require('../models/Attendance');
const Timetable = require('../models/Timetable');
const User = require('../models/User');

// --- HELPER ---
const getDayName = (date) => {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[new Date(date).getUTCDay()];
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
    const { date, division, subject, slotNumber, records, semester } = req.body;
    const facultyId = req.user._id;

    if (!date || !division || !subject || !slotNumber || !records || !semester) {
        return res.status(400).json({ message: 'Missing required fields' });
    }

    // Faculty Assignment Check
    if (!req.user.divisions.includes(division)) {
        return res.status(403).json({ message: `Access denied. You are not assigned to division ${division}.` });
    }
    if (!req.user.subjects.includes(subject)) {
        return res.status(403).json({ message: `Access denied. You are not assigned to subject ${subject}.` });
    }

    // Timetable Verification
    const dayOfWeek = getDayName(date);
    const timetableEntry = await Timetable.findOne({
        division,
        dayOfWeek,
        slotNumber: parseInt(slotNumber),
        subject,
        faculty: facultyId
    });

    const timetableExists = await Timetable.countDocuments({ division, dayOfWeek, slotNumber: parseInt(slotNumber) });
    if (timetableExists > 0 && !timetableEntry) {
        return res.status(403).json({ message: 'Timetable verification failed. You are not scheduled for this slot.' });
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
            attendance = await Attendance.create({
                faculty: facultyId,
                date: new Date(date),
                division,
                subject,
                slotNumber: parseInt(slotNumber),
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

        const attendanceRecords = await Attendance.find(query).sort({ date: -1, slotNumber: 1 });

        const formattedRecords = attendanceRecords.map(record => {
            const myRecord = record.records.find(r => r.student.toString() === studentId.toString());
            return {
                date: record.date,
                subject: record.subject,
                slotNumber: record.slotNumber,
                status: myRecord ? myRecord.status : 'N/A',
                semester: record.semester
            };
        });

        res.json(formattedRecords);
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
    markAttendance,
    getMyAttendance,
    getStudentAttendance
};
