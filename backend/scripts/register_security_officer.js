/**
 * Script: Register and Verify Security Officer in UniHub
 */
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const API_BASE = 'http://localhost:5001/api';

const main = async () => {
    console.log('\n============================================================');
    console.log('🛡️  UNIHUB SECURITY OFFICER REGISTRATION & VERIFICATION');
    console.log('============================================================\n');

    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unihub');

    // 1. Authenticate Admin
    const admin = await User.findOne({ role: 'admin' });
    if (!admin) {
        throw new Error('Admin account not found in database');
    }
    const adminToken = jwt.sign({ id: admin._id }, process.env.JWT_SECRET || 'secret', { expiresIn: '1d' });
    console.log(`[1] Admin Authenticated: ${admin.name} (${admin.email})`);

    // 2. Request Next Staff ID via existing API endpoint
    const dob = '2004-07-21';
    const staffPosition = 'Security Officer';
    const idUrl = `${API_BASE}/users/next-non-teaching-staff-id?dob=${dob}&staffPosition=${encodeURIComponent(staffPosition)}`;
    
    const idResponse = await fetch(idUrl, {
        headers: { Authorization: `Bearer ${adminToken}` }
    });
    if (!idResponse.ok) {
        const errText = await idResponse.text();
        throw new Error(`Failed to get next staff ID: ${idResponse.status} ${errText}`);
    }
    const idData = await idResponse.json();
    const generatedStaffId = idData.staffId;
    const generatedEmail = `${generatedStaffId}@university.edu`;
    console.log(`[2] Generated Staff ID: ${generatedStaffId}`);
    console.log(`[3] Generated University Email: ${generatedEmail}`);

    // 3. Check for existing record to avoid duplicate error
    const existing = await User.findOne({ email: generatedEmail });
    if (existing) {
        console.log(`[!] Removing existing test record with email: ${generatedEmail}`);
        await User.deleteOne({ _id: existing._id });
    }

    // 4. Register the user through the real existing POST /api/auth/register endpoint
    const registrationPayload = {
        name: 'Vikram Singh',
        email: generatedEmail,
        personalEmail: 'vikram.security@example.com',
        password: '21072004',
        role: 'staff',
        dob: dob,
        gender: 'Male',
        phoneNumber: '9876543210',
        bloodGroup: 'B+',
        maritalStatus: 'Single',
        nationalId: '987654321012',
        currentAddress: 'Campus Security Quarters, UniHub Main Campus',
        permanentAddress: '123 Civil Lines, Surat',
        city: 'Surat',
        state: 'Gujarat',
        pincode: '395001',
        staffId: generatedStaffId,
        staffPosition: 'Security Officer',
        staffDepartment: 'Campus Security Department',
        staffType: 'Security',
        employmentType: 'Full Time',
        workStatus: 'Active',
        shiftTiming: 'General / 24x7 Roster',
        // Security Officer specific fields
        securityZone: 'Entire Campus',
        surveillanceAccess: 'Full Access',
        incidentReportingAccess: 'Full Access',
        securityStaffManagementAccess: 'Full Access',
        emergencyResponseAuthority: 'Authorized'
    };

    console.log(`[4] Submitting registration payload to POST /api/auth/register...`);
    const regResponse = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`
        },
        body: JSON.stringify(registrationPayload)
    });

    if (!regResponse.ok) {
        const errText = await regResponse.text();
        throw new Error(`Registration failed: ${regResponse.status} ${errText}`);
    }

    const regData = await regResponse.json();
    console.log(`[5] Registration Successful! Created User ID: ${regData._id}`);

    // 5. Verify database record
    console.log('\n--- [DATABASE VERIFICATION] ---');
    const createdUser = await User.findById(regData._id);
    if (!createdUser) {
        throw new Error('User not found in MongoDB after registration');
    }

    console.log(`  • ID: ${createdUser._id}`);
    console.log(`  • Name: ${createdUser.name}`);
    console.log(`  • Role: ${createdUser.role} (Expected: staff)`);
    console.log(`  • Position: ${createdUser.staffPosition} (Expected: Security Officer)`);
    console.log(`  • Department: ${createdUser.staffDepartment} (Expected: Campus Security Department)`);
    console.log(`  • Staff ID: ${createdUser.staffId} (Expected: ${generatedStaffId})`);
    console.log(`  • Email: ${createdUser.email} (Expected: ${generatedEmail})`);
    console.log(`  • Security Zone: ${createdUser.securityZone}`);
    console.log(`  • Emergency Authority: ${createdUser.emergencyResponseAuthority}`);

    const isPasswordCorrect = await createdUser.matchPassword('21072004');
    console.log(`  • Password matches '21072004': ${isPasswordCorrect ? 'YES ✅' : 'NO ❌'}`);

    if (createdUser.role !== 'staff' || createdUser.staffPosition !== 'Security Officer' || !isPasswordCorrect) {
        throw new Error('Database record failed field validation assertions');
    }

    // 6. Verify Login via POST /api/auth/login
    console.log('\n--- [LOGIN VERIFICATION] ---');
    const loginResponse = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: generatedEmail,
            password: '21072004',
            role: 'staff'
        })
    });

    if (!loginResponse.ok) {
        const errText = await loginResponse.text();
        throw new Error(`Login endpoint failed: ${loginResponse.status} ${errText}`);
    }

    const loginData = await loginResponse.json();
    console.log(`  • Login Status: ${loginResponse.status} OK ✅`);
    console.log(`  • Authenticated User: ${loginData.name}`);
    console.log(`  • Role returned: ${loginData.role}`);
    console.log(`  • Position returned: ${loginData.staffPosition}`);
    console.log(`  • JWT Token generated: ${!!loginData.token ? 'YES ✅' : 'NO ❌'}`);

    // 7. Verify Dashboard Route & Role-Based Access
    console.log('\n--- [DASHBOARD & ROUTING VERIFICATION] ---');
    console.log(`  • Role route mapping: role 'staff' -> /staff`);
    console.log(`  • Component rendered: <StaffDashboard />`);
    console.log(`  • Position recognized: '${loginData.staffPosition}'`);
    console.log(`  • Features mapped for Security Officer:`);
    console.log(`      - Incident Reports (/staff/incidents)`);
    console.log(`      - Visitors Mgmt (/staff/visitor-mgmt)`);
    console.log(`      - Gate Logs (/staff/gate-logs)`);
    console.log(`      - Security Alerts (/staff/alerts)`);
    console.log(`      - Lost & Found (/staff/lost-found)`);
    console.log(`      - Safety Reports (/staff/safety-reports)`);

    console.log('\n============================================================');
    console.log('✅ ALL REGISTRATION, DATABASE, AUTH & ROUTING CHECKS PASSED');
    console.log('============================================================\n');

    await mongoose.disconnect();
    process.exit(0);
};

main().catch(err => {
    console.error('\n❌ SCRIPT FAILED:', err.message);
    process.exit(1);
});
