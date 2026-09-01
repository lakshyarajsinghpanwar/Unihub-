const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const Program = require('../models/Program');
const Course = require('../models/Course');
const Department = require('../models/Department');
const Specialization = require('../models/Specialization');
const Curriculum = require('../models/Curriculum');
const Subject = require('../models/Subject');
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

const seed = async () => {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unihub');
        console.log('Connected to MongoDB successfully.');

        // 1. Seed Programs
        const defaultPrograms = [
            { name: 'UG', code: 'UG', description: 'Undergraduate Degree Programs' },
            { name: 'PG', code: 'PG', description: 'Postgraduate Master Programs' },
            { name: 'Doctoral Programs', code: 'DOC', description: 'PhD & Research Programs' },
            { name: 'Diploma', code: 'DIP', description: 'Engineering & Technology Diploma Programs' }
        ];

        for (const p of defaultPrograms) {
            await Program.findOneAndUpdate(
                { name: p.name },
                { ...p, isActive: true },
                { upsert: true }
            );
        }
        console.log('Programs seeded.');

        // 2. Read and parse JSON curriculum files
        const dir = path.join(__dirname, '..', 'data', 'curriculum');
        const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.json')) : [];
        console.log(`Found ${files.length} legacy curriculum files.`);

        const curriculumMap = new Map();
        const coursesMap = new Map();
        const deptsMap = new Map();
        const specsMap = new Map();

        for (const file of files) {
            try {
                const content = fs.readFileSync(path.join(dir, file), 'utf-8');
                const list = JSON.parse(content);
                const records = Array.isArray(list) ? list : (list.records || []);

                for (const r of records) {
                    if (!r.program || !r.course || !r.department || !r.subjectCode || !r.subjectName) continue;

                    const normDept = normalizeDepartmentName(r.department);
                    const spec = r.specialization || 'Core';
                    const sem = Number(r.semester) || 1;
                    const yr = Number(r.year) || Math.ceil(sem / 2);

                    coursesMap.set(`${r.program}|${r.course}`, { program: r.program, name: r.course });
                    
                    if (!deptsMap.has(normDept)) {
                        deptsMap.set(normDept, {
                            name: normDept,
                            code: CANONICAL_DEPARTMENT_CODES[normDept] || `${100 + deptsMap.size}`,
                            shortForm: CANONICAL_DEPT_SHORT[normDept] || normDept.substring(0, 3).toUpperCase(),
                            courses: [r.course]
                        });
                    } else {
                        const d = deptsMap.get(normDept);
                        if (!d.courses.includes(r.course)) d.courses.push(r.course);
                    }

                    if (spec && spec !== 'Core') {
                        specsMap.set(`${normDept}|${spec}`, { department: normDept, name: spec });
                    }

                    const key = `${r.program}|${r.course}|${normDept}|${spec}|${yr}|${sem}`;
                    if (!curriculumMap.has(key)) {
                        curriculumMap.set(key, {
                            program: r.program,
                            course: r.course,
                            department: normDept,
                            specialization: spec,
                            year: yr,
                            semester: sem,
                            subjects: []
                        });
                    }

                    curriculumMap.get(key).subjects.push({
                        subjectCode: String(r.subjectCode).trim().toUpperCase(),
                        subjectName: String(r.subjectName).trim(),
                        credits: Number(r.credits) || 0,
                        isTheory: r.isTheory !== false,
                        isPractical: !!r.isPractical,
                        isLab: !!r.isLab,
                        subjectType: r.isLab ? 'Lab' : 'Core'
                    });

                    // Ensure in Subject model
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
                }
            } catch (err) {
                console.error(`Error parsing ${file}:`, err.message);
            }
        }

        // 3. Upsert Courses
        for (const [_, c] of coursesMap) {
            await Course.findOneAndUpdate(
                { program: c.program, name: c.name },
                { program: c.program, name: c.name, code: c.name.substring(0, 4).toUpperCase(), isActive: true },
                { upsert: true }
            );
        }
        console.log(`Upserted ${coursesMap.size} courses.`);

        // 4. Upsert Departments
        for (const [_, d] of deptsMap) {
            await Department.findOneAndUpdate(
                { name: d.name },
                { name: d.name, code: d.code, shortForm: d.shortForm, courses: d.courses, isActive: true },
                { upsert: true }
            );
        }
        console.log(`Upserted ${deptsMap.size} departments.`);

        // 5. Upsert Specializations
        for (const [_, s] of specsMap) {
            await Specialization.findOneAndUpdate(
                { department: s.department, name: s.name },
                { department: s.department, name: s.name, isActive: true },
                { upsert: true }
            );
        }
        console.log(`Upserted ${specsMap.size} specializations.`);

        // 6. Upsert Curriculums
        let currCount = 0;
        for (const [_, cData] of curriculumMap) {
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
            currCount++;
        }
        console.log(`Upserted ${currCount} curriculum mappings.`);

        console.log('✅ Academic master data seeding complete!');
        process.exit(0);
    } catch (err) {
        console.error('Seeding error:', err);
        process.exit(1);
    }
};

seed();
