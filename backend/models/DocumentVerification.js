const mongoose = require('mongoose');

const DOCUMENT_TYPES = [
    'Admission Letter',
    '10th Marksheet',
    '12th Marksheet',
    'Transfer Certificate',
    'Character Certificate',
    'Migration Certificate',
    'Government Identity Document',
    'Passport-size Photograph',
    'Degree Certificate',
    'Experience Certificate',
    'Appointment Letter',
    'Identity Proof',
    'Other Institution Document'
];

const documentVersionSchema = new mongoose.Schema({
    versionNumber: { type: Number, required: true },
    fileUrl: { type: String, required: true },
    fileName: { type: String },
    fileSize: { type: Number },
    mimeType: { type: String },
    uploadedAt: { type: Date, default: Date.now },
    status: { type: String, default: 'Uploaded' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedByName: { type: String },
    reviewedAt: { type: Date },
    rejectionReason: { type: String },
    remarks: { type: String }
}, { _id: true });

const auditTrailSchema = new mongoose.Schema({
    action: {
        type: String,
        enum: ['CREATED', 'UPLOADED', 'RESUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'DEADLINE_EXPIRED', 'CORRECTION_REQUESTED', 'AI_ANALYZED'],
        required: true
    },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    performedByName: { type: String },
    performedByRole: { type: String },
    timestamp: { type: Date, default: Date.now },
    previousStatus: { type: String },
    newStatus: { type: String },
    notes: { type: String }
}, { _id: true });

const aiAdvisorySchema = new mongoose.Schema({
    analyzedAt: { type: Date, default: Date.now },
    extractedTextSnippet: { type: String },
    detectedName: { type: String },
    detectedDob: { type: String },
    nameMatchScore: { type: Number }, // 0 to 100
    isNameMatched: { type: Boolean },
    isReadable: { type: Boolean, default: true },
    flags: [{ type: String }], // e.g. "Possible name mismatch", "Low resolution", "Incomplete document"
    summary: { type: String },
    recommendation: { type: String, default: 'Human Verification Required' }
}, { _id: false });

const documentVerificationSchema = mongoose.Schema({
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ownerName: { type: String },
    ownerIdentifier: { type: String },
    ownerDepartment: { type: String },
    ownerPosition: { type: String },
    ownerRole: { type: String, enum: ['student', 'faculty', 'staff', 'admin'], default: 'student' },

    requirement: { type: mongoose.Schema.Types.ObjectId, ref: 'DocumentRequirement' },
    documentCode: { type: String },
    documentType: { type: String, required: true },
    title: { type: String, required: [true, 'Document title is required'] },
    description: { type: String },
    referenceNo: { type: String },
    
    fileUrl: { type: String },
    fileName: { type: String },
    fileSize: { type: Number },
    mimeType: { type: String },

    source: {
        type: String,
        enum: ['ao-registration', 'student-submission', 'staff-submission', 'system-generated'],
        default: 'student-submission'
    },

    status: {
        type: String,
        enum: [
            // Standard / New Workflow States
            'PENDING_UPLOAD',
            'UPLOADED',
            'UNDER_REVIEW',
            'APPROVED',
            'REJECTED',
            'RESUBMITTED',
            'OVERDUE',
            // Legacy States for backward compatibility
            'Pending',
            'Verified',
            'Correction Required'
        ],
        default: 'PENDING_UPLOAD'
    },

    submissionDate: { type: Date },
    verificationDate: { type: Date },

    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedByName: { type: String },
    reviewedByRole: { type: String },
    reviewedAt: { type: Date },
    remarks: { type: String },
    rejectionReason: { type: String },
    rejectedAt: { type: Date },
    correctionDeadline: { type: Date },
    resubmissionCount: { type: Number, default: 0 },

    versionHistory: [documentVersionSchema],
    aiMetadata: aiAdvisorySchema,
    auditTrail: [auditTrailSchema]
}, {
    timestamps: true
});

documentVerificationSchema.index({ status: 1, createdAt: -1 });
documentVerificationSchema.index({ owner: 1, documentType: 1 });
documentVerificationSchema.index({ owner: 1, status: 1 });
documentVerificationSchema.index({ correctionDeadline: 1, status: 1 });

module.exports = mongoose.model('DocumentVerification', documentVerificationSchema);
module.exports.DOCUMENT_TYPES = DOCUMENT_TYPES;