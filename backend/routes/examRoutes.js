const express = require('express');
const router = express.Router();
const {
    createExam, getExams, getExamById, updateExam, deleteExam,
    sendForApproval, sendToRegistrar, sendToDean,
    approveExam, rejectExam, publishExam, archiveExam, cancelExam, duplicateExam,
    getRegistrarStats, getDeanStats, getHODStats, getOfficerStats,
    getFacultyExams, getStudentExams, getStudentDashboardStats,
    getDepartments, getDivisions, getSubjectDetails, getSubjects, getAcademicYears,
} = require('../controllers/examController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');

router.use(protect);

// ── Dropdown data routes ──────────────────────────────────────────────────
router.get('/dropdowns/academic-years', getAcademicYears);
router.get('/dropdowns/departments', getDepartments);
router.get('/dropdowns/divisions', getDivisions);
router.get('/dropdowns/subjects', getSubjects);
router.get('/dropdowns/subject-details', getSubjectDetails);

// ── Faculty routes ─────────────────────────────────────────────────────────
router.get('/faculty', authorize('faculty'), authorizePosition('Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor', 'HOD', 'Dean'), getFacultyExams);

// ── Student routes ─────────────────────────────────────────────────────────
router.get('/student', authorize('student'), getStudentExams);
router.get('/student/stats', authorize('student'), getStudentDashboardStats);

// ── Stats routes ───────────────────────────────────────────────────────────
router.get('/stats/registrar', authorize('staff', 'admin'), getRegistrarStats);
router.get('/stats/officer', authorize('staff', 'admin'), authorizePosition('Examination Officer'), getOfficerStats);
router.get('/stats/dean', authorize('faculty'), authorizePosition('Dean'), getDeanStats);
router.get('/stats/hod', authorize('faculty'), authorizePosition('HOD'), getHODStats);

// ── Registrar / Staff / Faculty collection routes ──────────────────────────
router.route('/')
    .post(authorize('staff', 'admin', 'faculty'), createExam)
    .get(authorize('staff', 'admin', 'faculty'), getExams);

// ── Workflow Action routes ────────────────────────────────────────────────
router.put('/:id/send-to-registrar', authorize('staff', 'admin'), authorizePosition('Examination Officer'), sendToRegistrar);
router.put('/:id/send-to-dean', authorize('staff', 'admin'), sendToDean);
router.put('/:id/send-for-approval', authorize('staff', 'admin', 'faculty'), sendForApproval);
router.put('/:id/publish', authorize('staff', 'admin'), publishExam);
router.post('/:id/cancel', authorize('staff', 'admin'), authorizePosition('Examination Officer', 'Registrar'), cancelExam);
router.put('/:id/archive', authorize('staff', 'admin', 'faculty'), archiveExam);
router.post('/:id/duplicate', authorize('staff', 'admin'), duplicateExam);
router.put('/:id/approve', authorize('faculty'), authorizePosition('Dean'), approveExam);
router.put('/:id/reject', authorize('faculty'), authorizePosition('Dean'), rejectExam);

// ── Parameterized item routes ─────────────────────────────────────────────
router.route('/:id')
    .get(getExamById)
    .put(authorize('staff', 'admin', 'faculty'), updateExam)
    .delete(authorize('staff', 'admin', 'faculty'), deleteExam);

module.exports = router;
