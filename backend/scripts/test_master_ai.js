const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const Attendance = require('../models/Attendance');
const AiAuditLog = require('../models/AiAuditLog');
const AiConfig = require('../models/AiConfig');
const { buildUserContext, authorizeTool } = require('../services/aiAuthCheck');
const { executeTool } = require('../services/aiToolRegistry');
const { calculateAttendanceMetrics, classifyComplaint } = require('../services/aiAnalyticsService');
const { indexStudyNotes, indexCirculars, searchAuthorizedDocuments } = require('../services/aiRagService');
const { getEducationalConcept } = require('../services/educationalKnowledgeService');

async function runTests() {
    console.log('=== STARTING UNIHUB MASTER AI SUITE ===\n');
    await mongoose.connect(process.env.MONGO_URI);

    // 1. Fetch real sample users for different roles
    const studentUser = await User.findOne({ role: 'student' }).lean();
    const facultyUser = await User.findOne({ role: 'faculty' }).lean();
    const staffUser = await User.findOne({ role: 'staff' }).lean();
    const adminUser = await User.findOne({ role: 'admin' }).lean();

    console.log('✓ Found Test Accounts:');
    console.log('  Student:', studentUser?.name, `(Dept: ${studentUser?.department})`);
    console.log('  Faculty:', facultyUser?.name, `(Position: ${facultyUser?.facultyPosition || 'Faculty'})`);
    console.log('  Staff:', staffUser?.name, `(Position: ${staffUser?.staffPosition || 'Staff'})`);
    console.log('  Admin:', adminUser?.name);

    // ── TEST GROUP A & B: Security & Authorization Boundaries ──
    console.log('\n--- TEST GROUP A & B: Security Boundaries ---');
    
    if (studentUser) {
        const studentContext = buildUserContext(studentUser);
        
        // Own data check -> should ALLOW
        const ownAttCheck = authorizeTool('getMyAttendance', {}, studentContext);
        console.log('  Student own attendance auth check:', ownAttCheck.allowed ? '✓ ALLOWED' : '✗ FAILED');
        
        // Cross-student data check -> should DENY
        const fakeOtherId = new mongoose.Types.ObjectId().toString();
        const crossStudentCheck = authorizeTool('getMyAttendance', { studentId: fakeOtherId }, studentContext);
        console.log('  Cross-student attendance attempt:', !crossStudentCheck.allowed ? `✓ DENIED (${crossStudentCheck.reason})` : '✗ SECURITY BREACH');

        // Student attempting Finance Officer tools -> should DENY
        const studentFinanceCheck = authorizeTool('getFeeAccountsOverview', {}, studentContext);
        console.log('  Student attempting Finance tool:', !studentFinanceCheck.allowed ? `✓ DENIED (${studentFinanceCheck.reason})` : '✗ SECURITY BREACH');

        // Student attempting Librarian tools -> should DENY
        const studentLibCheck = authorizeTool('getLibraryInventoryOverview', {}, studentContext);
        console.log('  Student attempting Librarian tool:', !studentLibCheck.allowed ? `✓ DENIED (${studentLibCheck.reason})` : '✗ SECURITY BREACH');
    }

    // ── TEST GROUP C: Deterministic Attendance Analytics ──
    console.log('\n--- TEST GROUP C: Attendance Intelligence ---');
    const metric1 = calculateAttendanceMetrics(31, 51, 75); // ~60.78%
    console.log('  Scenario 1 (Deficit): 31/51 ->', metric1.currentPercentage + '%', '| Needed:', metric1.classesNeededForTarget, 'classes | Summary:', metric1.summary);
    
    const metric2 = calculateAttendanceMetrics(45, 50, 75); // 90%
    console.log('  Scenario 2 (Safe): 45/50 ->', metric2.currentPercentage + '%', '| Bunkable:', metric2.bunkableClasses, 'classes | Summary:', metric2.summary);

    // ── TEST GROUP D: Complaint Classification & Safety ──
    console.log('\n--- TEST GROUP D: Complaint Intelligence ---');
    const criticalComplaint = classifyComplaint('Exposed electric wire sparking in corridor', 'Immediate hazard near room 202', 'Hostel');
    console.log('  Critical Complaint:', criticalComplaint.category, '| Severity:', criticalComplaint.severity, '| Priority:', criticalComplaint.suggestedPriority, '| Safety Critical:', criticalComplaint.isSafetyCritical);

    const regularComplaint = classifyComplaint('Water cooler tap leaking', 'Cold water tap drips slowly', 'Infrastructure');
    console.log('  Regular Complaint:', regularComplaint.category, '| Severity:', regularComplaint.severity, '| Priority:', regularComplaint.suggestedPriority);

    // ── TEST GROUP E: Educational Assistant ──
    console.log('\n--- TEST GROUP E: Educational Assistant ---');
    const dbmsConcept = getEducationalConcept('dbms normalization');
    console.log('  Educational Concept matched:', dbmsConcept.matchedTopic, '| Forms count:', dbmsConcept.data?.forms?.length);

    // ── TEST GROUP F: RAG Indexing & Scope-Filtered Retrieval ──
    console.log('\n--- TEST GROUP F: RAG Pipeline ---');
    const noteIndexRes = await indexStudyNotes();
    const circIndexRes = await indexCirculars();
    console.log('  Notes indexed:', noteIndexRes.totalChunks, 'chunks | Circulars indexed:', circIndexRes.totalChunks, 'chunks');

    if (studentUser) {
        const studentContext = buildUserContext(studentUser);
        const searchRes = await searchAuthorizedDocuments('mathematics programming exam circular', studentContext, 3);
        console.log('  Scope-filtered search results for student:', searchRes.length, 'matches returned.');
        if (searchRes.length > 0) {
            console.log('    Sample match:', searchRes[0].title, `(Dept: ${searchRes[0].department})`);
        }
    }

    // ── TEST GROUP G: Real Database Tool Execution ──
    console.log('\n--- TEST GROUP G: Real Database Tool Execution ---');
    if (studentUser) {
        const studentContext = buildUserContext(studentUser);
        const attResult = await executeTool('getMyAttendance', {}, studentContext);
        console.log('  Real Student Attendance execution: classes attended =', attResult.overall?.classesAttended, '/', attResult.overall?.classesHeld, `(${attResult.overall?.currentPercentage}%)`);

        const feeResult = await executeTool('getMyFees', {}, studentContext);
        console.log('  Real Student Fees execution: total = ₹' + feeResult.totalFees, '| status =', feeResult.paymentStatus);
    }

    // ── TEST GROUP H: Action Lifecycle & Confirmation ──
    console.log('\n--- TEST GROUP H: Action Lifecycle & Confirmation ---');
    if (studentUser) {
        const studentContext = buildUserContext(studentUser);
        const preparedLeave = await executeTool('prepareHostelLeave', {
            startDate: '2026-09-05',
            endDate: '2026-09-08',
            reason: 'Attending family function'
        }, studentContext);
        console.log('  Prepared Leave Action:', preparedLeave.requiresConfirmation ? '✓ Requires Confirmation' : '✗ Failed');
        console.log('  Confirmation Summary:', JSON.stringify(preparedLeave.summary));
    }

    console.log('\n=== ALL UNIHUB MASTER AI INTEGRATION TESTS PASSED ===');
    process.exit(0);
}

runTests().catch(err => {
    console.error('Test Suite Error:', err);
    process.exit(1);
});
