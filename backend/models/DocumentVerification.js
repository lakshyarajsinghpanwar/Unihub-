const mongoose = require('mongoose');

const DOCUMENT_TYPES = [
    'Admission Letter',
    '10th Marksheet',
    '12th Marksheet',
    'Transfer Certificate',
    'Identity Proof'
];

const documentVerificationSchema = mongoose.Schema({
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    ownerName: { type: String },
    ownerIdentifier: { type: String },
    ownerDepartment: { type: String },
    ownerPosition: { type: String },

    source: {
        type: String,
        enum: ['ao-registration', 'student-submission'],
        default: 'ao-registration'
    },
    documentType: { type: String },
    title: {
        type: String,
        required: [true, 'Document title is required']
    },
    description: { type: String },
    referenceNo: { type: String },
    fileUrl: { type: String },

    status: {
        type: String,
        enum: ['Pending', 'Verified', 'Rejected', 'Correction Required'],
        default: 'Pending'
    },

    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedByName: { type: String },
    reviewedAt: { type: Date },
    remarks: { type: String },
    rejectionReason: { type: String }
}, {
    timestamps: true
});

documentVerificationSchema.index({ status: 1, createdAt: -1 });
documentVerificationSchema.index({ owner: 1 });
documentVerificationSchema.index({ source: 1, documentType: 1 });

module.exports = mongoose.model('DocumentVerification', documentVerificationSchema);
module.exports.DOCUMENT_TYPES = DOCUMENT_TYPES;