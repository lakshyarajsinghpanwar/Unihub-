const Timetable = require('../models/Timetable');
const User = require('../models/User');
const Subject = require('../models/Subject');
const Room = require('../models/Room');
const Notification = require('../models/Notification');
const { notifyUser } = require('../utils/notificationHelpers');
const { normalizeDepartmentName } = require('../utils/departmentUtils');
const { validateOptions } = require('../services/timetableValidator');
const { scoreAndRankOptions } = require('../services/aiTimetableScorer');
const {
    deriveWeeklyRequirements,
    buildAuthoritativeRequirementsMatrix,
    planAndGenerateAllCandidates
} = require('../services/aiTimetablePlannerService');

// ── Shift Timing → Slot Pattern mapping ──────────────────────────────────────
// Returns 'A', 'B', or null (if shift not set / unrecognized)
const shiftToPattern = (shiftTiming) => {
    if (!shiftTiming) return null;
    const st = shiftTiming.toLowerCase();
    if (st.includes('7:30') || st.includes('7.30')) return 'A';
    if (st.includes('9:30') || st.includes('9.30')) return 'B';
    return null;
};

// Helper to normalize department names for matching
// Helper to normalize department names for matching: remove all non-alphanumeric and convert to lowercase
const normalizeDept = (dept) => (dept || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
const deptsMatch = (d1, d2) => normalizeDept(d1) === normalizeDept(d2);

// ─────────────────────────────────────────────────────────────────────────────
// Static data
// ─────────────────────────────────────────────────────────────────────────────
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SLOT_COUNT = 6;

const SUBJECTS_BY_DEPT = {
    'Computer Science Engineering': {
        1: [{ name: 'Programming Fundamentals', isLab: false }, { name: 'Mathematics I', isLab: false }, { name: 'Physics', isLab: false }, { name: 'English Communication', isLab: false }],
        2: [{ name: 'Data Structures', isLab: false }, { name: 'Mathematics II', isLab: false }, { name: 'Digital Electronics', isLab: false }, { name: 'Environmental Science', isLab: false }, { name: 'Data Structures Lab', isLab: true }],
        3: [{ name: 'Object Oriented Programming', isLab: false }, { name: 'Database Management Systems', isLab: false }, { name: 'Computer Organization', isLab: false }, { name: 'Discrete Mathematics', isLab: false }, { name: 'DBMS Lab', isLab: true }, { name: 'OOP Lab', isLab: true }],
        4: [{ name: 'Operating Systems', isLab: false }, { name: 'Computer Networks', isLab: false }, { name: 'Software Engineering', isLab: false }, { name: 'Theory of Computation', isLab: false }, { name: 'Networks Lab', isLab: true }],
        5: [{ name: 'Design and Analysis of Algorithms', isLab: false }, { name: 'Web Technologies', isLab: false }, { name: 'Compiler Design', isLab: false }, { name: 'Artificial Intelligence', isLab: false }, { name: 'Web Technologies Lab', isLab: true }],
        6: [{ name: 'Machine Learning', isLab: false }, { name: 'Cloud Computing', isLab: false }, { name: 'Information Security', isLab: false }, { name: 'Mobile Application Development', isLab: false }, { name: 'ML Lab', isLab: true }],
        7: [{ name: 'Big Data Analytics', isLab: false }, { name: 'Internet of Things', isLab: false }, { name: 'Blockchain Technology', isLab: false }, { name: 'Natural Language Processing', isLab: false }],
        8: [{ name: 'Deep Learning', isLab: false }, { name: 'Distributed Systems', isLab: false }, { name: 'Cyber Security', isLab: false }, { name: 'Project Work', isLab: false }]
    },
    'Artificial Intelligence': {
        1: [{ name: 'Programming Fundamentals', isLab: false }, { name: 'Mathematics I', isLab: false }, { name: 'Physics', isLab: false }, { name: 'English Communication', isLab: false }],
        2: [{ name: 'Data Structures', isLab: false }, { name: 'Mathematics II', isLab: false }, { name: 'Statistics', isLab: false }, { name: 'Linear Algebra', isLab: false }],
        3: [{ name: 'Object Oriented Programming', isLab: false }, { name: 'Database Management Systems', isLab: false }, { name: 'Probability Theory', isLab: false }, { name: 'Discrete Mathematics', isLab: false }, { name: 'DBMS Lab', isLab: true }],
        4: [{ name: 'Machine Learning Fundamentals', isLab: false }, { name: 'Computer Vision', isLab: false }, { name: 'Neural Networks', isLab: false }, { name: 'Data Mining', isLab: false }, { name: 'ML Lab', isLab: true }],
        5: [{ name: 'Deep Learning', isLab: false }, { name: 'Natural Language Processing', isLab: false }, { name: 'Reinforcement Learning', isLab: false }, { name: 'AI Ethics', isLab: false }],
        6: [{ name: 'Advanced Machine Learning', isLab: false }, { name: 'Computer Vision Applications', isLab: false }, { name: 'Speech Recognition', isLab: false }, { name: 'Expert Systems', isLab: false }],
        7: [{ name: 'Generative AI', isLab: false }, { name: 'AI for Robotics', isLab: false }, { name: 'Cognitive Computing', isLab: false }, { name: 'AI Project I', isLab: false }],
        8: [{ name: 'Advanced Deep Learning', isLab: false }, { name: 'AI Research Methods', isLab: false }, { name: 'Industry Applications', isLab: false }, { name: 'AI Project II', isLab: false }]
    },
    'Information Technology': {
        1: [{ name: 'Programming Fundamentals', isLab: false }, { name: 'Mathematics I', isLab: false }, { name: 'Physics', isLab: false }, { name: 'English Communication', isLab: false }],
        2: [{ name: 'Data Structures', isLab: false }, { name: 'Mathematics II', isLab: false }, { name: 'Digital Electronics', isLab: false }, { name: 'Environmental Science', isLab: false }],
        3: [{ name: 'Object Oriented Programming', isLab: false }, { name: 'Database Management Systems', isLab: false }, { name: 'Computer Networks', isLab: false }, { name: 'Web Development', isLab: false }, { name: 'Web Dev Lab', isLab: true }],
        4: [{ name: 'Operating Systems', isLab: false }, { name: 'Software Engineering', isLab: false }, { name: 'System Administration', isLab: false }, { name: 'Network Security', isLab: false }],
        5: [{ name: 'Cloud Computing', isLab: false }, { name: 'Mobile App Development', isLab: false }, { name: 'DevOps', isLab: false }, { name: 'IT Service Management', isLab: false }],
        6: [{ name: 'Cybersecurity', isLab: false }, { name: 'Virtualization', isLab: false }, { name: 'Enterprise Architecture', isLab: false }, { name: 'IT Project Management', isLab: false }],
        7: [{ name: 'Advanced Networking', isLab: false }, { name: 'IT Infrastructure', isLab: false }, { name: 'Emerging Technologies', isLab: false }, { name: 'IT Project I', isLab: false }],
        8: [{ name: 'IT Governance', isLab: false }, { name: 'Business Continuity', isLab: false }, { name: 'IT Strategy', isLab: false }, { name: 'IT Project II', isLab: false }]
    },
    'Electronics Engineering': {
        1: [{ name: 'Engineering Mathematics I', isLab: false }, { name: 'Physics', isLab: false }, { name: 'Basic Electronics', isLab: false }, { name: 'Engineering Drawing', isLab: false }],
        2: [{ name: 'Engineering Mathematics II', isLab: false }, { name: 'Circuit Theory', isLab: false }, { name: 'Electronic Devices', isLab: false }, { name: 'Signals and Systems', isLab: false }],
        3: [{ name: 'Analog Electronics', isLab: false }, { name: 'Digital Electronics', isLab: false }, { name: 'Electromagnetic Theory', isLab: false }, { name: 'Network Analysis', isLab: false }, { name: 'Electronics Lab', isLab: true }],
        4: [{ name: 'Microprocessors', isLab: false }, { name: 'Control Systems', isLab: false }, { name: 'Communication Systems', isLab: false }, { name: 'Power Electronics', isLab: false }],
        5: [{ name: 'VLSI Design', isLab: false }, { name: 'Embedded Systems', isLab: false }, { name: 'Digital Signal Processing', isLab: false }, { name: 'Antenna Theory', isLab: false }],
        6: [{ name: 'Wireless Communication', isLab: false }, { name: 'Optical Communication', isLab: false }, { name: 'Microwave Engineering', isLab: false }, { name: 'IoT Systems', isLab: false }],
        7: [{ name: 'Advanced Communication', isLab: false }, { name: 'Robotics', isLab: false }, { name: 'Nanoelectronics', isLab: false }, { name: 'ECE Project I', isLab: false }],
        8: [{ name: 'FPGA Design', isLab: false }, { name: 'Satellite Communication', isLab: false }, { name: 'Industry Applications', isLab: false }, { name: 'ECE Project II', isLab: false }]
    }
};

// Default fallback subjects for any unregistered dept
const DEFAULT_SUBJECTS = [
    { name: 'Core Subject I', isLab: false }, { name: 'Core Subject II', isLab: false },
    { name: 'Core Subject III', isLab: false }, { name: 'Lab I', isLab: true }
];

// ─────────────────────────────────────────────────────────────────────────────
// Generator Algorithm
// ─────────────────────────────────────────────────────────────────────────────
function shuffleArray(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function buildEmptySchedule() {
    return DAYS.map(day => ({
        day,
        slots: Array.from({ length: SLOT_COUNT }, (_, i) => ({
            slotNumber: i + 1, subject: '', teachingStaff: null, teachingStaffName: '', isLab: false, labSlotLength: 1, isEmpty: true
        }))
    }));
}

/**
 * Generate one timetable option for all divisions.
 * @param {string[]} divisions - list of division strings
 * @param {object[]} subjectList - [{ name, isLab }]
 * @param {Map<string,{_id,name}[]>} facultyMap - subject name → faculty array
 * @param {number} seed - random seed offset for variety
 * @param {object[]} classrooms - available Classroom rooms [{ _id, roomNumber, buildingName, capacity }]
 * @param {object[]} labs - available Laboratory rooms [{ _id, roomNumber, buildingName, capacity }]
 */
function generateOneOption(divisions, subjectList, facultyMap, seed, classrooms = [], labs = []) {
    // Conflict trackers shared across all divisions in this option
    const facultyConflicts = new Set(); // `facultyId|day|slotIdx`
    const roomConflicts = new Set();    // `roomId|day|slotIdx`

    // Round-robin room pools (so we spread rooms across slots/divisions)
    let classroomIdx = 0;
    let labIdx = 0;

    const pickRoom = (isLab, day, slotIdx) => {
        const pool = isLab ? labs : classrooms;
        if (pool.length === 0) return null;
        // Try up to pool.length times to find a non-conflicted room
        for (let attempt = 0; attempt < pool.length; attempt++) {
            const idx = isLab ? (labIdx + attempt) % pool.length : (classroomIdx + attempt) % pool.length;
            const room = pool[idx];
            const rKey = `${room._id}|${day}|${slotIdx}`;
            if (!roomConflicts.has(rKey)) {
                if (isLab) labIdx = (idx + 1) % pool.length;
                else classroomIdx = (idx + 1) % pool.length;
                return room;
            }
        }
        return null; // All rooms conflicted for this slot — assign without room
    };

    const divisionSchedules = divisions.map((division, divIdx) => {
        const schedule = buildEmptySchedule();

        // Track slots used in this division on each day
        const divisionUsed = {}; // day => Set of slot indices
        for (const s of schedule) {
            divisionUsed[s.day] = new Set();
        }

        // Build a week plan: decide beforehand how many times each subject appears
        // Theory: 2x/week, Lab: 1x/week (occupies 2 consecutive slots)
        const plan = [];
        const shuffledSubjects = shuffleArray(subjectList);

        for (const subj of shuffledSubjects) {
            const facList = facultyMap.get(subj.name) || [];
            // Rotate faculty across divisions
            const facultyForDiv = facList[divIdx % facList.length] || facList[0];
            if (!facultyForDiv) continue;

            const repetitions = subj.isLab ? 1 : 2;
            for (let r = 0; r < repetitions; r++) {
                plan.push({ subject: subj.name, isLab: subj.isLab, faculty: facultyForDiv });
            }
        }

        // Shuffle plan for variety
        const shuffledPlan = shuffleArray(plan.map((p, i) => ({ ...p, shuffleKey: (i + seed) % plan.length || 1 })));

        for (const entry of shuffledPlan) {
            let assigned = false;
            const shuffledDays = shuffleArray([...DAYS]);

            for (const day of shuffledDays) {
                if (assigned) break;
                const daySchedule = schedule.find(d => d.day === day);
                const used = divisionUsed[day];

                if (entry.isLab) {
                    // Need two consecutive free slots
                    for (let si = 0; si < SLOT_COUNT - 1; si++) {
                        if (used.has(si) || used.has(si + 1)) continue;
                        const fKey1 = `${entry.faculty._id}|${day}|${si}`;
                        const fKey2 = `${entry.faculty._id}|${day}|${si + 1}`;
                        if (facultyConflicts.has(fKey1) || facultyConflicts.has(fKey2)) continue;

                        // Pick a lab room for this slot-pair
                        const room = pickRoom(true, day, si);
                        const rKey1 = room ? `${room._id}|${day}|${si}` : null;
                        const rKey2 = room ? `${room._id}|${day}|${si + 1}` : null;

                        // Assign primary slot
                        daySchedule.slots[si] = {
                            ...daySchedule.slots[si],
                            subject: entry.subject,
                            teachingStaff: entry.faculty._id,
                            teachingStaffName: entry.faculty.name,
                            isLab: true, labSlotLength: 2, isEmpty: false,
                            room: room ? room._id : null,
                            roomName: room ? room.roomNumber : '',
                            buildingName: room ? room.buildingName : '',
                            roomAllocationStatus: room ? 'ASSIGNED' : 'UNAVAILABLE'
                        };
                        // Assign continuation slot
                        daySchedule.slots[si + 1] = {
                            ...daySchedule.slots[si + 1],
                            subject: entry.subject + ' (cont.)',
                            teachingStaff: entry.faculty._id,
                            teachingStaffName: entry.faculty.name,
                            isLab: true, labSlotLength: 1, isEmpty: false,
                            room: room ? room._id : null,
                            roomName: room ? room.roomNumber : '',
                            buildingName: room ? room.buildingName : '',
                            roomAllocationStatus: room ? 'ASSIGNED' : 'UNAVAILABLE'
                        };
                        used.add(si); used.add(si + 1);
                        facultyConflicts.add(fKey1); facultyConflicts.add(fKey2);
                        if (rKey1) roomConflicts.add(rKey1);
                        if (rKey2) roomConflicts.add(rKey2);
                        assigned = true;
                        break;
                    }
                } else {
                    // Find a free slot
                    const freeSlots = [];
                    for (let si = 0; si < SLOT_COUNT; si++) {
                        if (!used.has(si) && !facultyConflicts.has(`${entry.faculty._id}|${day}|${si}`)) {
                            freeSlots.push(si);
                        }
                    }
                    if (freeSlots.length === 0) continue;
                    const si = freeSlots[Math.floor(Math.random() * freeSlots.length)];

                    // Pick a classroom for this slot
                    const room = pickRoom(false, day, si);
                    const rKey = room ? `${room._id}|${day}|${si}` : null;

                    daySchedule.slots[si] = {
                        ...daySchedule.slots[si],
                        subject: entry.subject,
                        teachingStaff: entry.faculty._id,
                        teachingStaffName: entry.faculty.name,
                        isLab: false, labSlotLength: 1, isEmpty: false,
                        room: room ? room._id : null,
                        roomName: room ? room.roomNumber : '',
                        buildingName: room ? room.buildingName : '',
                        roomAllocationStatus: room ? 'ASSIGNED' : 'UNAVAILABLE'
                    };
                    used.add(si);
                    facultyConflicts.add(`${entry.faculty._id}|${day}|${si}`);
                    if (rKey) roomConflicts.add(rKey);
                    assigned = true;
                }
            }
        }

        return { division, schedule };
    });

    return divisionSchedules;
}

// ─────────────────────────────────────────────────────────────────────────────
// Controller functions
// ─────────────────────────────────────────────────────────────────────────────

// @desc   Load dept/semester data (divisions, subjects, faculty)
// @route  GET /api/timetable/dept-data
// @access HOD
const getDeptData = async (req, res) => {
    try {
        const { program, course, semester } = req.query;
        // Authenticated HOD department restriction:
        const department = req.user?.department ? normalizeDepartmentName(req.user.department) : normalizeDepartmentName(req.query.department);
        if (!department || !semester || !program || !course) {
            return res.status(400).json({ message: 'program, course, department and semester are required' });
        }

        const sem = parseInt(semester);

        // Load authoritative requirements matrix and deduplicated subjects
        const reqData = await buildAuthoritativeRequirementsMatrix({ program, course, department, semester: sem });

        // Also fetch students for division list
        const students = await User.find({ role: 'student', programs: program, course, department, semester: sem }).select('division');
        let divisions = [...new Set(students.map(s => s.division).filter(Boolean))].sort();
        if (divisions.length === 0) divisions = ['1'];

        // Convert Map to plain object for JSON response
        const facultyBySubject = {};
        for (const [subjName, facs] of reqData.subjectFacultyMap.entries()) {
            facultyBySubject[subjName] = facs;
        }

        // Available rooms summary
        const allRooms = await Room.find({ status: 'Active' }).select('roomType');
        const classroomsCount = allRooms.filter(r => r.roomType === 'Classroom').length;
        const labsCount = allRooms.filter(r => r.roomType === 'Laboratory').length;

        res.json({ 
            divisions, 
            subjects: reqData.uniqueSubjects.map(s => {
                const req = deriveWeeklyRequirements(s.credits, s.isLab);
                return {
                    name: s.subjectName,
                    code: s.subjectCode,
                    isLab: s.isLab,
                    credits: s.credits,
                    requiredPeriods: req.totalPeriodsRequired,
                    requiredSessions: s.isLab ? req.labSessionsRequired : req.theoryPeriodsRequired,
                    periodsPerSession: req.labPeriodsPerSession
                };
            }), 
            facultyBySubject,
            unscheduledSubjects: reqData.unscheduledSubjects,
            requirementsSummary: reqData.summary,
            roomsAvailable: {
                classrooms: classroomsCount,
                labs: labsCount,
                total: classroomsCount + labsCount
            }
        });
    } catch (err) {
        console.error('[Timetable Dept Data]', err);
        res.status(500).json({ message: err.message });
    }
};

// @desc   Auto-generate 5 AI-scored, room-allocated timetable options (Safe Versioned Draft)
// @route  POST /api/timetable/generate
// @access HOD
const generateTimetable = async (req, res) => {
    try {
        const { program, course, semester, slotPattern, batchIndex = 1 } = req.body;
        // Authenticated HOD department restriction:
        const department = req.user?.department ? normalizeDepartmentName(req.user.department) : normalizeDepartmentName(req.body.department);
        if (!program || !course || !department || !semester || !slotPattern) {
            return res.status(400).json({ message: 'program, course, department, semester and slotPattern are required' });
        }
        const sem = parseInt(semester);

        // 1. Locate the current ACTIVE published timetable — MUST NEVER BE MODIFIED DURING GENERATION
        const activeTimetable = await Timetable.findOne({
            program,
            course,
            department,
            semester: sem,
            status: 'published',
            isActive: true
        });

        // 2. Check if an editable working draft already exists for this HOD/pattern
        let draftTT = await Timetable.findOne({
            program,
            course,
            department,
            semester: sem,
            slotPattern,
            status: { $in: ['draft', 'rejected'] }
        });

        // Fingerprints to avoid duplicate candidates when requesting Next 5 Options
        const excludeFingerprints = draftTT?.candidateFingerprints || [];

        // 3. Call authoritative AI Timetable Planner with global search space
        const { scoredOptions, aiMeta } = await planAndGenerateAllCandidates({
            program,
            course,
            department,
            semester: sem,
            slotPattern,
            numOptions: 5,
            batchIndex: parseInt(batchIndex) || 1,
            excludeFingerprints: parseInt(batchIndex) > 1 ? excludeFingerprints : []
        });

        const newFingerprints = scoredOptions.map(o => o.fingerprint).filter(Boolean);
        const mergedFingerprints = [...new Set([...excludeFingerprints, ...newFingerprints])];

        // 4. Save or update ONLY the draft version document
        if (draftTT) {
            draftTT.batchIndex = parseInt(batchIndex) || 1;
            draftTT.candidateFingerprints = mergedFingerprints;
            draftTT.generatedOptions = scoredOptions;
            draftTT.selectedOptionIndex = null;
            draftTT.status = 'draft';
            draftTT.rejectionReason = '';
            draftTT.submittedAt = null;
            draftTT.deanApprovedBy = null;
            draftTT.approvedBy = null;
            await draftTT.save();
        } else {
            // Find highest version across all versions for this curriculum
            const highestVersionTT = await Timetable.findOne({
                program,
                course,
                department,
                semester: sem
            }).sort({ versionNumber: -1 });

            const nextVersion = highestVersionTT ? (highestVersionTT.versionNumber + 1) : (activeTimetable ? 2 : 1);
            const deptCode = department.split(' ').map(w => w[0]).join('').toUpperCase();

            draftTT = new Timetable({
                timetableVersionId: `TV-${deptCode}-S${sem}-V${nextVersion}`,
                versionNumber: nextVersion,
                academicYear: activeTimetable?.academicYear || '2025-2026',
                program,
                course,
                department,
                semester: sem,
                slotPattern,
                isActive: false,
                createdBy: req.user._id,
                status: 'draft',
                batchIndex: parseInt(batchIndex) || 1,
                candidateFingerprints: mergedFingerprints,
                generatedOptions: scoredOptions,
                selectedOptionIndex: null,
                publishedSchedule: []
            });
            await draftTT.save();
        }

        // Return working draft + AI metadata + reference to active timetable
        res.status(200).json({
            ...draftTT.toObject(),
            aiMeta,
            activeTimetable: activeTimetable ? {
                _id: activeTimetable._id,
                versionNumber: activeTimetable.versionNumber,
                timetableVersionId: activeTimetable.timetableVersionId,
                slotPattern: activeTimetable.slotPattern,
                publishedAt: activeTimetable.publishedAt,
                status: activeTimetable.status
            } : null
        });
    } catch (err) {
        console.error('[Timetable Generator]', err);
        res.status(500).json({ message: err.message });
    }
};

// @desc   HOD selects one of the generated options
// @route  PATCH /api/timetable/select-option
// @access HOD
const selectOption = async (req, res) => {
    try {
        const { program, course, department, semester, optionIndex, slotPattern, timetableId } = req.body;
        const sem = parseInt(semester);
        let tt = null;
        if (timetableId) {
            tt = await Timetable.findById(timetableId);
        } else {
            tt = await Timetable.findOne({
                program,
                course,
                department,
                semester: sem,
                slotPattern,
                status: { $in: ['draft', 'rejected'] }
            }).sort({ versionNumber: -1 });
        }

        if (!tt) return res.status(404).json({ message: 'No editable draft timetable found. Generate one first.' });
        if (optionIndex < 0 || optionIndex >= tt.generatedOptions.length) {
            return res.status(400).json({ message: 'Invalid option index' });
        }
        tt.selectedOptionIndex = optionIndex;
        tt.status = 'draft';
        await tt.save();
        res.json({ message: 'Option selected', timetable: tt });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @desc   HOD sends timetable for Dean approval
// @route  PATCH /api/timetable/send-for-approval
// @access HOD
const sendForApproval = async (req, res) => {
    try {
        const { program, course, department, semester, slotPattern, timetableId } = req.body;
        const sem = parseInt(semester);
        let tt = null;
        if (timetableId) {
            tt = await Timetable.findById(timetableId);
        } else {
            tt = await Timetable.findOne({
                program,
                course,
                department,
                semester: sem,
                slotPattern,
                status: { $in: ['draft', 'rejected'] }
            }).sort({ versionNumber: -1 });
        }

        if (!tt) return res.status(404).json({ message: 'No draft timetable found ready for approval' });
        if (tt.selectedOptionIndex === null || tt.selectedOptionIndex === undefined) {
            return res.status(400).json({ message: 'Please select an option before sending for approval' });
        }

        tt.status = 'pending_approval';
        tt.rejectionReason = '';
        tt.submittedAt = new Date();
        tt.submittedBy = req.user._id;
        await tt.save();

        // ── Notify all Dean users ──────────────────────────────────────────────
        try {
            const deans = await User.find({ role: 'faculty', facultyPosition: 'Dean' }).select('_id');
            const submitter = await User.findById(req.user._id).select('name');
            for (const dean of deans) {
                await notifyUser(dean._id, {
                    title: 'Timetable Pending Approval',
                    message: `${submitter?.name || 'An HOD'} has submitted the ${department} Sem ${sem} (${program} ${course}) Version ${tt.versionNumber} for your review.`,
                    source: 'academic',
                    createdBy: req.user._id
                });
            }
        } catch (notifErr) {
            console.warn('[Timetable] Dean notification failed:', notifErr.message);
        }

        res.json({ message: 'Sent for Dean approval', timetable: tt });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @desc   Dean gets all pending timetables
// @route  GET /api/timetable/pending-approvals
// @access Dean
const getPendingApprovals = async (req, res) => {
    try {
        const pending = await Timetable.find({ status: 'pending_approval' })
            .populate('createdBy', 'name department facultyPosition')
            .select('-generatedOptions')
            .sort({ submittedAt: -1, updatedAt: -1 });
        res.json(pending);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @desc   Dean approves or rejects a timetable
// @route  PATCH /api/timetable/dean-action
// @access Dean
const deanAction = async (req, res) => {
    try {
        const { program, course, department, semester, action, rejectionReason, slotPattern, timetableId } = req.body;
        const sem = parseInt(semester);
        
        let tt = null;
        if (timetableId) {
            tt = await Timetable.findById(timetableId);
        } else {
            tt = await Timetable.findOne({
                program,
                course,
                department,
                semester: sem,
                slotPattern,
                status: 'pending_approval'
            }).sort({ versionNumber: -1 });
        }

        if (!tt) return res.status(404).json({ message: 'Pending timetable not found' });
        if (tt.status !== 'pending_approval') {
            return res.status(400).json({ message: 'Timetable is not pending approval' });
        }

        if (action === 'approve') {
            tt.status = 'approved';
            tt.deanApprovedBy = req.user._id;
            tt.approvedBy = req.user._id;
            tt.approvedAt = new Date();
            tt.rejectionReason = '';
        } else if (action === 'reject') {
            if (!rejectionReason || !rejectionReason.trim()) {
                return res.status(400).json({ message: 'Rejection reason is mandatory when rejecting a timetable' });
            }
            tt.status = 'rejected';
            tt.rejectionReason = rejectionReason.trim();
        } else {
            return res.status(400).json({ message: 'action must be approve or reject' });
        }
        await tt.save();

        // ── Notify the HOD (createdBy) of the decision ────────────────────────
        if (tt.createdBy) {
            try {
                const deanUser = await User.findById(req.user._id).select('name');
                const isApproved = action === 'approve';
                await notifyUser(tt.createdBy, {
                    title: isApproved ? 'Timetable Approved ✓' : 'Timetable Rejected',
                    message: isApproved
                        ? `Your ${department} Sem ${sem} timetable Version ${tt.versionNumber} has been approved by ${deanUser?.name || 'the Dean'}. You may now publish it.`
                        : `Your ${department} Sem ${sem} timetable Version ${tt.versionNumber} was rejected by ${deanUser?.name || 'the Dean'}. Reason: ${rejectionReason}`,
                    source: 'academic',
                    createdBy: req.user._id
                });
            } catch (notifErr) {
                console.warn('[Timetable] HOD notification failed:', notifErr.message);
            }
        }

        res.json({ message: `Timetable ${action}d successfully`, timetable: tt });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @desc   HOD publishes the approved timetable (Atomic Active Version Swap)
// @route  PATCH /api/timetable/publish
// @access HOD
const publishTimetable = async (req, res) => {
    try {
        const { program, course, department, semester, slotPattern, timetableId } = req.body;
        const sem = parseInt(semester);

        let tt = null;
        if (timetableId) {
            tt = await Timetable.findById(timetableId);
        } else {
            tt = await Timetable.findOne({
                program,
                course,
                department,
                semester: sem,
                slotPattern,
                status: 'approved'
            }).sort({ versionNumber: -1 });
        }

        if (!tt) return res.status(404).json({ message: 'No approved timetable found to publish' });
        
        // SERVER-SIDE STRICT ENFORCEMENT: ONLY APPROVED TIMETABLES CAN BE PUBLISHED
        if (tt.status !== 'approved') {
            return res.status(400).json({ message: 'Timetable must be approved by the Dean before publishing' });
        }

        const selected = tt.generatedOptions[tt.selectedOptionIndex];
        if (!selected || !selected.divisions || selected.divisions.length === 0) {
            return res.status(400).json({ message: 'Selected option schedule is missing or invalid' });
        }

        // ── ATOMIC ACTIVE SWAP (ARCHIVE PREVIOUS, ACTIVATE APPROVED) ──────────
        // 1. Archive previous active published version
        await Timetable.updateMany(
            {
                program,
                course,
                department,
                semester: sem,
                isActive: true,
                _id: { $ne: tt._id }
            },
            {
                $set: {
                    status: 'archived',
                    isActive: false,
                    archivedAt: new Date()
                }
            }
        );

        // 2. Set new timetable to PUBLISHED and ACTIVE
        tt.publishedSchedule = selected.divisions;
        tt.status = 'published';
        tt.isActive = true;
        tt.publishedAt = new Date();
        tt.publishedBy = req.user._id;
        await tt.save();

        // ── 3. Notify all faculty in the department that the timetable is live ──
        try {
            const deptFaculty = await User.find({
                role: 'faculty',
                department: { $regex: new RegExp(`^${department.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
            }).select('_id');

            for (const member of deptFaculty) {
                if (String(member._id) === String(req.user._id)) continue;
                await notifyUser(member._id, {
                    title: 'Timetable Published 📅',
                    message: `The ${department} Sem ${sem} timetable (${program} ${course}) Version ${tt.versionNumber} has been published. Your teaching schedule is now live.`,
                    source: 'academic',
                    createdBy: req.user._id
                });
            }

            const deptStudents = await User.find({
                role: 'student',
                department: { $regex: new RegExp(`^${department.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
                semester: sem
            }).select('_id');

            for (const st of deptStudents) {
                await notifyUser(st._id, {
                    title: 'New Timetable Published 📅',
                    message: `Your class timetable Version ${tt.versionNumber} has been published and is now active.`,
                    source: 'academic',
                    createdBy: req.user._id
                });
            }
        } catch (notifErr) {
            console.warn('[Timetable] Publish notification warning:', notifErr.message);
        }

        res.json({ message: 'Timetable published successfully. Version is now active.', timetable: tt });
    } catch (err) {
        console.error('[Publish Timetable Error]', err);
        res.status(500).json({ message: err.message });
    }
};

// @desc   Student views their division's published timetable
// @route  GET /api/timetable/student-view
// @access student
const getStudentTimetable = async (req, res) => {
    try {
        const student = req.user;
        if (!student.department || !student.semester || !student.division) {
            return res.status(400).json({ message: 'Student profile incomplete (department/semester/division missing)' });
        }

        // ── Resolve required pattern from student's shift timing ──────────────
        const requiredPattern = shiftToPattern(student.shiftTiming);
        // Build base query — include slotPattern filter only when shift is set
        const patternQuery = requiredPattern ? { slotPattern: requiredPattern } : {};

        // ── Step 1: Try to find a currently published timetable ──
        let tt = await Timetable.findOne({
            program: student.programs,
            course: student.course,
            department: student.department,
            semester: student.semester,
            status: 'published',
            ...patternQuery
        });

        if (!tt) {
            // Normalized dept name fallback for published
            const allTTs = await Timetable.find({
                program: student.programs,
                course: student.course,
                semester: student.semester,
                status: 'published',
                ...patternQuery
            });
            tt = allTTs.find(t => deptsMatch(t.department, student.department));
        }

        let activeSchedule = null;
        let activePattern = null;

        if (tt) {
            // A fully published timetable exists and matches the shift — use it
            activeSchedule = tt.publishedSchedule;
            activePattern = tt.slotPattern;
        } else {
            // ── Step 2: No published timetable — fall back to the previous
            //    published snapshot while the new draft awaits approval/publish ──
            let anyTT = await Timetable.findOne({
                program: student.programs,
                course: student.course,
                department: student.department,
                semester: student.semester
            });
            if (!anyTT) {
                const allTTs = await Timetable.find({
                    program: student.programs,
                    course: student.course,
                    semester: student.semester
                });
                anyTT = allTTs.find(t => deptsMatch(t.department, student.department));
            }

            if (anyTT && anyTT.previousPublishedSchedule?.length > 0) {
                const prevPattern = anyTT.previousSlotPattern || anyTT.slotPattern;
                // Only serve the snapshot if its pattern matches the student's shift
                if (!requiredPattern || prevPattern === requiredPattern) {
                    activeSchedule = anyTT.previousPublishedSchedule;
                    activePattern = prevPattern;
                }
            }
        }

        if (!activeSchedule || activeSchedule.length === 0) {
            const shiftLabel = student.shiftTiming ? ` for your shift (${student.shiftTiming})` : '';
            return res.status(404).json({ message: `No published timetable found${shiftLabel}. Please wait for the HOD to publish the schedule.` });
        }

        const divSchedule = activeSchedule.find(d => d.division === student.division);
        if (!divSchedule) return res.status(404).json({ message: 'Your division has no timetable in the published schedule' });

        res.json({ slotPattern: activePattern, department: student.department, semester: student.semester, division: student.division, schedule: divSchedule.schedule });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @desc   Faculty views their personal timetable (across all divisions they teach)
// @route  GET /api/timetable/faculty-view
// @access faculty
const getFacultyTimetable = async (req, res) => {
    try {
        const faculty = req.user;

        // ── Resolve required pattern from faculty's shift timing ──────────────
        const requiredPattern = shiftToPattern(faculty.shiftTiming);

        // Find all published timetables for this faculty's department,
        // filtered by pattern if the faculty has a shift assigned
        const allPublished = await Timetable.find({ status: 'published' });
        const deptPublished = allPublished.filter(t =>
            deptsMatch(t.department, faculty.department) &&
            (!requiredPattern || t.slotPattern === requiredPattern)
        );

        // Also find any non-published timetables that carry a previousPublishedSchedule snapshot
        // so faculty can see their schedule while a new draft is under review
        const allAny = await Timetable.find({ status: { $ne: 'published' } });
        const deptWithSnapshot = allAny.filter(
            t => deptsMatch(t.department, faculty.department) &&
                 t.previousPublishedSchedule?.length > 0 &&
                 // Snapshot pattern check
                 (!requiredPattern || (t.previousSlotPattern || t.slotPattern) === requiredPattern)
        );

        // Merge: prefer fully published, fall back to snapshot for semesters not yet re-published
        const publishedSemesterIds = new Set(deptPublished.map(t => `${t.program}-${t.course}-${t.semester}`));
        const snapshotTimetables = deptWithSnapshot.filter(
            t => !publishedSemesterIds.has(`${t.program}-${t.course}-${t.semester}`)
        );

        const personalSlots = [];

        // Helper to scan slots from a schedule array
        const scanSchedule = (scheduleArr, tt, useSnapshot) => {
            const slotsPattern = useSnapshot ? tt.previousSlotPattern || tt.slotPattern : tt.slotPattern;
            for (const divSched of scheduleArr) {
                for (const dayObj of divSched.schedule) {
                    for (let slotIdx = 0; slotIdx < dayObj.slots.length; slotIdx++) {
                        const slot = dayObj.slots[slotIdx];
                        if (!slot.isEmpty && slot.teachingStaff && slot.teachingStaff.toString() === faculty._id.toString()) {
                            personalSlots.push({
                                semester: tt.semester,
                                slotPattern: slotsPattern,
                                division: divSched.division,
                                day: dayObj.day,
                                slotIndex: slotIdx,
                                subject: slot.subject,
                                isLab: slot.isLab,
                                room: slot.room || null,
                                roomName: slot.roomName || '',
                                buildingName: slot.buildingName || ''
                            });
                        }
                    }
                }
            }
        };

        for (const tt of deptPublished) scanSchedule(tt.publishedSchedule, tt, false);
        for (const tt of snapshotTimetables) scanSchedule(tt.previousPublishedSchedule, tt, true);

        res.json(personalSlots);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @desc   Get specific timetable for a division (HOD management view)
// @route  GET /api/timetable
// @access HOD
const getTimetable = async (req, res) => {
    try {
        const { program, course, department, semester, division, slotPattern } = req.query;
        if (!program || !course || !department || !semester || !division) {
            return res.status(400).json({ message: 'program, course, department, semester and division are required' });
        }

        // Try exact match first (prefer active published), then fallback
        let tt = await Timetable.findOne({
            program,
            course,
            department,
            semester: parseInt(semester),
            ...(slotPattern ? { slotPattern } : {}),
            isActive: true,
            status: 'published'
        });

        if (!tt) {
            tt = await Timetable.findOne({
                program,
                course,
                department,
                semester: parseInt(semester),
                ...(slotPattern ? { slotPattern } : {})
            }).sort({ versionNumber: -1 });
        }
        
        if (!tt) {
            const allTTs = await Timetable.find({
                program,
                course,
                semester: parseInt(semester),
                ...(slotPattern ? { slotPattern } : {})
            }).sort({ versionNumber: -1 });
            tt = allTTs.find(t => deptsMatch(t.department, department) && (t.isActive || t.status === 'published'))
                 || allTTs.find(t => deptsMatch(t.department, department));
        }

        if (!tt) return res.status(404).json({ message: 'Timetable not found' });

        // Find division schedule in any of the options or published schedule
        // For HOD view, they might be editing a draft option. 
        // Based on DeptTimetable.jsx logic, it expects { schedule, status, slotPattern }
        
        let divisionSchedule = null;
        if (tt.status === 'published' && tt.publishedSchedule && tt.publishedSchedule.length > 0) {
            divisionSchedule = tt.publishedSchedule.find(d => d.division === division);
        } else if (tt.selectedOptionIndex !== null && tt.selectedOptionIndex !== undefined && tt.generatedOptions?.[tt.selectedOptionIndex]) {
            divisionSchedule = tt.generatedOptions[tt.selectedOptionIndex].divisions.find(d => d.division === division);
        } else if (tt.generatedOptions && tt.generatedOptions.length > 0) {
            // Default to first option if nothing selected and still draft
            divisionSchedule = tt.generatedOptions[0].divisions.find(d => d.division === division);
        }

        res.json({
            schedule: divisionSchedule ? divisionSchedule.schedule : buildEmptySchedule(),
            status: tt.status,
            slotPattern: tt.slotPattern,
            versionNumber: tt.versionNumber,
            timetableVersionId: tt.timetableVersionId,
            isActive: tt.isActive
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @desc   Get HOD's own timetable status with active timetable summary & versions
// @route  GET /api/timetable/my
// @access HOD
const getMyTimetable = async (req, res) => {
    try {
        const { program, course, department, semester, slotPattern, versionNumber } = req.query;
        const targetProgram = program || req.user.programs;
        const targetCourse = course || req.user.course;
        const targetDept = department || req.user.department;
        const sem = semester ? parseInt(semester) : null;

        // 1. Fetch active published timetable summary for this curriculum
        const activeFilter = {
            program: targetProgram,
            course: targetCourse,
            department: targetDept,
            isActive: true,
            status: 'published'
        };
        if (sem) activeFilter.semester = sem;
        if (slotPattern) activeFilter.slotPattern = slotPattern;

        let activeTT = await Timetable.findOne(activeFilter)
            .populate('publishedBy', 'name')
            .populate('createdBy', 'name');

        if (!activeTT) {
            const allActive = await Timetable.find({
                program: targetProgram,
                course: targetCourse,
                isActive: true,
                status: 'published',
                ...(sem ? { semester: sem } : {}),
                ...(slotPattern ? { slotPattern } : {})
            }).populate('publishedBy', 'name').populate('createdBy', 'name');
            activeTT = allActive.find(t => deptsMatch(t.department, targetDept));
        }

        // 2. Resolve working or requested timetable
        let query = { program: targetProgram, course: targetCourse, department: targetDept };
        if (sem) query.semester = sem;
        if (slotPattern) query.slotPattern = slotPattern;

        let tt = null;
        if (versionNumber) {
            query.versionNumber = parseInt(versionNumber);
            tt = await Timetable.findOne(query)
                .populate('createdBy', 'name')
                .populate('deanApprovedBy', 'name')
                .populate('publishedBy', 'name');
        } else {
            // First look for any in-progress working draft / pending / approved / rejected version
            const workingQuery = {
                ...query,
                status: { $in: ['draft', 'pending_approval', 'approved', 'rejected'] }
            };
            tt = await Timetable.findOne(workingQuery)
                .sort({ versionNumber: -1 })
                .populate('createdBy', 'name')
                .populate('deanApprovedBy', 'name')
                .populate('publishedBy', 'name');

            // If no in-progress draft, fall back to active published, or highest version
            if (!tt) {
                if (activeTT) {
                    tt = activeTT;
                } else {
                    tt = await Timetable.findOne(query)
                        .sort({ versionNumber: -1 })
                        .populate('createdBy', 'name')
                        .populate('deanApprovedBy', 'name')
                        .populate('publishedBy', 'name');
                }
            }
        }

        // Normalized fallback if still not found
        if (!tt) {
            const searchQ = { program: targetProgram, course: targetCourse };
            if (sem) searchQ.semester = sem;
            if (slotPattern) searchQ.slotPattern = slotPattern;
            const allTTs = await Timetable.find(searchQ)
                .sort({ versionNumber: -1 })
                .populate('createdBy', 'name')
                .populate('deanApprovedBy', 'name')
                .populate('publishedBy', 'name');
            tt = allTTs.find(t => deptsMatch(t.department, targetDept));
        }

        if (!tt) return res.status(404).json({ message: 'No timetable found' });

        // Get list of all available versions
        const versionList = await Timetable.find({
            program: targetProgram,
            course: targetCourse,
            department: targetDept,
            ...(sem ? { semester: sem } : {}),
            ...(slotPattern ? { slotPattern } : {})
        })
        .select('versionNumber timetableVersionId status isActive slotPattern createdAt publishedAt')
        .sort({ versionNumber: -1 });

        const respObj = tt.toObject();
        respObj.activeTimetable = activeTT ? {
            _id: activeTT._id,
            versionNumber: activeTT.versionNumber,
            timetableVersionId: activeTT.timetableVersionId,
            slotPattern: activeTT.slotPattern,
            status: activeTT.status,
            isActive: activeTT.isActive,
            publishedAt: activeTT.publishedAt,
            publishedByName: activeTT.publishedBy?.name || 'Authorized HOD'
        } : null;
        respObj.availableVersions = versionList;

        res.json(respObj);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @desc   Get all versions of timetables for a curriculum
// @route  GET /api/timetable/versions
// @access HOD, Dean, Admin
const getTimetableVersions = async (req, res) => {
    try {
        const { program, course, department, semester, slotPattern } = req.query;
        const targetProgram = program || req.user.programs;
        const targetCourse = course || req.user.course;
        const targetDept = department || req.user.department;
        const sem = semester ? parseInt(semester) : null;

        const query = {
            program: targetProgram,
            course: targetCourse,
            department: targetDept,
            ...(sem ? { semester: sem } : {}),
            ...(slotPattern ? { slotPattern } : {})
        };

        const versions = await Timetable.find(query)
            .select('versionNumber timetableVersionId status isActive slotPattern createdAt publishedAt submittedAt approvedAt batchIndex rejectionReason')
            .populate('createdBy', 'name')
            .populate('approvedBy', 'name')
            .populate('publishedBy', 'name')
            .sort({ versionNumber: -1 });

        res.json(versions);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @desc   Dean views a specific timetable detail (including selected option)
// @route  GET /api/timetable/dean-view
// @access Dean
const getDeanView = async (req, res) => {
    try {
        const { program, course, department, semester, slotPattern, timetableId, versionNumber } = req.query;
        if (!slotPattern) {
            return res.status(400).json({ message: 'slotPattern is required' });
        }
        let tt = null;
        if (timetableId) {
            tt = await Timetable.findById(timetableId).populate('createdBy', 'name department');
        } else if (versionNumber) {
            tt = await Timetable.findOne({
                program,
                course,
                department,
                semester: parseInt(semester),
                slotPattern,
                versionNumber: parseInt(versionNumber)
            }).populate('createdBy', 'name department');
        } else {
            // Find pending_approval first, or latest version
            tt = await Timetable.findOne({
                program,
                course,
                department,
                semester: parseInt(semester),
                slotPattern,
                status: 'pending_approval'
            }).sort({ versionNumber: -1 }).populate('createdBy', 'name department');

            if (!tt) {
                tt = await Timetable.findOne({
                    program,
                    course,
                    department,
                    semester: parseInt(semester),
                    slotPattern
                }).sort({ versionNumber: -1 }).populate('createdBy', 'name department');
            }
        }

        if (!tt) {
            const allTTs = await Timetable.find({ program, course, semester: parseInt(semester), slotPattern })
                .sort({ versionNumber: -1 })
                .populate('createdBy', 'name department');
            tt = allTTs.find(t => deptsMatch(t.department, department));
        }
        if (!tt) return res.status(404).json({ message: 'Timetable not found' });
        res.json(tt);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @desc   Dean views approval history (approved, rejected, published)
// @route  GET /api/timetable/approval-history
// @access Dean
const getApprovalHistory = async (req, res) => {
    try {
        const history = await Timetable.find({
            status: { $in: ['approved', 'rejected', 'published'] }
        })
            .populate('createdBy', 'name department')
            .populate('deanApprovedBy', 'name')
            .sort({ updatedAt: -1 });
        res.json(history);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @desc   HOD views their department's full timetable history
// @route  GET /api/timetable/hod-history
// @access HOD
const getHodTimetableHistory = async (req, res) => {
    try {
        const { program, course, department } = req.query;
        const targetDept = department || req.user.department;
        const targetProgram = program || req.user.programs;
        const targetCourse = course || req.user.course;

        const history = await Timetable.find({
            program: targetProgram,
            course: targetCourse,
            department: targetDept,
            status: { $in: ['published', 'approved', 'rejected', 'pending_approval'] }
        })
            .populate('createdBy', 'name')
            .populate('deanApprovedBy', 'name')
            .sort({ updatedAt: -1 })
            .select('-generatedOptions -previousPublishedSchedule -publishedSchedule');

        res.json(history);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// ── Timetable Conflict Validation Engine ──────────────────────────────────────
const validateTimetableScheduleInternal = async (schedule, tt) => {
    const conflicts = [];
    let totalSlots = 0;
    let occupiedSlots = 0;
    let facultyAssignedCount = 0;
    let roomAssignedCount = 0;

    if (!schedule || !Array.isArray(schedule) || schedule.length === 0) {
        return {
            isValid: false,
            conflicts: ['Timetable does not contain any division schedules.'],
            stats: { facultyCoverage: 0, roomCoverage: 0, totalSlots: 0, occupiedSlots: 0 }
        };
    }

    const facultySlotMap = new Map(); // key: facultyId_day_slotIdx -> divName
    const roomSlotMap = new Map();    // key: roomId_day_slotIdx -> divName
    const inactiveRoomIds = new Set();

    // Collect all room IDs to verify active status in Room collection
    const allRoomIds = [];
    for (const div of schedule) {
        for (const daySchedule of (div.schedule || [])) {
            for (const slot of (daySchedule.slots || [])) {
                if (slot && !slot.isEmpty && slot.room) {
                    allRoomIds.push(slot.room);
                }
            }
        }
    }

    if (allRoomIds.length > 0) {
        try {
            const roomsInDb = await Room.find({ _id: { $in: allRoomIds } }).select('_id status name number');
            const roomStatusMap = new Map(roomsInDb.map(r => [r._id.toString(), r.status]));
            for (const rId of allRoomIds) {
                const status = roomStatusMap.get(rId.toString());
                if (!status || status !== 'Active') {
                    inactiveRoomIds.add(rId.toString());
                }
            }
        } catch {
            // Non-blocking fallback
        }
    }

    // Check internal conflicts across divisions
    for (const div of schedule) {
        const divName = div.division || 'Unknown Division';
        for (const daySchedule of (div.schedule || [])) {
            const day = daySchedule.day;
            const slots = daySchedule.slots || [];

            for (let slotIdx = 0; slotIdx < slots.length; slotIdx++) {
                const slot = slots[slotIdx];
                totalSlots++;
                if (!slot || slot.isEmpty) continue;

                occupiedSlots++;
                const slotNum = slot.slotNumber || (slotIdx + 1);

                // Missing subject check
                if (!slot.subject || !slot.subject.trim()) {
                    conflicts.push(`Division ${divName}: Slot ${slotNum} on ${day} is occupied but missing subject name`);
                }

                // Faculty check
                const fId = slot.teachingStaff ? slot.teachingStaff.toString() : null;
                const fName = slot.teachingStaffName || 'Faculty';
                if (fId || slot.teachingStaffName) {
                    facultyAssignedCount++;
                    if (fId) {
                        const fKey = `${fId}_${day}_${slotIdx}`;
                        if (facultySlotMap.has(fKey)) {
                            conflicts.push(`Faculty conflict: ${fName} is scheduled in multiple classes on ${day} Slot ${slotNum} (Divisions ${facultySlotMap.get(fKey)} and ${divName})`);
                        } else {
                            facultySlotMap.set(fKey, divName);
                        }
                    }
                } else {
                    conflicts.push(`Division ${divName}: "${slot.subject || `Slot ${slotNum}`}" on ${day} has no assigned faculty`);
                }

                // Room check
                const rId = slot.room ? slot.room.toString() : null;
                const rName = slot.roomName || 'Room';
                if (rId || slot.roomName) {
                    roomAssignedCount++;
                    if (rId) {
                        if (inactiveRoomIds.has(rId)) {
                            conflicts.push(`Inactive Room: Room ${rName} assigned to Division ${divName} on ${day} Slot ${slotNum} is currently inactive or in maintenance`);
                        }
                        const rKey = `${rId}_${day}_${slotIdx}`;
                        if (roomSlotMap.has(rKey)) {
                            conflicts.push(`Room conflict: Room ${rName} is double-booked on ${day} Slot ${slotNum} (Divisions ${roomSlotMap.get(rKey)} and ${divName})`);
                        } else {
                            roomSlotMap.set(rKey, divName);
                        }
                    }
                }
            }
        }
    }

    const facultyCoverage = occupiedSlots > 0 ? Math.round((facultyAssignedCount / occupiedSlots) * 100) : 0;
    const roomCoverage = occupiedSlots > 0 ? Math.round((roomAssignedCount / occupiedSlots) * 100) : 0;

    return {
        isValid: conflicts.length === 0,
        conflicts,
        stats: {
            facultyCoverage,
            roomCoverage,
            totalSlots,
            occupiedSlots,
            divisionsCount: schedule.length
        }
    };
};

// @desc    Get all timetables for Academic Admin (with true database status, metrics & schedule)
// @route   GET /api/timetable/admin-view
// @access  Private/Admin (requires 'Timetable Management' permission)
const getAdminTimetableView = async (req, res) => {
    try {
        const { department, status, semester } = req.query;
        const filter = {};
        if (department) filter.department = department;
        if (status) filter.status = status;
        if (semester) filter.semester = Number(semester);

        const timetables = await Timetable.find(filter)
            .select('program course department semester status slotPattern createdBy updatedAt publishedAt publishedSchedule generatedOptions selectedOptionIndex')
            .populate('createdBy', 'name email facultyPosition')
            .sort({ department: 1, semester: 1, updatedAt: -1 });

        const summary = await Promise.all(timetables.map(async tt => {
            const activeSchedule = (tt.publishedSchedule && tt.publishedSchedule.length > 0)
                ? tt.publishedSchedule
                : (tt.generatedOptions?.[tt.selectedOptionIndex]?.divisions || tt.generatedOptions?.[0]?.divisions || []);

            const validation = await validateTimetableScheduleInternal(activeSchedule, tt);

            return {
                _id: tt._id,
                program: tt.program,
                course: tt.course,
                department: tt.department,
                semester: tt.semester,
                status: tt.status,
                slotPattern: tt.slotPattern,
                createdBy: tt.createdBy,
                updatedAt: tt.updatedAt,
                publishedAt: tt.publishedAt || null,
                divisionsCount: activeSchedule.length,
                publishedSchedule: activeSchedule,
                isDraft: tt.status !== 'published',
                stats: validation.stats,
                conflictCount: validation.conflicts.length,
                conflicts: validation.conflicts
            };
        }));

        res.json(summary);
    } catch (error) {
        console.error('Admin timetable view error:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Validate a timetable for conflicts
// @route   POST /api/timetable/:id/validate
// @access  Private (Admin with Timetable Management or Faculty HOD)
const validateTimetableForAdmin = async (req, res) => {
    try {
        const tt = await Timetable.findById(req.params.id);
        if (!tt) return res.status(404).json({ message: 'Timetable not found' });

        const activeSchedule = (tt.publishedSchedule && tt.publishedSchedule.length > 0)
            ? tt.publishedSchedule
            : (tt.generatedOptions?.[tt.selectedOptionIndex]?.divisions || tt.generatedOptions?.[0]?.divisions || []);

        const result = await validateTimetableScheduleInternal(activeSchedule, tt);
        res.json(result);
    } catch (error) {
        console.error('Validate timetable error:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Publish a timetable after strict conflict validation
// @route   PATCH /api/timetable/:id/publish
// @access  Private (Admin with Timetable Management or Faculty HOD)
const publishTimetableAdmin = async (req, res) => {
    try {
        const tt = await Timetable.findById(req.params.id);
        if (!tt) return res.status(404).json({ message: 'Timetable not found' });

        const activeSchedule = (tt.publishedSchedule && tt.publishedSchedule.length > 0)
            ? tt.publishedSchedule
            : (tt.generatedOptions?.[tt.selectedOptionIndex]?.divisions || tt.generatedOptions?.[0]?.divisions || []);

        const validation = await validateTimetableScheduleInternal(activeSchedule, tt);
        if (!validation.isValid) {
            return res.status(400).json({
                message: `Cannot publish timetable. ${validation.conflicts.length} conflict(s) detected:`,
                conflicts: validation.conflicts
            });
        }

        tt.publishedSchedule = activeSchedule;
        tt.status = 'published';
        tt.publishedAt = new Date();
        tt.previousPublishedSchedule = [];
        await tt.save();

        // Targeted notifications to students and faculty in this department + semester
        try {
            const recipients = await User.find({
                role: { $in: ['student', 'faculty'] },
                department: tt.department,
                ...(tt.semester ? { semester: tt.semester } : {})
            }).select('_id');

            for (const r of recipients) {
                await notifyUser(r._id, {
                    title: 'Authoritative Timetable Published',
                    message: `The official timetable for ${tt.department} (Semester ${tt.semester}) has been published.`,
                    createdBy: req.user._id,
                    source: 'academic'
                });
            }
        } catch (notifErr) {
            console.error('Notification dispatch error on timetable publish:', notifErr.message);
        }

        res.json({ message: 'Timetable validated and published successfully', timetable: tt });
    } catch (error) {
        console.error('Publish timetable admin error:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc   HOD notifies facilities authority about room shortages
// @route  POST /api/timetable/notify-room-shortage
// @access HOD
const notifyRoomShortage = async (req, res) => {
    try {
        const { department, semester, program, course, slotPattern, unallocatedSessions } = req.body;
        const count = unallocatedSessions?.length || 0;
        const dept = department || req.user.department;

        const title = `Room Shortage Alert: ${dept} Sem ${semester}`;
        const message = `HOD ${req.user.name} reported that ${count} session(s) in ${dept} Semester ${semester} (Pattern ${slotPattern || 'A'}) could not be allocated rooms due to facility constraints. Please review and provision rooms.`;

        // Create alert notifications targeted to Facilities Manager and Admin
        await Notification.create({
            title,
            message,
            targetRole: 'staff',
            targetPosition: 'Facilities Manager',
            source: 'facilities',
            createdBy: req.user._id
        });

        await Notification.create({
            title,
            message,
            targetRole: 'admin',
            source: 'facilities',
            createdBy: req.user._id
        });

        res.json({ message: 'Facilities authority notified successfully', count });
    } catch (err) {
        console.error('Notify room shortage error:', err);
        res.status(500).json({ message: err.message });
    }
};

module.exports = {
    getDeptData,
    generateTimetable,
    selectOption,
    sendForApproval,
    getPendingApprovals,
    deanAction,
    publishTimetable,
    getStudentTimetable,
    getFacultyTimetable,
    getMyTimetable,
    getTimetableVersions,
    getDeanView,
    getApprovalHistory,
    getHodTimetableHistory,
    getTimetable,
    getAdminTimetableView,
    validateTimetableForAdmin,
    publishTimetableAdmin,
    validateTimetableScheduleInternal,
    notifyRoomShortage
};

