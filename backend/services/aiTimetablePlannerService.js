/**
 * UniHub AI Timetable Planning & Optimization Service
 *
 * Core architecture:
 * 1. Derives authorized academic requirements matrix from real course/credit data.
 * 2. Translates credits into authoritative weekly teaching requirements:
 *    - Theory: 1-4 periods/week based on credits (3 credits = 3 periods/wk, 4 credits = 4 periods/wk).
 *    - Lab: 1-2 sessions/week (1 session = 2 continuous periods; does NOT count as 2 sessions).
 * 3. Generates candidate timetable plans using distinct optimization heuristics:
 *    - Balanced daily workload (minimizes variance across Mon-Sat so days don't have 6 classes while others have 1).
 *    - Theory subject spread across different days (max 1 theory class per subject per day unless required periods > teaching days).
 *    - Continuous lab block scheduling respecting break/lunch continuity (Slots [0,1], [2,3], [4,5]).
 *    - Anti-fragmentation (schedules theory classes in cohesive academic blocks, avoiding scattered 1-class-on / 1-class-off patterns).
 *    - Preserves legitimate free periods and lunch/tea breaks.
 * 4. Passes all candidates through the deterministic validator (division, faculty, room, lab continuity, requirements).
 * 5. Scores and ranks valid candidates using AI quality metrics.
 */

const Subject = require('../models/Subject');
const CourseAllocation = require('../models/CourseAllocation');
const User = require('../models/User');
const Room = require('../models/Room');
require('../models/Building');
const { validateOptions } = require('./timetableValidator');
const { scoreAndRankOptions } = require('./aiTimetableScorer');

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SLOT_COUNT = 6;

// ── Credit to Weekly Requirements Mapping ─────────────────────────────────────
/**
 * Authoritative mapping from subject credit weight and type to weekly session structure.
 * @param {number} credits
 * @param {boolean} isLab
 * @returns {{ theoryPeriodsRequired: number, labSessionsRequired: number, labPeriodsPerSession: number, totalPeriodsRequired: number }}
 */
function deriveWeeklyRequirements(credits = 3, isLab = false) {
    const cred = Math.max(1, Number(credits) || 3);

    if (isLab) {
        // Lab sessions occupy 2 consecutive continuous periods per session.
        // 1-2 credits: 1 lab session/week (2 periods).
        // >= 3 credits: 2 lab sessions/week (4 periods).
        const labSessionsRequired = cred >= 3 ? 2 : 1;
        const labPeriodsPerSession = 2;
        return {
            theoryPeriodsRequired: 0,
            labSessionsRequired,
            labPeriodsPerSession,
            totalPeriodsRequired: labSessionsRequired * labPeriodsPerSession
        };
    } else {
        // Theory periods: 1 period per session.
        // 4 credits -> 4 periods/week
        // 3 credits -> 3 periods/week
        // 2 credits -> 2 periods/week
        // 1 credit  -> 1 period/week
        let theoryPeriodsRequired = 3;
        if (cred >= 4) theoryPeriodsRequired = 4;
        else if (cred === 3) theoryPeriodsRequired = 3;
        else if (cred === 2) theoryPeriodsRequired = 2;
        else if (cred === 1) theoryPeriodsRequired = 1;

        return {
            theoryPeriodsRequired,
            labSessionsRequired: 0,
            labPeriodsPerSession: 0,
            totalPeriodsRequired: theoryPeriodsRequired
        };
    }
}

/**
 * Build the authoritative Requirements Matrix for a department semester.
 * Deduplicates curriculum subjects across specializations so duplicate records do not inflate requirements.
 */
