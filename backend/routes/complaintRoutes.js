const express = require('express');
const router = express.Router();
const {
    createComplaint,
    getComplaints,
    getMyComplaints,
    updateComplaintStatus,
    deleteComplaint
} = require('../controllers/complaintController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);

router.route('/')
    .post(authorize('student'), createComplaint)
    .get(authorize('admin', 'staff', 'faculty'), getComplaints);

router.get('/my', authorize('student'), getMyComplaints);

router.route('/:id')
    .put(authorize('admin', 'staff'), updateComplaintStatus)
    .delete(authorize('admin'), deleteComplaint);

module.exports = router;
