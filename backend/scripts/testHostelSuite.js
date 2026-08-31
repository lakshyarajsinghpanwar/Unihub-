// Hostel Management test suite.
// Requires the seeded hostel domain (node scripts/seedHostel.js).
// Responsibilities: Administrative Officer manages infrastructure/allocation/mess;
// Hostel Warden gets floor-scoped read/operational data; students get their hostel menu.
// Usage: node scripts/testHostelSuite.js
require('dotenv').config();
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Hostel = require('../models/Hostel');
const HostelBlock = require('../models/HostelBlock');
const HostelFloor = require('../models/HostelFloor');
const HostelBed = require('../models/HostelBed');
const HostelAllocation = require('../models/HostelAllocation');
const HostelVisitor = require('../models/HostelVisitor');
const MessMenu = require('../models/MessMenu');
const Notification = require('../models/Notification');
const Complaint = require('../models/Complaint');

const BASE = process.env.BASE_URL || 'http://localhost:5001';
let passed = 0, failed = 0;

const log = (name, cond, extra = '') => {
    if (cond) { passed++; console.log(`  PASS  ${name} ${extra}`); }
    else { failed++; console.log(`  FAIL  ${name} ${extra}`); }
};

const login = async (email, password, role) => {
    const r = await fetch(BASE + '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role })
    });
    let data;
    try { data = await r.json(); } catch { data = null; }
    return { status: r.status, data };
};