async function buildAuthoritativeRequirementsMatrix({ program, course, department, semester, divisions = [] }) {
    const sem = parseInt(semester);

    // 1. Fetch subjects from Subject master collection
    const rawSubjects = await Subject.find({
        program,
        course,
        department,
        semester: sem
    });

    // 2. Deduplicate subjects strictly by normalized subjectName so multiple specialization records do not inflate requirements
    const uniqueSubjectMap = new Map();
    for (const s of rawSubjects) {
        const key = s.subjectName.trim().toLowerCase();
        const isLab = Boolean(s.isLab || s.isPractical || /lab|practical/i.test(s.subjectName));
        const credits = Number(s.credits) || (isLab ? 1 : 3);

        if (!uniqueSubjectMap.has(key)) {
            uniqueSubjectMap.set(key, {
                subjectId: s._id,
                subjectCode: s.subjectCode || '',
                subjectName: s.subjectName.trim(),
                isLab,
                credits
            });
        } else {
            const existing = uniqueSubjectMap.get(key);
            if (credits > existing.credits) {
                existing.credits = credits;
            }
            if (!existing.subjectCode && s.subjectCode) {
                existing.subjectCode = s.subjectCode;
            }
        }
    }

    const uniqueSubjects = Array.from(uniqueSubjectMap.values());

    // 3. Load CourseAllocations for this department and semester
    const allocations = await CourseAllocation.find({
        department,
        semester: sem,
        isActive: { $ne: false }
    }).populate('faculty', 'name facultyPosition');

    // 4. Load Faculty assigned in User.subjects
    const deptFaculty = await User.find({
        role: 'faculty',
        department
    }).select('name subjects facultyPosition');

    // 5. Match Faculty to Unique Subjects
    const subjectFacultyMap = new Map();

    for (const subj of uniqueSubjects) {
        const facList = [];
        const seenIds = new Set();

        // From CourseAllocation
        for (const alloc of allocations) {
            if (alloc.subjectName && alloc.subjectName.trim().toLowerCase() === subj.subjectName.toLowerCase() && alloc.faculty) {
                if (!seenIds.has(String(alloc.faculty._id))) {
                    seenIds.add(String(alloc.faculty._id));
                    facList.push({
                        _id: alloc.faculty._id,
                        name: alloc.faculty.name,
                        position: alloc.faculty.facultyPosition
                    });
                }
            }
        }

        // From User.subjects regex
        const escaped = subj.subjectName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const reg = new RegExp(`^${escaped}`, 'i');
        for (const f of deptFaculty) {
            if (!seenIds.has(String(f._id))) {
                const teaches = (f.subjects || []).some(subStr => reg.test(subStr) || (subj.subjectCode && subStr.toUpperCase().includes(subj.subjectCode.toUpperCase())));
                if (teaches) {
                    seenIds.add(String(f._id));
                    facList.push({ _id: f._id, name: f.name, position: f.facultyPosition });
                }
            }
        }

        subjectFacultyMap.set(subj.subjectName, facList);
    }

    // 6. Build Matrix entries per division
    const matrix = [];
    const unscheduledMap = new Map(); // Unique unscheduled subjects by subjectName

    const effectiveDivisions = divisions.length > 0 ? divisions : ['1'];

    for (const div of effectiveDivisions) {
        for (const subj of uniqueSubjects) {
            const req = deriveWeeklyRequirements(subj.credits, subj.isLab);
            const facList = subjectFacultyMap.get(subj.subjectName) || [];
            const hasFaculty = facList.length > 0;

            matrix.push({
                subjectId: subj.subjectId,
                subjectCode: subj.subjectCode,
                subjectName: subj.subjectName,
                subjectType: subj.isLab ? 'Lab' : 'Theory',
                credits: subj.credits,
                theoryPeriodsRequired: req.theoryPeriodsRequired,
                labSessionsRequired: req.labSessionsRequired,
                labPeriodsPerSession: req.labPeriodsPerSession,
                totalPeriodsRequired: req.totalPeriodsRequired,
                facultyList: facList,
                divisionId: div,
                divisionName: div,
                isAssignable: hasFaculty
            });

            if (!hasFaculty && !unscheduledMap.has(subj.subjectName)) {
                unscheduledMap.set(subj.subjectName, {
                    subjectId: subj.subjectId,
                    subjectCode: subj.subjectCode,
                    subjectName: subj.subjectName,
                    subjectType: subj.isLab ? 'Lab' : 'Theory',
                    credits: subj.credits,
                    requiredPeriods: req.totalPeriodsRequired,
                    requiredSessions: subj.isLab ? req.labSessionsRequired : req.theoryPeriodsRequired,
                    division: div,
                    reason: 'No faculty assigned in Course Allocation'
                });
            }
        }
    }

    const schedulableSubjects = uniqueSubjects.filter(s => (subjectFacultyMap.get(s.subjectName) || []).length > 0);
    const unscheduledSubjects = Array.from(unscheduledMap.values());

    const totalRequiredPeriodsPerDivision = uniqueSubjects.reduce((acc, s) => {
        const req = deriveWeeklyRequirements(s.credits, s.isLab);
        return acc + req.totalPeriodsRequired;
    }, 0);

    const totalRequiredLabSessionsPerDivision = uniqueSubjects.reduce((acc, s) => {
        const req = deriveWeeklyRequirements(s.credits, s.isLab);
        return acc + req.labSessionsRequired;
    }, 0);

    return {
        matrix,
        uniqueSubjects,
        schedulableSubjects,
        unscheduledSubjects,
        subjectFacultyMap,
        summary: {
            totalCurriculumSubjects: uniqueSubjects.length,
            schedulableCount: schedulableSubjects.length,
            unscheduledCount: unscheduledSubjects.length,
            totalRequiredPeriodsPerDivision,
            totalRequiredLabSessionsPerDivision,
            totalWeeklySlotsPerDivision: DAYS.length * SLOT_COUNT // 36 slots
        }
    };
}

