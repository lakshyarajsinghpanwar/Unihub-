const mongoose = require('mongoose');
const User = require('../models/User');
const Hostel = require('../models/Hostel');
const HostelBlock = require('../models/HostelBlock');
const HostelFloor = require('../models/HostelFloor');
const HostelRoom = require('../models/HostelRoom');
const HostelBed = require('../models/HostelBed');
const HostelAllocation = require('../models/HostelAllocation');
const MessMenu = require('../models/MessMenu');
const { isAdminOfficer } = require('../middleware/hostelMiddleware');

const asyncHandler = fn => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

// ─────────────────────────────────────────────────────────────────────────────
// HELPER: hierarchy validation
// ─────────────────────────────────────────────────────────────────────────────
const validObjectId = id => mongoose.isValidObjectId(id);

// Given a floor id, return { ok:false } or { ok:true, hostel, block, floor }
const getFloorChain = async (floorId) => {
    const floor = await HostelFloor.findById(floorId).lean();
    if (!floor) return { ok: false, error: 'Floor not found' };
    const block = await HostelBlock.findById(floor.block).lean();
    if (!block) return { ok: false, error: 'Block not found for floor' };
    const hostel = await Hostel.findById(floor.hostel).lean();
    if (!hostel) return { ok: false, error: 'Hostel not found for floor' };
    if (String(hostel._id) !== String(floor.hostel) || String(block.hostel) !== String(hostel._id) || String(block._id) !== String(floor.block)) {
        return { ok: false, error: 'Invalid hostel/block/floor relationship' };
    }
    return { ok: true, hostel, block, floor };
};

// Validate that a room belongs to the given floor's chain
const validateRoomHierarchy = async (hostel, block, floorId) => {
    const floor = await HostelFloor.findOne({ _id: floorId, hostel, block }).lean();
    return floor ? floor : null;
};

// Sync User convenience fields + bed occupancy from an active allocation
const syncUserFromAllocation = async (studentId) => {
    const alloc = await HostelAllocation.findOne({ student: studentId, isActive: true }).lean();
    const student = await User.findById(studentId);
    if (!student) return;

    if (alloc) {
        student.isHostelite = true;
        student.hostelName = alloc.hostelName || '';
        student.hostelBlock = alloc.blockName || '';
        student.roomNumber = alloc.roomNumber || '';
        student.bedNumber = alloc.bedNumber || '';
        student.hostelStatus = student.hostelStatus === 'CheckedIn' ? 'CheckedIn' : 'Allocated';
    } else {
        student.isHostelite = false;
        student.hostelName = '';
        student.hostelBlock = '';
        student.roomNumber = '';
        student.bedNumber = '';
        student.hostelStatus = 'Out';
    }
    await student.save();
};

// ─────────────────────────────────────────────────────────────────────────────
// HOSTELS CRUD
// ─────────────────────────────────────────────────────────────────────────────
const getHostels = asyncHandler(async (req, res) => {
    const { status, search } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (search) filter.$or = [{ name: { $regex: search, $options: 'i' } }, { code: { $regex: search, $options: 'i' } }];

    const hostels = await Hostel.find(filter).sort({ name: 1 }).lean();

    const withCounts = await Promise.all(hostels.map(async (h) => {
        const blockCount = await HostelBlock.countDocuments({ hostel: h._id });
        const floorCount = await HostelFloor.countDocuments({ hostel: h._id });
        const roomCount = await HostelRoom.countDocuments({ hostel: h._id });
        const bedCount = await HostelBed.countDocuments({ hostel: h._id });
        const activeAlloc = await HostelAllocation.countDocuments({ hostel: h._id, isActive: true });
        return { ...h, blockCount, floorCount, roomCount, bedCount, activeAlloc };
    }));

    res.json(withCounts);
});

const getHostelById = asyncHandler(async (req, res) => {
    const hostel = await Hostel.findById(req.params.id).lean();
    if (!hostel) { res.status(404); throw new Error('Hostel not found'); }
    const blocks = await HostelBlock.find({ hostel: hostel._id }).sort({ name: 1 }).lean();
    res.json({ ...hostel, blocks });
});

