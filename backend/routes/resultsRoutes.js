const express = require('express');
const router = express.Router();
const {
    getInternalMarks,
    requestCorrection,
    verifyCorrection,
    upsertExamMarks,
    prepareResult,
    getResultSummary,
    getResultDetail,
    finalizeResult,
    confirmFinalize,
    unfinalizeResult,
    publishResult,
    archiveResult,
    getMyPublishedResults,
    getResultCandidates,
    getExamReports,
    getExamPerformance,
} = require('../controllers/resultsController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');

const officer = authorizePosition('Examination Officer');

router.use(protect);

// ── Static / scoped routes (must precede :id) ─────────────────────────────
router.get('/internal-marks', authorize('staff', 'admin'), officer, getInternalMarks);
router.post('/internal-marks/:id/correction-request', authorize('staff', 'admin'), officer, requestCorrection);
router.post('/internal-marks/:id/correction-verify', authorize('staff', 'admin'), officer, verifyCorrection);

router.get('/candidates', authorize('staff', 'admin'), officer, getResultCandidates);

router.get('/reports/overview', authorize('staff', 'admin', 'faculty'), getExamReports);
router.get('/reports/performance', authorize('staff', 'admin', 'faculty'), getExamPerformance);

router.get('/student/mine', authorize('student'), getMyPublishedResults);

// Exam marks entry: Faculty, HOD, Dean or Examination Officer
router.post('/exam-marks', authorize('faculty', 'staff', 'admin'),
    authorizePosition('Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor', 'HOD', 'Dean', 'Examination Officer'),
    upsertExamMarks);

// ── Result collection ─────────────────────────────────────────────────────
router.route('/')
    .get(authorize('staff', 'admin', 'faculty'), getResultSummary)
    .post(authorize('staff', 'admin'), officer, prepareResult);

// ── Result lifecycle ──────────────────────────────────────────────────────
router.post('/:id/review', authorize('staff', 'admin'), officer, finalizeResult);
router.post('/:id/finalize', authorize('staff', 'admin'), officer, confirmFinalize);
router.post('/:id/unfinalize', authorize('staff', 'admin'), officer, unfinalizeResult);
router.post('/:id/publish', authorize('staff', 'admin'), officer, publishResult);
router.post('/:id/archive', authorize('staff', 'admin'), officer, archiveResult);
router.get('/:id', authorize('staff', 'admin', 'faculty'), getResultDetail);

module.exports = router;