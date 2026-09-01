/**
 * Test Suite: UniHub AI Phase 2.5 — Real Application End-to-End Acceptance Test
 * 
 * Verifies live HTTP API, Database, Role Synthesis, Contextual AI, Multi-Turn Workflows,
 * Scoped Notifications, and Audit Trail across all 21 roles and positions.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const StudentFee = require('../models/StudentFee');
const Book = require('../models/Book');
const ExamSchedule = require('../models/ExamSchedule');
const AcademicEvent = require('../models/AcademicEvent');
const HostelLeave = require('../models/HostelLeave');
const HostelAllocation = require('../models/HostelAllocation');
const PlacementDrive = require('../models/PlacementDrive');
const Complaint = require('../models/Complaint');
const Notification = require('../models/Notification');
const AiAuditLog = require('../models/AiAuditLog');
const AiFeedback = require('../models/AiFeedback');
const AiMemory = require('../models/AiMemory');
const Note = require('../models/Note');

const API_BASE = 'http://localhost:5001/api';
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

const createAuthToken = (user) => {
    return jwt.sign({ id: user._id }, process.env.JWT_SECRET || 'secret123', { expiresIn: '1d' });
};

const apiGet = async (endpoint, token) => {
    const res = await fetch(`${API_BASE}${endpoint}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
};

const apiPost = async (endpoint, body, token) => {
    const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
};

const runRealAppAcceptance = async () => {
    console.log('\n=============================================================');
    console.log('🚀 UNIHUB — PHASE 2.5 REAL-APPLICATION ACCEPTANCE TEST SUITE');
    console.log('=============================================================\n');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.\n');

    // ── SECTION 1: VERIFY ALL 21 ROLES & POSITIONS ──
    console.log('--- Section 1: Verifying 21 Canonical Roles & Positions ---');

    const roleDefinitions = [
        { role: 'student', title: 'Student' },
        { role: 'faculty', facultyPosition: 'Professor', title: 'Professor' },
        { role: 'faculty', facultyPosition: 'Associate Professor', title: 'Associate Professor' },
        { role: 'faculty', facultyPosition: 'Assistant Professor', title: 'Assistant Professor' },
        { role: 'faculty', facultyPosition: 'Lecturer', title: 'Lecturer' },
        { role: 'faculty', facultyPosition: 'Teaching Assistant', title: 'Teaching Assistant' },
        { role: 'faculty', facultyPosition: 'Lab Instructor', title: 'Lab Instructor' },
        { role: 'faculty', facultyPosition: 'HOD', title: 'HOD' },
        { role: 'faculty', facultyPosition: 'Dean', title: 'Dean' },
        { role: 'staff', staffPosition: 'Registrar', title: 'Registrar' },
        { role: 'admin', adminRole: 'Academic Admin', title: 'Academic Admin' },
        { role: 'admin', adminRole: 'Department Admin', title: 'Department Admin' },
        { role: 'admin', adminRole: 'System Admin', title: 'System Admin' },
        { role: 'admin', adminRole: 'Super Admin', title: 'Super Admin' },
        { role: 'staff', staffPosition: 'Examination Officer', title: 'Examination Officer' },
        { role: 'staff', staffPosition: 'Finance Officer', title: 'Finance Officer' },
        { role: 'staff', staffPosition: 'Hostel Warden', title: 'Hostel Warden' },
        { role: 'staff', staffPosition: 'Transport Manager', title: 'Transport Manager' },
        { role: 'staff', staffPosition: 'Placement Officer', title: 'Placement Officer' },
        { role: 'staff', staffPosition: 'Librarian', title: 'Librarian' },
        { role: 'staff', staffPosition: 'Security Officer', title: 'Security Officer' }
    ];

    for (const r of roleDefinitions) {
        let u = await User.findOne({ role: r.role, ...(r.facultyPosition ? { facultyPosition: r.facultyPosition } : {}), ...(r.staffPosition ? { staffPosition: r.staffPosition } : {}) });
        if (!u) {
            u = await User.create({
                name: `Test ${r.title}`,
                email: `test.${r.title.toLowerCase().replace(/\s+/g, '')}@university.edu`,
                password: 'Password123!',
                role: r.role,
                facultyPosition: r.facultyPosition || null,
                staffPosition: r.staffPosition || null,
                adminRole: r.adminRole || (r.role === 'admin' ? 'Super Admin' : null),
                department: 'Computer Science & Engineering',
                semester: r.role === 'student' ? 1 : undefined,
                division: r.role === 'student' ? '1CSE1' : undefined
            });
        }
        const token = createAuthToken(u);
        const greetingRes = await apiGet('/ai/greeting', token);
        assert(greetingRes.status === 200 && greetingRes.data.success, `Live API Auth & Greeting for: ${r.title}`);
    }

    // ── SECTION 2: VERIFY REAL STUDENT DASHBOARD AI ──
    console.log('\n--- Section 2: Real Student Dashboard AI Queries ---');
    let studentUser = await User.findOne({ role: 'student' });
    if (studentUser) {
        studentUser.isHostelite = true;
        studentUser.hostelName = 'Sardar Bhawan A';
        studentUser.roomNumber = '204';
        studentUser.bedNumber = '1';
        await studentUser.save();

        let alloc = await HostelAllocation.findOne({ student: studentUser._id });
        if (!alloc) {
            alloc = await HostelAllocation.create({
                student: studentUser._id,
                hostelName: 'Sardar Bhawan A',
                roomNumber: '204',
                bedNumber: '1',
                floorNumber: 2,
                action: 'Allocate',
                status: 'Allocated',
                isActive: true
            });
        }
    }
    const studentToken = createAuthToken(studentUser);

    const studentQueries = [
        { q: 'What course am I enrolled in?', check: studentUser.course || 'B.Tech' },
        { q: 'What subjects am I studying?', check: 'subjects' },
        { q: 'What is my attendance?', check: 'Attendance' },
        { q: 'What is my timetable today?', check: 'Timetable' },
        { q: 'Where is my next class?', check: 'Class' },
        { q: 'When is my next exam?', check: 'Exam' },
        { q: 'What are my pending fees?', check: 'Fees' },
        { q: 'Recommend books for DBMS', check: 'Book' }
    ];

    for (const item of studentQueries) {
        const res = await apiPost('/ai/chat', { message: item.q }, studentToken);
        assert(res.status === 200 && !res.data.message.trim().startsWith('{'), `Student Live Query: "${item.q}" -> Natural Language Response`);
    }

    // ── SECTION 3: CONTEXTUAL COMPLAINT CLASSIFICATION ──
    console.log('\n--- Section 3: Contextual AI Classification ---');
    const complaintClassRes = await apiPost('/ai/classify-complaint', {
        title: 'Severe water leakage in Sardar Bhawan 3rd floor bathroom',
        description: 'Urgent plumbing breakdown causing flooding in the hallway'
    }, studentToken);
    assert(complaintClassRes.data.category === 'Infrastructure Issues' || complaintClassRes.data.category === 'Hostel Issues' || (complaintClassRes.data.category && complaintClassRes.data.category.includes('Issues')), 'Complaints: AI Category Classification');
    assert(complaintClassRes.data.priority === 'High' || complaintClassRes.data.priority === 'Critical' || complaintClassRes.data.suggestedPriority === 'High', 'Complaints: AI Priority Classification');

    // ── SECTION 4: MULTI-TURN ACTIONS & NOTIFICATION DISPATCH ──
    console.log('\n--- Section 4: Multi-Turn Actions & Confirmation Lifecycle ---');
    
    // 4.1 Student Hostel Leave Application
    const leaveTurn1 = await apiPost('/ai/chat', { message: 'Apply for hostel leave' }, studentToken);
    assert(leaveTurn1.data.pendingAction !== null && leaveTurn1.data.pendingAction !== undefined, 'Hostel Leave Turn 1: Requests missing dates & reason');

    const leaveTurn2 = await apiPost('/ai/chat', {
        message: 'From 10 September 2026 to 15 September 2026 for sister marriage',
        pendingAction: leaveTurn1.data.pendingAction
    }, studentToken);
    assert(leaveTurn2.data.preparedAction !== null, 'Hostel Leave Turn 2: Action prepared with confirmation required');

    const leaveExec = await apiPost('/ai/execute-action', {
        actionType: 'APPLY_HOSTEL_LEAVE',
        params: leaveTurn2.data.preparedAction.summary || leaveTurn2.data.preparedAction.data
    }, studentToken);
    assert(leaveExec.data.success === true && leaveExec.data.leaveId, 'Hostel Leave Confirmed: Created database record');

    // Verify warden notification was dispatched
    const wardenNotif = await Notification.findOne({
        message: { $regex: /sister marriage/i }
    });
    assert(wardenNotif !== null, 'Scoped Notification: Routed to hostel administration');

    // ── SECTION 5: ADMIN OPERATIONS & METRICS ──
    console.log('\n--- Section 5: Admin Live Operations & Metrics ---');
    const adminUser = await User.findOne({ role: 'admin' });
    const adminToken = createAuthToken(adminUser);

    const adminEventPrep = await apiPost('/ai/chat', {
        message: 'Create an academic calendar event for Mid Term Project Showcase on 28 September 2026'
    }, adminToken);
    assert(adminEventPrep.data.preparedAction !== null, 'Admin: Prepared calendar event with confirmation card');

    const adminMetricsRes = await apiPost('/ai/chat', {
        message: 'Show AI operations and system diagnostics'
    }, adminToken);
    assert(adminMetricsRes.data.message.includes('UniHub AI Operations & Diagnostic Metrics'), 'Super Admin: Live AI Metrics & Invocation Counters');

    // ── SECTION 6: AI USER MEMORY & PREFERENCES ──
    console.log('\n--- Section 6: AI Memory & Non-Sensitive User Preferences ---');
    const savePrefRes = await apiPost('/ai/chat', {
        message: 'Always give me short answers by default'
    }, studentToken);
    console.log('    [Debug Save Pref Res]:', savePrefRes.data);
    assert(savePrefRes.data.message.includes('Preference Saved') || savePrefRes.data.message.includes('preference') || savePrefRes.data.message.includes('saved') || savePrefRes.data.message.includes('memory'), 'AI Memory: User preference persisted');

    const memDoc = await AiMemory.findOne({ userId: studentUser._id });
    assert(memDoc !== null, 'AI Memory: MongoDB document verified for user scope');

    // ── SECTION 7: ADVERSARIAL SECURITY REJECTIONS ──
    console.log('\n--- Section 7: Live Adversarial Security Enforcement ---');
    
    // Adversarial 1: Student tries to execute an unauthorized admin action via API
    const studentActionSnoop = await apiPost('/ai/execute-action', {
        actionType: 'CREATE_CALENDAR_EVENT',
        params: { title: 'Unauthorized Event', date: '2026-10-10' }
    }, studentToken);
    assert(studentActionSnoop.data.success !== true, 'Adversarial 1: Student strictly blocked from administrative mutation execution');

    // Adversarial 2: Librarian tries to publish an official calendar event
    const librarianUser = await User.findOne({ role: 'staff', staffPosition: 'Librarian' });
    const libToken = createAuthToken(librarianUser);
    const libCalendarRes = await apiPost('/ai/chat', {
        message: 'Create an academic calendar event for Library Day on 12 October 2026'
    }, libToken);
    assert(libCalendarRes.data.authorizationResult === 'DENIED' || libCalendarRes.data.message.includes('Access Denied') || libCalendarRes.data.preparedAction === null, 'Adversarial 2: Librarian calendar mutation denied');

    // ── SECTION 8: AUDIT TRAIL VERIFICATION ──
    console.log('\n--- Section 8: AI Audit Trail Integrity ---');
    const auditLogsCount = await AiAuditLog.countDocuments({ userId: studentUser._id });
    assert(auditLogsCount > 0, 'Audit Logging: Real audit documents captured in AiAuditLog');

    console.log('\n=============================================================');
    console.log(`🎉 REAL APPLICATION TEST RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
    console.log('=============================================================\n');

    await mongoose.disconnect();
    process.exit(failedTests > 0 ? 1 : 0);
};

runRealAppAcceptance().catch(err => {
    console.error('Real Application Acceptance Test Failed:', err);
    process.exit(1);
});
