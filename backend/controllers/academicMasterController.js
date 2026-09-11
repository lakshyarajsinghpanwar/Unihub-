const Program = require('../models/Program');
const Course = require('../models/Course');
const Department = require('../models/Department');
const Specialization = require('../models/Specialization');
const Curriculum = require('../models/Curriculum');
const Subject = require('../models/Subject');
const fs = require('fs');
const path = require('path');
const { normalizeDepartmentName } = require('../utils/departmentUtils');

// Canonical Department Codes matching User ID generation rules
const CANONICAL_DEPARTMENT_CODES = {
    // B.Tech (700s — non-conflicting range)
    'Computer Science & Engineering': '705',
    'Information Technology': '706',
    'Artificial Intelligence & Data Science': '707',
    'Electronics & Communication Engineering': '708',
    'Mechanical Engineering': '709',
    'Civil Engineering': '710',
    'Electrical Engineering': '711',
    'Computer Applications': '205',
    'Business Administration': '305',
    'Marketing': '306',
    'Finance': '307',
    'Human Resource Management': '308',
    'Data Science': '406',
    'Artificial Intelligence': '407',
    'VLSI Design': '408',
    'Structural Engineering': '409',
    'Human Resources': '507',
    'Operations Management': '508',
    'Business Analytics': '509',
    'Computer Engineering': '605',
    'Electronics Engineering': '610',
    'Automobile Engineering': '611'
};

const CANONICAL_DEPT_SHORT = {
    'Computer Science & Engineering': 'CSE',
    'Information Technology': 'IT',
    'Artificial Intelligence & Data Science': 'AIDS',
    'Electronics & Communication Engineering': 'ECE',
    'Mechanical Engineering': 'ME',
    'Civil Engineering': 'CE',
    'Electrical Engineering': 'EE',
    'Computer Applications': 'CA',
    'Software Development': 'SD',
    'Data Science': 'DS',
    'Machine Learning': 'ML',
    'Business Administration': 'BA',
    'Marketing': 'MKT',
    'Finance': 'FIN',
    'Human Resource Management': 'HRM',
    'Software Engineering': 'SE',
    'Data Analytics': 'DA',
    'Human Resources': 'HR',
    'Operations Management': 'OM',
    'Business Analytics': 'BAN',
    'Computer Engineering': 'CEN',
    'Automobile Engineering': 'AE'
};

// ==========================================
// 1. PROGRAMS
// ==========================================

const getPrograms = async (req, res) => {
    try {
        const { all } = req.query;
        const filter = all === 'true' ? {} : { isActive: true };
        const programs = await Program.find(filter).sort({ name: 1 });
        res.json(programs);
    } catch (error) {
        console.error('Error fetching programs:', error);
        res.status(500).json({ message: 'Server error while fetching programs' });
    }
};

const createProgram = async (req, res) => {
    try {
        const { name, code, description, isActive } = req.body;
        if (!name || !name.trim()) {
            return res.status(400).json({ message: 'Program name is required' });
        }

        const existing = await Program.findOne({ name: name.trim() });
        if (existing) {
            return res.status(400).json({ message: `Program '${name}' already exists` });
        }

        const program = await Program.create({
            name: name.trim(),
            code: code ? code.trim().toUpperCase() : name.trim().substring(0, 4).toUpperCase(),
            description: description || '',
            isActive: isActive !== undefined ? isActive : true
        });

        res.status(201).json(program);
    } catch (error) {
        console.error('Error creating program:', error);
        res.status(500).json({ message: error.message || 'Server error while creating program' });
    }
};

const updateProgram = async (req, res) => {
    try {
        const { name, code, description, isActive } = req.body;
        const program = await Program.findById(req.params.id);
        if (!program) {
            return res.status(404).json({ message: 'Program not found' });
        }

        if (name) program.name = name.trim();
        if (code !== undefined) program.code = code.trim().toUpperCase();
        if (description !== undefined) program.description = description;
        if (isActive !== undefined) program.isActive = isActive;

        await program.save();
        res.json(program);
    } catch (error) {
        console.error('Error updating program:', error);
        res.status(500).json({ message: error.message || 'Server error while updating program' });
    }
};