const createHostel = asyncHandler(async (req, res) => {
    const { name, code, gender, capacity, locationArea, description } = req.body;
    if (!name || !code) { res.status(400); throw new Error('Hostel name and code are required'); }

    const normalizedCode = code.trim().toUpperCase();
    if (await Hostel.findOne({ code: normalizedCode })) {
        res.status(400);
        throw new Error(`Hostel with code "${normalizedCode}" already exists`);
    }
    if (await Hostel.findOne({ name: name.trim().toLowerCase() })) {
        res.status(400);
        throw new Error(`Hostel with name "${name.trim()}" already exists`);
    }

    const hostel = await Hostel.create({
        name: name.trim(),
        code: normalizedCode,
        gender: gender || 'Boys Hostel',
        capacity: Number(capacity) || 0,
        locationArea: locationArea ? locationArea.trim() : 'Main Campus',
        description: description ? description.trim() : ''
    });
    res.status(201).json(hostel);
});

const updateHostel = asyncHandler(async (req, res) => {
    const hostel = await Hostel.findById(req.params.id);
    if (!hostel) { res.status(404); throw new Error('Hostel not found'); }

    const { name, code, gender, capacity, locationArea, description, status } = req.body;
    if (name && name.trim().toLowerCase() !== hostel.name.toLowerCase()) {
        const dup = await Hostel.findOne({ name: name.trim().toLowerCase(), _id: { $ne: hostel._id } });
        if (dup) { res.status(400); throw new Error(`Hostel with name "${name.trim()}" already exists`); }
        hostel.name = name.trim();
    }
    if (code && code.trim().toUpperCase() !== hostel.code) {
        const dup = await Hostel.findOne({ code: code.trim().toUpperCase(), _id: { $ne: hostel._id } });
        if (dup) { res.status(400); throw new Error(`Hostel with code "${code.trim().toUpperCase()}" already exists`); }
        hostel.code = code.trim().toUpperCase();
    }
    if (gender) hostel.gender = gender;
    if (capacity !== undefined) hostel.capacity = Number(capacity);
    if (locationArea !== undefined) hostel.locationArea = locationArea.trim();
    if (description !== undefined) hostel.description = description.trim();
    if (status) hostel.status = status;
    await hostel.save();
    res.json(hostel);
});

const deactivateHostel = asyncHandler(async (req, res) => {
    const hostel = await Hostel.findById(req.params.id);
    if (!hostel) { res.status(404); throw new Error('Hostel not found'); }
    const activeAlloc = await HostelAllocation.countDocuments({ hostel: hostel._id, isActive: true });
    if (activeAlloc > 0) {
        res.status(400);
        throw new Error(`Cannot deactivate hostel "${hostel.name}": ${activeAlloc} active allocation(s) exist. Release them first.`);
    }
    hostel.status = 'Inactive';
    await hostel.save();
    res.json({ message: `Hostel "${hostel.name}" deactivated` });
});

// ─────────────────────────────────────────────────────────────────────────────
// BLOCKS CRUD
// ─────────────────────────────────────────────────────────────────────────────
const getBlocks = asyncHandler(async (req, res) => {
    const { hostel, status } = req.query;
    const filter = {};
    if (hostel) filter.hostel = hostel;
    if (status) filter.status = status;
    const blocks = await HostelBlock.find(filter)
        .populate('hostel', 'name code gender status')
        .sort({ name: 1 })
        .lean();
    const withCounts = await Promise.all(blocks.map(async (b) => {
        const floorCount = await HostelFloor.countDocuments({ block: b._id });
        return { ...b, floorCount };
    }));
    res.json(withCounts);
});

const createBlock = asyncHandler(async (req, res) => {
    const { hostel, name, code, description } = req.body;
    if (!hostel || !name) { res.status(400); throw new Error('Hostel and block name are required'); }
    const h = await Hostel.findById(hostel);
    if (!h) { res.status(404); throw new Error('Hostel not found'); }
    if (h.status !== 'Active') { res.status(400); throw new Error(`Hostel "${h.name}" is not active`); }
    if (await HostelBlock.findOne({ hostel, name: name.trim() })) {
        res.status(400); throw new Error(`Block "${name.trim()}" already exists in "${h.name}"`);
    }
    const block = await HostelBlock.create({
        hostel, name: name.trim(),
        code: code ? code.trim().toUpperCase() : '',
        description: description ? description.trim() : ''
    });
    res.status(201).json(block);
});

