const Building = require('../models/Building');
const Floor = require('../models/Floor');
const Room = require('../models/Room');
const Timetable = require('../models/Timetable');
const ExamSchedule = require('../models/ExamSchedule');
const User = require('../models/User');

// ==========================================
// BUILDINGS CRUD
// ==========================================

// @desc    Get all buildings (with floor & room counts)
// @route   GET /api/facilities/buildings
// @access  Protected (Admin, Staff, Faculty)
const getBuildings = async (req, res) => {
    try {
        const { status, search } = req.query;
        const filter = {};
        if (status) filter.status = status;
        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: 'i' } },
                { code: { $regex: search, $options: 'i' } },
                { locationArea: { $regex: search, $options: 'i' } }
            ];
        }

        const buildings = await Building.find(filter).sort({ name: 1 });

        // Aggregate floor and room counts per building
        const buildingsWithCounts = await Promise.all(buildings.map(async (b) => {
            const floorCount = await Floor.countDocuments({ building: b._id });
            const roomCount = await Room.countDocuments({ building: b._id });
            const totalCapacity = await Room.aggregate([
                { $match: { building: b._id, status: 'Active' } },
                { $group: { _id: null, total: { $sum: '$capacity' } } }
            ]);

            return {
                ...b.toObject(),
                floorCount,
                roomCount,
                totalCapacity: totalCapacity[0]?.total || 0
            };
        }));

        res.json(buildingsWithCounts);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching buildings', error: error.message });
    }
};

// @desc    Get single building
// @route   GET /api/facilities/buildings/:id
// @access  Protected
const getBuildingById = async (req, res) => {
    try {
        const building = await Building.findById(req.params.id);
        if (!building) {
            return res.status(404).json({ message: 'Building not found' });
        }
        const floors = await Floor.find({ building: building._id }).sort({ floorNumber: 1 });
        res.json({ ...building.toObject(), floors });
    } catch (error) {
        res.status(500).json({ message: 'Error fetching building', error: error.message });
    }
};

// @desc    Create new building
// @route   POST /api/facilities/buildings
// @access  Admin, Staff (Administrative Officer)
const createBuilding = async (req, res) => {
    try {
        const { name, code, numberOfFloors, locationArea, status, description } = req.body;

        if (!name || !code) {
            return res.status(400).json({ message: 'Building name and code are required' });
        }

        const normalizedCode = code.trim().toUpperCase();
        const existing = await Building.findOne({ code: normalizedCode });
        if (existing) {
            return res.status(400).json({ message: `Building with code "${normalizedCode}" already exists` });
        }

        const building = await Building.create({
            name: name.trim(),
            code: normalizedCode,
            numberOfFloors: Number(numberOfFloors) || 1,
            locationArea: locationArea ? locationArea.trim() : 'Main Campus',
            status: status || 'Active',
            description: description ? description.trim() : ''
        });

        // Auto-create default floors if numberOfFloors is provided
        const numFloors = Number(numberOfFloors) || 1;
        const floorDocs = [];
        for (let i = 0; i < numFloors; i++) {
            floorDocs.push({
                building: building._id,
                floorNumber: i,
                floorName: i === 0 ? 'Ground Floor' : `Floor ${i}`,
                status: 'Active'
            });
        }
        await Floor.insertMany(floorDocs);

        res.status(201).json(building);
    } catch (error) {
        res.status(500).json({ message: 'Error creating building', error: error.message });
    }
};

// @desc    Update building
// @route   PUT /api/facilities/buildings/:id
// @access  Admin, Staff (Administrative Officer)
const updateBuilding = async (req, res) => {
    try {
        const { name, code, numberOfFloors, locationArea, status, description } = req.body;
        const building = await Building.findById(req.params.id);
        if (!building) {
            return res.status(404).json({ message: 'Building not found' });
        }

        if (code && code.trim().toUpperCase() !== building.code) {
            const normalizedCode = code.trim().toUpperCase();
            const existing = await Building.findOne({ code: normalizedCode });
            if (existing) {
                return res.status(400).json({ message: `Building with code "${normalizedCode}" already exists` });
            }
            building.code = normalizedCode;
        }

        if (name) building.name = name.trim();
        if (numberOfFloors !== undefined) building.numberOfFloors = Number(numberOfFloors);
        if (locationArea !== undefined) building.locationArea = locationArea.trim();
        if (status) building.status = status;
        if (description !== undefined) building.description = description.trim();

        await building.save();
        res.json(building);
    } catch (error) {
        res.status(500).json({ message: 'Error updating building', error: error.message });
    }
};

