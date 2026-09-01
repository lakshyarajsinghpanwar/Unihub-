/**
 * Comprehensive Automated Test Suite: Next-Gen UniHub AI Operations Agent
 * 
 * Tests:
 * 1. Admin Campus Facility Creation with Parul University boundary validation
 * 2. Boundary validation rejection for coordinates outside Parul University
 * 3. Academic Calendar Event Creation from natural language
 * 4. Finance Officer Targeted Fee Reminders dispatch
 * 5. Librarian Overdue Loans queries
 * 6. Transport Manager Pending Requests queries
 * 7. Security Officer Security Alert Broadcast
 * 8. User Campus Location Contribution & Admin Approval Lifecycle
 * 9. Structured Safe AI Memory persistence & retrieval
 * 10. Super Admin AI Governance & Feedback Metrics
 * 11. Strict Server-Side Security Boundaries across roles
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const CampusLocation = require('../models/CampusLocation');
const AcademicEvent = require('../models/AcademicEvent');
const StudentFee = require('../models/StudentFee');
const Notification = require('../models/Notification');
const SecurityAlert = require('../models/SecurityAlert');
const AiMemory = require('../models/AiMemory');
const AiAuditLog = require('../models/AiAuditLog');
const { processAiMessage, executeConfirmedAction, classifyIntent } = require('../services/aiGatewayService');
const { buildUserContext, authorizeTool } = require('../services/aiAuthCheck');
const { validateCampusCoordinates } = require('../utils/campusBoundary');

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
    console.log('🤖 UNIHUB — NEXT-GEN OPERATIONS AGENT TEST SUITE');
    console.log('=============================================================\n');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.\n');

    // 1. Fetch multi-role test users
    const adminUser = await User.findOne({ role: 'admin' });
    const studentUser = await User.findOne({ role: 'student' });
    const financeUser = await User.findOne({ role: 'staff', staffPosition: 'Finance Officer' }) || adminUser;
    const librarianUser = await User.findOne({ role: 'staff', staffPosition: 'Librarian' }) || adminUser;
    const transportUser = await User.findOne({ role: 'staff', staffPosition: 'Transport Manager' }) || adminUser;
    const securityUser = await User.findOne({ role: 'staff', staffPosition: 'Security Officer' }) || adminUser;

    const adminContext = buildUserContext(adminUser);
    const studentContext = buildUserContext(studentUser);

    // ── SECTION 1: PARUL UNIVERSITY CAMPUS BOUNDARY VALIDATION ──
    console.log('--- Step 1: Parul University Campus Boundary Validation ---');
    const validCoord = validateCampusCoordinates(22.2887, 73.3634); // Parul main campus center
    assert(validCoord.isInside === true, 'Parul Campus Center is recognized as inside campus boundary');
    assert(validCoord.campusName.includes('Parul University'), 'Returns correct institutional campus name');

    const invalidCoord = validateCampusCoordinates(19.0760, 72.8777); // Mumbai
    assert(invalidCoord.isInside === false, 'Off-campus coordinates (Mumbai) are rejected');
    assert(invalidCoord.reason.includes('outside the Parul University campus boundary'), 'Provides boundary rejection reason');

    // ── SECTION 2: ADMIN CAMPUS FACILITY CREATION ──
    console.log('\n--- Step 2: Admin Campus Facility Creation Operations ---');
    const resFacility = await processAiMessage({
        user: adminUser,
        body: { message: 'Create a new campus facility called Student Stationery Shop in Parul campus.' }
    });

    assert(resFacility.intent === 'action_request', 'Facility creation intent detected');
    assert(resFacility.preparedAction !== null, 'Action confirmation card prepared');
    assert(resFacility.preparedAction.actionType === 'CREATE_CAMPUS_LOCATION', 'Action type is CREATE_CAMPUS_LOCATION');
    assert(resFacility.preparedAction.summary.name.includes('Student Stationery Shop'), 'Facility name parsed accurately');

    // Execute Confirmed Facility Creation
    const execFacility = await executeConfirmedAction({
        user: adminUser,
        body: {
            actionType: 'CREATE_CAMPUS_LOCATION',
            params: {
                name: 'Student Stationery Shop Test',
                category: 'Stationery',
                latitude: 22.2890,
                longitude: 73.3640,
                buildingName: 'Student Activity Center'
            }
        }
    });

    assert(execFacility.success === true, 'Admin official campus facility created in database');
    const createdLoc = await CampusLocation.findById(execFacility.locationId);
    assert(createdLoc.verificationStatus === 'Approved', 'Admin-created facility is immediately Approved & Published');
    assert(createdLoc.source === 'ADMIN', 'Source marked as official ADMIN');

    // ── SECTION 3: ADMIN ACADEMIC CALENDAR EVENT CREATION ──
    console.log('\n--- Step 3: Admin Academic Calendar Event Operations ---');
    const resCalendar = await processAiMessage({
        user: adminUser,
        body: { message: 'Add an academic calendar event for fee payment deadline on 15 September 2026.' }
    });

    assert(resCalendar.intent === 'action_request', 'Calendar event intent detected');
    assert(resCalendar.preparedAction !== null, 'Calendar action prepared');
    assert(resCalendar.preparedAction.actionType === 'CREATE_CALENDAR_EVENT', 'Action type is CREATE_CALENDAR_EVENT');

    // Execute Confirmed Calendar Event
    const execCalendar = await executeConfirmedAction({
        user: adminUser,
        body: {
            actionType: 'CREATE_CALENDAR_EVENT',
            params: resCalendar.preparedAction.summary
        }
    });

    assert(execCalendar.success === true, 'Academic calendar event created successfully');
    const createdEvent = await AcademicEvent.findById(execCalendar.eventId);
    assert(createdEvent.isPublished === true, 'Event marked as Published in database');
    assert(/fee payment deadline/i.test(createdEvent.title), 'Event title matches request');

    // ── SECTION 4: FINANCE OFFICER TARGETED FEE REMINDERS ──
    console.log('\n--- Step 4: Finance Officer Targeted Fee Reminders ---');
    const resFinance = await processAiMessage({
        user: financeUser,
        body: { message: 'Send a fee reminder to students whose fees are overdue.' }
    });

    assert(resFinance.intent === 'action_request', 'Fee reminder intent detected');
    assert(resFinance.preparedAction !== null, 'Fee reminder action prepared');
    assert(resFinance.preparedAction.actionType === 'SEND_FEE_REMINDERS', 'Action type is SEND_FEE_REMINDERS');

    const execFinance = await executeConfirmedAction({
        user: financeUser,
        body: {
            actionType: 'SEND_FEE_REMINDERS',
            params: {}
        }
    });
    assert(execFinance.success === true, 'Fee reminders dispatched via UniHub notification system');

    // ── SECTION 5: LIBRARIAN OVERDUE LOANS ──
    console.log('\n--- Step 5: Librarian Overdue Loans Query ---');
    const resLib = await processAiMessage({
        user: librarianUser,
        body: { message: 'Show me books overdue by more than 7 days.' }
    });
    assert(resLib.authorizationResult === 'ALLOWED', 'Librarian authorized to query overdue book loans');
    assert(resLib.message.includes('Overdue Library Book Loans'), 'Formatted overdue book loans returned');

    // ── SECTION 6: TRANSPORT MANAGER PENDING REQUESTS ──
    console.log('\n--- Step 6: Transport Manager Pending Requests ---');
    const resTransport = await processAiMessage({
        user: transportUser,
        body: { message: 'Show today\'s pending transport requests.' }
    });
    assert(resTransport.authorizationResult === 'ALLOWED', 'Transport Manager authorized to query pending requests');
    assert(resTransport.message.includes('Pending Transport Pass Requests'), 'Formatted transport requests returned');

    // ── SECTION 7: SECURITY OFFICER SECURITY ALERT ──
    console.log('\n--- Step 7: Security Officer Security Alert Operations ---');
    const resSec = await processAiMessage({
        user: securityUser,
        body: { message: 'Alert security staff about a reported gate incident.' }
    });
    assert(resSec.intent === 'action_request', 'Security alert intent recognized');
    assert(resSec.preparedAction !== null, 'Security alert confirmation prepared');
    assert(resSec.preparedAction.actionType === 'PUBLISH_SECURITY_ALERT', 'Action type is PUBLISH_SECURITY_ALERT');

    // ── SECTION 8: USER CAMPUS LOCATION CONTRIBUTION & ADMIN REVIEW ──
    console.log('\n--- Step 8: User Campus Location Suggestion & Admin Approval ---');
    const resUserSuggest = await processAiMessage({
        user: studentUser,
        body: { message: 'I am in Sardar Bhawan A. Add this hostel to the map.' }
    });
    assert(resUserSuggest.intent === 'action_request', 'Student suggestion intent recognized');
    assert(resUserSuggest.preparedAction.actionType === 'SUGGEST_CAMPUS_LOCATION', 'Action type is SUGGEST_CAMPUS_LOCATION');

    const execUserSuggest = await executeConfirmedAction({
        user: studentUser,
        body: {
            actionType: 'SUGGEST_CAMPUS_LOCATION',
            params: {
                name: 'Sardar Bhawan A Contribution Test',
                category: 'Hostel',
                latitude: 22.2887,
                longitude: 73.3634
            }
        }
    });
    assert(execUserSuggest.success === true, 'Student location suggestion stored in database');
    const contribLoc = await CampusLocation.findById(execUserSuggest.suggestionId);
    assert(contribLoc.verificationStatus === 'Pending', 'Student suggestion initialized as Pending');
    assert(contribLoc.source === 'User Contribution', 'Source is User Contribution');

    // Admin reviews pending contributions
    const resAdminReview = await processAiMessage({
        user: adminUser,
        body: { message: 'Show pending location contributions from users.' }
    });
    assert(resAdminReview.message.includes('Pending Campus Location Contributions'), 'Admin receives pending contributions queue');

    // Admin approves contribution
    const execApprove = await executeConfirmedAction({
        user: adminUser,
        body: {
            actionType: 'APPROVE_LOCATION_CONTRIBUTION',
            params: { locationId: contribLoc._id.toString() }
        }
    });
    assert(execApprove.success === true, 'Admin approved location contribution');
    const approvedLoc = await CampusLocation.findById(contribLoc._id);
    assert(approvedLoc.verificationStatus === 'Approved', 'Location status transitioned to Approved');

    // ── SECTION 9: STRUCTURED AI MEMORY & PREFERENCES ──
    console.log('\n--- Step 9: Structured AI Memory & Preferences ---');
    const resMemory = await processAiMessage({
        user: adminUser,
        body: { message: 'Always give me short explanations first.' }
    });
    assert(resMemory.message.includes('saved in UniHub AI memory'), 'AI preference saved in structured memory');

    const memRecord = await AiMemory.findOne({ userId: adminUser._id, preferenceKey: 'interaction_style' });
    assert(memRecord !== null, 'Memory document persisted in MongoDB');
    assert(memRecord.isSensitive === false, 'Non-sensitive preference flag verified');

    // ── SECTION 10: SUPER ADMIN AI GOVERNANCE METRICS ──
    console.log('\n--- Step 10: Super Admin AI Governance Metrics ---');
    const resMetrics = await processAiMessage({
        user: adminUser,
        body: { message: 'Show AI management metrics and diagnostic statistics.' }
    });
    assert(resMetrics.message.includes('UniHub AI Operations & Diagnostic Metrics'), 'AI Operations Metrics rendered');
    assert(resMetrics.message.includes('Total AI Invocations'), 'Audit invocation counts included');

    // ── SECTION 11: SECURITY BOUNDARIES & ROLE ISOLATION ──
    console.log('\n--- Step 11: Server-Side Security Boundaries ---');
    const studentBlockedFromFacility = authorizeTool('prepareAdminCampusLocation', {}, studentContext);
    assert(studentBlockedFromFacility.allowed === false, 'Student blocked from Admin facility creation tool');

    const studentBlockedFromCalendar = authorizeTool('prepareAdminCalendarEvent', {}, studentContext);
    assert(studentBlockedFromCalendar.allowed === false, 'Student blocked from Admin calendar event tool');

    const adminBlockedFromPersonalStudentTool = authorizeTool('getMyAttendance', {}, adminContext);
    assert(adminBlockedFromPersonalStudentTool.allowed === false, 'Admin blocked from student-only personal tools');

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
