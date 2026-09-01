/**
 * UniHub Global Code Collision Audit & Domain-Aware Registration Test Suite
 */

const mongoose = require('mongoose');
const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const User = require('../models/User');
const { resolveStaffPositionCode, getStaffPositionNumeric, validateCode } = require('../utils/codeRegistryValidator');

const API_BASE = 'http://localhost:5001/api';
const JWT_SECRET = process.env.JWT_SECRET || 'secret';

async function apiRequest(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const res = await fetch(url, {
        headers: {
            'Content-Type': 'application/json',
            ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
        },
        ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const err = new Error(data.message || `HTTP ${res.status}`);
        err.status = res.status;
        err.data = data;
        throw err;
    }
    return { status: res.status, data };
}

async function runAuditTests() {
    console.log('===============================================================');
    console.log('🧪 UNIHUB NUMERIC CODE AUDIT & REGISTRATION TEST SUITE');
    console.log('===============================================================\n');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('✓ Connected to MongoDB');

    // Step 0: Authorize as Super Admin
    console.log('\n[Step 0] Authorizing as Super Admin...');
    const superAdmin = await User.findOne({ role: 'admin' });
    if (!superAdmin) throw new Error('Super Admin not found in database');
    const adminToken = jwt.sign({ id: superAdmin._id }, JWT_SECRET, { expiresIn: '1h' });
    console.log(`✓ Admin token generated for: ${superAdmin.email}`);

    // Step 1: Unit tests for Code Registry Validator
    console.log('\n[Step 1] Testing Code Registry Validator Utility (Plain Numeric 3-Digit Codes)...');
    const code1 = resolveStaffPositionCode('IT Administrator');
    const code2 = resolveStaffPositionCode('105');
    const num1 = getStaffPositionNumeric('IT Administrator');

    console.log(`  - resolveStaffPositionCode('IT Administrator') -> ${code1}`);
    console.log(`  - resolveStaffPositionCode('105') -> ${code2}`);
    console.log(`  - getStaffPositionNumeric('IT Administrator') -> ${num1}`);

    if (code1 !== '105' || code2 !== '105' || num1 !== '105') {
        throw new Error(`Expected numeric code '105', got ${code1}`);
    }

    const collisionCheck = validateCode('STAFF_POSITION', '105', 'IT Administrator');
    console.log(`  - Cross-domain collision against B.Tech (now 705): ${collisionCheck.crossDomainCollisions.length === 0 ? 'CLEAN (No collision)' : 'CONFLICT'}`);
    if (collisionCheck.crossDomainCollisions.length > 0) {
        throw new Error('Unexpected collision in registry');
    }
    console.log('✓ Step 1 PASSED: Plain 3-digit numeric codes validated without collision.');

    // Step 2: Test IT Administrator (Code 105) registration with DOB 2004
    console.log('\n[Step 2] Testing IT Administrator (Code 105) registration with DOB 2004...');
    
    // Check next staff ID from API
    const nextIdRes2004 = await apiRequest('/users/next-non-teaching-staff-id?dob=2004-06-15&staffPosition=IT%20Administrator', {
        method: 'GET',
        token: adminToken
    });
    console.log('  - Generated Staff ID:', nextIdRes2004.data.staffId);
    console.log('  - Generated Email:', nextIdRes2004.data.email);
    console.log('  - Position Code:', nextIdRes2004.data.positionCode);

    if (!nextIdRes2004.data.staffId.startsWith('2004105')) {
        throw new Error(`Expected staffId to start with 2004105, got ${nextIdRes2004.data.staffId}`);
    }
    if (nextIdRes2004.data.staffId.includes('NT')) {
        throw new Error(`Staff ID must NOT contain NT prefix: ${nextIdRes2004.data.staffId}`);
    }

    // Clean up test user if previously registered
    await User.deleteMany({ email: { $in: [nextIdRes2004.data.email, '20041050099@university.edu', '20261050099@university.edu'] } });

    // Register IT Administrator
    const regPayload2004 = {
        name: 'Vikas Sharma',
        email: nextIdRes2004.data.email,
        password: 'password123',
        role: 'staff',
        dob: '2004-06-15',
        staffPosition: 'IT Administrator',
        staffDepartment: 'Information Technology Services',
        staffType: 'Full Time',
        staffId: nextIdRes2004.data.staffId,
        idType: 'Aadhaar Card',
        idNumber: '998877665544'
    };

    const regRes2004 = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify(regPayload2004),
        token: adminToken
    });
    console.log('  ✓ IT Administrator registered successfully with status:', regRes2004.status);

    // Verify Login for newly registered IT Administrator
    const loginRes2004 = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
            email: nextIdRes2004.data.email,
            password: 'password123',
            role: 'staff'
        })
    });
    console.log(`  ✓ Login succeeded for staff ${loginRes2004.data.name} (${loginRes2004.data.role}, ${loginRes2004.data.staffPosition})`);
    console.log('✓ Step 2 PASSED: IT Administrator (Code 105) registered and logged in cleanly.');

    // Step 3: Test all 10 Non-Teaching Staff Positions
    console.log('\n[Step 3] Testing all 10 Non-Teaching Staff Positions (101..111) for plain numeric IDs & Emails...');
    const POSITIONS = [
        { position: 'Registrar', code: '101' },
        { position: 'Administrative Officer', code: '102' },
        { position: 'Examination Officer', code: '103' },
        { position: 'Librarian', code: '104' },
        { position: 'IT Administrator', code: '105' },
        { position: 'Finance Officer', code: '106' },
        { position: 'Placement Officer', code: '107' },
        { position: 'Transport Manager', code: '108' },
        { position: 'Security Officer', code: '109' },
        { position: 'Hostel Warden', code: '111' }
    ];

    for (const item of POSITIONS) {
        const idRes = await apiRequest(`/users/next-non-teaching-staff-id?dob=1995-03-20&staffPosition=${encodeURIComponent(item.position)}`, {
            method: 'GET',
            token: adminToken
        });
        console.log(`  - [${item.position} (Code: ${item.code})] -> ID: ${idRes.data.staffId} | Email: ${idRes.data.email}`);
        
        if (!idRes.data.staffId.startsWith(`1995${item.code}`)) {
            throw new Error(`Expected ID prefix 1995${item.code}, got ${idRes.data.staffId}`);
        }
        if (idRes.data.staffId.includes('NT') || idRes.data.email.includes('nt')) {
            throw new Error(`Found unexpected NT prefix in ${idRes.data.staffId}`);
        }
    }
    console.log('✓ Step 3 PASSED: All 10 Non-Teaching Staff positions generate plain numeric identifiers.');

    // Step 4: Regression Test Existing Non-Teaching Staff and Students/Faculty
    console.log('\n[Step 4] Verifying Existing User Accounts remain intact...');
    
    // Existing staff accounts
    const existingStaffs = [
        { email: '20041010001@university.edu', position: 'Registrar', staffId: '20041010001' },
        { email: '20041020001@university.edu', position: 'Administrative Officer', staffId: '20041020001' },
        { email: '20041030001@university.edu', position: 'Examination Officer', staffId: '20041030001' },
        { email: '20041040001@university.edu', position: 'Librarian', staffId: '20041040001' }
    ];

    for (const staff of existingStaffs) {
        const doc = await User.findOne({ email: staff.email, role: 'staff' });
        if (!doc) throw new Error(`Existing staff account not found: ${staff.email}`);
        if (doc.staffId !== staff.staffId) throw new Error(`Staff ID modified for ${staff.email}`);
        if (doc.staffPosition !== staff.position) throw new Error(`Staff position modified for ${staff.email}`);
        console.log(`  ✓ Existing staff verified unchanged: ${doc.name} (${doc.email}, ${doc.staffPosition}, ID: ${doc.staffId})`);
    }

    // Existing student & faculty
    const existingStudent = await User.findOne({ role: 'student', email: '20261050001@university.edu' });
    if (existingStudent) {
        console.log(`  ✓ Existing student verified: ${existingStudent.name} (${existingStudent.email}, Enroll: ${existingStudent.enrollmentNo})`);
    }

    const existingFaculty = await User.findOne({ role: 'faculty', email: '20041050001@university.edu' });
    if (existingFaculty) {
        console.log(`  ✓ Existing faculty verified: ${existingFaculty.name} (${existingFaculty.email}, Staff ID: ${existingFaculty.staffId})`);
    }

    // Step 5: Test New Student Enrollment Generation (B.Tech CSE -> 705)
    console.log('\n[Step 5] Testing New Student Enrollment Generation with updated B.Tech CSE Code (705)...');
    const studentEnrollRes = await apiRequest('/users/next-enrollment-number?department=Computer%20Science%20%26%20Engineering&admissionYear=2026-08-01', {
        method: 'GET',
        token: adminToken
    });
    console.log('  - Generated Student Enrollment:', studentEnrollRes.data.enrollmentNo);
    if (!studentEnrollRes.data.enrollmentNo.startsWith('2026705')) {
        throw new Error(`Expected new student enrollment to start with 2026705, got ${studentEnrollRes.data.enrollmentNo}`);
    }
    console.log('✓ Step 5 PASSED: New student enrollment uses non-conflicting 705 department code.');

    // Clean up temporary test staff created during the run
    await User.deleteMany({ email: regPayload2004.email });
    console.log('\n✓ Cleaned up temporary test user.');

    await mongoose.disconnect();
    console.log('\n===============================================================');
    console.log('🎉 ALL NUMERIC CODE AUDIT & REGISTRATION TESTS PASSED (5/5)!');
    console.log('===============================================================');
}

runAuditTests().catch(err => {
    console.error('\n❌ Test Suite Failed:', err.data || err.message);
    process.exit(1);
});
