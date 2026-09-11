const mongoose = require('mongoose');

const userAuditLogSchema = new mongoose.Schema(
    {
        actor: {
            userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            name: { type: String, default: 'Administrator' },
            email: { type: String, default: '' },
            role: { type: String, default: 'admin' },
            adminRole: { type: String, default: '' }
        },
        targetUser: {
            userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
            name: { type: String, default: '' },
            email: { type: String, default: '' },
            role: { type: String, default: 'student' }
        },
        action: {
            type: String,
            enum: ['USER_REGISTERED', 'USER_UPDATED', 'USER_DELETED', 'STATUS_CHANGED', 'ROLE_PERMISSIONS_CHANGED'],
            required: true
        },
        changedFields: [{
            field: { type: String, required: true },
            oldValue: { type: mongoose.Schema.Types.Mixed },
            newValue: { type: mongoose.Schema.Types.Mixed }
        }],
        ipAddress: {
            type: String,
            default: ''
        },
        timestamp: {
            type: Date,
            default: Date.now
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model('UserAuditLog', userAuditLogSchema);
