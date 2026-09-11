/**
 * Comprehensive Test Suite for Student AI Assistant Natural-Language Understanding,
 * Short-Code Interpretation & Date Ambiguity Fixes
 */

require('dotenv').config({ path: 'backend/.env' });
const mongoose = require('mongoose');
const { processAiMessage } = require('../services/aiGatewayService');
const User = require('../models/User');

let passed = 0;
let failed = 0;

const assert = (condition, testName, details = '') => {
    if (condition) {
        console.log(`  ✅ PASS: ${testName}`);
        passed++;
    } else {
        console.error(`  ❌ FAIL: ${testName}${details ? ` -> ${details}` : ''}`);
        failed++;
    }
};

const runNLTests = async () => {
    console.log('Connecting to UniHub MongoDB...');
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected\n');

    // Authenticated Student: Janvi Gupta
    const student = await User.findOne({ enrollmentNo: '20261050003' }) || await User.findOne({ role: 'student' });
    if (!student) {
        throw new Error('Test student Janvi Gupta not found in database');
    }

    console.log(`📋 Testing with Student: ${student.name} (${student.enrollmentNo}) | Role: ${student.role}\n`);

    // =========================================================================
    // SECTION 1: Campus Navigation Shorthand, Single Letters & Hinglish
    // =========================================================================
    console.log('--- SECTION 1: Campus Navigation Natural-Language Understanding ---');

    const navCases = [
        { query: "L to D route", desc: "L to D route" },
        { query: "L-D route", desc: "L-D route" },
        { query: "L to D", desc: "L to D" },
        { query: "route L D", desc: "route L D" },
        { query: "how to go L to D", desc: "how to go L to D" },
        { query: "L block to D block", desc: "L block to D block" },
        { query: "take me from L to D", desc: "take me from L to D" },
        { query: "D se L ka route", desc: "D se L ka route (Hinglish)", expOrigin: 'D', expDest: 'L' },
        { query: "L se D kaise jana", desc: "L se D kaise jana (Hinglish)" },
        { query: "L to library route", desc: "L to library route" },
        { query: "hostel to cafeteria", desc: "hostel to cafeteria" },
        { query: "D block to library", desc: "D block to library" },
        { query: "main gate to L block", desc: "main gate to L block" },
        { query: "my hostel to D block", desc: "my hostel to D block" }
    ];

    for (const nc of navCases) {
        const res = await processAiMessage({
            user: student,
            body: { message: nc.query }
        });
        assert(res.intent === 'campus_navigation', `${nc.desc}: Classified as campus_navigation`);
        assert(res.navigationRoute !== null && res.navigationRoute !== undefined, `${nc.desc}: Generated navigationRoute payload`);
        assert(
            res.message.includes('official campus locations') || res.message.includes('Campus Map'),
            `${nc.desc}: Resolved official campus locations and provided map prompt`
        );
    }

    // =========================================================================
    // SECTION 2: Short-Code & Student Abbreviation Interpretation
    // =========================================================================
    console.log('\n--- SECTION 2: Short-Code & Student Abbreviation Interpretation ---');

    const shortCodes = [
        { query: "acad cal", expectedTool: "getAcademicCalendarEvents", expectedIntent: "institutional_query", desc: "acad cal -> Academic Calendar" },
        { query: "my att", expectedIntent: "personal_data", desc: "my att -> Attendance" },
        { query: "fees pending", expectedIntent: "personal_data", desc: "fees pending -> Pending fees" },
        { query: "next exam", expectedIntent: "personal_data", desc: "next exam -> Exam schedule" },
        { query: "today classes", expectedIntent: "personal_data", desc: "today classes -> Timetable" },
        { query: "library books", expectedIntent: "personal_data", desc: "library books -> Library loans" },
        { query: "doc pending", expectedIntent: "personal_data", desc: "doc pending -> Verification status" },
        { query: "Can you tell me how much I attended?", expectedIntent: "personal_data", desc: "Conversational: how much I attended" },
        { query: "What do I have tomorrow?", expectedIntent: "personal_data", desc: "Conversational: what do I have tomorrow" }
    ];

    for (const sc of shortCodes) {
        const res = await processAiMessage({
            user: student,
            body: { message: sc.query }
        });
        assert(res.intent === sc.expectedIntent, `${sc.desc}: Intent is ${sc.expectedIntent}`);
        assert(res.message && res.message.length > 20, `${sc.desc}: Returned substantive response`);
    }

    // =========================================================================
    // SECTION 3: Structured Date Interpretation & Zero Month/Year Assumptions
    // =========================================================================
    console.log('\n--- SECTION 3: Date Ambiguity & Zero Month/Year Guessing ---');

    // Test 3.1: "9 to 10 personal" must NOT guess September 2026; must ask for month/year
    const resAmbiguous = await processAiMessage({
        user: student,
        body: { message: "9 to 10 personal" }
    });
    assert(resAmbiguous.intent === 'action_request', 'Ambiguous dates: Intent is action_request');
    assert(resAmbiguous.preparedAction === null, 'Ambiguous dates: Does NOT prepare or execute action');
    assert(
        resAmbiguous.message.includes('9th to the 10th') && resAmbiguous.message.includes('personal'),
        'Ambiguous dates: Acknowledges 9th-10th days and personal reason'
    );
    assert(
        resAmbiguous.message.includes('Which month and year should I use') || resAmbiguous.message.includes('DD/MM/YYYY'),
        'Ambiguous dates: Explicitly asks for month and year without guessing'
    );
    assert(
        resAmbiguous.pendingAction !== null && resAmbiguous.pendingAction.missingFields?.includes('month and year'),
        'Ambiguous dates: Saves pendingAction session state with missing month and year'
    );

    // Test 3.2: Continuation Turn — Student provides "September 2026."
    const resContinuation = await processAiMessage({
        user: student,
        body: {
            message: "September 2026.",
            pendingAction: resAmbiguous.pendingAction
        }
    });
    assert(resContinuation.intent === 'action_request', 'Continuation: Intent is action_request');
    assert(resContinuation.preparedAction !== null, 'Continuation: Prepares action confirmation widget');
    assert(
        resContinuation.preparedAction.summary.fromDateFormatted.includes('9 September 2026') &&
        resContinuation.preparedAction.summary.toDateFormatted.includes('10 September 2026'),
        'Continuation: Accurately constructed 9-10 September 2026 from context'
    );
    assert(
        resContinuation.preparedAction.summary.reason.toLowerCase() === 'personal',
        'Continuation: Preserved drafted personal reason'
    );

    // =========================================================================
    // SECTION 4: Past Date and Range Validation
    // =========================================================================
    console.log('\n--- SECTION 4: Past Date and Range Validation ---');

    // Test 4.1: Dates in the past (e.g. 5 to 6 September 2026 when today is 8 September 2026)
    const resPast = await processAiMessage({
        user: student,
        body: { message: "5 to 6 September 2026 personal" }
    });
    assert(resPast.preparedAction === null, 'Past Dates: Does NOT prepare action');
    assert(
        resPast.message.includes('Those dates have already passed') || resPast.message.includes('past'),
        'Past Dates: Warns that dates have already passed'
    );

    // Test 4.2: Inverted date range (start date after end date)
    const resInverted = await processAiMessage({
        user: student,
        body: { message: "10 to 9 September 2026 personal" }
    });
    assert(resInverted.preparedAction === null, 'Inverted Range: Does NOT prepare action');
    assert(
        resInverted.message.includes('start date cannot be after the end date') || resInverted.message.includes('invalid'),
        'Inverted Range: Warns that start date cannot be after end date'
    );

    // Test 4.3: Valid future explicit range (9 to 10 September 2026)
    const resFuture = await processAiMessage({
        user: student,
        body: { message: "9 to 10 September 2026 personal" }
    });
    assert(resFuture.preparedAction !== null, 'Valid Future: Prepares confirmation action');
    assert(resFuture.preparedAction.summary.reason.toLowerCase() === 'personal', 'Valid Future: Captures reason');

    // Test 4.4: Relative date range ("tomorrow to Friday")
    const resRelative = await processAiMessage({
        user: student,
        body: { message: "tomorrow to Friday family function" }
    });
    assert(resRelative.preparedAction !== null, 'Relative Dates: Resolves and prepares confirmation action');
    assert(
        resRelative.preparedAction.summary.reason.toLowerCase().includes('family function'),
        'Relative Dates: Captures family function reason'
    );

    console.log(`\n======================================================`);
    console.log(`FINAL RESULTS: ${passed} PASSED | ${failed} FAILED`);
    console.log(`======================================================\n`);

    if (failed > 0) {
        process.exit(1);
    }
    process.exit(0);
};

runNLTests().catch(err => {
    console.error('Fatal error during test run:', err);
    process.exit(1);
});
