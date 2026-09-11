const mongoose = require('mongoose');
const Building = require('../models/Building');
const Floor = require('../models/Floor');
const Room = require('../models/Room');
const Timetable = require('../models/Timetable');
const ExamSchedule = require('../models/ExamSchedule');
const ExamSeating = require('../models/ExamSeating');
const CourseAllocation = require('../models/CourseAllocation');
const CampusLocation = require('../models/CampusLocation');
const FacilityAuditLog = require('../models/FacilityAuditLog');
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

        const depCheck = await checkFacilityDependencies({ roomIds: [room._id] });
        if (depCheck.hasDependencies) {
            return res.status(400).json({
                message: `Cannot delete room "${room.roomNumber}" because active dependencies exist.`,
                summary: depCheck.summary,
                conflicts: depCheck.conflicts
            });
        }

        await Room.deleteOne({ _id: room._id });
        await logFacilityAudit({
            req,
            action: 'ROOM_REMOVED',
            building: { id: room.building },
            summary: `Deleted room "${room.roomNumber}"`,
            roomsAffected: 1,
            details: { roomId: room._id, roomNumber: room.roomNumber }
        });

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

// ==========================================
// AUDIT & DEPENDENCY HELPERS
// ==========================================

const logFacilityAudit = async ({
    req,
    action,
    building = {},
    summary,
    floorsAffected = 0,
    roomsAffected = 0,
    details = {},
    status = 'SUCCESS'
}) => {
    try {
        await FacilityAuditLog.create({
            action,
            performedBy: {
                userId: req?.user?._id,
                name: req?.user ? `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.name || 'Admin' : 'System',
                email: req?.user?.email || '',
                role: req?.user?.role || '',
                staffPosition: req?.user?.staffPosition || ''
            },
            building: {
                id: building.id || building._id,
                name: building.name || '',
                code: building.code || ''
            },
            summary,
            floorsAffected,
            roomsAffected,
            details,
            status,
            ipAddress: req?.ip || req?.connection?.remoteAddress || '',
            userAgent: req?.headers ? req.headers['user-agent'] : ''
        });
    } catch (err) {
        console.error('[FacilityAuditLog Error]:', err.message);
    }
};

// Helper: Check dependencies for building/floors/rooms before deletion
const checkFacilityDependencies = async ({ buildingId, floorIds = [], roomIds = [] }) => {
    let targetRoomIds = [...roomIds];

    if (buildingId && targetRoomIds.length === 0) {
        const roomsInBuilding = await Room.find({ building: buildingId }).select('_id roomNumber');
        targetRoomIds = roomsInBuilding.map(r => r._id);
    } else if (floorIds.length > 0 && targetRoomIds.length === 0) {
        const roomsInFloors = await Room.find({ floor: { $in: floorIds } }).select('_id roomNumber');
        targetRoomIds = roomsInFloors.map(r => r._id);
    }

    const conflicts = [];

    // 1. Timetable dependencies
    if (targetRoomIds.length > 0) {
        const timetables = await Timetable.find({
            status: { $in: ['published', 'approved', 'draft'] },
            'publishedSchedule.schedule.slots.room': { $in: targetRoomIds }
        }).select('department semester course publishedSchedule');

        timetables.forEach(tt => {
            (tt.publishedSchedule || []).forEach(div => {
                (div.schedule || []).forEach(day => {
                    (day.slots || []).forEach(slot => {
                        if (slot.room && targetRoomIds.some(id => String(id) === String(slot.room))) {
                            conflicts.push({
                                type: 'Timetable',
                                detail: `Timetable slot (${day.day || ''} Slot ${slot.slotNumber || ''}) for ${slot.subject || 'Class'} in ${tt.department} ${tt.course || ''} (Sem ${tt.semester})`
                            });
                        }
                    });
                });
            });
        });
    }

    // 2. ExamSchedule dependencies
    if (targetRoomIds.length > 0) {
        const exams = await ExamSchedule.find({
            room: { $in: targetRoomIds },
            status: { $nin: ['archived', 'rejected'] }
        }).select('subject examDate startTime endTime room');

        exams.forEach(ex => {
            conflicts.push({
                type: 'ExamSchedule',
                detail: `Exam scheduled: ${ex.subject} on ${ex.examDate ? new Date(ex.examDate).toLocaleDateString() : 'scheduled date'} (${ex.startTime || ''} - ${ex.endTime || ''})`
            });
        });
    }

    // 3. ExamSeating dependencies
    if (targetRoomIds.length > 0) {
        const seatings = await ExamSeating.find({
            room: { $in: targetRoomIds }
        }).select('seatNumber examination room').limit(20);

        if (seatings.length > 0) {
            conflicts.push({
                type: 'ExamSeating',
                detail: `${seatings.length}+ student exam seating allocations assigned to rooms`
            });
        }
    }

    // 4. CourseAllocation dependencies
    if (targetRoomIds.length > 0) {
        const courseAllocs = await CourseAllocation.find({
            room: { $in: targetRoomIds }
        }).select('course department academicYear semester room').limit(20);

        courseAllocs.forEach(ca => {
            conflicts.push({
                type: 'CourseAllocation',
                detail: `Course allocation for ${ca.department} (Sem ${ca.semester})`
            });
        });
    }

    // 5. CampusLocation dependencies (if deleting building)
    if (buildingId) {
        const locations = await CampusLocation.find({
            building: buildingId
        }).select('name code category');

        locations.forEach(loc => {
            conflicts.push({
                type: 'CampusLocation',
                detail: `Campus location landmark "${loc.name}" (${loc.category}) references this building`
            });
        });
    }

    return {
        hasDependencies: conflicts.length > 0,
        conflicts,
        summary: conflicts.length > 0
            ? `Cannot proceed: ${conflicts.length} dependent record(s) reference these facilities.`
            : ''
    };
};

// ==========================================
// HIERARCHICAL BULK STRUCTURE MANAGEMENT
// ==========================================

// @desc    Create building with nested floors and rooms atomically
// @route   POST /api/facilities/buildings/structure
// @access  Admin, Staff (Administrative Officer)
const createBuildingStructure = async (req, res) => {
    const { building: buildingData, floors = [] } = req.body;

    if (!buildingData || !buildingData.name || !buildingData.code) {
        return res.status(400).json({ message: 'Building name and code are required' });
    }

    const normalizedCode = buildingData.code.trim().toUpperCase();

    // Check building code uniqueness
    const existingBuilding = await Building.findOne({ code: normalizedCode });
    if (existingBuilding) {
        return res.status(400).json({ message: `Building with code "${normalizedCode}" already exists` });
    }

    // Validate floor and room payloads
    const floorNumbersSeen = new Set();
    const roomNumbersSeen = new Set();

    for (const f of floors) {
        if (f.floorNumber === undefined || f.floorNumber === null || f.floorNumber === '') {
            return res.status(400).json({ message: 'Floor number is required for all floors' });
        }
        const fNum = Number(f.floorNumber);
        if (isNaN(fNum) || fNum < 0) {
            return res.status(400).json({ message: `Invalid floor number: ${f.floorNumber}` });
        }
        if (floorNumbersSeen.has(fNum)) {
            return res.status(400).json({ message: `Duplicate floor number ${fNum} in structure` });
        }
        floorNumbersSeen.add(fNum);

        if (!f.floorName || !f.floorName.trim()) {
            return res.status(400).json({ message: `Floor name is required for floor number ${fNum}` });
        }

        for (const r of (f.rooms || [])) {
            if (!r.roomNumber || !r.roomNumber.trim()) {
                return res.status(400).json({ message: `Room number is required for all rooms on floor "${f.floorName}"` });
            }
            const rNum = r.roomNumber.trim().toUpperCase();
            if (roomNumbersSeen.has(rNum)) {
                return res.status(400).json({ message: `Duplicate room number "${rNum}" across building structure` });
            }
            roomNumbersSeen.add(rNum);

            if (r.capacity !== undefined && (isNaN(Number(r.capacity)) || Number(r.capacity) < 1)) {
                return res.status(400).json({ message: `Invalid capacity for room "${rNum}". Must be at least 1.` });
            }
        }
    }

    // Attempt MongoDB session + transaction, with fallback for standalone instances
    let session = null;
    let useTransaction = false;
    try {
        session = await mongoose.startSession();
        session.startTransaction();
        useTransaction = true;
    } catch (sessErr) {
        if (session) {
            await session.endSession();
            session = null;
        }
    }

    let createdBuilding = null;
    const createdFloorDocs = [];
    const createdRoomDocs = [];

    try {
        // 1. Create Building
        const bDoc = new Building({
            name: buildingData.name.trim(),
            code: normalizedCode,
            numberOfFloors: floors.length > 0 ? Math.max(floors.length, Number(buildingData.numberOfFloors) || floors.length) : (Number(buildingData.numberOfFloors) || 1),
            locationArea: buildingData.locationArea ? buildingData.locationArea.trim() : 'Main Campus',
            status: buildingData.status || 'Active',
            description: buildingData.description ? buildingData.description.trim() : ''
        });

        if (useTransaction) {
            await bDoc.save({ session });
        } else {
            await bDoc.save();
        }
        createdBuilding = bDoc;

        // 2. Create Floors and Rooms
        for (const f of floors) {
            const floorDoc = new Floor({
                building: createdBuilding._id,
                floorNumber: Number(f.floorNumber),
                floorName: f.floorName.trim(),
                description: f.description ? f.description.trim() : '',
                status: f.status || 'Active'
            });

            if (useTransaction) {
                await floorDoc.save({ session });
            } else {
                await floorDoc.save();
            }
            createdFloorDocs.push(floorDoc);

            for (const r of (f.rooms || [])) {
                const roomDoc = new Room({
                    roomNumber: r.roomNumber.trim().toUpperCase(),
                    building: createdBuilding._id,
                    floor: floorDoc._id,
                    roomType: r.roomType || 'Classroom',
                    capacity: r.capacity ? Number(r.capacity) : 72,
                    status: r.status || 'Active',
                    department: r.department ? r.department.trim() : '',
                    facilities: Array.isArray(r.facilities) ? r.facilities : (r.facilities ? r.facilities.split(',').map(s => s.trim()).filter(Boolean) : []),
                    description: r.description ? r.description.trim() : ''
                });

                if (useTransaction) {
                    await roomDoc.save({ session });
                } else {
                    await roomDoc.save();
                }
                createdRoomDocs.push(roomDoc);
            }
        }

        if (useTransaction) {
            await session.commitTransaction();
            session.endSession();
        }

        // Audit log
        await logFacilityAudit({
            req,
            action: 'BUILDING_STRUCTURE_CREATED',
            building: createdBuilding,
            summary: `Created building structure "${createdBuilding.name}" (${createdBuilding.code}) with ${createdFloorDocs.length} floors and ${createdRoomDocs.length} rooms`,
            floorsAffected: createdFloorDocs.length,
            roomsAffected: createdRoomDocs.length,
            details: {
                floorCount: createdFloorDocs.length,
                roomCount: createdRoomDocs.length
            }
        });

        res.status(201).json({
            message: 'Building structure created successfully',
            building: createdBuilding,
            floorsCreated: createdFloorDocs.length,
            roomsCreated: createdRoomDocs.length,
            structure: {
                ...createdBuilding.toObject(),
                floors: createdFloorDocs.map(f => ({
                    ...f.toObject(),
                    rooms: createdRoomDocs.filter(r => String(r.floor) === String(f._id))
                }))
            }
        });
    } catch (error) {
        if (useTransaction && session) {
            await session.abortTransaction();
            session.endSession();
        } else if (createdBuilding) {
            // Manual rollback cleanup on standalone Mongo
            try {
                if (createdRoomDocs.length > 0) {
                    await Room.deleteMany({ _id: { $in: createdRoomDocs.map(r => r._id) } });
                }
                if (createdFloorDocs.length > 0) {
                    await Floor.deleteMany({ _id: { $in: createdFloorDocs.map(f => f._id) } });
                }
                await Building.deleteOne({ _id: createdBuilding._id });
            } catch (cleanupErr) {
                console.error('Error during manual rollback:', cleanupErr);
            }
        }

        res.status(500).json({ message: 'Error creating building structure', error: error.message });
    }
};

// @desc    Get entire structure of a building (floors with nested rooms)
// @route   GET /api/facilities/buildings/:id/structure
// @access  Protected
const getBuildingStructure = async (req, res) => {
    try {
        const building = await Building.findById(req.params.id);
        if (!building) {
            return res.status(404).json({ message: 'Building not found' });
        }

        const floors = await Floor.find({ building: building._id }).sort({ floorNumber: 1 });
        const floorIds = floors.map(f => f._id);
        const rooms = await Room.find({ building: building._id, floor: { $in: floorIds } }).sort({ roomNumber: 1 });

        const structure = {
            ...building.toObject(),
            floors: floors.map(fl => {
                const floorRooms = rooms.filter(rm => String(rm.floor) === String(fl._id));
                return {
                    ...fl.toObject(),
                    rooms: floorRooms
                };
            })
        };

        res.json(structure);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching building structure', error: error.message });
    }
};

// @desc    Update building structure in-place (preserving existing IDs, checking dependencies for removals)
// @route   PUT /api/facilities/buildings/:id/structure
// @access  Admin, Staff (Administrative Officer)
const updateBuildingStructure = async (req, res) => {
    try {
        const building = await Building.findById(req.params.id);
        if (!building) {
            return res.status(404).json({ message: 'Building not found' });
        }

        const { building: buildingData = {}, floors = [] } = req.body;

        // Check building code uniqueness if updated
        if (buildingData.code) {
            const normalizedCode = buildingData.code.trim().toUpperCase();
            if (normalizedCode !== building.code) {
                const existing = await Building.findOne({ code: normalizedCode, _id: { $ne: building._id } });
                if (existing) {
                    return res.status(400).json({ message: `Building with code "${normalizedCode}" already exists` });
                }
                building.code = normalizedCode;
            }
        }

        if (buildingData.name) building.name = buildingData.name.trim();
        if (buildingData.locationArea !== undefined) building.locationArea = buildingData.locationArea.trim();
        if (buildingData.status) building.status = buildingData.status;
        if (buildingData.description !== undefined) building.description = buildingData.description.trim();

        // Existing DB floors and rooms
        const currentFloors = await Floor.find({ building: building._id });
        const currentRooms = await Room.find({ building: building._id });

        const currentFloorIdMap = new Map(currentFloors.map(f => [String(f._id), f]));
        const currentRoomIdMap = new Map(currentRooms.map(r => [String(r._id), r]));

        // Gather submitted floor IDs and room IDs
        const submittedFloorIds = new Set();
        const submittedRoomIds = new Set();
        const floorNumbersSeen = new Set();
        const roomNumbersSeen = new Set();

        for (const f of floors) {
            if (f._id) submittedFloorIds.add(String(f._id));
            const fNum = Number(f.floorNumber);
            if (isNaN(fNum) || fNum < 0) {
                return res.status(400).json({ message: `Invalid floor number: ${f.floorNumber}` });
            }
            if (floorNumbersSeen.has(fNum)) {
                return res.status(400).json({ message: `Duplicate floor number ${fNum} in structure` });
            }
            floorNumbersSeen.add(fNum);

            for (const r of (f.rooms || [])) {
                if (r._id) submittedRoomIds.add(String(r._id));
                if (!r.roomNumber || !r.roomNumber.trim()) {
                    return res.status(400).json({ message: 'Room number is required for all rooms' });
                }
                const rNum = r.roomNumber.trim().toUpperCase();
                if (roomNumbersSeen.has(rNum)) {
                    return res.status(400).json({ message: `Duplicate room number "${rNum}" across building structure` });
                }
                roomNumbersSeen.add(rNum);

                if (r.capacity !== undefined && (isNaN(Number(r.capacity)) || Number(r.capacity) < 1)) {
                    return res.status(400).json({ message: `Invalid capacity for room "${rNum}". Must be at least 1.` });
                }
            }
        }

        // Determine which floors and rooms are being deleted
        const removedFloorIds = currentFloors
            .filter(f => !submittedFloorIds.has(String(f._id)))
            .map(f => f._id);

        const removedRoomIds = currentRooms
            .filter(r => !submittedRoomIds.has(String(r._id)))
            .map(r => r._id);

        // Dependency check on removed rooms
        if (removedRoomIds.length > 0) {
            const depCheck = await checkFacilityDependencies({ roomIds: removedRoomIds });
            if (depCheck.hasDependencies) {
                return res.status(400).json({
                    message: 'Cannot update building structure because some removed rooms have active dependencies',
                    summary: depCheck.summary,
                    conflicts: depCheck.conflicts
                });
            }
        }

        // Execute changes
        // 1. Save Building changes
        building.numberOfFloors = Math.max(floors.length, Number(buildingData.numberOfFloors) || floors.length, 1);
        await building.save();

        // 2. Process Floors (update existing in-place, create new)
        const activeFloorDocs = [];
        for (const f of floors) {
            let floorDoc;
            if (f._id && currentFloorIdMap.has(String(f._id))) {
                floorDoc = currentFloorIdMap.get(String(f._id));
                floorDoc.floorNumber = Number(f.floorNumber);
                floorDoc.floorName = f.floorName.trim();
                floorDoc.description = f.description ? f.description.trim() : '';
                floorDoc.status = f.status || 'Active';
                await floorDoc.save();
            } else {
                floorDoc = await Floor.create({
                    building: building._id,
                    floorNumber: Number(f.floorNumber),
                    floorName: f.floorName.trim(),
                    description: f.description ? f.description.trim() : '',
                    status: f.status || 'Active'
                });
            }
            activeFloorDocs.push(floorDoc);

            // Process Rooms for this floor (update existing in-place, create new)
            for (const r of (f.rooms || [])) {
                const facilitiesArr = Array.isArray(r.facilities)
                    ? r.facilities
                    : (r.facilities ? r.facilities.split(',').map(s => s.trim()).filter(Boolean) : []);

                if (r._id && currentRoomIdMap.has(String(r._id))) {
                    const roomDoc = currentRoomIdMap.get(String(r._id));
                    roomDoc.roomNumber = r.roomNumber.trim().toUpperCase();
                    roomDoc.floor = floorDoc._id;
                    roomDoc.roomType = r.roomType || 'Classroom';
                    roomDoc.capacity = r.capacity ? Number(r.capacity) : 72;
                    roomDoc.status = r.status || 'Active';
                    roomDoc.department = r.department ? r.department.trim() : '';
                    roomDoc.facilities = facilitiesArr;
                    roomDoc.description = r.description ? r.description.trim() : '';
                    await roomDoc.save();
                } else {
                    await Room.create({
                        roomNumber: r.roomNumber.trim().toUpperCase(),
                        building: building._id,
                        floor: floorDoc._id,
                        roomType: r.roomType || 'Classroom',
                        capacity: r.capacity ? Number(r.capacity) : 72,
                        status: r.status || 'Active',
                        department: r.department ? r.department.trim() : '',
                        facilities: facilitiesArr,
                        description: r.description ? r.description.trim() : ''
                    });
                }
            }
        }

        // 3. Remove deleted rooms
        if (removedRoomIds.length > 0) {
            await Room.deleteMany({ _id: { $in: removedRoomIds } });
        }

        // 4. Remove deleted floors
        if (removedFloorIds.length > 0) {
            await Floor.deleteMany({ _id: { $in: removedFloorIds } });
        }

        // Audit log
        await logFacilityAudit({
            req,
            action: 'BUILDING_STRUCTURE_UPDATED',
            building,
            summary: `Updated building structure "${building.name}" (${building.code}): ${activeFloorDocs.length} floors active, ${removedFloorIds.length} floors removed, ${removedRoomIds.length} rooms removed`,
            floorsAffected: activeFloorDocs.length + removedFloorIds.length,
            roomsAffected: submittedRoomIds.size + removedRoomIds.length,
            details: {
                activeFloors: activeFloorDocs.length,
                removedFloors: removedFloorIds.length,
                removedRooms: removedRoomIds.length
            }
        });

        // Return updated structure
        const updatedFloors = await Floor.find({ building: building._id }).sort({ floorNumber: 1 });
        const updatedRooms = await Room.find({ building: building._id }).sort({ roomNumber: 1 });

        res.json({
            message: 'Building structure updated successfully',
            building,
            structure: {
                ...building.toObject(),
                floors: updatedFloors.map(fl => ({
                    ...fl.toObject(),
                    rooms: updatedRooms.filter(rm => String(rm.floor) === String(fl._id))
                }))
            }
        });
    } catch (error) {
        res.status(500).json({ message: 'Error updating building structure', error: error.message });
    }
};

// @desc    Delete entire building structure (building, floors, rooms) after verifying dependencies
// @route   DELETE /api/facilities/buildings/:id/structure
// @access  Admin, Staff (Administrative Officer)
const deleteBuildingStructure = async (req, res) => {
    try {
        const building = await Building.findById(req.params.id);
        if (!building) {
            return res.status(404).json({ message: 'Building not found' });
        }

        const floors = await Floor.find({ building: building._id });
        const rooms = await Room.find({ building: building._id });
        const roomIds = rooms.map(r => r._id);

        // Dependency check
        const depCheck = await checkFacilityDependencies({
            buildingId: building._id,
            roomIds
        });

        if (depCheck.hasDependencies) {
            return res.status(400).json({
                message: `Cannot remove building "${building.name}" structure because active dependencies exist.`,
                summary: depCheck.summary,
                conflicts: depCheck.conflicts
            });
        }

        // Delete all rooms, floors, and building
        const roomsDeleted = await Room.deleteMany({ building: building._id });
        const floorsDeleted = await Floor.deleteMany({ building: building._id });
        await Building.deleteOne({ _id: building._id });

        // Audit log
        await logFacilityAudit({
            req,
            action: 'BUILDING_STRUCTURE_REMOVED',
            building,
            summary: `Removed building structure "${building.name}" (${building.code}) including ${floorsDeleted.deletedCount} floors and ${roomsDeleted.deletedCount} rooms`,
            floorsAffected: floorsDeleted.deletedCount,
            roomsAffected: roomsDeleted.deletedCount,
            details: {
                floorsCount: floorsDeleted.deletedCount,
                roomsCount: roomsDeleted.deletedCount
            }
        });

        res.json({
            message: `Building "${building.name}" structure deleted successfully`,
            deletedCounts: {
                buildings: 1,
                floors: floorsDeleted.deletedCount,
                rooms: roomsDeleted.deletedCount
            }
        });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting building structure', error: error.message });
    }
};

// @desc    Bulk delete floors after dependency check
// @route   POST /api/facilities/floors/bulk-delete
// @access  Admin, Staff (Administrative Officer)
const bulkDeleteFloors = async (req, res) => {
    try {
        const { floorIds } = req.body;
        if (!Array.isArray(floorIds) || floorIds.length === 0) {
            return res.status(400).json({ message: 'Please provide an array of floor IDs to delete' });
        }

        const floors = await Floor.find({ _id: { $in: floorIds } });
        if (floors.length === 0) {
            return res.status(404).json({ message: 'No matching floors found' });
        }

        const rooms = await Room.find({ floor: { $in: floorIds } });
        const roomIds = rooms.map(r => r._id);

        if (roomIds.length > 0) {
            const depCheck = await checkFacilityDependencies({ roomIds });
            if (depCheck.hasDependencies) {
                return res.status(400).json({
                    message: 'Cannot delete selected floors because rooms on these floors have active dependencies',
                    summary: depCheck.summary,
                    conflicts: depCheck.conflicts
                });
            }
        }

        await Room.deleteMany({ floor: { $in: floorIds } });
        const deletedFloors = await Floor.deleteMany({ _id: { $in: floorIds } });

        await logFacilityAudit({
            req,
            action: 'FLOORS_BULK_REMOVED',
            summary: `Bulk deleted ${deletedFloors.deletedCount} floors and ${rooms.length} rooms`,
            floorsAffected: deletedFloors.deletedCount,
            roomsAffected: rooms.length,
            details: { floorIds, roomIds }
        });

        res.json({
            message: `Successfully deleted ${deletedFloors.deletedCount} floor(s) and ${rooms.length} room(s)`,
            deletedFloors: deletedFloors.deletedCount,
            deletedRooms: rooms.length
        });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting floors', error: error.message });
    }
};

// @desc    Bulk delete rooms after dependency check
// @route   POST /api/facilities/rooms/bulk-delete
// @access  Admin, Staff (Administrative Officer)
const bulkDeleteRooms = async (req, res) => {
    try {
        const { roomIds } = req.body;
        if (!Array.isArray(roomIds) || roomIds.length === 0) {
            return res.status(400).json({ message: 'Please provide an array of room IDs to delete' });
        }

        const rooms = await Room.find({ _id: { $in: roomIds } });
        if (rooms.length === 0) {
            return res.status(404).json({ message: 'No matching rooms found' });
        }

        const depCheck = await checkFacilityDependencies({ roomIds });
        if (depCheck.hasDependencies) {
            return res.status(400).json({
                message: 'Cannot delete selected rooms because active dependencies exist',
                summary: depCheck.summary,
                conflicts: depCheck.conflicts
            });
        }

        const deleted = await Room.deleteMany({ _id: { $in: roomIds } });

        await logFacilityAudit({
            req,
            action: 'ROOMS_BULK_REMOVED',
            summary: `Bulk deleted ${deleted.deletedCount} rooms`,
            roomsAffected: deleted.deletedCount,
            details: { roomIds }
        });

        res.json({
            message: `Successfully deleted ${deleted.deletedCount} room(s)`,
            deletedRooms: deleted.deletedCount
        });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting rooms', error: error.message });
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
    validateCapacity,
    // Hierarchical structure exports
    createBuildingStructure,
    getBuildingStructure,
    updateBuildingStructure,
    deleteBuildingStructure,
    bulkDeleteFloors,
    bulkDeleteRooms,
    checkFacilityDependencies
};
