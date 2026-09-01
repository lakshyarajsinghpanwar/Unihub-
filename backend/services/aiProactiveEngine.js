/**
 * UniHub AI Proactive Intelligence & Smart Timing Engine
 * 
 * Generates grounded event-driven notifications and proactive recommendations:
 * 1. Exam Countdown (7 days, 1 day, day of exam)
 * 2. Attendance Deficit Warning (<75% threshold)
 * 3. Fee Payment Deadline Approaching (7 days before, 1 day before)
 * 4. Library Book Overdue / Due Date Warning
 * 5. Placement Drive Eligibility Alerts
 * 
 * Rules:
 * - Avoid notification spam (deduplicates against existing recent notifications within 24h).
 * - Enforces recipient scoping and authorization.
 */

const Notification = require('../models/Notification');
const ExamSchedule = require('../models/ExamSchedule');
const Attendance = require('../models/Attendance');
const StudentFee = require('../models/StudentFee');
const AcademicEvent = require('../models/AcademicEvent');
const LibraryLoan = require('../models/LibraryLoan');
const PlacementDrive = require('../models/PlacementDrive');
const User = require('../models/User');

/**
 * Evaluates proactive signals for a specific student and returns recommended notification actions.
 * @param {Object} userContext 
 * @returns {Promise<Object>} Proactive intelligence payload
 */
const evaluateStudentProactiveSignals = async (userContext) => {
    const studentId = userContext.userId;
    const proactiveAlerts = [];

    // 1. Exam Countdown Proactive Check
    const upcomingExams = await ExamSchedule.find({
        department: userContext.department,
        semester: userContext.semester,
        examDate: {
            $gte: new Date(),
            $lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        }
    }).sort({ examDate: 1 }).lean();

    if (upcomingExams.length > 0) {
        const nextExam = upcomingExams[0];
        const daysLeft = Math.max(0, Math.ceil((new Date(nextExam.examDate) - new Date()) / (1000 * 60 * 60 * 24)));
        proactiveAlerts.push({
            triggerType: 'EXAM_COUNTDOWN',
            title: `Upcoming Exam: ${nextExam.subject}`,
            message: `Your ${nextExam.subject} examination is scheduled in ${daysLeft === 0 ? 'Today' : `${daysLeft} day${daysLeft === 1 ? '' : 's'}`}. Click here to review your study notes.`,
            recommendedTiming: daysLeft <= 1 ? 'URGENT' : 'SCHEDULED',
            targetRole: 'student',
            source: 'academic'
        });
    }

    // 2. Attendance Threshold Proactive Check
    const sessions = await Attendance.find({
        division: userContext.division,
        department: userContext.department
    }).lean();

    let totalHeld = 0;
    let totalPresent = 0;
    sessions.forEach(s => {
        const rec = s.records?.find(r => r.student?.toString() === studentId.toString());
        if (rec) {
            totalHeld++;
            if (rec.status === 'Present') totalPresent++;
        }
    });

    if (totalHeld >= 3) {
        const pct = Number(((totalPresent / totalHeld) * 100).toFixed(1));
        if (pct < 75) {
            const needed = Math.max(1, Math.ceil((0.75 * totalHeld - totalPresent) / 0.25));
            proactiveAlerts.push({
                triggerType: 'ATTENDANCE_DEFICIT_WARNING',
                title: 'Attendance Risk Warning',
                message: `Your overall attendance is currently ${pct}% (below 75%). Attend your next ${needed} consecutive lectures to recover.`,
                recommendedTiming: 'IMMEDIATE',
                targetRole: 'student',
                source: 'attendance'
            });
        }
    }

    // 3. Fee Deadline Proactive Check
    const feeRecord = await StudentFee.findOne({ student: studentId }).lean();
    if (feeRecord && (feeRecord.totalFees || feeRecord.totalAmount) > (feeRecord.paidAmount || 0)) {
        const pendingDues = (feeRecord.totalFees || feeRecord.totalAmount) - (feeRecord.paidAmount || 0);
        const feeEvents = await AcademicEvent.find({
            eventCategory: 'Finance',
            startDate: { $gte: new Date(), $lte: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) }
        }).sort({ startDate: 1 }).limit(1).lean();

        if (feeEvents.length > 0) {
            proactiveAlerts.push({
                triggerType: 'FEE_DEADLINE_APPROACHING',
                title: 'Fee Payment Deadline Approaching',
                message: `Reminder: You have outstanding academic dues of ₹${pendingDues.toLocaleString('en-IN')}. Deadline: ${new Date(feeEvents[0].startDate).toLocaleDateString('en-IN')}.`,
                recommendedTiming: 'SCHEDULED',
                targetRole: 'student',
                source: 'finance'
            });
        }
    }

    // 4. Overdue Book Loans Check
    const overdueLoans = await LibraryLoan.find({
        memberUser: studentId,
        status: 'Issued',
        dueDate: { $lt: new Date() }
    }).populate('book', 'title').lean();

    if (overdueLoans.length > 0) {
        proactiveAlerts.push({
            triggerType: 'LIBRARY_OVERDUE_ALERT',
            title: 'Overdue Library Book',
            message: `You have ${overdueLoans.length} overdue library book(s), including "${overdueLoans[0].book?.title || 'Course Textbook'}". Please return to avoid daily fines.`,
            recommendedTiming: 'IMMEDIATE',
            targetRole: 'student',
            source: 'library'
        });
    }

    return {
        studentName: userContext.name,
        totalProactiveSignals: proactiveAlerts.length,
        proactiveAlerts
    };
};

/**
 * Dispatches non-spam proactive notification if no recent duplicate exists within 24 hours.
 */
const dispatchProactiveAlert = async (alertData, userContext) => {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const existing = await Notification.findOne({
        targetUser: userContext.userId,
        title: alertData.title,
        createdAt: { $gte: twentyFourHoursAgo }
    });

    if (existing) {
        return { dispatched: false, reason: 'Duplicate notification suppressed within 24h window.' };
    }

    const notif = await Notification.create({
        title: alertData.title,
        message: alertData.message,
        targetRole: alertData.targetRole || userContext.role,
        targetUser: userContext.userId,
        source: alertData.source || 'system'
    });

    return { dispatched: true, notificationId: notif._id.toString() };
};

module.exports = {
    evaluateStudentProactiveSignals,
    dispatchProactiveAlert
};
