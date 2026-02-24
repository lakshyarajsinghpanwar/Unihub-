const express = require('express');
const router = express.Router();
const {
    createNotification,
    getNotificationsByRole,
    getSentNotifications,
    getAllNotifications,
    deleteNotification
} = require('../controllers/notificationController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.post('/', protect, authorize('admin', 'faculty'), createNotification);
router.get('/', protect, authorize('admin'), getAllNotifications);
router.get('/sent', protect, getSentNotifications);
router.get('/:role', protect, getNotificationsByRole);
router.delete('/:id', protect, authorize('admin'), deleteNotification);

module.exports = router;
