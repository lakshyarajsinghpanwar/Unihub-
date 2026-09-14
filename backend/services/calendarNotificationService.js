const Notification = require('../models/Notification');

/**
 * Sends calendar-related notifications via the scoped Notification model.
 * action: 'published' | 'approved' | 'rejected' | 'submitted' | 'changes_requested'
 *
 * Every emitted row uses the scoped targeting shape (targetUser / targetRole /
 * targetPosition / targetDepartment / targetDivision / hostelOnly) so that
 * recipients are derived from recipient identity, exactly like the rest of the
 * notification feed — no legacy per-user bulk rows.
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

        const eventSource = event.eventCategory ? event.eventCategory.toLowerCase() : 'calendar';
        const base = {
            title: msgData.title,
            message: msgData.message,
            type: msgData.type,
            source: eventSource,
            targetType: 'academic_calendar',
            targetId: event._id ? event._id.toString() : '',
            actionLabel: 'Open Calendar',
            createdBy: triggeredByUser?._id
        };

        let rows = [];

        if (action === 'published') {
            // Notify based on visibility scope — properly scoped
            if (event.eventCategory === 'Finance') {
                // Finance events are strictly for students and the Finance Officer
                rows.push({ ...base, targetRole: 'student', source: 'finance' });
                rows.push({ ...base, targetRole: 'staff', targetPosition: 'Finance Officer', source: 'finance' });
            } else if (event.visibilityScope === 'All') {
                rows.push({ ...base, targetRole: 'all', source: 'calendar' });
            } else if (event.visibilityScope === 'Department') {
                rows.push({ ...base, targetRole: 'student', targetDepartment: event.department });
                rows.push({ ...base, targetRole: 'faculty', targetDepartment: event.department });
            } else if (event.visibilityScope === 'Division') {
                rows.push({ ...base, targetRole: 'student', targetDepartment: event.department, targetDivision: event.division });
            } else if (event.visibilityScope === 'Hostel') {
                rows.push({ ...base, targetRole: 'student', hostelOnly: true });
            } else {
                // Transport, Placement-Eligible, Subject scope → students
                rows.push({ ...base, targetRole: 'student' });
            }
        } else if (action === 'approved' || action === 'rejected' || action === 'changes_requested') {
            rows.push({ ...base, targetUser: event.creatorId });
        } else if (action === 'submitted') {
            rows.push({ ...base, targetRole: 'faculty', targetPosition: 'Dean' });
        }

        if (!rows.length) return;
        await Notification.insertMany(rows, { ordered: false });
    } catch (err) {
        console.error('[CalendarNotificationService]', err.message);
    }
};

module.exports = { sendCalendarNotification };