const updateBlock = asyncHandler(async (req, res) => {
    const block = await HostelBlock.findById(req.params.id);
    if (!block) { res.status(404); throw new Error('Block not found'); }
    const { name, code, description, status } = req.body;
    if (name && name.trim() !== block.name) {
        const dup = await HostelBlock.findOne({ hostel: block.hostel, name: name.trim(), _id: { $ne: block._id } });
        if (dup) { res.status(400); throw new Error(`Block "${name.trim()}" already exists in this hostel`); }
        block.name = name.trim();
    }
    if (code !== undefined) block.code = code.trim().toUpperCase();
    if (description !== undefined) block.description = description.trim();
    if (status) block.status = status;
    await block.save();
    res.json(block);
});

const deactivateBlock = asyncHandler(async (req, res) => {
    const block = await HostelBlock.findById(req.params.id);
    if (!block) { res.status(404); throw new Error('Block not found'); }
    const activeAlloc = await HostelAllocation.countDocuments({ block: block._id, isActive: true });
    if (activeAlloc > 0) {
        res.status(400); throw new Error(`Cannot deactivate block "${block.name}": ${activeAlloc} active allocation(s) exist.`);
    }
    block.status = 'Inactive';
    await block.save();
    res.json({ message: `Block "${block.name}" deactivated` });
});

// ─────────────────────────────────────────────────────────────────────────────
// FLOORS CRUD
// ─────────────────────────────────────────────────────────────────────────────
const getFloors = asyncHandler(async (req, res) => {
    const { hostel, block, status } = req.query;
    const filter = {};
    if (hostel) filter.hostel = hostel;
    if (block) filter.block = block;
    if (status) filter.status = status;
    const floors = await HostelFloor.find(filter)
        .populate('hostel', 'name code gender status')
        .populate('block', 'name code')
        .sort({ floorNumber: 1 })
        .lean();
    const withCounts = await Promise.all(floors.map(async (f) => {
        const roomCount = await HostelRoom.countDocuments({ floor: f._id });
        return { ...f, roomCount };
    }));
    res.json(withCounts);
});

const createFloor = asyncHandler(async (req, res) => {
    const { hostel, block, floorNumber, floorName, description } = req.body;
    if (!hostel || !block || floorNumber === undefined || !floorName) {
        res.status(400); throw new Error('hostel, block, floorNumber, and floorName are required');
    }
    const blk = await HostelBlock.findById(block);
    if (!blk || String(blk.hostel) !== String(hostel)) {
        res.status(400); throw new Error('Block does not belong to the selected hostel');
    }
    const h = await Hostel.findById(hostel);
    if (!h || h.status !== 'Active') { res.status(400); throw new Error('Hostel is not active'); }

    if (await HostelFloor.findOne({ block, floorNumber: Number(floorNumber) })) {
        res.status(400); throw new Error(`Floor ${floorNumber} already exists in this block`);
    }
    const floor = await HostelFloor.create({
        hostel, block,
        floorNumber: Number(floorNumber),
        floorName: floorName.trim(),
        description: description ? description.trim() : ''
    });
    res.status(201).json(floor);
});

const updateFloor = asyncHandler(async (req, res) => {
    const floor = await HostelFloor.findById(req.params.id);
    if (!floor) { res.status(404); throw new Error('Floor not found'); }
    const { floorNumber, floorName, description, status } = req.body;
    if (floorNumber !== undefined && Number(floorNumber) !== floor.floorNumber) {
        const dup = await HostelFloor.findOne({ block: floor.block, floorNumber: Number(floorNumber), _id: { $ne: floor._id } });
        if (dup) { res.status(400); throw new Error(`Floor ${floorNumber} already exists in this block`); }
        floor.floorNumber = Number(floorNumber);
    }
    if (floorName) floor.floorName = floorName.trim();
    if (description !== undefined) floor.description = description.trim();
    if (status) floor.status = status;
    await floor.save();
    res.json(floor);
});

const deactivateFloor = asyncHandler(async (req, res) => {
    const floor = await HostelFloor.findById(req.params.id);
    if (!floor) { res.status(404); throw new Error('Floor not found'); }
    const activeAlloc = await HostelAllocation.countDocuments({ floor: floor._id, isActive: true });
    if (activeAlloc > 0) {
        res.status(400); throw new Error(`Cannot deactivate floor ${floor.floorNumber}: ${activeAlloc} active allocation(s) exist.`);
    }
    floor.status = 'Inactive';
    await floor.save();
    res.json({ message: `Floor ${floor.floorNumber} deactivated` });
});

