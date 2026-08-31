const mongoose = require('mongoose');

/**
 * SystemConfig — singleton configuration document for UniHub system settings.
 * One document per application instance (enforced by the `singleton` field).
 */
const systemConfigSchema = new mongoose.Schema(
    {
        // Singleton guard — only one document with key = 'global'
        singleton: {
            type: String,
            default: 'global',
            unique: true,
            immutable: true
        },

        // ── General Settings ───────────────────────────────────────────────
        portalName: {
            type: String,
            default: 'UniHub',
            maxlength: [100, 'Portal name must be at most 100 characters']
        },
        universityName: {
            type: String,
            default: '',
            maxlength: [200, 'University name must be at most 200 characters']
        },
        supportEmail: {
            type: String,
            default: '',
            match: [/^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid support email address']
        },
        contactPhone: {
            type: String,
            default: ''
        },
        websiteUrl: {
            type: String,
            default: '',
            maxlength: [300, 'Website URL must be at most 300 characters']
        },

        // ── Security / Session Settings ───────────────────────────────────
        sessionTimeoutMinutes: {
            type: Number,
            default: 60,
            min: [5, 'Session timeout must be at least 5 minutes'],
            max: [480, 'Session timeout must be at most 480 minutes']
        },
        maxLoginAttempts: {
            type: Number,
            default: 5,
            min: [1, 'Max login attempts must be at least 1'],
            max: [20, 'Max login attempts must be at most 20']
        },
        passwordMinLength: {
            type: Number,
            default: 8,
            min: [6, 'Minimum password length must be at least 6'],
            max: [32, 'Minimum password length must be at most 32']
        },

        // ── Notification Settings ─────────────────────────────────────────
        emailNotificationsEnabled: {
            type: Boolean,
            default: true
        },
        systemAlertsEnabled: {
            type: Boolean,
            default: true
        },

        // ── Maintenance / Portal Settings ─────────────────────────────────
        maintenanceMode: {
            type: Boolean,
            default: false
        },
        maintenanceMessage: {
            type: String,
            default: 'The system is currently under maintenance. Please check back later.',
            maxlength: [500, 'Maintenance message must be at most 500 characters']
        },

        // ── Audit ─────────────────────────────────────────────────────────
        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        }
    },
    { timestamps: true }
);

const SystemConfig = mongoose.model('SystemConfig', systemConfigSchema);

module.exports = SystemConfig;
