const Notification = require('../models/Notification');
const User = require('../models/User');

// Find every active Administrative Officer
const findAdministrativeOfficers = async () =>
    User.find({ role: 'staff', staffPosition: 'Administrative Officer' }).select('_id name');

// Find every active Registrar
const findRegistrars = async () =>
    User.find({ role: 'staff', staffPosition: 'Registrar' }).select('_id name');

// Find active Super Admins / Admins
const findAdmins = async () =>
    User.find({ role: 'admin' }).select('_id name');

// Single-user notification (uses targetUser so delivery is strictly scoped)
const notifyUser = async (userId, payload) => {
    if (!userId) return null;
    const user = await User.findById(userId).select('role staffPosition');
    if (!user) return null;
    return Notification.create({
        title: payload.title,
        message: payload.message,
        targetRole: user.role,
        targetUser: userId,
        source: payload.source || 'system',
        actionUrl: payload.actionUrl,
        actionLabel: payload.actionLabel,
        targetType: payload.targetType,
        targetId: payload.targetId,
        createdBy: payload.createdBy
    });
};

// Notify every Administrative Officer
const notifyAdministrativeOfficers = async (payload) => {
    const officers = await findAdministrativeOfficers();
    const created = [];
    for (const officer of officers) {
        created.push(await notifyUser(officer._id, payload));
    }
    return created;
};

// Notify every Registrar
const notifyRegistrars = async (payload) => {
    const registrars = await findRegistrars();
    const created = [];
    for (const registrar of registrars) {
        created.push(await notifyUser(registrar._id, {
            ...payload,
            source: 'academic'
        }));
    }
    return created;
};

// Notify all Admins
const notifyAdmins = async (payload) => {
    const admins = await findAdmins();
    const created = [];
    for (const admin of admins) {
        created.push(await notifyUser(admin._id, {
            ...payload,
            source: 'admin'
        }));
    }
    return created;
};

module.exports = {
    findAdministrativeOfficers,
    findRegistrars,
    findAdmins,
    notifyUser,
    notifyAdministrativeOfficers,
    notifyRegistrars,
    notifyAdmins
};