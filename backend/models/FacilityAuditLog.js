const mongoose = require('mongoose');

const facilityAuditLogSchema = new mongoose.Schema({
    action: {
        type: String,
        required: true,
        enum: [
            'BUILDING_STRUCTURE_CREATED',
            'BUILDING_STRUCTURE_UPDATED',
            'BUILDING_STRUCTURE_REMOVED',
            'FLOORS_BULK_REMOVED',
            'ROOMS_BULK_REMOVED',
            'BUILDING_REMOVED',
            'FLOOR_REMOVED',
            'ROOM_REMOVED'
        ]
    },
    performedBy: {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        name: { type: String, default: 'System' },
        email: { type: String, default: '' },
        role: { type: String, default: '' },
        staffPosition: { type: String, default: '' }
    },
    building: {
        id: { type: mongoose.Schema.Types.ObjectId, ref: 'Building' },
        name: { type: String, default: '' },
        code: { type: String, default: '' }
    },
    summary: {
        type: String,
        required: true
    },
    floorsAffected: {
        type: Number,
        default: 0
    },
    roomsAffected: {
        type: Number,
        default: 0
    },
    details: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    status: {
        type: String,
        enum: ['SUCCESS', 'FAILED'],
        default: 'SUCCESS'
    },
    ipAddress: {
        type: String,
        default: ''
    },
    userAgent: {
        type: String,
        default: ''
    }
}, {
    timestamps: true
});

facilityAuditLogSchema.index({ createdAt: -1 });
facilityAuditLogSchema.index({ action: 1, createdAt: -1 });
facilityAuditLogSchema.index({ 'performedBy.userId': 1, createdAt: -1 });
facilityAuditLogSchema.index({ 'building.id': 1 });

module.exports = mongoose.model('FacilityAuditLog', facilityAuditLogSchema);
