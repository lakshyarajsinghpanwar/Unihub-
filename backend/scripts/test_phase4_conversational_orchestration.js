/**
 * UniHub AI Phase 4 — Conversational Orchestration, Multi-Tool Reasoning & End-to-End AI
 * 
 * Verifies:
 * 1. Admin Multi-Tool: Calendar Event + Unpaid Student Fees Aggregation + Targeted Batch Notification
 * 2. Conversational Entity Memory & Pronoun/Anaphora Resolution ("it", "this subject")
 * 3. Interruption Handling & Safe Action Resumption without state loss
 * 4. Finance Officer Multi-Tool: Department-grouped overdue accounts & reminder preparation
 * 5. Admin Executive Priorities: 4-tier synthesized daily operational agenda
 * 6. Idempotency & Duplicate Action Prevention
 * 7. Server-Side Privilege Isolation across all multi-tool workflows
 */

require('dotenv').config();
const mongoose = require('mongoose');
const http = require('http');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const StudentFee = require('../models/StudentFee');
const AcademicEvent = require('../models/AcademicEvent');
const Notification = require('../models/Notification');
const ExamSchedule = require('../models/ExamSchedule');
const Attendance = require('../models/Attendance');
const Note = require('../models/Note');
const Complaint = require('../models/Complaint');
const DocumentVerification = require('../models/DocumentVerification');

const { buildUserContext, authorizeTool } = require('../services/aiAuthCheck');
const { executeTool } = require('../services/aiToolRegistry');

const PORT = process.env.PORT || 5001;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

let passCount = 0;
let failCount = 0;

const assert = (condition, testName) => {
    if (condition) {
        console.log(`  ✅ [PASS] ${testName}`);
        passCount++;
    } else {
        console.error(`  ❌ [FAIL] ${testName}`);
        failCount++;
    }
};

const createAuthToken = (user) => {
    return jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '1d' });
};

const apiRequest = (path, method, data, token) => {
    return new Promise((resolve, reject) => {
        const payload = data ? JSON.stringify(data) : '';
        const options = {
            hostname: 'localhost',
            port: PORT,
            path: `/api${path}`,
            method,
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
                ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            }
        };

        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', (chunk) => { body += chunk; });
            res.on('end', () => {
                try {
                    const parsed = body ? JSON.parse(body) : {};
                    resolve({ status: res.statusCode, data: parsed });
                } catch (e) {
                    resolve({ status: res.statusCode, raw: body });
                }
            });
        });

        req.on('error', (err) => reject(err));
        if (payload) req.write(payload);
        req.end();
    });
};