// ─────────────────────────────────────────────────────────────────────────────
// ROOMS CRUD
// ─────────────────────────────────────────────────────────────────────────────
const getRooms = asyncHandler(async (req, res) => {
    const { hostel, block, floor, status } = req.query;
    const filter = {};
    if (hostel) filter.hostel = hostel;
    if (block) filter.block = block;
    if (floor) filter.floor = floor;
    if (status) filter.status = status;

    const rooms = await HostelRoom.find(filter)
        .populate('hostel', 'name code gender status')
        .populate('block', 'name code')
        .populate('floor', 'floorNumber floorName status')
        .sort({ roomNumber: 1 })
        .lean();

    const withCounts = await Promise.all(rooms.map(async (r) => {
        const bedCount = await HostelBed.countDocuments({ room: r._id });
        const occupiedBeds = await HostelAllocation.countDocuments({ room: r._id, isActive: true });
        const beds = await HostelBed.find({ room: r._id }).sort({ bedNumber: 1 }).lean();
        return { ...r, bedCount, occupiedBeds, availableBeds: bedCount - occupiedBeds, beds };
    }));
    res.json(withCounts);
});

const getRoomById = asyncHandler(async (req, res) => {
    const room = await HostelRoom.findById(req.params.id)
        .populate('hostel', 'name code gender')
        .populate('block', 'name code')
        .populate('floor', 'floorNumber floorName')
        .lean();
    if (!room) { res.status(404); throw new Error('Room not found'); }
    const beds = await HostelBed.find({ room: room._id })
        .populate('occupiedBy', 'name enrollmentNo')
        .sort({ bedNumber: 1 }).lean();
    res.json({ ...room, beds });
});

const createRoom = asyncHandler(async (req, res) => {
    const { hostel, block, floor, roomNumber, capacity, roomType, description, createBeds } = req.body;
    if (!hostel || !block || !floor || !roomNumber || capacity === undefined) {
        res.status(400); throw new Error('hostel, block, floor, roomNumber, and capacity are required');
    }
    const link = await getFloorChain(floor);
    if (!link.ok) { res.status(400); throw new Error(link.error); }
    if (String(block) !== String(link.block._id)) {
        res.status(400); throw new Error('Block does not match the selected floor');
    }
    if (link.hostel.status !== 'Active') { res.status(400); throw new Error('Hostel is not active'); }

    const normalizedRoom = String(roomNumber).trim().toUpperCase();
    if (await HostelRoom.findOne({ floor, roomNumber: normalizedRoom })) {
        res.status(400); throw new Error(`Room "${normalizedRoom}" already exists on this floor`);
    }

    const room = await HostelRoom.create({
        hostel, block, floor,
        roomNumber: normalizedRoom,
        capacity: Number(capacity),
        roomType: roomType || 'Shared',
        description: description ? description.trim() : ''
    });

    // Auto-create beds matching declared capacity
    if (createBeds !== false) {
        const bedDocs = [];
        for (let i = 1; i <= Number(capacity); i++) {
            bedDocs.push({ hostel, block, floor, room: room._id, bedNumber: String(i), status: 'Available' });
        }
        await HostelBed.insertMany(bedDocs);
    }

    res.status(201).json(room);
});

const updateRoom = asyncHandler(async (req, res) => {
    const room = await HostelRoom.findById(req.params.id);
    if (!room) { res.status(404); throw new Error('Room not found'); }
    const { roomNumber, capacity, roomType, description, status } = req.body;

    if (roomNumber && String(roomNumber).trim().toUpperCase() !== room.roomNumber) {
        const dup = await HostelRoom.findOne({ floor: room.floor, roomNumber: String(roomNumber).trim().toUpperCase(), _id: { $ne: room._id } });
        if (dup) { res.status(400); throw new Error(`Room "${roomNumber}" already exists on this floor`); }
        room.roomNumber = String(roomNumber).trim().toUpperCase();
    }
    if (capacity !== undefined) {
        const newCap = Number(capacity);
        const bedCount = await HostelBed.countDocuments({ room: room._id });
        if (newCap < bedCount) {
            res.status(400); throw new Error(`Cannot reduce capacity below existing bed count (${bedCount})`);
        }
        room.capacity = newCap;
    }
    if (roomType) room.roomType = roomType;
    if (description !== undefined) room.description = description.trim();
    if (status) room.status = status;
    await room.save();

    // If capacity increased, auto-create missing beds
    const activeBedCount = await HostelBed.countDocuments({ room: room._id });
    if (room.capacity > activeBedCount) {
        const bedDocs = [];
        for (let i = activeBedCount + 1; i <= room.capacity; i++) {
            bedDocs.push({ hostel: room.hostel, block: room.block, floor: room.floor, room: room._id, bedNumber: String(i) });
        }
        await HostelBed.insertMany(bedDocs);
    }
    res.json(room);
});

