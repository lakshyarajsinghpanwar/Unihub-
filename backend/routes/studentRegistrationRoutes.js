const express = require('express');
const router = express.Router();
const {
    getMyRegistrations,
    submitRegistration,
} = require('../controllers/studentRegistrationController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect, authorize('student'));

router.route('/my')
    .get(getMyRegistrations)
    .post(submitRegistration);

module.exports = router;