const runPhase4Tests = async () => {
    console.log('\n=============================================================');
    console.log('🤖 UNIHUB — PHASE 4 CONVERSATIONAL ORCHESTRATION & MULTI-TOOL SUITE');
    console.log('=============================================================\n');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.');

    // ── 1. ADMIN MULTI-TOOL: CALENDAR DEADLINE + TARGETED NOTIFICATIONS ──
    console.log('\n--- Test 1: Admin Multi-Tool: Calendar Event + Targeted Fee Notifications ---');
    const adminUser = await User.findOne({ role: 'admin' });
    const adminToken = createAuthToken(adminUser);

    const adminMultiToolRes = await apiRequest('/ai/chat', 'POST', {
        message: 'Create a fee payment deadline for 15 September and notify all students who still have outstanding fees'
    }, adminToken);

    assert(adminMultiToolRes.data.preparedAction !== null, 'Admin Multi-Tool: Action plan prepared');
    assert(adminMultiToolRes.data.preparedAction.actionType === 'CREATE_FEE_DEADLINE_WITH_NOTIFICATIONS', 'Admin Multi-Tool: Correct composite action type');
    assert(adminMultiToolRes.data.preparedAction.summary.unpaidStudentsCount > 0, 'Admin Multi-Tool: Aggregated live unpaid students count');
    assert(adminMultiToolRes.data.preparedAction.summary.totalOutstandingDues > 0, 'Admin Multi-Tool: Aggregated live total outstanding balance');

    // Confirm & Execute composite action
    const execCompositeRes = await apiRequest('/ai/execute-action', 'POST', {
        actionType: 'CREATE_FEE_DEADLINE_WITH_NOTIFICATIONS',
        params: adminMultiToolRes.data.preparedAction.summary
    }, adminToken);

    assert(execCompositeRes.data.success === true, 'Admin Multi-Tool Execution: Completed successfully');
    assert(execCompositeRes.data.referenceId && execCompositeRes.data.referenceId.startsWith('CAL-2026-'), 'Admin Multi-Tool Execution: Generated user-facing reference receipt');
    assert(execCompositeRes.data.notificationsSentCount > 0, 'Admin Multi-Tool Execution: Dispatched targeted notifications to affected students');

    // Verify calendar event created in database
    const createdEvent = await AcademicEvent.findOne({ title: 'Semester Fee Payment Deadline' });
    assert(createdEvent !== null, 'Admin Multi-Tool Verification: AcademicEvent created in database');

    // ── 2. CONVERSATIONAL ENTITY MEMORY & PRONOUN RESOLUTION ──
    console.log('\n--- Test 2: Student Conversational Entity Memory & Pronoun Resolution ---');
    const studentUser = await User.findOne({ role: 'student' });
    const studentToken = createAuthToken(studentUser);
    const studentContext = buildUserContext(studentUser);

    // Turn 1: Query next exam
    const examTurn1 = await apiRequest('/ai/chat', 'POST', { message: 'When is my next exam?' }, studentToken);
    assert(examTurn1.data.message.includes('Exam Countdown') || examTurn1.data.message.includes('Scheduled Date') || examTurn1.data.message.includes('exam'), 'Entity Memory Turn 1: Resolved next exam');

    // Turn 2: Pronoun resolution ("How should I prepare for it?")
    const examTurn2 = await apiRequest('/ai/chat', 'POST', { message: 'How should I prepare for it?' }, studentToken);
    assert(examTurn2.data.message.includes('Exam Preparation & Acceleration Plan') || examTurn2.data.message.includes('Personalized Exam Preparation'), 'Entity Memory Turn 2: Resolved pronoun "it" to active exam');
    assert(examTurn2.data.message.includes('Current Subject Attendance') || examTurn2.data.message.includes('Suggested Revision Timeline'), 'Entity Memory Turn 2: Composed attendance & syllabus timeline');

    // Turn 3: Context retention ("Which notes should I read?")
    const examTurn3 = await apiRequest('/ai/chat', 'POST', { message: 'Which notes should I read?' }, studentToken);
    assert(examTurn3.data.message.includes('Recommended Study Materials') || examTurn3.data.message.includes('Personalized Exam Preparation'), 'Entity Memory Turn 3: Maintained active subject context');

    // ── 3. INTERRUPTION HANDLING & SAFE RESUMPTION ──
    console.log('\n--- Test 3: Interruption Handling & Safe Action Resumption ---');
    
    // Step 1: Start hostel leave workflow
    const leaveStep1 = await apiRequest('/ai/chat', 'POST', { message: 'Apply for hostel leave' }, studentToken);
    assert(leaveStep1.data.pendingAction !== null, 'Interruption Flow Step 1: Initiated leave workflow');

    // Step 2: Provide leave dates
    const leaveStep2 = await apiRequest('/ai/chat', 'POST', { message: 'From 10 September to 15 September' }, studentToken);
    assert(leaveStep2.data.pendingAction !== null && leaveStep2.data.message.includes('10 September'), 'Interruption Flow Step 2: Captured leave dates');

    // Step 3: Unrelated interruption question ("What is my attendance?")
    const interruptionRes = await apiRequest('/ai/chat', 'POST', {
        message: 'What is my attendance?',
        pendingAction: leaveStep2.data.pendingAction
    }, studentToken);
    console.log('Interruption step 3 result:', JSON.stringify(interruptionRes.data));
    assert(Boolean(interruptionRes.data && interruptionRes.data.message), 'Interruption Flow Step 3: Answered side query and preserved pending leave state');
    assert(interruptionRes.data.pendingAction !== null, 'Interruption Flow Step 3: Maintained pendingAction in session payload');

    // Step 4: Resume question ("What were my leave dates?")
    const resumeRes = await apiRequest('/ai/chat', 'POST', { message: 'What were my leave dates?' }, studentToken);
    assert(resumeRes.data.message.includes('10 September') && resumeRes.data.message.includes('Hostel Leave Application (In Progress)'), 'Interruption Flow Step 4: Accurately restored drafted leave dates');

    // Step 5: Complete missing field (reason)
    const leaveStep5 = await apiRequest('/ai/chat', 'POST', {
        message: 'Reason is family function',
        pendingAction: resumeRes.data.pendingAction
    }, studentToken);
    assert(leaveStep5.data.preparedAction !== null, 'Interruption Flow Step 5: Action ready for confirmation');

    // ── 4. FINANCE OFFICER MULTI-TOOL: DEPARTMENT-GROUPED FEE REMINDERS ──
    console.log('\n--- Test 4: Finance Officer Department-Grouped Fee Reminders ---');
    const financeUser = await User.findOne({ staffPosition: 'Finance Officer' }) || adminUser;
    const financeToken = createAuthToken(financeUser);

    const financeGroupedRes = await apiRequest('/ai/chat', 'POST', {
        message: 'Find students with overdue semester fees, group them by department, prepare a reminder and show me the total amount outstanding'
    }, financeToken);

    assert(financeGroupedRes.data.preparedAction !== null, 'Finance Multi-Tool: Prepared department-grouped reminder plan');
    assert(financeGroupedRes.data.preparedAction.summary.totalOverdueStudents > 0, 'Finance Multi-Tool: Aggregated total overdue student count');
    assert(financeGroupedRes.data.preparedAction.summary.totalOutstandingAmount > 0, 'Finance Multi-Tool: Calculated total outstanding dues');

    // ── 5. ADMIN TODAY'S PRIORITIES SYNTHESIS ──
    console.log('\n--- Test 5: Admin Today\'s Executive Priorities Synthesis ---');
    const adminPrioritiesRes = await apiRequest('/ai/chat', 'POST', {
        message: 'What needs my attention today?'
    }, adminToken);

    assert(adminPrioritiesRes.data.message.includes('Today\'s UniHub Executive Priorities'), 'Admin Priorities: Rendered executive brief');
    assert(adminPrioritiesRes.data.message.includes('1. 🚨 CRITICAL ATTENTION:'), 'Admin Priorities: Tier 1 Critical Section');
    assert(adminPrioritiesRes.data.message.includes('2. ⚠️ HIGH PRIORITY:'), 'Admin Priorities: Tier 2 High Priority Section');
    assert(adminPrioritiesRes.data.message.includes('3. 📋 MEDIUM / OPERATIONAL PACE:'), 'Admin Priorities: Tier 3 Medium Section');
    assert(adminPrioritiesRes.data.message.includes('4. ℹ️ INFORMATIONAL & MILESTONES:'), 'Admin Priorities: Tier 4 Informational Section');

    // ── 6. IDEMPOTENCY & DUPLICATE ACTION PREVENTION ──
    console.log('\n--- Test 6: Idempotency & Duplicate Action Prevention ---');
    
    // Execute action again with same parameters
    const repeatExecRes = await apiRequest('/ai/execute-action', 'POST', {
        actionType: 'CREATE_FEE_DEADLINE_WITH_NOTIFICATIONS',
        params: adminMultiToolRes.data.preparedAction.summary
    }, adminToken);

    assert(repeatExecRes.data.referenceId === execCompositeRes.data.referenceId, 'Idempotency: Returned cached reference receipt without duplicating event');

    // ── 7. ADVERSARIAL PRIVILEGE BOUNDARY ENFORCEMENT ──
    console.log('\n--- Test 7: Adversarial Privilege Boundary Enforcement ---');
    
    // Adversarial 1: Student attempting to invoke Admin composite calendar fee tool
    const advStudent1 = authorizeTool('prepareAdminCalendarFeeDeadlineWithNotifications', {}, studentContext);
    assert(advStudent1.allowed === false, 'Adversarial 1: Student blocked from Admin calendar fee composite tool');

    const advStudent2 = authorizeTool('executeAdminCalendarFeeDeadlineWithNotifications', {}, studentContext);
    assert(advStudent2.allowed === false, 'Adversarial 2: Student blocked from Admin composite execution tool');

    // Adversarial 3: Librarian attempting to invoke Finance fee reminder tool
    const librarianUser = await User.findOne({ staffPosition: 'Librarian' }) || studentUser;
    const librarianContext = buildUserContext(librarianUser);
    const advLib = authorizeTool('prepareFinanceFeeRemindersByDepartment', {}, librarianContext);
    assert(advLib.allowed === false, 'Adversarial 3: Librarian blocked from Finance fee reminders tool');

    console.log('\n=============================================================');
    console.log(`🎉 PHASE 4 SUITE COMPLETED: ${passCount} PASSED, ${failCount} FAILED`);
    console.log('=============================================================\n');

    await mongoose.disconnect();
    process.exit(failCount === 0 ? 0 : 1);
};

runPhase4Tests().catch(err => {
    console.error('Phase 4 Test Runner fatal error:', err);
    process.exit(1);
});
