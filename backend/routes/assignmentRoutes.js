const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/assignmentController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');
const upload = require('../middleware/uploadMiddleware');

const facultyPositions = [
    'Professor',
    'Associate Professor',
    'Assistant Professor',
    'Lecturer',
    'Lab Instructor',
    'Teaching Assistant'
];

router.use(protect);

// ── Faculty-only routes ──────────────────────────────
router.get('/my-subjects', authorize('faculty'), authorizePosition(...facultyPositions), getFacultySubjects);
router.post('/', authorize('faculty'), authorizePosition(...facultyPositions), upload.single('file'), createAssignment);
router.get('/faculty', authorize('faculty'), authorizePosition(...facultyPositions), getFacultyAssignments);
router.get('/mid-sem-roster', authorize('faculty'), authorizePosition(...facultyPositions), getMidSemRoster);
router.post('/mid-sem', authorize('faculty'), authorizePosition(...facultyPositions), upsertMidSemMarks);
router.get('/lab-manual-roster', authorize('faculty'), authorizePosition(...facultyPositions), getLabManualRoster);
router.put('/lab-manual', authorize('faculty'), authorizePosition(...facultyPositions), updateLabManualStatus);
router.get('/:id/submission-roster', authorize('faculty'), authorizePosition(...facultyPositions), getSubmissionRoster);
router.post('/:id/evaluate', authorize('faculty'), authorizePosition(...facultyPositions), saveEvaluation);
router.delete('/:id', authorize('faculty'), authorizePosition(...facultyPositions), deleteAssignment);

// ── Student routes ───────────────────────────────────
router.get('/student', authorize('student'), getStudentAssignments);
router.get('/student/coursework', authorize('student'), getStudentCoursework);
router.post('/:id/submit', authorize('student'), upload.single('file'), submitAssignment);

module.exports = router;
