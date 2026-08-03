const mongoose = require('mongoose');
require('dotenv').config({ path: '../.env' });
const { importCurriculum } = require('../utils/curriculumImporter');

const APPLY = process.argv.includes('--apply');

// ===== Authoritative hierarchy (exact mirror of frontend/src/constants/academicHierarchy.js, Step 1) =====
const PROGRAM_COURSE_MAP = {
    'UG': ['B.Tech', 'B.Sc', 'BCA', 'BBA', 'B.Com'],
    'PG': ['M.Tech', 'M.Sc', 'MCA', 'MBA'],
    'Doctoral Programs': ['PhD'],
    'Diploma': [
        'Diploma in Engineering',
        'Diploma in Computer Engineering',
        'Diploma in Information Technology',
        'Diploma in Mechanical Engineering',
        'Diploma in Civil Engineering',
        'Diploma in Electrical Engineering',
        'Diploma in Electronics Engineering'
    ]
};

const COURSE_DEPARTMENT_MAP = {
    'B.Tech': [
        'Computer Science & Engineering',
        'Information Technology',
        'Artificial Intelligence & Data Science',
        'Electronics & Communication Engineering',
        'Mechanical Engineering',
        'Civil Engineering',
        'Electrical Engineering'
    ],
    'B.Sc': ['Computer Science', 'Information Technology', 'Electronics', 'Mathematics', 'Physics'],
    'BCA': ['Computer Applications', 'Software Development', 'Data Science'],
    'BBA': ['Business Administration', 'Marketing', 'Finance', 'Human Resource Management'],
    'B.Com': ['Accountancy', 'Finance', 'Economics', 'Business Law'],
    'M.Tech': ['Computer Science', 'Data Science', 'Thermal Engineering', 'Structural Engineering', 'Embedded Systems'],
    'M.Sc': ['Computer Science', 'Information Technology', 'Mathematics', 'Physics', 'Chemistry'],
    'MCA': ['Computer Applications', 'Software Engineering', 'Data Analytics'],
    'MBA': ['Marketing', 'Finance', 'Human Resources', 'Operations Management', 'Business Analytics'],
    'PhD': ['Engineering', 'Science', 'Management', 'Arts'],
    'Diploma in Engineering': [
        'Computer Engineering',
        'Information Technology',
        'Mechanical Engineering',
        'Civil Engineering',
        'Electrical Engineering',
        'Electronics Engineering',
        'Automobile Engineering'
    ],
    'Diploma in Computer Engineering': ['Computer Engineering'],
    'Diploma in Information Technology': ['Information Technology'],
    'Diploma in Mechanical Engineering': ['Mechanical Engineering'],
    'Diploma in Civil Engineering': ['Civil Engineering'],
    'Diploma in Electrical Engineering': ['Electrical Engineering'],
    'Diploma in Electronics Engineering': ['Electronics Engineering']
};

// Specializations are officially supported ONLY for B.Tech departments,
// matching the existing Subject Master data (all other courses use 'Core').
const DEPARTMENT_SPECIALIZATION_MAP = {
    'Computer Science & Engineering': ['Artificial Intelligence', 'Data Science', 'Cyber Security', 'Cloud Computing', 'Machine Learning', 'Internet of Things'],
    'Information Technology': ['Data Analytics', 'Cyber Security', 'Cloud Technology', 'Software Engineering'],
    'Artificial Intelligence & Data Science': ['Machine Learning', 'Deep Learning', 'Big Data Analytics', 'AI Systems'],
    'Mechanical Engineering': ['Thermal Engineering', 'Robotics', 'Automobile Engineering', 'Manufacturing Engineering'],
    'Civil Engineering': ['Structural Engineering', 'Environmental Engineering', 'Transportation Engineering', 'Geotechnical Engineering']
};