// @desc    Delete / deactivate building
// @route   DELETE /api/facilities/buildings/:id
// @access  Admin, Staff (Administrative Officer)
const deleteBuilding = async (req, res) => {
    try {
        const building = await Building.findById(req.params.id);
        if (!building) {
            return res.status(404).json({ message: 'Building not found' });
        }

        // Check if there are active rooms in this building
        const activeRooms = await Room.countDocuments({ building: building._id });
        if (activeRooms > 0) {
            return res.status(400).json({
                message: `Cannot delete building "${building.name}" because it contains ${activeRooms} rooms. Please remove or reassign the rooms first, or deactivate the building.`
            });
        }

        // Delete floors associated with building
        await Floor.deleteMany({ building: building._id });
        await Building.deleteOne({ _id: building._id });

        res.json({ message: `Building "${building.name}" deleted successfully` });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting building', error: error.message });
    }
};

// ==========================================
// FLOORS CRUD
// ==========================================

// @desc    Get floors (optionally filter by building)
// @route   GET /api/facilities/floors
// @access  Protected
const getFloors = async (req, res) => {
    try {
        const { building, status } = req.query;
        const filter = {};
        if (building) filter.building = building;
        if (status) filter.status = status;

        const floors = await Floor.find(filter)
            .populate('building', 'name code status')
            .sort({ 'building.name': 1, floorNumber: 1 });

        const floorsWithRoomCounts = await Promise.all(floors.map(async (f) => {
            const roomCount = await Room.countDocuments({ floor: f._id });
            return {
                ...f.toObject(),
                roomCount
            };
        }));

        res.json(floorsWithRoomCounts);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching floors', error: error.message });
    }
};

// @desc    Create floor in a building
// @route   POST /api/facilities/floors
// @access  Admin, Staff (Administrative Officer)
const createFloor = async (req, res) => {
    try {
        const { building, floorNumber, floorName, description, status } = req.body;

        if (!building || floorNumber === undefined || !floorName) {
            return res.status(400).json({ message: 'Building, floor number, and floor name are required' });
        }

        const buildingExists = await Building.findById(building);
        if (!buildingExists) {
            return res.status(404).json({ message: 'Building not found' });
        }

        const existingFloor = await Floor.findOne({ building, floorNumber: Number(floorNumber) });
        if (existingFloor) {
            return res.status(400).json({
                message: `Floor number ${floorNumber} already exists in building "${buildingExists.name}"`
            });
        }

        const floor = await Floor.create({
            building,
            floorNumber: Number(floorNumber),
            floorName: floorName.trim(),
            description: description ? description.trim() : '',
            status: status || 'Active'
        });

        // Update building numberOfFloors if floorNumber + 1 is greater
        if (Number(floorNumber) + 1 > buildingExists.numberOfFloors) {
            buildingExists.numberOfFloors = Number(floorNumber) + 1;
            await buildingExists.save();
        }

        res.status(201).json(floor);
    } catch (error) {
        res.status(500).json({ message: 'Error creating floor', error: error.message });
    }
};

// @desc    Update floor
// @route   PUT /api/facilities/floors/:id
// @access  Admin, Staff (Administrative Officer)
const updateFloor = async (req, res) => {
    try {
        const { floorName, description, status, floorNumber } = req.body;
        const floor = await Floor.findById(req.params.id);
        if (!floor) {
            return res.status(404).json({ message: 'Floor not found' });
        }

        if (floorNumber !== undefined && Number(floorNumber) !== floor.floorNumber) {
            const conflict = await Floor.findOne({
                building: floor.building,
                floorNumber: Number(floorNumber),
                _id: { $ne: floor._id }
            });
            if (conflict) {
                return res.status(400).json({ message: `Floor number ${floorNumber} already exists in this building` });
            }
            floor.floorNumber = Number(floorNumber);
        }

        if (floorName) floor.floorName = floorName.trim();
        if (description !== undefined) floor.description = description.trim();
        if (status) floor.status = status;

        await floor.save();
        res.json(floor);
    } catch (error) {
        res.status(500).json({ message: 'Error updating floor', error: error.message });
    }
};

