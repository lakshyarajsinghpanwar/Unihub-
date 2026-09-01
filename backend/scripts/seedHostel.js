// Seed the hostel management domain.
// Idempotent: structures (hostel/blocks/floors/rooms/beds/warden assignments/students/allocations/mess)
// are upserted; state-flavoured records (visitors, warden complaints, hostel announcements) are reset first.
// Usage: node scripts/seedHostel.js
require('dotenv').config();
const mongoose = require('mongoose');

const User = require('../models/User');
const Hostel = require('../models/Hostel');
const HostelBlock = require('../models/HostelBlock');
const HostelFloor = require('../models/HostelFloor');
const HostelRoom = require('../models/HostelRoom');
const HostelBed = require('../models/HostelBed');
const HostelWardenAssignment = require('../models/HostelWardenAssignment');
const HostelAllocation = require('../models/HostelAllocation');
const HostelVisitor = require('../models/HostelVisitor');
const MessMenu = require('../models/MessMenu');
const Complaint = require('../models/Complaint');
const Notification = require('../models/Notification');

const log = (...a) => console.log('[seedHostel]', ...a);
const daysAgo = (d) => new Date(Date.now() - d * 24 * 3600 * 1000);
const mkTs = (d) => ({ createdAt: d, updatedAt: d });

const WARDEN_EMAIL = '19831110001@university.edu';
const AO_EMAIL = 'admofficer@university.edu';
const DEPT = 'Computer Science & Engineering';
const DIVISION = 'A';

const MALE_STUDENTS = [
    { enrollmentNo: '20261050010', name: 'Arjun Mehta', room: '502', bed: '1' },
    { enrollmentNo: '20261050011', name: 'Vikram Singh', room: '503', bed: '2' },
    { enrollmentNo: '20261050012', name: 'Kunal Verma', room: '610', bed: '1' },
    { enrollmentNo: '20261050013', name: 'Devendra Patel', room: '702', bed: '1' }, // floor 7 (unassigned)
    { enrollmentNo: '20261050014', name: 'Sagar Malhotra', room: '103', bed: '2' }, // block A (unassigned)
    { enrollmentNo: '20261050016', name: 'Ankit Joshi', room: null },               // eligible (no allocation)
    { enrollmentNo: '20261050017', name: 'Rohan Deshmukh', room: null },            // eligible (no allocation)
];

async function ensureUser({ email, password, ...fields }) {
    let u = await User.findOne({ email });
    if (!u) {
        u = await User.create({ email, password, ...fields });
        log('created user', email);
    } else {
        // Pre-existing accounts (created outside this seed) KEEP their password.
        // Overwriting it would silently change a documented user's credential.
        await User.updateOne({ _id: u._id }, { $set: fields });
        u = await User.findById(u._id);
    }
    return u;
}

