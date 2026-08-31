const mongoose = require('mongoose');
const HostelWardenAssignment = require('../models/HostelWardenAssignment');
const HostelAllocation = require('../models/HostelAllocation');

const ADMIN_POSITIONS = ['Administrative Officer'];
const WARDEN_POSITION = 'Hostel Warden';

// Resolve the set of floors/hostels a warden is actively assigned to.
// Returns an object of Sets. Throws a 403-carrying error if used by a non-warden.
const getWardenScope = async (req) => {
    if (!req.user || req.user.role !== 'staff' || req.user.staffPosition !== WARDEN_POSITION) {
        const err = new Error('Access denied: Hostel Warden scope required');
        err.statusCode = 403;
        throw err;
    }

    const assignments = await HostelWardenAssignment.find({
        warden: req.user._id,
        status: 'Active'
    }).lean();

    const hostelIds = new Set();
    const floorIds = new Set();
    const blockIds = new Set();
    const roomIds = new Set();

    assignments.forEach(a => {
        hostelIds.add(String(a.hostel));
        floorIds.add(String(a.floor));
    });

    if (assignments.length > 0) {
        // Load descendant block/room ids for the assigned floors (for convenience scoping)
        const blocks = await require('../models/HostelFloor').find({
            _id: { $in: [...floorIds] },
            status: 'Active'
        }).select('block').lean();
        blocks.forEach(b => blockIds.add(String(b.block)));

        const rooms = await require('../models/HostelRoom').find({
            floor: { $in: [...floorIds] }
        }).select('_id').lean();
        rooms.forEach(r => roomIds.add(String(r._id)));
    }

    req.wardenScope = {
        hostelIds: [...hostelIds],
        floorIds: [...floorIds],
        blockIds: [...blockIds],
        roomIds: [...roomIds],
        assignments,
        hostelCount: hostelIds.size,
        floorCount: floorIds.size
    };

    return req.wardenScope;
};

// Attach the warden's assigned-floor scope to the request.
// Use on any /api/hostel route. Non-wardens are rejected with 403.
const requireWardenScope = async (req, res, next) => {
    try {
        await getWardenScope(req);
        next();
    } catch (error) {
        res.status(error.statusCode || 500);
        next(error);
    }
};

// Generic guard: ensure a specific Mongo id (a floor/room/hostel) is within the
// warden's assigned floors. `kind` is one of 'floor' | 'room' | 'hostel' | 'block'.
// If the value is outside scope, respond 403.
const ensureInWardenScope = (req, res, kind, id) => {
    const scope = req.wardenScope;
    if (!scope) {
        res.status(403);
        throw new Error('Access denied: Warden scope not established');
    }
    if (!mongoose.isValidObjectId(id)) {
        res.status(400);
        throw new Error('Invalid id');
    }

    const str = String(id);
    let allowed = false;
    if (kind === 'floor') allowed = scope.floorIds.includes(str);
    else if (kind === 'hostel') allowed = scope.hostelIds.includes(str);
    else if (kind === 'block') allowed = scope.blockIds.includes(str);
    else if (kind === 'room') allowed = scope.roomIds.includes(str);

    if (!allowed) {
        res.status(403);
        throw new Error('Access denied: resource is outside your assigned hostel floors');
    }
    return true;
};

// Guard a floor query param: floorId / floor must belong to assigned floors.
const guardFloorQuery = (req, res) => {
    const candidate = req.query.floorId || req.query.floor;
    if (candidate) {
        ensureInWardenScope(req, res, 'floor', candidate);
    }
};

// Given an array of student _ids, reject request if ANY of those students does
// not have an ACTIVE allocation within the warden's assigned floors.
// Used to block parameter tampering on studentId / complaintId / visitorId lookups.
const assertStudentsInWardenScope = async (req, res, studentIds) => {
    const scope = req.wardenScope;
    if (!studentIds.length) return;

    const validObjectIds = studentIds.filter(id => mongoose.isValidObjectId(id));
    const activeAllocs = await HostelAllocation.find({
        student: { $in: validObjectIds },
        isActive: true,
        floor: { $in: scope.floorIds }
    }).select('student').lean();

    const covered = new Set(activeAllocs.map(a => String(a.student)));
    const missing = studentIds.filter(id => !covered.has(String(id)));
    if (missing.length > 0) {
        res.status(403);
        throw new Error('Access denied: one or more students are outside your assigned hostel floors');
    }
};

// Helper for middleware composition requiring Administrative Officer (or Super Admin)
const isAdminOfficer = (req) => {
    if (!req.user) return false;
    if (req.user.role === 'admin') {
        return !req.user.adminRole || req.user.adminRole === 'Super Admin';
    }
    return req.user.role === 'staff' && req.user.staffPosition === ADMIN_POSITIONS[0];
};

const authorizeHostelManager = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ message: 'Not authorized, no user' });
    }
    if (!isAdminOfficer(req)) {
        return res.status(403).json({
            message: 'Access denied: Only Administrative Officer or Super Admin can manage hostel infrastructure'
        });
    }
    return next();
};

module.exports = {
    getWardenScope,
    requireWardenScope,
    ensureInWardenScope,
    guardFloorQuery,
    assertStudentsInWardenScope,
    authorizeHostelManager,
    isAdminOfficer,
    WARDEN_POSITION,
    ADMIN_POSITIONS
};