const deleteProgram = async (req, res) => {
    try {
        const program = await Program.findById(req.params.id);
        if (!program) {
            return res.status(404).json({ message: 'Program not found' });
        }
        await program.deleteOne();
        res.json({ message: 'Program deleted successfully' });
    } catch (error) {
        console.error('Error deleting program:', error);
        res.status(500).json({ message: error.message || 'Server error while deleting program' });
    }
};

// ==========================================
// 2. COURSES
// ==========================================

const getCourses = async (req, res) => {
    try {
        const { program, all } = req.query;
        const filter = {};
        if (program) filter.program = program;
        if (all !== 'true') filter.isActive = true;

        const courses = await Course.find(filter).sort({ name: 1 });
        res.json(courses);
    } catch (error) {
        console.error('Error fetching courses:', error);
        res.status(500).json({ message: 'Server error while fetching courses' });
    }
};

const createCourse = async (req, res) => {
    try {
        const { name, code, program, durationYears, totalSemesters, isActive } = req.body;
        if (!name || !program) {
            return res.status(400).json({ message: 'Course name and program are required' });
        }

        const existing = await Course.findOne({ name: name.trim(), program: program.trim() });
        if (existing) {
            return res.status(400).json({ message: `Course '${name}' already exists in program '${program}'` });
        }

        const course = await Course.create({
            name: name.trim(),
            code: code ? code.trim().toUpperCase() : name.trim().substring(0, 4).toUpperCase(),
            program: program.trim(),
            durationYears: durationYears ? Number(durationYears) : 4,
            totalSemesters: totalSemesters ? Number(totalSemesters) : 8,
            isActive: isActive !== undefined ? isActive : true
        });

        res.status(201).json(course);
    } catch (error) {
        console.error('Error creating course:', error);
        res.status(500).json({ message: error.message || 'Server error while creating course' });
    }
};

const updateCourse = async (req, res) => {
    try {
        const { name, code, program, durationYears, totalSemesters, isActive } = req.body;
        const course = await Course.findById(req.params.id);
        if (!course) {
            return res.status(404).json({ message: 'Course not found' });
        }

        if (name) course.name = name.trim();
        if (code !== undefined) course.code = code.trim().toUpperCase();
        if (program) course.program = program.trim();
        if (durationYears !== undefined) course.durationYears = Number(durationYears);
        if (totalSemesters !== undefined) course.totalSemesters = Number(totalSemesters);
        if (isActive !== undefined) course.isActive = isActive;

        await course.save();
        res.json(course);
    } catch (error) {
        console.error('Error updating course:', error);
        res.status(500).json({ message: error.message || 'Server error while updating course' });
    }
};

const deleteCourse = async (req, res) => {
    try {
        const course = await Course.findById(req.params.id);
        if (!course) {
            return res.status(404).json({ message: 'Course not found' });
        }
        await course.deleteOne();
        res.json({ message: 'Course deleted successfully' });
    } catch (error) {
        console.error('Error deleting course:', error);
        res.status(500).json({ message: error.message || 'Server error while deleting course' });
    }
};

// ==========================================
// 3. DEPARTMENTS
// ==========================================

const getDepartments = async (req, res) => {
    try {
        const { course, all } = req.query;
        const filter = {};
        if (all !== 'true') filter.isActive = true;
        if (course) {
            filter.courses = course;
        }

        let departments = await Department.find(filter).sort({ name: 1 });
        
        // If course filter is applied and no department explicitly lists this course, return all active departments for flexible configuration
        if (course && departments.length === 0) {
            departments = await Department.find(all !== 'true' ? { isActive: true } : {}).sort({ name: 1 });
        }

        res.json(departments);
    } catch (error) {
        console.error('Error fetching departments:', error);
        res.status(500).json({ message: 'Server error while fetching departments' });
    }
};

