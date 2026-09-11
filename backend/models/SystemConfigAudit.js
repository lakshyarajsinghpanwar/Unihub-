const mongoose = require('mongoose');

const systemConfigAuditSchema = new mongoose.Schema(
    {
        changedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        changedByName: {
            type: String,
            default: 'Administrator'
        },
        changedByEmail: {
            type: String,
            default: ''
        },
        changedFields: [{
            field: { type: String, required: true },
            oldValue: { type: mongoose.Schema.Types.Mixed },
            newValue: { type: mongoose.Schema.Types.Mixed }
        }],
        ipAddress: {
            type: String,
            default: ''
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model('SystemConfigAudit', systemConfigAuditSchema);
