const mongoose = require('mongoose');

const hostelAuditLogSchema = new mongoose.Schema({
    action: {
        type: String,
        required: true,
        enum: [
            'DELETE_ROOM',
            'DELETE_BED',
            'DELETE_FLOOR',
            'DELETE_BLOCK',
            'DELETE_HOSTEL',
            'BULK_DELETE_HOSTEL_BEDS',
            'BULK_DELETE_INFRASTRUCTURE'
        ]
    },
    performedBy: {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        name: { type: String, required: true },
        email: { type: String, required: true },
        role: { type: String, required: true },
        staffPosition: { type: String }
    },
    targetType: {
        type: String,
        required: true,
        enum: ['Room', 'Bed', 'Floor', 'Block', 'Hostel', 'All_Infrastructure']
    },
    targetId: { type: String },
    targetName: { type: String },
    summary: { type: String, required: true },
    deletedCounts: {
        hostels: { type: Number, default: 0 },
        blocks: { type: Number, default: 0 },
        floors: { type: Number, default: 0 },
        rooms: { type: Number, default: 0 },
        beds: { type: Number, default: 0 },
        menus: { type: Number, default: 0 },
        wardenAssignments: { type: Number, default: 0 }
    },
    ipAddress: { type: String },
    userAgent: { type: String }
}, {
    timestamps: true
});

hostelAuditLogSchema.index({ createdAt: -1 });
hostelAuditLogSchema.index({ action: 1, createdAt: -1 });
hostelAuditLogSchema.index({ 'performedBy.userId': 1, createdAt: -1 });

module.exports = mongoose.model('HostelAuditLog', hostelAuditLogSchema);
