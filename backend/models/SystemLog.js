const mongoose = require('mongoose');

const systemLogSchema = new mongoose.Schema(
    {
        timestamp: {
            type: Date,
            default: Date.now,
            index: true
        },
        level: {
            type: String,
            enum: ['INFO', 'WARNING', 'ERROR', 'CRITICAL'],
            default: 'INFO',
            index: true
        },
        module: {
            type: String,
            required: true,
            trim: true,
            index: true
        },
        message: {
            type: String,
            required: true,
            trim: true
        },
        status: {
            type: String,
            default: 'Success',
            trim: true
        },
        details: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },
        ipAddress: {
            type: String,
            default: ''
        },
        user: {
            userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            name: { type: String, default: '' },
            email: { type: String, default: '' },
            role: { type: String, default: '' }
        }
    },
    { timestamps: true }
);

systemLogSchema.index({ level: 1, timestamp: -1 });
systemLogSchema.index({ module: 1, timestamp: -1 });

module.exports = mongoose.model('SystemLog', systemLogSchema);