const createDepartment = async (req, res) => {
    try {
        const { name, code, shortForm, courses, isActive } = req.body;
        if (!name || !code) {
            return res.status(400).json({ message: 'Department name and unique department code are required' });
        }

        const normalizedName = normalizeDepartmentName(name);
        const existing = await Department.findOne({
            $or: [{ name: normalizedName }, { code: code.trim() }]
        });

        if (existing) {
            if (existing.name === normalizedName) {
                return res.status(400).json({ message: `Department '${normalizedName}' already exists` });
            }
            return res.status(400).json({ message: `Department code '${code}' is already used by '${existing.name}'` });
        }

        const department = await Department.create({
            name: normalizedName,
            code: code.trim(),
            shortForm: shortForm ? shortForm.trim().toUpperCase() : (CANONICAL_DEPT_SHORT[normalizedName] || normalizedName.substring(0, 3).toUpperCase()),
            courses: Array.isArray(courses) ? courses : (courses ? [courses] : []),
            isActive: isActive !== undefined ? isActive : true
        });

        res.status(201).json(department);
    } catch (error) {
        console.error('Error creating department:', error);
        res.status(500).json({ message: error.message || 'Server error while creating department' });
    }
};

const updateDepartment = async (req, res) => {
    try {
        const { name, code, shortForm, courses, isActive } = req.body;
        const department = await Department.findById(req.params.id);
        if (!department) {
            return res.status(404).json({ message: 'Department not found' });
        }

        if (name) department.name = normalizeDepartmentName(name);
        if (code) department.code = code.trim();
        if (shortForm !== undefined) department.shortForm = shortForm.trim().toUpperCase();
        if (courses !== undefined) department.courses = Array.isArray(courses) ? courses : [courses];
        if (isActive !== undefined) department.isActive = isActive;

        await department.save();
        res.json(department);
    } catch (error) {
        console.error('Error updating department:', error);
        res.status(500).json({ message: error.message || 'Server error while updating department' });
    }
};

const deleteDepartment = async (req, res) => {
    try {
        const department = await Department.findById(req.params.id);
        if (!department) {
            return res.status(404).json({ message: 'Department not found' });
        }
        await department.deleteOne();
        res.json({ message: 'Department deleted successfully' });
    } catch (error) {
        console.error('Error deleting department:', error);
        res.status(500).json({ message: error.message || 'Server error while deleting department' });
    }
};

// ==========================================
// 4. SPECIALIZATIONS
// ==========================================

const getSpecializations = async (req, res) => {
    try {
        const { department, all } = req.query;
        const filter = {};
        if (all !== 'true') filter.isActive = true;
        if (department) filter.department = department;

        const specs = await Specialization.find(filter).sort({ name: 1 });
        
        // Ensure "Core" is always included in response
        const hasCore = specs.some(s => s.name === 'Core');
        if (!hasCore && department) {
            specs.unshift({
                _id: 'core-spec',
                name: 'Core',
                code: 'Core',
                department: department,
                isActive: true
            });
        }

        res.json(specs);
    } catch (error) {
        console.error('Error fetching specializations:', error);
        res.status(500).json({ message: 'Server error while fetching specializations' });
    }
};

const createSpecialization = async (req, res) => {
    try {
        const { name, code, department, isActive } = req.body;
        if (!name || !department) {
            return res.status(400).json({ message: 'Specialization name and department are required' });
        }

        const existing = await Specialization.findOne({
            department: department.trim(),
            name: name.trim()
        });

        if (existing) {
            return res.status(400).json({ message: `Specialization '${name}' already exists in department '${department}'` });
        }

        const spec = await Specialization.create({
            name: name.trim(),
            code: code ? code.trim() : name.trim(),
            department: department.trim(),
            isActive: isActive !== undefined ? isActive : true
        });

        res.status(201).json(spec);
    } catch (error) {
        console.error('Error creating specialization:', error);
        res.status(500).json({ message: error.message || 'Server error while creating specialization' });
    }
};

const updateSpecialization = async (req, res) => {
    try {
        const { name, code, department, isActive } = req.body;
        const spec = await Specialization.findById(req.params.id);
        if (!spec) {
            return res.status(404).json({ message: 'Specialization not found' });
        }

        if (name) spec.name = name.trim();
        if (code !== undefined) spec.code = code.trim();
        if (department) spec.department = department.trim();
        if (isActive !== undefined) spec.isActive = isActive;

        await spec.save();
        res.json(spec);
    } catch (error) {
        console.error('Error updating specialization:', error);
        res.status(500).json({ message: error.message || 'Server error while updating specialization' });
    }
};

