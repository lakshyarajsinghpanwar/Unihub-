const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Subject = require('../models/Subject');

dotenv.config({ path: '../.env' });

// Centralized DEPT_SHORT_FORM map
const DEPT_SHORT_FORM = {
    'Computer Science & Engineering': 'CSE',
    'Information Technology': 'IT',
    'Artificial Intelligence & Data Science': 'AIDS',
    'Electronics & Communication Engineering': 'ECE',
    'Mechanical Engineering': 'ME',
    'Civil Engineering': 'CE',
    'Electrical Engineering': 'EE',
    'Computer Applications': 'CA',
    'Business Administration': 'BBA',
    'Marketing': 'MKT',
    'Finance': 'FIN',
    'Human Resource Management': 'HR',
    'Computer Science Engineering': 'CSE', // M.Tech
    'Data Science': 'DS',
    'Artificial Intelligence': 'AI',
    'VLSI Design': 'VLSI',
    'Structural Engineering': 'STE',
    'Human Resources': 'HR',
    'Operations Management': 'OM',
    'Business Analytics': 'BA',
    'Computer Engineering': 'COMP', // Diploma
    'Electronics Engineering': 'ELEX',
    'Automobile Engineering': 'AUTO'
};

const BTECH_CORE_SUBJECTS = {
    1: ['Programming Fundamentals', 'Mathematics I', 'Physics', 'English Communication', 'Engineering Graphics'],
    2: ['Data Structures', 'Mathematics II', 'Chemistry', 'Environmental Science', 'Basic Electronics'],
    3: ['Object Oriented Programming', 'Database Management Systems', 'Computer Organization', 'Discrete Mathematics', 'Economics'],
    4: ['Operating Systems', 'Software Engineering', 'Computer Networks', 'Design and Analysis of Algorithms', 'Management Principles'],
    5: ['Theory of Computation', 'Web Technologies', 'Compiler Design', 'Microprocessors', 'Elective I'],
    6: ['Artificial Intelligence', 'Machine Learning', 'Computer Graphics', 'Information Security', 'Elective II'],
    7: ['Cloud Computing', 'Data Mining', 'Internet of Things', 'Project Phase I', 'Elective III'],
    8: ['Big Data Analytics', 'Blockchain Technology', 'Project Phase II', 'Seminar', 'Elective IV']
};

const DIPLOMA_CORE_SUBJECTS = {
    1: ['Applied Mathematics I', 'Applied Physics I', 'Applied Chemistry I', 'Communication Skills I', 'Engineering Drawing I'],
    2: ['Applied Mathematics II', 'Applied Physics II', 'Applied Chemistry II', 'Communication Skills II', 'Engineering Drawing II'],
    3: ['Programming in C', 'Digital Electronics', 'Data Structure Using C', 'Electrical Technology', 'Web Designing'],
    4: ['OOP Using C++', 'Computer Architecture', 'Operating System', 'Microprocessor', 'Database Management System'],
    5: ['Java Programming', 'Software Engineering', 'Computer Networks', 'E-Commerce', 'Web Development'],
    6: ['Mobile Application Development', 'Network Security', 'Project Work', 'Entrepreneurship', 'Industrial Training']
};

const MBA_CORE_SUBJECTS = {
    1: ['Management Concepts', 'Organizational Behavior', 'Managerial Economics', 'Financial Accounting', 'Business Communication'],
    2: ['Human Resource Management', 'Marketing Management', 'Financial Management', 'Operations Management', 'Business Research Methods'],
    3: ['Strategic Management', 'Business Ethics', 'Elective I', 'Elective II', 'Summer Internship Project'],
    4: ['International Business', 'Project Management', 'Elective III', 'Elective IV', 'Comprehensive Viva']
};


const mapSubjects = (program, course, department, semestersData, isPG = false) => {
    const records = [];
    const deptPrefix = DEPT_SHORT_FORM[department] || department.substring(0, 3).toUpperCase();
    
    Object.entries(semestersData).forEach(([semesterStr, subjectsArray]) => {
        const semester = parseInt(semesterStr);
        // Semesters to Year conversion: Sem 1-2=Yr1, 3-4=Yr2, etc. Same for PG/UG.
        const year = Math.ceil(semester / 2);

        subjectsArray.forEach((subjectName, idx) => {
            const subjectNumber = (idx + 1).toString().padStart(2, '0');
            const theoryCode = `${deptPrefix}${semester}${subjectNumber}`;
            
            // Add Theory Subject
            records.push({
                program,
                course,
                department,
                specialization: 'Core',
                year,
                semester,
                subjectName,
                subjectCode: theoryCode,
                isLab: false
            });

            // The first two subjects usually have labs associated with them in technical degrees
            if ((program === 'UG' || program === 'Diploma') && idx < 2 && !subjectName.includes('Project') && !subjectName.includes('Seminar')) {
                records.push({
                    program,
                    course,
                    department,
                    specialization: 'Core',
                    year,
                    semester,
                    subjectName: `${subjectName} Lab`,
                    subjectCode: `${theoryCode}L`,
                    isLab: true
                });
            }
        });
    });

    return records;
};

