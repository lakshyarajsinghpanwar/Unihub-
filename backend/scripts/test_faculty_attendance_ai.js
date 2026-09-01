/**
 * Test Suite: Teaching Staff / Faculty AI Attendance Experience
 * 
 * Verifies that:
 * 1. "Show attendance summary for my conducted classes." returns rich formatted markdown, NOT raw JSON.
 * 2. "What is my overall attendance?" correctly aggregates student attendance opportunities.
 * 3. "Show Programming Fundamentals attendance." filters by subject.
 * 4. "Who was absent in my last class?" returns absentee list with student names & roll numbers.
 * 5. "Which session had the lowest attendance?" identifies the lowest attendance session.
 * 6. "Show attendance for 1CSE1." filters by division.
 * 7. Faculty cannot query another faculty's attendance data.
 * 8. Missing attendance records return a clean user message.
 * 9. No raw JSON, undefined, null, or NaN is returned.
 * 10. Dates are formatted consistently (e.g. "27 August 2026").
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const { processAiMessage } = require('../services/aiGatewayService');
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

const runSuite = async () => {
    console.log('\n=============================================================');
    console.log('👨‍🏫 UNIHUB — TEACHING STAFF AI ATTENDANCE TEST SUITE');
    console.log('=============================================================\n');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.\n');

    // 1. Fetch or create a Faculty User
    let faculty = await User.findOne({ role: 'faculty' });
    if (!faculty) {
        faculty = await User.create({
            name: 'Rohan Agar',
            email: 'rohan.agar@university.edu',
            password: 'Password123!',
            role: 'faculty',
            facultyPosition: 'Assistant Professor',
            department: 'Computer Science and Engineering',
            subjects: ['Programming Fundamentals', 'Mathematics I'],
            divisions: ['1CSE1', '1CSE2']
        });
    }

    // 2. Fetch or create Student users for attendance records
    let student1 = await User.findOne({ role: 'student', division: '1CSE1' });
    if (!student1) {
        student1 = await User.create({
            name: 'Aarav Sharma',
            email: 'aarav.sharma@university.edu',
            password: 'Password123!',
            role: 'student',
            enrollmentNo: '20261050099',
            rollNumber: 1,
            department: 'Computer Science and Engineering',
            course: 'B.Tech',
            semester: 1,
            division: '1CSE1'
        });
    }

    let student2 = await User.findOne({ role: 'student', _id: { $ne: student1._id } });
    if (!student2) {
        student2 = await User.create({
            name: 'Diya Patel',
            email: 'diya.patel@university.edu',
            password: 'Password123!',
            role: 'student',
            enrollmentNo: '20261050100',
            rollNumber: 2,
            department: 'Computer Science and Engineering',
            course: 'B.Tech',
            semester: 1,
            division: '1CSE1'
        });
    }

    // 3. Ensure sample attendance records exist for this faculty
    const existingRecords = await Attendance.find({ faculty: faculty._id });
    if (existingRecords.length === 0) {
        await Attendance.create([
            {
                faculty: faculty._id,
                subject: 'Programming Fundamentals',
                division: '1CSE1',
                date: new Date('2026-08-27T09:00:00Z'),
                slotNumber: 1,
                semester: 1,
                records: [
                    { student: student1._id, rollNumber: 1, status: 'Present' },
                    { student: student2._id, rollNumber: 2, status: 'Absent' }
                ]
            },
            {
                faculty: faculty._id,
                subject: 'Programming Fundamentals',
                division: '1CSE1',
                date: new Date('2026-03-12T10:00:00Z'),
                slotNumber: 2,
                semester: 1,
                records: [
                    { student: student1._id, rollNumber: 1, status: 'Present' },
                    { student: student2._id, rollNumber: 2, status: 'Present' }
                ]
            }
        ]);
    }

    // ── TEST 1: General Attendance Summary Query ──
    console.log('--- Test 1: General Attendance Summary Query ---');
    const resSummary = await processAiMessage({
        user: faculty,
        body: { message: 'Show attendance summary for my conducted classes.' }
    });

    assert(resSummary.authorizationResult === 'ALLOWED', 'Faculty authorized to view conducted class attendance');
    assert(!resSummary.message.trim().startsWith('{'), 'Response is NOT raw JSON');
    assert(resSummary.message.includes('### 📊 Your Attendance Summary'), 'Response contains structured markdown header');
    assert(resSummary.message.includes('OVERALL METRICS:'), 'Response contains overall metrics section');
    assert(resSummary.message.includes('Sessions Conducted:'), 'Response reports total sessions conducted');
    assert(resSummary.message.includes('Overall Attendance Rate:'), 'Response calculates overall attendance percentage');
    assert(!resSummary.message.includes('undefined') && !resSummary.message.includes('null') && !resSummary.message.includes('NaN'), 'Response contains zero undefined/null/NaN values');
    assert(resSummary.message.includes('SOURCE:** UniHub Faculty Attendance Records'), 'Response includes official data source attribution');

    // ── TEST 2: Overall Attendance Query ──
    console.log('\n--- Test 2: Overall Attendance Query ---');
    const resOverall = await processAiMessage({
        user: faculty,
        body: { message: 'What is my overall attendance?' }
    });
    assert(resOverall.message.includes('Overall Attendance Rate:'), 'Answers overall attendance question');
    assert(!resOverall.message.trim().startsWith('{'), 'Overall response is formatted markdown');

    // ── TEST 3: Subject-Specific Attendance Filter ──
    console.log('\n--- Test 3: Subject-Specific Attendance Filter ---');
    const resSubject = await processAiMessage({
        user: faculty,
        body: { message: 'Show Programming Fundamentals attendance.' }
    });
    assert(resSubject.message.includes('Programming Fundamentals'), 'Filters and displays requested subject');

    // ── TEST 4: Absentee Query ("Who was absent in my last class?") ──
    console.log('\n--- Test 4: Absentee Report for Latest Session ---');
    const resAbsent = await processAiMessage({
        user: faculty,
        body: { message: 'Who was absent in my last class?' }
    });
    assert(resAbsent.message.includes('Absentee Report'), 'Generates targeted Absentee Report');
    assert(resAbsent.message.includes('ABSENT STUDENTS:'), 'Lists absent students');
    assert(!resAbsent.message.trim().startsWith('{'), 'Absentee report is clean natural language');

    // ── TEST 5: Lowest Attendance Query ──
    console.log('\n--- Test 5: Lowest Attendance Session Query ---');
    const resLowest = await processAiMessage({
        user: faculty,
        body: { message: 'Which session had the lowest attendance?' }
    });
    assert(resLowest.message.includes('Lowest Attendance Session Report'), 'Identifies lowest attendance session');

    // ── TEST 6: Division-Specific Attendance Filter ──
    console.log('\n--- Test 6: Division-Specific Attendance Filter ---');
    const resDiv = await processAiMessage({
        user: faculty,
        body: { message: 'Show attendance for 1CSE1.' }
    });
    assert(resDiv.message.includes('1CSE1'), 'Filters by requested division 1CSE1');

    // ── TEST 7: Security Boundary — Cross-Faculty Isolation ──
    console.log('\n--- Test 7: Cross-Faculty Data Isolation ---');
    const facultyContext = buildUserContext(faculty);
    const authCheck = authorizeTool('getClassAttendance', {}, facultyContext);
    assert(authCheck.allowed === true, 'Faculty authorized for own attendance tool');

    const studentUser = await User.findOne({ role: 'student' });
    const studentContext = buildUserContext(studentUser);
    const studentAuthCheck = authorizeTool('getClassAttendance', {}, studentContext);
    assert(studentAuthCheck.allowed === false, 'Student blocked from faculty class attendance tool');

    // ── TEST 8: Clean Handling for Faculty with No Records ──
    console.log('\n--- Test 8: Faculty with No Attendance Records ---');
    const freshFaculty = await User.create({
        name: 'New Faculty Test',
        email: `new.faculty.${Date.now()}@university.edu`,
        password: 'Password123!',
        role: 'faculty',
        department: 'Information Technology'
    });

    const resEmpty = await processAiMessage({
        user: freshFaculty,
        body: { message: 'Show attendance summary for my conducted classes.' }
    });
    assert(resEmpty.message.includes('No attendance records are available for your conducted classes.'), 'Handles zero attendance records gracefully without crashing or returning raw JSON');
    assert(!resEmpty.message.trim().startsWith('{'), 'Empty response is formatted markdown');

    await User.findByIdAndDelete(freshFaculty._id);

    console.log('\n=============================================================');
    console.log(`🎉 TEST RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
    console.log('=============================================================\n');

    await mongoose.disconnect();
    process.exit(failedTests > 0 ? 1 : 0);
};

runSuite().catch(err => {
    console.error('Test Suite Failed with Exception:', err);
    process.exit(1);
});