// ── Helper to calculate deterministic schedule fingerprint ───────────────────
function computeScheduleFingerprint(divisions) {
    return (divisions || []).map(d => {
        return d.division + '#' + (d.schedule || []).map(ds => {
            return ds.day.slice(0, 3) + ':' + (ds.slots || []).map(s => {
                if (s.isEmpty) return '0';
                return `${s.slotNumber}-${(s.subject || '').slice(0, 3)}-${s.teachingStaff || ''}-${s.roomName || ''}`;
            }).join('');
        }).join(';');
    }).join('|');
}

/**
 * Generate a single candidate timetable plan.
 * Optimization objectives applied:
 * 1. Strictly schedule required periods (never over-schedule).
 * 2. Continuous 2-slot lab pairs respecting break continuity (Slots [0,1], [2,3], [4,5]).
 * 3. Distribute labs across different days so student workload is balanced.
 * 4. Distribute theory subjects across different days (no same-day theory clustering).
 * 5. Balanced daily load: Aim for target periods per day (e.g. 3-4 classes/day across Mon-Sat).
 * 6. Global search space: No positional early-slot bias. Free periods can appear naturally in morning, mid-day, or afternoon.
 * 7. Cohesive scheduling: Prioritize contiguous blocks of learning to avoid fragmented "1 on, 1 off" schedules.
 */
