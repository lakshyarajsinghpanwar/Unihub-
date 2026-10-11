/**
 * test_ai_sequential_regression.js
 *
 * Mandatory sequential regression for the UniHub AI Assistant.
 *
 * Verifies, against the LIVE app + database, that each message in the same
 * authenticated conversation is processed independently, that the selected
 * tool matches the requested intent, and that a previous tool result is never
 * reused as the answer to a new, unrelated request.
 *
 * Run from the backend directory:  node scripts/test_ai_sequential_regression.js
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const API = 'http://localhost:5001/api';

let passed = 0;
let failed = 0;
const check = (name, cond, extra = '') => {
    if (cond) { passed++; console.log(`  ✅ [PASS] ${name}${extra ? ` :: ${extra}` : ''}`); }
    else { failed++; console.error(`  ❌ [FAIL] ${name}${extra ? ` :: ${extra}` : ''}`); }
};

const chat = async (message, token) => {
    const res = await fetch(`${API}/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message })
    });
    return { status: res.status, data: await res.json() };
};

const run = async () => {
    console.log('\n=============================================================');
    console.log('🔁 UNIHUB AI — SEQUENTIAL REGRESSION (LIVE APP + DATABASE)');
    console.log('=============================================================\n');

    await mongoose.connect(process.env.MONGO_URI);
    const admin = await User.findOne({ role: 'admin' });
    const student = await User.findOne({ role: 'student' });
    if (!admin || !student) throw new Error('Required admin/student test users not found.');

    const adminToken = jwt.sign({ id: admin._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const studentToken = jwt.sign({ id: student._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    console.log(`Admin: ${admin.name} | Student: ${student.name}\n`);

    const seenRequestIds = new Set();

    // ── Step 1: campus routing ───────────────────────────────────────────────
    console.log('Step 1: "Route from L to D"');
    const s1 = await chat('Route from L to D', adminToken);
    check('selects navigation tool', s1.data.toolUsed === 'getNavigationRoute', s1.data.toolUsed);
    check('returns route data', s1.data.resultKind === 'navigation_route' && !!s1.data.navigationRoute, s1.data.resultKind);
    seenRequestIds.add(s1.data.requestId);

    // ── Step 2: non-teaching staff directory ─────────────────────────────────
    console.log('\nStep 2: "Give me the list of non-teaching staff"');
    const s2 = await chat('Give me the list of non-teaching staff', adminToken);
    check('selects non-teaching staff directory tool', s2.data.toolUsed === 'getAdminNonTeachingStaffDistribution', s2.data.toolUsed);
    check('returns staff directory data', s2.data.resultKind === 'staff_directory');
    check('shows non-teaching staff records', /Non-Teaching Staff/.test(s2.data.message));
    check('does NOT show teaching staff workload', !/Teaching Staff Workload/.test(s2.data.message));
    seenRequestIds.add(s2.data.requestId);

    // ── Step 3: notifications ────────────────────────────────────────────────
    console.log('\nStep 3: "Any new notifications?"');
    const s3 = await chat('Any new notifications?', adminToken);
    check('selects notification tool', s3.data.toolUsed === 'getUserNotifications', s3.data.toolUsed);
    check('returns notification data', s3.data.resultKind === 'notification_list');
    check('shows notifications', /Notifications/.test(s3.data.message));
    seenRequestIds.add(s3.data.requestId);

    // ── Step 4: system configuration (independent of step 3) ─────────────────
    console.log('\nStep 4: "Give me the details of the system configuration"');
    const s4 = await chat('Give me the details of the system configuration', adminToken);
    check('selects system configuration tool', s4.data.toolUsed === 'getSystemConfiguration', s4.data.toolUsed);
    check('returns configuration data', s4.data.resultKind === 'system_configuration');
    check('shows configuration, NOT the previous notification', /System Configuration/.test(s4.data.message) && !/Notification Details/.test(s4.data.message));
    seenRequestIds.add(s4.data.requestId);

    // ── Step 5: non-teaching staff again (independent of step 4) ────────────
    console.log('\nStep 5: "Give me the details of the non-teaching staff members"');
    const s5 = await chat('Give me the details of the non-teaching staff members', adminToken);
    check('selects non-teaching staff directory tool', s5.data.toolUsed === 'getAdminNonTeachingStaffDistribution', s5.data.toolUsed);
    check('shows staff directory, NOT notification/config', /Non-Teaching Staff/.test(s5.data.message) && !/Notification Details|System Configuration/.test(s5.data.message));
    seenRequestIds.add(s5.data.requestId);

    // ── Step 6: follow-up resolves to the STAFF result ───────────────────────
    console.log('\nStep 6: "Show me the details of the first staff member"');
    const s6 = await chat('Show me the details of the first staff member', adminToken);
    check('resolves to staff tool', s6.data.toolUsed === 'getStaffMembersByPosition', s6.data.toolUsed);
    check('returns a staff member profile', /Non-Teaching Staff:/.test(s6.data.message), s6.data.message.slice(0, 70).replace(/\n/g, ' '));
    check('does NOT resolve to notification or route', !/Notification Details|Here's the route/.test(s6.data.message));
    seenRequestIds.add(s6.data.requestId);

    check('every turn produced a unique requestId', seenRequestIds.size === 6 && ![...seenRequestIds].includes(undefined), `${seenRequestIds.size}/6`);

    // ── Rapid consecutive requests must not cross-contaminate ────────────────
    console.log('\nRapid concurrent requests:');
    const [c1, c2, c3] = await Promise.all([
        chat('Give me the details of the system configuration', adminToken),
        chat('Any new notifications?', adminToken),
        chat('Give me the list of non-teaching staff', adminToken)
    ]);
    check('config stays config', c1.data.resultKind === 'system_configuration' && /System Configuration/.test(c1.data.message) && !/Notification Details/.test(c1.data.message));
    check('notification stays notification', c2.data.resultKind === 'notification_list' && /University Notifications/.test(c2.data.message) && !/System Configuration/.test(c2.data.message));
    check('staff stays staff', c3.data.resultKind === 'staff_directory' && /Non-Teaching Staff/.test(c3.data.message) && !/Notification Details/.test(c3.data.message));

    // ── Edge cases ───────────────────────────────────────────────────────────
    console.log('\nEdge cases:');
    const unauth = await chat('Create a building called Secret code SEC99', studentToken);
    check('student building creation denied', unauth.data.authorizationResult === 'DENIED' || /Access Denied/i.test(unauth.data.message));

    const empty = await chat('Who is the Chief Astronaut?', adminToken);
    check('non-existent entity handled gracefully', empty.status === 200 && /Chief Astronaut|No non-teaching staff|not found|couldn't/i.test(empty.data.message));

    const followA = await chat('Any new notifications?', adminToken);
    const followB = await chat('Show me the details of the first one', adminToken);
    check('notification follow-up returns a notification detail', /Notification Details/.test(followB.data.message), followB.data.message.slice(0, 70).replace(/\n/g, ' '));
    check('follow-up detail matches the listed notification', followA.data.message.includes(followB.data.message.match(/\*\*Title:\*\*\s*(.+)/)?.[1]?.trim() || '\u0000'));

    const staffA = await chat('Give me the list of non-teaching staff', adminToken);
    const staffB = await chat('Give me the details of the system configuration', adminToken);
    check('new topic after staff result is not hijacked', staffB.data.resultKind === 'system_configuration');

    await mongoose.disconnect();
    console.log('\n=============================================================');
    console.log(`TOTAL: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
    console.log('=============================================================\n');
    process.exit(failed ? 1 : 0);
};

run().catch(err => { console.error('Fatal test runner error:', err); process.exit(1); });
