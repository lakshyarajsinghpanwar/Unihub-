const AcademicEvent = require('../models/AcademicEvent');

/**
 * Called when a new Assignment is created.
 * Creates or updates a corresponding AcademicEvent with autoPublish=true.
 * This is non-blocking — errors are silently logged.
 */
const syncAssignmentToCalendar = async (assignment, creator) => {
    try {
        // Check if a calendar event already exists for this assignment
        const existing = await AcademicEvent.findOne({
            sourceModule: 'Assignment',
            sourceId: assignment._id
        });

        if (existing) {
            // Update existing event's deadline
            existing.startDate = assignment.deadline;
            existing.endDate = assignment.deadline;
            existing.title = `Assignment Due: ${assignment.title}`;
            existing.description = assignment.description || `Assignment for ${assignment.subject}`;
            await existing.save();
            return;
        }

        // Create new calendar event
        const event = new AcademicEvent({
            title: `Assignment Due: ${assignment.title}`,
            description: assignment.description || `Assignment for ${assignment.subject}`,
            eventCategory: 'Faculty',
            eventType: 'Assignment Deadline',
            startDate: assignment.deadline,
            endDate: assignment.deadline,
            isAllDay: false,
            department: assignment.department,
            targetSemester: assignment.semester,
            division: assignment.division,
            subjectName: assignment.subject,
            visibilityScope: 'Division',
            priority: 'High',
            colorCode: '#10b981', // green
            approvalStatus: 'Approved',
            isPublished: true,
            autoPublish: true,
            sourceModule: 'Assignment',
            sourceId: assignment._id,
            creatorId: creator._id,
            creatorName: creator.name,
            creatorPosition: creator.facultyPosition || creator.staffPosition || creator.role,
            creatorRole: creator.role,
            publishedAt: new Date(),
            publishedBy: creator._id,
            publishedByName: creator.name,
            versionNumber: 1,
            auditLog: [{
                action: 'Synced',
                performedBy: creator._id,
                performedByName: creator.name,
                performedAt: new Date(),
                details: `Auto-synced from Assignment module: ${assignment.title}`
            }]
        });

        await event.save();
    } catch (err) {
        console.error('[AssignmentCalendarHook] Error syncing:', err.message);
    }
};

module.exports = { syncAssignmentToCalendar };
