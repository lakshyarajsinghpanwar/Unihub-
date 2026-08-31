const Notification = require('../models/Notification');
const User = require('../models/User');

// Find every active Administrative Officer (target for staff-facing workflows).
const findAdministrativeOfficers = async () =>
    User.find({ role: 'staff', staffPosition: 'Administrative Officer' }).select('_id name');

// Single-user notification (uses targetUser so delivery is scoped via
// GET /api/notifications/:role -> { targetRole, targetUser, ... }).
const notifyUser = async (userId, payload) => {
    if (!userId) return null;
    const user = await User.findById(userId).select('role');
    if (!user) return null;
    return Notification.create({
        title: payload.title,
        message: payload.message,
        targetRole: user.role,
        targetUser: userId,
        createdBy: payload.createdBy
    });
};

// Notify every Administrative Officer.
const notifyAdministrativeOfficers = async (payload) => {
    const officers = await findAdministrativeOfficers();
    const created = [];
    for (const officer of officers) {
        created.push(await notifyUser(officer._id, payload));
    }
    return created;
};

module.exports = { findAdministrativeOfficers, notifyUser, notifyAdministrativeOfficers };