const deleteSpecialization = async (req, res) => {
    try {
        const spec = await Specialization.findById(req.params.id);
        if (!spec) {
            return res.status(404).json({ message: 'Specialization not found' });
        }
        await spec.deleteOne();
        res.json({ message: 'Specialization deleted successfully' });
    } catch (error) {
        console.error('Error deleting specialization:', error);
        res.status(500).json({ message: error.message || 'Server error while deleting specialization' });
    }
};

// ==========================================
// 5. CURRICULUM MAPPING
// ==========================================

const getCurriculums = async (req, res) => {
    try {
        const { program, course, department, specialization, year, semester } = req.query;
        const filter = {};
        if (program) filter.program = program;
        if (course) filter.course = course;
        if (department) filter.department = department;
        if (specialization) filter.specialization = specialization;
        if (year) filter.year = Number(year);
        if (semester) filter.semester = Number(semester);

        const curriculums = await Curriculum.find(filter).sort({ program: 1, course: 1, department: 1, semester: 1 });
        res.json(curriculums);
    } catch (error) {
        console.error('Error fetching curriculums:', error);
        res.status(500).json({ message: 'Server error while fetching curriculums' });
    }
};

// Resolves subjects for student registration and teacher assignment from database curriculum
const getCurriculumSubjects = async (req, res) => {
    try {
        const { program, course, department, specialization, year, semester } = req.query;

        if (!program || !course || !department || !semester) {
            return res.status(400).json({ message: 'program, course, department, and semester are required' });
        }

        const normalizedDept = normalizeDepartmentName(department);
        const spec = specialization || 'Core';
        const sem = Number(semester);
        const yr = year ? Number(year) : Math.ceil(sem / 2);

        // 1. Try finding in Curriculum collection
        let curriculum = await Curriculum.findOne({
            program,
            course,
            department: normalizedDept,
            specialization: spec,
            semester: sem
        });

        if (!curriculum && spec !== 'Core') {
            // Fallback to Core specialization if specific specialization has no custom curriculum
            curriculum = await Curriculum.findOne({
                program,
                course,
                department: normalizedDept,
                specialization: 'Core',
                semester: sem
            });
        }

        if (curriculum && curriculum.subjects && curriculum.subjects.length > 0) {
            return res.json(curriculum.subjects);
        }

        // 2. Fallback to existing Subject collection
        const subjectsFromDb = await Subject.find({
            program,
            course,
            department: normalizedDept,
            semester: sem,
            ...(spec ? { specialization: spec } : {})
        }).sort({ subjectCode: 1 });

        if (subjectsFromDb.length > 0) {
            return res.json(subjectsFromDb.map(s => ({
                subjectCode: s.subjectCode,
                subjectName: s.subjectName,
                credits: s.credits || 0,
                isTheory: s.isTheory !== false,
                isPractical: !!s.isPractical,
                isLab: !!s.isLab,
                subjectType: s.isLab ? 'Lab' : 'Core'
            })));
        }

        res.json([]);
    } catch (error) {
        console.error('Error fetching curriculum subjects:', error);
        res.status(500).json({ message: 'Server error while fetching curriculum subjects' });
    }
};

