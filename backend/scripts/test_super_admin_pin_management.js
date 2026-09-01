const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
const jwt = require('jsonwebtoken');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const CampusLocation = require('../models/CampusLocation');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'secret';

async function runTests() {
    console.log('--- STARTING SUPER ADMIN CAMPUS LOCATION PIN MANAGEMENT TESTS ---');
    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unihub');
        console.log('✓ Connected to MongoDB');

        // 1. Fetch or simulate users
        let superAdmin = await User.findOne({ role: 'admin', adminRole: 'Super Admin' });
        if (!superAdmin) {
            superAdmin = await User.findOne({ role: 'admin' });
        }
        let student = await User.findOne({ role: 'student' });
        let faculty = await User.findOne({ role: 'faculty' });

        if (!superAdmin) {
            console.error('❌ Could not find an admin user for test.');
            process.exit(1);
        }

        console.log(`✓ Super Admin user: ${superAdmin.email} (${superAdmin.role}, ${superAdmin.adminRole || 'Default Super'})`);
        console.log(`✓ Student user: ${student ? student.email : 'N/A'}`);
        console.log(`✓ Faculty user: ${faculty ? faculty.email : 'N/A'}`);

        // Generate tokens
        // Clean up any test records from prior runs
        await CampusLocation.deleteMany({ name: { $regex: /Test Engineering Block/i } });


        const superAdminToken = jwt.sign({ id: superAdmin._id }, JWT_SECRET, { expiresIn: '1h' });
        const studentToken = student ? jwt.sign({ id: student._id }, JWT_SECRET, { expiresIn: '1h' }) : null;

        const BASE_URL = 'http://localhost:5001/api/locations';

        const apiRequest = async (endpoint, options = {}) => {
            const url = `${BASE_URL}${endpoint}`;
            const res = await fetch(url, {
                ...options,
                headers: {
                    'Content-Type': 'application/json',
                    ...(options.headers || {})
                }
            });
            const data = await res.json().catch(() => ({}));
            return { status: res.status, data, ok: res.ok };
        };

        // TEST 1: Super Admin creates an official campus location
        console.log('\n[TEST 1] Super Admin adding an official campus location...');
        const addRes = await apiRequest('/admin/add', {
            method: 'POST',
            headers: { Authorization: `Bearer ${superAdminToken}` },
            body: JSON.stringify({
                name: 'Test Engineering Block X',
                category: 'Academic Block',
                latitude: 22.28912,
                longitude: 73.36450,
                buildingName: 'Engineering Wing X',
                floor: '2nd Floor',
                roomNumbers: ['X-201', 'X-202'],
                description: 'State of the art robotics and AI lab.'
            })
        });

        console.log('Add Response:', addRes.data.message);
        if (addRes.data.message === 'Campus location added successfully.' && addRes.data.location?._id) {
            console.log('✓ TEST 1 PASSED: Official pin added successfully with exact toast message.');
        } else {
            console.error('❌ TEST 1 FAILED: Unexpected add response', addRes.data);
            process.exit(1);
        }

        const locationId = addRes.data.location._id;

        // TEST 2: Verify pin appears in public verified locations list
        console.log('\n[TEST 2] Checking public verified locations reflection...');
        const publicRes = await apiRequest('', {
            headers: { Authorization: `Bearer ${superAdminToken}` }
        });
        const found = (Array.isArray(publicRes.data) ? publicRes.data : []).find(l => l._id.toString() === locationId.toString());
        if (found && found.name === 'Test Engineering Block X') {
            console.log('✓ TEST 2 PASSED: Pin is immediately live in public map query.');
        } else {
            console.error('❌ TEST 2 FAILED: Pin not found in public locations', publicRes.data);
            process.exit(1);
        }


        // TEST 3: Super Admin edits the location and updates coordinates directly
        console.log('\n[TEST 3] Super Admin editing location name, description, and coordinates...');
        const countBefore = await CampusLocation.countDocuments();
        const editRes = await apiRequest(`/${locationId}`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${superAdminToken}` },
            body: JSON.stringify({
                name: 'Test Engineering Block X (Updated)',
                category: 'Academic Block',
                latitude: 22.28955,
                longitude: 73.36488,
                buildingName: 'Engineering Wing X - North',
                floor: '3rd Floor',
                roomNumbers: ['X-301', 'X-302'],
                description: 'Updated description for lab'
            })
        });

        console.log('Edit Response:', editRes.data.message);
        const countAfter = await CampusLocation.countDocuments();

        if (editRes.data.message === 'Campus location updated successfully.' &&
            editRes.data.location?.name === 'Test Engineering Block X (Updated)' &&
            editRes.data.location?.latitude === 22.28955 &&
            countBefore === countAfter) {
            console.log('✓ TEST 3 PASSED: In-place update succeeded, coordinates updated, zero duplicates created.');
        } else {
            console.error('❌ TEST 3 FAILED: Edit update failed or created duplicate', editRes.data);
            process.exit(1);
        }

        // TEST 4: Student attempting to Edit or Delete receives 403 Forbidden
        if (studentToken) {
            console.log('\n[TEST 4A] Student attempting to Edit location (Should be 403 Forbidden)...');
            const studentEditRes = await apiRequest(`/${locationId}`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${studentToken}` },
                body: JSON.stringify({ name: 'Hacked by Student' })
            });
            if (studentEditRes.status === 403) {
                console.log('✓ TEST 4A PASSED: Student blocked with 403 Forbidden.');
            } else {
                console.error('❌ TEST 4A FAILED: Student edit returned status', studentEditRes.status);
                process.exit(1);
            }

            console.log('\n[TEST 4B] Student attempting to Delete location (Should be 403 Forbidden)...');
            const studentDeleteRes = await apiRequest(`/${locationId}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${studentToken}` }
            });
            if (studentDeleteRes.status === 403) {
                console.log('✓ TEST 4B PASSED: Student blocked with 403 Forbidden.');
            } else {
                console.error('❌ TEST 4B FAILED: Student delete returned status', studentDeleteRes.status);
                process.exit(1);
            }
        }

        // TEST 5: Super Admin Deletes the location
        console.log('\n[TEST 5] Super Admin deleting official location...');
        const deleteRes = await apiRequest(`/${locationId}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${superAdminToken}` }
        });

        console.log('Delete Response:', deleteRes.data.message);
        if (deleteRes.data.message === 'Campus location deleted successfully.') {
            console.log('✓ TEST 5 PASSED: Location deleted successfully with exact toast message.');
        } else {
            console.error('❌ TEST 5 FAILED: Unexpected delete response', deleteRes.data);
            process.exit(1);
        }

        // TEST 6: Verify location is removed from database and public list
        console.log('\n[TEST 6] Verifying deletion reflection across system...');
        const checkDoc = await CampusLocation.findById(locationId);
        const publicAfterRes = await apiRequest('', {
            headers: { Authorization: `Bearer ${superAdminToken}` }
        });
        const foundAfter = (Array.isArray(publicAfterRes.data) ? publicAfterRes.data : []).find(l => l._id.toString() === locationId.toString());

        if (!checkDoc && !foundAfter) {
            console.log('✓ TEST 6 PASSED: Pin completely removed from database and map destinations.');
        } else {
            console.error('❌ TEST 6 FAILED: Pin still exists after deletion');
            process.exit(1);
        }


        console.log('\n======================================================');
        console.log('ALL SUPER ADMIN PIN MANAGEMENT TESTS PASSED (6/6)!');
        console.log('======================================================');
        process.exit(0);
    } catch (err) {
        console.error('Test Execution Error:', err.message, err.response?.data || '');
        process.exit(1);
    }
}

runTests();
