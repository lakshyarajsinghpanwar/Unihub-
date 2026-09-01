const mongoose = require('mongoose');

const safetyReportSchema = new mongoose.Schema({
    reportNumber: {
        type: String,
        unique: true,
        required: true
    },
    title: {
        type: String,
        required: [true, 'Please provide report title'],
        trim: true
    },
    hazardType: {
        type: String,
        required: [true, 'Please select hazard type'],
        enum: [
            'Fire Hazard / Extinguisher Defect',
            'Electrical Hazard / Exposed Wiring',
            'Blocked Emergency Exit',
            'Structural / Ceiling / Glass Damage',
            'Slip, Trip or Fall Hazard',
            'Chemical / Lab Spillage',
            'Broken Staircase / Railing',
            'Inadequate Lighting / Dark Zone',
            'Suspicious Condition',
            'Security Vulnerability',
            'Other Safety Hazard'
        ],
        default: 'Other Safety Hazard'
    },
    location: {
        type: String,
        required: [true, 'Please specify hazard location'],
        trim: true
    },
    locationDetails: {
        type: String,
        trim: true
    },
    severity: {
        type: String,
        enum: ['Low', 'Medium', 'High', 'Critical'],
        default: 'Medium'
    },
    description: {
        type: String,
        required: [true, 'Please describe the safety condition'],
        trim: true
    },
    recommendedAction: {
        type: String,
        trim: true
    },
    correctiveActionTaken: {
        type: String,
        trim: true
    },
    status: {
        type: String,
        enum: ['Reported', 'Inspection In Progress', 'Action Ordered', 'Resolved', 'False Alarm'],
        default: 'Reported'
    },
    reportedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    inspectionDate: {
        type: Date
    },
    resolvedAt: {
        type: Date
    },
    aiAnalysis: {
        suggestedPriority: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'] },
        aiHazardSummary: { type: String },
        recommendedImmediateAction: { type: String },
        evaluatedAt: { type: Date }
    },
    attachmentUrl: {
        type: String
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('SafetyReport', safetyReportSchema);