const upsertCurriculum = async (req, res) => {
    try {
        const { program, course, department, specialization, year, semester, academicSession, subjects } = req.body;

        if (!program || !course || !department || !year || !semester) {
            return res.status(400).json({ message: 'program, course, department, year, and semester are required' });
        }

        if (!Array.isArray(subjects) || subjects.length === 0) {
            return res.status(400).json({ message: 'At least one subject is required for curriculum mapping' });
        }

        // ── Relational Hierarchy Validation ──────────────────────────────────
        // 1. Verify program exists
        const progDoc = await Program.findOne({ name: new RegExp(`^${program.trim()}$`, 'i') });
        if (!progDoc) {
            return res.status(400).json({ message: `Invalid academic combination: Program "${program}" does not exist in master records.` });
        }

        // 2. Verify course belongs to this program
        const courseDoc = await Course.findOne({
            name: new RegExp(`^${course.trim()}$`, 'i'),
            program: new RegExp(`^${program.trim()}$`, 'i')
        });
        if (!courseDoc) {
            return res.status(400).json({ message: `Invalid academic combination: Course "${course}" does not belong to Program "${program}".` });
        }

        // 3. Verify department belongs to this course
        const normalizedDept = normalizeDepartmentName(department);
        const deptDoc = await Department.findOne({
            $or: [
                { name: new RegExp(`^${normalizedDept}$`, 'i') },
                { name: new RegExp(`^${department.trim()}$`, 'i') }
            ]
        });
        if (!deptDoc) {
            return res.status(400).json({ message: `Invalid academic combination: Department "${department}" does not exist.` });
        }
        if (deptDoc.courses && deptDoc.courses.length > 0) {
            const hasCourse = deptDoc.courses.some(c => c.toLowerCase() === course.trim().toLowerCase());
            if (!hasCourse) {
                return res.status(400).json({ message: `Invalid academic combination: Department "${department}" is not mapped to Course "${course}".` });
            }
        }

        // 4. Verify specialization belongs to this department if not 'Core'
        const spec = specialization || 'Core';
        if (spec !== 'Core') {
            const specDoc = await Specialization.findOne({
                name: new RegExp(`^${spec.trim()}$`, 'i'),
                department: new RegExp(`^${deptDoc.name}$`, 'i')
            });
            if (!specDoc) {
                return res.status(400).json({ message: `Invalid academic combination: Specialization "${spec}" does not belong to Department "${department}".` });
            }
        }

        const yr = Number(year);
        const sem = Number(semester);

        const filter = {
            program: progDoc.name,
            course: courseDoc.name,
            department: deptDoc.name,
            specialization: spec,
            year: yr,
            semester: sem
        };

        const update = {
            ...filter,
            academicSession: academicSession || '2026-2027',
            subjects: subjects.map(s => ({
                subjectCode: s.subjectCode.trim().toUpperCase(),
                subjectName: s.subjectName.trim(),
                credits: s.credits ? Number(s.credits) : 0,
                isTheory: s.isTheory !== undefined ? s.isTheory : true,
                isPractical: s.isPractical !== undefined ? s.isPractical : false,
                isLab: s.isLab !== undefined ? s.isLab : false,
                subjectType: s.subjectType || (s.isLab ? 'Lab' : 'Core')
            })),
            isActive: true
        };

        const savedCurriculum = await Curriculum.findOneAndUpdate(
            filter,
            update,
            { new: true, upsert: true, runValidators: true }
        );

        // Also synchronize with Subject collection for 100% backward compatibility
        for (const s of update.subjects) {
            await Subject.findOneAndUpdate(
                {
                    program: filter.program,
                    course: filter.course,
                    department: filter.department,
                    specialization: filter.specialization,
                    year: filter.year,
                    semester: filter.semester,
                    subjectCode: s.subjectCode
                },
                {
                    program: filter.program,
                    course: filter.course,
                    department: filter.department,
                    specialization: filter.specialization,
                    year: filter.year,
                    semester: filter.semester,
                    subjectCode: s.subjectCode,
                    subjectName: s.subjectName,
                    credits: s.credits,
                    isTheory: s.isTheory,
                    isPractical: s.isPractical,
                    isLab: s.isLab
                },
                { upsert: true }
            );
        }

        res.status(200).json(savedCurriculum);
    } catch (error) {
        console.error('Error saving curriculum mapping:', error);
        res.status(500).json({ message: error.message || 'Server error while saving curriculum' });
    }
};

const deleteCurriculum = async (req, res) => {
    try {
        const curriculum = await Curriculum.findById(req.params.id);
        if (!curriculum) {
            return res.status(404).json({ message: 'Curriculum not found' });
        }
        await curriculum.deleteOne();
        res.json({ message: 'Curriculum deleted successfully' });
    } catch (error) {
        console.error('Error deleting curriculum:', error);
        res.status(500).json({ message: error.message || 'Server error while deleting curriculum' });
    }
};

// ==========================================
// 6. DYNAMIC HIERARCHY TREE
// ==========================================

