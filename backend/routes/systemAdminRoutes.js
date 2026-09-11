const express = require('express');
const router = express.Router();
const {
    getSystemConfig,
    updateSystemConfig,
    getSystemConfigAuditLogs,
    getDatabaseHealth,
    getDatabaseStats,
    getCollectionStats,
    runIntegrityCheck,
    createBackup
} = require('../controllers/systemAdminController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { requirePermission } = require('../middleware/permissionMiddleware');

// All system-admin routes require authentication and admin role
router.use(protect);
router.use(authorize('admin'));

// ── System Configuration ───────────────────────────────────────────────────
router.get('/config',
    requirePermission('System Configuration Access'),
    getSystemConfig
);

router.put('/config',
    requirePermission('System Configuration Access'),
    updateSystemConfig
);

router.get('/audit-logs',
    requirePermission('System Configuration Access'),
    getSystemConfigAuditLogs
);

// ── Database Management ────────────────────────────────────────────────────
router.get('/db/health',
    requirePermission('Database Management Access'),
    getDatabaseHealth
);

router.get('/db/stats',
    requirePermission('Database Management Access'),
    getDatabaseStats
);

router.get('/db/collections',
    requirePermission('Database Management Access'),
    getCollectionStats
);

router.get('/db/integrity',
    requirePermission('Database Management Access'),
    runIntegrityCheck
);

router.post('/db/backup',
    requirePermission('Database Management Access'),
    createBackup
);

module.exports = router;
