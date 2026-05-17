const express = require('express');
const router = express.Router();
const {
    getEligibleSubjects,
    submitFeedback,
    getFacultyFeedback,
    getFeedbackAnalytics
} = require('../controllers/feedbackController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);

// Student routes
router.get('/eligible', authorize('student'), getEligibleSubjects);
router.post('/submit', authorize('student'), submitFeedback);

// Faculty routes
router.get('/faculty', authorize('faculty'), getFacultyFeedback);

// Admin/HOD routes
router.get('/analytics', authorize('admin', 'faculty'), getFeedbackAnalytics);

module.exports = router;
