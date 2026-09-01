const mongoose = require('mongoose');

const aiMemorySchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    userRole: {
        type: String,
        required: true,
        enum: ['student', 'faculty', 'staff', 'admin']
    },
    category: {
        type: String,
        enum: [
            'INTERACTION_STYLE',     // e.g. "prefers concise answers", "prefers step-by-step"
            'WORKFLOW_PREFERENCE',   // e.g. "default notification audience: CSE Semester 3"
            'FREQUENT_DESTINATION',  // e.g. "frequently navigates to Central Library"
            'OPERATIONAL_SHORTCUT'   // e.g. "preferred calendar category: Examination"
        ],
        required: true,
        default: 'INTERACTION_STYLE'
    },
    preferenceKey: {
        type: String,
        required: true,
        trim: true
    },
    preferenceValue: {
        type: mongoose.Schema.Types.Mixed,
        required: true
    },
    confidence: {
        type: Number,
        default: 1.0,
        min: 0,
        max: 1.0
    },
    source: {
        type: String,
        enum: ['USER_EXPLICIT', 'REPEATED_CONFIRMATION', 'SYSTEM_INFERRED'],
        default: 'USER_EXPLICIT'
    },
    isSensitive: {
        type: Boolean,
        default: false // Strictly false; passwords, secrets or PII are NEVER stored
    },
    version: {
        type: Number,
        default: 1
    },
    lastUsedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

aiMemorySchema.index({ userId: 1, preferenceKey: 1 }, { unique: true });

module.exports = mongoose.model('AiMemory', aiMemorySchema);
