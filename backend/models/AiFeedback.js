const mongoose = require('mongoose');

const aiFeedbackSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    userRole: {
        type: String,
        required: true
    },
    module: {
        type: String,
        enum: [
            'COMPLAINT_TRIAGE',
            'TIMETABLE_PROPOSAL',
            'LOCATION_VERIFICATION',
            'NOTIFICATION_DRAFT',
            'DOCUMENT_OCR',
            'ATTENDANCE_RECOMMENDATION',
            'GENERAL_QA'
        ],
        required: true,
        index: true
    },
    actionType: {
        type: String,
        required: true
    },
    signal: {
        type: String,
        enum: ['ACCEPTED', 'OVERRIDDEN', 'REJECTED', 'EDITED'],
        required: true,
        index: true
    },
    aiSuggestion: {
        type: mongoose.Schema.Types.Mixed
    },
    userSelected: {
        type: mongoose.Schema.Types.Mixed
    },
    feedbackNote: {
        type: String,
        trim: true
    },
    meta: {
        type: mongoose.Schema.Types.Mixed
    }
}, {
    timestamps: true
});

aiFeedbackSchema.index({ module: 1, signal: 1, createdAt: -1 });

module.exports = mongoose.model('AiFeedback', aiFeedbackSchema);
