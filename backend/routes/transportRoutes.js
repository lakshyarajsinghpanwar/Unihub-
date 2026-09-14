const express = require('express');
const router = express.Router();
const {
    getSummary,
    getVehicles,
    getVehicleById,
    createVehicle,
    updateVehicle,
    deactivateVehicle,
    getRoutes,
    getRouteById,
    createRoute,
    updateRoute,
    setRouteStatus,
    getDrivers,
    getDriverById,
    createDriver,
    updateDriver,
    setDriverStatus,
    getSchedules,
    createSchedule,
    updateSchedule,
    setScheduleStatus,
    getRegistrations,
    createRegistration,
    updateRegistration,
    getMaintenance,
    createMaintenance,
    updateMaintenance,
    setMaintenanceStatus,
    getPublicRoutes,
    getMyRegistrations,
    cancelMyRegistration,
    getAnnouncements,
    createAnnouncement
} = require('../controllers/transportController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');

// Transport Manager guarded routes — only users whose position is exactly
// "Transport Manager" (or an admin) may manage the transport module.
const transportManagerOnly = [protect, authorize('staff', 'admin'), authorizePosition('Transport Manager')];

// Dashboard summary
router.get('/summary', ...transportManagerOnly, getSummary);

// Vehicles / Fleet
router.get('/vehicles', ...transportManagerOnly, getVehicles);
router.get('/vehicles/:id', ...transportManagerOnly, getVehicleById);
router.post('/vehicles', ...transportManagerOnly, createVehicle);
router.patch('/vehicles/:id', ...transportManagerOnly, updateVehicle);
router.post('/vehicles/:id/deactivate', ...transportManagerOnly, deactivateVehicle);

// Bus routes
router.get('/routes', ...transportManagerOnly, getRoutes);
router.get('/routes/:id', ...transportManagerOnly, getRouteById);
router.post('/routes', ...transportManagerOnly, createRoute);
router.patch('/routes/:id', ...transportManagerOnly, updateRoute);
router.post('/routes/:id/deactivate', ...transportManagerOnly, setRouteStatus);
router.post('/routes/:id/activate', ...transportManagerOnly, setRouteStatus);

// Drivers
router.get('/drivers', ...transportManagerOnly, getDrivers);
router.get('/drivers/:id', ...transportManagerOnly, getDriverById);
router.post('/drivers', ...transportManagerOnly, createDriver);
router.patch('/drivers/:id', ...transportManagerOnly, updateDriver);
router.post('/drivers/:id/deactivate', ...transportManagerOnly, setDriverStatus);
router.post('/drivers/:id/activate', ...transportManagerOnly, setDriverStatus);

// Schedules
router.get('/schedules', ...transportManagerOnly, getSchedules);
router.post('/schedules', ...transportManagerOnly, createSchedule);
router.patch('/schedules/:id', ...transportManagerOnly, updateSchedule);
router.post('/schedules/:id/cancel', ...transportManagerOnly, setScheduleStatus);
router.post('/schedules/:id/activate', ...transportManagerOnly, setScheduleStatus);

// Transport registrations — students/staff/faculty may submit a request,
// Transport Manager reviews and manages them.
router.get('/registrations', ...transportManagerOnly, getRegistrations);
router.post('/registrations', protect, authorize('student', 'staff', 'faculty', 'admin'), createRegistration);
router.patch('/registrations/:id', ...transportManagerOnly, updateRegistration);

// Public (any authenticated user) — powers the "Request Transport" UI for
// students and university staff. Route listing is read-only.
router.get('/public/routes', protect, authorize('student', 'staff', 'faculty', 'admin'), getPublicRoutes);
router.get('/public/registrations', protect, authorize('student', 'staff', 'faculty', 'admin'), getMyRegistrations);
router.post('/public/registrations/:id/cancel', protect, authorize('student', 'staff', 'faculty', 'admin'), cancelMyRegistration);

// Maintenance
router.get('/maintenance', ...transportManagerOnly, getMaintenance);
router.post('/maintenance', ...transportManagerOnly, createMaintenance);
router.patch('/maintenance/:id', ...transportManagerOnly, updateMaintenance);
router.post('/maintenance/:id/status', ...transportManagerOnly, setMaintenanceStatus);

// Announcements use the existing notification system with transport targeting
router.get('/announcements', ...transportManagerOnly, getAnnouncements);
router.post('/announcements', ...transportManagerOnly, createAnnouncement);

module.exports = router;