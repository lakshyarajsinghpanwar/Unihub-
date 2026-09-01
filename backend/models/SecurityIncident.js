const mongoose = require('mongoose');

const securityIncidentSchema = new mongoose.Schema({
    incidentNumber: {
        type: String,
        unique: true,
        required: true
    },
    title: {
        type: String,
        required: [true, 'Please add an incident title'],
        trim: true
    },
    incidentType: {
        type: String,
        required: [true, 'Please select an incident type'],
        enum: [
            'Unauthorized Access',
            'Trespassing',
            'Theft / Burglary',
            'Vandalism / Property Damage',
            'Physical Altercation',
            'Harassment / Misconduct',
            'Traffic / Parking Violation',
            'Noise Disturbance',
            'Suspicious Activity',
            'Medical Emergency',
            'Fire Incident',
            'Other'
        ],
        default: 'Other'
    },
    incidentDate: {
        type: Date,
        required: [true, 'Please specify the incident date'],
        default: Date.now
    },
    incidentTime: {
        type: String,
        default: () => new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
    },
    location: {
        type: String,
        required: [true, 'Please specify the location']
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
        required: [true, 'Please provide a description of the incident'],
        trim: true
    },
    peopleInvolved: {
        type: String,
        trim: true
    },
    witnesses: {
        type: String,
        trim: true
    },
    immediateActionTaken: {
        type: String,
        trim: true
    },
    status: {
        type: String,
        enum: ['Reported', 'Under Investigation', 'Escalated', 'Resolved', 'Closed'],
        default: 'Reported'
    },
    resolutionNotes: {
        type: String,
        trim: true
    },
    reportedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    assignedOfficer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    timeline: [{
        action: { type: String, required: true },
        time: { type: Date, default: Date.now },
        officer: { type: String }
    }],
    attachmentUrl: {
        type: String
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('SecurityIncident', securityIncidentSchema);
