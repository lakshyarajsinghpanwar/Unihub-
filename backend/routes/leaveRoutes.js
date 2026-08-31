const express = require('express');
const router = express.Router();
const {
    createLeave,
    getMyLeaves,
    cancelLeave
} = require('../controllers/leaveController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Staff self-service leave workflows
router.use(protect);

router.route('/')
    .post(authorize('staff', 'faculty'), upload.single('document'), createLeave);

router.get('/mine', authorize('staff', 'faculty'), getMyLeaves);

router.patch('/:id/cancel', authorize('staff', 'faculty'), cancelLeave);

module.exports = router;