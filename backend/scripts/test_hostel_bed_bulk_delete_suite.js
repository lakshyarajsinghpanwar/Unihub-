/**
 * test_hostel_bed_bulk_delete_suite.js
 * Comprehensive automated verification for the Hostel-Level "Delete All Beds" feature.
 */

const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: 'backend/.env' });

const User = require('../models/User');
const Hostel = require('../models/Hostel');
const HostelBlock = require('../models/HostelBlock');
const HostelFloor = require('../models/HostelFloor');
const HostelRoom = require('../models/HostelRoom');
const HostelBed = require('../models/HostelBed');
const HostelAllocation = require('../models/HostelAllocation');
const HostelAuditLog = require('../models/HostelAuditLog');

const BASE_URL = 'http://localhost:5001';

async function runBedBulkDeleteSuite() {
    console.log('===============================================================');
    console.log('🚀 RUNNING HOSTEL-LEVEL "DELETE ALL BEDS" TEST SUITE');
    console.log('===============================================================');

    await mongoose.connect(process.env.MONGO_URI);

    // 1. Prepare Auth Tokens
    const aoUser = await User.findOne({ staffPosition: 'Administrative Officer' });
    const studentUser = await User.findOne({ role: 'student' });

    if (!aoUser) throw new Error('Administrative Officer user not found');
    if (!studentUser) throw new Error('Student user not found');

    const aoToken = jwt.sign({ id: aoUser._id }, process.env.JWT_SECRET || 'secret', { expiresIn: '1h' });
    const studentToken = jwt.sign({ id: studentUser._id }, process.env.JWT_SECRET || 'secret', { expiresIn: '1h' });

    console.log(`[AUTH] AO: ${aoUser.name} (${aoUser.email}), Student: ${studentUser.name}`);

    // Create a temporary second hostel to verify isolation
    const hostel1 = await Hostel.findOne({ code: 'SB' }) || await Hostel.findOne();
    if (!hostel1) throw new Error('No baseline hostel found');

    const hostel2 = await Hostel.findOneAndUpdate(
        { code: 'ISOLATION_TEST' },
        { name: 'Hostel Beta Test', code: 'ISOLATION_TEST', gender: 'Boys Hostel', capacity: 50, status: 'Active' },
        { upsert: true, new: true }
    );

    const block2 = await HostelBlock.findOneAndUpdate(
        { hostel: hostel2._id, code: 'BETA_A' },
        { hostel: hostel2._id, name: 'Beta Block A', code: 'BETA_A', status: 'Active' },
        { upsert: true, new: true }
    );

    const floor2 = await HostelFloor.findOneAndUpdate(
        { hostel: hostel2._id, floorNumber: 1 },
        { hostel: hostel2._id, block: block2._id, floorNumber: 1, floorName: 'First Floor', status: 'Active' },
        { upsert: true, new: true }
    );

    const room2 = await HostelRoom.findOneAndUpdate(
        { hostel: hostel2._id, roomNumber: 'BETA_101' },
        { hostel: hostel2._id, block: block2._id, floor: floor2._id, roomNumber: 'BETA_101', roomType: 'Shared', capacity: 2, status: 'Active' },
        { upsert: true, new: true }
    );

    // Ensure 2 beds exist in Hostel 2
    await HostelBed.findOneAndUpdate(
        { hostel: hostel2._id, room: room2._id, bedNumber: '1' },
        { hostel: hostel2._id, floor: floor2._id, room: room2._id, bedNumber: '1', status: 'Available' },
        { upsert: true }
    );
    await HostelBed.findOneAndUpdate(
        { hostel: hostel2._id, room: room2._id, bedNumber: '2' },
        { hostel: hostel2._id, floor: floor2._id, room: room2._id, bedNumber: '2', status: 'Available' },
        { upsert: true }
    );

    console.log(`[SETUP] Primary Hostel: ${hostel1.name} (${hostel1._id})`);
    console.log(`[SETUP] Secondary Hostel: ${hostel2.name} (${hostel2._id})`);

    // TEST 1: GET Bed Summary for Primary Hostel
    console.log('\n[TEST 1] Testing GET /api/hostel-admin/hostels/:id/bed-summary...');
    const sumRes = await fetch(`${BASE_URL}/api/hostel-admin/hostels/${hostel1._id}/bed-summary`, {
        headers: { Authorization: `Bearer ${aoToken}` }
    });
    const sumData = await sumRes.json();
    console.log(`  - Status: ${sumRes.status}, Breakdown:`, sumData);
    if (sumRes.status !== 200 || !sumData.hostelName || sumData.totalBeds === undefined) {
        throw new Error('TEST 1 FAILED: Bed summary API returned invalid payload');
    }
    console.log('✓ TEST 1 PASSED: Bed breakdown fetched accurately.');

    // TEST 2: Unauthorized Access Check (Student role)
    console.log('\n[TEST 2] Testing Unauthorized Bulk Bed Deletion by Student...');
    const unauthRes = await fetch(`${BASE_URL}/api/hostel-admin/hostels/${hostel1._id}/beds/bulk-delete`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmationPhrase: 'DELETE ALL BEDS' })
    });
    console.log(`  - Status: ${unauthRes.status} (Expected: 403)`);
    if (unauthRes.status !== 403) {
        throw new Error(`TEST 2 FAILED: Expected 403 Forbidden, got ${unauthRes.status}`);
    }
    console.log('✓ TEST 2 PASSED: Non-staff role correctly rejected.');

    // TEST 3: Block Deletion when Occupied Beds / Active Allocations Exist
    console.log('\n[TEST 3] Testing Occupied Bed / Active Allocation Guard...');
    // Ensure an active allocation exists in hostel 1
    const activeAllocCount = await HostelAllocation.countDocuments({ hostel: hostel1._id, isActive: true });
    console.log(`  - Active allocations in ${hostel1.name}: ${activeAllocCount}`);

    const blockedRes = await fetch(`${BASE_URL}/api/hostel-admin/hostels/${hostel1._id}/beds/bulk-delete`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${aoToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmationPhrase: 'DELETE ALL BEDS' })
    });
    const blockedData = await blockedRes.json();
    console.log(`  - Status: ${blockedRes.status}, Message: "${blockedData.message}"`);
    if (blockedRes.status !== 400 || !blockedData.message.includes('occupied or linked to active hostel allocations')) {
        throw new Error('TEST 3 FAILED: Server allowed deletion despite active allocations!');
    }
    console.log('✓ TEST 3 PASSED: Occupied bed safety guard successfully blocked bulk deletion.');

    // TEST 4: Invalid Confirmation Phrase Rejection
    console.log('\n[TEST 4] Testing Invalid Confirmation Phrase...');
    const wrongPhraseRes = await fetch(`${BASE_URL}/api/hostel-admin/hostels/${hostel2._id}/beds/bulk-delete`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${aoToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmationPhrase: 'WRONG_PHRASE' })
    });
    const wrongData = await wrongPhraseRes.json();
    console.log(`  - Status: ${wrongPhraseRes.status}, Message: "${wrongData.message}"`);
    if (wrongPhraseRes.status !== 400 || !wrongData.message.includes('Exact confirmation phrase')) {
        throw new Error('TEST 4 FAILED: Server did not reject invalid confirmation phrase.');
    }
    console.log('✓ TEST 4 PASSED: Invalid confirmation phrase rejected.');

    // TEST 5: Successful Bulk Bed Deletion on Hostel 2 (No active allocations)
    console.log('\n[TEST 5] Testing Clean Bulk Bed Deletion on Hostel 2 (Beta Test)...');
    const h2BedsBefore = await HostelBed.countDocuments({ hostel: hostel2._id });
    console.log(`  - Beds in ${hostel2.name} before deletion: ${h2BedsBefore}`);

    const deleteRes = await fetch(`${BASE_URL}/api/hostel-admin/hostels/${hostel2._id}/beds/bulk-delete`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${aoToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmationPhrase: 'DELETE ALL BEDS' })
    });
    const delData = await deleteRes.json();
    console.log(`  - Status: ${deleteRes.status}, Response:`, delData);
    if (deleteRes.status !== 200 || !delData.success || delData.deletedBeds !== h2BedsBefore) {
        throw new Error('TEST 5 FAILED: Failed to delete hostel beds.');
    }

    const h2BedsAfter = await HostelBed.countDocuments({ hostel: hostel2._id });
    console.log(`  - Beds in ${hostel2.name} after deletion: ${h2BedsAfter} (Expected: 0)`);
    if (h2BedsAfter !== 0) {
        throw new Error('TEST 5 FAILED: Orphan beds remained after bulk deletion.');
    }
    console.log('✓ TEST 5 PASSED: All beds in Hostel 2 deleted successfully.');

    // TEST 6: Verify Isolation (Hostel 1 & other infrastructure remain untouched)
    console.log('\n[TEST 6] Verifying Hierarchy & Isolation Integrity...');
    const h2HostelExists = await Hostel.findById(hostel2._id);
    const h2BlockExists = await HostelBlock.findById(block2._id);
    const h2FloorExists = await HostelFloor.findById(floor2._id);
    const h2RoomExists = await HostelRoom.findById(room2._id);
    const h1BedsCount = await HostelBed.countDocuments({ hostel: hostel1._id });

    console.log(`  - Hostel 2 exists: ${!!h2HostelExists}`);
    console.log(`  - Block 2 exists: ${!!h2BlockExists}`);
    console.log(`  - Floor 2 exists: ${!!h2FloorExists}`);
    console.log(`  - Room 2 exists: ${!!h2RoomExists}`);
    console.log(`  - Beds in Hostel 1 untouched: ${h1BedsCount > 0} (${h1BedsCount} beds)`);

    if (!h2HostelExists || !h2BlockExists || !h2FloorExists || !h2RoomExists || h1BedsCount === 0) {
        throw new Error('TEST 6 FAILED: Non-bed data was corrupted or other hostel was affected!');
    }
    console.log('✓ TEST 6 PASSED: Hierarchy (Hostel, Block, Floor, Room) preserved and isolated.');

    // TEST 7: Verify Audit Log
    console.log('\n[TEST 7] Verifying Audit Log Entry...');
    const auditLog = await HostelAuditLog.findOne({
        action: 'BULK_DELETE_HOSTEL_BEDS',
        targetId: String(hostel2._id)
    }).sort({ createdAt: -1 });

    console.log(`  - Audit log found: ${!!auditLog}, Summary: "${auditLog?.summary}"`);
    if (!auditLog || auditLog.performedBy.email !== aoUser.email) {
        throw new Error('TEST 7 FAILED: Audit log missing or attributes incorrect.');
    }
    console.log('✓ TEST 7 PASSED: Audit log verified.');

    // Clean up temporary test hostel
    await HostelBed.deleteMany({ hostel: hostel2._id });
    await HostelRoom.deleteMany({ hostel: hostel2._id });
    await HostelFloor.deleteMany({ hostel: hostel2._id });
    await HostelBlock.deleteMany({ hostel: hostel2._id });
    await Hostel.deleteOne({ _id: hostel2._id });
    console.log('\n[CLEANUP] Temporary test hostel cleaned up.');

    console.log('\n===============================================================');
    console.log('🎉 ALL HOSTEL BED BULK DELETION TESTS PASSED (7/7)!');
    console.log('===============================================================');

    await mongoose.disconnect();
}

runBedBulkDeleteSuite().catch(err => {
    console.error('❌ TEST SUITE FAILED:', err);
    process.exit(1);
});
