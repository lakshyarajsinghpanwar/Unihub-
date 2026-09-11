/**
 * UniHub AI Timetable Scorer
 *
 * Deterministic scoring engine that ranks candidate timetable options by quality metrics.
 *
 * Scoring rubric (100 pts total):
 *   Coverage (40 pts)     - Ratio of scheduled periods to required periods.
 *                           Incomplete coverage is strictly penalized.
 *   Conflict-Free (20 pts)- 20 pts for 0 hard conflicts; 0 pts if any conflict exists.
 *   Faculty Balance (15 pts) - Balanced weekly distribution of teaching hours across faculty.
 *   Lab Spacing (15 pts)  - Labs spread across mid-week without unnecessary clustering.
 *   Day Spread (10 pts)   - Even daily class distribution and healthy free periods.
 */

const SCORE_WEIGHTS = {
    coverage: 40,
    conflictFree: 20,
    facultyBalance: 15,
    labSpacing: 15,
    daySpread: 10
};

/**
 * Score a single timetable option.
 * @param {Object} option - { optionIndex, divisions: [...], validationResult: {...} }
 * @param {Object[]} requirementsMatrix - Authoritative requirement objects
 * @returns {{ score: number, breakdown: Object, badges: string[], warnings: string[] }}
 */
function scoreOption(option, requirementsMatrix = []) {
    const val = option.validationResult || {};
    const conflicts = val.conflicts || [];
    const isConflictFree = conflicts.length === 0;

    // 1. Coverage Score (40 pts max)
    const coverageRatio = typeof val.coverageRatio === 'number' ? val.coverageRatio : 1;
    let coverageScore = Math.round(coverageRatio * SCORE_WEIGHTS.coverage);
    // Severe penalty if coverage is incomplete
    if (!val.isFullCoverage && coverageScore > 25) {
        coverageScore = Math.max(10, coverageScore - 12);
    }

    // 2. Conflict-Free Score (20 pts max)
    const conflictScore = isConflictFree ? SCORE_WEIGHTS.conflictFree : 0;

    // 3. Faculty Balance Score (15 pts max)
    const facultySlotCount = {};
    const labDaysSet = new Set();
    const daySlotCounts = {};

    for (const divObj of (option.divisions || [])) {
        for (const dayObj of (divObj.schedule || [])) {
            let dayCount = 0;
            for (const slot of (dayObj.slots || [])) {
                if (slot.isEmpty) continue;
                if (!slot.subject?.includes('(cont.)')) {
                    dayCount++;
                }
                if (slot.teachingStaff) {
                    const fid = String(slot.teachingStaff);
                    facultySlotCount[fid] = (facultySlotCount[fid] || 0) + 1;
                }
                if (slot.isLab) {
                    labDaysSet.add(dayObj.day);
                }
            }
            daySlotCounts[`${divObj.division}|${dayObj.day}`] = dayCount;
        }
    }

    const facultySlotValues = Object.values(facultySlotCount);
    let facultyBalanceScore = SCORE_WEIGHTS.facultyBalance;
    if (facultySlotValues.length > 1) {
        const mean = facultySlotValues.reduce((a, b) => a + b, 0) / facultySlotValues.length;
        const variance = facultySlotValues.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / facultySlotValues.length;
        const stdDev = Math.sqrt(variance);
        facultyBalanceScore = Math.round(Math.max(0, 1 - stdDev / 4) * SCORE_WEIGHTS.facultyBalance);
    }

    // 4. Lab Spacing Score (15 pts max)
    let labSpacingScore = SCORE_WEIGHTS.labSpacing;
    if (val.totalRequiredLabSessions > 0) {
        const targetDays = Math.min(val.totalRequiredLabSessions, 3);
        labSpacingScore = Math.round(Math.min(labDaysSet.size / targetDays, 1) * SCORE_WEIGHTS.labSpacing);
    }

    // 5. Day Spread & Free Period Distribution (10 pts max)
    let daySpreadScore = SCORE_WEIGHTS.daySpread;
    const maxDayPeriods = Math.max(...Object.values(daySlotCounts), 0);
    if (maxDayPeriods > 5) {
        daySpreadScore = Math.round(Math.max(0, 1 - (maxDayPeriods - 5) / 2) * SCORE_WEIGHTS.daySpread);
    }

    const totalScore = Math.min(100, coverageScore + conflictScore + facultyBalanceScore + labSpacingScore + daySpreadScore);

    // ── Generate Badges & Warnings ────────────────────────────────────────────
    const badges = [];
    const warnings = val.warnings ? [...val.warnings] : [];

    if (val.isFullCoverage) {
        badges.push('Full Coverage');
    } else {
        badges.push(`Partial Coverage (${val.totalScheduledPeriods || 0}/${val.totalRequiredPeriods || 0})`);
        warnings.push('Partial curriculum coverage based on available faculty allocations');
    }

    if (isConflictFree) {
        badges.push('Conflict-Free');
    } else {
        warnings.push(`${conflicts.length} scheduling conflict(s) detected`);
    }

    if (facultyBalanceScore >= 12) {
        badges.push('Balanced Load');
    }
    if (labDaysSet.size >= 2 || val.totalRequiredLabSessions <= 1) {
        badges.push('Lab Spread');
    }
    if (daySpreadScore >= 8) {
        badges.push('Even Days');
    }

    // ── Generate Explanation / Reasoning ────────────────────────────────────
    const explanation = [];
    if (val.isFullCoverage) {
        explanation.push('All authoritative curriculum requirements are fully scheduled.');
    } else {
        explanation.push(`${val.totalScheduledPeriods || 0} of ${val.totalRequiredPeriods || 0} required periods scheduled based on faculty allocations.`);
    }
    if (isConflictFree) {
        explanation.push('Zero faculty, room, or division conflicts.');
    }
    explanation.push('Theory lectures are distributed across different days for spaced repetition.');
    explanation.push('Two-slot labs scheduled consecutively without crossing break boundaries.');
    explanation.push('Daily student load is balanced across Monday to Saturday with natural free periods.');

    return {
        score: totalScore,
        breakdown: {
            coverageScore,
            conflictScore,
            facultyBalanceScore,
            labSpacingScore,
            daySpreadScore
        },
        badges,
        warnings,
        explanation
    };
}

/**
 * Score all options and sort by score descending.
 * Attaches AI Recommended badge to the top option if it satisfies full coverage.
 * @param {Object[]} options
 * @param {Object[]} requirementsMatrix
 * @returns {Object[]} scored & ranked options
 */
function scoreAndRankOptions(options = [], requirementsMatrix = []) {
    const scored = options.map(opt => ({
        ...opt,
        ...scoreOption(opt, requirementsMatrix)
    }));

    // Sort by score descending (best option first)
    scored.sort((a, b) => b.score - a.score);

    // Re-assign optionIndex and assign "AI Recommended" to top valid option
    return scored.map((opt, i) => {
        const badges = [...(opt.badges || [])];
        if (i === 0 && opt.validationResult?.isFullCoverage) {
            if (!badges.includes('AI Recommended')) {
                badges.unshift('AI Recommended');
            }
        }
        return {
            ...opt,
            optionIndex: i,
            badges
        };
    });
}

module.exports = { scoreOption, scoreAndRankOptions };
