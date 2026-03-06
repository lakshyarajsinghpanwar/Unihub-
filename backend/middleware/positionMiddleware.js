const User = require('../models/User');

const authorizePosition = (...allowedPositions) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: 'Not authorized, no user' });
        }

        if (req.user.role === 'admin') {
            return next();
        }

        if (req.user.role !== 'staff' && req.user.role !== 'faculty') {
            return res.status(403).json({ message: 'Access denied: Staff or Faculty role required' });
        }

        const position = req.user.facultyPosition || req.user.staffPosition;
        if (!allowedPositions.includes(position)) {
            return res.status(403).json({
                message: `Access denied: Only ${allowedPositions.join(', ')} can access this resource`
            });
        }

        next();
    };
};

module.exports = { authorizePosition };