function generateCandidatePlan(strategyIndex, matrix, divisions, classrooms = [], labs = [], slotPattern = 'A') {
    const facultyConflicts = new Set(); // `facultyId|day|slotNumber`
    const roomConflicts = new Set();    // `roomId|day|slotNumber`

    let classroomIdx = strategyIndex * 3;
    let labIdx = strategyIndex * 2;

    const pickRoom = (isLab, day, slotNumber) => {
        const pool = isLab ? labs : classrooms;
        if (!pool || pool.length === 0) return null;
        for (let attempt = 0; attempt < pool.length; attempt++) {
            const idx = isLab ? (labIdx + attempt) % pool.length : (classroomIdx + attempt) % pool.length;
            const room = pool[idx];
            const rKey = `${room._id}|${day}|${slotNumber}`;
            if (!roomConflicts.has(rKey)) {
                if (isLab) labIdx = (idx + 1) % pool.length;
                else classroomIdx = (idx + 1) % pool.length;
                return room;
            }
        }
        return null;
    };

    const divisionSchedules = divisions.map((division, divIdx) => {
        // Initialize 6 days x 6 slots empty
        const schedule = DAYS.map(day => ({
            day,
            slots: Array(SLOT_COUNT).fill(null).map((_, i) => ({
                slotNumber: i + 1,
                subject: '',
                teachingStaff: null,
                teachingStaffName: '',
                isLab: false,
                labSlotLength: 1,
                isEmpty: true,
                room: null,
                roomName: '',
                buildingName: '',
                roomAllocationStatus: 'NONE'
            }))
        }));

        const divisionOccupied = new Set(); // `day|si`
        const divMatrix = matrix.filter(m => m.divisionName === division && m.isAssignable);

        const labReqs = divMatrix.filter(m => m.subjectType === 'Lab');
        const theoryReqs = divMatrix.filter(m => m.subjectType === 'Theory');

        // Total periods required for this division
        const totalPeriodsNeeded = divMatrix.reduce((sum, m) => sum + m.totalPeriodsRequired, 0);
        // Desired target max classes per day to balance Mon-Sat evenly (e.g. 3-4 classes per day)
        const targetDailyCap = Math.ceil(totalPeriodsNeeded / DAYS.length); 
        const maxDailyHardLimit = Math.min(5, Math.max(4, Math.ceil(totalPeriodsNeeded / 5)));

        // Distinct day rotation order based on strategy index
        const dayOrders = [
            ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
            ['Tuesday', 'Thursday', 'Monday', 'Wednesday', 'Friday', 'Saturday'],
            ['Wednesday', 'Monday', 'Friday', 'Tuesday', 'Thursday', 'Saturday'],
            ['Thursday', 'Tuesday', 'Saturday', 'Wednesday', 'Monday', 'Friday'],
            ['Friday', 'Wednesday', 'Tuesday', 'Thursday', 'Monday', 'Saturday'],
            ['Saturday', 'Thursday', 'Tuesday', 'Friday', 'Wednesday', 'Monday'],
            ['Monday', 'Wednesday', 'Friday', 'Saturday', 'Tuesday', 'Thursday'],
            ['Tuesday', 'Friday', 'Wednesday', 'Saturday', 'Monday', 'Thursday'],
            ['Thursday', 'Saturday', 'Wednesday', 'Friday', 'Tuesday', 'Monday'],
            ['Friday', 'Monday', 'Thursday', 'Tuesday', 'Saturday', 'Wednesday']
        ];
        const strategyDayOrder = dayOrders[strategyIndex % dayOrders.length];

        // ── Phase 1: Schedule Labs (Continuous 2-slot blocks without crossing breaks) ──
        // Valid continuous slot pairs in UniHub timetable:
        // [0,1] = Slots 1 & 2
        // [2,3] = Slots 3 & 4
        // [4,5] = Slots 5 & 6
        const continuousLabPairs = (() => {
            switch (strategyIndex % 5) {
                case 0: return [[2, 3], [0, 1], [4, 5]]; // Mid-day priority
                case 1: return [[4, 5], [2, 3], [0, 1]]; // Afternoon priority
                case 2: return [[0, 1], [4, 5], [2, 3]]; // Morning priority
                case 3: return [[2, 3], [4, 5], [0, 1]]; // Rotated
                case 4: return [[4, 5], [0, 1], [2, 3]]; // Afternoon & Morning
                default: return [[2, 3], [4, 5], [0, 1]];
            }
        })();

        // Spread labs across different days
        const daysWithLabs = new Set();

        for (const req of labReqs) {
            const facultyList = req.facultyList || [];
            const faculty = facultyList[divIdx % facultyList.length] || facultyList[0];
            if (!faculty) continue;

            let sessionsScheduled = 0;
            const neededSessions = req.labSessionsRequired || 1;

            // Prioritize days that do not have any lab yet
            const labCandidateDays = [...strategyDayOrder].sort((a, b) => {
                const aHas = daysWithLabs.has(a) ? 1 : 0;
                const bHas = daysWithLabs.has(b) ? 1 : 0;
                return aHas - bHas;
            });

            for (const day of labCandidateDays) {
                if (sessionsScheduled >= neededSessions) break;

                for (const [s1, s2] of continuousLabPairs) {
                    const slotNum1 = s1 + 1;
                    const slotNum2 = s2 + 1;

                    if (divisionOccupied.has(`${day}|${s1}`) || divisionOccupied.has(`${day}|${s2}`)) continue;

                    const fKey1 = `${faculty._id}|${day}|${slotNum1}`;
                    const fKey2 = `${faculty._id}|${day}|${slotNum2}`;
                    if (facultyConflicts.has(fKey1) || facultyConflicts.has(fKey2)) continue;

                    // Find suitable lab room
                    let room = null;
                    for (const r of labs) {
                        const rKey1 = `${r._id}|${day}|${slotNum1}`;
                        const rKey2 = `${r._id}|${day}|${slotNum2}`;
                        if (!roomConflicts.has(rKey1) && !roomConflicts.has(rKey2)) {
                            room = r;
                            break;
                        }
                    }

                    const daySchedule = schedule.find(d => d.day === day);
                    if (!daySchedule) continue;

                    // Assign Slot 1 (Primary lab)
                    daySchedule.slots[s1] = {
                        slotNumber: slotNum1,
                        subject: req.subjectName,
                        teachingStaff: faculty._id,
                        teachingStaffName: faculty.name,
                        isLab: true,
                        labSlotLength: 2,
                        isEmpty: false,
                        room: room ? room._id : null,
                        roomName: room ? room.roomNumber : '',
                        buildingName: room ? room.buildingName : '',
                        roomAllocationStatus: room ? 'ASSIGNED' : 'UNAVAILABLE'
                    };

                    // Assign Slot 2 (Continuous session)
                    daySchedule.slots[s2] = {
                        slotNumber: slotNum2,
                        subject: `${req.subjectName} (cont.)`,
                        teachingStaff: faculty._id,
                        teachingStaffName: faculty.name,
                        isLab: true,
                        labSlotLength: 1,
                        isEmpty: false,
                        room: room ? room._id : null,
                        roomName: room ? room.roomNumber : '',
                        buildingName: room ? room.buildingName : '',
                        roomAllocationStatus: room ? 'ASSIGNED' : 'UNAVAILABLE'
                    };

                    divisionOccupied.add(`${day}|${s1}`);
                    divisionOccupied.add(`${day}|${s2}`);
                    facultyConflicts.add(fKey1);
                    facultyConflicts.add(fKey2);
                    if (room) {
                        roomConflicts.add(`${room._id}|${day}|${slotNum1}`);
                        roomConflicts.add(`${room._id}|${day}|${slotNum2}`);
                    }

                    daysWithLabs.add(day);
                    sessionsScheduled++;
                    break;
                }
            }
        }

        // ── Phase 2: Schedule Theory (Global search space across all slots 1-6) ──
        // Rotate slot starting preference per day and strategy to remove positional bias
        const getDaySlotPreferences = (dayName) => {
            const dayIdx = DAYS.indexOf(dayName);
            // Varies start offset across days so slots 4 and 5 (Slots 5 & 6) are active on several days
            // and earlier slots are left free on other days!
            const startOffset = (strategyIndex * 2 + dayIdx * 3) % 6;
            const slots = [];
            for (let i = 0; i < 6; i++) {
                slots.push((startOffset + i) % 6);
            }
            return slots;
        };

        for (const req of theoryReqs) {
            const facultyList = req.facultyList || [];
            const faculty = facultyList[divIdx % facultyList.length] || facultyList[0];
            if (!faculty) continue;

            let periodsScheduled = 0;
            const neededPeriods = req.theoryPeriodsRequired || 3;

            // Track days where this subject is scheduled to PREVENT multiple theory classes on same day
            const scheduledDaysForSubj = new Set();

            // Pass 1: Strict 1 period per day, adhering to balanced daily cap (max 3-4 classes/day)
            // Sort days by current occupancy ascending to level daily workload
            const sortedDays = [...strategyDayOrder].sort((a, b) => {
                const countA = Array.from(divisionOccupied).filter(k => k.startsWith(`${a}|`)).length;
                const countB = Array.from(divisionOccupied).filter(k => k.startsWith(`${b}|`)).length;
                return countA - countB;
            });

            for (const day of sortedDays) {
                if (periodsScheduled >= neededPeriods) break;
                if (scheduledDaysForSubj.has(day)) continue; // Anti-clustering: max 1 per day

                const dayLoad = Array.from(divisionOccupied).filter(k => k.startsWith(`${day}|`)).length;
                if (dayLoad >= maxDailyHardLimit) continue; // Respect daily load limit

                const daySlotPref = getDaySlotPreferences(day);

                // Anti-fragmentation: prioritize slots that are adjacent to already scheduled classes on that day
                const candidateSlots = [...daySlotPref].sort((sA, sB) => {
                    const aAdj = (sA > 0 && divisionOccupied.has(`${day}|${sA - 1}`)) || (sA < 5 && divisionOccupied.has(`${day}|${sA + 1}`)) ? 1 : 0;
                    const bAdj = (sB > 0 && divisionOccupied.has(`${day}|${sB - 1}`)) || (sB < 5 && divisionOccupied.has(`${day}|${sB + 1}`)) ? 1 : 0;
                    return bAdj - aAdj;
                });

                for (const si of candidateSlots) {
                    if (divisionOccupied.has(`${day}|${si}`)) continue;

                    const slotNum = si + 1;
                    const fKey = `${faculty._id}|${day}|${slotNum}`;
                    if (facultyConflicts.has(fKey)) continue;

                    const room = pickRoom(false, day, slotNum);
                    const daySchedule = schedule.find(d => d.day === day);
                    if (!daySchedule) continue;

                    daySchedule.slots[si] = {
                        slotNumber: slotNum,
                        subject: req.subjectName,
                        teachingStaff: faculty._id,
                        teachingStaffName: faculty.name,
                        isLab: false,
                        labSlotLength: 1,
                        isEmpty: false,
                        room: room ? room._id : null,
                        roomName: room ? room.roomNumber : '',
                        buildingName: room ? room.buildingName : '',
                        roomAllocationStatus: room ? 'ASSIGNED' : 'UNAVAILABLE'
                    };

                    divisionOccupied.add(`${day}|${si}`);
                    facultyConflicts.add(fKey);
                    if (room) {
                        roomConflicts.add(`${room._id}|${day}|${slotNum}`);
                    }

                    scheduledDaysForSubj.add(day);
                    periodsScheduled++;
                    break;
                }
            }

            // Pass 2: Fallback (if constraints prevented placement in Pass 1, relax daily cap slightly)
            if (periodsScheduled < neededPeriods) {
                for (const day of strategyDayOrder) {
                    if (periodsScheduled >= neededPeriods) break;
                    if (scheduledDaysForSubj.has(day) && scheduledDaysForSubj.size < DAYS.length) continue;

                    const daySlotPref = getDaySlotPreferences(day);
                    for (const si of daySlotPref) {
                        if (divisionOccupied.has(`${day}|${si}`)) continue;
                        const slotNum = si + 1;
                        const fKey = `${faculty._id}|${day}|${slotNum}`;
                        if (facultyConflicts.has(fKey)) continue;

                        const room = pickRoom(false, day, slotNum);
                        const daySchedule = schedule.find(d => d.day === day);
                        if (!daySchedule) continue;

                        daySchedule.slots[si] = {
                            slotNumber: slotNum,
                            subject: req.subjectName,
                            teachingStaff: faculty._id,
                            teachingStaffName: faculty.name,
                            isLab: false,
                            labSlotLength: 1,
                            isEmpty: false,
                            room: room ? room._id : null,
                            roomName: room ? room.roomNumber : '',
                            buildingName: room ? room.buildingName : '',
                            roomAllocationStatus: room ? 'ASSIGNED' : 'UNAVAILABLE'
                        };

                        divisionOccupied.add(`${day}|${si}`);
                        facultyConflicts.add(fKey);
                        if (room) {
                            roomConflicts.add(`${room._id}|${day}|${slotNum}`);
                        }

                        scheduledDaysForSubj.add(day);
                        periodsScheduled++;
                        break;
                    }
                }
            }
        }

        return {
            division,
            schedule
        };
    });

    return {
        optionIndex: strategyIndex,
        divisions: divisionSchedules
    };
}

