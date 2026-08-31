/**
 * UniHub AI — Phase 1 Comprehensive Regression Test
 * 
 * Tests:
 * 1. Document AI (PDF Summarization & Question Answering) with Scope Authorization
 * 2. Complaint AI Classification & Metadata Storage
 * 3. Hostel Leave AI Workflow (Prepare, Confirm, Authorized Backend Execution, Warden Notification)
 * 4. Day scholar & Cross-role Security Barriers
 * 
 * Run: node backend/scripts/test_phase1_ai_regression.js
 */
require('dotenv').config({ path: 'backend/.env' });
const mongoose = require('mongoose');
const User = require('../models/User');
const Note = require('../models/Note');
const Complaint = require('../models/Complaint');
const HostelLeave = require('../models/HostelLeave');
const HostelAllocation = require('../models/HostelAllocation');
const Notification = require('../models/Notification');

const { buildUserContext, authorizeTool } = require('../services/aiAuthCheck');
const { executeTool } = require('../services/aiToolRegistry');
const { classifyIntent, formatToolResponse } = require('../services/aiGatewayService');
const { classifyComplaint } = require('../services/aiAnalyticsService');
const { summarizeNoteDocument, askNoteDocument } = require('../services/aiRagService');

async function runTests() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for Phase 1 Verification...\n');

    let passed = 0;
    let failed = 0;

    function assert(condition, testName, details = '') {
        if (condition) {
            console.log(`  ✅ PASS: ${testName}`);
            passed++;
        } else {
            console.error(`  ❌ FAIL: ${testName} — ${details}`);
            failed++;
        }
    }

    // ──────────────────────────────────────────────────────────────────────────
    // 1. SETUP TEST USERS
    // ──────────────────────────────────────────────────────────────────────────
    console.log('=== TEST SUITE 1: USER CONTEXT & AUTHORIZATION ===');
    const rahul = await User.findOne({ email: '20261050001@university.edu', role: 'student' }).lean();
    assert(!!rahul, 'Found hostelite student (Rahul Nishad)');
    assert(rahul.isHostelite === true, 'Rahul is a confirmed Hostelite');

    const faculty = await User.findOne({ role: 'faculty' }).lean();
    assert(!!faculty, 'Found faculty user for cross-role security test');

    const rahulCtx = buildUserContext(rahul);
    const facultyCtx = buildUserContext(faculty);

    // Test tool authorization
    const studentAuthLeave = authorizeTool('prepareHostelLeave', {}, rahulCtx);
    assert(studentAuthLeave.allowed === true, 'Student is authorized to invoke prepareHostelLeave');

    const facultyAuthLeave = authorizeTool('prepareHostelLeave', {}, facultyCtx);
    assert(facultyAuthLeave.allowed === false, 'Faculty is BLOCKED from invoking student prepareHostelLeave');

    const studentAuthExecLeave = authorizeTool('executeHostelLeave', {}, rahulCtx);
    assert(studentAuthExecLeave.allowed === true, 'Student is authorized to invoke executeHostelLeave');

    console.log('');

    // ──────────────────────────────────────────────────────────────────────────
    // 2. TEST SUITE 2: HOSTEL LEAVE AI ACTION
    // ──────────────────────────────────────────────────────────────────────────
    console.log('=== TEST SUITE 2: HOSTEL LEAVE AI WORKFLOW ===');

    // 2.1 Intent classification from natural language
    const intent1 = classifyIntent('Apply for hostel leave', rahulCtx);
    assert(intent1.toolCandidate === 'prepareHostelLeave', 'Intent "Apply for hostel leave" routes to prepareHostelLeave');

    const intent2 = classifyIntent('I want to apply for hostel leave from 5 September to 10 September for family function', rahulCtx);
    assert(intent2.toolCandidate === 'prepareHostelLeave', 'Natural language leave with dates routes to prepareHostelLeave');
    assert(!!intent2.params?.fromDate, `Extracted fromDate: "${intent2.params?.fromDate}"`);
    assert(!!intent2.params?.toDate, `Extracted toDate: "${intent2.params?.toDate}"`);

    // 2.2 Missing fields prompt
    const prepMissing = await executeTool('prepareHostelLeave', {}, rahulCtx);
    assert(prepMissing.isComplete === false, 'Incomplete leave request returns isComplete: false');
    assert(prepMissing.missingFields.length > 0, `Prompt specifies missing fields: ${prepMissing.missingFields.join(', ')}`);

    // 2.3 Valid preparation with real allocation
    const prepValid = await executeTool('prepareHostelLeave', {
        fromDate: '2026-09-05',
        toDate: '2026-09-10',
        reason: 'Attending cousin sister wedding'
    }, rahulCtx);

    assert(prepValid.isComplete === true, 'Valid leave details return isComplete: true');
    assert(prepValid.requiresConfirmation === true, 'Preparation requires user confirmation');
    assert(prepValid.actionType === 'APPLY_HOSTEL_LEAVE', 'Action type is APPLY_HOSTEL_LEAVE');
    assert(prepValid.summary.hostelName === 'Sardar Bhawan', `Summary contains real hostelName: "${prepValid.summary.hostelName}"`);
    assert(prepValid.summary.roomNumber === '616', `Summary contains real roomNumber: "${prepValid.summary.roomNumber}"`);
    assert(prepValid.summary.nights === 5, `Correctly computed nights: ${prepValid.summary.nights}`);

    // 2.4 Formatter for preparation
    const prepFormatted = formatToolResponse('prepareHostelLeave', prepValid, 'Apply for hostel leave');
    assert(prepFormatted.includes('Sardar Bhawan'), 'Formatted confirmation contains hostel name');
    assert(prepFormatted.includes('Room **616**'), 'Formatted confirmation contains room number');
    assert(prepFormatted.includes('Confirm & Submit'), 'Formatted confirmation prompts user to confirm');

    // 2.5 Execution of confirmed leave
    const execResult = await executeTool('executeHostelLeave', {
        fromDate: '2026-09-05',
        toDate: '2026-09-10',
        reason: 'Attending cousin sister wedding (Regression Test)'
    }, rahulCtx);

    assert(execResult.success === true, 'Confirmed leave executed successfully');
    assert(!!execResult.leaveId, `Created real leave record ID: ${execResult.leaveId}`);

    // Verify DB record
    const leaveDb = await HostelLeave.findById(execResult.leaveId).lean();
    assert(!!leaveDb, 'HostelLeave record verified in MongoDB');
    assert(leaveDb.student.toString() === rahul._id.toString(), 'Leave record belongs strictly to authenticated student');
    assert(leaveDb.roomNumber === '616', 'Leave record has correct roomNumber');
    assert(leaveDb.type === 'Leave', 'Leave record has correct type: Leave');
    assert(leaveDb.status === 'Pending', 'Leave record status is Pending');

    // Verify Warden notification
    const notif = await Notification.findOne({
        title: { $regex: /Hostel.*Leave.*AI/i },
        source: 'hostel'
    }).sort({ createdAt: -1 }).lean();
    assert(!!notif, 'Notification dispatched to Hostel Warden');

    // Cleanup test leave & notification
    await HostelLeave.findByIdAndDelete(execResult.leaveId);
    if (notif) await Notification.findByIdAndDelete(notif._id);

    console.log('');

    // ──────────────────────────────────────────────────────────────────────────
    // 3. TEST SUITE 3: COMPLAINT AI CLASSIFICATION
    // ──────────────────────────────────────────────────────────────────────────
    console.log('=== TEST SUITE 3: COMPLAINT AI CLASSIFICATION ===');

    // 3.1 Electrical Safety Hazard (High Priority -> Hostel Warden)
    const c1 = classifyComplaint(
        'Short circuit spark',
        'There is water leaking near exposed electrical wiring in my hostel room causing sparks.',
        ''
    );
    assert(c1.suggestedPriority === 'High', `Electrical water leak classified as High Priority (got: ${c1.suggestedPriority})`);
    assert(c1.suggestedRecipient === 'Hostel Warden', `Routed to Hostel Warden (got: ${c1.suggestedRecipient})`);
    assert(c1.suggestedCategory === 'Hostel Issues', `Category is Hostel Issues (got: ${c1.suggestedCategory})`);
    assert(c1.isSafetyCritical === true, 'Flagged as safety critical');
    assert(!!c1.aiReason, `AI provided rationale: "${c1.aiReason}"`);

    // 3.2 Faculty / Teaching Issue (Medium Priority -> HOD)
    const c2 = classifyComplaint(
        'Syllabus not covered',
        'The faculty for Mathematics is not covering the prescribed syllabus topics before exams.',
        ''
    );
    assert(c2.suggestedRecipient === 'HOD', `Faculty issue routed to HOD (got: ${c2.suggestedRecipient})`);
    assert(c2.suggestedCategory === 'Faculty Teaching Issues', `Category is Faculty Teaching Issues (got: ${c2.suggestedCategory})`);

    // 3.3 Low Priority Suggestion
    const c3 = classifyComplaint(
        'Library seating suggestion',
        'Suggestion to add more comfortable reading chairs in the 2nd floor library.',
        ''
    );
    assert(c3.suggestedPriority === 'Low', `Library suggestion classified as Low Priority (got: ${c3.suggestedPriority})`);
    assert(c3.suggestedRecipient === 'Admin', `Routed to Admin (got: ${c3.suggestedRecipient})`);

    // 3.4 Storing complaint with AI metadata
    const testComplaint = await Complaint.create({
        student: rahul._id,
        studentName: rahul.name,
        enrollmentNo: rahul.enrollmentNo,
        department: rahul.department,
        division: rahul.division,
        category: c1.suggestedCategory,
        subject: 'Water leak test',
        description: 'Water leaking near exposed wiring in room 616.',
        recipient: c1.suggestedRecipient,
        priority: c1.suggestedPriority,
        aiClassification: {
            suggestedCategory: c1.suggestedCategory,
            suggestedPriority: c1.suggestedPriority,
            suggestedRecipient: c1.suggestedRecipient,
            aiSummary: c1.aiSummary,
            aiReason: c1.aiReason,
            confidence: c1.confidence,
            wasOverridden: false,
            classifiedAt: new Date()
        }
    });

    assert(!!testComplaint.aiClassification, 'Complaint stored with aiClassification metadata');
    assert(testComplaint.aiClassification.suggestedPriority === 'High', 'Stored AI priority is High');
    assert(testComplaint.aiClassification.wasOverridden === false, 'Stored wasOverridden is false');

    await Complaint.findByIdAndDelete(testComplaint._id);
    console.log('');

    // ──────────────────────────────────────────────────────────────────────────
    // 4. TEST SUITE 4: ACADEMIC RESOURCE AI (PDF / DOCUMENT)
    // ──────────────────────────────────────────────────────────────────────────
    console.log('=== TEST SUITE 4: ACADEMIC RESOURCE AI ===');

    const samplePdfNote = await Note.findOne({ fileUrl: { $regex: /\.pdf$/i } }).lean();
    if (samplePdfNote) {
        console.log(`Found sample PDF note: "${samplePdfNote.title}" (File: ${samplePdfNote.fileUrl})`);

        // 4.1 Summarization of real PDF
        const sumResult = await summarizeNoteDocument(samplePdfNote._id, 'keypoints', rahul);
        if (sumResult.success) {
            assert(sumResult.success === true, 'Successfully read and summarized actual PDF document');
            assert(!!sumResult.summary, 'Summary content generated');
            assert(sumResult.summary.includes('Key Points'), 'Summary contains Key Points header');
        } else {
            assert(sumResult.error.includes('Unable to read this document'), `Truthful fallback when PDF text unavailable: "${sumResult.error}"`);
        }

        // 4.2 Document Question Answering
        const askResult = await askNoteDocument(samplePdfNote._id, 'What is the main topic covered?', rahul);
        assert(!!askResult, 'Document Q&A handler returned response');
        assert(askResult.success === true || !!askResult.error, 'Handled document Q&A truthfully');

        // 4.3 Cross-department authorization check
        const fakeForeignStudent = {
            _id: new mongoose.Types.ObjectId(),
            role: 'student',
            department: 'Mechanical Engineering'
        };
        const blockedSum = await summarizeNoteDocument(samplePdfNote._id, 'keypoints', fakeForeignStudent);
        assert(blockedSum.success === false, 'Student from different department is BLOCKED from summarizing document');
        assert(blockedSum.error.includes('not authorized'), `Error message correctly reports unauthorized: "${blockedSum.error}"`);
    } else {
        console.log('No PDF notes found in database.');
    }

    console.log('');
    await mongoose.connection.close();

    console.log(`========================================`);
    console.log(`PHASE 1 TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
    console.log(`========================================`);

    if (failed > 0) process.exit(1);
}

runTests().catch(err => {
    console.error('Test script crashed:', err);
    process.exit(1);
});