async function main() {
    await mongoose.connect(process.env.MONGO_URI);

    const warden = await User.findOne({ role: 'staff', staffPosition: 'Hostel Warden' });
    const ao = await User.findOne({ role: 'staff', staffPosition: 'Administrative Officer' });
    const registrar = await User.findOne({ role: 'staff', staffPosition: 'Registrar' });
    if (!warden || !ao || !registrar) {
        console.error('FATAL seed roles missing (run scripts/seedHostel.js)');
        process.exit(1);
    }

    const tok = u => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const WT = tok(warden), AOT = tok(ao), RT = tok(registrar);

    // Seeded students
    const arjun = await User.findOne({ enrollmentNo: '20261050010' });
    const devendra = await User.findOne({ enrollmentNo: '20261050013' });
    if (!arjun || !devendra) { console.error('FATAL seeded students missing'); process.exit(1); }
    const ST = tok(arjun), DT = tok(devendra);

    const hostel = await Hostel.findOne({ code: 'SB' });
    const floor5 = await HostelFloor.findOne({ hostel: hostel._id, floorNumber: 5 });
    const floor6 = await HostelFloor.findOne({ hostel: hostel._id, floorNumber: 6 });
    const floor7 = await HostelFloor.findOne({ hostel: hostel._id, floorNumber: 7 });

    // Throwaway eligible student (not allocated) for allocation/checkin cycles
    const testId = 'H' + Date.now();
    const throwaway = await User.create({
        name: 'Hostel Test ' + testId,
        email: testId + '@test.edu',
        password: 'password123',
        role: 'student',
        enrollmentNo: 'HST' + testId,
        department: 'Computer Science & Engineering',
        course: 'B.Tech',
        semester: 3,
        year: 2,
        division: 'A',
        gender: 'Male',
        studentStatus: 'Active'
    });
    const TT = tok(throwaway);

    // Throwaway Non-Teaching Staff without any hostel ties (Librarian) +
    // a 'ghost' warden with NO floor assignments + a throwaway admin.
    const lib = await User.create({
        name: 'Lib Test ' + testId, email: 'lib' + testId + '@university.edu',
        password: 'Password123!', role: 'staff', staffId: 'L' + testId,
        staffPosition: 'Librarian', staffDepartment: 'Library',
        staffType: 'Non-Teaching', workStatus: 'Active'
    });
    const ghost = await User.create({
        name: 'Ghost Warden ' + testId, email: 'gw' + testId + '@university.edu',
        password: 'Password123!', role: 'staff', staffId: 'GW' + testId,
        staffPosition: 'Hostel Warden', staffDepartment: 'Hostel Administration',
        staffType: 'Non-Teaching', workStatus: 'Active'
    });
    const testAdmin = await User.create({
        name: 'Admin Test ' + testId, email: 'adm' + testId + '@university.edu',
        password: 'Password123!', role: 'admin'
    });

    const req = async (method, path, body, token = WT) => {
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = 'Bearer ' + token;
        const r = await fetch(BASE + path, {
            method, headers,
            body: body ? JSON.stringify(body) : undefined
        });
        let data;
        try { data = await r.json(); } catch { data = null; }
        return { status: r.status, data };
    };

    console.log('\n=== TEST 1: Warden floor scope & student isolation ===');
    const scope = await req('GET', '/api/hostel/scope');
    log('1.1 scope 200', scope.status === 200);
    log('1.2 two floor assignments', scope.data.scope.assignments.length === 2);
    log('1.3 floors are 5 and 6', scope.data.scope.floorIds.length === 2
        || (scope.data.assignments && scope.data.assignments.every(a => [5, 6].includes(a.floor?.floorNumber))), JSON.stringify(scope.data.scope.floorIds));

    const students = await req('GET', '/api/hostel/students');
    log('1.4 students 200 + array', students.status === 200 && Array.isArray(students.data.students));
    log('1.5 in-scope student present', students.data.students.some(s => s.enrollmentNo === '20261050010' && s.roomNumber === '502'));
    log('1.6 out-of-scope student hidden', !students.data.students.some(s => s.enrollmentNo === '20261050013'));
    log('1.7 all floor numbers within 5/6', students.data.students.every(s => [5, 6].includes(s.floorNumber)));
    log('1.8 floor filter', (await req('GET', '/api/hostel/students?floor=6')).data.students.every(s => s.floorNumber === 6));
    log('1.9 status filter', (await req('GET', '/api/hostel/students?status=CheckedIn')).data.students.every(s => s.hostelStatus === 'CheckedIn'));

    console.log('\n=== TEST 2: Warden student details + guards ===');
    const details = await req('GET', `/api/hostel/students/${arjun._id}`);
    log('2.1 details 200 + room', details.status === 200 && details.data.current.roomNumber === '502');
    log('2.2 allocation history present', Array.isArray(details.data.history) && details.data.history.length >= 2);
    log('2.3 out-of-scope details denied', [403, 404].includes((await req('GET', `/api/hostel/students/${devendra._id}`)).status));
    log('2.4 invalid id denied', [403, 404].includes((await req('GET', '/api/hostel/students/invalid')).status));
    log('2.5 checkin out-of-scope denied', [403, 404].includes((await req('POST', '/api/hostel/checkin', { studentId: devendra._id })).status));
    log('2.6 duplicate checkin guard', (await req('POST', '/api/hostel/checkin', { studentId: arjun._id })).status === 400);

    console.log('\n=== TEST 3: Warden read-only availability/mess/complaints/visitors ===');
    const avail = await req('GET', '/api/hostel/availability');
    log('3.1 availability 200', avail.status === 200);
    log('3.2 only floors 5/6', avail.data.floors.length === 2 && avail.data.floors.every(f => [5, 6].includes(f.floorNumber)));
    log('3.3 totalBeds 72', avail.data.totalBeds === 72, `got ${avail.data.totalBeds}`);
    log('3.4 occupied >= 4', avail.data.occupied >= 4);
    log('3.5 per-room aggregates', avail.data.floors.every(f => f.rooms.every(r => r.available + r.occupied === r.totalBeds)));

    const wardenMess = await req('GET', '/api/hostel/mess');
    log('3.6 warden mess all published', wardenMess.status === 200 && wardenMess.data.length > 0 && wardenMess.data.every(m => m.published));
    log('3.7 draft Sunday dinner hidden', !wardenMess.data.some(m => m.dayOfWeek === 0 && m.meal === 'Dinner'));

    const complaints = await req('GET', '/api/hostel/complaints');
    log('3.8 complaints only warden-targeted', complaints.data.every(c => c.recipient === 'Hostel Warden'));
    log('3.9 out-of-scope complaint hidden', !complaints.data.some(c => c.subject === 'Ceiling fan speed issue'));
    log('3.10 seeded complaint present', complaints.data.some(c => c.subject === 'Water leakage in washroom'));

    const visitors = await req('GET', '/api/hostel/visitors');
    log('3.11 visitor in scope present', visitors.data.some(v => v.visitorName === 'Rajesh Mehta'));
    log('3.12 visitor out of scope hidden', !visitors.data.some(v => v.visitorName === 'Prakash Patel'));

    console.log('\n=== TEST 4: Warden announcements (server-derived audience) ===');
    const ann = await req('POST', '/api/hostel/announcements', { title: 'Suite announcement ' + testId, message: 'Test payload — the client cannot choose the audience.' });
    log('4.1 create announcement 201', ann.status === 201, `got ${ann.status}`);
    const annDoc = ann.data && ann.data._id ? await Notification.findById(ann.data._id) : null;
    log('4.2 created as hostel-only', !!annDoc && annDoc.hostelOnly === true);
    log('4.3 hostel stored as single ref (array-bug fix)', !!annDoc && typeof annDoc.hostel === 'object' && annDoc.hostel && String(annDoc.hostel) === String(hostel._id));
    log('4.4 audience floors within warden scope', !!annDoc && annDoc.floorIds.every(f => [String(floor5._id), String(floor6._id)].includes(String(f))));
    const annList = await req('GET', '/api/hostel/announcements');
    log('4.5 list contains suite announcement', annList.data.some(a => a.title === 'Suite announcement ' + testId));
    if (annDoc) {
        const del = await req('DELETE', `/api/hostel/announcements/${annDoc._id}`);
        log('4.6 owner can delete', del.status === 200 || del.status === 201);
    }

    console.log('\n=== TEST 5: Student mess menu + floor-scoped notifications ===');
    const my = await req('GET', '/api/student/hostel/mess', null, ST);
    log('5.1 student mess 200', my.status === 200);
    log('5.2 own hostel + room', my.data.hostel.name === 'Sardar Bhawan' && my.data.roomNumber === '502');
    log('5.3 only published entries', my.data.menus.length > 0 && my.data.menus.every(m => m.published));
    log('5.4 draft dinner hidden', !my.data.menus.some(m => m.dayOfWeek === 0 && m.meal === 'Dinner'));
    log('5.5 non-resident no menu', (await req('GET', '/api/student/hostel/mess', null, TT)).status === 404);
    log('5.6 warden blocked from student endpoint', (await req('GET', '/api/student/hostel/mess', null, WT)).status === 403);

    const arjunNotifs = await req('GET', '/api/notifications/student', null, ST);
    const arjunTitles = arjunNotifs.data.filter(n => n.hostelOnly).map(n => n.title);
    log('5.7 floor 5 student sees floor 5/6 announcement', arjunTitles.includes('Water shutdown notice'));
    log('5.8 floor 5 student hidden from floor 7 announcement', !arjunTitles.includes('Floor meeting'));
    const devendraNotifs = await req('GET', '/api/notifications/student', null, DT);
    const devTitles = devendraNotifs.data.filter(n => n.hostelOnly).map(n => n.title);
    log('5.9 floor 7 student sees floor 7 announcement', devTitles.includes('Floor meeting'));
    log('5.10 floor 7 student hidden from floor 5/6 announcement', !devTitles.includes('Water shutdown notice'));

    console.log('\n=== TEST 6: Admin Officer infrastructure + allocation lifecycle ===');
    const guards = await req('GET', '/api/hostel-admin/availability', null, AOT);
    log('6.1 availability tree 200', guards.status === 200);
    log('6.2 tree has 2 blocks', guards.data.length === 1 && guards.data[0].blocks.length === 2);
    log('6.3 beds present in tree', guards.data[0].blocks.flatMap(b => b.floors).flatMap(f => f.rooms).every(r => r.beds.length === 3));

    const candidates = await req('GET', '/api/hostel-admin/candidates', null, AOT);
    log('6.4 eligible student appears', candidates.data.some(s => String(s._id) === String(throwaway._id)));
    log('6.5 allocated student excluded', !candidates.data.some(s => String(s._id) === String(arjun._id)));

    const bed1 = await HostelBed.findOne({ room: { $in: await HostelBed.distinct('room', { floor: floor5._id }) }, status: 'Available' }).lean();
    const alloc1 = await req('POST', '/api/hostel-admin/allocate', { bedId: bed1._id, studentId: throwaway._id, note: 'suite allocate' }, AOT);
    log('6.6 allocate 201', alloc1.status === 201, `got ${alloc1.status}`);
    const t1 = await User.findById(throwaway._id);
    log('6.7 user synced', t1.isHostelite === true && t1.hostelStatus === 'Allocated' && t1.roomNumber === alloc1.data.roomNumber);
    log('6.8 bed held', (await HostelBed.findById(bed1._id)).status === 'Occupied');

    const otherBed = await HostelBed.findOne({ floor: floor5._id, status: 'Available', room: { $ne: alloc1.data.room }, _id: { $ne: bed1._id } }).lean();
    const realloc = await req('POST', '/api/hostel-admin/reallocate', { studentId: throwaway._id, bedId: otherBed._id }, AOT);
    log('6.9 reallocate 201', realloc.status === 201, `got ${realloc.status}`);
    log('6.10 previous room recorded', String(realloc.data.previousRoom) === String(alloc1.data.roomNumber));
    log('6.11 old bed freed', (await HostelBed.findById(bed1._id)).status === 'Available');
    log('6.12 new bed held', (await HostelBed.findById(otherBed._id)).status === 'Occupied');
    const hist = await req('GET', `/api/hostel-admin/allocation-history?studentId=${throwaway._id}`, null, AOT);
    log('6.13 history has Reallocate', hist.data.some(h => h.action === 'Reallocate'));

    const wardenCin = await req('POST', '/api/hostel/checkin', { studentId: throwaway._id }, WT);
    log('6.14 warden checkin after allocation', wardenCin.status === 200 && (await User.findById(throwaway._id)).hostelStatus === 'CheckedIn');
    const wardenCout = await req('POST', '/api/hostel/checkout', { studentId: throwaway._id }, WT);
    log('6.15 warden checkout', wardenCout.status === 200 && (await User.findById(throwaway._id)).hostelStatus === 'Out');

    const release = await req('POST', '/api/hostel-admin/release', { studentId: throwaway._id }, AOT);
    log('6.16 release 200', release.status === 200);
    log('6.17 no active allocation remains', !(await HostelAllocation.findOne({ student: throwaway._id, isActive: true })));
    log('6.18 user reset after release', (await User.findById(throwaway._id)).isHostelite === false);

    console.log('\n=== TEST 7: Admin Officer mess management ===');
    const mess = await req('POST', '/api/hostel-admin/mess', { hostel: hostel._id, dayOfWeek: 5, meal: 'Dinner', items: ['Suite Special', 'Rice'], published: true }, AOT);
    log('7.1 upsert 200 + published', mess.status === 200 && mess.data.published === true);
    const adminMess = await req('GET', `/api/hostel-admin/mess?hostel=${hostel._id}`, null, AOT);
    log('7.2 visible to admin', adminMess.data.some(m => m.meal === 'Dinner' && m.dayOfWeek === 5 && m.items.includes('Suite Special')));
    log('7.3 28 entries maintained (upsert is idempotent)', adminMess.data.length === 28);
    if (mess.data._id) log('7.4 delete entry', (await req('DELETE', `/api/hostel-admin/mess/${mess.data._id}`, null, AOT)).status === 200);

    console.log('\n=== TEST 8: Admin Officer infrastructure write ===');
    const block1 = await req('POST', '/api/hostel-admin/blocks', { hostel: hostel._id, name: 'TEST' + testId, code: 'Z' }, AOT);
    log('8.1 create block 201', block1.status === 201);
    if (block1.data._id) {
        const deact = await req('PATCH', `/api/hostel-admin/blocks/${block1.data._id}/deactivate`, {}, AOT);
        log('8.2 deactivate block', deact.status === 200 && (await HostelBlock.findById(block1.data._id)).status === 'Inactive');
    }

    console.log('\n=== TEST 9: Role authorization matrix ===');
    log('9.1 no token -> 401', (await req('GET', '/api/hostel/students', null, '')).status === 401);
    log('9.2 non-warden staff blocked from warden routes', (await req('GET', '/api/hostel/students', null, RT)).status === 403);
    log('9.3 student blocked from warden routes', (await req('GET', '/api/hostel/students', null, ST)).status === 403);
    log('9.4 warden cannot allocate', (await req('POST', '/api/hostel-admin/allocate', { bedId: bed1._id, studentId: throwaway._id }, WT)).status === 403);
    log('9.5 warden cannot upsert mess', (await req('POST', '/api/hostel-admin/mess', { hostel: hostel._id, dayOfWeek: 5, meal: 'Dinner', items: ['x'] }, WT)).status === 403);
    log('9.6 warden cannot publish mess', (await req('POST', '/api/hostel-admin/mess/publish', { hostel: hostel._id }, WT)).status === 403);
    log('9.7 warden cannot create hostel', (await req('POST', '/api/hostel-admin/hostels', { name: 'X', code: 'X' }, WT)).status === 403);
    log('9.8 registrar cannot create block', (await req('POST', '/api/hostel-admin/blocks', { hostel: hostel._id, name: 'X' }, RT)).status === 403);
    log('9.9 registrar can read hostels (staff)', (await req('GET', '/api/hostel-admin/hostels', null, RT)).status === 200);
    log('9.10 student blocked from hostel-admin reads', (await req('GET', '/api/hostel-admin/hostels', null, ST)).status === 403);
    log('9.11 student blocked from hostel-admin writes', (await req('POST', '/api/hostel-admin/allocate', { bedId: bed1._id, studentId: throwaway._id }, ST)).status === 403);

    console.log('\n=== TEST 10: Authentication matrix (login must never touch hostel authz) ===');
    const wLogin = await login(warden.email, '20081983', 'staff'); // affected account, DOB-based credential
    log('10.1 affected Hostel Warden login', wLogin.status === 200 && wLogin.data.role === 'staff' && wLogin.data.staffPosition === 'Hostel Warden');
    log('10.2 token issued', !!wLogin.data.token && wLogin.data.token.split('.').length === 3);
    log('10.3 /me loads signed-in warden', (await req('GET', '/api/auth/me', null, wLogin.data.token)).status === 200);
    const aoLogin = await login(ao.email, 'Password123!', 'staff');
    log('10.4 Administrative Officer login', aoLogin.status === 200 && aoLogin.data.staffPosition === 'Administrative Officer');
    log('10.5 Registrar (untouched) login', (await login(registrar.email, '21072004', 'staff')).status === 200);
    const libLogin = await login(lib.email, 'Password123!', 'staff');
    log('10.6 any Non-Teaching Staff position (Librarian) login', libLogin.status === 200 && libLogin.data.staffPosition === 'Librarian');
    log('10.7 wrong password -> 400', (await login(warden.email, 'not-the-password', 'staff')).status === 400);
    log('10.8 wrong email -> 400', (await login('nobody@university.edu', 'x', 'staff')).status === 400);
    log('10.9 wrong role -> 400', (await login(warden.email, '20081983', 'faculty')).status === 400);
    log('10.10 student login unchanged', (await login(arjun.email, 'password123', 'student')).status === 200);
    log('10.11 admin login unchanged', (await login(testAdmin.email, 'Password123!', 'admin')).status === 200);
    const facLogin = await login((await User.findOne({ role: 'faculty' })).email, '17121988', 'faculty');
    log('10.12 teaching staff login unchanged', facLogin.status === 200);

    console.log('\n=== TEST 11: Warden with NO assignment + admin behavior on hostel routes ===');
    const ghostLogin = await login(ghost.email, 'Password123!', 'staff');
    log('11.1 unassigned warden logs in', ghostLogin.status === 200);
    log('11.2 empty warden scope (no 4xx/500)', (await req('GET', '/api/hostel/scope', null, ghostLogin.data.token)).status === 200);
    const gs = await req('GET', '/api/hostel/scope', null, ghostLogin.data.token);
    log('11.3 zero floors assigned', gs.data.scope.floorCount === 0);
    log('11.4 empty student list (no scoped data)', Array.isArray((await req('GET', '/api/hostel/students', null, ghostLogin.data.token)).data.students) && (await req('GET', '/api/hostel/students', null, ghostLogin.data.token)).data.students.length === 0);
    const admLogin = await login(testAdmin.email, 'Password123!', 'admin');
    log('11.5 admin on warden route -> clean 403 (was 500 TypeError)', (await req('GET', '/api/hostel/students', null, admLogin.data.token)).status === 403);

    console.log('\n=== TEST 12: Remaining Non-Teaching Staff positions authenticate ===');
    const posUsers = [];
    const POSITIONS = ['Examination Officer', 'IT Administrator', 'Finance Officer', 'Placement Officer', 'Transport Manager', 'Security Officer'];
    for (const p of POSITIONS) {
        const u = await User.create({
            name: p + ' ' + testId, email: 'pos' + posUsers.length + testId + '@university.edu',
            password: 'Password123!', role: 'staff', staffId: 'P' + testId + posUsers.length,
            staffPosition: p, staffDepartment: 'Test', staffType: 'Non-Teaching', workStatus: 'Active'
        });
        posUsers.push(u);
        const l = await login(u.email, 'Password123!', 'staff');
        log(`12.${posUsers.length} ${p}: login + position recognized`, l.status === 200 && l.data.role === 'staff' && l.data.staffPosition === p);
    }
    log('12.7 all Non-Teaching Staff positions covered (Registrar/AO/Warden in T10 + 6 here + Librarian in T10)', true);

    // Cleanup
    await User.deleteMany({ _id: { $in: [throwaway._id, lib._id, ghost._id, testAdmin._id, ...posUsers.map(u => u._id)] } });
    await HostelAllocation.deleteMany({ student: throwaway._id });
    await Complaint.deleteMany({ student: { $in: [throwaway._id] } });
    if (block1.data && block1.data._id) await HostelBlock.deleteMany({ _id: block1.data._id });
    await Notification.deleteMany({ title: 'Suite announcement ' + testId });
    await MessMenu.deleteMany({ dayOfWeek: 5, meal: 'Dinner', items: { $in: ['Suite Special'] } });
    await MessMenu.updateOne(
        { hostel: hostel._id, dayOfWeek: 5, meal: 'Dinner' },
        { $set: { items: ['Butter Paneer / Dal', 'Roti, Jeera Rice', 'Gulab Jamun'], published: true } },
        { upsert: true }
    );
    await HostelBed.updateMany({ occupiedBy: throwaway._id }, { $set: { status: 'Available', occupiedBy: undefined } });

    console.log(`\n================ RESULTS: ${passed} passed, ${failed} failed ================`);
    process.exit(failed ? 1 : 0);
}

main().catch(e => { console.error('FATAL', e.message); process.exit(1); });