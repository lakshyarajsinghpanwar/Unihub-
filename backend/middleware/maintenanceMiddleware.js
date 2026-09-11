const jwt = require('jsonwebtoken');
const SystemConfig = require('../models/SystemConfig');
const User = require('../models/User');

/**
 * Maintenance mode middleware.
 * If maintenanceMode is enabled in SystemConfig:
 * - Allows public auth endpoints (/api/auth/login, /api/auth/me) so admins can authenticate.
 * - Allows system administration endpoints (/api/system-admin) so admins can configure settings.
 * - Allows requests from users with admin role or System Configuration Access.
 * - For all other users and endpoints, returns HTTP 503 with maintenance details.
 */
const maintenanceMiddleware = async (req, res, next) => {
    try {
        // Skip for OPTIONS (CORS preflight)
        if (req.method === 'OPTIONS') {
            return next();
        }

        // Fetch maintenance config
        const config = await SystemConfig.findOne({ singleton: 'global' }).select('maintenanceMode maintenanceMessage');
        if (!config || !config.maintenanceMode) {
            return next();
        }

        // Whitelisted paths during maintenance (login & system admin config endpoints)
        const allowedPaths = [
            '/api/auth/login',
            '/api/auth/me',
            '/api/system-admin/config',
            '/api/system-admin/audit-logs'
        ];

        if (allowedPaths.some(p => req.path.startsWith(p))) {
            return next();
        }

        // If authorization header is present, check if user is an admin
        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            try {
                const token = req.headers.authorization.split(' ')[1];
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                const user = await User.findById(decoded.id).select('role position adminPermissions');

                if (
                    user && (
                        user.role === 'admin' ||
                        user.position === 'system_admin' ||
                        user.position === 'super_admin' ||
                        (user.adminPermissions && user.adminPermissions.includes('System Configuration Access'))
                    )
                ) {
                    return next(); // Admins bypass maintenance mode
                }
            } catch {
                // Token invalid or expired, continue to maintenance block
            }
        }

        // Block all non-admin traffic during maintenance
        return res.status(503).json({
            success: false,
            maintenance: true,
            message: config.maintenanceMessage || 'UniHub is currently undergoing scheduled maintenance. Please check back shortly.'
        });
    } catch (err) {
        console.error('Maintenance middleware check error:', err);
        next();
    }
};

module.exports = maintenanceMiddleware;