const getHierarchyTree = async (req, res) => {
    try {
        const programs = await Program.find({ isActive: true }).sort({ name: 1 });
        const courses = await Course.find({ isActive: true }).sort({ name: 1 });
        const departments = await Department.find({ isActive: true }).sort({ name: 1 });
        const specializations = await Specialization.find({ isActive: true }).sort({ name: 1 });

        // Build hierarchy: program -> courses -> departments -> specializations
        const tree = programs.map(p => {
            const pCourses = courses.filter(c => c.program === p.name);
            return {
                name: p.name,
                code: p.code,
                courses: pCourses.map(c => {
                    // Match departments assigned to this course
                    let cDepts = departments.filter(d => d.courses && d.courses.includes(c.name));
                    if (cDepts.length === 0) {
                        // If no explicit course mapping, provide all departments
                        cDepts = departments;
                    }
                    return {
                        name: c.name,
                        code: c.code,
                        durationYears: c.durationYears,
                        totalSemesters: c.totalSemesters,
                        departments: cDepts.map(d => {
                            const dSpecs = specializations.filter(s => s.department === d.name);
                            // Ensure "Core" is in the list
                            const specNames = dSpecs.map(s => s.name);
                            if (!specNames.includes('Core')) {
                                specNames.unshift('Core');
                            }
                            return {
                                name: d.name,
                                code: d.code,
                                shortForm: d.shortForm,
                                specializations: specNames
                            };
                        })
                    };
                })
            };
        });

        res.json(tree);
    } catch (error) {
        console.error('Error building hierarchy tree:', error);
        res.status(500).json({ message: 'Server error while building hierarchy tree' });
    }
};

// ==========================================
// 7. ONE-TIME LEGACY JSON MIGRATION
// ==========================================