const deactivateRoom = asyncHandler(async (req, res) => {
    const room = await HostelRoom.findById(req.params.id);
    if (!room) { res.status(404); throw new Error('Room not found'); }
    const activeAlloc = await HostelAllocation.countDocuments({ room: room._id, isActive: true });
    if (activeAlloc > 0) {
        res.status(400); throw new Error(`Cannot deactivate room "${room.roomNumber}": ${activeAlloc} active allocation(s) exist.`);
    }
    room.status = 'Inactive';
    await room.save();
    res.json({ message: `Room "${room.roomNumber}" deactivated` });
});

// ─────────────────────────────────────────────────────────────────────────────
// BEDS CRUD
// ─────────────────────────────────────────────────────────────────────────────
const getBeds = asyncHandler(async (req, res) => {
    const { hostel, block, floor, room, status } = req.query;
    const filter = {};
    if (hostel) filter.hostel = hostel;
    if (block) filter.block = block;
    if (floor) filter.floor = floor;
    if (room) filter.room = room;
    if (status) filter.status = status;

    const beds = await HostelBed.find(filter)
        .populate('room', 'roomNumber capacity status')
        .populate('floor', 'floorNumber floorName')
        .populate('block', 'name')
        .populate('hostel', 'name code')
        .populate('occupiedBy', 'name enrollmentNo')
        .sort({ 'room.roomNumber': 1, bedNumber: 1 })
        .lean();
    res.json(beds);
});

const createBed = asyncHandler(async (req, res) => {
    const { room, bedNumber } = req.body;
    if (!room || !bedNumber) { res.status(400); throw new Error('room and bedNumber are required'); }
    const r = await HostelRoom.findById(room);
    if (!r) { res.status(404); throw new Error('Room not found'); }
    const bedCount = await HostelBed.countDocuments({ room: r._id });
    if (bedCount >= r.capacity) {
        res.status(400); throw new Error(`Room "${r.roomNumber}" is already at capacity (${r.capacity})`);
    }
    if (await HostelBed.findOne({ room, bedNumber: String(bedNumber).trim() })) {
        res.status(400); throw new Error(`Bed "${bedNumber}" already exists in room "${r.roomNumber}"`);
    }
    const bed = await HostelBed.create({
        hostel: r.hostel, block: r.block, floor: r.floor, room: r._id,
        bedNumber: String(bedNumber).trim()
    });
    res.status(201).json(bed);
});

const updateBed = asyncHandler(async (req, res) => {
    const bed = await HostelBed.findById(req.params.id);
    if (!bed) { res.status(404); throw new Error('Bed not found'); }
    const { bedNumber, status } = req.body;
    if (bedNumber && String(bedNumber).trim() !== bed.bedNumber) {
        const dup = await HostelBed.findOne({ room: bed.room, bedNumber: String(bedNumber).trim(), _id: { $ne: bed._id } });
        if (dup) { res.status(400); throw new Error(`Bed "${bedNumber}" already exists in this room`); }
        bed.bedNumber = String(bedNumber).trim();
    }
    if (status) {
        if (bed.status === 'Occupied' && status !== 'Occupied') {
            res.status(400); throw new Error('Cannot change status of an occupied bed; release the allocation first');
        }
        bed.status = status;
        if (status !== 'Occupied') bed.occupiedBy = undefined;
    }
    await bed.save();
    res.json(bed);
});

const deactivateBed = asyncHandler(async (req, res) => {
    const bed = await HostelBed.findById(req.params.id);
    if (!bed) { res.status(404); throw new Error('Bed not found'); }
    if (bed.status === 'Occupied') {
        res.status(400); throw new Error('Cannot deactivate an occupied bed; release the allocation first');
    }
    bed.status = 'Inactive';
    await bed.save();
    res.json({ message: `Bed "${bed.bedNumber}" deactivated` });
});

