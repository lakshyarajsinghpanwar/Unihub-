const express = require('express');
const router = express.Router();
const {
    getSecurityStats,
    getIncidents,
    createIncident,
    updateIncident,
    getVisitors,
    checkInVisitor,
    checkOutVisitor,
    getGateLogs,
    createGateLog,
    getAlerts,
    createAlert,
    updateAlert,
    getLostFoundItems,
    createLostFoundItem,
    updateLostFoundItem,
    getSafetyReports,
    createSafetyReport,
    updateSafetyReport
} = require('../controllers/securityController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');

// Security Officer & Admin guard
const securityAuth = [
    protect,
    authorize('staff', 'admin'),
    authorizePosition('Security Officer')
];

// Live Stats
router.get('/stats', ...securityAuth, getSecurityStats);

// Incidents
router.get('/incidents', ...securityAuth, getIncidents);
router.post('/incidents', ...securityAuth, createIncident);
router.patch('/incidents/:id', ...securityAuth, updateIncident);

// Visitors
router.get('/visitors', ...securityAuth, getVisitors);
router.post('/visitors/check-in', ...securityAuth, checkInVisitor);
router.post('/visitors/:id/check-out', ...securityAuth, checkOutVisitor);

// Gate Logs
router.get('/gate-logs', ...securityAuth, getGateLogs);
router.post('/gate-logs', ...securityAuth, createGateLog);

// Security Alerts
router.get('/alerts', ...securityAuth, getAlerts);
router.post('/alerts', ...securityAuth, createAlert);
router.patch('/alerts/:id', ...securityAuth, updateAlert);

// Lost & Found
router.get('/lost-found', ...securityAuth, getLostFoundItems);
router.post('/lost-found', ...securityAuth, createLostFoundItem);
router.patch('/lost-found/:id', ...securityAuth, updateLostFoundItem);

// Safety Reports
router.get('/safety-reports', ...securityAuth, getSafetyReports);
router.post('/safety-reports', ...securityAuth, createSafetyReport);
router.patch('/safety-reports/:id', ...securityAuth, updateSafetyReport);

module.exports = router;
