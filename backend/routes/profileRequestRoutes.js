const express = require('express');
const router = express.Router();
const {
    createProfileRequest,
    getMyProfileRequests,
    getAllProfileRequests,
    updateProfileRequestStatus
} = require('../controllers/profileRequestController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

// All routes require authentication
router.use(protect);

router.route('/')
    .post(createProfileRequest)
    .get(authorize('admin'), getAllProfileRequests);

router.get('/my', getMyProfileRequests);

router.route('/:id')
    .put(authorize('admin'), updateProfileRequestStatus);

module.exports = router;
