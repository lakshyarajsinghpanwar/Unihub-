const express = require('express');
const router = express.Router();
const {
    createNotification,
    getNotificationsByRole,
    getUnreadCount,
    markAsRead,
    markAsUnread,
    markAllAsRead,
    dismissNotification,
    dismissAllNotifications,
    getSentNotifications,
    getAllNotifications,
    deleteNotification,
    deleteAllNotifications
} = require('../controllers/notificationController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');

// --- Creation (admin / authorized faculty) ---
router.post(
    '/',
    protect,
    authorize('admin', 'faculty'),
    authorizePosition('Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor', 'HOD', 'Dean'),
    createNotification
);

// --- Admin-only reads ---
router.get('/', protect, authorize('admin'), getAllNotifications);

// --- User reads (must come before /:role to avoid route conflicts) ---
router.get('/sent', protect, getSentNotifications);
router.get('/unread-count', protect, getUnreadCount);

// --- Bulk user actions (mark-all before /:id routes) ---
router.put('/mark-all-read', protect, markAllAsRead);
router.put('/dismiss-all', protect, dismissAllNotifications);

// --- Per-notification user actions ---
router.put('/:id/read', protect, markAsRead);
router.put('/:id/unread', protect, markAsUnread);
router.put('/:id/dismiss', protect, dismissNotification);

// --- Role-scoped feed (must come after specific named routes) ---
router.get('/:role', protect, getNotificationsByRole);

// --- Admin-only deletes ---
router.delete('/', protect, authorize('admin'), deleteAllNotifications);
router.delete('/:id', protect, authorize('admin'), deleteNotification);

module.exports = router;
