const mongoose = require('mongoose');

const academicRecordSchema = mongoose.Schema({
    student: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'User'
    },
    subject: {
        type: String,
        required: [true, 'Please add a subject']
    },
    division: {
        type: String,
        required: [true, 'Please add a division']
    },
    semester: {
        type: Number,
        required: [true, 'Please add a semester']
    },
    department: {
        type: String,
        required: [true, 'Please add a department']
    },
    midSemMarks: {
        type: Number,
        default: null
    },
    midSemMaxMarks: {
        type: Number,
        default: 25
    },
    examMarks: {
        type: Number,
        default: null
    },
    examMaxMarks: {
        type: Number,
        default: null
    },
    labManualStatus: {
        type: String,
        enum: ['Checked', 'Unchecked', 'N/A'],
        default: 'Unchecked'
    },
    // Marks-correction lifecycle (Officer requests → Faculty resubmits → Officer verifies)
    correctionStatus: {
        type: String,
        enum: ['none', 'requested', 'resubmitted', 'resolved'],
        default: 'none'
    },
    correctionReason: { type: String },
    correctionRequestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    correctionRequestedAt: { type: Date },
    correctionResolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    correctionResolvedAt: { type: Date },
    correctionHistory: [{
        status: { type: String },
        note: { type: String },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        at: { type: Date, default: Date.now }
    }]
}, {
    timestamps: true
});

// Unique record per student per subject per semester
academicRecordSchema.index({ student: 1, subject: 1, semester: 1 }, { unique: true });

module.exports = mongoose.model('AcademicRecord', academicRecordSchema);
