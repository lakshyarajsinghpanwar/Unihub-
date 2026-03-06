const express = require('express');
const router = express.Router();
const {
    uploadNote,
    getNotes,
    updateNote,
    deleteNote,
    markAttendance,
    getAttendanceSession,
    getMyAttendance,
    getStudentAttendance
} = require('../controllers/academicController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.use(protect);

router.route('/notes')
    .post(authorize('faculty', 'admin'), authorizePosition('Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Lab Instructor', 'HOD', 'Dean'), upload.single('file'), uploadNote)
    .get(getNotes);

router.route('/notes/:id')
    .put(authorize('faculty', 'admin'), updateNote)
    .delete(authorize('faculty', 'admin'), deleteNote);

router.get('/attendance/session', authorize('faculty'), getAttendanceSession);

router.route('/attendance')
    .post(authorize('faculty'), markAttendance);

router.get('/attendance/my', authorize('student'), getMyAttendance);
router.get('/student/attendance', authorize('student'), getStudentAttendance);

module.exports = router;
