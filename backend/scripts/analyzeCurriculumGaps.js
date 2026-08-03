const mongoose = require('mongoose');
require('dotenv').config({ path: '../.env' });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/unihub';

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

const DEPARTMENT_SPECIALIZATION_MAP = {
    'Computer Science & Engineering': ['Artificial Intelligence', 'Data Science', 'Cyber Security', 'Cloud Computing', 'Machine Learning', 'Internet of Things'],
    'Information Technology': ['Data Analytics', 'Cyber Security', 'Cloud Technology', 'Software Engineering'],
    'Artificial Intelligence & Data Science': ['Machine Learning', 'Deep Learning', 'Big Data Analytics', 'AI Systems'],
    'Mechanical Engineering': ['Thermal Engineering', 'Robotics', 'Automobile Engineering', 'Manufacturing Engineering'],
    'Civil Engineering': ['Structural Engineering', 'Environmental Engineering', 'Transportation Engineering', 'Geotechnical Engineering']
};

// Expected number of semesters per course (matches existing seed structure)
const COURSE_SEMESTERS = {
    'B.Tech': 8,
    'B.Sc': 6,
    'BCA': 6,
    'BBA': 6,
    'B.Com': 6,
    'M.Tech': 4,
    'M.Sc': 4,
    'MCA': 4,
    'MBA': 4,
    'PhD': 2,
    'Diploma in Engineering': 6,
    'Diploma in Computer Engineering': 6,
    'Diploma in Information Technology': 6,
    'Diploma in Mechanical Engineering': 6,
    'Diploma in Civil Engineering': 6,
    'Diploma in Electrical Engineering': 6,
    'Diploma in Electronics Engineering': 6
};

const specializationsFor = (department) => {
    const specs = DEPARTMENT_SPECIALIZATION_MAP[department];
    return specs ? [...specs, 'Core'] : ['Core'];
};

const run = async () => {
    try {
        await mongoose.connect(MONGO_URI);
        console.log('Connected to MongoDB.');
        const coll = mongoose.connection.db.collection('subjects');

        const all = await coll.find({}).project({ program: 1, course: 1, department: 1, specialization: 1, semester: 1, subjectCode: 1, subjectName: 1 }).toArray();

        // Existing coverage index: program|course|dept|spec|semester -> [subjects]
        const coverage = new Map();
        const existingCombos = new Set();
        all.forEach((d) => {
            const spec = d.specialization || 'Core';
            const key = `${d.program}|${d.course}|${d.department}|${spec}|${d.semester}`;
            if (!coverage.has(key)) coverage.set(key, []);
            coverage.get(key).push(d);
            existingCombos.add(`${d.program}|${d.course}|${d.department}`);
        });

        console.log(`\nExisting distinct program/course/department combos in DB: ${existingCombos.size}`);
        [...existingCombos].sort().forEach((c) => console.log(`  ${c}`));

        console.log('\n=== HIERARCHY COVERAGE CHECK ===');
        let combosTotal = 0;
        let combosComplete = 0;
        let combosMissing = 0;
        const missingSemesters = [];

        Object.entries(PROGRAM_COURSE_MAP).forEach(([program, courses]) => {
            courses.forEach((course) => {
                const depts = COURSE_DEPARTMENT_MAP[course] || [];
                depts.forEach((department) => {
                    combosTotal += 1;
                    const specs = specializationsFor(department);
                    const comboMissingSemesters = [];
                    specs.forEach((spec) => {
                        const expected = COURSE_SEMESTERS[course] || 4;
                        for (let s = 1; s <= expected; s++) {
                            const key = `${program}|${course}|${department}|${spec}|${s}`;
                            if (!coverage.has(key) || coverage.get(key).length === 0) {
                                comboMissingSemesters.push(`${spec}#S${s}`);
                            }
                        }
                    });
                    if (comboMissingSemesters.length === 0) {
                        combosComplete += 1;
                    } else {
                        combosMissing += 1;
                        missingSemesters.push({ program, course, department, missing: comboMissingSemesters });
                        console.log(`  GAP ${program} | ${course} | ${department} | missing: ${comboMissingSemesters.join(', ')}`);
                    }
                });
            });
        });

        console.log(`\nHierarchy combos total: ${combosTotal}`);
        console.log(`  complete: ${combosComplete}`);
        console.log(`  with gaps: ${combosMissing}`);

        // Which DB combos are NOT in the hierarchy (aliases / outside hierarchy)
        console.log('\n=== DB combos NOT in hierarchy (aliases / outside) ===');
        const hierarchyCombos = new Set();
        Object.entries(PROGRAM_COURSE_MAP).forEach(([program, courses]) => {
            courses.forEach((course) => {
                (COURSE_DEPARTMENT_MAP[course] || []).forEach((dept) => hierarchyCombos.add(`${program}|${course}|${dept}`));
            });
        });
        [...existingCombos].filter((c) => !hierarchyCombos.has(c)).sort().forEach((c) => console.log(`  ${c}`));

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

run();
