const express = require('express');
const router = express.Router();
const {
    getHostels,
    getHostelById,
    createHostel,
    updateHostel,
    deactivateHostel,
    deleteHostel,
    getBlocks,
    createBlock,
    updateBlock,
    deactivateBlock,
    deleteBlock,
    getFloors,
    createFloor,
    updateFloor,
    deactivateFloor,
    deleteFloor,
    getRooms,
    getRoomById,
    createRoom,
    updateRoom,
    deactivateRoom,
    deleteRoom,
    getBeds,
    createBed,
    updateBed,
    deactivateBed,
    deleteBed,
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
    deleteMessMenuEntry,
    getInfrastructureSummary,
    getDependencySummary,
    bulkDeleteInfrastructure,
    getHostelBedSummary,
    bulkDeleteHostelBeds,
    createFloorsBulk,
    createRoomsBulk,
    createBedsBulk,
    bulkUpdateRooms,
    bulkUpdateBeds,
    checkBulkDependencies,
    bulkDeleteSelected
} = require('../controllers/hostelAdminController');

const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizeHostelManager } = require('../middleware/hostelMiddleware');

// Hostel infrastructure is staff/admin read-only; only the Administrative
// Officer (or Super Admin) may modify/delete it.
router.use(protect, authorize('staff', 'admin'));

// ── Super Action: Bulk Infrastructure Management ────────────────────────────
router.get('/infrastructure/summary', getInfrastructureSummary);
router.get('/dependency-summary/:type/:id', getDependencySummary);
router.post('/dependency-check/bulk', authorizeHostelManager, checkBulkDependencies);
router.delete('/infrastructure/bulk-delete', authorizeHostelManager, bulkDeleteInfrastructure);
router.post('/:type/bulk-delete', authorizeHostelManager, bulkDeleteSelected);

// ── Hostel Bed Bulk Deletion ────────────────────────────────────────────────
router.get('/hostels/:id/bed-summary', getHostelBedSummary);
router.delete('/hostels/:id/beds/bulk-delete', authorizeHostelManager, bulkDeleteHostelBeds);

// ── Infrastructure: Hostels ─────────────────────────────────────────────────
router.route('/hostels')
    .get(getHostels)
    .post(authorizeHostelManager, createHostel);

router.route('/hostels/:id')
    .get(authorizeHostelManager, getHostelById)
    .put(authorizeHostelManager, updateHostel)
    .delete(authorizeHostelManager, deleteHostel);

router.patch('/hostels/:id/deactivate', authorizeHostelManager, deactivateHostel);

// ── Blocks ──────────────────────────────────────────────────────────────────
router.route('/blocks')
    .get(getBlocks)
    .post(authorizeHostelManager, createBlock);

router.route('/blocks/:id')
    .put(authorizeHostelManager, updateBlock)
    .delete(authorizeHostelManager, deleteBlock);

router.patch('/blocks/:id/deactivate', authorizeHostelManager, deactivateBlock);

// ── Floors ──────────────────────────────────────────────────────────────────
router.post('/floors/bulk', authorizeHostelManager, createFloorsBulk);

router.route('/floors')
    .get(getFloors)
    .post(authorizeHostelManager, createFloor);

router.route('/floors/:id')
    .put(authorizeHostelManager, updateFloor)
    .delete(authorizeHostelManager, deleteFloor);

router.patch('/floors/:id/deactivate', authorizeHostelManager, deactivateFloor);

// ── Rooms ───────────────────────────────────────────────────────────────────
router.post('/rooms/bulk', authorizeHostelManager, createRoomsBulk);
router.patch('/rooms/bulk-update', authorizeHostelManager, bulkUpdateRooms);

router.route('/rooms')
    .get(getRooms)
    .post(authorizeHostelManager, createRoom);

router.route('/rooms/:id')
    .get(getRoomById)
    .put(authorizeHostelManager, updateRoom)
    .delete(authorizeHostelManager, deleteRoom);

router.patch('/rooms/:id/deactivate', authorizeHostelManager, deactivateRoom);

// ── Beds ────────────────────────────────────────────────────────────────────
router.post('/beds/bulk', authorizeHostelManager, createBedsBulk);
router.patch('/beds/bulk-update', authorizeHostelManager, bulkUpdateBeds);

router.route('/beds')
    .get(getBeds)
    .post(authorizeHostelManager, createBed);

router.route('/beds/:id')
    .put(authorizeHostelManager, updateBed)
    .delete(authorizeHostelManager, deleteBed);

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