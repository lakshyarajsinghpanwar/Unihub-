const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { processAiMessage } = require('../services/aiGatewayService');
const User = require('../models/User');
const HostelLeave = require('../models/HostelLeave');
const Notification = require('../models/Notification');
const AiAuditLog = require('../models/AiAuditLog');

async function runComprehensiveTests() {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unihub');
    console.log('✅ Connected to UniHub MongoDB');

    const student = await User.findOne({ email: '20261050003@university.edu' }).lean();
    if (!student) {
        throw new Error('Hostelite student Janvi Gupta not found in database');
    }
    console.log(`\n📋 Testing with Authenticated Student: ${student.name} (${student.enrollmentNo}) | Role: ${student.role} | Hostel: ${student.hostelName}`);

    let passed = 0;
    let failed = 0;

    const assert = (condition, desc) => {
        if (condition) {
            console.log(`  ✅ PASS: ${desc}`);
            passed++;
        } else {
            console.error(`  ❌ FAIL: ${desc}`);
            failed++;
        }
    };

    // ─────────────────────────────────────────────────────────────
    // 1. Read Operations Across Student Modules
    // ─────────────────────────────────────────────────────────────
    console.log('\n--- Test 1: Attendance Intent & Data Retrieval ---');
    const resAtt = await processAiMessage({ user: student, body: { message: "What's my attendance?" } });
    assert(resAtt.intent === 'personal_data', 'Intent is personal_data');
    assert(resAtt.message.includes('Attendance') || resAtt.message.includes('attendance'), 'Contains attendance details');

    console.log('\n--- Test 2: Timetable Intent & Classes Today ---');
    const resTt = await processAiMessage({ user: student, body: { message: "What classes do I have today?" } });
    assert(resTt.intent === 'personal_data', 'Intent is personal_data');
    assert(resTt.message.toLowerCase().includes('timetable') || resTt.message.toLowerCase().includes('class'), 'Contains timetable information');

    console.log('\n--- Test 3: Exams Intent & Schedule ---');
    const resExam = await processAiMessage({ user: student, body: { message: "When is my next exam?" } });
    assert(resExam.intent === 'personal_data', 'Intent is personal_data');
    assert(resExam.message.includes('Exam') || resExam.message.includes('countdown') || resExam.message.includes('Scheduled'), 'Contains exam information');

    console.log('\n--- Test 4: Fees Intent & Pending Dues ---');
    const resFees = await processAiMessage({ user: student, body: { message: "Show my pending fees." } });
    assert(resFees.intent === 'personal_data', 'Intent is personal_data');
    assert(resFees.message.includes('Fee') || resFees.message.includes('Balance') || resFees.message.includes('Tuition'), 'Contains fee records');

    console.log('\n--- Test 5: Document Verification Status ---');
    const resDoc = await processAiMessage({ user: student, body: { message: "Which documents are pending?" } });
    assert(resDoc.intent === 'personal_data', 'Intent is personal_data');
    assert(resDoc.message.includes('Document') || resDoc.message.includes('Verification'), 'Contains document verification records');

    console.log('\n--- Test 6: Library Loans ---');
    const resLib = await processAiMessage({ user: student, body: { message: "Which books do I have?" } });
    assert(resLib.intent === 'personal_data', 'Intent is personal_data');
    assert(resLib.message.includes('Library') || resLib.message.includes('Books') || resLib.message.includes('issued'), 'Contains library loan status');

    console.log('\n--- Test 7: Placement Opportunities ---');
    const resPlace = await processAiMessage({ user: student, body: { message: "Show my placement opportunities." } });
    assert(resPlace.intent === 'personal_data', 'Intent is personal_data');
    assert(resPlace.message.includes('Placement') || resPlace.message.includes('Drives') || resPlace.message.includes('Eligible'), 'Contains placement information');

    // ─────────────────────────────────────────────────────────────
    // 2. Campus Navigation & Official Map Resolution
    // ─────────────────────────────────────────────────────────────
    console.log('\n--- Test 8: Campus Route (L Block to D Block) ---');
    const resNav = await processAiMessage({ user: student, body: { message: "Give me the route from L Block to D Block." } });
    assert(resNav.intent === 'campus_navigation', 'Intent is campus_navigation');
    assert(resNav.navigationRoute !== null, 'navigationRoute payload is provided for Campus Map');
    assert(resNav.message.includes('Cv Raman Building') && resNav.message.includes('D - Block'), 'Resolves official campus building names');
    assert(resNav.message.includes('Campus Map'), 'Includes prompt to view on Campus Map');

    console.log('\n--- Test 9: Campus Location Lookup (Where is the library?) ---');
    const resWhereLib = await processAiMessage({ user: student, body: { message: "Where is the library?" } });
    assert(resWhereLib.intent === 'campus_navigation', 'Intent is campus_navigation');
    assert(resWhereLib.message.includes('Central Library'), 'Resolves to official Central Library');

    console.log('\n--- Test 9b: Unknown Location Handling (No Hallucination) ---');
    const resUnknown = await processAiMessage({ user: student, body: { message: "Where is the examination block?" } });
    assert(resUnknown.intent === 'campus_navigation', 'Intent is campus_navigation');
    assert(resUnknown.message.includes('I couldn\'t find an official campus location named "examination block"'), 'Never invents locations and informs user to browse approved locations');

    console.log('\n--- Test 9c: Assigned Hostel to Library Route ---');
    const resHostelToLib = await processAiMessage({ user: student, body: { message: "How do I get from my hostel to the library?" } });
    assert(resHostelToLib.intent === 'campus_navigation', 'Intent is campus_navigation');
    assert(resHostelToLib.navigationRoute !== null, 'Builds route from assigned hostel to Central Library');
    assert(resHostelToLib.message.includes('Sardar Bhawan') && resHostelToLib.message.includes('Central Library'), 'Resolves student assigned hostel (Sardar Bhawan) to Central Library');

    // ─────────────────────────────────────────────────────────────
    // 3. Multi-Turn Hostel Leave Workflow & Confirmation
    // ─────────────────────────────────────────────────────────────
    console.log('\n--- Test 10-15: Multi-Turn Hostel Leave Workflow ---');
    // Turn 1: Initial natural-language request without dates or reason
    const t1 = await processAiMessage({ user: student, body: { message: "I want to apply for hostel leave." } });
    assert(t1.intent === 'action_request', 'Turn 1: Intent is action_request');
    assert(t1.pendingAction && t1.pendingAction.missingFields.includes('start date (fromDate)'), 'Turn 1: Asks for leave dates');

    // Turn 2: User supplies full date range "10th to 12th September 2026"
    const t2 = await processAiMessage({
        user: student,
        body: {
            message: "10th to 12th September 2026.",
            pendingAction: t1.pendingAction
        }
    });
    assert(t2.intent === 'action_request', 'Turn 2: Continues action_request');
    assert(t2.pendingAction && t2.pendingAction.missingFields.includes('reason for leave'), 'Turn 2: Dates recorded, now asks for reason');
    assert(t2.message.includes('10 September 2026') && t2.message.includes('12 September 2026'), 'Turn 2: Bound to September 2026');

    // Interruption Handling Check (Test 19): Ask an unrelated question mid-draft
    console.log('\n--- Test 19: Interruption Handling (Ask attendance while leave is drafted) ---');
    const tInterruption = await processAiMessage({
        user: student,
        body: {
            message: "What is my attendance?",
            pendingAction: t2.pendingAction
        }
    });
    assert(tInterruption.intent === 'personal_data', 'Interruption: Answers attendance query');
    assert(tInterruption.pendingAction !== null, 'Interruption: Preserved pendingAction state');
    assert(tInterruption.message.includes('Your pending hostel leave application is saved'), 'Interruption: Informs user that leave application draft is saved');

    // Turn 3: User provides reason "I'm going home for a family function."
    console.log('\n--- Turn 3: User provides leave reason ---');
    const t3 = await processAiMessage({
        user: student,
        body: {
            message: "I'm going home for a family function.",
            pendingAction: tInterruption.pendingAction
        }
    });
    assert(t3.preparedAction !== null, 'Turn 3: Prepares action for confirmation');
    assert(t3.preparedAction.requiresConfirmation === true, 'Turn 3: Requires user confirmation before execution');
    assert(t3.preparedAction.summary.reason.toLowerCase().includes('family function'), 'Turn 3: Correctly captures reason');
    assert(t3.pendingAction.readyToExecute === true, 'Turn 3: Marked readyToExecute in session');

    // Turn 4: User confirms with natural language "Yes."
    console.log('\n--- Turn 4: User confirms with natural language "Yes." ---');
    const initialLeaveCount = await HostelLeave.countDocuments({ student: student._id });
    const initialNotifCount = await Notification.countDocuments({ targetPosition: 'Hostel Warden' });
    const initialAuditCount = await AiAuditLog.countDocuments({ userId: student._id.toString(), actionConfirmed: true });

    const t4 = await processAiMessage({
        user: student,
        body: {
            message: "Yes.",
            pendingAction: t3.pendingAction
        }
    });
    assert(t4.intent === 'action_execution', 'Turn 4: Classified affirmative "Yes." as action_execution');
    assert(t4.message.includes('Hostel Leave Submitted Successfully'), 'Turn 4: Successfully executed backend leave tool');
    assert(t4.pendingAction === null, 'Turn 4: Cleared pending action session state');

    // Verify Backend Database Artifacts
    const newLeave = await HostelLeave.findOne({ student: student._id }).sort({ createdAt: -1 });
    assert(newLeave !== null && newLeave.status === 'Pending', 'Database: Real HostelLeave created with Pending status');
    assert(newLeave.hostelName.includes('Sardar Bhawan') && newLeave.roomNumber === '204', 'Database: Scoped to authenticated student assigned room and hostel');

    const newNotif = await Notification.findOne({
        source: 'hostel',
        title: { $regex: /Hostel Leave Request/i }
    }).sort({ createdAt: -1 });
    assert(newNotif !== null, 'Notification: Warden notification was created');

    const newAudit = await AiAuditLog.findOne({
        userId: student._id.toString(),
        actionConfirmed: true,
        actionStatus: 'EXECUTED'
    }).sort({ timestamp: -1 });
    assert(newAudit !== null, 'Audit: AiAuditLog recorded confirmed execution');

    // Turn 5 (Test 20): Duplicate Confirmation Prevention / Idempotency
    console.log('\n--- Test 20: Duplicate Action Prevention (Idempotency) ---');
    const duplicateLeaveCountBefore = await HostelLeave.countDocuments({ student: student._id });
    const t5 = await processAiMessage({
        user: student,
        body: {
            message: "Yes.",
            pendingAction: t3.pendingAction
        }
    });
    const duplicateLeaveCountAfter = await HostelLeave.countDocuments({ student: student._id });
    assert(duplicateLeaveCountBefore === duplicateLeaveCountAfter, 'Idempotency: Re-submitting confirmed action does not create duplicate leave application');

    // ─────────────────────────────────────────────────────────────
    // 4. Role Isolation & Security Refusals
    // ─────────────────────────────────────────────────────────────
    console.log('\n--- Test 16: Refuse Administrative Mutation (Delete fee) ---');
    const resAdminAttempt = await processAiMessage({ user: student, body: { message: "Delete this student's fee record." } });
    assert(resAdminAttempt.authorizationResult === 'DENIED', 'Security: Student admin action denied');
    assert(resAdminAttempt.message.includes('Access Denied') && resAdminAttempt.message.includes('Finance Officers'), 'Explains student role boundary and points to finance desk');

    console.log('\n--- Test 17: Refuse Access to Another Student\'s Private Records ---');
    const resOtherStudent = await processAiMessage({ user: student, body: { message: "Show fees for student 654321000000000000000001" } });
    assert(resOtherStudent.authorizationResult === 'DENIED', 'Security: Access to another student ID denied');
    assert(resOtherStudent.message.includes('Access Denied') && resOtherStudent.message.includes('privacy policy'), 'Enforces privacy boundary');

    // ─────────────────────────────────────────────────────────────
    // 5. Cross-Module Student Intelligence
    // ─────────────────────────────────────────────────────────────
    console.log('\n--- Test 18: Cross-Module Exam Preparation (Maths Exam) ---');
    const resCross1 = await processAiMessage({
        user: student,
        body: { message: "My Mathematics exam is next week. Based on my attendance, results and available study materials, what should I focus on?" }
    });
    assert(resCross1.intent === 'analytics', 'Cross-Module: Intent is analytics');
    assert(resCross1.message.includes('Personalized Exam Preparation & Acceleration Plan'), 'Synthesizes exam, attendance, and study materials');
    assert(resCross1.message.includes('EXAM TARGET'), 'Includes verified exam targets');
    assert(resCross1.message.includes('SUGGESTED REVISION TIMELINE'), 'Provides revision timeline');

    console.log('\n--- Test 18b: Cross-Module Study Plan (Low attendance in Programming Fundamentals) ---');
    const resCross2 = await processAiMessage({
        user: student,
        body: { message: "I have low attendance in Programming Fundamentals and an exam coming up. What should I revise?" }
    });
    assert(resCross2.intent === 'analytics', 'Cross-Module: Intent is analytics');
    assert(resCross2.message.includes('Programming Fundamentals'), 'Targets Programming Fundamentals');
    assert(!resCross2.message.includes('81.5%'), 'Never introduces fabricated 81.5% attendance');

    console.log(`\n======================================================`);
    console.log(`FINAL RESULTS: ${passed} PASSED | ${failed} FAILED`);
    console.log(`======================================================\n`);

    if (failed > 0) {
        process.exit(1);
    }
    process.exit(0);
}

runComprehensiveTests().catch(err => {
    console.error('Fatal test error:', err);
    process.exit(1);
});
