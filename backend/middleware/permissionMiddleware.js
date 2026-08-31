/**
 * Permission Middleware
 * Enforces that an authenticated admin user has the required permission(s).
 * Must be used AFTER the `protect` auth middleware.
 */

/**
 * requirePermission(...perms)
 * Checks that req.user is an admin AND has at least one of the specified permissions.
 */
const requirePermission = (...perms) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: 'Not authorized, no user' });
        }

        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied: Admin role required' });
        }

        // Normal Admin (no adminRole set) and Super Admin have full access across admin APIs
        if (!req.user.adminRole || req.user.adminRole === 'Super Admin') {
            return next();
        }

        const userPermissions = req.user.permissions || [];
        const hasPermission = perms.some(p => userPermissions.includes(p));
        if (!hasPermission) {
            return res.status(403).json({
                message: `Access denied: This action requires one of the following permissions: ${perms.join(', ')}`
            });
        }

        next();
    };
};

/**
 * requireAdminRole(...roles)
 * Restricts access to specific admin sub-roles.
 */
const requireAdminRole = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: 'Not authorized, no user' });
        }

        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied: Admin role required' });
        }

        if (!roles.includes(req.user.adminRole)) {
            return res.status(403).json({
                message: `Access denied: This action requires admin role: ${roles.join(' or ')}`
            });
        }

        next();
    };
};

module.exports = { requirePermission, requireAdminRole };
