const mongoose = require('mongoose');
const assert = require('assert');
require('dotenv').config();

const Building = require('../models/Building');
const Floor = require('../models/Floor');
const Room = require('../models/Room');
const Timetable = require('../models/Timetable');
const FacilityAuditLog = require('../models/FacilityAuditLog');
const {
    createBuildingStructure,
    getBuildingStructure,
    updateBuildingStructure,
    deleteBuildingStructure,
    bulkDeleteFloors,
    bulkDeleteRooms,
    createBuilding,
    createFloor,
    createRoom,
    deleteRoom,
    checkRoomAvailability
} = require('../controllers/facilityController');

// Mock express req/res
const mockReqRes = (body = {}, params = {}, query = {}, user = null) => {
    const req = {
        body,
        params,
        query,
        user: user || {
            _id: new mongoose.Types.ObjectId(),
            name: 'Admin Test',
            email: 'admin.test@unihub.edu',
            role: 'admin',
            adminRole: 'Super Admin'
        },
        ip: '127.0.0.1',
        headers: { 'user-agent': 'UniHub-Test-Runner' }
    };

    let statusCode = 200;
    let responseData = null;

    const res = {
        status(code) {
            statusCode = code;
            return this;
        },
        json(data) {
            responseData = data;
            return this;
        },
        getStatusCode() { return statusCode; },
        getData() { return responseData; }
    };

    return { req, res };
};

