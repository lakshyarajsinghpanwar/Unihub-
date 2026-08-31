const express = require('express');
const router = express.Router();
const {
    getEligibleSubjects,
    submitFeedback,
    getFacultyFeedback,
    getFeedbackAnalytics,
    getFacultyFeedbackDetail
} = require('../controllers/feedbackController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');

router.use(protect);

// Student routes
router.get('/eligible', authorize('student'), getEligibleSubjects);
router.post('/submit', authorize('student'), submitFeedback);

// Faculty routes
router.get('/faculty', authorize('faculty'), authorizePosition('Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'HOD', 'Dean'), getFacultyFeedback);

// Admin/HOD/Dean analytics routes — static path BEFORE parameterized :facultyId
router.get('/analytics', authorize('admin', 'faculty'), authorizePosition('HOD', 'Dean'), getFeedbackAnalytics);
router.get('/analytics/:facultyId', authorize('admin', 'faculty'), authorizePosition('HOD', 'Dean'), getFacultyFeedbackDetail);

module.exports = router;
