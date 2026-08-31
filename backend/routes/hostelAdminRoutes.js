const express = require('express');
const router = express.Router();
const {
    getHostels,
    getHostelById,
    createHostel,
    updateHostel,
    deactivateHostel,
    getBlocks,
    createBlock,
    updateBlock,
    deactivateBlock,
    getFloors,
    createFloor,
    updateFloor,
    deactivateFloor,
    getRooms,
    getRoomById,
    createRoom,
    updateRoom,
    deactivateRoom,
    getBeds,
    createBed,
    updateBed,
    deactivateBed,
    getEligibleStudents,
    getAvailability,
    allocateBed,
    reallocateBed,
    releaseAllocation,
    getAllocations,
    getAllocationHistory,
    getMessMenu,
    upsertMessMenu,
    publishMessMenu,
    deleteMessMenuEntry
} = require('../controllers/hostelAdminController');

const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizeHostelManager } = require('../middleware/hostelMiddleware');

// Hostel infrastructure is staff/admin read-only; only the Administrative
// Officer (or Super Admin) may modify it.
router.use(protect, authorize('staff', 'admin'));

// ── Infrastructure: Hostels ─────────────────────────────────────────────────
router.route('/hostels')
    .get(getHostels)
    .post(authorizeHostelManager, createHostel);

router.route('/hostels/:id')
    .get(authorizeHostelManager, getHostelById)
    .put(authorizeHostelManager, updateHostel);

router.patch('/hostels/:id/deactivate', authorizeHostelManager, deactivateHostel);

// ── Blocks ──────────────────────────────────────────────────────────────────
router.route('/blocks')
    .get(getBlocks)
    .post(authorizeHostelManager, createBlock);

router.route('/blocks/:id')
    .put(authorizeHostelManager, updateBlock);

router.patch('/blocks/:id/deactivate', authorizeHostelManager, deactivateBlock);

// ── Floors ──────────────────────────────────────────────────────────────────
router.route('/floors')
    .get(getFloors)
    .post(authorizeHostelManager, createFloor);

router.route('/floors/:id')
    .put(authorizeHostelManager, updateFloor);

router.patch('/floors/:id/deactivate', authorizeHostelManager, deactivateFloor);

// ── Rooms ───────────────────────────────────────────────────────────────────
router.route('/rooms')
    .get(getRooms)
    .post(authorizeHostelManager, createRoom);

router.route('/rooms/:id')
    .get(getRoomById)
    .put(authorizeHostelManager, updateRoom);

router.patch('/rooms/:id/deactivate', authorizeHostelManager, deactivateRoom);

// ── Beds ────────────────────────────────────────────────────────────────────
router.route('/beds')
    .get(getBeds)
    .post(authorizeHostelManager, createBed);

router.route('/beds/:id')
    .put(authorizeHostelManager, updateBed);

router.patch('/beds/:id/deactivate', authorizeHostelManager, deactivateBed);

// ── Allocation ──────────────────────────────────────────────────────────────
router.get('/candidates', authorizeHostelManager, getEligibleStudents);
router.get('/availability', getAvailability);
router.post('/allocate', authorizeHostelManager, allocateBed);
router.post('/reallocate', authorizeHostelManager, reallocateBed);
router.post('/release', authorizeHostelManager, releaseAllocation);
router.get('/allocations', authorizeHostelManager, getAllocations);
router.get('/allocation-history', authorizeHostelManager, getAllocationHistory);

// ── Mess Menu (Administrative Officer manage) ───────────────────────────────
router.route('/mess')
    .get(getMessMenu)
    .post(authorizeHostelManager, upsertMessMenu);

router.post('/mess/publish', authorizeHostelManager, publishMessMenu);

router.delete('/mess/:id', authorizeHostelManager, deleteMessMenuEntry);

module.exports = router;