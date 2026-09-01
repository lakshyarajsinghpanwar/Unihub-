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
    adminDeleteLocation,
    adminRepositionLocation,
    adminSetLocationStatus,
    getLocationHistory,
    getReviewHistory,
    getMyLocationSuggestions
} = require('../controllers/locationController');

// Super Admin authorization guard for official campus location mutations
const requireSuperAdmin = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ message: 'Not authorized, user not found' });
    }
    const isSuperAdmin = req.user.role === 'admin' && (req.user.adminRole === 'Super Admin' || !req.user.adminRole);
    if (!isSuperAdmin) {
        return res.status(403).json({ message: 'Access Denied: Only Super Admin can manage official campus locations.' });
    }
    next();
};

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
router.put('/:id/verify', authorize('admin'), verifyLocationContribution);
router.put('/:id/status', authorize('admin'), adminSetLocationStatus);
router.get('/:id/history', authorize('admin'), getLocationHistory);

// ── Super Admin Official Pin Management Endpoints ───────────────────────────
router.post('/admin/add', requireSuperAdmin, adminAddLocation);
router.put('/:id/reposition', requireSuperAdmin, adminRepositionLocation);
router.put('/:id', requireSuperAdmin, adminEditLocation);
router.delete('/:id', requireSuperAdmin, adminDeleteLocation);

module.exports = router;

