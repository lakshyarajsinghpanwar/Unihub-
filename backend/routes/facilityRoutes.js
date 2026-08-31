const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/facilityController');

const { protect } = require('../middleware/authMiddleware');

// Middleware to authorize Administrative Officer or Super Admin for management actions
const authorizeFacilitiesManager = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ message: 'Not authorized, no user' });
    }

    // Super Admin or Standard Admin (no sub-role set) has full administrative access
    if (req.user.role === 'admin') {
        if (!req.user.adminRole || req.user.adminRole === 'Super Admin') {
            return next();
        }
        return res.status(403).json({
            message: 'Access denied: Only Super Admin has authority to manage campus facilities among admin roles'
        });
    }

    // Staff role: must be Administrative Officer
    if (req.user.role === 'staff' && req.user.staffPosition === 'Administrative Officer') {
        return next();
    }

    return res.status(403).json({
        message: 'Access denied: Only Administrative Officer or Super Admin can manage campus facilities'
    });
};

router.use(protect);

// ── Overview & Validation ──────────────────────────────────────────────────
router.get('/overview', getFacilitiesOverview);
router.get('/availability', checkRoomAvailability);
router.get('/validate-capacity', validateCapacity);

// ── Buildings ──────────────────────────────────────────────────────────────
router.route('/buildings')
    .get(getBuildings)
    .post(authorizeFacilitiesManager, createBuilding);

router.route('/buildings/:id')
    .get(getBuildingById)
    .put(authorizeFacilitiesManager, updateBuilding)
    .delete(authorizeFacilitiesManager, deleteBuilding);

// ── Floors ─────────────────────────────────────────────────────────────────
router.route('/floors')
    .get(getFloors)
    .post(authorizeFacilitiesManager, createFloor);

router.route('/floors/:id')
    .put(authorizeFacilitiesManager, updateFloor)
    .delete(authorizeFacilitiesManager, deleteFloor);

// ── Rooms ──────────────────────────────────────────────────────────────────
router.route('/rooms')
    .get(getRooms)
    .post(authorizeFacilitiesManager, createRoom);

router.route('/rooms/:id')
    .get(getRoomById)
    .put(authorizeFacilitiesManager, updateRoom)
    .delete(authorizeFacilitiesManager, deleteRoom);

module.exports = router;
