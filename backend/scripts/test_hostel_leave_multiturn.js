/**
 * Test Suite for UniHub AI Hostel Leave Conversation State & Multi-Turn Continuation
 */
const mongoose = require('mongoose');
const User = require('../models/User');
const HostelAllocation = require('../models/HostelAllocation');
const HostelLeave = require('../models/HostelLeave');
const Notification = require('../models/Notification');
const { processAiMessage, executeConfirmedAction } = require('../services/aiGatewayService');
require('dotenv').config();

const runTests = async () => {
    console.log('\n============================================================');
    console.log('🧪 UNIHUB AI MULTI-TURN HOSTEL LEAVE CONVERSATION TEST');
    console.log('============================================================\n');

    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unihub');

    // 1. Find Rahul Nishad (Student with Active Hostel Allocation)
    const rahul = await User.findOne({ name: /Rahul Nishad/i, role: 'student' });
    if (!rahul) {
        console.error('❌ Rahul Nishad student user not found in database.');
        process.exit(1);
    }
    console.log(`Found Student: ${rahul.name} (${rahul.enrollmentNo}, Hostelite: ${rahul.isHostelite})`);

    // Find a day scholar student for negative test
    let dayScholar = await User.findOne({ role: 'student', isHostelite: false });
    if (!dayScholar) {
        dayScholar = await User.findOne({ role: 'student', _id: { $ne: rahul._id } });
    }

    let passedCount = 0;
    let failedCount = 0;

    const assert = (condition, testName, details = '') => {
        if (condition) {
            console.log(`  ✅ PASS: ${testName}`);
            passedCount++;
        } else {
            console.error(`  ❌ FAIL: ${testName}`);
            if (details) console.error(`     Details: ${details}`);
            failedCount++;
        }
    };

    // ── TEST 1: 3-Turn Conversation ──────────────────────────────────────────
    console.log('\n--- TEST 1: 3-Turn Conversation (Prompt -> Dates -> Reason) ---');
    {
        // Turn 1: Apply for hostel leave
        const req1 = {
            body: { message: 'Apply for hostel leave' },
            user: rahul
        };
        const res1 = await processAiMessage(req1);
        assert(
            res1.message.includes('To apply for hostel leave') && res1.pendingAction?.tool === 'prepareHostelLeave',
            'Turn 1: AI asks for missing dates & reason and sets pendingAction',
            res1.message
        );

        // Turn 2: User gives dates only "1/09/2026 to 7/09/2026"
        const req2 = {
            body: { 
                message: '1/09/2026 to 7/09/2026',
                pendingAction: res1.pendingAction
            },
            user: rahul
        };
        const res2 = await processAiMessage(req2);
        assert(
            !res2.message.includes('I am your UniHub AI Assistant') && 
            res2.message.includes('1 September 2026') && 
            res2.message.includes('7 September 2026') &&
            res2.message.includes('reason'),
            'Turn 2: AI parses dates, continues hostel leave workflow, does NOT show generic welcome',
            res2.message
        );

        // Turn 3: User gives reason "Family function"
        const req3 = {
            body: {
                message: 'Family function',
                pendingAction: res2.pendingAction
            },
            user: rahul
        };
        const res3 = await processAiMessage(req3);
        assert(
            res3.preparedAction?.isComplete === true &&
            res3.preparedAction?.summary?.reason === 'Family function' &&
            res3.message.includes('Sardar Bhawan') &&
            res3.message.includes('616'),
            'Turn 3: AI prepares complete request with Sardar Bhawan Room 616 and confirmation card',
            res3.message
        );
    }

    // ── TEST 2: 2-Turn Conversation (Dates with prompt -> Reason) ───────────
    console.log('\n--- TEST 2: 2-Turn Conversation (Dates initially -> Reason) ---');
    {
        const req1 = {
            body: { message: 'Apply for hostel leave from 1/09/2026 to 7/09/2026' },
            user: rahul
        };
        const res1 = await processAiMessage(req1);
        assert(
            res1.message.includes('1 September 2026') && res1.message.includes('reason'),
            'Turn 1: AI recognizes dates and prompts only for reason',
            res1.message
        );

        const req2 = {
            body: {
                message: 'Attending elder sister wedding',
                pendingAction: res1.pendingAction
            },
            user: rahul
        };
        const res2 = await processAiMessage(req2);
        assert(
            res2.preparedAction?.isComplete === true &&
            res2.preparedAction?.summary?.reason === 'Attending elder sister wedding',
            'Turn 2: Complete confirmation card prepared',
            res2.message
        );
    }

    // ── TEST 3: One-shot Application ─────────────────────────────────────────
    console.log('\n--- TEST 3: One-shot Complete Application ---');
    {
        const req = {
            body: { message: 'Apply for hostel leave from 1/09/2026 to 7/09/2026 for a family function' },
            user: rahul
        };
        const res = await processAiMessage(req);
        assert(
            res.preparedAction?.isComplete === true &&
            res.preparedAction?.summary?.hostelName === 'Sardar Bhawan' &&
            res.preparedAction?.summary?.roomNumber === '616' &&
            res.preparedAction?.summary?.bedNumber === '2' &&
            res.preparedAction?.summary?.nights === 6,
            'One-shot: Complete request prepared directly with correct allocation metadata',
            res.message
        );
    }

    // ── TEST 4: Execution & Database Record Creation ─────────────────────────
    console.log('\n--- TEST 4: Execute Confirmed Action & Notification ---');
    {
        const reqPrep = {
            body: { message: 'Apply for hostel leave from 1/09/2026 to 7/09/2026 for a family function' },
            user: rahul
        };
        const resPrep = await processAiMessage(reqPrep);

        const reqExec = {
            body: {
                actionType: 'APPLY_HOSTEL_LEAVE',
                params: resPrep.preparedAction.summary
            },
            user: rahul
        };
        const execResult = await executeConfirmedAction(reqExec);
        assert(
            execResult.success === true && !!execResult.leaveId,
            'Execution: HostelLeave record created successfully',
            JSON.stringify(execResult)
        );

        // Verify in DB
        const savedLeave = await HostelLeave.findById(execResult.leaveId);
        assert(
            savedLeave && savedLeave.studentName === rahul.name && savedLeave.status === 'Pending',
            'Database Verification: Real HostelLeave stored with Pending status'
        );

        // Verify Notification
        const notif = await Notification.findOne({
            source: 'hostel',
            message: new RegExp(rahul.name, 'i')
        }).sort({ createdAt: -1 });
        assert(
            !!notif,
            'Notification: Warden notification successfully generated in MongoDB'
        );
    }

    // ── TEST 5: Invalid Date Validation ──────────────────────────────────────
    console.log('\n--- TEST 5: Invalid Date Ordering (to < from) ---');
    {
        const req = {
            body: { message: 'Apply for hostel leave from 7/09/2026 to 1/09/2026 for family function' },
            user: rahul
        };
        const res = await processAiMessage(req);
        assert(
            res.message.includes('End date cannot be before start date') || res.message.includes('Invalid'),
            'Validation: Reject when toDate is before fromDate',
            res.message
        );
    }

    // ── TEST 6: Day Scholar / Inactive Resident Authorization ────────────────
    console.log('\n--- TEST 6: Day Scholar Authorization Check ---');
    if (dayScholar) {
        // Temporarily ensure isHostelite is false
        const origStatus = dayScholar.isHostelite;
        dayScholar.isHostelite = false;
        await dayScholar.save();

        const req = {
            body: { message: 'Apply for hostel leave from 1/09/2026 to 7/09/2026 for family function' },
            user: dayScholar
        };
        const res = await processAiMessage(req);
        assert(
            res.message.includes('Day Scholar') || res.message.includes('only available for hostelite') || res.message.includes('denied') || res.message.includes('No active hostel allocation'),
            'Authorization: Day Scholar correctly rejected from applying for hostel leave',
            res.message
        );

        dayScholar.isHostelite = origStatus;
        await dayScholar.save();
    }

    // ── TEST 7: Multi-turn Date Continuation without reset ──────────────────
    console.log('\n--- TEST 7: User Replies Only "1/09/2026 to 7/09/2026" ---');
    {
        // Start leave
        await processAiMessage({ body: { message: 'Apply for hostel leave' }, user: rahul });
        // Follow up with dates alone
        const res = await processAiMessage({ body: { message: '1/09/2026 to 7/09/2026' }, user: rahul });
        assert(
            !res.message.includes('I am your UniHub AI Assistant') &&
            res.message.includes('1 September 2026') &&
            res.message.includes('reason'),
            'Session Continuation: AI continues multi-turn state without resetting to welcome greeting',
            res.message
        );
    }

    // ── TEST 8: Action Cancellation ──────────────────────────────────────────
    console.log('\n--- TEST 8: User Cancels Pending Request ---');
    {
        await processAiMessage({ body: { message: 'Apply for hostel leave' }, user: rahul });
        const cancelRes = await processAiMessage({ body: { message: 'cancel' }, user: rahul });
        assert(
            cancelRes.message.includes('cancelled') || cancelRes.intent === 'action_cancellation',
            'Cancellation: AI cleanly cancels active action and confirms to student',
            cancelRes.message
        );
    }

    console.log('\n============================================================');
    console.log(`📊 RESULTS: ${passedCount} PASSED / ${failedCount} FAILED`);
    console.log('============================================================\n');

    await mongoose.disconnect();
    process.exit(failedCount > 0 ? 1 : 0);
};

runTests().catch(err => {
    console.error('Test Suite Failed with Exception:', err);
    process.exit(1);
});