// @desc    Delete floor
// @route   DELETE /api/facilities/floors/:id
// @access  Admin, Staff (Administrative Officer)
const deleteFloor = async (req, res) => {
    try {
        const floor = await Floor.findById(req.params.id);
        if (!floor) {
            return res.status(404).json({ message: 'Floor not found' });
        }

        const roomCount = await Room.countDocuments({ floor: floor._id });
        if (roomCount > 0) {
            return res.status(400).json({
                message: `Cannot delete floor "${floor.floorName}" because it contains ${roomCount} rooms. Please delete or reassign the rooms first.`
            });
        }

        await Floor.deleteOne({ _id: floor._id });
        res.json({ message: `Floor "${floor.floorName}" deleted successfully` });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting floor', error: error.message });
    }
};

// ==========================================
// ROOMS CRUD
// ==========================================

// @desc    Get rooms (with filters & search)
// @route   GET /api/facilities/rooms
// @access  Protected
const getRooms = async (req, res) => {
    try {
        const { building, floor, roomType, status, minCapacity, department, search } = req.query;
        const filter = {};

        if (building) filter.building = building;
        if (floor) filter.floor = floor;
        if (roomType) filter.roomType = roomType;
        if (status) filter.status = status;
        if (department) filter.department = { $regex: department, $options: 'i' };
        if (minCapacity) filter.capacity = { $gte: Number(minCapacity) };

        if (search) {
            filter.$or = [
                { roomNumber: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } },
                { department: { $regex: search, $options: 'i' } }
            ];
        }

        const rooms = await Room.find(filter)
            .populate('building', 'name code locationArea status')
            .populate('floor', 'floorNumber floorName status')
            .sort({ 'building.name': 1, roomNumber: 1 });

        res.json(rooms);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching rooms', error: error.message });
    }
};

// @desc    Get single room
// @route   GET /api/facilities/rooms/:id
// @access  Protected
const getRoomById = async (req, res) => {
    try {
        const room = await Room.findById(req.params.id)
            .populate('building', 'name code locationArea')
            .populate('floor', 'floorNumber floorName');
        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
        }
        res.json(room);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching room', error: error.message });
    }
};

// @desc    Create new room
// @route   POST /api/facilities/rooms
// @access  Admin, Staff (Administrative Officer)
const createRoom = async (req, res) => {
    try {
        const { roomNumber, building, floor, roomType, capacity, status, department, facilities, description } = req.body;

        if (!roomNumber || !building || !floor) {
            return res.status(400).json({ message: 'Room number, building, and floor are required' });
        }

        const normalizedRoomNumber = roomNumber.trim().toUpperCase();

        // Verify building and floor exist
        const buildingDoc = await Building.findById(building);
        if (!buildingDoc) {
            return res.status(404).json({ message: 'Building not found' });
        }

        const floorDoc = await Floor.findOne({ _id: floor, building });
        if (!floorDoc) {
            return res.status(400).json({ message: 'Floor does not belong to the selected building' });
        }

        // Check duplicate room number in the same building
        const duplicate = await Room.findOne({ building, roomNumber: normalizedRoomNumber });
        if (duplicate) {
            return res.status(400).json({
                message: `Room "${normalizedRoomNumber}" already exists in building "${buildingDoc.name}"`
            });
        }

        const room = await Room.create({
            roomNumber: normalizedRoomNumber,
            building,
            floor,
            roomType: roomType || 'Classroom',
            capacity: capacity ? Number(capacity) : 72,
            status: status || 'Active',
            department: department ? department.trim() : '',
            facilities: Array.isArray(facilities) ? facilities : (facilities ? [facilities] : []),
            description: description ? description.trim() : ''
        });

        const populated = await Room.findById(room._id)
            .populate('building', 'name code')
            .populate('floor', 'floorNumber floorName');

        res.status(201).json(populated);
    } catch (error) {
        res.status(500).json({ message: 'Error creating room', error: error.message });
    }
};

