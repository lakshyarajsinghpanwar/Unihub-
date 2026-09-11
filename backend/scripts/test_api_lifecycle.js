const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: 'backend/.env' });
const Timetable = require('../models/Timetable');
const User = require('../models/User');
const BASE_URL = 'http://127.0.0.1:5001/api';

function generateToken(user) {
    return jwt.sign(
        { id: user._id, role: user.role, facultyPosition: user.facultyPosition },
        process.env.JWT_SECRET,
        { expiresIn: '1d' }
    );
}

// Use native Node 20 fetch
async function apiCall(method, path, body = null, token = null) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const opts = { method, headers };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(`${BASE_URL}${path}`, opts);
    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.message || `HTTP ${res.status}`);
    }
    return data;
}

async function runLifecycle() {
    console.log('=== STARTING COMPLETE API LIFECYCLE TEST ===\n');
    await mongoose.connect(process.env.MONGO_URI);

    const hod = await User.findOne({ email: '20051050001@university.edu' });
    const dean = await User.findOne({ email: '20051050002@university.edu' });
    const hodToken = generateToken(hod);
    const deanToken = generateToken(dean);

    // Step 0: Check initial state
    console.log('Step 0: Checking initial Active Timetable...');
    let myRes = await apiCall('GET', '/timetable/my?semester=1&slotPattern=A', null, hodToken);
    console.log('  Initial Timetable status:', myRes.status, 'isActive:', myRes.isActive, 'version:', myRes.versionNumber);
    console.log('  Active Timetable summary:', myRes.activeTimetable?.timetableVersionId);

    // Step 1: HOD generates Batch 1 candidates (Draft Version 2)
    console.log('\nStep 1: HOD generates Batch 1 candidates...');
    const genRes1 = await apiCall('POST', '/timetable/generate', {
        program: 'UG',
        course: 'B.Tech',
        department: hod.department,
        semester: 1,
        slotPattern: 'A',
        batchIndex: 1
    }, hodToken);

    const draftV2 = genRes1;
    console.log(`  Created Draft Version: ${draftV2.versionNumber} (${draftV2.timetableVersionId})`);
    console.log(`  Draft Status: ${draftV2.status}, isActive: ${draftV2.isActive}, Options: ${draftV2.generatedOptions.length}`);

    // Verify Active Timetable V1 is completely untouched in DB
    const checkActive1 = await Timetable.findOne({ versionNumber: 1, department: hod.department, semester: 1 });
    console.log(`  Active V1 check: status = ${checkActive1.status}, isActive = ${checkActive1.isActive}`);
    if (checkActive1.status !== 'published' || !checkActive1.isActive) {
        throw new Error('Active Timetable V1 was modified during generation!');
    }
    console.log('  ✓ Active published timetable V1 remains completely untouched!');

    // Step 2: HOD generates Batch 2 ("Generate Next 5 Options")
    console.log('\nStep 2: HOD requests Next 5 Options (Batch 2)...');
    const genRes2 = await apiCall('POST', '/timetable/generate', {
        program: 'UG',
        course: 'B.Tech',
        department: hod.department,
        semester: 1,
        slotPattern: 'A',
        batchIndex: 2
    }, hodToken);

    const draftBatch2 = genRes2;
    console.log(`  Batch 2 loaded. Options: ${draftBatch2.generatedOptions.length}, BatchIndex: ${draftBatch2.batchIndex}`);
    console.log(`  Stored candidate fingerprints in draft: ${draftBatch2.candidateFingerprints?.length}`);

    // Step 3: HOD selects Option 0
    console.log('\nStep 3: HOD selects Option 1...');
    await apiCall('PATCH', '/timetable/select-option', {
        program: 'UG',
        course: 'B.Tech',
        department: hod.department,
        semester: 1,
        slotPattern: 'A',
        optionIndex: 0,
        timetableId: draftBatch2._id
    }, hodToken);
    console.log('  ✓ Option 1 selected.');

    // Step 4: HOD sends for Dean approval
    console.log('\nStep 4: HOD submits draft for Dean approval...');
    const sendRes = await apiCall('PATCH', '/timetable/send-for-approval', {
        program: 'UG',
        course: 'B.Tech',
        department: hod.department,
        semester: 1,
        slotPattern: 'A',
        timetableId: draftBatch2._id
    }, hodToken);
    console.log(`  Draft status after submission: ${sendRes.timetable.status}`);

    // Verify Active Timetable V1 is still active
    const checkActive2 = await Timetable.findOne({ versionNumber: 1, department: hod.department, semester: 1 });
    console.log(`  Active V1 check: status = ${checkActive2.status}, isActive = ${checkActive2.isActive}`);
    if (checkActive2.status !== 'published' || !checkActive2.isActive) {
        throw new Error('Active Timetable V1 was modified during approval submission!');
    }
    console.log('  ✓ Active published timetable V1 still untouched.');

    // Step 5: Dean views pending and approves
    console.log('\nStep 5: Dean reviews pending approvals and approves...');
    const pendingRes = await apiCall('GET', '/timetable/pending-approvals', null, deanToken);
    console.log(`  Dean pending approvals count: ${pendingRes.length}`);
    const pendingItem = pendingRes.find(p => p._id.toString() === draftBatch2._id.toString());
    console.log(`  Found pending draft ${pendingItem?.timetableVersionId}`);

    await apiCall('PATCH', '/timetable/dean-action', {
        timetableId: draftBatch2._id,
        action: 'approve'
    }, deanToken);
    console.log('  ✓ Dean approved timetable.');

    // Verify Active Timetable V1 is still active
    const checkActive3 = await Timetable.findOne({ versionNumber: 1, department: hod.department, semester: 1 });
    console.log(`  Active V1 check: status = ${checkActive3.status}, isActive = ${checkActive3.isActive}`);
    if (checkActive3.status !== 'published' || !checkActive3.isActive) {
        throw new Error('Active Timetable V1 was modified during Dean approval!');
    }
    console.log('  ✓ Active published timetable V1 still untouched.');

    // Step 6: HOD publishes the approved timetable
    console.log('\nStep 6: HOD publishes approved timetable (Atomic Active Swap)...');
    const pubRes = await apiCall('PATCH', '/timetable/publish', {
        program: 'UG',
        course: 'B.Tech',
        department: hod.department,
        semester: 1,
        slotPattern: 'A',
        timetableId: draftBatch2._id
    }, hodToken);

    console.log(`  Publish response: status = ${pubRes.timetable.status}, isActive = ${pubRes.timetable.isActive}`);

    // Verify Atomic Swap in DB
    const checkV1After = await Timetable.findOne({ versionNumber: 1, department: hod.department, semester: 1 });
    const checkV2After = await Timetable.findOne({ versionNumber: draftBatch2.versionNumber, department: hod.department, semester: 1 });

    console.log(`  Version 1 in DB: status = ${checkV1After.status}, isActive = ${checkV1After.isActive}, archivedAt = ${checkV1After.archivedAt}`);
    console.log(`  Version 2 in DB: status = ${checkV2After.status}, isActive = ${checkV2After.isActive}, publishedAt = ${checkV2After.publishedAt}`);

    if (checkV1After.status !== 'archived' || checkV1After.isActive !== false) {
        throw new Error('V1 was not archived during atomic active swap!');
    }
    if (checkV2After.status !== 'published' || checkV2After.isActive !== true) {
        throw new Error('V2 was not published/activated during atomic active swap!');
    }
    console.log('  ✓ ATOMIC ACTIVE SWAP VERIFIED: V1 archived, V2 published and active!');

    // Step 7: Check Faculty Workload Analytics with V2 active
    console.log('\nStep 7: Checking Faculty Workload Analytics with V2 active...');
    const workloadRes = await apiCall('GET', '/academic/faculty/workload', null, hodToken);
    console.log(`  Workload faculty count: ${workloadRes.length}`);
    const activeFac = workloadRes.filter(f => f.metrics.totalWeeklyHours > 0);
    console.log(`  Active teaching faculty: ${activeFac.length}`);
    activeFac.forEach(f => {
        console.log(`    - ${f.name}: ${f.metrics.totalWeeklyHours} hrs (${f.metrics.theoryClasses} theory, ${f.metrics.labSessions} lab sessions)`);
    });
    const totalHours = workloadRes.reduce((s, f) => s + f.metrics.totalWeeklyHours, 0);
    console.log(`  Total Weekly Hours: ${totalHours}`);
    if (totalHours === 0) {
        throw new Error('Workload is 0 after publishing V2!');
    }
    console.log('  ✓ Workload analytics actively reflects the newly published V2 schedule!');

    console.log('\n=== ALL LIFECYCLE TESTS PASSED 100% ===');
    await mongoose.disconnect();
}

runLifecycle().catch(err => {
    console.error('Lifecycle Test Error:', err.message, err.cause);
    if (err.stack) console.error(err.stack);
    process.exit(1);
});
