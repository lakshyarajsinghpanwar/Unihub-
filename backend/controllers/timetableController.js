const Timetable = require('../models/Timetable');
const User = require('../models/User');
const Subject = require('../models/Subject');
const { normalizeDepartmentName } = require('../utils/departmentUtils');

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
 */
function generateOneOption(divisions, subjectList, facultyMap, seed) {
    // faculty conflict tracker: `facultyId-day-slotIdx` => true
    const facultyConflicts = new Set();

    const divisionSchedules = divisions.map((division, divIdx) => {
        const schedule = buildEmptySchedule();

        // Track slots used in this division on each day
        const divisionUsed = {}; // day => Set of slot indices

        for (const s of schedule) {
            divisionUsed[s.day] = new Set();
        }

        // Build a week plan: decide beforehand how many times each subject appears
        // Theory: 1-2x/week, Lab: 1x/week (occupies 2 consecutive slots)
        const plan = []; // { subject, isLab, faculty }
        const shuffledSubjects = shuffleArray(subjectList);

        for (const subj of shuffledSubjects) {
            const facList = facultyMap.get(subj.name) || [];
            // Rotate faculty across divisions
            const facultyForDiv = facList[divIdx % facList.length] || facList[0];
            if (!facultyForDiv) continue;

            const repetitions = subj.isLab ? 1 : 2; // labs once, theory twice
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
                        const fKey1 = `${entry.faculty._id}-${day}-${si}`;
                        const fKey2 = `${entry.faculty._id}-${day}-${si + 1}`;
                        if (facultyConflicts.has(fKey1) || facultyConflicts.has(fKey2)) continue;

                        // Assign
                        daySchedule.slots[si] = {
                            ...daySchedule.slots[si],
                            subject: entry.subject, teachingStaff: entry.faculty._id,
                            teachingStaffName: entry.faculty.name, isLab: true, labSlotLength: 2, isEmpty: false
                        };
                        daySchedule.slots[si + 1] = {
                            ...daySchedule.slots[si + 1],
                            subject: entry.subject + ' (cont.)', teachingStaff: entry.faculty._id,
                            teachingStaffName: entry.faculty.name, isLab: true, labSlotLength: 1, isEmpty: false
                        };
                        used.add(si);
                        used.add(si + 1);
                        facultyConflicts.add(fKey1);
                        facultyConflicts.add(fKey2);
                        assigned = true;
                        break;
                    }
                } else {
                    // Find a free slot
                    const freeSlots = [];
                    for (let si = 0; si < SLOT_COUNT; si++) {
                        if (!used.has(si) && !facultyConflicts.has(`${entry.faculty._id}-${day}-${si}`)) {
                            freeSlots.push(si);
                        }
                    }
                    if (freeSlots.length === 0) continue;
                    const si = freeSlots[Math.floor(Math.random() * freeSlots.length)];
                    const fKey = `${entry.faculty._id}-${day}-${si}`;

                    daySchedule.slots[si] = {
                        ...daySchedule.slots[si],
                        subject: entry.subject, teachingStaff: entry.faculty._id,
                        teachingStaffName: entry.faculty.name, isLab: false, labSlotLength: 1, isEmpty: false
                    };
                    used.add(si);
                    facultyConflicts.add(fKey);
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
        const { program, course, department, semester } = req.query;
        if (!department || !semester || !program || !course) {
            return res.status(400).json({ message: 'program, course, department and semester are required' });
        }

        const sem = parseInt(semester);

        // Divisions: from students
        const students = await User.find({ role: 'student', programs: program, course, department, semester: sem }).select('division');
        const divisions = [...new Set(students.map(s => s.division).filter(Boolean))].sort();

        // Subjects from Master Collection
        const deptSubjects = await Subject.find({ program, course, department, semester: sem });
        
        if (deptSubjects.length === 0) {
            console.log(`[Timetable] No subjects found in master for ${department} Sem ${sem}`);
        }

        // Faculty per subject (Flexible matching)
        const facultyBySubject = {};
        for (const subj of deptSubjects) {
            // Match if faculty has subject name in their list (even with codes like "Math (CS101)")
            // We escape special characters in subject name just in case
            const escapedName = subj.subjectName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const facList = await User.find({
                role: 'faculty', 
                department, 
                subjects: { $regex: new RegExp(`^${escapedName}`, 'i') }
            }).select('name subjects facultyPosition');
            
            facultyBySubject[subj.subjectName] = facList.map(f => ({ 
                _id: f._id, 
                name: f.name, 
                position: f.facultyPosition 
            }));
        }

        res.json({ 
            divisions, 
            subjects: deptSubjects.map(s => ({ name: s.subjectName, isLab: s.isLab })), 
            facultyBySubject 
        });
    } catch (err) {
        console.error('[Timetable Dept Data]', err);
        res.status(500).json({ message: err.message });
    }
};

// @desc   Auto-generate 3-5 timetable options
// @route  POST /api/timetable/generate
// @access HOD
const generateTimetable = async (req, res) => {
    try {
        const { program, course, semester, slotPattern } = req.body;
        // Normalize department to canonical form at entry point
        const department = normalizeDepartmentName(req.body.department);
        if (!program || !course || !department || !semester || !slotPattern) {
            return res.status(400).json({ message: 'program, course, department, semester and slotPattern are required' });
        }
        const sem = parseInt(semester);

        // Load divisions
        const students = await User.find({ role: 'student', programs: program, course, department, semester: sem }).select('division');
        const divisions = [...new Set(students.map(s => s.division).filter(Boolean))].sort();

        if (divisions.length === 0) {
            return res.status(400).json({ message: `No students/divisions found for ${program} ${course} ${department} semester ${sem}. Please register students first.` });
        }

        // Load subjects from master
        const dbSubjects = await Subject.find({ program, course, department, semester: sem });
        const subjectsForGen = dbSubjects.map(s => ({ name: s.subjectName, isLab: s.isLab }));

        if (subjectsForGen.length === 0) {
            return res.status(400).json({ message: `No subjects found in Master for ${department} semester ${sem}.` });
        }

        // Build facultyMap: subjectName -> array of {_id, name}
        const facultyMap = new Map();
        for (const subj of subjectsForGen) {
            const escapedName = subj.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const facList = await User.find({ 
                role: 'faculty', 
                department, 
                subjects: { $regex: new RegExp(`^${escapedName}`, 'i') } 
            }).select('name');
            
            if (facList.length > 0) {
                facultyMap.set(subj.name, facList);
            }
        }

        // Only keep subjects that have at least one faculty assigned
        const assignableSubjects = subjectsForGen.filter(s => facultyMap.has(s.name) && facultyMap.get(s.name).length > 0);

        if (assignableSubjects.length === 0) {
            return res.status(400).json({ message: `No faculty assigned to subjects for ${department} semester ${sem}. Please assign subjects to faculty first.` });
        }

        // Generate exactly 5 options
        const NUM_OPTIONS = 5;
        const generatedOptions = [];
        for (let i = 0; i < NUM_OPTIONS; i++) {
            const divisionSchedules = generateOneOption(divisions, assignableSubjects, facultyMap, i * 7);
            generatedOptions.push({ optionIndex: i, divisions: divisionSchedules });
        }

        // ── Snapshot the current published schedule so students/faculty
        //    continue to see the old timetable during the approval cycle ──
        const existing = await Timetable.findOne({ program, course, department, semester: sem, slotPattern });
        const snapshotSchedule = (existing && existing.status === 'published' && existing.publishedSchedule?.length > 0)
            ? existing.publishedSchedule
            : (existing?.previousPublishedSchedule?.length > 0 ? existing.previousPublishedSchedule : []);
        const snapshotPattern = (existing && existing.status === 'published' && existing.publishedSchedule?.length > 0)
            ? existing.slotPattern
            : (existing?.previousSlotPattern || '');

        // Upsert timetable document
        const timetable = await Timetable.findOneAndUpdate(
            { program, course, department, semester: sem, slotPattern },
            {
                program,
                course,
                department,
                semester: sem,
                slotPattern,
                createdBy: req.user._id,
                status: 'draft',
                generatedOptions,
                selectedOptionIndex: null,
                publishedSchedule: [],
                previousPublishedSchedule: snapshotSchedule,
                previousSlotPattern: snapshotPattern,
                deanApprovedBy: null,
                rejectionReason: '',
                submittedAt: null,
                publishedAt: null
            },
            { returnDocument: 'after', upsert: true }
        );

        res.status(200).json(timetable);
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
        const { program, course, department, semester, optionIndex, slotPattern } = req.body;
        const tt = await Timetable.findOne({ program, course, department, semester: parseInt(semester), slotPattern });
        if (!tt) return res.status(404).json({ message: 'Timetable not found. Generate one first.' });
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
        const { program, course, department, semester, slotPattern } = req.body;
        const sem = parseInt(semester);
        let tt = await Timetable.findOne({ program, course, department, semester: sem, slotPattern });
        if (!tt) {
            const allTTs = await Timetable.find({ program, course, semester: sem, slotPattern });
            tt = allTTs.find(t => deptsMatch(t.department, department));
        }
        if (!tt) return res.status(404).json({ message: 'No timetable found' });
        if (tt.selectedOptionIndex === null || tt.selectedOptionIndex === undefined) {
            return res.status(400).json({ message: 'Please select an option before sending for approval' });
        }
        tt.status = 'pending_approval';
        tt.rejectionReason = '';
        tt.submittedAt = new Date();
        await tt.save();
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
        const { program, course, department, semester, action, rejectionReason, slotPattern } = req.body;
        if (!slotPattern) {
            return res.status(400).json({ message: 'slotPattern is required' });
        }
        let tt = await Timetable.findOne({ program, course, department, semester: parseInt(semester), slotPattern });
        if (!tt) {
            const allTTs = await Timetable.find({ program, course, semester: parseInt(semester), slotPattern });
            tt = allTTs.find(t => deptsMatch(t.department, department));
        }
        if (!tt) return res.status(404).json({ message: 'No timetable found' });
        if (tt.status !== 'pending_approval') {
            return res.status(400).json({ message: 'Timetable is not pending approval' });
        }
        if (action === 'approve') {
            tt.status = 'approved';
            tt.deanApprovedBy = req.user._id;
            tt.rejectionReason = '';
        } else if (action === 'reject') {
            tt.status = 'rejected';
            tt.rejectionReason = rejectionReason || 'Rejected by Dean';
        } else {
            return res.status(400).json({ message: 'action must be approve or reject' });
        }
        await tt.save();
        res.json({ message: `Timetable ${action}d`, timetable: tt });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @desc   HOD publishes the approved timetable
// @route  PATCH /api/timetable/publish
// @access HOD
const publishTimetable = async (req, res) => {
    try {
        const { program, course, department, semester, slotPattern } = req.body;
        const tt = await Timetable.findOne({ program, course, department, semester: parseInt(semester), slotPattern });
        if (!tt) return res.status(404).json({ message: 'No timetable found' });
        if (tt.status !== 'approved') {
            return res.status(400).json({ message: 'Timetable must be approved by the Dean first' });
        }
        // Copy selected option into publishedSchedule
        const selected = tt.generatedOptions[tt.selectedOptionIndex];
        if (!selected) return res.status(400).json({ message: 'Selected option not found' });
        tt.publishedSchedule = selected.divisions;
        tt.status = 'published';
        tt.publishedAt = new Date();
        // ── Clear the old snapshot — the new schedule is now live ──
        tt.previousPublishedSchedule = [];
        tt.previousSlotPattern = '';
        await tt.save();
        res.json({ message: 'Timetable published successfully', timetable: tt });
    } catch (err) {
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
                                roomName: slot.roomName || ''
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

        // Try exact match first (include slotPattern if provided), then normalized fallback
        let tt = await Timetable.findOne({ program, course, department, semester: parseInt(semester), ...(slotPattern ? { slotPattern } : {}) });
        
        if (!tt) {
            const allTTs = await Timetable.find({ program, course, semester: parseInt(semester), ...(slotPattern ? { slotPattern } : {}) });
            tt = allTTs.find(t => deptsMatch(t.department, department));
        }

        if (!tt) return res.status(404).json({ message: 'Timetable not found' });

        // Find division schedule in any of the options or published schedule
        // For HOD view, they might be editing a draft option. 
        // Based on DeptTimetable.jsx logic, it expects { schedule, status, slotPattern }
        
        let divisionSchedule = null;
        if (tt.status === 'published') {
            divisionSchedule = tt.publishedSchedule.find(d => d.division === division);
        } else if (tt.selectedOptionIndex !== null) {
            divisionSchedule = tt.generatedOptions[tt.selectedOptionIndex].divisions.find(d => d.division === division);
        } else if (tt.generatedOptions.length > 0) {
            // Default to first option if nothing selected and still draft
            divisionSchedule = tt.generatedOptions[0].divisions.find(d => d.division === division);
        }

        res.json({
            schedule: divisionSchedule ? divisionSchedule.schedule : buildEmptySchedule(),
            status: tt.status,
            slotPattern: tt.slotPattern
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @desc   Get HOD's own timetable status
// @route  GET /api/timetable/my
// @access HOD
const getMyTimetable = async (req, res) => {
    try {
        const { program, course, department, semester, slotPattern } = req.query;
        const targetProgram = program || req.user.programs;
        const targetCourse = course || req.user.course;
        const targetDept = department || req.user.department;
        const sem = semester ? parseInt(semester) : null;

        // slotPattern is required to disambiguate when both patterns exist
        let query = { program: targetProgram, course: targetCourse, department: targetDept };
        if (sem) query.semester = sem;
        if (slotPattern) query.slotPattern = slotPattern;

        let tt = await Timetable.findOne(query)
            .populate('createdBy', 'name')
            .populate('deanApprovedBy', 'name');

        if (!tt) {
            // Try normalized dept fallback
            const searchQ = { program: targetProgram, course: targetCourse };
            if (sem) searchQ.semester = sem;
            if (slotPattern) searchQ.slotPattern = slotPattern;
            const allTTs = await Timetable.find(searchQ)
                .populate('createdBy', 'name')
                .populate('deanApprovedBy', 'name');
            tt = allTTs.find(t => deptsMatch(t.department, targetDept));
        }

        if (!tt) return res.status(404).json({ message: 'No timetable found' });
        res.json(tt);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// @desc   Dean views a specific timetable detail (including selected option)
// @route  GET /api/timetable/dean-view
// @access Dean
const getDeanView = async (req, res) => {
    try {
        const { program, course, department, semester, slotPattern } = req.query;
        if (!slotPattern) {
            return res.status(400).json({ message: 'slotPattern is required' });
        }
        const filter = { program, course, department, semester: parseInt(semester), slotPattern };
        let tt = await Timetable.findOne(filter)
            .populate('createdBy', 'name department');
        if (!tt) {
            const allTTs = await Timetable.find({ program, course, semester: parseInt(semester), slotPattern })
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

// @desc    Get all timetables for Academic Admin (read-only overview)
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
            .select('department semester status slotPattern createdBy updatedAt publishedSchedule draftSchedules')
            .populate('createdBy', 'name email facultyPosition')
            .sort({ department: 1, semester: 1, updatedAt: -1 });

        // Return summary info plus full data
        const summary = timetables.map(tt => ({
            _id: tt._id,
            department: tt.department,
            semester: tt.semester,
            status: tt.status,
            slotPattern: tt.slotPattern,
            createdBy: tt.createdBy,
            updatedAt: tt.updatedAt,
            divisionsCount: tt.publishedSchedule ? tt.publishedSchedule.length : 0,
            publishedSchedule: tt.publishedSchedule || []
        }));

        res.json(summary);
    } catch (error) {
        console.error('Admin timetable view error:', error);
        res.status(500).json({ message: error.message });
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
    getDeanView,
    getApprovalHistory,
    getHodTimetableHistory,
    getTimetable,
    getAdminTimetableView
};
