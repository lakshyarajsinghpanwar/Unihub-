/**
 * test_staff_category_classification_suite.js
 * Automated test suite to verify Teaching Staff and Non-Teaching Staff categorization in Staff Management.
 */

const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: 'backend/.env' });

const User = require('../models/User');
const BASE_URL = 'http://localhost:5001';

async function runStaffClassificationSuite() {
    console.log('===============================================================');
    console.log('🎓 RUNNING STAFF MANAGEMENT CATEGORIZATION TEST SUITE');
    console.log('===============================================================');

    await mongoose.connect(process.env.MONGO_URI);

    const aoUser = await User.findOne({ staffPosition: 'Administrative Officer' });
    const studentUser = await User.findOne({ role: 'student' });
    const facultyUser = await User.findOne({ role: 'faculty' });
    const staffUser = await User.findOne({ role: 'staff', staffPosition: 'Librarian' }) || await User.findOne({ role: 'staff' });

    if (!aoUser) throw new Error('Administrative Officer not found');
    if (!studentUser) throw new Error('Student user not found');
    if (!facultyUser) throw new Error('Faculty user not found');
    if (!staffUser) throw new Error('Staff user not found');

    const aoToken = jwt.sign({ id: aoUser._id }, process.env.JWT_SECRET || 'secret', { expiresIn: '1h' });
    const studentToken = jwt.sign({ id: studentUser._id }, process.env.JWT_SECRET || 'secret', { expiresIn: '1h' });

    console.log(`[AUTH] AO: ${aoUser.name}, Faculty Sample: ${facultyUser.name}, Staff Sample: ${staffUser.name}`);

    // TEST 1: Fetch all staff and verify category classification
    console.log('\n[TEST 1] Testing GET /api/admin-officer/staff for accurate category & role fields...');
    const allRes = await fetch(`${BASE_URL}/api/admin-officer/staff`, {
        headers: { Authorization: `Bearer ${aoToken}` }
    });
    const allStaff = await allRes.json();
    console.log(`  - Total staff returned: ${allStaff.length}`);

    if (allRes.status !== 200 || !Array.isArray(allStaff) || allStaff.length === 0) {
        throw new Error('TEST 1 FAILED: Could not fetch staff list');
    }

    let facultyCount = 0;
    let staffCount = 0;

    for (const member of allStaff) {
        if (!member.role || !member.category) {
            throw new Error(`TEST 1 FAILED: Member ${member.name} is missing role or category projection`);
        }

        if (member.role === 'faculty') {
            facultyCount++;
            if (member.category !== 'Teaching Staff') {
                throw new Error(`TEST 1 FAILED: Faculty ${member.name} has category "${member.category}" instead of "Teaching Staff"`);
            }
        } else if (member.role === 'staff') {
            staffCount++;
            if (member.category !== 'Non-Teaching Staff') {
                throw new Error(`TEST 1 FAILED: Staff ${member.name} has category "${member.category}" instead of "Non-Teaching Staff"`);
            }
        }
    }

    console.log(`  - Verified Teaching Staff: ${facultyCount}`);
    console.log(`  - Verified Non-Teaching Staff: ${staffCount}`);
    console.log('✓ TEST 1 PASSED: All staff members have 100% accurate authoritative category matching their role.');

    // TEST 2: Filter by category=teaching
    console.log('\n[TEST 2] Testing category=teaching filter...');
    const teachingRes = await fetch(`${BASE_URL}/api/admin-officer/staff?category=teaching`, {
        headers: { Authorization: `Bearer ${aoToken}` }
    });
    const teachingStaff = await teachingRes.json();
    console.log(`  - Filtered Teaching Staff count: ${teachingStaff.length}`);

    if (teachingStaff.length !== facultyCount) {
        throw new Error(`TEST 2 FAILED: Expected ${facultyCount} teaching staff, got ${teachingStaff.length}`);
    }

    for (const s of teachingStaff) {
        if (s.role !== 'faculty' || s.category !== 'Teaching Staff') {
            throw new Error(`TEST 2 FAILED: Non-teaching staff leaked into teaching filter: ${s.name}`);
        }
    }
    console.log('✓ TEST 2 PASSED: Teaching filter returns only Teaching Staff.');

    // TEST 3: Filter by category=non-teaching
    console.log('\n[TEST 3] Testing category=non-teaching filter...');
    const nonTeachingRes = await fetch(`${BASE_URL}/api/admin-officer/staff?category=non-teaching`, {
        headers: { Authorization: `Bearer ${aoToken}` }
    });
    const nonTeachingStaff = await nonTeachingRes.json();
    console.log(`  - Filtered Non-Teaching Staff count: ${nonTeachingStaff.length}`);

    if (nonTeachingStaff.length !== staffCount) {
        throw new Error(`TEST 3 FAILED: Expected ${staffCount} non-teaching staff, got ${nonTeachingStaff.length}`);
    }

    for (const s of nonTeachingStaff) {
        if (s.role !== 'staff' || s.category !== 'Non-Teaching Staff') {
            throw new Error(`TEST 3 FAILED: Teaching staff leaked into non-teaching filter: ${s.name}`);
        }
    }
    console.log('✓ TEST 3 PASSED: Non-teaching filter returns only Non-Teaching Staff.');

    // TEST 4: Single Staff Detail API
    console.log('\n[TEST 4] Testing GET /api/admin-officer/staff/:id for Teaching and Non-Teaching users...');
    const facultyDetailRes = await fetch(`${BASE_URL}/api/admin-officer/staff/${facultyUser._id}`, {
        headers: { Authorization: `Bearer ${aoToken}` }
    });
    const facultyDetail = await facultyDetailRes.json();
    console.log(`  - Faculty detail: ${facultyDetail.name} -> Category: "${facultyDetail.category}", Position: "${facultyDetail.position}"`);

    const staffDetailRes = await fetch(`${BASE_URL}/api/admin-officer/staff/${staffUser._id}`, {
        headers: { Authorization: `Bearer ${aoToken}` }
    });
    const staffDetail = await staffDetailRes.json();
    console.log(`  - Staff detail: ${staffDetail.name} -> Category: "${staffDetail.category}", Position: "${staffDetail.position}"`);

    if (facultyDetail.category !== 'Teaching Staff' || staffDetail.category !== 'Non-Teaching Staff') {
        throw new Error('TEST 4 FAILED: Single staff detail API returned incorrect category classification');
    }
    console.log('✓ TEST 4 PASSED: Single staff detail API returns authoritative category.');

    // TEST 5: Unauthorized Access by Student
    console.log('\n[TEST 5] Testing Unauthorized Access by Student...');
    const unauthRes = await fetch(`${BASE_URL}/api/admin-officer/staff`, {
        headers: { Authorization: `Bearer ${studentToken}` }
    });
    console.log(`  - Status: ${unauthRes.status} (Expected: 403)`);
    if (unauthRes.status !== 403) {
        throw new Error(`TEST 5 FAILED: Expected 403 Forbidden, got ${unauthRes.status}`);
    }
    console.log('✓ TEST 5 PASSED: Unauthorized access rejected.');

    console.log('\n===============================================================');
    console.log('🎉 ALL STAFF MANAGEMENT CATEGORIZATION TESTS PASSED (5/5)!');
    console.log('===============================================================');

    await mongoose.disconnect();
}

runStaffClassificationSuite().catch(err => {
    console.error('❌ TEST SUITE FAILED:', err);
    process.exit(1);
});
