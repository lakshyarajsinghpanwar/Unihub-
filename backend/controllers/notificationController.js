const Notification = require('../models/Notification');

// @desc    Create a new notification
// @route   POST /api/notifications
// @access  Private/Admin
const createNotification = async (req, res) => {
    const { title, message, targetRole, targetDivision } = req.body;

    if (!title || !message || !targetRole) {
        res.status(400);
        throw new Error('Please provide title, message, and target role');
    }

    const notification = await Notification.create({
        title,
        message,
        targetRole,
        targetDivision,
        createdBy: req.user._id
    });

    res.status(201).json(notification);
};

// @desc    Get notifications for a specific role
// @route   GET /api/notifications/:role
// @access  Private
const getNotificationsByRole = async (req, res) => {
    const { role } = req.params;

    let query = {
        $or: [
            { targetRole: role, targetUser: { $exists: false }, targetDivision: { $exists: false } }, // General role
            { targetRole: role, targetUser: req.user._id }, // User-specific
            { targetRole: 'all', targetUser: { $exists: false } } // General all
        ]
    };

    // If student, also include division-specific notifications
    if (req.user.role === 'student' && req.user.division) {
        query.$or.push({ targetRole: 'student', targetDivision: req.user.division });
    }

    // Exclude notifications dismissed by the current user
    query.dismissedBy = { $ne: req.user._id };

    const notifications = await Notification.find(query).sort({ createdAt: -1 }).populate('createdBy', 'name email');

    res.json(notifications);
};

// @desc    Get all notifications (admin only)
// @route   GET /api/notifications
// @access  Private/Admin
const getAllNotifications = async (req, res) => {
    const notifications = await Notification.find()
        .sort({ createdAt: -1 })
        .populate('createdBy', 'name email');

    res.json(notifications);
};

// @desc    Delete a notification
// @route   DELETE /api/notifications/:id
// @access  Private/Admin
const deleteNotification = async (req, res) => {
    const notification = await Notification.findById(req.params.id);

    if (!notification) {
        res.status(404);
        throw new Error('Notification not found');
    }

    await notification.deleteOne();
    res.json({ message: 'Notification removed' });
};

// @desc    Get notifications sent by the current user
// @route   GET /api/notifications/sent
// @access  Private
const getSentNotifications = async (req, res) => {
    try {
        const notifications = await Notification.find({ createdBy: req.user._id })
            .sort({ createdAt: -1 })
            .populate('createdBy', 'name email');
        res.json(notifications);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching sent notifications' });
    }
};

// @desc    Dismiss a notification (hide for current user)
// @route   PUT /api/notifications/:id/dismiss
// @access  Private
const dismissNotification = async (req, res) => {
    try {
        const notification = await Notification.findById(req.params.id);

        if (!notification) {
            return res.status(404).json({ message: 'Notification not found' });
        }

        // Add user to dismissedBy array if not already there
        if (!notification.dismissedBy.includes(req.user._id)) {
            notification.dismissedBy.push(req.user._id);
            await notification.save();
        }

        res.json({ message: 'Notification dismissed' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Delete all global notifications/announcements (admin only)
// @route   DELETE /api/notifications
// @access  Private/Admin
const deleteAllNotifications = async (req, res) => {
    try {
        const result = await Notification.deleteMany({ targetUser: { $exists: false } });
        res.json({ message: `Successfully deleted all ${result.deletedCount} global announcements` });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    createNotification,
    getNotificationsByRole,
    getSentNotifications,
    getAllNotifications,
    deleteNotification,
    dismissNotification,
    deleteAllNotifications
};
