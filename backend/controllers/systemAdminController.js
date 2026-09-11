const mongoose = require('mongoose');
const SystemConfig = require('../models/SystemConfig');
const SystemConfigAudit = require('../models/SystemConfigAudit');
const User = require('../models/User');

// ─────────────────────────────────────────────────────────────────────────────
// SYSTEM CONFIGURATION
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @desc    Get the system configuration singleton
 * @route   GET /api/system-admin/config
 * @access  Private — requires 'System Configuration Access'
 */
const getSystemConfig = async (req, res) => {
    try {
        // Find or create the singleton config document
        let config = await SystemConfig.findOne({ singleton: 'global' });
        if (!config) {
            config = await SystemConfig.create({ singleton: 'global' });
        }
        res.json(config);
    } catch (err) {
        res.status(500).json({ message: 'Failed to load system configuration', error: err.message });
    }
};

// Allowed configuration fields (whitelist) — academic fields are NOT included
const ALLOWED_CONFIG_FIELDS = [
    'portalName',
    'universityName',
    'supportEmail',
    'contactPhone',
    'websiteUrl',
    'sessionTimeoutMinutes',
    'maxLoginAttempts',
    'passwordMinLength',
    'emailNotificationsEnabled',
    'systemAlertsEnabled',
    'maintenanceMode',
    'maintenanceMessage'
];

/**
 * @desc    Update the system configuration singleton
 * @route   PUT /api/system-admin/config
 * @access  Private — requires 'System Configuration Access'
 */
