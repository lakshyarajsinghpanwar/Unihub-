const mongoose = require('mongoose');

const aiConfigSchema = new mongoose.Schema({
    configKey: {
        type: String,
        required: true,
        unique: true,
        default: 'GLOBAL_AI_CONFIG'
    },
    isAiEnabled: {
        type: Boolean,
        default: true
    },
    provider: {
        type: String,
        enum: ['gemini', 'openai', 'local_hybrid'],
        default: 'local_hybrid'
    },
    modelName: {
        type: String,
        default: 'gemini-1.5-flash'
    },
    temperature: {
        type: Number,
        default: 0.2,
        min: 0,
        max: 1
    },
    maxTokens: {
        type: Number,
        default: 1024
    },
    isRagEnabled: {
        type: Boolean,
        default: true
    },
    isEducationalAssistantEnabled: {
        type: Boolean,
        default: true
    },
    isActionExecutionEnabled: {
        type: Boolean,
        default: true
    },
    isAttendanceAnalyticsEnabled: {
        type: Boolean,
        default: true
    },
    isComplaintAiEnabled: {
        type: Boolean,
        default: true
    },
    isCampusNavigationEnabled: {
        type: Boolean,
        default: true
    },
    requireConfirmationForActions: {
        type: Boolean,
        default: true
    },
    configuredAttendanceThreshold: {
        type: Number,
        default: 75
    },
    allowedRoles: [{
        type: String,
        enum: ['student', 'faculty', 'staff', 'admin'],
        default: ['student', 'faculty', 'staff', 'admin']
    }],
    blockedKeywords: [{
        type: String
    }],
    systemNotice: {
        type: String,
        default: ''
    },
    lastUpdatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('AiConfig', aiConfigSchema);
