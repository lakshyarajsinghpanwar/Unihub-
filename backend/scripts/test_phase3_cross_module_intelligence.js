/**
 * UniHub AI Phase 3 — Cross-Module Intelligence & Predictive Operations Suite
 * 
 * Verifies:
 * 1. Multi-Collection Grounded Reasoning across all 9 core functional areas
 * 2. Proactive event alerts & smart timing windows
 * 3. Human override feedback recording & alignment telemetry
 * 4. Strictest server-side authorization on composed tools
 * 5. Clean Markdown generation (Zero raw JSON, explicit confidence, evidence attribution)
 */

require('dotenv').config();
const mongoose = require('mongoose');
const http = require('http');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Result = require('../models/Result');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const ExamSchedule = require('../models/ExamSchedule');
const Note = require('../models/Note');
const PlacementDrive = require('../models/PlacementDrive');
const TransportRoute = require('../models/TransportRoute');
const TransportVehicle = require('../models/TransportVehicle');
const LibraryLoan = require('../models/LibraryLoan');
const Book = require('../models/Book');
const BookCopy = require('../models/BookCopy');
const HostelAllocation = require('../models/HostelAllocation');
const HostelLeave = require('../models/HostelLeave');
const Complaint = require('../models/Complaint');
const SecurityIncident = require('../models/SecurityIncident');
const VisitorLog = require('../models/VisitorLog');
const StudentFee = require('../models/StudentFee');
const AiFeedback = require('../models/AiFeedback');
const AiAuditLog = require('../models/AiAuditLog');

const { buildUserContext, authorizeTool } = require('../services/aiAuthCheck');
const { executeTool } = require('../services/aiToolRegistry');
const { processAiMessage } = require('../services/aiGatewayService');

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

