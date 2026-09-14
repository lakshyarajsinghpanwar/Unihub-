const mongoose = require('mongoose');

const backupRecordSchema = new mongoose.Schema(
    {
        filename: {
            type: String,
            required: true,
            unique: true
        },
        filepath: {
            type: String,
            required: true
        },
        type: {
            type: String,
            default: 'Full Database Snapshot'
        },
        sizeBytes: {
            type: Number,
            default: 0
        },
        collectionsCount: {
            type: Number,
            default: 0
        },
        documentsCount: {
            type: Number,
            default: 0
        },
        status: {
            type: String,
            enum: ['Completed', 'In Progress', 'Failed'],
            default: 'Completed'
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        createdByName: {
            type: String,
            default: 'IT Administrator'
        },
        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        }
    },
    { timestamps: true }
);

backupRecordSchema.index({ createdAt: -1 });

module.exports = mongoose.model('BackupRecord', backupRecordSchema);
