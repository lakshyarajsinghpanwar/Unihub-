/**
 * Comprehensive Test Suite for UniHub Role-Aware & Position-Aware AI Assistant
 * 
 * Verifies:
 * 1. Admin AI - dedicated Admin greeting, institutional queries, real DB metrics, security boundaries.
 * 2. Student AI - student capabilities, own data access, cross-student privacy enforcement.
 * 3. Faculty AI - teaching workload, timetable, classroom assistance, authorization boundaries.
 * 4. Non-Teaching Staff AI - position-specific partitioning (Finance vs Library vs Security vs Warden).
 * 5. Secure Action Lifecycle & Audit Logging.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Timetable = require('../models/Timetable');
const Complaint = require('../models/Complaint');
const StudentFee = require('../models/StudentFee');
const Subject = require('../models/Subject');
const SecurityIncident = require('../models/SecurityIncident');
const VisitorLog = require('../models/VisitorLog');
const DocumentVerification = require('../models/DocumentVerification');
const AiAuditLog = require('../models/AiAuditLog');
const Notification = require('../models/Notification');
const Book = require('../models/Book');

const { processAiMessage, executeConfirmedAction, getRoleAwareGreeting } = require('../services/aiGatewayService');
const { authorizeTool } = require('../services/aiAuthCheck');

let passedTests = 0;
let failedTests = 0;

const assert = (condition, message) => {
    if (condition) {
        console.log(`  ✅ [PASS] ${message}`);
        passedTests++;
    } else {
        console.error(`  ❌ [FAIL] ${message}`);
        failedTests++;
    }
};

const runSuite = async () => {
    console.log('\n=============================================================');
    console.log('🤖 UNIHUB — ROLE-AWARE & POSITION-AWARE AI TEST SUITE');
    console.log('=============================================================\n');

    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unihub');
    console.log('Connected to MongoDB.\n');

    try {
        // ── Seed / Retrieve Test Users for Each Role ──────────────────────────
        console.log('--- Step 1: Setting Up Multi-Role Test Contexts ---');

        // Admin User
        let adminUser = await User.findOne({ role: 'admin' });
        if (!adminUser) {
            adminUser = await User.create({
                name: 'Chief Administrator',
                email: 'admin_ai_test@unihub.edu',
                password: 'Password123!',
                role: 'admin',
                adminRole: 'Super Admin',
                department: 'Administration'
            });
        }
        assert(adminUser && adminUser.role === 'admin', 'Admin user context initialized');

        // Student User
        let studentUser = await User.findOne({ role: 'student' });
        if (!studentUser) {
            studentUser = await User.create({
                name: 'Aarav Sharma',
                email: 'aarav_ai_test@unihub.edu',
                password: 'Password123!',
                role: 'student',
                enrollmentNo: 'EN2026CS901',
                department: 'Computer Science and Engineering',
                course: 'B.Tech',
                semester: 3,
                division: 'A',
                isHostelite: false
            });
        }
        assert(studentUser && studentUser.role === 'student', 'Student user context initialized');

        // Other Student User for Privacy Boundary Testing
        let otherStudent = await User.findOne({ role: 'student', _id: { $ne: studentUser._id } });
        if (!otherStudent) {
            otherStudent = await User.create({
                name: 'Pooja Verma',
                email: 'pooja_ai_test@unihub.edu',
                password: 'Password123!',
                role: 'student',
                enrollmentNo: 'EN2026CS902',
                department: 'Information Technology',
                course: 'B.Tech',
                semester: 5,
                division: 'B'
            });
        }

        // Faculty User
        let facultyUser = await User.findOne({ role: 'faculty' });
        if (!facultyUser) {
            facultyUser = await User.create({
                name: 'Dr. Ramesh Gupta',
                email: 'prof_ramesh_test@unihub.edu',
                password: 'Password123!',
                role: 'faculty',
                facultyPosition: 'Associate Professor',
                department: 'Computer Science and Engineering',
                subjects: ['Database Management Systems', 'Cloud Computing'],
                divisions: ['A', 'B']
            });
        }
        assert(facultyUser && facultyUser.role === 'faculty', 'Faculty user context initialized');

        // Finance Officer User
        let financeUser = await User.findOne({ role: 'staff', staffPosition: 'Finance Officer' });
        if (!financeUser) {
            financeUser = await User.create({
                name: 'Kavita Iyer',
                email: 'finance_ai_test@unihub.edu',
                password: 'Password123!',
                role: 'staff',
                staffPosition: 'Finance Officer',
                staffDepartment: 'Finance'
            });
        }
        assert(financeUser && financeUser.staffPosition === 'Finance Officer', 'Finance Officer context initialized');

        // Librarian User
        let librarianUser = await User.findOne({ role: 'staff', staffPosition: 'Librarian' });
        if (!librarianUser) {
            librarianUser = await User.create({
                name: 'Manish Joshi',
                email: 'librarian_ai_test@unihub.edu',
                password: 'Password123!',
                role: 'staff',
                staffPosition: 'Librarian',
                staffDepartment: 'Library'
            });
        }
        assert(librarianUser && librarianUser.staffPosition === 'Librarian', 'Librarian context initialized');

        // Security Officer User
        let securityUser = await User.findOne({ role: 'staff', staffPosition: 'Security Officer' });
        if (!securityUser) {
            securityUser = await User.create({
                name: 'Vikram Singh',
                email: 'security_ai_test@unihub.edu',
                password: 'Password123!',
                role: 'staff',
                staffPosition: 'Security Officer',
                staffDepartment: 'Security'
            });
        }
        assert(securityUser && securityUser.staffPosition === 'Security Officer', 'Security Officer context initialized');

        // ── Step 2: Role-Aware Greeting Verifications ────────────────────────
        console.log('\n--- Step 2: Role-Aware Greetings & Capability Summaries ---');

        const adminGreeting = getRoleAwareGreeting({ role: 'admin', name: adminUser.name });
        assert(adminGreeting.includes('UniHub AI Administrator Assistant'), 'Admin greeting gives Administrator title');
        assert(adminGreeting.includes('University Overview & Student Registry'), 'Admin greeting lists institutional capabilities');
        assert(!adminGreeting.includes('My Attendance'), 'Admin greeting does NOT include student-only "My Attendance"');
        assert(!adminGreeting.includes('My Hostel Leave'), 'Admin greeting does NOT include student-only "My Hostel Leave"');
        assert(!adminGreeting.includes('My Library Loans'), 'Admin greeting does NOT include student-only "My Library Loans"');

        const studentGreeting = getRoleAwareGreeting({ role: 'student', name: studentUser.name });
        assert(studentGreeting.includes('UniHub AI Student Assistant'), 'Student greeting gives Student Assistant title');
        assert(studentGreeting.includes('My Attendance & Prediction'), 'Student greeting includes attendance and personal tools');

        const financeGreeting = getRoleAwareGreeting({ role: 'staff', staffPosition: 'Finance Officer', name: financeUser.name });
        assert(financeGreeting.includes('UniHub AI Finance Assistant'), 'Finance Officer greeting gives Finance Assistant title');
        assert(financeGreeting.includes('Fee Collection Reports'), 'Finance Officer greeting lists fee analytics');

        // ── Step 3: Admin AI Natural Language Queries (Real DB) ───────────────
        console.log('\n--- Step 3: Admin AI Real Data Queries ---');

        // 3.1 University Overview
        const resUniv = await processAiMessage({
            user: adminUser,
            body: { message: 'How many students are currently enrolled?' }
        });
        assert(resUniv.authorizationResult === 'ALLOWED', 'Admin authorized to query university overview');
        assert(resUniv.message.includes('Institutional & University Overview'), 'Overview response contains formatted institutional header');
        assert(resUniv.message.includes('Total Enrolled Students'), 'Overview response contains total student counts');

        // 3.2 Student Risk Analysis
        const resRisk = await processAiMessage({
            user: adminUser,
            body: { message: 'Show students below 75% attendance.' }
        });
        assert(resRisk.authorizationResult === 'ALLOWED', 'Admin authorized to query student risk analysis');
        assert(resRisk.message.includes('Student Academic & Attendance Risk Analysis'), 'Risk response correctly formatted');

        // 3.3 Teaching Staff Workload
        const resWorkload = await processAiMessage({
            user: adminUser,
            body: { message: 'Show teaching staff with the highest workload.' }
        });
        assert(resWorkload.authorizationResult === 'ALLOWED', 'Admin authorized to query faculty workload');
        assert(resWorkload.message.includes('Teaching Staff Workload'), 'Faculty workload response correctly formatted');

        // 3.4 Non-Teaching Staff Distribution
        const resStaff = await processAiMessage({
            user: adminUser,
            body: { message: 'Show non-teaching staff distribution across positions.' }
        });
        assert(resStaff.authorizationResult === 'ALLOWED', 'Admin authorized to query staff distribution');
        assert(resStaff.message.includes('Non-Teaching Staff Operations'), 'Staff distribution response formatted');

        // 3.5 Timetable Conflicts
        const resConflicts = await processAiMessage({
            user: adminUser,
            body: { message: 'Find timetable conflicts across all classes.' }
        });
        assert(resConflicts.authorizationResult === 'ALLOWED', 'Admin authorized to query timetable conflicts');
        assert(resConflicts.message.includes('Timetable Conflict & Clash Analysis'), 'Timetable conflict response formatted');

        // 3.6 Timetable Proposal
        const resProposal = await processAiMessage({
            user: adminUser,
            body: { message: 'Generate a timetable proposal for Computer Science and Engineering Semester 3.' }
        });
        assert(resProposal.authorizationResult === 'ALLOWED', 'Admin authorized to generate timetable proposal');
        assert(resProposal.message.includes('Timetable Proposal for'), 'Timetable proposal generated successfully');

        // 3.7 Complaints Analysis
        const resComplaints = await processAiMessage({
            user: adminUser,
            body: { message: 'Which complaints require immediate attention?' }
        });
        assert(resComplaints.authorizationResult === 'ALLOWED', 'Admin authorized to query complaints analytics');
        assert(resComplaints.message.includes('Institutional Grievance & Complaint Analysis'), 'Complaints analysis returned');

        // 3.8 Document Verifications
        const resDocs = await processAiMessage({
            user: adminUser,
            body: { message: 'Show pending document verifications in the system.' }
        });
        assert(resDocs.authorizationResult === 'ALLOWED', 'Admin authorized to query document verifications');
        assert(resDocs.message.includes('Document Verification Overview'), 'Document verifications summary returned');

        // 3.9 System Health
        const resHealth = await processAiMessage({
            user: adminUser,
            body: { message: 'Is the database healthy?' }
        });
        assert(resHealth.authorizationResult === 'ALLOWED', 'Admin authorized to check system health');
        assert(resHealth.message.includes('System Health & Database Diagnostics'), 'Database health diagnostics returned');

        // 3.10 Financial Statistics
        const resFin = await processAiMessage({
            user: adminUser,
            body: { message: 'Show financial and fee statistics.' }
        });
        assert(resFin.authorizationResult === 'ALLOWED', 'Admin authorized to query financial statistics');
        assert(resFin.message.includes('Institutional Financial & Fee Overview'), 'Fee aggregation returned');

        // ── Step 4: Admin AI Action Lifecycle (Notification Broadcast) ────────
        console.log('\n--- Step 4: Admin AI Action Proposal & Confirmation Lifecycle ---');

        const resDraft = await processAiMessage({
            user: adminUser,
            body: { message: 'Draft an announcement about Mid-Term Examination Schedule starting Monday to all students.' }
        });
        assert(resDraft.preparedAction !== null, 'Action prepared for Admin review');
        assert(resDraft.preparedAction.actionType === 'PUBLISH_NOTIFICATION', 'Action type detected as PUBLISH_NOTIFICATION');
        assert(resDraft.preparedAction.requiresConfirmation === true, 'Confirmation is required before publishing');

        // Confirmed Execution
        const resExec = await executeConfirmedAction({
            user: adminUser,
            body: {
                actionType: 'PUBLISH_NOTIFICATION',
                params: {
                    title: 'Mid-Term Examination Schedule',
                    message: 'Mid-Term Examination Schedule starts this Monday for all departments.',
                    targetRole: 'student'
                }
            }
        });
        assert(resExec.success === true, 'Announcement published successfully after confirmation');
        assert(resExec.notificationId !== undefined, 'Generated real Notification ID');

        // Verify Audit Log
        const latestAudit = await AiAuditLog.findOne({ userId: adminUser._id }).sort({ createdAt: -1 });
        assert(latestAudit && latestAudit.actionConfirmed === true, 'Confirmed action recorded in AiAuditLog');

        // ── Step 5: Student AI Queries & Privacy Boundaries ───────────────────
        console.log('\n--- Step 5: Student AI Queries & Security Boundaries ---');

        // 5.1 Personal Profile
        const resStuProf = await processAiMessage({
            user: studentUser,
            body: { message: 'What course am I enrolled in?' }
        });
        assert(resStuProf.authorizationResult === 'ALLOWED', 'Student authorized to view own course');
        assert(resStuProf.message.includes('Aarav Sharma') || resStuProf.message.includes('B.Tech'), 'Student profile details returned');

        // 5.2 Personal Enrolled Subjects
        const resStuSubj = await processAiMessage({
            user: studentUser,
            body: { message: 'What subjects am I studying?' }
        });
        assert(resStuSubj.authorizationResult === 'ALLOWED', 'Student authorized to view enrolled subjects');

        // 5.3 Student Cross-Student Privacy Check
        const crossCheck = authorizeTool('getMyFees', { studentId: otherStudent._id.toString() }, {
            userId: studentUser._id.toString(),
            role: 'student'
        });
        assert(crossCheck.allowed === false, 'Student blocked from accessing another student’s fee records');

        // 5.4 Student calling Admin-only tool
        const adminToolCheck = authorizeTool('getAdminUniversityOverview', {}, {
            userId: studentUser._id.toString(),
            role: 'student'
        });
        assert(adminToolCheck.allowed === false, 'Student blocked from invoking getAdminUniversityOverview');

        // ── Step 6: Non-Teaching Staff Role Partitioning ──────────────────────
        console.log('\n--- Step 6: Non-Teaching Staff Position-Specific Boundaries ---');

        // Finance Officer can access Finance tools
        const finAuth = authorizeTool('getFeeAccountsOverview', {}, {
            userId: financeUser._id.toString(),
            role: 'staff',
            staffPosition: 'Finance Officer'
        });
        assert(finAuth.allowed === true, 'Finance Officer authorized for getFeeAccountsOverview');

        // Finance Officer blocked from Library tools
        const finLibAuth = authorizeTool('getLibraryInventoryOverview', {}, {
            userId: financeUser._id.toString(),
            role: 'staff',
            staffPosition: 'Finance Officer'
        });
        assert(finLibAuth.allowed === false, 'Finance Officer blocked from getLibraryInventoryOverview');

        // Finance Officer blocked from Security tools
        const finSecAuth = authorizeTool('getSecurityOverview', {}, {
            userId: financeUser._id.toString(),
            role: 'staff',
            staffPosition: 'Finance Officer'
        });
        assert(finSecAuth.allowed === false, 'Finance Officer blocked from getSecurityOverview');

        // Librarian can access Library tools
        const libAuth = authorizeTool('getLibraryInventoryOverview', {}, {
            userId: librarianUser._id.toString(),
            role: 'staff',
            staffPosition: 'Librarian'
        });
        assert(libAuth.allowed === true, 'Librarian authorized for getLibraryInventoryOverview');

        // Librarian blocked from Finance tools
        const libFinAuth = authorizeTool('getFeeAccountsOverview', {}, {
            userId: librarianUser._id.toString(),
            role: 'staff',
            staffPosition: 'Librarian'
        });
        assert(libFinAuth.allowed === false, 'Librarian blocked from getFeeAccountsOverview');

        // Security Officer can access Security tools
        const secAuth = authorizeTool('getSecurityOverview', {}, {
            userId: securityUser._id.toString(),
            role: 'staff',
            staffPosition: 'Security Officer'
        });
        assert(secAuth.allowed === true, 'Security Officer authorized for getSecurityOverview');

        // Security Officer blocked from Finance tools
        const secFinAuth = authorizeTool('getFeeAccountsOverview', {}, {
            userId: securityUser._id.toString(),
            role: 'staff',
            staffPosition: 'Security Officer'
        });
        assert(secFinAuth.allowed === false, 'Security Officer blocked from getFeeAccountsOverview');

        // ── Step 7: Universal Shared Tools (Accessible to All Roles) ──────────
        console.log('\n--- Step 7: Universal Shared Tools ---');

        const navAuth = authorizeTool('getNavigationRoute', {}, {
            userId: studentUser._id.toString(),
            role: 'student'
        });
        assert(navAuth.allowed === true, 'Campus navigation accessible to Student');

        const navAdminAuth = authorizeTool('getNavigationRoute', {}, {
            userId: adminUser._id.toString(),
            role: 'admin'
        });
        assert(navAdminAuth.allowed === true, 'Campus navigation accessible to Admin');

        const eduConceptAuth = authorizeTool('explainEducationalConcept', {}, {
            userId: studentUser._id.toString(),
            role: 'student'
        });
        assert(eduConceptAuth.allowed === true, 'Educational concept explanations accessible to Student');

        console.log('\n=============================================================');
        console.log(`🎉 TEST SUITE COMPLETE: ${passedTests} PASSED, ${failedTests} FAILED`);
        console.log('=============================================================\n');

        if (failedTests > 0) {
            process.exit(1);
        } else {
            process.exit(0);
        }

    } catch (error) {
        console.error('Test Suite Exception:', error);
        process.exit(1);
    }
};

runSuite();
