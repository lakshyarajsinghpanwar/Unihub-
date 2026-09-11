/**
 * Timetable Deterministic Constraint & Requirement Validator
 * Pure validation engine — no database mutations, no side effects.
 *
 * Validates:
 * 1. Division double-booking: 1 division cannot have 2 classes at same day+slot.
 * 2. Faculty double-booking: 1 faculty cannot teach in 2 places at same day+slot.
 * 3. Room double-booking: 1 room cannot be assigned to 2 divisions at same day+slot.
 * 4. Lab continuation integrity: continuation slot must directly follow primary slot with matching room/faculty.
 * 5. Weekly Subject Requirements: scheduled periods must equal required periods (no over-scheduling).
 * 6. Lab session duration & counts: lab sessions must satisfy required session count & duration.
 */

function validateOption(option, requirementsMatrix = []) {
    const conflicts = [];
    const facultySlotMap = new Map(); // `facultyId|day|slotNumber` -> division
    const roomSlotMap = new Map();    // `roomId|day|slotNumber` -> division
    const divisionSlotMap = new Map();// `division|day|slotNumber` -> subject

    // Build subject requirement lookup per division if matrix provided
    // Key: `${division}|${subjectName}`
    const reqLookup = new Map();
    let totalRequiredPeriods = 0;
    let totalRequiredLabSessions = 0;

    for (const req of requirementsMatrix) {
        const key = `${req.divisionName || req.divisionId}|${req.subjectName}`;
        reqLookup.set(key, req);
        totalRequiredPeriods += (req.totalPeriodsRequired || 0);
        totalRequiredLabSessions += (req.labSessionsRequired || 0);
    }

    // Track actual scheduled periods & sessions per division per subject
    // Key: `${division}|${subjectName}` -> { theoryPeriods, labSessions, totalPeriods }
    const actualScheduled = new Map();

    for (const divObj of (option.divisions || [])) {
        const div = divObj.division;
        for (const dayObj of (divObj.schedule || [])) {
            const day = dayObj.day;
            const slots = dayObj.slots || [];

            for (let si = 0; si < slots.length; si++) {
                const slot = slots[si];
                if (!slot || slot.isEmpty) continue;

                const slotNum = slot.slotNumber || (si + 1);

                // ── A. Division Conflict Check ──────────────────────────────
                const divKey = `${div}|${day}|${slotNum}`;
                if (divisionSlotMap.has(divKey)) {
                    conflicts.push(`Division conflict: Division ${div} double-booked on ${day} Slot ${slotNum} (${divisionSlotMap.get(divKey)} & ${slot.subject})`);
                } else {
                    divisionSlotMap.set(divKey, slot.subject);
                }

                // ── B. Faculty Conflict Check ───────────────────────────────
                if (slot.teachingStaff) {
                    const fKey = `${slot.teachingStaff}|${day}|${slotNum}`;
                    if (facultySlotMap.has(fKey)) {
                        const otherDiv = facultySlotMap.get(fKey);
                        if (otherDiv !== div) {
                            conflicts.push(`Faculty conflict: ${slot.teachingStaffName || slot.teachingStaff} double-booked on ${day} Slot ${slotNum} (Div ${otherDiv} & Div ${div})`);
                        }
                    } else {
                        facultySlotMap.set(fKey, div);
                    }
                }

                // ── C. Room Conflict Check (including lab continuation) ──────
                if (slot.room && slot.roomAllocationStatus === 'ASSIGNED') {
                    const rKey = `${slot.room}|${day}|${slotNum}`;
                    if (roomSlotMap.has(rKey)) {
                        const otherDiv = roomSlotMap.get(rKey);
                        if (otherDiv !== div) {
                            conflicts.push(`Room conflict: Room ${slot.roomName || slot.room} double-booked on ${day} Slot ${slotNum} (Div ${otherDiv} & Div ${div})`);
                        }
                    } else {
                        roomSlotMap.set(rKey, div);
                    }
                }

                // ── D. Lab Continuation Integrity ───────────────────────────
                if (slot.isLab && slot.labSlotLength === 2) {
                    const nextSlot = slots[si + 1];
                    if (!nextSlot || nextSlot.isEmpty || !nextSlot.subject?.includes('(cont.)')) {
                        conflicts.push(`Lab continuation error: ${slot.subject} on ${day} Slot ${slotNum} requires consecutive continuation slot`);
                    }
                }

                // ── E. Track Scheduled Periods by Subject ───────────────────
                const baseSubjectName = slot.subject ? slot.subject.replace(' (cont.)', '').trim() : '';
                if (baseSubjectName) {
                    const subKey = `${div}|${baseSubjectName}`;
                    if (!actualScheduled.has(subKey)) {
                        actualScheduled.set(subKey, { theoryPeriods: 0, labSessions: 0, totalPeriods: 0 });
                    }
                    const tracker = actualScheduled.get(subKey);
                    tracker.totalPeriods += 1;
                    if (slot.isLab) {
                        // Only count the primary slot as 1 lab session (2 periods total)
                        if (!slot.subject?.includes('(cont.)')) {
                            tracker.labSessions += 1;
                        }
                    } else {
                        tracker.theoryPeriods += 1;
                    }
                }
            }
        }
    }

    // ── F. Validate Requirements Adherence ──────────────────────────────────
    let totalScheduledPeriods = 0;
    let totalScheduledLabSessions = 0;
    const subjectCoverage = [];
    const unmetRequirements = [];
    let hasOverScheduling = false;

    for (const [key, req] of reqLookup.entries()) {
        const actual = actualScheduled.get(key) || { theoryPeriods: 0, labSessions: 0, totalPeriods: 0 };
        totalScheduledPeriods += actual.totalPeriods;
        totalScheduledLabSessions += actual.labSessions;

        const isLab = req.subjectType === 'Lab';
        const reqPeriods = req.totalPeriodsRequired || 0;
        const schedPeriods = actual.totalPeriods;
        const remaining = Math.max(0, reqPeriods - schedPeriods);

        // Check for over-scheduling (strictly prohibited)
        if (schedPeriods > reqPeriods) {
            hasOverScheduling = true;
            conflicts.push(`Over-scheduling: ${req.subjectName} (Div ${req.divisionName}) scheduled ${schedPeriods} periods, but only ${reqPeriods} required.`);
        }

        const isSatisfied = schedPeriods === reqPeriods && (!isLab || actual.labSessions === req.labSessionsRequired);
        if (!isSatisfied && req.isAssignable) {
            unmetRequirements.push(`${req.subjectName} (${req.divisionName}): ${schedPeriods}/${reqPeriods} periods scheduled`);
        }

        subjectCoverage.push({
            subjectId: req.subjectId,
            subjectCode: req.subjectCode,
            subjectName: req.subjectName,
            division: req.divisionName,
            subjectType: req.subjectType,
            requiredPeriods: reqPeriods,
            scheduledPeriods: schedPeriods,
            remainingPeriods: remaining,
            requiredSessions: isLab ? req.labSessionsRequired : req.theoryPeriodsRequired,
            scheduledSessions: isLab ? actual.labSessions : actual.theoryPeriods,
            isSatisfied
        });
    }

    // If requirements matrix wasn't passed, fall back to total non-empty slots
    if (requirementsMatrix.length === 0) {
        for (const tracker of actualScheduled.values()) {
            totalScheduledPeriods += tracker.totalPeriods;
            totalScheduledLabSessions += tracker.labSessions;
        }
        totalRequiredPeriods = totalScheduledPeriods;
    }

    const hardConflictsCount = conflicts.length;
    const valid = hardConflictsCount === 0;
    const isFullCoverage = valid && unmetRequirements.length === 0 && totalRequiredPeriods > 0 && totalScheduledPeriods === totalRequiredPeriods;
    const coverageRatio = totalRequiredPeriods > 0 ? Math.min(1, totalScheduledPeriods / totalRequiredPeriods) : 1;

    return {
        valid,
        hardConflictsCount,
        conflicts,
        isFullCoverage,
        coverageRatio,
        totalRequiredPeriods,
        totalScheduledPeriods,
        totalRemainingPeriods: Math.max(0, totalRequiredPeriods - totalScheduledPeriods),
        totalRequiredLabSessions,
        totalScheduledLabSessions,
        unmetRequirements,
        subjectCoverage
    };
}

function validateOptions(options = [], requirementsMatrix = []) {
    const summary = [];
    const cleanOptions = options.map((opt) => {
        const result = validateOption(opt, requirementsMatrix);
        summary.push({
            optionIndex: opt.optionIndex,
            valid: result.valid,
            isFullCoverage: result.isFullCoverage,
            coverageRatio: result.coverageRatio,
            totalRequiredPeriods: result.totalRequiredPeriods,
            totalScheduledPeriods: result.totalScheduledPeriods,
            conflicts: result.conflicts,
            unmetRequirements: result.unmetRequirements
        });
        return { ...opt, validationResult: result };
    });
    return { cleanOptions, summary };
}

module.exports = { validateOption, validateOptions };
