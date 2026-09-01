/**
 * UniHub Hostel Infrastructure Delete & Bulk Delete Management Test Suite
 */

const mongoose = require('mongoose');
const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const Hostel = require('../models/Hostel');
const HostelBlock = require('../models/HostelBlock');
const HostelFloor = require('../models/HostelFloor');
const HostelRoom = require('../models/HostelRoom');
const HostelBed = require('../models/HostelBed');
const HostelAllocation = require('../models/HostelAllocation');
const HostelAuditLog = require('../models/HostelAuditLog');

const API_BASE = 'http://localhost:5001/api/hostel-admin';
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
    return { status: res.status, ok: res.ok, data };
}

async function runHostelDeletionTests() {
    console.log('===============================================================');
    console.log('🧪 UNIHUB HOSTEL INFRASTRUCTURE DELETION & BULK DELETE SUITE');
    console.log('===============================================================\n');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('✓ Connected to MongoDB');

    // 1. Authorize Administrative Officer, Super Admin, and Student
    const adminOfficer = await User.findOne({ role: 'staff', staffPosition: 'Administrative Officer' }) ||
                         await User.findOne({ role: 'admin' });
    const superAdmin = await User.findOne({ role: 'admin' });

    // Dedicated test student for allocation testing
    const testStudent = await User.findOneAndUpdate(
        { email: 'test.hostel.student@university.edu' },
        {
            name: 'Test Hostel Student',
            email: 'test.hostel.student@university.edu',
            password: 'password123',
            role: 'student',
            department: 'Computer Science & Engineering',
            enrollmentNo: '20267059999'
        },
        { upsert: true, new: true }
    );

    if (!adminOfficer) throw new Error('Administrative Officer / Admin not found');

    const adminOfficerToken = jwt.sign({ id: adminOfficer._id }, JWT_SECRET, { expiresIn: '1h' });
    const studentToken = jwt.sign({ id: testStudent._id }, JWT_SECRET, { expiresIn: '1h' });
    const superAdminToken = jwt.sign({ id: superAdmin._id }, JWT_SECRET, { expiresIn: '1h' });

    console.log(`✓ Admin Officer user: ${adminOfficer.name} (${adminOfficer.email})`);
    console.log(`✓ Test Student user: ${testStudent.name} (${testStudent.email})`);

    // Clean up previous test artifacts & allocations for test student
    await HostelAllocation.deleteMany({ student: testStudent._id });
    await Hostel.deleteMany({ code: { $in: ['TEST_H1', 'TEST_H2', 'TEST_BULK_H'] } });
    await HostelAuditLog.deleteMany({ summary: /Test/i });

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 1: AUTHORIZATION GUARDS
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n[TEST 1] Verifying Authorization Guards on Deletion Endpoints...');
    const fakeId = new mongoose.Types.ObjectId();
    const studentDeleteRes = await apiRequest(`/rooms/${fakeId}`, {
        method: 'DELETE',
        token: studentToken
    });
    console.log(`  - Student DELETE /rooms/${fakeId} status: ${studentDeleteRes.status} (Expected: 403)`);
    if (studentDeleteRes.status !== 403) {
        throw new Error(`Expected 403 for student deletion attempt, got ${studentDeleteRes.status}`);
    }
    console.log('✓ TEST 1 PASSED: Unauthorized roles blocked from destructive endpoints.');

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 2: ROOM DELETION (EMPTY ROOM VS ACTIVE ALLOCATION)
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n[TEST 2] Testing Room Deletion & Dependency Checks...');
    
    // Create test infrastructure
    const testHostel = await Hostel.create({
        name: 'Test Hostel Alpha',
        code: 'TEST_H1',
        gender: 'Boys Hostel',
        capacity: 100
    });
    const testBlock = await HostelBlock.create({
        name: 'Test Block A',
        code: 'TBA',
        hostel: testHostel._id
    });
    const testFloor = await HostelFloor.create({
        hostel: testHostel._id,
        block: testBlock._id,
        floorNumber: 1,
        floorName: 'First Floor'
    });
    const testRoom = await HostelRoom.create({
        hostel: testHostel._id,
        block: testBlock._id,
        floor: testFloor._id,
        roomNumber: 'T-101',
        capacity: 2
    });
    const testBed1 = await HostelBed.create({
        hostel: testHostel._id,
        block: testBlock._id,
        floor: testFloor._id,
        room: testRoom._id,
        bedNumber: '1',
        status: 'Available'
    });
    const testBed2 = await HostelBed.create({
        hostel: testHostel._id,
        block: testBlock._id,
        floor: testFloor._id,
        room: testRoom._id,
        bedNumber: '2',
        status: 'Available'
    });

    // 2A. Query dependency summary for room
    const depRes = await apiRequest(`/dependency-summary/rooms/${testRoom._id}`, {
        method: 'GET',
        token: adminOfficerToken
    });
    console.log('  - Room dependency summary:', depRes.data);
    if (depRes.data.beds !== 2 || depRes.data.activeAllocations !== 0) {
        throw new Error('Unexpected room dependency counts');
    }

    // 2B. Attach active allocation to Room & verify deletion blocked
    const testAlloc = await HostelAllocation.create({
        student: testStudent._id,
        hostel: testHostel._id,
        block: testBlock._id,
        floor: testFloor._id,
        room: testRoom._id,
        bed: testBed1._id,
        allocatedBy: adminOfficer._id,
        isActive: true,
        action: 'Allocate',
        academicYear: '2026-2027',
        status: 'Allocated'
    });
    testBed1.status = 'Occupied';
    testBed1.occupiedBy = testStudent._id;
    await testBed1.save();

    const blockedRoomRes = await apiRequest(`/rooms/${testRoom._id}`, {
        method: 'DELETE',
        token: adminOfficerToken
    });
    console.log(`  - Deleting allocated room status: ${blockedRoomRes.status} (Expected: 400)`);
    console.log(`    Message: "${blockedRoomRes.data.message}"`);
    if (blockedRoomRes.status !== 400 || !blockedRoomRes.data.message.includes('active student allocation')) {
        throw new Error('Expected deletion to be blocked due to active allocation');
    }

    // 2C. Release allocation and verify room deletion succeeds
    testAlloc.isActive = false;
    await testAlloc.save();
    testBed1.status = 'Available';
    testBed1.occupiedBy = undefined;
    await testBed1.save();

    const deleteRoomRes = await apiRequest(`/rooms/${testRoom._id}`, {
        method: 'DELETE',
        token: adminOfficerToken
    });
    console.log(`  - Deleting empty room status: ${deleteRoomRes.status} (Expected: 200)`);
    if (deleteRoomRes.status !== 200) {
        throw new Error(`Failed to delete empty room: ${JSON.stringify(deleteRoomRes.data)}`);
    }

    // Verify room and its beds are deleted from MongoDB
    const roomInDb = await HostelRoom.findById(testRoom._id);
    const bedsInDb = await HostelBed.find({ room: testRoom._id });
    if (roomInDb !== null || bedsInDb.length !== 0) {
        throw new Error('Room or beds still present in DB after deletion');
    }

    // Verify audit log
    const roomAudit = await HostelAuditLog.findOne({ action: 'DELETE_ROOM', targetId: String(testRoom._id) });
    if (!roomAudit) throw new Error('Audit log for room deletion not found');
    console.log(`  - Audit log captured: ${roomAudit.summary}`);
    console.log('✓ TEST 2 PASSED: Room deletion safely enforced and dependency checks verified.');

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 3: BED DELETION (INDIVIDUAL)
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n[TEST 3] Testing Individual Bed Deletion...');
    const standaloneBed = await HostelBed.create({
        hostel: testHostel._id,
        block: testBlock._id,
        floor: testFloor._id,
        room: testRoom._id,
        bedNumber: '99',
        status: 'Available'
    });

    const deleteBedRes = await apiRequest(`/beds/${standaloneBed._id}`, {
        method: 'DELETE',
        token: adminOfficerToken
    });
    console.log(`  - Deleting available bed status: ${deleteBedRes.status}`);
    if (deleteBedRes.status !== 200) throw new Error('Failed to delete available bed');

    const bedInDb = await HostelBed.findById(standaloneBed._id);
    if (bedInDb !== null) throw new Error('Bed still exists in DB');
    console.log('✓ TEST 3 PASSED: Individual bed removed safely.');

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 4: FLOOR DELETION (CASCADING CHILDREN)
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n[TEST 4] Testing Floor Deletion & Cascading Removal...');
    const floorRoom = await HostelRoom.create({
        hostel: testHostel._id,
        block: testBlock._id,
        floor: testFloor._id,
        roomNumber: 'T-102',
        capacity: 2
    });
    await HostelBed.create({
        hostel: testHostel._id,
        block: testBlock._id,
        floor: testFloor._id,
        room: floorRoom._id,
        bedNumber: '1',
        status: 'Available'
    });

    const deleteFloorRes = await apiRequest(`/floors/${testFloor._id}`, {
        method: 'DELETE',
        token: adminOfficerToken
    });
    console.log(`  - Deleting floor status: ${deleteFloorRes.status}`);
    if (deleteFloorRes.status !== 200) throw new Error('Failed to delete floor');

    const floorInDb = await HostelFloor.findById(testFloor._id);
    const floorRoomsInDb = await HostelRoom.find({ floor: testFloor._id });
    const floorBedsInDb = await HostelBed.find({ floor: testFloor._id });
    if (floorInDb || floorRoomsInDb.length > 0 || floorBedsInDb.length > 0) {
        throw new Error('Floor child infrastructure not completely removed');
    }
    console.log('✓ TEST 4 PASSED: Floor and child infrastructure cascade-deleted.');

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 5: BLOCK & HOSTEL DELETION
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n[TEST 5] Testing Block & Hostel Deletion...');
    const deleteBlockRes = await apiRequest(`/blocks/${testBlock._id}`, {
        method: 'DELETE',
        token: adminOfficerToken
    });
    console.log(`  - Deleting block status: ${deleteBlockRes.status}`);
    if (deleteBlockRes.status !== 200) throw new Error('Failed to delete block');

    const deleteHostelRes = await apiRequest(`/hostels/${testHostel._id}`, {
        method: 'DELETE',
        token: adminOfficerToken
    });
    console.log(`  - Deleting hostel status: ${deleteHostelRes.status}`);
    if (deleteHostelRes.status !== 200) throw new Error('Failed to delete hostel');
    console.log('✓ TEST 5 PASSED: Block and Hostel deletions completed.');

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 6: "REMOVE ALL HOSTEL INFRASTRUCTURE" BULK SUPER ACTION
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n[TEST 6] Testing "Remove All Hostel Infrastructure" Bulk Action...');
    
    // Seed temporary bulk infrastructure
    const bulkHostel = await Hostel.create({ name: 'Bulk Test Hostel', code: 'TEST_BULK_H', gender: 'Boys Hostel', capacity: 50 });
    const bulkBlock = await HostelBlock.create({ name: 'Bulk Block', code: 'BB', hostel: bulkHostel._id });
    const bulkFloor = await HostelFloor.create({ hostel: bulkHostel._id, block: bulkBlock._id, floorNumber: 1, floorName: 'First Floor' });
    const bulkRoom = await HostelRoom.create({ hostel: bulkHostel._id, block: bulkBlock._id, floor: bulkFloor._id, roomNumber: 'B-101', capacity: 2 });
    const bulkBed = await HostelBed.create({ hostel: bulkHostel._id, block: bulkBlock._id, floor: bulkFloor._id, room: bulkRoom._id, bedNumber: '1', status: 'Available' });

    // 6A. Query live infrastructure summary
    const summaryRes = await apiRequest('/infrastructure/summary', {
        method: 'GET',
        token: adminOfficerToken
    });
    console.log('  - Live Infrastructure Summary:', summaryRes.data);
    if (summaryRes.data.hostels < 1 || summaryRes.data.rooms < 1) {
        throw new Error('Summary count mismatch');
    }

    // 6B. Attempt bulk delete without exact phrase
    const wrongPhraseRes = await apiRequest('/infrastructure/bulk-delete', {
        method: 'DELETE',
        body: JSON.stringify({ confirmationPhrase: 'DELETE' }),
        token: adminOfficerToken
    });
    console.log(`  - Bulk delete with wrong phrase status: ${wrongPhraseRes.status} (Expected: 400)`);
    if (wrongPhraseRes.status !== 400) throw new Error('Expected 400 for wrong confirmation phrase');

    // 6C. Attempt bulk delete with active allocation
    const bulkAlloc = await HostelAllocation.create({
        student: testStudent._id,
        hostel: bulkHostel._id,
        block: bulkBlock._id,
        floor: bulkFloor._id,
        room: bulkRoom._id,
        bed: bulkBed._id,
        allocatedBy: adminOfficer._id,
        isActive: true,
        action: 'Allocate',
        academicYear: '2026-2027',
        status: 'Allocated'
    });
    const blockedBulkRes = await apiRequest('/infrastructure/bulk-delete', {
        method: 'DELETE',
        body: JSON.stringify({ confirmationPhrase: 'REMOVE ALL' }),
        token: adminOfficerToken
    });
    console.log(`  - Bulk delete with active allocation status: ${blockedBulkRes.status} (Expected: 400)`);
    console.log(`    Message: "${blockedBulkRes.data.message}"`);
    if (blockedBulkRes.status !== 400) throw new Error('Expected bulk delete to be blocked');

    // Release all active allocations to simulate a clean infrastructure ready for bulk delete
    await HostelAllocation.updateMany({}, { $set: { isActive: false } });
    await HostelBed.updateMany({}, { $set: { occupiedBy: null, status: 'Available' } });

    // 6D. Perform valid bulk deletion with "REMOVE ALL"
    const validBulkRes = await apiRequest('/infrastructure/bulk-delete', {
        method: 'DELETE',
        body: JSON.stringify({ confirmationPhrase: 'REMOVE ALL' }),
        token: adminOfficerToken
    });
    console.log(`  - Bulk delete with "REMOVE ALL" status: ${validBulkRes.status} (Expected: 200)`);
    console.log('    Summary returned:', validBulkRes.data.summary);
    if (validBulkRes.status !== 200) throw new Error('Bulk delete failed');

    // Verify all hostel infrastructure collections are 0
    const [hRemaining, bRemaining, fRemaining, rRemaining, bedRemaining] = await Promise.all([
        Hostel.countDocuments(),
        HostelBlock.countDocuments(),
        HostelFloor.countDocuments(),
        HostelRoom.countDocuments(),
        HostelBed.countDocuments()
    ]);
    console.log(`  - Remaining in DB -> Hostels: ${hRemaining}, Blocks: ${bRemaining}, Floors: ${fRemaining}, Rooms: ${rRemaining}, Beds: ${bedRemaining}`);
    if (hRemaining !== 0 || bRemaining !== 0 || fRemaining !== 0 || rRemaining !== 0 || bedRemaining !== 0) {
        throw new Error('Hostel infrastructure not completely wiped');
    }

    // Verify non-hostel data is completely intact
    const studentCount = await User.countDocuments({ role: 'student' });
    console.log(`  - Non-hostel data integrity: ${studentCount} students intact in database.`);
    if (studentCount === 0) throw new Error('Students were accidentally modified!');

    // 6E. Verify Audit Log for Bulk Delete
    const bulkAudit = await HostelAuditLog.findOne({ action: 'BULK_DELETE_INFRASTRUCTURE' }).sort({ createdAt: -1 });
    if (!bulkAudit) throw new Error('Bulk deletion audit record not found');
    console.log(`  - Bulk Audit Log record verified: "${bulkAudit.summary}"`);
    console.log('✓ TEST 6 PASSED: "Remove All Hostel Infrastructure" super action fully validated.');

    // ─────────────────────────────────────────────────────────────────────────
    // RESTORE DEFAULT HOSTEL INFRASTRUCTURE FOR ONGOING USAGE
    // ─────────────────────────────────────────────────────────────────────────
    console.log('\n[RESTORE] Re-seeding standard hostel infrastructure for ongoing operations...');
    const { execSync } = require('child_process');
    execSync('node backend/scripts/seedHostel.js', { stdio: 'inherit' });
    console.log('✓ Standard hostel infrastructure re-seeded successfully.');

    await mongoose.disconnect();

    console.log('\n===============================================================');
    console.log('🎉 ALL HOSTEL INFRASTRUCTURE DELETION TESTS PASSED (6/6)!');
    console.log('===============================================================');
}

runHostelDeletionTests().catch(err => {
    console.error('\n❌ Test Suite Failed:', err);
    process.exit(1);
});
