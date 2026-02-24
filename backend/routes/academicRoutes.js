const express = require('express');
const router = express.Router();
const {
    uploadNote,
    getNotes,
    updateNote,
    deleteNote,
    markAttendance,
    getMyAttendance
} = require('../controllers/academicController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.use(protect);

router.route('/notes')
    .post(authorize('faculty', 'admin'), upload.single('file'), uploadNote)
    .get(getNotes);

router.route('/notes/:id')
    .put(authorize('faculty', 'admin'), updateNote)
    .delete(authorize('faculty', 'admin'), deleteNote);

router.route('/attendance')
    .post(authorize('faculty'), markAttendance);

router.get('/attendance/my', authorize('student'), getMyAttendance);

module.exports = router;
