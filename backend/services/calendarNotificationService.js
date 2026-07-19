const Notification = require('../models/Notification');
const User = require('../models/User');

/**
 * Sends calendar-related notifications via the existing Notification model.
 * action: 'published' | 'approved' | 'rejected' | 'submitted' | 'changes_requested'
 */
const sendCalendarNotification = async (action, event, triggeredByUser) => {
    try {
        const messages = {
            published: {
                title: `📅 New Event Published: ${event.title}`,
                message: `A new ${event.eventCategory} event "${event.title}" has been published for ${event.startDate ? new Date(event.startDate).toLocaleDateString('en-IN') : 'upcoming date'}.`,
                type: 'info'
            },
            approved: {
                title: `✅ Event Approved: ${event.title}`,
                message: `Your event "${event.title}" has been approved and is ready to be published.`,
                type: 'success'
            },
            rejected: {
                title: `❌ Event Rejected: ${event.title}`,
                message: `Your event "${event.title}" was rejected. Reason: ${event.rejectionReason || 'See admin comments.'}`,
                type: 'error'
            },
            submitted: {
                title: `📋 New Event Pending Approval: ${event.title}`,
                message: `A new ${event.eventCategory} event "${event.title}" has been submitted for your approval by ${triggeredByUser?.name || 'a user'}.`,
                type: 'info'
            },
            changes_requested: {
                title: `🔄 Changes Requested: ${event.title}`,
                message: `Changes have been requested for your event "${event.title}". Comment: ${event.adminComment || 'See event details.'}`,
                type: 'warning'
            }
        };

        const msgData = messages[action];
        if (!msgData) return;

        // Determine target recipients
        let targetFilter = {};

        if (action === 'published') {
            // Notify based on visibility scope
            if (event.visibilityScope === 'All') {
                targetFilter = {}; // all users
            } else if (event.visibilityScope === 'Department') {
                targetFilter = { department: event.department };
            } else if (event.visibilityScope === 'Division') {
                targetFilter = { department: event.department, semester: event.targetSemester, division: event.division };
            } else if (event.visibilityScope === 'Hostel') {
                targetFilter = { isHostelite: true };
            }
        } else if (action === 'approved' || action === 'rejected' || action === 'changes_requested') {
            // Notify the creator only
            targetFilter = { _id: event.creatorId };
        } else if (action === 'submitted') {
            // Notify all Deans
            targetFilter = { facultyPosition: 'Dean' };
        }

        const targets = await User.find(targetFilter).select('_id').lean();

        if (!targets.length) return;

        const notifications = targets.map(u => ({
            userId: u._id,
            title: msgData.title,
            message: msgData.message,
            type: msgData.type,
            relatedId: event._id,
            relatedModel: 'AcademicEvent'
        }));

        await Notification.insertMany(notifications, { ordered: false });
    } catch (err) {
        console.error('[CalendarNotificationService]', err.message);
    }
};

module.exports = { sendCalendarNotification };
