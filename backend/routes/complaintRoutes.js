const express = require('express');
const router = express.Router();
const {
    createComplaint,
    getComplaints,
    getMyComplaints,
    updateComplaintStatus
} = require('../controllers/complaintController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);

router.route('/')
    .post(authorize('student'), createComplaint)
    .get(authorize('admin', 'staff', 'faculty'), getComplaints);

router.get('/my', authorize('student'), getMyComplaints);

router.put('/:id', authorize('admin', 'staff'), updateComplaintStatus);

module.exports = router;