const DEPT_SHORT_FORM = {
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

const COURSE_SEMESTERS = {
    'B.Tech': 8, 'B.Sc': 6, 'BCA': 6, 'BBA': 6, 'B.Com': 6,
    'M.Tech': 4, 'M.Sc': 4, 'MCA': 4, 'MBA': 4, 'PhD': 2,
    'Diploma in Engineering': 6,
    'Diploma in Computer Engineering': 6,
    'Diploma in Information Technology': 6,
    'Diploma in Mechanical Engineering': 6,
    'Diploma in Civil Engineering': 6,
    'Diploma in Electrical Engineering': 6,
    'Diploma in Electronics Engineering': 6
};

const DIPLOMA_SPECIFIC_COURSES = [
    'Diploma in Computer Engineering',
    'Diploma in Information Technology',
    'Diploma in Mechanical Engineering',
    'Diploma in Civil Engineering',
    'Diploma in Electrical Engineering',
    'Diploma in Electronics Engineering'
];

const officialSpecializations = (course, department) => {
    const specs = course === 'B.Tech' ? DEPARTMENT_SPECIALIZATION_MAP[department] : undefined;
    return specs ? [...specs, 'Core'] : ['Core'];
};

const specTag = (spec) => (spec === 'Core' ? 'C' : spec.split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join(''));

const placeholderRecord = (program, course, department, specialization, semester) => {
    const year = Math.ceil(semester / 2);
    const deptShort = DEPT_SHORT_FORM[department] || department.substring(0, 3).toUpperCase();
    return {
        program,
        course,
        department,
        specialization,
        year,
        semester,
        subjectName: `[PLACEHOLDER] ${course} - ${department}${specialization !== 'Core' ? ` (${specialization})` : ''} - Sem ${semester} - Curriculum TBD`,
        subjectCode: `${deptShort}${semester}${specTag(specialization)}0`,
        credits: 0,
        isTheory: true,
        isPractical: false,
        isLab: false
    };
};

const run = async () => {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unihub');
    console.log(`Connected to MongoDB. apply=${APPLY}`);
    const coll = mongoose.connection.db.collection('subjects');

    const all = await coll.find({}).toArray();
    const before = all.length;
    console.log(`\nSubjects before: ${before}`);

    // Existing coverage: program|course|dept|spec|sem
    const coverage = new Set();
    const siblingIndex = new Map();
    all.forEach((d) => {
        const spec = d.specialization || 'Core';
        coverage.add(`${d.program}|${d.course}|${d.department}|${spec}|${d.semester}`);
        if (d.course === 'Diploma in Engineering') {
            const key = `Diploma|Diploma in Engineering|${d.department}|${spec}|${d.semester}`;
            if (!siblingIndex.has(key)) siblingIndex.set(key, []);
            siblingIndex.get(key).push(d);
        }
    });

    const generated = [];
    const stats = { reused: 0, placeholder: 0, perCourse: {} };

    Object.entries(PROGRAM_COURSE_MAP).forEach(([program, courses]) => {
        courses.forEach((course) => {
            (COURSE_DEPARTMENT_MAP[course] || []).forEach((department) => {
                const specializations = officialSpecializations(course, department);
                const expected = COURSE_SEMESTERS[course] || 4;
                specializations.forEach((spec) => {
                    for (let semester = 1; semester <= expected; semester++) {
                        const key = `${program}|${course}|${department}|${spec}|${semester}`;
                        if (coverage.has(key)) continue;

                        if (program === 'Diploma' && DIPLOMA_SPECIFIC_COURSES.includes(course)) {
                            const siblingKey = `Diploma|Diploma in Engineering|${department}|${spec}|${semester}`;
                            const sibling = siblingIndex.get(siblingKey) || [];
                            if (sibling.length > 0) {
                                sibling.forEach((src) => {
                                    generated.push({
                                        program,
                                        course,
                                        department,
                                        specialization: spec,
                                        year: Math.ceil(semester / 2),
                                        semester,
                                        subjectName: src.subjectName,
                                        subjectCode: src.subjectCode,
                                        credits: src.credits != null ? src.credits : 0,
                                        isTheory: src.isTheory === true,
                                        isPractical: src.isPractical === true,
                                        isLab: src.isLab === true
                                    });
                                });
                                stats.reused += sibling.length;
                                stats.perCourse[course] = { reused: (stats.perCourse[course]?.reused || 0) + sibling.length, placeholder: stats.perCourse[course]?.placeholder || 0 };
                                continue;
                            }
                        }

                        generated.push(placeholderRecord(program, course, department, spec, semester));
                        stats.placeholder += 1;
                        stats.perCourse[course] = {
                            reused: stats.perCourse[course]?.reused || 0,
                            placeholder: (stats.perCourse[course]?.placeholder || 0) + 1
                        };
                    }
                });
            });
        });
    });

    console.log(`\n=== GENERATION SUMMARY ===`);
    console.log(`Records to add: ${generated.length} (reused-content: ${stats.reused}, placeholders: ${stats.placeholder})`);
    Object.entries(stats.perCourse).forEach(([course, s]) => console.log(`  ${course}: reused=${s.reused}, placeholder=${s.placeholder}`));

    console.log(`\n=== DRY-RUN THROUGH STEP-3 IMPORTER ===`);
    const report = await importCurriculum(generated, { dryRun: !APPLY });
    console.log(JSON.stringify(report, null, 2));

    const after = report.dryRun ? before + report.created : await coll.countDocuments({});
    console.log(`\nSubjects after (projected): ${after}`);

    // Coverage summary (before vs after) using the same official specialization policy
    const afterCoverage = new Set(coverage);
    generated.forEach((r) => afterCoverage.add(`${r.program}|${r.course}|${r.department}|${r.specialization}|${r.semester}`));
    let combosTotal = 0, completeBefore = 0, completeAfter = 0, cellsTotal = 0, cellsBefore = 0, cellsAfter = 0;
    Object.entries(PROGRAM_COURSE_MAP).forEach(([program, courses]) => {
        courses.forEach((course) => {
            (COURSE_DEPARTMENT_MAP[course] || []).forEach((department) => {
                combosTotal += 1;
                const specs = officialSpecializations(course, department);
                const expected = COURSE_SEMESTERS[course] || 4;
                let missingBefore = 0, missingAfter = 0;
                specs.forEach((spec) => {
                    for (let semester = 1; semester <= expected; semester++) {
                        cellsTotal += 1;
                        const key = `${program}|${course}|${department}|${spec}|${semester}`;
                        if (coverage.has(key)) cellsBefore += 1; else missingBefore += 1;
                        if (afterCoverage.has(key)) cellsAfter += 1; else missingAfter += 1;
                    }
                });
                if (missingBefore === 0) completeBefore += 1;
                if (missingAfter === 0) completeAfter += 1;
            });
        });
    });
    console.log(`\n=== COVERAGE (per hierarchy policy: B.Tech depts get specializations, all else Core) ===`);
    console.log(`Hierarchy combos (program|course|dept): ${combosTotal}`);
    console.log(`  complete before: ${completeBefore} (${Math.round((100 * completeBefore) / combosTotal)}%)`);
    console.log(`  complete after : ${completeAfter} (${Math.round((100 * completeAfter) / combosTotal)}%)`);
    console.log(`Semester-path cells (combo x specialization x semester): ${cellsTotal}`);
    console.log(`  covered before: ${cellsBefore} (${Math.round((100 * cellsBefore) / cellsTotal)}%)`);
    console.log(`  covered after : ${cellsAfter} (${Math.round((100 * cellsAfter) / cellsTotal)}%)`);

    if (process.argv.includes('--verify-api')) {
        // Simulate the exact getSubjects filter shape (backend/controllers/subjectController.js)
        // over merged data (existing + generated) for representative combos. Read-only.
        const merged = all.concat(generated.map((r) => ({ ...r, _id: `generated:${r.subjectCode}` })));
        const simulate = (query) => {
            const filter = {};
            if (query.program) filter.program = query.program;
            if (query.course) filter.course = query.course;
            if (query.department) filter.department = query.department;
            if (query.specialization) filter.specialization = query.specialization;
            if (query.year) filter.year = Number(query.year);
            if (query.semester) filter.semester = Number(query.semester);
            return merged
                .filter((s) => Object.entries(filter).every(([k, v]) => s[k] === v))
                .sort((a, b) => String(a.subjectCode).localeCompare(String(b.subjectCode)));
        };
        const samples = [
            { program: 'UG', course: 'B.Tech', department: 'Information Technology', specialization: 'Data Analytics', year: 4, semester: 7 },
            { program: 'UG', course: 'B.Tech', department: 'Mechanical Engineering', specialization: 'Core', year: 4, semester: 8 },
            { program: 'UG', course: 'B.Sc', department: 'Computer Science', specialization: 'Core', year: 3, semester: 6 },
            { program: 'UG', course: 'BCA', department: 'Data Science', specialization: 'Core', year: 1, semester: 1 },
            { program: 'UG', course: 'BBA', department: 'Finance', specialization: 'Core', year: 3, semester: 6 },
            { program: 'UG', course: 'B.Com', department: 'Business Law', specialization: 'Core', year: 1, semester: 1 },
            { program: 'PG', course: 'MCA', department: 'Data Analytics', specialization: 'Core', year: 2, semester: 4 },
            { program: 'Diploma', course: 'Diploma in Computer Engineering', department: 'Computer Engineering', specialization: 'Core', year: 3, semester: 6 }
        ];
        console.log(`\n=== API FILTER SIMULATION (getSubjects shape over existing + generated) ===`);
        samples.forEach((q) => {
            const rows = simulate(q);
            const codes = rows.slice(0, 5).map((r) => r.subjectCode).join(', ');
            console.log(`${q.program}|${q.course}|${q.department}|${q.specialization}|Y${q.year}|S${q.semester} => ${rows.length} subject(s)${rows.length ? `  [${codes}${rows.length > 5 ? ', ...' : ''}]` : ''}`);
        });
        const existingIntact = all.length === before;
        console.log(`\nExisting records untouched in simulation: ${existingIntact}`);
    }

    process.exit(0);
};

run().catch((err) => {
    console.error(err);
    process.exit(1);
});
