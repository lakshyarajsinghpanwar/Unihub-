const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
const jwt = require('jsonwebtoken');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const CampusLocation = require('../models/CampusLocation');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'secret';

async function runDeleteTests() {
    console.log('===============================================================');
    console.log('🧪 UNIHUB CAMPUS NAVIGATION — END-TO-END DELETE LOCATION TEST');
    console.log('===============================================================');

    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✓ Connected to MongoDB');

        // Fetch test users
        let superAdmin = await User.findOne({ role: 'admin', adminRole: 'Super Admin' });
        if (!superAdmin) superAdmin = await User.findOne({ role: 'admin' });
        let student = await User.findOne({ role: 'student' });
        let faculty = await User.findOne({ role: 'faculty' });

        const superAdminToken = jwt.sign({ id: superAdmin._id }, JWT_SECRET, { expiresIn: '1h' });
        const studentToken = student ? jwt.sign({ id: student._id }, JWT_SECRET, { expiresIn: '1h' }) : null;
        const facultyToken = faculty ? jwt.sign({ id: faculty._id }, JWT_SECRET, { expiresIn: '1h' }) : null;

        const BASE_URL = 'http://localhost:5001/api/locations';

        const apiRequest = async (endpoint, options = {}, token = superAdminToken) => {
            const url = `${BASE_URL}${endpoint}`;
            const res = await fetch(url, {
                ...options,
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                    ...(options.headers || {})
                }
            });
            const data = await res.json().catch(() => ({}));
            return { status: res.status, data, ok: res.ok };
        };

        // Step 0: Clean up any prior test records
        await CampusLocation.deleteMany({ name: 'Student Stationery Shop Test' });

        // Step 1: Super Admin creates "Student Stationery Shop Test"
        console.log('\n[Step 1] Creating official location: "Student Stationery Shop Test"...');
        const addRes = await apiRequest('/admin/add', {
            method: 'POST',
            body: JSON.stringify({
                name: 'Student Stationery Shop Test',
                category: 'Stationery',
                buildingName: 'Student Activity Center',
                floor: 'Ground Floor',
                latitude: 22.28750,
                longitude: 73.36200,
                description: 'Official student stationery & photocopy center'
            })
        });


        if (!addRes.ok || !addRes.data.location?._id) {
            console.error('❌ Failed to create test location:', addRes.data);
            process.exit(1);
        }
        const testId = addRes.data.location._id.toString();
        console.log(`✓ Created location with ID: ${testId}`);

        // Step 2: Verify location is visible across all user queries
        console.log('\n[Step 2] Verifying location appears in Super Admin, Student, Faculty, and Search queries...');
        
        const superAdminQuery = await apiRequest('', {}, superAdminToken);
        const hasSuperAdmin = (superAdminQuery.data || []).some(l => l._id.toString() === testId);
        console.log(`  - Visible to Super Admin: ${hasSuperAdmin}`);

        let hasStudent = true;
        if (studentToken) {
            const studentQuery = await apiRequest('', {}, studentToken);
            hasStudent = (studentQuery.data || []).some(l => l._id.toString() === testId);
            console.log(`  - Visible to Student: ${hasStudent}`);
        }

        let hasFaculty = true;
        if (facultyToken) {
            const facultyQuery = await apiRequest('', {}, facultyToken);
            hasFaculty = (facultyQuery.data || []).some(l => l._id.toString() === testId);
            console.log(`  - Visible to Teaching Staff: ${hasFaculty}`);
        }

        const searchQuery = await apiRequest('?search=Stationery', {}, superAdminToken);
        const hasSearch = (searchQuery.data || []).some(l => l._id.toString() === testId);
        console.log(`  - Visible in Search query: ${hasSearch}`);

        if (!hasSuperAdmin || !hasStudent || !hasFaculty || !hasSearch) {
            console.error('❌ Step 2 Failed: Location was not properly listed in all views.');
            process.exit(1);
        }
        console.log('✓ Step 2 PASSED: Location confirmed live in all official queries.');

        // Step 3: Super Admin Deletes the location
        console.log('\n[Step 3] Executing DELETE /api/locations/' + testId + '...');
        const deleteRes = await apiRequest(`/${testId}`, { method: 'DELETE' }, superAdminToken);
        console.log('Delete Response:', deleteRes.data);

        if (deleteRes.status !== 200 || deleteRes.data.message !== 'Campus location deleted successfully.') {
            console.error('❌ Step 3 Failed: Delete endpoint returned unexpected response:', deleteRes.data);
            process.exit(1);
        }
        console.log('✓ Step 3 PASSED: Server returned 200 and success confirmation.');

        // Step 4: Verify Database is completely cleared of the location
        console.log('\n[Step 4] Checking MongoDB for deleted location...');
        const dbCheck = await CampusLocation.findById(testId);
        const nameCheck = await CampusLocation.find({ name: 'Student Stationery Shop Test' });

        if (dbCheck !== null || nameCheck.length > 0) {
            console.error('❌ Step 4 Failed: Location document still found in MongoDB!', { dbCheck, nameCheck });
            process.exit(1);
        }
        console.log('✓ Step 4 PASSED: 0 records found in MongoDB for this location.');

        // Step 5: Verify GET /api/locations no longer returns the location for Super Admin
        console.log('\n[Step 5] Verifying Super Admin GET /api/locations after delete...');
        const superAdminAfter = await apiRequest('', {}, superAdminToken);
        const stillInSuperAdmin = (superAdminAfter.data || []).some(l => l._id.toString() === testId || l.name === 'Student Stationery Shop Test');

        if (stillInSuperAdmin) {
            console.error('❌ Step 5 Failed: Location still returned in Super Admin list.');
            process.exit(1);
        }
        console.log('✓ Step 5 PASSED: Location absent from Super Admin map locations.');

        // Step 6: Verify Student and Faculty queries no longer return the location
        if (studentToken) {
            console.log('\n[Step 6A] Verifying Student GET /api/locations after delete...');
            const studentAfter = await apiRequest('', {}, studentToken);
            const stillInStudent = (studentAfter.data || []).some(l => l._id.toString() === testId || l.name === 'Student Stationery Shop Test');
            if (stillInStudent) {
                console.error('❌ Step 6A Failed: Location still returned to Student.');
                process.exit(1);
            }
            console.log('✓ Step 6A PASSED: Location absent from Student map.');
        }

        if (facultyToken) {
            console.log('\n[Step 6B] Verifying Teaching Staff GET /api/locations after delete...');
            const facultyAfter = await apiRequest('', {}, facultyToken);
            const stillInFaculty = (facultyAfter.data || []).some(l => l._id.toString() === testId || l.name === 'Student Stationery Shop Test');
            if (stillInFaculty) {
                console.error('❌ Step 6B Failed: Location still returned to Teaching Staff.');
                process.exit(1);
            }
            console.log('✓ Step 6B PASSED: Location absent from Teaching Staff map.');
        }

        // Step 7: Verify Search query returns 0 results for the deleted location
        console.log('\n[Step 7] Verifying Search for deleted location...');
        const searchAfter = await apiRequest('?search=Student%20Stationery%20Shop%20Test', {}, superAdminToken);
        const searchResults = (searchAfter.data || []).filter(l => l.name === 'Student Stationery Shop Test');
        if (searchResults.length > 0) {
            console.error('❌ Step 7 Failed: Search query still returned deleted location.');
            process.exit(1);
        }
        console.log('✓ Step 7 PASSED: Search returns 0 matches for deleted location.');

        console.log('\n===============================================================');
        console.log('🎉 ALL DELETE LOCATION END-TO-END TESTS PASSED (7/7)!');
        console.log('===============================================================');
        process.exit(0);
    } catch (err) {
        console.error('❌ Test Runner Exception:', err);
        process.exit(1);
    }
}

runDeleteTests();
