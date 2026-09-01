const mongoose = require('mongoose');

const securityAlertSchema = new mongoose.Schema({
    alertCode: {
        type: String,
        unique: true,
        required: true
    },
    title: {
        type: String,
        required: [true, 'Please add an alert title'],
        trim: true
    },
    message: {
        type: String,
        required: [true, 'Please add alert message details'],
        trim: true
    },
    severity: {
        type: String,
        enum: ['Informational', 'Low', 'Medium', 'High', 'Critical'],
        default: 'Medium'
    },
    category: {
        type: String,
        enum: [
            'General Security',
            'Emergency Lockdown',
            'Weather Warning',
            'Traffic & Gate Closure',
            'Safety Advisory',
            'Hostel Alert',
            'Evacuation Notice',
            'Suspicious Person / Vehicle',
            'Other'
        ],
        default: 'General Security'
    },
    affectedLocation: {
        type: String,
        required: [true, 'Please specify affected location'],
        default: 'Entire Campus'
    },
    targetAudience: {
        type: String,
        enum: ['All Campus', 'Security Team', 'Hostel Residents', 'Staff Only', 'Students Only'],
        default: 'All Campus'
    },
    status: {
        type: String,
        enum: ['Active', 'Acknowledged', 'Resolved', 'Expired'],
        default: 'Active'
    },
    expiresAt: {
        type: Date
    },
    resolutionNotes: {
        type: String,
        trim: true
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    resolvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('SecurityAlert', securityAlertSchema);