// Seed function
const seedDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unihub');
        console.log('MongoDB connected for seeding.');

        // Clear existing subjects to prevent duplicates across reruns
        await Subject.deleteMany({});
        console.log('Cleared existing subjects.');

        // Drop the old unique index if it exists
        try {
            await Subject.collection.dropIndex('subjectCode_1');
            console.log('Dropped old unique subjectCode_1 index.');
        } catch (e) {
            console.log('Old index not found or already dropped.');
        }

        let allSubjects = [];

        // 1. Map UG B.Tech Departments
        const btechDepts = [
            'Computer Science & Engineering',
            'Information Technology',
            'Artificial Intelligence & Data Science',
            'Electronics & Communication Engineering',
            'Mechanical Engineering',
            'Civil Engineering',
            'Electrical Engineering'
        ];

        btechDepts.forEach(dept => {
            allSubjects = allSubjects.concat(mapSubjects('UG', 'B.Tech', dept, BTECH_CORE_SUBJECTS));
        });

        // 2. Map UG BCA
        allSubjects = allSubjects.concat(mapSubjects('UG', 'BCA', 'Computer Applications', {
            1: ['Mathematics I', 'Programming in C', 'Computer Fundamentals', 'Digital Logic', 'Communication Skills'],
            2: ['Mathematics II', 'Data Structures', 'Object Oriented Programming', 'Operating Systems', 'Environmental Science'],
            3: ['Computer Architecture', 'Database Management', 'Java Programming', 'Software Engineering', 'Web Technologies'],
            4: ['Computer Networks', 'Python Programming', 'E-Commerce', 'Management Information Systems', 'Elective I'],
            5: ['Mobile App Development', 'Data Mining', 'Cloud Computing', 'Software Testing', 'Elective II'],
            6: ['Artificial Intelligence', 'Cyber Security', 'Major Project', 'Seminar', 'Elective III']
        }));

        // 3. Map Diploma Departments
        const diplomaDepts = [
            'Computer Engineering',
            'Information Technology',
            'Mechanical Engineering',
            'Civil Engineering',
            'Electrical Engineering',
            'Electronics Engineering',
            'Automobile Engineering'
        ];

        diplomaDepts.forEach(dept => {
            allSubjects = allSubjects.concat(mapSubjects('Diploma', 'Diploma Engineering', dept, DIPLOMA_CORE_SUBJECTS));
        });

        // 4. Map PG MBA Departments
        const mbaDepts = [
            'Marketing',
            'Finance',
            'Human Resources',
            'Operations Management',
            'Business Analytics'
        ];

        mbaDepts.forEach(dept => {
            allSubjects = allSubjects.concat(mapSubjects('PG', 'MBA', dept, MBA_CORE_SUBJECTS, true));
        });

        // Generate data for PG M.Tech CSE specifically
        allSubjects = allSubjects.concat(mapSubjects('PG', 'M.Tech', 'Computer Science Engineering', {
            1: ['Advanced Algorithms', 'Advanced Computer Architecture', 'Advanced Database Systems', 'Machine Learning', 'Research Methodology'],
            2: ['Data Science', 'Cloud Computing', 'Soft Computing', 'Network Security', 'Elective I'],
            3: ['Elective II', 'Elective III', 'Project Phase I', 'Seminar', 'Industrial Training'],
            4: ['Project Phase II', 'Dissertation', 'Viva Voce', 'Technical Writing']
        }, true));
        
        // Generate Doctoral (PhD) placeholder subjects
        allSubjects = allSubjects.concat(mapSubjects('Doctoral Programs', 'PhD', 'Computer Science & Engineering', {
            1: ['Research Methodology', 'Advanced Data Structures', 'Quantitative Techniques', 'Literature Review'],
            2: ['Proposal Presentation', 'Domain Specific Elective I', 'Domain Specific Elective II', 'Seminar']
        }, true));

        // Insert into DB
        if (allSubjects.length > 0) {
            await Subject.insertMany(allSubjects);
            console.log(`Successfully seeded ${allSubjects.length} subjects.`);
        } else {
            console.log('No subjects generated to seed.');
        }

        process.exit(0);

    } catch (error) {
        console.error('Error seeding subjects:', error);
        process.exit(1);
    }
};

seedDB();
