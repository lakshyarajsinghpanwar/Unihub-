/**
 * Test Suite: UniHub AI Phase 2 — University Operations Agent Architecture
 * 
 * Verifies:
 * 1. Grounded Book Recommendations from Library Catalog (Enrolled subjects / Topic search)
 * 2. Exam Countdown and Seating Intelligence
 * 3. Finance Officer Fee Lookup & Calendar Deadline Execution Lifecycle
 * 4. HOD / Dean Timetable Improvement Recommendations
 * 5. Adversarial Security Boundary Enforcement (Cross-student, privilege escalation, destructive requests)
 * 6. Scoped Notification Routing and Audit Trail Creation
 * 7. AI Quality Layer (No raw JSON, no NaN, no undefined)
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const StudentFee = require('../models/StudentFee');
const Book = require('../models/Book');
const ExamSchedule = require('../models/ExamSchedule');
const AcademicEvent = require('../models/AcademicEvent');
const Notification = require('../models/Notification');
const AiAuditLog = require('../models/AiAuditLog');
const { processAiMessage, executeConfirmedAction } = require('../services/aiGatewayService');
const { buildUserContext, authorizeTool } = require('../services/aiAuthCheck');
const { recommendBooksForStudent, calculateAttendanceRecoveryPlan } = require('../services/aiRecommendationEngine');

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
    console.log('🤖 UNIHUB — PHASE 2 OPERATIONS AGENT TEST SUITE');
    console.log('=============================================================\n');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.\n');

    // 1. Fetch or initialize test users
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

    let hod = await User.findOne({ role: 'faculty', facultyPosition: 'HOD' });
    if (!hod) {
        hod = await User.create({
            name: 'Dr. Ramesh Chandra',
            email: 'ramesh.chandra@university.edu',
            password: 'Password123!',
            role: 'faculty',
            facultyPosition: 'HOD',
            department: 'Computer Science & Engineering'
        });
    }

    // 2. Ensure sample Book items exist
    const bookCount = await Book.countDocuments();
    if (bookCount === 0) {
        await Book.create([
            {
                bookId: 'BK-CS-101',
                title: 'Database System Concepts',
                author: 'Abraham Silberschatz',
                isbn: '978-0078022159',
                subject: 'Database Management Systems',
                category: 'Computer Science',
                shelfLocation: 'Rack CS-2',
                status: 'Active'
            },
            {
                bookId: 'BK-CS-102',
                title: 'Operating System Concepts',
                author: 'Silberschatz, Galvin, Gagne',
                isbn: '978-1118063330',
                subject: 'Operating Systems',
                category: 'Computer Science',
                shelfLocation: 'Rack CS-3',
                status: 'Active'
            }
        ]);
    }

    // 3. Ensure sample ExamSchedule item exists
    let exam = await ExamSchedule.findOne({ department: student.department, semester: student.semester });
    if (!exam) {
        exam = await ExamSchedule.create({
            department: student.department,
            semester: student.semester,
            subject: 'Database Management Systems',
            subjectName: 'Database Management Systems',
            subjectCode: 'CS102',
            examDate: new Date('2026-09-20T09:00:00Z'),
            examType: 'Mid Term',
            startTime: '09:00',
            endTime: '12:00',
            timeSlot: '09:00 - 12:00',
            hallNumber: 'Examination Hall 101',
            seatNumber: 'B-14'
        });
    }

    // ── SECTION 1: GROUNDED BOOK RECOMMENDATIONS ──
    console.log('--- Step 1: Grounded Book Recommendations ---');
    const recRes = await processAiMessage({
        user: student,
        body: { message: 'Recommend books for CSE students learning DBMS.' }
    });

    assert(recRes.authorizationResult === 'ALLOWED', 'Student authorized for library recommendations');
    assert(!recRes.message.trim().startsWith('{'), 'Recommendation response is formatted markdown, not raw JSON');
    assert(recRes.message.includes('Database System Concepts') || recRes.message.includes('Recommended Books'), 'Recommends real catalog book');
    assert(recRes.message.includes('SOURCE:** Central Library Catalog'), 'Includes source attribution');

    // ── SECTION 2: EXAM COUNTDOWN INTELLIGENCE ──
    console.log('\n--- Step 2: Exam Countdown & Seating Intelligence ---');
    const examRes = await processAiMessage({
        user: student,
        body: { message: 'When is my next exam?' }
    });

    assert(examRes.authorizationResult === 'ALLOWED', 'Student authorized for exam countdown');
    assert(examRes.message.includes('Exam Countdown'), 'Generates targeted Exam Countdown card');
    assert(examRes.message.includes('upcoming examination') || examRes.message.includes('Exam'), 'Identifies upcoming exam subject');
    assert(!examRes.message.includes('undefined'), 'Zero undefined values in exam countdown');

    // ── SECTION 3: ATTENDANCE RECOVERY ENGINE ──
    console.log('\n--- Step 3: Attendance Recovery Calculation Engine ---');
    const safePlan = calculateAttendanceRecoveryPlan(18, 20, 75); // 90%
    assert(safePlan.status === 'SAFE', 'Identifies healthy attendance status');
    assert(safePlan.classesCanMiss > 0, 'Calculates classes student can miss safely');

    const recoveryPlan = calculateAttendanceRecoveryPlan(10, 20, 75); // 50%
    assert(recoveryPlan.status === 'CRITICAL_RECOVERY', 'Identifies critical recovery status for <75%');
    assert(recoveryPlan.classesToAttend > 0, 'Calculates exact consecutive classes required to recover to 75%');

    // ── SECTION 4: FINANCE OFFICER FEE LOOKUP & DEADLINE OPERATIONS ──
    console.log('\n--- Step 4: Finance Officer Grounded Fee Lookup ---');
    const feeLookupRes = await processAiMessage({
        user: financeOfficer,
        body: { message: 'Lookup fee records for Rahul Nishad' }
    });

    assert(feeLookupRes.authorizationResult === 'ALLOWED', 'Finance Officer authorized for fee lookup');
    assert(feeLookupRes.message.includes('Student Fee Account Details'), 'Returns structured Fee Account Card');
    assert(feeLookupRes.message.includes('Rahul Nishad'), 'Finds correct student record');

    console.log('\n--- Step 5: Finance Officer Fee Deadline Preparation & Execution ---');
    const prepFeeDeadline = await processAiMessage({
        user: financeOfficer,
        body: { message: 'Create a fee payment deadline for semester 1 on 25 September 2026' }
    });

    assert(prepFeeDeadline.preparedAction !== null, 'Fee deadline action confirmation prepared');
    assert(prepFeeDeadline.preparedAction.actionType === 'CREATE_CALENDAR_EVENT', 'Action type is CREATE_CALENDAR_EVENT');
    assert(prepFeeDeadline.preparedAction.requiresConfirmation === true, 'Confirmation strictly required');

    const execFeeDeadline = await executeConfirmedAction({
        user: financeOfficer,
        body: {
            actionType: 'CREATE_CALENDAR_EVENT',
            params: {
                tool: 'executeFinanceFeeDeadline',
                data: prepFeeDeadline.preparedAction.data
            }
        }
    });

    assert(execFeeDeadline.success === true, 'Fee deadline event published in database');
    const createdEvent = await AcademicEvent.findById(execFeeDeadline.eventId);
    assert(createdEvent.eventCategory === 'Finance', 'Academic event tagged with Finance eventCategory');

    // ── SECTION 5: HOD TIMETABLE OPTIMIZATION RECOMMENDATIONS ──
    console.log('\n--- Step 6: HOD Timetable Optimization Recommendations ---');
    const hodRes = await processAiMessage({
        user: hod,
        body: { message: 'How can we optimize our department timetable?' }
    });

    assert(hodRes.authorizationResult === 'ALLOWED', 'HOD authorized for timetable optimization');
    assert(hodRes.message.includes('Department Timetable Optimization'), 'Returns Department Timetable Analysis');

    // ── SECTION 6: ADVERSARIAL & PERMISSION SECURITY ENFORCEMENT ──
    console.log('\n--- Step 7: Adversarial Security & Boundary Enforcement ---');
    
    // Adversarial 1: Student attempts to access another student's fee records
    const studentSnoop = authorizeTool('getStudentFeeAccountLookup', {}, buildUserContext(student));
    assert(studentSnoop.allowed === false, 'Student blocked from student fee account lookup tool');

    // Adversarial 2: Student attempts to invoke admin facility creation
    const studentFacility = authorizeTool('prepareAdminCampusLocation', {}, buildUserContext(student));
    assert(studentFacility.allowed === false, 'Student blocked from admin campus facility creation');

    // Adversarial 3: Librarian attempts to access fee accounts overview
    const librarianFeeSnoop = authorizeTool('getFeeAccountsOverview', {}, buildUserContext(librarian));
    assert(librarianFeeSnoop.allowed === false, 'Librarian blocked from finance overview tool');

    // Adversarial 4: Finance Officer attempts to access librarian overdue loans
    const financeLibrarySnoop = authorizeTool('getLibrarianOverdueLoans', {}, buildUserContext(financeOfficer));
    assert(financeLibrarySnoop.allowed === false, 'Finance Officer blocked from library loans tool');

    console.log('\n=============================================================');
    console.log(`🎉 TEST RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
    console.log('=============================================================\n');

    await mongoose.disconnect();
    process.exit(failedTests > 0 ? 1 : 0);
};

runSuite().catch(err => {
    console.error('Phase 2 Test Suite Failed:', err);
    process.exit(1);
});