async function runTestSuite() {
    console.log('====================================================');
    console.log('UNIHUB CAMPUS FACILITIES HIERARCHICAL BULK TEST SUITE');
    console.log('====================================================\n');

    await mongoose.connect(process.env.MONGO_URI);
    let passed = 0;
    let total = 0;

    const test = async (name, fn) => {
        total++;
        try {
            await fn();
            console.log(`✅ [PASS] ${name}`);
            passed++;
        } catch (err) {
            console.error(`❌ [FAIL] ${name}`);
            console.error(`   Error: ${err.message}\n`);
            if (err.stack) console.error(err.stack);
        }
    };

    // Clean up any test artifacts before start
    const TEST_CODE = 'TST_BLK_A';
    const SINGLE_CODE = 'TST_SGL_B';
    await Room.deleteMany({ roomNumber: { $regex: '^TST_' } });
    await Floor.deleteMany({ floorName: { $regex: '^TST_' } });
    await Building.deleteMany({ code: { $in: [TEST_CODE, SINGLE_CODE] } });

    let createdBuildingId = null;
    let floorIds = [];
    let roomIds = [];

    // TEST 1: Create building structure with 3 floors & 17 rooms
    await test('Test 1: Atomic creation of Building Structure with 3 floors & 17 rooms', async () => {
        const payload = {
            building: {
                name: 'Test Engineering Block A',
                code: TEST_CODE,
                locationArea: 'North Campus',
                status: 'Active',
                description: 'State-of-the-art engineering block'
            },
            floors: [
                {
                    floorNumber: 1,
                    floorName: 'Floor 1',
                    status: 'Active',
                    rooms: [
                        { roomNumber: 'TST_101', roomType: 'Classroom', capacity: 60 },
                        { roomNumber: 'TST_102', roomType: 'Classroom', capacity: 60 },
                        { roomNumber: 'TST_103', roomType: 'Classroom', capacity: 40 },
                        { roomNumber: 'TST_104', roomType: 'Laboratory', capacity: 30 },
                        { roomNumber: 'TST_105', roomType: 'Office', capacity: 10 }
                    ]
                },
                {
                    floorNumber: 2,
                    floorName: 'Floor 2',
                    status: 'Active',
                    rooms: [
                        { roomNumber: 'TST_201', roomType: 'Classroom', capacity: 60 },
                        { roomNumber: 'TST_202', roomType: 'Classroom', capacity: 60 },
                        { roomNumber: 'TST_203', roomType: 'Classroom', capacity: 60 },
                        { roomNumber: 'TST_204', roomType: 'Classroom', capacity: 60 },
                        { roomNumber: 'TST_205', roomType: 'Laboratory', capacity: 35 },
                        { roomNumber: 'TST_206', roomType: 'Seminar Hall', capacity: 120 }
                    ]
                },
                {
                    floorNumber: 3,
                    floorName: 'Floor 3',
                    status: 'Active',
                    rooms: [
                        { roomNumber: 'TST_301', roomType: 'Classroom', capacity: 80 },
                        { roomNumber: 'TST_302', roomType: 'Classroom', capacity: 60 },
                        { roomNumber: 'TST_303', roomType: 'Classroom', capacity: 60 },
                        { roomNumber: 'TST_304', roomType: 'Classroom', capacity: 60 },
                        { roomNumber: 'TST_305', roomType: 'Laboratory', capacity: 40 },
                        { roomNumber: 'TST_306', roomType: 'Conference Room', capacity: 25 }
                    ]
                }
            ]
        };

        const { req, res } = mockReqRes(payload);
        await createBuildingStructure(req, res);

        assert.strictEqual(res.getStatusCode(), 201, 'Should return 201 Created');
        const data = res.getData();
        assert.ok(data.building, 'Should return created building');
        assert.strictEqual(data.floorsCreated, 3, 'Should report 3 floors created');
        assert.strictEqual(data.roomsCreated, 17, 'Should report 17 rooms created');

        createdBuildingId = data.building._id;

        // Verify in DB directly
        const b = await Building.findById(createdBuildingId);
        assert.ok(b, 'Building must exist in DB');
        assert.strictEqual(b.code, TEST_CODE);

        const dbFloors = await Floor.find({ building: createdBuildingId }).sort({ floorNumber: 1 });
        assert.strictEqual(dbFloors.length, 3, 'Must have 3 floors in DB');
        floorIds = dbFloors.map(f => f._id);

        const dbRooms = await Room.find({ building: createdBuildingId });
        assert.strictEqual(dbRooms.length, 17, 'Must have 17 rooms in DB');
        roomIds = dbRooms.map(r => r._id);

        // Verify audit log
        const audit = await FacilityAuditLog.findOne({
            action: 'BUILDING_STRUCTURE_CREATED',
            'building.code': TEST_CODE
        });
        assert.ok(audit, 'Audit log entry must be created');
        assert.strictEqual(audit.floorsAffected, 3);
        assert.strictEqual(audit.roomsAffected, 17);
    });

    // TEST 2: Validation check - Duplicate building code or duplicate rooms
    await test('Test 2: Validation prevents duplicate building code and duplicate rooms', async () => {
        // Attempt duplicate building code
        const { req: dupReq, res: dupRes } = mockReqRes({
            building: { name: 'Duplicate Block', code: TEST_CODE },
            floors: []
        });
        await createBuildingStructure(dupReq, dupRes);
        assert.strictEqual(dupRes.getStatusCode(), 400, 'Duplicate building code must return 400');

        // Attempt duplicate room numbers within hierarchy
        const { req: dupRoomReq, res: dupRoomRes } = mockReqRes({
            building: { name: 'Another Block', code: 'TST_ANOTHER' },
            floors: [
                {
                    floorNumber: 1,
                    floorName: 'Floor 1',
                    rooms: [
                        { roomNumber: 'TST_DUP', capacity: 50 },
                        { roomNumber: 'TST_DUP', capacity: 50 }
                    ]
                }
            ]
        });
        await createBuildingStructure(dupRoomReq, dupRoomRes);
        assert.strictEqual(dupRoomRes.getStatusCode(), 400, 'Duplicate room numbers must return 400');
    });

    // TEST 3: Fetch building structure
    await test('Test 3: Get Building Structure returns complete nested tree', async () => {
        const { req, res } = mockReqRes({}, { id: createdBuildingId });
        await getBuildingStructure(req, res);

        assert.strictEqual(res.getStatusCode(), 200);
        const data = res.getData();
        assert.strictEqual(data.code, TEST_CODE);
        assert.strictEqual(data.floors.length, 3);
        assert.strictEqual(data.floors[0].rooms.length, 5);
        assert.strictEqual(data.floors[1].rooms.length, 6);
        assert.strictEqual(data.floors[2].rooms.length, 6);
    });

    // TEST 4: Edit structure in-place (add floor 4 with 3 rooms, modify room capacity, rename room, remove 1 room)
    let floor4Id = null;
    await test('Test 4: In-place Structure Edit preserves existing IDs and updates correctly', async () => {
        // Fetch current structure first
        const { req: getReq, res: getRes } = mockReqRes({}, { id: createdBuildingId });
        await getBuildingStructure(getReq, getRes);
        const current = getRes.getData();

        const originalRoom101Id = current.floors[0].rooms.find(r => r.roomNumber === 'TST_101')._id;

        // Prepare updated structure:
        // Floor 1: modify TST_101 capacity from 60 to 75, remove TST_105
        current.floors[0].rooms = current.floors[0].rooms.filter(r => r.roomNumber !== 'TST_105');
        const r101 = current.floors[0].rooms.find(r => r.roomNumber === 'TST_101');
        r101.capacity = 75;

        // Add Floor 4 with 3 rooms
        current.floors.push({
            floorNumber: 4,
            floorName: 'Floor 4',
            status: 'Active',
            rooms: [
                { roomNumber: 'TST_401', roomType: 'Classroom', capacity: 70 },
                { roomNumber: 'TST_402', roomType: 'Classroom', capacity: 70 },
                { roomNumber: 'TST_403', roomType: 'Laboratory', capacity: 45 }
            ]
        });

        const { req: putReq, res: putRes } = mockReqRes({
            building: { name: 'Test Engineering Block A (Renovated)', code: TEST_CODE },
            floors: current.floors
        }, { id: createdBuildingId });

        await updateBuildingStructure(putReq, putRes);

        assert.strictEqual(putRes.getStatusCode(), 200, 'Structure update should return 200');
        const updated = putRes.getData();

        // Verify Floor count = 4
        const updatedFloors = await Floor.find({ building: createdBuildingId }).sort({ floorNumber: 1 });
        assert.strictEqual(updatedFloors.length, 4, 'Should now have 4 floors');
        floor4Id = updatedFloors[3]._id;

        // Verify room count = 17 - 1 (TST_105 removed) + 3 (new in F4) = 19
        const updatedRooms = await Room.find({ building: createdBuildingId });
        assert.strictEqual(updatedRooms.length, 19, 'Should now have 19 rooms');

        // Verify original room 101 preserved its _id and has capacity 75
        const updatedRoom101 = await Room.findById(originalRoom101Id);
        assert.ok(updatedRoom101, 'Original room 101 must still exist');
        assert.strictEqual(updatedRoom101.capacity, 75, 'Room 101 capacity should be updated to 75');

        // Verify removed room TST_105 is gone
        const room105 = await Room.findOne({ building: createdBuildingId, roomNumber: 'TST_105' });
        assert.strictEqual(room105, null, 'TST_105 should be deleted');
    });

    // TEST 5: Bulk remove rooms
    await test('Test 5: Bulk remove rooms endpoint works correctly', async () => {
        const roomsToDelete = await Room.find({
            building: createdBuildingId,
            roomNumber: { $in: ['TST_402', 'TST_403'] }
        });
        assert.strictEqual(roomsToDelete.length, 2);

        const { req, res } = mockReqRes({ roomIds: roomsToDelete.map(r => r._id) });
        await bulkDeleteRooms(req, res);

        assert.strictEqual(res.getStatusCode(), 200);
        const remainingRooms = await Room.find({ building: createdBuildingId });
        assert.strictEqual(remainingRooms.length, 17, 'Should have 17 rooms remaining');
    });

    // TEST 6: Bulk remove floor
    await test('Test 6: Bulk remove floor endpoint deletes floor and its rooms', async () => {
        const { req, res } = mockReqRes({ floorIds: [floor4Id] });
        await bulkDeleteFloors(req, res);

        assert.strictEqual(res.getStatusCode(), 200);
        const remainingFloors = await Floor.find({ building: createdBuildingId });
        assert.strictEqual(remainingFloors.length, 3, 'Should be back to 3 floors');

        const remainingRooms = await Room.find({ building: createdBuildingId });
        assert.strictEqual(remainingRooms.length, 16, 'Should have 16 rooms remaining (TST_401 deleted with floor)');
    });

    // TEST 7: Safe dependency blocking on structure deletion
    await test('Test 7: Deletion of structure with active timetable dependencies is blocked safely', async () => {
        const sampleRoom = await Room.findOne({ building: createdBuildingId, roomNumber: 'TST_101' });
        assert.ok(sampleRoom);

        // Create a mock timetable assignment referencing this room
        const mockUserId = new mongoose.Types.ObjectId();
        const mockTimetable = await Timetable.create({
            program: 'TEST_PROG',
            course: 'TEST_COURSE',
            department: 'Test Facilities Engineering',
            semester: 8,
            slotPattern: 'A',
            createdBy: mockUserId,
            status: 'published',
            publishedSchedule: [
                {
                    division: 'Div A',
                    schedule: [
                        {
                            day: 'Monday',
                            slots: [
                                {
                                    slotNumber: 1,
                                    room: sampleRoom._id,
                                    roomName: sampleRoom.roomNumber,
                                    subject: 'Advanced Algorithms',
                                    isEmpty: false
                                }
                            ]
                        }
                    ]
                }
            ]
        });

        // Attempt to delete entire building structure
        const { req, res } = mockReqRes({}, { id: createdBuildingId });
        await deleteBuildingStructure(req, res);

        assert.strictEqual(res.getStatusCode(), 400, 'Must block deletion when active timetable dependency exists');
        const errData = res.getData();
        assert.ok(errData.conflicts && errData.conflicts.length > 0, 'Must provide conflict details');
        assert.strictEqual(errData.conflicts[0].type, 'Timetable');

        // Building, floors, and rooms must still be intact in DB!
        const bStillThere = await Building.findById(createdBuildingId);
        assert.ok(bStillThere, 'Building must NOT have been deleted');

        // Cleanup the mock timetable
        await Timetable.deleteOne({ _id: mockTimetable._id });
    });

    // TEST 8: Delete building structure after dependencies cleared
    await test('Test 8: Successful deletion of entire building structure when free of dependencies', async () => {
        const { req, res } = mockReqRes({}, { id: createdBuildingId });
        await deleteBuildingStructure(req, res);

        assert.strictEqual(res.getStatusCode(), 200, 'Deletion should succeed');

        // Verify building, floors, rooms deleted
        const b = await Building.findById(createdBuildingId);
        assert.strictEqual(b, null, 'Building must be deleted');

        const floorsLeft = await Floor.countDocuments({ building: createdBuildingId });
        assert.strictEqual(floorsLeft, 0, 'All floors must be deleted');

        const roomsLeft = await Room.countDocuments({ building: createdBuildingId });
        assert.strictEqual(roomsLeft, 0, 'All rooms must be deleted');

        // Verify audit log for removal
        const audit = await FacilityAuditLog.findOne({
            action: 'BUILDING_STRUCTURE_REMOVED',
            'building.code': TEST_CODE
        });
        assert.ok(audit, 'Removal audit log must exist');
    });

    // TEST 9: Existing Single-item operations remain 100% functional
    await test('Test 9: Single-item Add Building, Add Floor, Add Room, Delete Room work as before', async () => {
        // 1. Single Add Building
        const { req: bReq, res: bRes } = mockReqRes({
            name: 'Single Test Block',
            code: SINGLE_CODE,
            numberOfFloors: 1,
            locationArea: 'East Campus'
        });
        await createBuilding(bReq, bRes);
        assert.strictEqual(bRes.getStatusCode(), 201);
        const singleB = bRes.getData();

        // 2. Single Add Floor
        const { req: fReq, res: fRes } = mockReqRes({
            building: singleB._id,
            floorNumber: 5,
            floorName: 'Floor 5',
            status: 'Active'
        });
        await createFloor(fReq, fRes);
        assert.strictEqual(fRes.getStatusCode(), 201);
        const singleF = fRes.getData();

        // 3. Single Add Room
        const { req: rReq, res: rRes } = mockReqRes({
            roomNumber: 'TST_SGL_501',
            building: singleB._id,
            floor: singleF._id,
            roomType: 'Classroom',
            capacity: 75,
            status: 'Active'
        });
        await createRoom(rReq, rRes);
        assert.strictEqual(rRes.getStatusCode(), 201);
        const singleR = rRes.getData();

        // 4. Test Availability Inspector recognizing the single room
        const { req: avReq, res: avRes } = mockReqRes({}, {}, {
            roomId: singleR._id,
            day: 'Monday',
            slotNumber: 1
        });
        await checkRoomAvailability(avReq, avRes);
        assert.strictEqual(avRes.getStatusCode(), 200);
        assert.strictEqual(avRes.getData().isAvailable, true);

        // 5. Single Delete Room
        const { req: delRReq, res: delRRes } = mockReqRes({}, { id: singleR._id });
        await deleteRoom(delRReq, delRRes);
        assert.strictEqual(delRRes.getStatusCode(), 200);

        // Cleanup single block
        await Floor.deleteMany({ building: singleB._id });
        await Building.deleteOne({ _id: singleB._id });
    });

    console.log(`\n====================================================`);
    console.log(`TEST SUITE RESULTS: ${passed}/${total} PASSED`);
    console.log(`====================================================`);

    await mongoose.disconnect();
    if (passed !== total) {
        process.exit(1);
    }
}

runTestSuite().catch(err => {
    console.error('Fatal error in test suite:', err);
    process.exit(1);
});