const updateSystemConfig = async (req, res) => {
    try {
        // Strip any non-allowed fields (prevent injection of academic/unrelated config)
        const updateData = {};
        for (const field of ALLOWED_CONFIG_FIELDS) {
            if (req.body[field] !== undefined) {
                updateData[field] = req.body[field];
            }
        }

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({ message: 'No valid configuration fields provided.' });
        }

        // Validate email if provided
        if (updateData.supportEmail && updateData.supportEmail.trim() !== '') {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(updateData.supportEmail)) {
                return res.status(400).json({ message: 'Invalid support email address.' });
            }
        }

        // Validate numeric bounds manually (belt-and-suspenders alongside Mongoose)
        if (updateData.sessionTimeoutMinutes !== undefined) {
            const v = Number(updateData.sessionTimeoutMinutes);
            if (isNaN(v) || v < 5 || v > 480) {
                return res.status(400).json({ message: 'sessionTimeoutMinutes must be between 5 and 480.' });
            }
            updateData.sessionTimeoutMinutes = v;
        }
        if (updateData.maxLoginAttempts !== undefined) {
            const v = Number(updateData.maxLoginAttempts);
            if (isNaN(v) || v < 1 || v > 20) {
                return res.status(400).json({ message: 'maxLoginAttempts must be between 1 and 20.' });
            }
            updateData.maxLoginAttempts = v;
        }
        if (updateData.passwordMinLength !== undefined) {
            const v = Number(updateData.passwordMinLength);
            if (isNaN(v) || v < 6 || v > 32) {
                return res.status(400).json({ message: 'passwordMinLength must be between 6 and 32.' });
            }
            updateData.passwordMinLength = v;
        }

        // Fetch existing config before updating to compute audit diff
        const existingConfig = await SystemConfig.findOne({ singleton: 'global' });

        const changedFields = [];
        for (const [key, val] of Object.entries(updateData)) {
            const oldVal = existingConfig ? existingConfig[key] : undefined;
            if (oldVal !== val) {
                changedFields.push({ field: key, oldValue: oldVal, newValue: val });
            }
        }

        // Record who made the change
        updateData.updatedBy = req.user._id;

        const config = await SystemConfig.findOneAndUpdate(
            { singleton: 'global' },
            { $set: updateData },
            { new: true, upsert: true, runValidators: true }
        );

        // Record audit trail if fields changed
        if (changedFields.length > 0) {
            try {
                await SystemConfigAudit.create({
                    changedBy: req.user._id,
                    changedByName: req.user.name || 'System Administrator',
                    changedByEmail: req.user.email || '',
                    changedFields,
                    ipAddress: req.ip || req.socket?.remoteAddress || ''
                });
            } catch (auditErr) {
                console.error('SystemConfig audit log creation error:', auditErr.message);
            }
        }

        res.json({ message: 'System configuration updated successfully.', config });
    } catch (err) {
        if (err.name === 'ValidationError') {
            const messages = Object.values(err.errors).map(e => e.message);
            return res.status(400).json({ message: messages.join(', ') });
        }
        res.status(500).json({ message: 'Failed to update system configuration', error: err.message });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// DATABASE MANAGEMENT
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @desc    Get database connection health
 * @route   GET /api/system-admin/db/health
 * @access  Private — requires 'Database Management Access'
 */
const getDatabaseHealth = async (req, res) => {
    try {
        const states = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
        const conn = mongoose.connection;
        const state = states[conn.readyState] || 'unknown';

        res.json({
            status: state,
            connected: conn.readyState === 1,
            databaseName: conn.name || 'N/A',
            host: conn.host || 'N/A',
            port: conn.port || 'N/A',
            checkedAt: new Date().toISOString()
        });
    } catch (err) {
        res.status(500).json({ message: 'Failed to retrieve database health', error: err.message });
    }
};

/**
 * @desc    Get database-level stats (size, collections count, etc.)
 * @route   GET /api/system-admin/db/stats
 * @access  Private — requires 'Database Management Access'
 */
const getDatabaseStats = async (req, res) => {
    try {
        const db = mongoose.connection.db;
        const stats = await db.stats();

        res.json({
            collections: stats.collections,
            objects: stats.objects,
            avgObjSize: stats.avgObjSize ? Math.round(stats.avgObjSize) : 0,
            dataSize: stats.dataSize,
            storageSize: stats.storageSize,
            indexes: stats.indexes,
            indexSize: stats.indexSize,
            ok: stats.ok === 1
        });
    } catch (err) {
        res.status(500).json({ message: 'Failed to retrieve database stats', error: err.message });
    }
};

// Collections to report on in the overview
const TRACKED_COLLECTIONS = [
    { model: 'User',          label: 'Users (All)',        filter: {} },
    { model: 'User',          label: 'Students',           filter: { role: 'student' } },
    { model: 'User',          label: 'Faculty',            filter: { role: 'faculty' } },
    { model: 'User',          label: 'Staff',              filter: { role: 'staff' } },
    { model: 'User',          label: 'Admins',             filter: { role: 'admin' } },
    { model: 'Notification',  label: 'Notifications',      filter: {} },
    { model: 'Complaint',     label: 'Complaints',         filter: {} },
    { model: 'Timetable',     label: 'Timetables',         filter: {} },
    { model: 'Subject',       label: 'Subjects',           filter: {} },
    { model: 'Department',    label: 'Departments',        filter: {} },
    { model: 'Course',        label: 'Courses',            filter: {} },
    { model: 'Program',       label: 'Programs',           filter: {} },
    { model: 'AcademicEvent', label: 'Academic Events',    filter: {} },
    { model: 'SystemConfig',  label: 'System Config',      filter: {} },
];

/**
 * @desc    Get per-collection document counts
 * @route   GET /api/system-admin/db/collections
 * @access  Private — requires 'Database Management Access'
 */
const getCollectionStats = async (req, res) => {
    try {
        const results = await Promise.all(
            TRACKED_COLLECTIONS.map(async ({ model, label, filter }) => {
                try {
                    const Model = mongoose.model(model);
                    const count = await Model.countDocuments(filter);
                    return { label, model, count };
                } catch {
                    return { label, model, count: null, error: 'Model not registered' };
                }
            })
        );

        res.json(results);
    } catch (err) {
        res.status(500).json({ message: 'Failed to retrieve collection stats', error: err.message });
    }
};

/**
 * @desc    Run a safe read-only integrity check
 * @route   GET /api/system-admin/db/integrity
 * @access  Private — requires 'Database Management Access'
 */
const runIntegrityCheck = async (req, res) => {
    try {
        const checks = [];

        // Check 1: Students without department
        const studentsNoDept = await User.countDocuments({ role: 'student', $or: [{ department: null }, { department: '' }] });
        checks.push({ check: 'Students without department', count: studentsNoDept, status: studentsNoDept === 0 ? 'ok' : 'warning' });

        // Check 2: Faculty without department
        const facultyNoDept = await User.countDocuments({ role: 'faculty', $or: [{ department: null }, { department: '' }] });
        checks.push({ check: 'Faculty without department', count: facultyNoDept, status: facultyNoDept === 0 ? 'ok' : 'warning' });

        // Check 3: Admins without adminRole
        const adminsNoRole = await User.countDocuments({ role: 'admin', $or: [{ adminRole: null }, { adminRole: '' }] });
        checks.push({ check: 'Admins without adminRole', count: adminsNoRole, status: adminsNoRole === 0 ? 'ok' : 'warning' });

        // Check 4: Students without enrollmentNo
        const studentsNoEnroll = await User.countDocuments({ role: 'student', $or: [{ enrollmentNo: null }, { enrollmentNo: '' }] });
        checks.push({ check: 'Students without enrollmentNo', count: studentsNoEnroll, status: studentsNoEnroll === 0 ? 'ok' : 'warning' });

        // Check 5: Faculty without staffId
        const facultyNoStaff = await User.countDocuments({ role: 'faculty', $or: [{ staffId: null }, { staffId: '' }] });
        checks.push({ check: 'Faculty without staffId', count: facultyNoStaff, status: facultyNoStaff === 0 ? 'ok' : 'warning' });

        const hasWarnings = checks.some(c => c.status === 'warning');
        res.json({
            overallStatus: hasWarnings ? 'warnings_found' : 'healthy',
            checkedAt: new Date().toISOString(),
            checks
        });
    } catch (err) {
        res.status(500).json({ message: 'Failed to run integrity check', error: err.message });
    }
};

/**
 * @desc    Create a safe export/backup summary (no passwords, no secrets)
 * @route   POST /api/system-admin/db/backup
 * @access  Private — requires 'Database Management Access'
 */
const createBackup = async (req, res) => {
    try {
        // Build counts summary
        const counts = {};
        for (const { model, label, filter } of TRACKED_COLLECTIONS) {
            try {
                const Model = mongoose.model(model);
                counts[label] = await Model.countDocuments(filter);
            } catch {
                counts[label] = null;
            }
        }

        // Fetch config (without sensitive fields)
        const config = await SystemConfig.findOne({ singleton: 'global' }).select(
            'portalName universityName supportEmail maintenanceMode updatedAt'
        );

        const backupSummary = {
            type: 'UniHub Database Summary Export',
            version: '1.0',
            generatedAt: new Date().toISOString(),
            generatedBy: req.user?.name || 'System Admin',
            database: {
                name: mongoose.connection.name || 'N/A',
                host: mongoose.connection.host || 'N/A'
            },
            collectionCounts: counts,
            systemConfig: config || {},
            note: 'This export contains statistical summaries only. No user credentials or sensitive data are included.'
        };

        res.json({
            message: 'Backup summary generated successfully.',
            backup: backupSummary
        });
    } catch (err) {
        res.status(500).json({ message: 'Failed to generate backup', error: err.message });
    }
};

/**
 * @desc    Get audit history of system configuration changes
 * @route   GET /api/system-admin/audit-logs
 * @access  Private — requires 'System Configuration Access'
 */
const getSystemConfigAuditLogs = async (req, res) => {
    try {
        const logs = await SystemConfigAudit.find({})
            .sort({ createdAt: -1 })
            .limit(50)
            .populate('changedBy', 'name email role');
        res.json(logs);
    } catch (err) {
        res.status(500).json({ message: 'Failed to retrieve system audit logs', error: err.message });
    }
};

module.exports = {
    getSystemConfig,
    updateSystemConfig,
    getSystemConfigAuditLogs,
    getDatabaseHealth,
    getDatabaseStats,
    getCollectionStats,
    runIntegrityCheck,
    createBackup
};
