const Note = require('../models/Note');
const Attendance = require('../models/Attendance');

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

// @desc    Mark attendance
// @route   POST /api/academic/attendance
// @access  Private (Faculty)
const markAttendance = async (req, res) => {
    const { studentId, subject, status, date } = req.body;

    const attendance = await Attendance.create({
        student: studentId,
        faculty: req.user._id,
        subject,
        status,
        date: date || Date.now()
    });

    res.status(201).json(attendance);
}

// @desc    Get student attendance
// @route   GET /api/academic/attendance/my
// @access  Private (Student)
const getMyAttendance = async (req, res) => {
    const attendance = await Attendance.find({ student: req.user._id });
    res.json(attendance);
}

module.exports = {
    uploadNote,
    getNotes,
    updateNote,
    deleteNote,
    markAttendance,
    getMyAttendance
};
