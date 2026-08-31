const mongoose = require('mongoose');

const aiAuditLogSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    userName: {
        type: String,
        required: true
    },
    role: {
        type: String,
        required: true,
        index: true
    },
    position: {
        type: String
    },
    department: {
        type: String
    },
    query: {
        type: String,
        required: true
    },
    intent: {
        type: String,
        enum: [
            'personal_data',
            'institutional_query',
            'educational_qa',
            'document_rag',
            'action_request',
            'action_execution',
            'analytics',
            'campus_navigation',
            'unauthorized_attempt',
            'general_help'
        ],
        default: 'general_help'
    },
    toolsRequested: [{
        type: String
    }],
    authorizationResult: {
        type: String,
        enum: ['ALLOWED', 'DENIED', 'PARTIAL', 'NOT_APPLICABLE'],
        default: 'ALLOWED'
    },
    denialReason: {
        type: String
    },
    toolsExecuted: [{
        toolName: String,
        status: { type: String, enum: ['SUCCESS', 'FAILED', 'VALIDATION_ERROR'] },
        executionTimeMs: Number
    }],
    actionConfirmed: {
        type: Boolean,
        default: false
    },
    actionType: {
        type: String
    },
    actionStatus: {
        type: String,
        enum: ['PREPARED', 'CONFIRMED', 'EXECUTED', 'CANCELLED', 'FAILED', 'NONE'],
        default: 'NONE'
    },
    sourcesUsed: [{
        type: String
    }],
    ragDocumentsCount: {
        type: Number,
        default: 0
    },
    tokensUsed: {
        type: Number,
        default: 0
    },
    latencyMs: {
        type: Number,
        default: 0
    },
    responseSummary: {
        type: String
    },
    ipAddress: {
        type: String
    }
}, {
    timestamps: true
});

aiAuditLogSchema.index({ createdAt: -1 });
aiAuditLogSchema.index({ authorizationResult: 1 });
aiAuditLogSchema.index({ role: 1, createdAt: -1 });

module.exports = mongoose.model('AiAuditLog', aiAuditLogSchema);