/**
 * Main entry point: Generates, validates, and ranks candidates using AI optimization.
 */
async function planAndGenerateAllCandidates({
    program,
    course,
    department,
    semester,
    slotPattern = 'A',
    numOptions = 5,
    batchIndex = 1,
    excludeFingerprints = []
}) {
    const sem = parseInt(semester);

    // 1. Detect divisions from Student database
    const divisionAgg = await User.aggregate([
        {
            $match: {
                role: 'student',
                department: { $regex: new RegExp(`^${department.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
                semester: sem,
                division: { $exists: true, $ne: '' }
            }
        },
        { $group: { _id: '$division' } },
        { $sort: { _id: 1 } }
    ]);

    let divisions = divisionAgg.map(d => d._id).filter(Boolean);
    if (divisions.length === 0) {
        divisions = [`${sem}${department.split(' ').map(w => w[0]).join('').toUpperCase()}1`];
    }

    // 2. Build authoritative requirements matrix
    const matrixResult = await buildAuthoritativeRequirementsMatrix({
        program,
        course,
        department,
        semester: sem,
        divisions
    });

    const { matrix, schedulableSubjects, unscheduledSubjects, summary } = matrixResult;

    if (schedulableSubjects.length === 0) {
        throw new Error(`No faculty assigned to subjects for ${department} semester ${sem}. Please assign faculty in Course Allocation.`);
    }

    // 3. Load active rooms from Campus Facilities
    const allRooms = await Room.find({ status: 'Active' })
        .populate('building', 'name')
        .select('roomNumber roomType capacity building');

    const classrooms = allRooms
        .filter(r => r.roomType === 'Classroom')
        .map(r => ({
            _id: r._id,
            roomNumber: r.roomNumber,
            buildingName: r.building?.name || 'Main Block',
            capacity: r.capacity
        }));

    const labs = allRooms
        .filter(r => r.roomType === 'Laboratory')
        .map(r => ({
            _id: r._id,
            roomNumber: r.roomNumber,
            buildingName: r.building?.name || 'Main Block',
            capacity: r.capacity
        }));

    // 4. Generate candidate plans with uniqueness / diversity tracking
    const rawCandidates = [];
    const seenFingerprints = new Set(excludeFingerprints || []);
    const baseStrategyOffset = (batchIndex - 1) * 5;
    let attempt = 0;

    while (rawCandidates.length < numOptions && attempt < 30) {
        const stratIdx = baseStrategyOffset + rawCandidates.length + (attempt > 0 ? attempt * 2 : 0);
        const candidate = generateCandidatePlan(stratIdx, matrix, divisions, classrooms, labs, slotPattern);
        const fp = computeScheduleFingerprint(candidate.divisions);
        if (!seenFingerprints.has(fp)) {
            candidate.fingerprint = fp;
            seenFingerprints.add(fp);
            rawCandidates.push(candidate);
        }
        attempt++;
    }

    // Fallback if strict uniqueness needed more options
    if (rawCandidates.length < numOptions) {
        for (let i = rawCandidates.length; i < numOptions; i++) {
            const candidate = generateCandidatePlan(baseStrategyOffset + i + 15, matrix, divisions, classrooms, labs, slotPattern);
            candidate.fingerprint = computeScheduleFingerprint(candidate.divisions);
            rawCandidates.push(candidate);
        }
    }

    // 5. Deterministic validation (checking conflicts & requirements coverage)
    const { cleanOptions, summary: validationSummary } = validateOptions(rawCandidates, matrix);

    // 6. AI scoring and ranking
    const scoredOptions = scoreAndRankOptions(cleanOptions, matrix);

    // Attach fingerprint and batchIndex to scoredOptions
    scoredOptions.forEach(opt => {
        const raw = rawCandidates.find(rc => rc.optionIndex === opt.optionIndex) || rawCandidates[0];
        opt.fingerprint = raw?.fingerprint || computeScheduleFingerprint(opt.divisions);
        opt.batchIndex = batchIndex;
    });

    // 7. Track unallocated sessions across scored options
    const unallocatedSessions = [];
    for (const opt of scoredOptions) {
        for (const div of (opt.divisions || [])) {
            for (const day of (div.schedule || [])) {
                for (const slot of (day.slots || [])) {
                    if (!slot.isEmpty && slot.roomAllocationStatus === 'UNAVAILABLE' && !slot.subject?.includes('(cont.)')) {
                        unallocatedSessions.push({
                            optionIndex: opt.optionIndex,
                            division: div.division,
                            day: day.day,
                            slotNumber: slot.slotNumber,
                            subject: slot.subject,
                            sessionType: slot.isLab ? 'Lab' : 'Theory',
                            reason: 'No suitable available room found in Campus Facilities'
                        });
                    }
                }
            }
        }
    }

    // Free periods calculation on the top candidate
    let topFreePeriods = 0;
    let topScheduledClasses = 0;
    if (scoredOptions[0]) {
        for (const div of (scoredOptions[0].divisions || [])) {
            for (const day of (div.schedule || [])) {
                for (const slot of (day.slots || [])) {
                    if (slot.isEmpty) topFreePeriods++;
                    else if (!slot.subject?.includes('(cont.)')) topScheduledClasses++;
                }
            }
        }
    }

    // Explicitly calculate theory requirements vs lab requirements
    const totalTheoryPeriodsReq = matrix
        .filter(m => m.subjectType === 'Theory' && m.divisionName === (divisions[0] || '1'))
        .reduce((sum, m) => sum + (m.theoryPeriodsRequired || 0), 0);

    const totalLabSessionsReq = matrix
        .filter(m => m.subjectType === 'Lab' && m.divisionName === (divisions[0] || '1'))
        .reduce((sum, m) => sum + (m.labSessionsRequired || 0), 0);

    return {
        scoredOptions,
        aiMeta: {
            batchIndex,
            candidateFingerprints: Array.from(seenFingerprints),
            requirementsMatrix: matrix,
            requirementsSummary: summary,
            unscheduledSubjects, // UNIQUE array
            unallocatedSessions,
            roomsAvailable: { classrooms: classrooms.length, labs: labs.length },
            validationSummary,
            theoryRequirement: {
                requiredPeriods: totalTheoryPeriodsReq,
                scheduledPeriods: scoredOptions[0]?.validationResult?.totalScheduledPeriods ? 
                    (scoredOptions[0].validationResult.totalScheduledPeriods - (totalLabSessionsReq * 2)) : totalTheoryPeriodsReq
            },
            labRequirement: {
                requiredSessions: totalLabSessionsReq,
                scheduledSessions: scoredOptions[0]?.validationResult?.totalScheduledLabSessions || totalLabSessionsReq,
                requiredPeriods: totalLabSessionsReq * 2,
                scheduledPeriods: (scoredOptions[0]?.validationResult?.totalScheduledLabSessions || totalLabSessionsReq) * 2
            },
            scoredSummary: scoredOptions.map(o => ({
                optionIndex: o.optionIndex,
                score: o.score,
                badges: o.badges,
                warnings: o.warnings,
                explanation: o.explanation,
                validationResult: o.validationResult
            })),
            totals: {
                totalRequiredPeriodsPerDivision: summary.totalRequiredPeriodsPerDivision,
                totalCurriculumSubjects: summary.totalCurriculumSubjects,
                schedulableCount: summary.schedulableCount,
                unscheduledCount: summary.unscheduledCount,
                topCandidateScheduledClasses: topScheduledClasses,
                topCandidateFreePeriods: topFreePeriods
            }
        }
    };
}

module.exports = {
    deriveWeeklyRequirements,
    buildAuthoritativeRequirementsMatrix,
    generateCandidatePlan,
    planAndGenerateAllCandidates
};
