const mongoose = require('mongoose');

const profileRequestSchema = mongoose.Schema({
    requestId: {
        type: String,
        required: true,
        unique: true
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'User'
    },
    requesterName: {
        type: String,
        default: ''
    },
    requesterEmail: {
        type: String,
        default: ''
    },
    requesterRole: {
        type: String,
        default: ''
    },
    requesterPosition: {
        type: String,
        default: ''
    },
    department: {
        type: String,
        default: ''
    },
    correctionType: {
        type: String,
        enum: [
            'Personal Information',
            'Contact Information',
            'Academic Information',
            'Professional Information',
            'Identification Information',
            'Registration Information',
            'Other'
        ],
        default: 'Personal Information'
    },
    field: {
        type: String,
        required: [true, 'Field to correct is required']
    },
    currentValue: {
        type: String,
        default: ''
    },
    requestedValue: {
        type: String,
        required: [true, 'Requested correct value is required']
    },
    reason: {
        type: String,
        required: [true, 'Reason for correction is required']
    },
    additionalMessage: {
        type: String,
        default: ''
    },
    attachmentUrl: {
        type: String,
        default: ''
    },
    resolvedAuthorityRole: {
        type: String,
        default: 'admin'
    },
    resolvedAuthorityName: {
        type: String,
        default: 'Central Administration / Registrar'
    },
    status: {
        type: String,
        enum: [
            'SUBMITTED',
            'UNDER_REVIEW',
            'APPROVED',
            'REJECTED',
            'MORE_INFORMATION_REQUIRED',
            'RESOLVED'
        ],
        default: 'SUBMITTED'
    },
    reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    reviewerName: {
        type: String,
        default: ''
    },
    adminComment: {
        type: String,
        default: ''
    },
    reviewedAt: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('ProfileRequest', profileRequestSchema);

