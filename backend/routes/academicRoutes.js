const express = require('express');
const router = express.Router();
const {
    uploadNote,
    getNotes,
    updateNote,
    deleteNote,
    markAttendance,
    getAttendanceSession,
    getFacultyDailySlots,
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
} = require('../controllers/academicController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.use(protect);

router.route('/notes')
    .post(authorize('faculty', 'admin'), authorizePosition('Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor', 'HOD', 'Dean'), upload.single('file'), uploadNote)
    .get(getNotes);

router.route('/notes/:id')
    .put(authorize('faculty', 'admin'), updateNote)
    .delete(authorize('faculty', 'admin'), deleteNote);

router.get('/attendance/session', authorize('faculty'), authorizePosition('Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Lab Instructor', 'Teaching Assistant'), getAttendanceSession);
router.get('/attendance/daily-slots', authorize('faculty'), authorizePosition('Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Lab Instructor', 'Teaching Assistant'), getFacultyDailySlots);

router.route('/attendance')
    .post(authorize('faculty'), authorizePosition('Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Lab Instructor', 'Teaching Assistant'), markAttendance);

router.get('/attendance/my', authorize('student'), getMyAttendance);
router.get('/student/attendance', authorize('student'), getStudentAttendance);
router.get('/faculty/students', authorize('faculty'), authorizePosition('Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor', 'HOD', 'Dean'), getFacultyStudents);
router.get('/faculty/student-progress', authorize('faculty'), authorizePosition('Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor', 'HOD', 'Dean'), getFacultyStudentProgress);

// HOD & Dean routes
router.get('/faculty/list', authorize('faculty', 'admin'), authorizePosition('HOD', 'Dean'), getFacultyList);
router.get('/faculty/workload', authorize('faculty', 'admin'), authorizePosition('HOD', 'Dean'), getFacultyWorkload);

// Course Allocation management routes
router.get('/faculty/course-allocation/meta', authorize('faculty', 'admin'), authorizePosition('HOD', 'Dean'), getCourseAllocationMeta);
router.route('/faculty/course-allocation')
    .get(authorize('faculty', 'admin'), authorizePosition('HOD', 'Dean'), getCourseAllocations)
    .post(authorize('faculty', 'admin'), authorizePosition('HOD', 'Dean'), createCourseAllocation);

router.route('/faculty/course-allocation/:id')
    .put(authorize('faculty', 'admin'), authorizePosition('HOD', 'Dean'), updateCourseAllocation)
    .delete(authorize('faculty', 'admin'), authorizePosition('HOD', 'Dean'), deleteCourseAllocation);

router.get('/faculty/reports', authorize('faculty', 'admin'), authorizePosition('HOD', 'Dean'), getAcademicReports);

module.exports = router;