// ─────────────────────────────────────────────────────────────────────────────
// ALLOCATION
// ─────────────────────────────────────────────────────────────────────────────
const getEligibleStudents = asyncHandler(async (req, res) => {
    // Students with no active allocation (across any hostel) are eligible
    const { search } = req.query;
    const activeStudentIds = await HostelAllocation.find({ isActive: true }).distinct('student');
    const filter = { role: 'student', studentStatus: 'Active', _id: { $nin: activeStudentIds } };
    if (search) {
        filter.$or = [
            { name: { $regex: search, $options: 'i' } },
            { enrollmentNo: { $regex: search, $options: 'i' } },
            { department: { $regex: search, $options: 'i' } }
        ];
    }
    const students = await User.find(filter)
        .select('name email enrollmentNo department course semester year gender phoneNumber')
        .sort({ name: 1 })
        .limit(300);
    res.json(students);
});

// Public availability tree: hostel -> block -> floor -> room -> bed
const getAvailability = asyncHandler(async (req, res) => {
    const { hostel } = req.query;
    const hostelFilter = hostel ? { _id: hostel } : {};
    const hostels = await Hostel.find({ status: 'Active', ...hostelFilter }).sort({ name: 1 }).lean();

    const result = await Promise.all(hostels.map(async (h) => {
        const blocks = await HostelBlock.find({ hostel: h._id, status: 'Active' }).sort({ name: 1 }).lean();
        const blockData = await Promise.all(blocks.map(async (b) => {
            const floors = await HostelFloor.find({ block: b._id, status: 'Active' }).sort({ floorNumber: 1 }).lean();
            const floorData = await Promise.all(floors.map(async (f) => {
                const rooms = await HostelRoom.find({ floor: f._id, status: 'Active' }).sort({ roomNumber: 1 }).lean();
                const roomData = await Promise.all(rooms.map(async (r) => {
                    const beds = await HostelBed.find({ room: r._id }).sort({ bedNumber: 1 }).select('_id bedNumber status').lean();
                    const occupied = beds.filter(bd => bd.status === 'Occupied').length;
                    return {
                        _id: r._id, roomNumber: r.roomNumber, capacity: r.capacity, roomType: r.roomType,
                        totalBeds: beds.length, occupied, available: beds.length - occupied,
                        beds: beds.map(bd => ({ _id: bd._id, bedNumber: bd.bedNumber, status: bd.status }))
                    };
                }));
                return { _id: f._id, floorNumber: f.floorNumber, floorName: f.floorName, rooms: roomData };
            }));
            return { _id: b._id, name: b.name, floors: floorData };
        }));
        return { _id: h._id, name: h.name, code: h.code, gender: h.gender, blocks: blockData };
    }));

    res.json(result);
});

const allocateBed = asyncHandler(async (req, res) => {
    const { bedId, studentId, note } = req.body;
    if (!bedId || !studentId) { res.status(400); throw new Error('bedId and studentId are required'); }
    if (!validObjectId(bedId) || !validObjectId(studentId)) { res.status(400); throw new Error('Invalid bedId or studentId'); }

    const student = await User.findById(studentId);
    if (!student || student.role !== 'student') { res.status(404); throw new Error('Student not found'); }
    if (student.studentStatus !== 'Active') { res.status(400); throw new Error('Student is not Active'); }

    // Student must not already have an active allocation
    const existing = await HostelAllocation.findOne({ student: studentId, isActive: true });
    if (existing) {
        res.status(400); throw new Error(`Student already has an active allocation (Room ${existing.roomNumber}, Bed ${existing.bedNumber})`);
    }

    const bed = await HostelBed.findById(bedId);
    if (!bed) { res.status(404); throw new Error('Bed not found'); }
    if (bed.status === 'Inactive') { res.status(400); throw new Error('Bed is inactive'); }
    if (bed.status === 'Occupied') { res.status(400); throw new Error('Bed is already occupied'); }

    const room = await HostelRoom.findOne({ _id: bed.room, status: 'Active' });
    if (!room) { res.status(400); throw new Error('Room is inactive or not found'); }
    const floor = await HostelFloor.findOne({ _id: bed.floor, status: 'Active', hostel: bed.hostel, block: bed.block });
    if (!floor) { res.status(400); throw new Error('Floor is inactive'); }
    const hostel = await Hostel.findOne({ _id: bed.hostel, status: 'Active' });
    if (!hostel) { res.status(400); throw new Error('Hostel is inactive'); }

    // Capacity check (bed count within room)
    const bedCount = await HostelBed.countDocuments({ room: room._id });
    if (bedCount > room.capacity) {
        res.status(400); throw new Error(`Room capacity exceeded (${room.capacity})`);
    }

    // Create the ACTIVE allocation (source of truth)
    const allocation = await HostelAllocation.create({
        student: student._id,
        hostel: hostel._id, block: floor.block, floor: floor._id, room: room._id, bed: bed._id,
        hostelName: hostel.name, blockName: (await HostelBlock.findById(floor.block)).name,
        floorNumber: floor.floorNumber, roomNumber: room.roomNumber, bedNumber: bed.bedNumber,
        action: 'Allocate', status: 'Allocated', isActive: true, performedBy: req.user._id, note: note || ''
    });

    // Mark bed occupied + sync student convenience fields
    bed.status = 'Occupied';
    bed.occupiedBy = student._id;
    await bed.save();
    await syncUserFromAllocation(student._id);

    res.status(201).json(allocation);
});

