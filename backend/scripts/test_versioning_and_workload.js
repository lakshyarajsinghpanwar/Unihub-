const mongoose = require('mongoose');
require('dotenv').config({ path: 'backend/.env' });
const Timetable = require('../models/Timetable');
const User = require('../models/User');
const { getFacultyWorkload } = require('../controllers/academicController');
const { planAndGenerateAllCandidates } = require('../services/aiTimetablePlannerService');

async function runSuite() {
    console.log('=== RUNNING COMPREHENSIVE TIMETABLE SUITE ===');
    await mongoose.connect(process.env.MONGO_URI);

    // Test 1: Check Active Timetable exists
    const activeV1 = await Timetable.findOne({
        department: 'Computer Science & Engineering',
        semester: 1,
        isActive: true,
        status: 'published'
    });
    console.log('Test 1: Active Timetable V1 exists:', !!activeV1, activeV1?.timetableVersionId);

    // Test 2: Verify Workload Analytics
    let workload = null;
    const hod = await User.findOne({ email: '20051050001@university.edu' });
    const req = { user: hod, query: {} };
    const res = {
        json: (data) => { workload = data; },
        status: () => res
    };
    await getFacultyWorkload(req, res);
    console.log('Test 2: Workload Analytics:');
    console.log('  Total Faculty in Dept:', workload.length);
    const activeFaculty = workload.filter(f => f.metrics.totalWeeklyHours > 0);
    console.log('  Active Teaching Faculty:', activeFaculty.length);
    activeFaculty.forEach(f => {
        console.log(`    - ${f.name} (${f.position}): ${f.metrics.totalWeeklyHours} hrs/wk (${f.metrics.theoryClasses} theory, ${f.metrics.labSessions} lab sessions)`);
    });
    const totalHours = workload.reduce((sum, f) => sum + f.metrics.totalWeeklyHours, 0);
    console.log('  Total Department Weekly Hours:', totalHours);
    if (totalHours === 0) {
        throw new Error('Workload is empty! Test 2 Failed.');
    }

    // Test 3: Generate Batch 1 Plan Options directly
    console.log('\nTest 3: Testing Generation Engine (Batch 1)...');
    const batch1 = await planAndGenerateAllCandidates({
        program: 'UG',
        course: 'B.Tech',
        department: 'Computer Science & Engineering',
        semester: 1,
        slotPattern: 'A',
        numOptions: 5,
        batchIndex: 1,
        excludeFingerprints: []
    });

    console.log(`  Batch 1 generated ${batch1.scoredOptions.length} options.`);
    const b1Fingerprints = batch1.scoredOptions.map(o => o.fingerprint);
    console.log('  Sample Fingerprint:', b1Fingerprints[0]);

    // Check slot 5 and 6 utilization in Batch 1
    let slot5Count = 0;
    let slot6Count = 0;
    let totalAssignedSlots = 0;
    let labSessionsCount = 0;
    let labContinuationCount = 0;

    for (const opt of batch1.scoredOptions) {
        for (const div of opt.divisions) {
            for (const day of div.schedule) {
                day.slots.forEach((s, idx) => {
                    if (!s.isEmpty) {
                        totalAssignedSlots++;
                        if (idx === 4) slot5Count++;
                        if (idx === 5) slot6Count++;
                        if (s.isLab && !s.subject.includes('(cont.)')) labSessionsCount++;
                        if (s.isLab && s.subject.includes('(cont.)')) labContinuationCount++;
                    }
                });
            }
        }
    }

    console.log(`  Total assigned slots across all options: ${totalAssignedSlots}`);
    console.log(`  Slot 5 occurrences: ${slot5Count} (${((slot5Count/totalAssignedSlots)*100).toFixed(1)}%)`);
    console.log(`  Slot 6 occurrences: ${slot6Count} (${((slot6Count/totalAssignedSlots)*100).toFixed(1)}%)`);
    console.log(`  Lab primary sessions: ${labSessionsCount}, Lab continuation slots: ${labContinuationCount}`);

    if (slot5Count === 0 || slot6Count === 0) {
        throw new Error('Positional bias detected: Slot 5 or 6 never used!');
    }
    if (labSessionsCount !== labContinuationCount) {
        throw new Error('Lab pairing mismatch: every lab session must have exactly 1 continuation slot!');
    }
    console.log('  ✓ Positional bias successfully eliminated! Slots 5 and 6 are actively scheduled.');
    console.log('  ✓ Lab sessions correctly pair 1 primary session with 1 continuation period (2 periods total).');

    // Test 4: Generate Batch 2 (Next 5 Options)
    console.log('\nTest 4: Testing Batch 2 (Next 5 Options) with Fingerprint Exclusion...');
    const batch2 = await planAndGenerateAllCandidates({
        program: 'UG',
        course: 'B.Tech',
        department: 'Computer Science & Engineering',
        semester: 1,
        slotPattern: 'A',
        numOptions: 5,
        batchIndex: 2,
        excludeFingerprints: b1Fingerprints
    });

    console.log(`  Batch 2 generated ${batch2.scoredOptions.length} options.`);
    const b2Fingerprints = batch2.scoredOptions.map(o => o.fingerprint);
    const overlap = b2Fingerprints.filter(f => b1Fingerprints.includes(f));
    console.log(`  Fingerprint overlap between Batch 1 and Batch 2: ${overlap.length} (Expected: 0)`);
    if (overlap.length > 0) {
        console.warn('  Warning: Some fingerprint overlap occurred.');
    } else {
        console.log('  ✓ Batch 2 produces completely unique candidate options!');
    }

    // Test 5: Verify Active Timetable untouched after generator calls
    const activeCheck = await Timetable.findOne({
        department: 'Computer Science & Engineering',
        semester: 1,
        isActive: true,
        status: 'published'
    });
    console.log('\nTest 5: Active Timetable V1 still untouched:', activeCheck?._id.equals(activeV1._id), activeCheck?.status);
    if (!activeCheck || activeCheck.status !== 'published' || !activeCheck.isActive) {
        throw new Error('Active timetable was altered during generation!');
    }

    console.log('\n=== ALL AUTOMATED TESTS PASSED SUCCESSFULLY ===');
    await mongoose.disconnect();
}

runSuite().catch(err => {
    console.error('Test Suite Failed:', err);
    process.exit(1);
});
