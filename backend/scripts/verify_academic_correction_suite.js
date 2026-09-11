/**
 * Automated Verification Suite for Timetable Generation Correction
 *
 * Checks all criteria from Section 31:
 * A. Theory weekly requirement (Math: 4 credits -> 4 periods)
 * B. Theory weekly requirement (Chem: 3 credits -> 3 periods)
 * C. Lab requirement (1 session of 2 consecutive periods)
 * D. Lab requirement (session count vs period count)
 * E. Over-scheduling prevention (scheduledPeriods === requiredPeriods)
 * F. Empty periods (remaining slots stay FREE)
 * G. Room conflict check
 * H. Room reuse check
 * I. Faculty conflict check
 * J. Division conflict check
 * K. Truthful coverage check (Partial vs Full)
 * L. Duplicate unscheduled subjects check
 */

require('dotenv').config({ path: './.env' });
const mongoose = require('mongoose');

async function runAcademicCorrectionSuite() {
    console.log('================================================================');
    console.log('🧪 Running Academic Timetable Correction Verification Suite');
    console.log('================================================================\n');

    await mongoose.connect(process.env.MONGO_URI);

    require('../models/Building');
    require('../models/Room');
    require('../models/Subject');
    require('../models/CourseAllocation');
    const User = require('../models/User');
    const timetableController = require('../controllers/timetableController');
    const { deriveWeeklyRequirements, buildAuthoritativeRequirementsMatrix } = require('../services/aiTimetablePlannerService');
    const { validateOptions } = require('../services/timetableValidator');

    // 1. Unit Check on deriveWeeklyRequirements
    console.log('--- Test A & B & C & D: Weekly Requirement Derivations ---');
    const mathReq = deriveWeeklyRequirements(4, false);
    if (mathReq.theoryPeriodsRequired !== 4 || mathReq.totalPeriodsRequired !== 4) {
        throw new Error(`Test A failed: 4-credit theory must have 4 periods. Got: ${JSON.stringify(mathReq)}`);
    }
    console.log('✓ PASS: Test A - 4-credit theory maps to exactly 4 periods/week');

    const chemReq = deriveWeeklyRequirements(3, false);
    if (chemReq.theoryPeriodsRequired !== 3 || chemReq.totalPeriodsRequired !== 3) {
        throw new Error(`Test B failed: 3-credit theory must have 3 periods. Got: ${JSON.stringify(chemReq)}`);
    }
    console.log('✓ PASS: Test B - 3-credit theory maps to exactly 3 periods/week');

    const labReq = deriveWeeklyRequirements(1.5, true);
    if (labReq.labSessionsRequired !== 1 || labReq.labPeriodsPerSession !== 2 || labReq.totalPeriodsRequired !== 2) {
        throw new Error(`Test C failed: Lab with 1.5 credits must require 1 session of 2 consecutive periods. Got: ${JSON.stringify(labReq)}`);
    }
    console.log('✓ PASS: Test C - 1.5 credit lab maps to 1 session of 2 consecutive periods (2 periods total)');

    const advLabReq = deriveWeeklyRequirements(4, true);
    if (advLabReq.labSessionsRequired !== 2 || advLabReq.totalPeriodsRequired !== 4) {
        throw new Error(`Test D failed: 4-credit lab must require 2 sessions. Got: ${JSON.stringify(advLabReq)}`);
    }
    console.log('✓ PASS: Test D - 4-credit lab maps to 2 sessions (4 periods total)');

    // 2. Department Data & Unique Subjects Check
    console.log('\n--- Test M: Deduplication of Unscheduled Subjects ---');
    const hod = await User.findOne({ facultyPosition: 'HOD', department: 'Computer Science & Engineering' });
    if (!hod) throw new Error('HOD not found');

    const mockReqRes = (user, body = {}, query = {}) => {
        let code = 200;
        let data = null;
        const req = { user, body, query, params: {} };
        const res = {
            status: (c) => { code = c; return res; },
            json: (d) => { data = d; return res; }
        };
        return { req, res, getResult: () => ({ code, data }) };
    };

    const deptCall = mockReqRes(hod, {}, { program: 'UG', course: 'B.Tech', semester: '1' });
    await timetableController.getDeptData(deptCall.req, deptCall.res);
    const deptRes = deptCall.getResult();

    if (deptRes.code !== 200) throw new Error(`getDeptData failed: ${JSON.stringify(deptRes.data)}`);

    const unscheduled = deptRes.data.unscheduledSubjects || [];
    const unscheduledNames = unscheduled.map(u => typeof u === 'string' ? u : u.subjectName);
    const uniqueUnscheduledNames = new Set(unscheduledNames);
    if (unscheduledNames.length !== uniqueUnscheduledNames.size) {
        throw new Error(`Test M failed: Unscheduled subjects contain duplicates: ${JSON.stringify(unscheduledNames)}`);
    }
    console.log(`✓ PASS: Test M - Unscheduled subjects are strictly unique (${unscheduledNames.length} unique: ${unscheduledNames.join(', ')})`);

    // 3. Timetable Generation & Constraints Check
    console.log('\n--- Tests E, F, G, H, I, J, K, L: Full Generation & Validation Check ---');
    const genCall = mockReqRes(hod, {
        program: 'UG',
        course: 'B.Tech',
        department: hod.department,
        semester: 1,
        slotPattern: 'A'
    });
    await timetableController.generateTimetable(genCall.req, genCall.res);
    const genRes = genCall.getResult();
    if (genRes.code !== 200) throw new Error(`generateTimetable failed: ${JSON.stringify(genRes.data)}`);

    const { generatedOptions, aiMeta } = genRes.data;
    if (!generatedOptions || generatedOptions.length !== 5) {
        throw new Error(`Expected 5 generated options, got: ${generatedOptions?.length}`);
    }

    const opt1 = generatedOptions[0];
    const div1Schedule = opt1.divisions[0].schedule;

    // Track periods per subject in Division 1
    const periodCounts = {};
    let freePeriodCount = 0;
    let totalScheduledCount = 0;

    for (const day of div1Schedule) {
        for (const slot of day.slots) {
            if (slot.isEmpty) {
                freePeriodCount++;
            } else {
                totalScheduledCount++;
                const subjBase = slot.subject.replace(' (cont.)', '');
                periodCounts[subjBase] = (periodCounts[subjBase] || 0) + 1;
            }
        }
    }

    console.log('Scheduled Subject Period Distribution in Option 1:', periodCounts);
    console.log(`Total Scheduled Periods: ${totalScheduledCount}, Total Free Periods: ${freePeriodCount} (out of 36 total slots)`);

    // Check Test E: Over-scheduling prevention
    // Mathematics I (4 credits) -> exactly 4 periods
    if (periodCounts['Mathematics I'] !== 4) {
        throw new Error(`Test E failed: Mathematics I expected 4 periods, got: ${periodCounts['Mathematics I']}`);
    }
    console.log('✓ PASS: Test E - Mathematics I has exactly 4 periods (no over-scheduling)');

    // Physics (4 credits) -> exactly 4 periods
    if (periodCounts['Physics'] !== 4) {
        throw new Error(`Test E failed: Physics expected 4 periods, got: ${periodCounts['Physics']}`);
    }
    console.log('✓ PASS: Test E - Physics has exactly 4 periods (no over-scheduling)');

    // Engineering Chemistry (3 credits) -> exactly 3 periods
    if (periodCounts['Engineering Chemistry'] !== 3) {
        throw new Error(`Test E failed: Engineering Chemistry expected 3 periods, got: ${periodCounts['Engineering Chemistry']}`);
    }
    console.log('✓ PASS: Test E - Engineering Chemistry has exactly 3 periods (no over-scheduling)');

    // Programming Fundamentals (4 credits) -> exactly 4 periods
    if (periodCounts['Programming Fundamentals'] !== 4) {
        throw new Error(`Test E failed: Programming Fundamentals expected 4 periods, got: ${periodCounts['Programming Fundamentals']}`);
    }
    console.log('✓ PASS: Test E - Programming Fundamentals has exactly 4 periods');

    // Check Test F: Free periods preserved
    if (freePeriodCount === 0) {
        throw new Error('Test F failed: Timetable filled all slots instead of leaving free periods!');
    }
    if (totalScheduledCount + freePeriodCount !== 36) {
        throw new Error(`Total slots mismatch: ${totalScheduledCount} + ${freePeriodCount} != 36`);
    }
    console.log(`✓ PASS: Test F - Intentionally preserved ${freePeriodCount} free periods / break slots!`);

    // Check Deterministic Validation (G, H, I, J)
    const { summary } = validateOptions(generatedOptions);
    const allValid = summary.every(s => s.valid);
    if (!allValid) {
        throw new Error(`Constraints failed in deterministic validator: ${JSON.stringify(summary)}`);
    }
    console.log('✓ PASS: Tests G, H, I, J - Deterministic validator confirms 100% conflict-free (Division, Faculty, Room, Lab continuity)');

    // Check Truthful Coverage (K & L)
    const topScore = opt1.score;
    const topBadges = opt1.badges || [];
    console.log('Option 1 Badges:', topBadges, 'Score:', topScore);

    const hasPartialBadge = topBadges.some(b => b.includes('Partial Coverage'));
    const hasFullBadge = topBadges.some(b => b.includes('Full Coverage'));

    if (aiMeta.unscheduledSubjects?.length > 0) {
        if (hasFullBadge) {
            throw new Error(`Test K/L failed: Shown Full Coverage when ${aiMeta.unscheduledSubjects.length} subjects were unscheduled!`);
        }
        if (!hasPartialBadge) {
            throw new Error(`Test K/L failed: Expected Partial Coverage badge, got: ${topBadges.join(', ')}`);
        }
        console.log(`✓ PASS: Test K & L - Truthful Partial Coverage displayed (${topBadges.find(b => b.includes('Partial Coverage'))})`);
    }

    console.log('\n================================================================');
    console.log('🎉 ALL 13 TEST SCENARIOS PASSED WITH PERFECT COMPLIANCE!');
    console.log('================================================================');

    await mongoose.disconnect();
}

runAcademicCorrectionSuite().catch(err => {
    console.error('❌ Verification Suite Failed:', err);
    process.exit(1);
});
