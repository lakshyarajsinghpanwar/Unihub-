const express = require('express');
const router = express.Router();
const {
    getITStats,
    getManagedUsers,
    getManagedUserById,
    updateManagedUserStatus,
    adminResetPassword,
    getActivityLogs,
    getSystemSettings,
    updateSystemSettings,
    getDatabaseBackups,
    createDatabaseBackup,
    downloadDatabaseBackup,
    restoreDatabaseBackup,
    getSystemLogs
} = require('../controllers/itAdminController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');

// All IT Administrator endpoints require authentication, staff or admin role, and IT Administrator position (or full admin)
router.use(protect);
router.use(authorize('staff', 'admin'));
router.use(authorizePosition('IT Administrator'));

// 1. Dashboard Stats
router.get('/stats', getITStats);

// 2. Manage Users
router.get('/users', getManagedUsers);
router.get('/users/:id', getManagedUserById);
router.put('/users/:id/status', updateManagedUserStatus);

// 3. Reset Passwords
router.post('/reset-password', adminResetPassword);

// 4. Monitor Activity
router.get('/activity', getActivityLogs);

// 5. Platform Settings
router.get('/settings', getSystemSettings);
router.put('/settings', updateSystemSettings);

// 6. Data Backup
router.get('/backups', getDatabaseBackups);
router.post('/backups', createDatabaseBackup);
router.get('/backups/:id/download', downloadDatabaseBackup);
router.post('/backups/:id/restore', restoreDatabaseBackup);

// 7. System Logs
router.get('/logs', getSystemLogs);

module.exports = router;