// @desc    Update room
// @route   PUT /api/facilities/rooms/:id
// @access  Admin, Staff (Administrative Officer)
const updateRoom = async (req, res) => {
    try {
        const { roomNumber, building, floor, roomType, capacity, status, department, facilities, description } = req.body;

        const room = await Room.findById(req.params.id);
        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
        }

        const targetBuildingId = building || room.building;
        const targetFloorId = floor || room.floor;

        // If building or floor is changing, verify relationship
        if (building || floor) {
            const floorDoc = await Floor.findOne({ _id: targetFloorId, building: targetBuildingId });
            if (!floorDoc) {
                return res.status(400).json({ message: 'Floor does not belong to the target building' });
            }
        }

        // Check duplicate room number in building if roomNumber or building changed
        const targetRoomNumber = roomNumber ? roomNumber.trim().toUpperCase() : room.roomNumber;
        if (targetRoomNumber !== room.roomNumber || String(targetBuildingId) !== String(room.building)) {
            const duplicate = await Room.findOne({
                building: targetBuildingId,
                roomNumber: targetRoomNumber,
                _id: { $ne: room._id }
            });
            if (duplicate) {
                return res.status(400).json({
                    message: `Room "${targetRoomNumber}" already exists in the selected building`
                });
            }
        }

        room.roomNumber = targetRoomNumber;
        room.building = targetBuildingId;
        room.floor = targetFloorId;
        if (roomType) room.roomType = roomType;
        if (capacity !== undefined) room.capacity = Number(capacity);
        if (status) room.status = status;
        if (department !== undefined) room.department = department.trim();
        if (facilities !== undefined) room.facilities = Array.isArray(facilities) ? facilities : [facilities];
        if (description !== undefined) room.description = description.trim();

        await room.save();

        const populated = await Room.findById(room._id)
            .populate('building', 'name code')
            .populate('floor', 'floorNumber floorName');

        res.json(populated);
    } catch (error) {
        res.status(500).json({ message: 'Error updating room', error: error.message });
    }
};

// @desc    Delete room
// @route   DELETE /api/facilities/rooms/:id
// @access  Admin, Staff (Administrative Officer)
const deleteRoom = async (req, res) => {
    try {
        const room = await Room.findById(req.params.id);
        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
        }

        await Room.deleteOne({ _id: room._id });
        res.json({ message: `Room "${room.roomNumber}" deleted successfully` });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting room', error: error.message });
    }
};

// ==========================================
// OVERVIEW / STATS
// ==========================================

// @desc    Get overall campus facilities hierarchy & summary metrics
// @route   GET /api/facilities/overview
// @access  Protected
const getFacilitiesOverview = async (req, res) => {
    try {
        const totalBuildings = await Building.countDocuments();
        const activeBuildings = await Building.countDocuments({ status: 'Active' });
        const totalFloors = await Floor.countDocuments();
        const totalRooms = await Room.countDocuments();
        const activeRooms = await Room.countDocuments({ status: 'Active' });

        const roomsByType = await Room.aggregate([
            { $group: { _id: '$roomType', count: { $sum: 1 }, totalCapacity: { $sum: '$capacity' } } },
            { $sort: { count: -1 } }
        ]);

        const totalCapacity = await Room.aggregate([
            { $match: { status: 'Active' } },
            { $group: { _id: null, total: { $sum: '$capacity' } } }
        ]);

        res.json({
            metrics: {
                totalBuildings,
                activeBuildings,
                totalFloors,
                totalRooms,
                activeRooms,
                totalActiveCapacity: totalCapacity[0]?.total || 0
            },
            roomsByType
        });
    } catch (error) {
        res.status(500).json({ message: 'Error fetching facilities overview', error: error.message });
    }
};

// ==========================================
// ROOM AVAILABILITY & CONFLICT CHECKING
// ==========================================

// Helper: check time overlap for strings "HH:MM"
const isTimeOverlapping = (startA, endA, startB, endB) => {
    return (startA < endB) && (endA > startB);
};

