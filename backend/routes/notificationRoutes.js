const express = require('express');
const router = express.Router();
const {
    createNotification,
    getNotificationsByRole,
    getSentNotifications,
    getAllNotifications,
    deleteNotification,
    dismissNotification,
    deleteAllNotifications
} = require('../controllers/notificationController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');

router.post('/', protect, authorize('admin', 'faculty'), authorizePosition('Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor', 'HOD', 'Dean'), createNotification);
router.get('/', protect, authorize('admin'), getAllNotifications);
router.get('/sent', protect, getSentNotifications);
router.get('/:role', protect, getNotificationsByRole);
router.put('/:id/dismiss', protect, dismissNotification);
router.delete('/', protect, authorize('admin'), deleteAllNotifications);
router.delete('/:id', protect, authorize('admin'), deleteNotification);

module.exports = router;