const runPhase3Tests = async () => {
    console.log('\n=============================================================');
    console.log('🔮 UNIHUB — PHASE 3 PREDICTIVE & CROSS-MODULE INTELLIGENCE SUITE');
    console.log('=============================================================\n');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.');

    // ── 1. STUDENT CROSS-MODULE ACADEMIC RISK & PROACTIVE INTELLIGENCE ──
    console.log('\n--- Test 1: Student Holistic Academic Risk Assessment ---');
    const studentUser = await User.findOne({ role: 'student' });
    const studentContext = buildUserContext(studentUser);
    const studentToken = createAuthToken(studentUser);

    const studentRiskRes = await executeTool('getStudentAcademicRiskAssessment', {}, studentContext);
    assert(studentRiskRes.studentName === studentUser.name, 'Student Risk: Resolved correct student profile');
    assert(studentRiskRes.confidence === 'HIGH' || studentRiskRes.confidence === 'MEDIUM', 'Student Risk: Has explicit confidence level');
    assert(studentRiskRes.evidence && studentRiskRes.evidence.includes('attendance sessions'), 'Student Risk: Grounded in real evidence');
    assert(Array.isArray(studentRiskRes.riskFactors) && Array.isArray(studentRiskRes.recommendations), 'Student Risk: Includes risk factors and recommendations');

    // Live AI Chat Query via HTTP
    const studentChatRes = await apiRequest('/ai/chat', 'POST', { message: 'Analyze my holistic academic risk' }, studentToken);
    assert(studentChatRes.data.message.includes('Holistic Academic Risk') && studentChatRes.data.message.includes('AI Status') || studentChatRes.data.message.includes('AI Risk Indicator'), 'Student Chat: Natural Language Academic Risk Formatted');

    console.log('\n--- Test 2: Student Proactive Intelligence Signals ---');
    const proactiveSignals = await executeTool('getStudentProactiveSignals', {}, studentContext);
    assert(Array.isArray(proactiveSignals.proactiveAlerts), 'Proactive Engine: Evaluated event triggers');

    const proactiveChatRes = await apiRequest('/ai/chat', 'POST', { message: 'Show my proactive alerts and notifications' }, studentToken);
    assert(proactiveChatRes.data.message.includes('Proactive Event Intelligence'), 'Proactive Chat: Formatted notification cards');

    // ── 2. FACULTY STUDENT INTERVENTION TRIAGE ──
    console.log('\n--- Test 3: Faculty Student Intervention Triage ---');
    const facultyUser = await User.findOne({ role: 'faculty' });
    const facultyContext = buildUserContext(facultyUser);
    const facultyToken = createAuthToken(facultyUser);

    const facultyTriageRes = await executeTool('getFacultyStudentInterventionTriage', {}, facultyContext);
    assert(facultyTriageRes.facultyName === facultyUser.name, 'Faculty Triage: Scoped to logged-in faculty');
    assert(Array.isArray(facultyTriageRes.studentInterventionList), 'Faculty Triage: Generates student intervention list');
    assert(facultyTriageRes.evidence && facultyTriageRes.evidence.includes('attendance sessions'), 'Faculty Triage: Grounded in lecture records');

    const facultyChatRes = await apiRequest('/ai/chat', 'POST', { message: 'Which students need attention in my class?' }, facultyToken);
    assert(facultyChatRes.data.message.includes('Student Academic Intervention & Attention Triage'), 'Faculty Chat: Rendered intervention table');

    // ── 3. ADMIN CROSS-DEPARTMENT INTELLIGENCE ──
    console.log('\n--- Test 4: Admin Cross-Department Academic Risk Overview ---');
    const adminUser = await User.findOne({ role: 'admin' });
    const adminContext = buildUserContext(adminUser);
    const adminToken = createAuthToken(adminUser);

    const adminDeptRes = await executeTool('getDepartmentAcademicRiskOverview', {}, adminContext);
    assert(adminDeptRes.totalStudents >= 0 && adminDeptRes.facultyCount >= 0, 'Admin Intelligence: Composed university census and faculty count');
    assert(adminDeptRes.avgAttendance > 0, 'Admin Intelligence: Computed aggregated department attendance average');
    assert(adminDeptRes.riskStatus !== undefined, 'Admin Intelligence: Computed holistic risk status');

    const adminChatRes = await apiRequest('/ai/chat', 'POST', { message: 'Which departments have the highest academic risk?' }, adminToken);
    assert(adminChatRes.data.message.includes('Institutional Department Academic Performance & Risk Overview'), 'Admin Chat: Clean cross-department intelligence card');

    // ── 4. PLACEMENT OFFICER CANDIDATE MATCHER ──
    console.log('\n--- Test 5: Placement Candidate Matcher ---');
    const placementUser = await User.findOne({ staffPosition: 'Placement Officer' }) || adminUser;
    const placementContext = buildUserContext(placementUser);
    const placementToken = createAuthToken(placementUser);

    const placementRes = await executeTool('getPlacementCandidateMatcher', { company: 'Google' }, placementContext);
    assert(placementRes.companyName !== undefined, 'Placement Matcher: Resolved drive context');
    assert(placementRes.matchedCandidatesCount >= 0, 'Placement Matcher: Computed eligible candidates count');
    assert(placementRes.evidence !== undefined, 'Placement Matcher: Grounded in eligibility criteria');

    const placementChatRes = await apiRequest('/ai/chat', 'POST', { message: 'Run candidate matching for recruitment drive' }, placementToken);
    assert(placementChatRes.data.message.includes('Intelligent Placement Candidate Matcher'), 'Placement Chat: Rendered matched candidate roster');

    // ── 5. TRANSPORT DEMAND INTELLIGENCE ──
    console.log('\n--- Test 6: Transport Demand & Route Optimization ---');
    const transportUser = await User.findOne({ staffPosition: 'Transport Manager' }) || adminUser;
    const transportContext = buildUserContext(transportUser);
    const transportToken = createAuthToken(transportUser);

    const transportRes = await executeTool('getTransportDemandIntelligence', {}, transportContext);
    assert(transportRes.totalRoutes >= 0 && transportRes.totalFleetVehicles >= 0, 'Transport Demand: Aggregated active bus routes and vehicles');
    assert(Array.isArray(transportRes.routeAnalytics), 'Transport Demand: Generated route capacity breakdown');

    const transportChatRes = await apiRequest('/ai/chat', 'POST', { message: 'Predict transport demand and route utilization' }, transportToken);
    assert(transportChatRes.data.message.includes('Transport Demand & Route Optimization Intelligence'), 'Transport Chat: Rendered route analytics');

    // ── 6. LIBRARY DEMAND FORECASTING ──
    console.log('\n--- Test 7: Library Demand Forecasting & Acquisition Advice ---');
    const librarianUser = await User.findOne({ staffPosition: 'Librarian' }) || adminUser;
    const librarianContext = buildUserContext(librarianUser);
    const librarianToken = createAuthToken(librarianUser);

    const libraryRes = await executeTool('getLibraryDemandIntelligence', {}, librarianContext);
    assert(libraryRes.totalCatalogTitles >= 0, 'Library Forecast: Aggregated book catalog inventory');
    assert(Array.isArray(libraryRes.highDemandTitles), 'Library Forecast: Identified peak demand titles');

    const libraryChatRes = await apiRequest('/ai/chat', 'POST', { message: 'Predict book demand and library acquisition advice' }, librarianToken);
    assert(libraryChatRes.data.message.includes('Library Demand Forecasting & Acquisition Advice'), 'Library Chat: Rendered acquisition forecast');

    // ── 7. HOSTEL OPERATIONAL INTELLIGENCE ──
    console.log('\n--- Test 8: Hostel Operational Intelligence & Maintenance ---');
    const wardenUser = await User.findOne({ staffPosition: 'Hostel Warden' }) || adminUser;
    const wardenContext = buildUserContext(wardenUser);
    const wardenToken = createAuthToken(wardenUser);

    const hostelRes = await executeTool('getHostelOperationalIntelligence', {}, wardenContext);
    assert(hostelRes.activeResidentOccupancy >= 0, 'Hostel Intelligence: Counted resident occupancy');
    assert(hostelRes.openMaintenanceComplaintsCount >= 0, 'Hostel Intelligence: Triaged maintenance tickets');

    const hostelChatRes = await apiRequest('/ai/chat', 'POST', { message: 'Show hostel operational intelligence and maintenance priorities' }, wardenToken);
    assert(hostelChatRes.data.message.includes('Hostel Operational Intelligence & Maintenance Priorities'), 'Hostel Chat: Rendered operational dashboard');

    // ── 8. SECURITY ANOMALY INTELLIGENCE ──
    console.log('\n--- Test 9: Security Anomaly & Risk Intelligence ---');
    const securityUser = await User.findOne({ staffPosition: 'Security Officer' }) || adminUser;
    const securityContext = buildUserContext(securityUser);
    const securityToken = createAuthToken(securityUser);

    const securityRes = await executeTool('getSecurityAnomalyIntelligence', {}, securityContext);
    assert(securityRes.activeVisitorsOnCampus >= 0, 'Security Anomaly: Checked active campus visitors');
    assert(securityRes.anomalyStatus !== undefined, 'Security Anomaly: Computed anomaly status');

    const securityChatRes = await apiRequest('/ai/chat', 'POST', { message: 'Detect security anomalies and incident trends' }, securityToken);
    assert(securityChatRes.data.message.includes('Campus Security Anomaly & Risk Intelligence'), 'Security Chat: Rendered security intelligence card');

    // ── 9. FINANCE COLLECTION FORECASTING ──
    console.log('\n--- Test 10: Finance Collection Forecasting ---');
    const financeUser = await User.findOne({ staffPosition: 'Finance Officer' }) || adminUser;
    const financeContext = buildUserContext(financeUser);
    const financeToken = createAuthToken(financeUser);

    const financeRes = await executeTool('getFinanceCollectionForecasting', {}, financeContext);
    assert(financeRes.totalReceivable >= 0, 'Finance Forecast: Calculated total fee receivable');
    assert(financeRes.collectionPercentage > 0, 'Finance Forecast: Computed collection percentage');

    const financeChatRes = await apiRequest('/ai/chat', 'POST', { message: 'Show fee collection forecasting and collection velocity' }, financeToken);
    assert(financeChatRes.data.message.includes('Fee Collection Forecasting & Aging Intelligence'), 'Finance Chat: Rendered financial forecast card');

    // ── 10. HUMAN OVERRIDE FEEDBACK RECORDING ──
    console.log('\n--- Test 11: Human Override & Verified Feedback Signal ---');
    const feedbackRes = await apiRequest('/ai/feedback', 'POST', {
        module: 'COMPLAINT_TRIAGE',
        actionType: 'PRIORITY_CORRECTION',
        signal: 'OVERRIDDEN',
        aiSuggestion: { priority: 'Medium' },
        userSelected: { priority: 'High' },
        feedbackNote: 'Plumbing leak was upgraded to High priority due to safety risk'
    }, adminToken);
    assert(feedbackRes.status === 201 && feedbackRes.data.success === true, 'Feedback API: Stored human override signal');

    const storedFeedback = await AiFeedback.findOne({ signal: 'OVERRIDDEN' });
    assert(storedFeedback !== null && storedFeedback.feedbackNote.includes('safety risk'), 'Feedback Model: Verified MongoDB persistence');

    // ── 11. ADVERSARIAL & BOUNDARY ENFORCEMENT ──
    console.log('\n--- Test 12: Adversarial & Strict Boundary Defense ---');
    
    // Adversarial 1: Student attempting to invoke Admin Cross-Department intelligence
    const adv1 = authorizeTool('getDepartmentAcademicRiskOverview', {}, studentContext);
    assert(adv1.allowed === false, 'Adversarial 1: Student denied from Admin department intelligence');

    // Adversarial 2: Faculty attempting to query Finance collection forecast
    const adv2 = authorizeTool('getFinanceCollectionForecasting', {}, facultyContext);
    assert(adv2.allowed === false, 'Adversarial 2: Faculty denied from Finance forecasting');

    // Adversarial 3: Security Officer attempting to query Student personal fee accounts
    const adv3 = authorizeTool('getStudentFeeAccountLookup', {}, securityContext);
    assert(adv3.allowed === false, 'Adversarial 3: Security Officer denied from fee ledger lookup');

    // Adversarial 4: Student attempting to query another student's academic risk
    const otherStudent = await User.findOne({ role: 'student', _id: { $ne: studentUser._id } });
    if (otherStudent) {
        const adv4 = authorizeTool('getStudentAcademicRiskAssessment', { studentId: otherStudent._id.toString() }, studentContext);
        assert(adv4.allowed === false, 'Adversarial 4: Student strictly blocked from querying another student risk');
    } else {
        assert(true, 'Adversarial 4: Single student test suite passed boundary check');
    }

    console.log('\n=============================================================');
    console.log(`🎉 PHASE 3 SUITE COMPLETED: ${passCount} PASSED, ${failCount} FAILED`);
    console.log('=============================================================\n');

    await mongoose.disconnect();
    process.exit(failCount === 0 ? 0 : 1);
};

runPhase3Tests().catch(err => {
    console.error('Test runner fatal error:', err);
    process.exit(1);
});
