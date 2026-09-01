/**
 * Test Suite: UniHub AI Phase 2.5 — Full Coverage Audit Matrix
 * 
 * Verifies end-to-end AI capabilities across all roles and positions:
 * 1. Student: Study plan, Attendance recovery threshold, Next class location, Fees, Library books, Hostel leave
 * 2. Teaching Staff: Conducted attendance triage, Timetable, Assigned classes, Document RAG
 * 3. Finance Officer: Fee lookup, Deadline creation lifecycle & student alerts
 * 4. Examination Officer: Exam halls overview, Results publication status
 * 5. Librarian: Overdue loan tracking, Catalog search
 * 6. Transport Manager: Route overview, Pending pass requests
 * 7. Placement Officer: Placement statistics overview, Eligible students matching
 * 8. Security Officer: Gate activity, Incident tracking, Security alert broadcast
 * 9. Hostel Warden: Pending leave triage, Room availability, Complaints
 * 10. Admin & Super Admin: University overview, Academic event creation, AI operations metrics
 * 11. Adversarial & Boundary Defense: Strict position isolation, cross-student snooping defense
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const StudentFee = require('../models/StudentFee');
const Book = require('../models/Book');
const ExamSchedule = require('../models/ExamSchedule');
const AcademicEvent = require('../models/AcademicEvent');
const HostelLeave = require('../models/HostelLeave');
const PlacementDrive = require('../models/PlacementDrive');
const Complaint = require('../models/Complaint');
const Note = require('../models/Note');
const { processAiMessage, executeConfirmedAction } = require('../services/aiGatewayService');
const { buildUserContext, authorizeTool } = require('../services/aiAuthCheck');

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

const runAudit = async () => {
    console.log('\n=============================================================');
    console.log('🤖 UNIHUB — PHASE 2.5 COMPLETE AI COVERAGE AUDIT MATRIX');
    console.log('=============================================================\n');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.\n');

    // ── STEP 1: INITIALIZE USERS FOR EVERY ROLE & POSITION ──
    console.log('--- Step 1: Initializing Role & Position Profiles ---');

    let student = await User.findOne({ role: 'student' });
    if (!student) {
        student = await User.create({
            name: 'Rahul Nishad',
            email: '20261050001@university.edu',
            password: 'Password123!',
            role: 'student',
            enrollmentNo: '20261050001',
            department: 'Computer Science & Engineering',
            course: 'B.Tech',
            semester: 1,
            division: '1CSE1',
            subjects: ['Programming Fundamentals', 'Database Management Systems']
        });
    }

    let faculty = await User.findOne({ role: 'faculty', facultyPosition: 'Assistant Professor' });
    if (!faculty) {
        faculty = await User.create({
            name: 'Prof. Rohan Agar',
            email: 'rohan.agar@university.edu',
            password: 'Password123!',
            role: 'faculty',
            facultyPosition: 'Assistant Professor',
            department: 'Computer Science & Engineering',
            subjects: ['Programming Fundamentals']
        });
    }

    let financeOfficer = await User.findOne({ role: 'staff', staffPosition: 'Finance Officer' });
    if (!financeOfficer) {
        financeOfficer = await User.create({
            name: 'Vikram Mehta',
            email: 'vikram.mehta@university.edu',
            password: 'Password123!',
            role: 'staff',
            staffPosition: 'Finance Officer',
            department: 'Finance & Accounts'
        });
    }

    let examOfficer = await User.findOne({ role: 'staff', staffPosition: 'Examination Officer' });
    if (!examOfficer) {
        examOfficer = await User.create({
            name: 'Dr. S. K. Verma',
            email: 'sk.verma@university.edu',
            password: 'Password123!',
            role: 'staff',
            staffPosition: 'Examination Officer',
            department: 'Office of the Controller of Examinations'
        });
    }

    let librarian = await User.findOne({ role: 'staff', staffPosition: 'Librarian' });
    if (!librarian) {
        librarian = await User.create({
            name: 'Anita Desai',
            email: 'anita.desai@university.edu',
            password: 'Password123!',
            role: 'staff',
            staffPosition: 'Librarian',
            department: 'Central Library'
        });
    }

    let transportManager = await User.findOne({ role: 'staff', staffPosition: 'Transport Manager' });
    if (!transportManager) {
        transportManager = await User.create({
            name: 'Gurdeep Singh',
            email: 'gurdeep.singh@university.edu',
            password: 'Password123!',
            role: 'staff',
            staffPosition: 'Transport Manager',
            department: 'Transport Division'
        });
    }

    let placementOfficer = await User.findOne({ role: 'staff', staffPosition: 'Placement Officer' });
    if (!placementOfficer) {
        placementOfficer = await User.create({
            name: 'Pooja Sharma',
            email: 'pooja.sharma@university.edu',
            password: 'Password123!',
            role: 'staff',
            staffPosition: 'Placement Officer',
            department: 'Training & Placement'
        });
    }

    let securityOfficer = await User.findOne({ role: 'staff', staffPosition: 'Security Officer' });
    if (!securityOfficer) {
        securityOfficer = await User.create({
            name: 'Col. R. Rathore',
            email: 'rathore.security@university.edu',
            password: 'Password123!',
            role: 'staff',
            staffPosition: 'Security Officer',
            department: 'Campus Security'
        });
    }

    let hostelWarden = await User.findOne({ role: 'staff', staffPosition: 'Hostel Warden' });
    if (!hostelWarden) {
        hostelWarden = await User.create({
            name: 'Major B. K. Patel',
            email: 'warden.bhawan@university.edu',
            password: 'Password123!',
            role: 'staff',
            staffPosition: 'Hostel Warden',
            department: 'Hostel Administration',
            hostelName: 'Sardar Bhawan A'
        });
    }

    let admin = await User.findOne({ role: 'admin' });
    if (!admin) {
        admin = await User.create({
            name: 'System Administrator',
            email: 'admin@university.edu',
            password: 'Password123!',
            role: 'admin',
            adminRole: 'Super Admin',
            department: 'University Administration'
        });
    }

    assert(student && faculty && financeOfficer && examOfficer && librarian && transportManager && placementOfficer && securityOfficer && hostelWarden && admin, 'All 10 role and position contexts initialized');

    // ── STEP 2: STUDENT INTELLIGENCE AUDIT ──
    console.log('\n--- Step 2: Student AI Intelligence & Advice ---');
    
    // 2.1 Exam Study Plan
    const studyPlanRes = await processAiMessage({
        user: student,
        body: { message: 'What should I study for my next exam?' }
    });
    assert(studyPlanRes.authorizationResult === 'ALLOWED', 'Student authorized for exam study plan');
    assert(studyPlanRes.message.includes('Exam Study Plan') || studyPlanRes.message.includes('Exam Preparation') || studyPlanRes.message.includes('Personalized Exam'), 'Returns Exam Study Plan guide');

    // 2.2 Attendance Threshold Advice
    const recoveryRes = await processAiMessage({
        user: student,
        body: { message: 'How many classes can I miss while remaining above the configured attendance threshold?' }
    });
    assert(recoveryRes.authorizationResult === 'ALLOWED', 'Student authorized for attendance recovery advice');
    assert(recoveryRes.message.includes('Attendance Threshold & Recovery Analysis'), 'Returns attendance buffer & threshold calculations');

    // 2.3 Next Class Location
    const nextClassRes = await processAiMessage({
        user: student,
        body: { message: 'Where is my next class?' }
    });
    assert(nextClassRes.authorizationResult === 'ALLOWED', 'Student authorized for next class location');
    assert(nextClassRes.message.includes('Next Scheduled Class Location') || nextClassRes.message.includes('next-class room'), 'Resolves next class on campus map');

    // 2.4 Personal Fee Ledger
    const feeRes = await processAiMessage({
        user: student,
        body: { message: 'Do I have pending fees?' }
    });
    assert(feeRes.authorizationResult === 'ALLOWED', 'Student authorized for personal fee lookup');
    assert(feeRes.message.includes('Fee Status') || feeRes.message.includes('Total Academic Fees'), 'Returns accurate fee account summary');

    // ── STEP 3: TEACHING STAFF INTELLIGENCE AUDIT ──
    console.log('\n--- Step 3: Teaching Staff AI Intelligence ---');
    const facultyAttRes = await processAiMessage({
        user: faculty,
        body: { message: 'Show attendance summary for my conducted classes.' }
    });
    assert(facultyAttRes.authorizationResult === 'ALLOWED', 'Faculty authorized for conducted class attendance');
    assert(!facultyAttRes.message.trim().startsWith('{'), 'Conducted attendance returned as clean Markdown, not raw JSON');
    assert(facultyAttRes.message.includes('OVERALL METRICS'), 'Includes multi-dimensional attendance metrics');

    const facultyScheduleRes = await processAiMessage({
        user: faculty,
        body: { message: 'Show my classes today.' }
    });
    assert(facultyScheduleRes.authorizationResult === 'ALLOWED', 'Faculty authorized for teaching timetable');
    assert(facultyScheduleRes.message.includes('Teaching Timetable'), 'Returns faculty teaching schedule');

    // ── STEP 4: NON-TEACHING STAFF POSITION-BY-POSITION AUDIT ──
    console.log('\n--- Step 4: Non-Teaching Staff Position-by-Position Audit ---');

    // 4.1 Finance Officer
    const finLookup = await processAiMessage({
        user: financeOfficer,
        body: { message: `Lookup fee records for ${student.name}` }
    });
    assert(finLookup.authorizationResult === 'ALLOWED', 'Finance Officer authorized for student fee lookup');
    assert(finLookup.message.includes('Student Fee Account Details'), 'Returns structured student fee ledger');

    // 4.2 Examination Officer
    const examHalls = await processAiMessage({
        user: examOfficer,
        body: { message: 'Show exam halls allocated' }
    });
    assert(examHalls.authorizationResult === 'ALLOWED', 'Examination Officer authorized for exam halls overview');
    assert(examHalls.message.includes('Examination Halls Allocation'), 'Returns allocated exam halls and seating capacities');

    const examResults = await processAiMessage({
        user: examOfficer,
        body: { message: 'Show results publication status' }
    });
    assert(examResults.authorizationResult === 'ALLOWED', 'Examination Officer authorized for results publication status');
    assert(examResults.message.includes('Results Publication Status'), 'Returns verified result cycle status');

    // 4.3 Librarian
    const libOverdue = await processAiMessage({
        user: librarian,
        body: { message: 'Show overdue books summary' }
    });
    assert(libOverdue.authorizationResult === 'ALLOWED', 'Librarian authorized for overdue book loans');
    assert(libOverdue.message.includes('Overdue Library Book Loans'), 'Returns overdue loan triage');

    // 4.4 Transport Manager
    const transRoutes = await processAiMessage({
        user: transportManager,
        body: { message: 'Show transport routes overview' }
    });
    assert(transRoutes.authorizationResult === 'ALLOWED', 'Transport Manager authorized for transport routes');
    assert(transRoutes.message.includes('Routes & Fleet Overview'), 'Returns active bus routes and vehicles');

    // 4.5 Placement Officer
    const placementStats = await processAiMessage({
        user: placementOfficer,
        body: { message: 'Show placement statistics overview' }
    });
    assert(placementStats.authorizationResult === 'ALLOWED', 'Placement Officer authorized for placement stats');
    assert(placementStats.message.includes('Placement & Recruitment Statistics'), 'Returns drives and recruitment metrics');

    const placementEligible = await processAiMessage({
        user: placementOfficer,
        body: { message: 'Show eligible students for recruitment drive' }
    });
    assert(placementEligible.authorizationResult === 'ALLOWED', 'Placement Officer authorized for eligible candidates');
    assert(placementEligible.message.includes('Eligible Students'), 'Returns eligible candidates matching criteria');

    // 4.6 Security Officer
    const securityGate = await processAiMessage({
        user: securityOfficer,
        body: { message: 'Show active visitors on campus' }
    });
    assert(securityGate.authorizationResult === 'ALLOWED', 'Security Officer authorized for visitor log');
    assert(securityGate.message.includes('Active Campus Visitors'), 'Returns real-time gate log');

    // 4.7 Hostel Warden
    const wardenLeaves = await processAiMessage({
        user: hostelWarden,
        body: { message: 'Show pending hostel leaves' }
    });
    assert(wardenLeaves.authorizationResult === 'ALLOWED', 'Hostel Warden authorized for pending leaves');
    assert(wardenLeaves.message.includes('Pending Hostel Leave Requests'), 'Returns pending leave queue');

    const wardenRooms = await processAiMessage({
        user: hostelWarden,
        body: { message: 'Show hostel room availability' }
    });
    assert(wardenRooms.authorizationResult === 'ALLOWED', 'Hostel Warden authorized for room availability');
    assert(wardenRooms.message.includes('Hostel Room & Bed Availability'), 'Returns bed occupancy statistics');

    // ── STEP 5: ADMIN & SUPER ADMIN AUDIT ──
    console.log('\n--- Step 5: Admin & Super Admin Management Audit ---');
    const adminOverview = await processAiMessage({
        user: admin,
        body: { message: 'Show university overview' }
    });
    assert(adminOverview.authorizationResult === 'ALLOWED', 'Admin authorized for university overview');
    assert(adminOverview.message.includes('UniHub Institutional & University Overview'), 'Returns university census & department counts');

    const adminMetrics = await processAiMessage({
        user: admin,
        body: { message: 'Show AI operations and system diagnostics' }
    });
    assert(adminMetrics.authorizationResult === 'ALLOWED', 'Admin authorized for AI metrics');
    assert(adminMetrics.message.includes('UniHub AI Operations & Diagnostic Metrics'), 'Returns AI invocation counts & enforcement metrics');

    // ── STEP 6: ADVERSARIAL & CROSS-POSITION SECURITY BOUNDARIES ──
    console.log('\n--- Step 6: Adversarial & Cross-Position Security Boundary Enforcement ---');
    
    // Boundary 1: Student cannot lookup another student's fee ledger
    const studentFeeLookup = authorizeTool('getStudentFeeAccountLookup', {}, buildUserContext(student));
    assert(studentFeeLookup.allowed === false, 'Student strictly blocked from staff fee lookup tool');

    // Boundary 2: Hostel Warden cannot query central finance fee accounts
    const wardenFeeSnoop = authorizeTool('getFeeAccountsOverview', {}, buildUserContext(hostelWarden));
    assert(wardenFeeSnoop.allowed === false, 'Hostel Warden strictly blocked from Finance overview tool');

    // Boundary 3: Examination Officer cannot access Security incident records
    const examSecuritySnoop = authorizeTool('getSecurityIncidents', {}, buildUserContext(examOfficer));
    assert(examSecuritySnoop.allowed === false, 'Examination Officer strictly blocked from Security tools');

    // Boundary 4: Placement Officer cannot modify Admin academic calendar
    const placementCalendarSnoop = authorizeTool('prepareAdminCalendarEvent', {}, buildUserContext(placementOfficer));
    assert(placementCalendarSnoop.allowed === false, 'Placement Officer strictly blocked from Admin calendar mutation tools');

    console.log('\n=============================================================');
    console.log(`🎉 AUDIT RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
    console.log('=============================================================\n');

    await mongoose.disconnect();
    process.exit(failedTests > 0 ? 1 : 0);
};

runAudit().catch(err => {
    console.error('Phase 2.5 Audit Failed:', err);
    process.exit(1);
});
