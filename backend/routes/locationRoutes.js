const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const {
    getLocations,
    getLocationById,
    searchLocations,
    getRoute,
    getNextClassLocation,
    suggestLocation,
    reportIncorrectLocation,
    verifyLocationContribution,
    getAdminContributionsQueue,
    adminAddLocation,
    getLocationCategories,
    getAdminAllLocations,
    getAdminLocationStats,
    adminEditLocation,
    adminRepositionLocation,
    adminSetLocationStatus,
    getLocationHistory,
    getReviewHistory,
    getMyLocationSuggestions
} = require('../controllers/locationController');

// All location routes are protected
router.use(protect);

// ── General Campus Navigation Endpoints (All Roles) ─────────────────────────
router.get('/', getLocations);
router.get('/search', searchLocations);
router.get('/categories', getLocationCategories);
router.get('/next-class', getNextClassLocation);
router.get('/my-suggestions', getMyLocationSuggestions);
router.post('/route', getRoute);
router.post('/suggest', suggestLocation);
router.post('/report-incorrect', reportIncorrectLocation);
router.get('/:id', getLocationById);

// ── Admin Verification & Governance Endpoints ────────────────────────────────
router.get('/admin/queue', authorize('admin'), getAdminContributionsQueue);
router.get('/admin/all', authorize('admin'), getAdminAllLocations);
router.get('/admin/stats', authorize('admin'), getAdminLocationStats);
router.get('/admin/review-history', authorize('admin'), getReviewHistory);
router.post('/admin/add', authorize('admin'), adminAddLocation);
router.put('/:id/verify', authorize('admin'), verifyLocationContribution);
router.put('/:id/status', authorize('admin'), adminSetLocationStatus);
router.put('/:id/reposition', authorize('admin'), adminRepositionLocation);
router.get('/:id/history', authorize('admin'), getLocationHistory);
router.put('/:id', authorize('admin'), adminEditLocation);

module.exports = router;
