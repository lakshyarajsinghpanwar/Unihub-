const express = require('express');
const router = express.Router();
const {
    listHallExams,
    getAvailableHalls,
    getSeatingPlan,
    getAllocateCandidates,
    allocateStudents,
    removeAllocation,
    clearSeating,
    publishSeating,
    reopenSeating,
    aiProposeSeating,
} = require('../controllers/examHallsController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');

const officer = authorizePosition('Examination Officer');

router.use(protect);

// Static routes must precede :examId
router.get('/exams', authorize('staff', 'admin'), officer, listHallExams);
router.get('/exams/:examId/halls', authorize('staff', 'admin'), officer, getAvailableHalls);

router.get('/:examId', authorize('staff', 'admin'), officer, getSeatingPlan);
router.get('/:examId/candidates', authorize('staff', 'admin'), officer, getAllocateCandidates);
router.post('/:examId/allocate', authorize('staff', 'admin'), officer, allocateStudents);
router.post('/:examId/ai-propose', authorize('staff', 'admin'), officer, aiProposeSeating);
router.delete('/:examId/allocations/:allocationId', authorize('staff', 'admin'), officer, removeAllocation);
router.delete('/:examId', authorize('staff', 'admin'), officer, clearSeating);
router.post('/:examId/publish', authorize('staff', 'admin'), officer, publishSeating);
router.post('/:examId/reopen', authorize('staff', 'admin'), officer, reopenSeating);

module.exports = router;