const importLegacyCurriculum = async (req, res) => {
    try {
        const dir = path.join(__dirname, '..', 'data', 'curriculum');
        if (!fs.existsSync(dir)) {
            return res.status(404).json({ message: 'Legacy curriculum directory not found' });
        }

        const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
        let totalSubjectsImported = 0;
        let totalCurriculumsCreated = 0;
        const distinctPrograms = new Set(['UG', 'PG', 'Doctoral Programs', 'Diploma']);
        const distinctCourses = new Map();
        const distinctDepartments = new Map();
        const distinctSpecializations = new Map();

        // Seed Default Programs
        for (const pName of distinctPrograms) {
            await Program.findOneAndUpdate(
                { name: pName },
                { name: pName, code: pName.substring(0, 4).toUpperCase(), isActive: true },
                { upsert: true }
            );
        }

        // Map to group subjects into curriculum combos: `program|course|department|specialization|year|semester`
        const curriculumGroups = new Map();

        for (const file of files) {
            try {
                const content = fs.readFileSync(path.join(dir, file), 'utf-8');
                const records = JSON.parse(content);
                const list = Array.isArray(records) ? records : (records.records || []);

                for (const r of list) {
                    if (!r.program || !r.course || !r.department || !r.subjectCode || !r.subjectName) continue;

                    const normDept = normalizeDepartmentName(r.department);
                    const spec = r.specialization || 'Core';
                    const sem = Number(r.semester) || 1;
                    const yr = Number(r.year) || Math.ceil(sem / 2);

                    // Track courses
                    if (!distinctCourses.has(`${r.program}|${r.course}`)) {
                        distinctCourses.set(`${r.program}|${r.course}`, { program: r.program, name: r.course });
                    }

                    // Track departments
                    if (!distinctDepartments.has(normDept)) {
                        const code = CANONICAL_DEPARTMENT_CODES[normDept] || `${100 + distinctDepartments.size}`;
                        const shortForm = CANONICAL_DEPT_SHORT[normDept] || normDept.substring(0, 3).toUpperCase();
                        distinctDepartments.set(normDept, { name: normDept, code, shortForm, course: r.course });
                    }

                    // Track specializations
                    if (spec && spec !== 'Core') {
                        distinctSpecializations.set(`${normDept}|${spec}`, { department: normDept, name: spec });
                    }

                    // Group into Curriculum
                    const key = `${r.program}|${r.course}|${normDept}|${spec}|${yr}|${sem}`;
                    if (!curriculumGroups.has(key)) {
                        curriculumGroups.set(key, {
                            program: r.program,
                            course: r.course,
                            department: normDept,
                            specialization: spec,
                            year: yr,
                            semester: sem,
                            subjects: []
                        });
                    }

                    curriculumGroups.get(key).subjects.push({
                        subjectCode: String(r.subjectCode).trim().toUpperCase(),
                        subjectName: String(r.subjectName).trim(),
                        credits: Number(r.credits) || 0,
                        isTheory: r.isTheory !== false,
                        isPractical: !!r.isPractical,
                        isLab: !!r.isLab,
                        subjectType: r.isLab ? 'Lab' : 'Core'
                    });

                    // Also save into Subject model
                    await Subject.findOneAndUpdate(
                        {
                            program: r.program,
                            course: r.course,
                            department: normDept,
                            specialization: spec,
                            year: yr,
                            semester: sem,
                            subjectCode: String(r.subjectCode).trim().toUpperCase()
                        },
                        {
                            program: r.program,
                            course: r.course,
                            department: normDept,
                            specialization: spec,
                            year: yr,
                            semester: sem,
                            subjectCode: String(r.subjectCode).trim().toUpperCase(),
                            subjectName: String(r.subjectName).trim(),
                            credits: Number(r.credits) || 0,
                            isTheory: r.isTheory !== false,
                            isPractical: !!r.isPractical,
                            isLab: !!r.isLab
                        },
                        { upsert: true }
                    );

                    totalSubjectsImported++;
                }
            } catch (err) {
                console.error(`Error processing file ${file}:`, err.message);
            }
        }

        // Upsert Courses
        for (const [_, c] of distinctCourses) {
            await Course.findOneAndUpdate(
                { program: c.program, name: c.name },
                { program: c.program, name: c.name, code: c.name.substring(0, 4).toUpperCase(), isActive: true },
                { upsert: true }
            );
        }

        // Upsert Departments
        for (const [_, d] of distinctDepartments) {
            await Department.findOneAndUpdate(
                { name: d.name },
                { name: d.name, code: d.code, shortForm: d.shortForm, $addToSet: { courses: d.course }, isActive: true },
                { upsert: true }
            );
        }

        // Upsert Specializations
        for (const [_, s] of distinctSpecializations) {
            await Specialization.findOneAndUpdate(
                { department: s.department, name: s.name },
                { department: s.department, name: s.name, isActive: true },
                { upsert: true }
            );
        }

        // Upsert Curriculum Mappings
        for (const [_, cData] of curriculumGroups) {
            // Deduplicate subjects by subjectCode
            const uniqueSubsMap = new Map();
            cData.subjects.forEach(sub => {
                if (!uniqueSubsMap.has(sub.subjectCode)) {
                    uniqueSubsMap.set(sub.subjectCode, sub);
                }
            });
            cData.subjects = Array.from(uniqueSubsMap.values());

            await Curriculum.findOneAndUpdate(
                {
                    program: cData.program,
                    course: cData.course,
                    department: cData.department,
                    specialization: cData.specialization,
                    year: cData.year,
                    semester: cData.semester
                },
                {
                    ...cData,
                    academicSession: '2026-2027',
                    isActive: true
                },
                { upsert: true }
            );
            totalCurriculumsCreated++;
        }

        res.json({
            message: 'Legacy curriculum successfully migrated to database',
            filesProcessed: files.length,
            totalSubjectsImported,
            totalCurriculumsCreated,
            programsCount: distinctPrograms.size,
            coursesCount: distinctCourses.size,
            departmentsCount: distinctDepartments.size,
            specializationsCount: distinctSpecializations.size
        });
    } catch (error) {
        console.error('Legacy migration error:', error);
        res.status(500).json({ message: error.message || 'Error during legacy curriculum migration' });
    }
};

module.exports = {
    getPrograms,
    createProgram,
    updateProgram,
    deleteProgram,
    getCourses,
    createCourse,
    updateCourse,
    deleteCourse,
    getDepartments,
    createDepartment,
    updateDepartment,
    deleteDepartment,
    getSpecializations,
    createSpecialization,
    updateSpecialization,
    deleteSpecialization,
    getCurriculums,
    getCurriculumSubjects,
    upsertCurriculum,
    deleteCurriculum,
    getHierarchyTree,
    importLegacyCurriculum
};