const reallocateBed = asyncHandler(async (req, res) => {
    const { studentId, bedId, note } = req.body;
    if (!studentId || !bedId) { res.status(400); throw new Error('studentId and bedId are required'); }

    const current = await HostelAllocation.findOne({ student: studentId, isActive: true });
    if (!current) { res.status(400); throw new Error('Student has no active allocation to reallocate'); }

    const bed = await HostelBed.findById(bedId);
    if (!bed) { res.status(404); throw new Error('Bed not found'); }
    if (bed.status === 'Inactive') { res.status(400); throw new Error('Bed is inactive'); }
    if (bed.status === 'Occupied' && String(bed.occupiedBy) !== String(studentId)) {
        res.status(400); throw new Error('Bed is occupied by another student');
    }

    const room = await HostelRoom.findOne({ _id: bed.room, status: 'Active' });
    if (!room) { res.status(400); throw new Error('Room is inactive or not found'); }
    if (room._id.toString() === current.room.toString()) {
        res.status(400); throw new Error('Student already allocated to this room');
    }

    // Release the old bed
    const oldBed = await HostelBed.findById(current.bed);
    if (oldBed) { oldBed.status = 'Available'; oldBed.occupiedBy = undefined; await oldBed.save(); }

    // Mark the new bed occupied
    bed.status = 'Occupied';
    bed.occupiedBy = studentId;
    await bed.save();

    // Close the old active allocation; create the new one
    current.isActive = false;
    current.status = 'Released';
    await current.save();

    const newAlloc = await HostelAllocation.create({
        student: studentId,
        hostel: bed.hostel, block: bed.block, floor: bed.floor, room: bed.room, bed: bed._id,
        hostelName: (await Hostel.findById(bed.hostel)).name,
        blockName: (await HostelBlock.findById(bed.block)).name,
        floorNumber: (await HostelFloor.findById(bed.floor)).floorNumber,
        roomNumber: room.roomNumber, bedNumber: bed.bedNumber,
        action: 'Reallocate', status: 'Allocated', isActive: true, performedBy: req.user._id, note: note || '',
        previousRoom: current.roomNumber
    });

    await syncUserFromAllocation(studentId);
    res.status(201).json(newAlloc);
});

const releaseAllocation = asyncHandler(async (req, res) => {
    const { studentId } = req.body;
    if (!studentId) { res.status(400); throw new Error('studentId is required'); }

    const current = await HostelAllocation.findOne({ student: studentId, isActive: true });
    if (!current) { res.status(400); throw new Error('Student has no active allocation'); }

    const bed = await HostelBed.findById(current.bed);
    if (bed) { bed.status = 'Available'; bed.occupiedBy = undefined; await bed.save(); }

    current.isActive = false;
    current.status = 'Released';
    await current.save();

    await HostelAllocation.create({
        student: studentId, hostel: current.hostel, block: current.block, floor: current.floor,
        room: current.room, bed: current.bed, hostelName: current.hostelName, blockName: current.blockName,
        floorNumber: current.floorNumber, roomNumber: current.roomNumber, bedNumber: current.bedNumber,
        action: 'Release', status: 'Released', isActive: false, performedBy: req.user._id,
        previousRoom: current.roomNumber
    });

    await syncUserFromAllocation(studentId);
    res.json({ message: 'Allocation released' });
});

