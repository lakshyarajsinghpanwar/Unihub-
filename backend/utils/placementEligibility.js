const Result = require('../models/Result');

// Compute a student's academic performance from the live Result records.
// No CGPA/backlog field is stored on the User — everything is derived from
// the published result sheets (per-subject entries carrying a percentage and
// a PASS/FAIL verdict).
const computeStudentPerformance = async (studentId) => {
    const sheets = await Result.find({ 'entries.student': studentId }).lean();

    const entries = [];
    for (const sheet of sheets) {
        for (const entry of sheet.entries || []) {
            if (String(entry.student) === String(studentId)) {
                entries.push(entry);
            }
        }
    }

    if (entries.length === 0) {
        return {
            hasResults: false,
            cgpa: null,
            percentage: null,
            backlogs: null,
            attempts: 0
        };
    }

    const percentages = entries.filter((e) => typeof e.percentage === 'number' && e.percentage > 0);
    const averagePercentage = percentages.length
        ? percentages.reduce((sum, e) => sum + e.percentage, 0) / percentages.length
        : 0;
    const backlogs = entries.filter((e) => e.result === 'FAIL').length;

    const round2 = (n) => Math.round(n * 100) / 100;

    return {
        hasResults: true,
        cgpa: round2(averagePercentage / 9.5),
        percentage: round2(averagePercentage),
        backlogs,
        attempts: entries.length
    };
};

// Evaluate a single criterion against a soft requirement. Returns true when
// the requirement is empty/unset (i.e. not enforced).
const checkCriterion = (perf, key, required) => {
    const reasons = [];

    if (key === 'minCGPA' && required > 0) {
        if (perf.cgpa === null) reasons.push(`No CGPA available`);
        else if (perf.cgpa < required) reasons.push(`CGPA ${perf.cgpa} is below the required ${required}`);
    }

    if (key === 'minPercentage' && required > 0) {
        if (perf.percentage === null) reasons.push(`No percentage available`);
        else if (perf.percentage < required) reasons.push(`Percentage ${perf.percentage}% is below the required ${required}%`);
    }

    if (key === 'maxBacklogs' && required < 99) {
        if (perf.backlogs === null) reasons.push(`Backlog count unavailable`);
        else if (perf.backlogs > required) reasons.push(`Has ${perf.backlogs} backlog(s), allowed up to ${required}`);
    }

    return { passed: reasons.length === 0, reasons };
};

// Evaluate eligibility against a criteria set. The criteria mode controls how
// the individual checks combine:
//   - 'all'      every check must pass
//   - 'any-one'  at least one check must pass
//   - 'any-two'  at least two checks must pass
const evaluateEligibility = (perf, criteria = {}) => {
    const minCGPA = Number(criteria.minCGPA) || 0;
    const minPercentage = Number(criteria.minPercentage) || 0;
    const maxBacklogs = criteria.maxBacklogs === undefined || criteria.maxBacklogs === null
        ? 99
        : Number(criteria.maxBacklogs);
    const mode = criteria.mode || 'all';

    if (!perf.hasResults) {
        return {
            eligible: false,
            cgpa: perf.cgpa,
            percentage: perf.percentage,
            backlogs: perf.backlogs,
            reasons: ['No academic results on record for this candidate']
        };
    }

    const checks = [
        { key: 'minCGPA', value: minCGPA },
        { key: 'minPercentage', value: minPercentage },
        { key: 'maxBacklogs', value: maxBacklogs }
    ];

    const results = checks.map((c) => ({ key: c.key, ...checkCriterion(perf, c.key, c.value) }));
    const passedCount = results.filter((r) => r.passed).length;

    let eligible = false;
    if (mode === 'any-one') eligible = passedCount >= 1;
    else if (mode === 'any-two') eligible = passedCount >= 2;
    else eligible = passedCount === results.length;

    const reasons = [];
    if (eligible) {
        reasons.push('Candidate meets the eligibility criteria');
    } else {
        for (const r of results) {
            if (!r.passed) reasons.push(...r.reasons);
        }
        if (reasons.length === 0) reasons.push('Candidate does not meet the eligibility criteria');
    }

    return {
        eligible,
        cgpa: perf.cgpa,
        percentage: perf.percentage,
        backlogs: perf.backlogs,
        reasons
    };
};

module.exports = { computeStudentPerformance, evaluateEligibility };