// @desc    Check room availability for Timetable or Exam scheduling
// @route   GET /api/facilities/availability
// @access  Protected
const checkRoomAvailability = async (req, res) => {
    try {
        const { roomId, day, slotNumber, date, startTime, endTime, excludeExamId } = req.query;

        if (!roomId) {
            return res.status(400).json({ message: 'roomId is required' });
        }

        const room = await Room.findById(roomId).populate('building', 'name code');
        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
        }

        if (room.status !== 'Active') {
            return res.json({
                isAvailable: false,
                reason: `Room is currently marked as ${room.status}`,
                conflicts: [{ type: 'Status', message: `Room is currently ${room.status}` }],
                room
            });
        }

        const conflicts = [];

        // 1. Check Timetable conflict (if day and slotNumber provided)
        if (day && slotNumber) {
            const slotNum = Number(slotNumber);
            const timetables = await Timetable.find({
                status: { $in: ['published', 'approved'] },
                'publishedSchedule.schedule.day': day,
                'publishedSchedule.schedule.slots': {
                    $elemMatch: {
                        slotNumber: slotNum,
                        $or: [
                            { room: room._id },
                            { roomName: { $regex: `^${room.roomNumber}$`, $options: 'i' } }
                        ]
                    }
                }
            }).select('department semester course publishedSchedule');

            for (const tt of timetables) {
                for (const divSched of tt.publishedSchedule || []) {
                    const daySched = divSched.schedule?.find(s => s.day === day);
                    const slot = daySched?.slots?.find(s => s.slotNumber === slotNum && (String(s.room) === String(room._id) || s.roomName?.toUpperCase() === room.roomNumber));
                    if (slot && !slot.isEmpty) {
                        conflicts.push({
                            type: 'Timetable',
                            department: tt.department,
                            semester: tt.semester,
                            division: divSched.division,
                            subject: slot.subject,
                            faculty: slot.teachingStaffName,
                            slotNumber: slotNum,
                            day,
                            message: `Booked for ${slot.subject} (${divSched.division}, ${tt.department})`
                        });
                    }
                }
            }
        }

        // 2. Check ExamSchedule conflict (if date and time provided)
        if (date && startTime && endTime) {
            const examDate = new Date(date);
            const startOfDay = new Date(examDate.setHours(0, 0, 0, 0));
            const endOfDay = new Date(examDate.setHours(23, 59, 59, 999));

            const examFilter = {
                isActive: true,
                status: { $nin: ['archived', 'rejected'] },
                examDate: { $gte: startOfDay, $lte: endOfDay },
                $or: [
                    { room: room._id },
                    { venue: { $regex: `^${room.roomNumber}$`, $options: 'i' } }
                ]
            };

            if (excludeExamId) {
                examFilter._id = { $ne: excludeExamId };
            }

            const exams = await ExamSchedule.find(examFilter);
            for (const ex of exams) {
                if (isTimeOverlapping(startTime, endTime, ex.startTime, ex.endTime)) {
                    conflicts.push({
                        type: 'Exam',
                        examId: ex._id,
                        subject: ex.subject,
                        department: ex.department,
                        division: ex.division,
                        time: `${ex.startTime} - ${ex.endTime}`,
                        message: `Booked for Exam: ${ex.subject} (${ex.startTime} - ${ex.endTime})`
                    });
                }
            }
        }

        const isAvailable = conflicts.length === 0;

        res.json({
            isAvailable,
            room: {
                _id: room._id,
                roomNumber: room.roomNumber,
                buildingName: room.building?.name,
                buildingCode: room.building?.code,
                capacity: room.capacity,
                roomType: room.roomType,
                status: room.status
            },
            conflicts
        });
    } catch (error) {
        res.status(500).json({ message: 'Error checking room availability', error: error.message });
    }
};

// @desc    Validate room capacity against group size
// @route   GET /api/facilities/validate-capacity
// @access  Protected
const validateCapacity = async (req, res) => {
    try {
        const { roomId, count, department, semester, division } = req.query;

        if (!roomId) {
            return res.status(400).json({ message: 'roomId is required' });
        }

        const room = await Room.findById(roomId).populate('building', 'name code');
        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
        }

        let studentCount = Number(count);

        // If count is not explicitly given, lookup division student count from DB
        if (!studentCount && department && semester && division) {
            studentCount = await User.countDocuments({
                role: 'student',
                department,
                semester: Number(semester),
                division
            });
        }

        if (!studentCount) {
            // Default division size if unknown
            studentCount = 72;
        }

        const isValid = room.capacity >= studentCount;
        const warning = !isValid
            ? `Room capacity (${room.capacity}) is smaller than group size (${studentCount} students)`
            : null;

        res.json({
            valid: isValid,
            roomCapacity: room.capacity,
            requestedCount: studentCount,
            warning,
            room: {
                _id: room._id,
                roomNumber: room.roomNumber,
                buildingName: room.building?.name,
                roomType: room.roomType
            }
        });
    } catch (error) {
        res.status(500).json({ message: 'Error validating capacity', error: error.message });
    }
};

module.exports = {
    getBuildings,
    getBuildingById,
    createBuilding,
    updateBuilding,
    deleteBuilding,
    getFloors,
    createFloor,
    updateFloor,
    deleteFloor,
    getRooms,
    getRoomById,
    createRoom,
    updateRoom,
    deleteRoom,
    getFacilitiesOverview,
    checkRoomAvailability,
    validateCapacity
};