const getAllocations = asyncHandler(async (req, res) => {
    const { hostel, floor, status } = req.query;
    const filter = { isActive: true };
    if (hostel) filter.hostel = hostel;
    if (floor) filter.floor = floor;
    const allocs = await HostelAllocation.find(filter)
        .sort({ createdAt: -1 })
        .populate('student', 'name email enrollmentNo department course semester year gender')
        .populate('hostel', 'name code')
        .populate('block', 'name')
        .populate('floor', 'floorNumber floorName')
        .populate('room', 'roomNumber')
        .populate('bed', 'bedNumber')
        .lean();
    res.json(allocs);
});

const getAllocationHistory = asyncHandler(async (req, res) => {
    const { studentId, hostel } = req.query;
    const filter = {};
    if (studentId) filter.student = studentId;
    if (hostel) filter.hostel = hostel;
    const history = await HostelAllocation.find(filter)
        .sort({ createdAt: -1 })
        .limit(200)
        .populate('student', 'name enrollmentNo')
        .populate('performedBy', 'name')
        .lean();
    res.json(history);
});

// ─────────────────────────────────────────────────────────────────────────────
// MESS MENU (Administrative Officer CRUD + publish)
// ─────────────────────────────────────────────────────────────────────────────
const getMessMenu = asyncHandler(async (req, res) => {
    const { hostel } = req.query;
    const filter = {};
    if (hostel) filter.hostel = hostel;
    const menus = await MessMenu.find(filter).sort({ dayOfWeek: 1, meal: 1 }).populate('hostel', 'name code').lean();
    res.json(menus);
});

const upsertMessMenu = asyncHandler(async (req, res) => {
    const { hostel, dayOfWeek, meal, items, note, published } = req.body;
    if (!hostel || dayOfWeek === undefined || dayOfWeek === null || !meal) {
        res.status(400); throw new Error('hostel, dayOfWeek, and meal are required');
    }
    if (!Array.isArray(items)) { res.status(400); throw new Error('items must be an array'); }
    const h = await Hostel.findById(hostel);
    if (!h) { res.status(404); throw new Error('Hostel not found'); }

    const entry = await MessMenu.findOneAndUpdate(
        { hostel, dayOfWeek, meal },
        {
            hostel, dayOfWeek, meal, items,
            note: note || '',
            $set: { updatedBy: req.user._id },
            $setOnInsert: { createdBy: req.user._id }
        },
        { new: true, upsert: true, runValidators: true }
    );
    if (published) {
        entry.published = true;
        entry.publishedBy = req.user._id;
        entry.publishedAt = entry.publishedAt || new Date();
        await entry.save();
    }
    res.json(entry);
});

const publishMessMenu = asyncHandler(async (req, res) => {
    // Publish a whole hostel menu (all days/meals entries found marked published)
    const { hostel } = req.body;
    if (!hostel) { res.status(400); throw new Error('hostel is required'); }
    const result = await MessMenu.updateMany(
        { hostel },
        { $set: { published: true, publishedBy: req.user._id, publishedAt: new Date() } }
    );
    res.json({ message: `Published ${result.modifiedCount} menu entries` });
});

const deleteMessMenuEntry = asyncHandler(async (req, res) => {
    const entry = await MessMenu.findById(req.params.id);
    if (!entry) { res.status(404); throw new Error('Menu entry not found'); }
    await entry.deleteOne();
    res.json({ message: 'Menu entry removed' });
});

module.exports = {
    getHostels, getHostelById, createHostel, updateHostel, deactivateHostel,
    getBlocks, createBlock, updateBlock, deactivateBlock,
    getFloors, createFloor, updateFloor, deactivateFloor,
    getRooms, getRoomById, createRoom, updateRoom, deactivateRoom,
    getBeds, createBed, updateBed, deactivateBed,
    getEligibleStudents, getAvailability, allocateBed, reallocateBed, releaseAllocation,
    getAllocations, getAllocationHistory,
    getMessMenu, upsertMessMenu, publishMessMenu, deleteMessMenuEntry
};