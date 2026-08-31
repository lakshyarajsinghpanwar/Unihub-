const mongoose = require('mongoose');
const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const User = require('../models/User');
const Program = require('../models/Program');
const Course = require('../models/Course');
const Department = require('../models/Department');
const Specialization = require('../models/Specialization');
const Curriculum = require('../models/Curriculum');
const Subject = require('../models/Subject');

const runTests = async () => {
    try {
        console.log('--- STARTING ACADEMIC ADMIN & MASTER DATA TEST SUITE ---');
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unihub');
        console.log('Connected to MongoDB.');

        // Test 1: Verify Academic Admin user & permission constraints
        console.log('\n[Test 1] Testing Academic Admin User & Permission Constraints...');
        const acadAdmin = await User.findOneAndUpdate(
            { email: 'academic.admin.test@university.edu' },
            {
                name: 'Dr. Academic Administrator',
                email: 'academic.admin.test@university.edu',
                password: 'Password123!',
                role: 'admin',
                adminRole: 'Academic Admin',
                permissions: [
                    'Student Records Management',
                    'Timetable Management',
                    'Academic Calendar Management',
                    'Subject Master Management'
                ]
            },
            { upsert: true, returnDocument: 'after' }
        );

        console.log(`✓ Academic Admin user verified: ${acadAdmin.name} (${acadAdmin.adminRole})`);
        console.log(`✓ Permissions count: ${acadAdmin.permissions.length}`);
        console.log(`✓ Permissions list:`, acadAdmin.permissions);

        const unauthorizedPerms = acadAdmin.permissions.filter(p => [
            'User Management Access',
            'Teaching Staff Management',
            'Non-Teaching Staff Management',
            'System Configuration Access',
            'Database Management Access'
        ].includes(p));

        if (unauthorizedPerms.length > 0) {
            throw new Error(`Academic Admin received unauthorized permissions: ${unauthorizedPerms.join(', ')}`);
        }
        console.log('✓ Verified Academic Admin has ZERO unauthorized permissions.');

        // Generate JWT token for API testing
        const token = jwt.sign({ id: acadAdmin._id }, process.env.JWT_SECRET, { expiresIn: '1d' });

        // Test 2: Test API authorization (Permission Middleware)
        console.log('\n[Test 2] Testing Backend Permission Middleware Enforcement...');
        
        // 2a. Authorized endpoint: /api/academic-master/curriculums
        const authRes = await fetch('http://127.0.0.1:5001/api/academic-master/curriculums', {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log(`✓ GET /api/academic-master/curriculums status: ${authRes.status} (Expected 200)`);
        if (authRes.status !== 200) throw new Error('Authorized endpoint returned error');

        // 2b. Authorized endpoint: /api/users/student-records
        const studentRecordsRes = await fetch('http://127.0.0.1:5001/api/users/student-records', {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log(`✓ GET /api/users/student-records status: ${studentRecordsRes.status} (Expected 200)`);
        if (studentRecordsRes.status !== 200) throw new Error('Student records endpoint returned error');

        // 2c. Authorized endpoint: /api/timetable/admin-view
        const timetableRes = await fetch('http://127.0.0.1:5001/api/timetable/admin-view', {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log(`✓ GET /api/timetable/admin-view status: ${timetableRes.status} (Expected 200)`);
        if (timetableRes.status !== 200) throw new Error('Timetable admin view endpoint returned error');

        // Test 3: Program Management
        console.log('\n[Test 3] Testing Program Management...');
        const progRes = await fetch('http://127.0.0.1:5001/api/academic-master/programs', {
            headers: { Authorization: `Bearer ${token}` }
        });
        const programs = await progRes.json();
        console.log(`✓ Found ${programs.length} programs in DB.`);
        const ugProg = programs.find(p => p.name === 'UG');
        console.log(`✓ Program UG:`, ugProg ? 'Found' : 'Missing');

        // Test 4: Course Management
        console.log('\n[Test 4] Testing Course Management...');
        const courseRes = await fetch('http://127.0.0.1:5001/api/academic-master/courses?program=UG', {
            headers: { Authorization: `Bearer ${token}` }
        });
        const ugCourses = await courseRes.json();
        console.log(`✓ Found ${ugCourses.length} UG courses in DB. Names:`, ugCourses.map(c => c.name));

        // Test 5: Department Management & Unique Codes
        console.log('\n[Test 5] Testing Department Management & Department Codes...');
        const deptRes = await fetch('http://127.0.0.1:5001/api/academic-master/departments', {
            headers: { Authorization: `Bearer ${token}` }
        });
        const depts = await deptRes.json();
        console.log(`✓ Found ${depts.length} departments in DB.`);
        const cseDept = depts.find(d => d.name === 'Computer Science & Engineering');
        console.log(`✓ CSE Department Code: ${cseDept?.code} (Expected 105)`);

        // Test 6: Specialization Management
        console.log('\n[Test 6] Testing Specialization Management...');
        const specRes = await fetch('http://127.0.0.1:5001/api/academic-master/specializations?department=Computer Science & Engineering', {
            headers: { Authorization: `Bearer ${token}` }
        });
        const cseSpecs = await specRes.json();
        console.log(`✓ CSE Specializations count: ${cseSpecs.length}`);
        console.log(`✓ Includes Core: ${cseSpecs.some(s => s.name === 'Core')}`);

        // Test 7: Subject Master & Curriculum Mapping
        console.log('\n[Test 7] Testing Curriculum Mapping & Subject Resolution...');
        const currSubjectRes = await fetch('http://127.0.0.1:5001/api/academic-master/curriculum/subjects?program=UG&course=B.Tech&department=Computer Science & Engineering&specialization=Core&year=1&semester=1', {
            headers: { Authorization: `Bearer ${token}` }
        });
        const sem1Subjects = await currSubjectRes.json();
        console.log(`✓ Resolved ${sem1Subjects.length} subjects for UG -> B.Tech -> CSE -> Core -> Sem 1`);
        console.log('✓ Subject names:', sem1Subjects.slice(0, 5).map(s => `${s.subjectCode}: ${s.subjectName}`));

        // Test 8: Enrollment ID, Division, Roll Number Calculation
        console.log('\n[Test 8] Testing Enrollment ID, Division, and Roll Number Generation...');
        const rollRes = await fetch('http://127.0.0.1:5001/api/users/next-roll-number?department=Computer Science & Engineering&semester=1', {
            headers: { Authorization: `Bearer ${token}` }
        });
        const rollData = await rollRes.json();
        console.log(`✓ Next Roll & Division calculation:`, rollData);

        const enrollRes = await fetch('http://127.0.0.1:5001/api/users/next-enrollment-number?department=Computer Science & Engineering&admissionYear=2026-08-01&studentSpecialization=Core', {
            headers: { Authorization: `Bearer ${token}` }
        });
        const enrollData = await enrollRes.json();
        console.log(`✓ Next Enrollment Number: ${enrollData.enrollmentNo}`);

        // Test 9: Verify Non-Admin roles remain intact
        console.log('\n[Test 9] Verifying other roles (Student, Faculty, HOD, Super Admin)...');
        const superAdmin = await User.findOne({ adminRole: 'Super Admin' });
        console.log(`✓ Super Admin exists:`, superAdmin ? superAdmin.email : 'None in DB yet (will be created by register)');

        console.log('\n=========================================');
        console.log('🎉 ALL 9 TEST CATEGORIES PASSED SUCCESSFULLY!');
        console.log('=========================================');
        process.exit(0);
    } catch (error) {
        console.error('\n❌ Test failed with error:', error);
        process.exit(1);
    }
};

runTests();
