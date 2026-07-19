const express = require('express');
const router = express.Router();
const {
    createComplaint,
    getComplaints,
    getMyComplaints,
    updateComplaint,
    updateComplaintStatus,
    deleteComplaint
} = require('../controllers/complaintController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.use(protect);

router.route('/')
    .post(authorize('student'), upload.single('file'), createComplaint)
    .get(authorize('admin', 'staff', 'faculty'), getComplaints);

router.get('/my', authorize('student'), getMyComplaints);

router.route('/:id')
    .put(authorize('admin', 'staff', 'faculty'), updateComplaintStatus)
    .delete(authorize('admin', 'faculty'), deleteComplaint);

router.put('/:id/student', authorize('student'), upload.single('file'), updateComplaint);

module.exports = router;