async function upsertHostel({ code, ...fields }) {
    const h = await Hostel.findOneAndUpdate(
        { code },
        { $set: { code, ...fields } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    return h;
}

async function upsertBlock(hostelId, name, code) {
    return HostelBlock.findOneAndUpdate(
        { hostel: hostelId, name },
        { $set: { hostel: hostelId, name, code, status: 'Active' } },
        { new: true, upsert: true }
    );
}

async function upsertFloor(hostelId, blockId, floorNumber, floorName) {
    return HostelFloor.findOneAndUpdate(
        { block: blockId, floorNumber },
        { $set: { hostel: hostelId, block: blockId, floorNumber, floorName, status: 'Active' } },
        { new: true, upsert: true }
    );
}

async function upsertRoom(hostelId, blockId, floorId, roomNumber) {
    return HostelRoom.findOneAndUpdate(
        { floor: floorId, roomNumber },
        { $set: { hostel: hostelId, block: blockId, floor: floorId, roomNumber, capacity: 3, roomType: 'Shared', status: 'Active' } },
        { new: true, upsert: true }
    );
}

async function upsertBed(hostelId, blockId, floorId, roomId, bedNumber) {
    return HostelBed.findOneAndUpdate(
        { room: roomId, bedNumber },
        { $set: { hostel: hostelId, block: blockId, floor: floorId, room: roomId, bedNumber, status: 'Available', occupiedBy: null } },
        { new: true, upsert: true }
    );
}

// Build rooms for a floor: floorNumber * 100 + n  (e.g. floor 6 -> 601..616)
async function buildRooms(hostel, block, floor, firstRoom, count) {
    const rooms = [];
    for (let n = 0; n < count; n++) {
        const num = String(firstRoom + n);
        const room = await upsertRoom(hostel._id, block._id, floor._id, num);
        for (let b = 1; b <= 3; b++) {
            await upsertBed(hostel._id, block._id, floor._id, room._id, String(b));
        }
        rooms.push(room);
    }
    return rooms;
}

async function main() {
    await mongoose.connect(process.env.MONGO_URI);
    log('connected');

    // ── Roles ────────────────────────────────────────────────────────────────
    const adminOfficer = await ensureUser({
        email: AO_EMAIL,
        password: 'Password123!',
        name: 'Suresh Kumar',
        role: 'staff',
        staffId: '20041010002',
        staffPosition: 'Administrative Officer',
        staffDepartment: 'Administration',
        staffType: 'Non-Teaching',
        phoneNumber: '9876543210',
        gender: 'Male',
        workStatus: 'Active'
    });

    const warden = await User.findOne({ staffPosition: 'Hostel Warden' }) ||
                   await User.findOne({ email: '20041110001@university.edu' }) ||
                   await User.findOne({ email: WARDEN_EMAIL });
    if (!warden) { throw new Error('Warden not found in database'); }
    log('roles ready: AO=' + adminOfficer.email, 'warden=' + warden.email);

    // ── Hostel structure ─────────────────────────────────────────────────────
    const hostel = await upsertHostel({
        code: 'SB',
        name: 'Sardar Bhawan',
        gender: 'Boys Hostel',
        capacity: 120,
        locationArea: 'Main Campus',
        description: 'Residential hostel for male students. Blocks A & B, 7 floors.',
        status: 'Active'
    });

    const blockA = await upsertBlock(hostel._id, 'A', 'A');
    const blockB = await upsertBlock(hostel._id, 'B', 'B');

    // Block A (entirely unassigned to any warden)
    const floorA1 = await upsertFloor(hostel._id, blockA._id, 1, 'Ground Floor');
    await buildRooms(hostel, blockA, floorA1, 101, 8);

    // Block B, assigned floors
    const floorB5 = await upsertFloor(hostel._id, blockB._id, 5, 'Fifth Floor');
    const floorB6 = await upsertFloor(hostel._id, blockB._id, 6, 'Sixth Floor');
    // Block B, UNASSIGNED floor (isolation proof within same block)
    const floorB7 = await upsertFloor(hostel._id, blockB._id, 7, 'Seventh Floor');

    await buildRooms(hostel, blockB, floorB5, 501, 8);
    await buildRooms(hostel, blockB, floorB6, 601, 16);
    await buildRooms(hostel, blockB, floorB7, 701, 8);

    // ── Warden assignments: Yogesh -> floors 5 & 6 ───────────────────────────
    for (const floor of [floorB5, floorB6]) {
        await HostelWardenAssignment.findOneAndUpdate(
            { warden: warden._id, floor: floor._id },
            { $set: { warden: warden._id, hostel: hostel._id, floor: floor._id, status: 'Active', assignedBy: adminOfficer._id, note: 'Seed assignment' } },
            { new: true, upsert: true }
        );
    }
    log('warden assigned to floors', floorB5.floorNumber, floorB6.floorNumber);

    // Map room numbers to created rooms per floor
    const roomLookup = async (floorId) => {
        const rooms = await HostelRoom.find({ floor: floorId }).lean();
        return rooms.reduce((m, r) => { m[r.roomNumber] = r; return m; }, {});
    };
    const roomsB5 = await roomLookup(floorB5._id);
    const roomsB6 = await roomLookup(floorB6._id);
    const roomsB7 = await roomLookup(floorB7._id);
    const roomsA1 = await roomLookup(floorA1._id);

    const bedOf = async (roomId, bedNumber) => HostelBed.findOne({ room: roomId, bedNumber }).lean();

    // ── Students ─────────────────────────────────────────────────────────────
    const studentFields = (enrollmentNo, name) => ({
        name,
        role: 'student',
        enrollmentNo,
        email: enrollmentNo + '@university.edu',
        personalEmail: enrollmentNo + '@gmail.com',
        phoneNumber: '98765' + String(10000 + Number(enrollmentNo.slice(-4))).slice(1, 6),
        gender: 'Male',
        department: DEPT,
        course: 'B.Tech',
        programs: 'UG',
        semester: 3,
        year: 2,
        division: DIVISION,
        admissionYear: new Date(Date.now() - 500 * 24 * 3600 * 1000),
        dob: new Date(Date.now() - 20 * 365 * 24 * 3600 * 1000),
        bloodGroup: 'B+',
        fatherName: name.split(' ').pop() + ' Senior',
        motherName: 'Smt. ' + name.split(' ').pop(),
        parentPhoneNumber: '97654' + String(10000 + Number(enrollmentNo.slice(-4))).slice(1, 6),
        currentAddress: 'University Hostel, Main Campus',
        city: 'Nagpur',
        state: 'Maharashtra',
        pincode: '440001',
        studentStatus: 'Active',
        isHostelite: true
    });

    const created = [];
    for (const s of MALE_STUDENTS) {
        const u = await ensureUser({ ...studentFields(s.enrollmentNo, s.name), password: 'password123' });
        created.push({ user: u, plan: s });
        log('student ready', u.enrollmentNo, u.name);
    }

    // Existing hostelites: fix legacy data
    const rahul = await User.findOne({ enrollmentNo: '20261050001' });
    if (rahul) {
        await User.updateOne({ _id: rahul._id }, {
            $set: {
                hostelName: 'Sardar Bhawan',
                hostelBlock: 'B',
                roomNumber: '616',
                bedNumber: '2',
                isHostelite: true
            }
        });
        log('rahul normalized', rahul.enrollmentNo);
    }
    const janvi = await User.findOne({ enrollmentNo: '20261050003' });
    if (janvi) {
        await User.updateOne({ _id: janvi._id }, {
            $set: { hostelName: 'Sardar Bhawan', isHostelite: true, hostelStatus: 'Out' }
        });
        log('janvi normalized', janvi.enrollmentNo);
    }

    // ── Allocations (authoritative reset; legacy flat records are replaced) ──
    await HostelAllocation.deleteMany({});
    log('legacy allocations wiped');

    const placementOf = async (room, bedNumber) => {
        const bed = await bedOf(room._id, bedNumber);
        if (!bed) throw new Error('Bed not found for ' + room.roomNumber + '/' + bedNumber);
        return bed;
    };

    const allocations = [
        { user: rahul, room: roomsB6['616'], bed: '2', floor: floorB6, block: blockB },
        { user: created[0].user, room: roomsB5['502'], bed: '1', floor: floorB5, block: blockB },
        { user: created[1].user, room: roomsB5['503'], bed: '2', floor: floorB5, block: blockB },
        { user: created[2].user, room: roomsB6['610'], bed: '1', floor: floorB6, block: blockB },
        { user: created[3].user, room: roomsB7['702'], bed: '1', floor: floorB7, block: blockB },   // out of warden scope
        { user: created[4].user, room: roomsA1['103'], bed: '2', floor: floorA1, block: blockA },   // out of warden scope
    ];

    const activeStudentIds = [];
    for (const a of allocations) {
        const bed = await placementOf(a.room, a.bed);

        // Historical allocate record (performed by AO)
        await HostelAllocation.create({
            ...mkTs(daysAgo(40)), student: a.user._id,
            hostel: hostel._id, block: a.block._id, floor: a.floor._id, room: a.room._id, bed: bed._id,
            hostelName: hostel.name, blockName: a.block.name, floorNumber: a.floor.floorNumber,
            roomNumber: a.room.roomNumber, bedNumber: bed.bedNumber,
            action: 'Allocate', status: 'Allocated', isActive: false, performedBy: adminOfficer._id,
            note: 'Admission-time allocation'
        });

        // Current residency (checked in by warden)
        await HostelAllocation.create({
            ...mkTs(daysAgo(20)), student: a.user._id,
            hostel: hostel._id, block: a.block._id, floor: a.floor._id, room: a.room._id, bed: bed._id,
            hostelName: hostel.name, blockName: a.block.name, floorNumber: a.floor.floorNumber,
            roomNumber: a.room.roomNumber, bedNumber: bed.bedNumber,
            action: 'CheckIn', status: 'Active', isActive: true, performedBy: warden._id
        });

        await HostelBed.updateOne({ _id: bed._id }, { $set: { status: 'Occupied', occupiedBy: a.user._id } });
        await User.updateOne({ _id: a.user._id }, {
            $set: {
                isHostelite: true,
                hostelBlock: a.block.name,
                roomNumber: a.room.roomNumber,
                bedNumber: bed.bedNumber,
                hostelStatus: 'CheckedIn'
            }
        });
        activeStudentIds.push(String(a.user._id));
        log('allocated', a.user.enrollmentNo, '->', a.room.roomNumber, '/', bed.bedNumber, 'floor', a.floor.floorNumber);
    }

    // ── Mess menu (7 days x 4 meals; one draft entry) ────────────────────────
    const meals = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
    const menu = {
        Breakfast: ['Poha, Kachori', 'Tea / Milk', 'Fruit'],
        Lunch: ['Dal, Roti, Rice', 'Mixed Veg', 'Salad', 'Pickle'],
        Snacks: ['Samosa / Bread Pakora', 'Chai'],
        Dinner: ['Butter Paneer / Dal', 'Roti, Jeera Rice', 'Gulab Jamun']
    };
    for (let d = 0; d < 7; d++) {
        for (const meal of meals) {
            const published = !(d === 0 && meal === 'Dinner'); // Sunday dinner stays draft
            await MessMenu.findOneAndUpdate(
                { hostel: hostel._id, dayOfWeek: d, meal },
                {
                    $set: {
                        hostel: hostel._id, dayOfWeek: d, meal,
                        items: menu[meal],
                        note: meal === 'Dinner' ? 'Dinner is served 7:30-9:30 PM' : '',
                        published,
                        createdBy: adminOfficer._id,
                        updatedBy: adminOfficer._id,
                        publishedBy: published ? adminOfficer._id : null,
                        publishedAt: published ? daysAgo(2) : null
                    }
                },
                { new: true, upsert: true }
            );
        }
    }
    log('mess menu ready (draft: Sunday Dinner)');

    // ── Visitors (reset + reseed) ────────────────────────────────────────────
    await HostelVisitor.deleteMany({});
    const [arjun, vikram] = [created[0].user, created[1].user];
    const devendra = created[3].user;

    await HostelVisitor.create({
        visitorName: 'Rajesh Mehta', phone: '9000011122', purpose: 'Personal visit', relation: 'Father',
        vehicleNo: 'MH31 XY 1234', student: arjun._id, hostel: hostel._id, floor: floorB5._id,
        roomNumber: '502', status: 'Checked In', enteredBy: warden._id, checkInTime: daysAgo(0)
    });
    await HostelVisitor.create({
        visitorName: 'Ramesh Nishad', phone: '9000022233', purpose: 'Delivered winter clothes', relation: 'Uncle',
        student: rahul._id, hostel: hostel._id, floor: floorB6._id, roomNumber: '616',
        status: 'Out', checkOutTime: daysAgo(1), enteredBy: warden._id, checkInTime: daysAgo(1)
    });
    await HostelVisitor.create({
        visitorName: 'Prakash Patel', phone: '9000033344', purpose: 'Family visit', relation: 'Brother',
        student: devendra._id, hostel: hostel._id, floor: floorB7._id, roomNumber: '702',
        status: 'Checked In', enteredBy: warden._id, checkInTime: daysAgo(0)
    });
    log('visitors ready');

    // ── Warden complaints (reset + reseed) ───────────────────────────────────
    await Complaint.deleteMany({ recipient: 'Hostel Warden' });
    const mkComplaint = async ({ user, subject, category, description, priority, status, response }) => {
        await Complaint.create({
            student: user._id, subject, category, description,
            recipient: 'Hostel Warden',
            studentName: user.name, enrollmentNo: user.enrollmentNo, department: user.department, division: user.division,
            priority, status, adminResponse: response || '',
            assignedTo: warden._id,
            timeline: [{ action: 'Complaint lodged by ' + user.name }]
        });
    };
    await mkComplaint({ user: rahul, subject: 'Water leakage in washroom', category: 'Hostel Issues',
        description: 'Serious water leakage from the ceiling in room 616 washroom since two days.', priority: 'High', status: 'Pending' });
    await mkComplaint({ user: arjun, subject: 'Broken bed frame', category: 'Infrastructure Issues',
        description: 'The bed frame in room 502 is broken and needs repair.', priority: 'Medium', status: 'In Progress' });
    await mkComplaint({ user: vikram, subject: 'Noise disturbance after midnight', category: 'Security Issues',
        description: 'Some residents play loud music after midnight on floor 5.', priority: 'Low', status: 'Resolved', response: 'Counseled the concerned students. Resolved.' });
    await mkComplaint({ user: devendra, subject: 'Ceiling fan speed issue', category: 'Infrastructure Issues',
        description: 'Fan in room 702 runs at low speed only.', priority: 'Medium', status: 'Pending' });
    log('warden complaints ready');

    // ── Hostel announcements (reset + reseed) ────────────────────────────────
    await Notification.deleteMany({ hostelOnly: true });
    await Notification.create({
        title: 'Water shutdown notice',
        message: 'Water supply will remain suspended on Saturday (10 AM - 4 PM) for overhead tank maintenance. Please store water in advance.',
        targetRole: 'student', hostelOnly: true, hostel: hostel._id, floorIds: [floorB5._id, floorB6._id],
        createdBy: warden._id
    });
    await Notification.create({
        title: 'Floor meeting',
        message: 'All residents of floor 7 are requested to attend the floor meeting on Sunday at 6 PM in the common hall.',
        targetRole: 'student', hostelOnly: true, hostel: hostel._id, floorIds: [floorB7._id],
        createdBy: warden._id
    });
    await Notification.create({
        title: 'Hostel cleanliness drive',
        message: 'A cleanliness drive will be conducted across all floors of Block B. Co-operation is appreciated.',
        targetRole: 'student', hostelOnly: true, hostel: hostel._id, floorIds: [floorB5._id, floorB6._id, floorB7._id],
        createdBy: adminOfficer._id
    });
    log('hostel announcements ready');

    // ── Summary ──────────────────────────────────────────────────────────────
    log('SUMMARY');
    log('hostels:', await Hostel.countDocuments());
    log('blocks:', await HostelBlock.countDocuments());
    log('floors:', await HostelFloor.countDocuments());
    log('rooms:', await HostelRoom.countDocuments());
    log('beds:', await HostelBed.countDocuments());
    log('warden assignments:', await HostelWardenAssignment.countDocuments());
    log('active allocations:', await HostelAllocation.countDocuments({ isActive: true }));
    log('allocation records:', await HostelAllocation.countDocuments());
    log('mess entries:', await MessMenu.countDocuments());
    log('visitors:', await HostelVisitor.countDocuments());
    log('warden complaints:', await Complaint.countDocuments({ recipient: 'Hostel Warden' }));
    log('hostel announcements:', await Notification.countDocuments({ hostelOnly: true }));
    log('DONE');
}

main()
    .then(async () => {
        await mongoose.disconnect();
        process.exit(0);
    })
    .catch(async e => {
        console.error('[seedHostel] ERROR', e.message);
        await mongoose.disconnect();
        process.exit(1);
    });