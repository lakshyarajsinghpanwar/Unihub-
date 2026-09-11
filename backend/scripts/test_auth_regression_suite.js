/**
 * Comprehensive Authentication & Regression Test Suite
 * Validates:
 * 1. Valid credentials for 20051050002@university.edu (Khushal Patil - Dean) with password 04042005
 * 2. Login As "Teaching Staff" as well as system role "faculty"
 * 3. Case variation in email (20051050002@UNIVERSITY.EDU)
 * 4. Leading/trailing email whitespace (" 20051050002@university.edu ")
 * 5. Invalid password returns 401 and tracks failed attempts
 * 6. Non-existent email returns 401
 * 7. Role mismatch returns 400 with helpful error
 * 8. HOD login (20051050001@university.edu + 14032005)
 * 9. Student login (20261050001@university.edu + 12092004)
 * 10. Non-Teaching Staff login (20041010001@university.edu + 21072004)
 * 11. Admin login (mahindrachoudhary@university.edu + 21072004)
 * 12. JWT payload claims verification (authoritative role, positions, department)
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const jwt = require('jsonwebtoken');

const BASE_URL = 'http://127.0.0.1:5001/api';

async function postLogin(body) {
    const res = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
}

async function runAuthTests() {
    console.log('===============================================================');
    console.log('       STARTING UNIHUB AUTHENTICATION REGRESSION SUITE        ');
    console.log('===============================================================\n');

    let passed = 0;
    let failed = 0;

    function assert(condition, message) {
        if (condition) {
            console.log(`  ✓ ${message}`);
            passed++;
        } else {
            console.error(`  ✗ FAILED: ${message}`);
            failed++;
        }
    }

    // --- TEST 1: Exact target account (Khushal Patil) with "Teaching Staff" ---
    console.log('--- TEST 1: Exact Target User (20051050002@university.edu) with "Teaching Staff" ---');
    const t1 = await postLogin({
        email: '20051050002@university.edu',
        password: '04042005',
        role: 'Teaching Staff'
    });
    assert(t1.status === 200, `Status is 200 (got ${t1.status})`);
    assert(t1.data.name === 'Khushal Patil', `User name is Khushal Patil (got ${t1.data?.name})`);
    assert(t1.data.role === 'faculty', `System role is faculty (got ${t1.data?.role})`);
    assert(t1.data.facultyPosition === 'Dean', `Position is Dean (got ${t1.data?.facultyPosition})`);
    assert(Boolean(t1.data.token), `JWT token returned`);

    // Verify token claims
    if (t1.data?.token) {
        const decoded = jwt.decode(t1.data.token);
        assert(decoded.role === 'faculty', `JWT claim role is faculty`);
        assert(decoded.facultyPosition === 'Dean', `JWT claim facultyPosition is Dean`);
        assert(decoded.department === 'Computer Science & Engineering', `JWT claim department is correct`);
    }

    // --- TEST 2: Target account with standard system role "faculty" ---
    console.log('\n--- TEST 2: Target User with System Role "faculty" ---');
    const t2 = await postLogin({
        email: '20051050002@university.edu',
        password: '04042005',
        role: 'faculty'
    });
    assert(t2.status === 200, `Status is 200 (got ${t2.status})`);

    // --- TEST 3: Email Case Variation (uppercase) ---
    console.log('\n--- TEST 3: Case Insensitive Email Lookup ---');
    const t3 = await postLogin({
        email: '20051050002@UNIVERSITY.EDU',
        password: '04042005',
        role: 'Teaching Staff'
    });
    assert(t3.status === 200, `Status is 200 with UPPERCASE email`);

    // --- TEST 4: Leading and Trailing Whitespace ---
    console.log('\n--- TEST 4: Email Whitespace Trimming ---');
    const t4 = await postLogin({
        email: '   20051050002@university.edu   ',
        password: '04042005',
        role: 'Teaching Staff'
    });
    assert(t4.status === 200, `Status is 200 with leading/trailing whitespace`);

    // --- TEST 5: Invalid Password & Attempt Tracking ---
    console.log('\n--- TEST 5: Invalid Password Rejection & Attempt Warning ---');
    const t5 = await postLogin({
        email: '20051050002@university.edu',
        password: 'WrongPassword999',
        role: 'Teaching Staff'
    });
    assert(t5.status === 401, `Status is 401 for wrong password (got ${t5.status})`);
    assert(t5.data?.message?.includes('attempt(s) remaining'), `Message includes attempt tracking warning: "${t5.data?.message}"`);

    // Recover with correct login to clear failed attempts
    const t5Recover = await postLogin({
        email: '20051050002@university.edu',
        password: '04042005',
        role: 'Teaching Staff'
    });
    assert(t5Recover.status === 200, `Successfully recovered and cleared failed attempts on valid login`);

    // --- TEST 6: Non-existent User ---
    console.log('\n--- TEST 6: Unknown User Email ---');
    const t6 = await postLogin({
        email: 'nonexistent.user.999@university.edu',
        password: 'anyPassword123',
        role: 'student'
    });
    assert(t6.status === 401, `Status is 401 for unknown user (got ${t6.status})`);

    // --- TEST 7: Role Mismatch Rejection ---
    console.log('\n--- TEST 7: Role Mismatch Rejection ---');
    const t7 = await postLogin({
        email: '20051050002@university.edu',
        password: '04042005',
        role: 'student' // Khushal Patil is faculty, not student
    });
    assert(t7.status === 400, `Status is 400 for role mismatch (got ${t7.status})`);
    assert(t7.data?.message?.includes('select the correct role'), `Helpful error returned: "${t7.data?.message}"`);

    // --- TEST 8: HOD User (LakshyaRaj Singh Panwar) ---
    console.log('\n--- TEST 8: Teaching Staff HOD Login (LakshyaRaj Singh Panwar) ---');
    const t8 = await postLogin({
        email: '20051050001@university.edu',
        password: '14032005',
        role: 'Teaching Staff'
    });
    assert(t8.status === 200, `HOD logged in successfully (status 200)`);
    assert(t8.data?.facultyPosition === 'HOD', `Position is HOD`);

    // --- TEST 9: Student User (Rahul Nishad) ---
    console.log('\n--- TEST 9: Student Login (Rahul Nishad) ---');
    const t9 = await postLogin({
        email: '20261050001@university.edu',
        password: '12092004',
        role: 'student'
    });
    assert(t9.status === 200, `Student logged in successfully (status 200)`);
    assert(t9.data?.role === 'student', `Role is student`);

    // --- TEST 10: Non-Teaching Staff User (Amitabh Sharma) ---
    console.log('\n--- TEST 10: Non-Teaching Staff Login (Amitabh Sharma) ---');
    const t10 = await postLogin({
        email: '20041010001@university.edu',
        password: '21072004',
        role: 'Non-Teaching Staff'
    });
    assert(t10.status === 200, `Staff logged in successfully with label "Non-Teaching Staff"`);
    assert(t10.data?.role === 'staff', `Role is staff`);

    // --- TEST 11: Administrator User (Mahindra Choudhary) ---
    console.log('\n--- TEST 11: Admin Login (Mahindra Choudhary) ---');
    const t11 = await postLogin({
        email: 'mahindrachoudhary@university.edu',
        password: '21072004',
        role: 'admin'
    });
    assert(t11.status === 200, `Admin logged in successfully (status 200)`);
    assert(t11.data?.role === 'admin', `Role is admin`);

    console.log('\n===============================================================');
    console.log(`   TESTS COMPLETED: ${passed} PASSED, ${failed} FAILED       `);
    console.log('===============================================================');

    if (failed > 0) process.exit(1);
    process.exit(0);
}

runAuthTests().catch(err => {
    console.error('Fatal Test Error:', err);
    process.exit(1);
});
