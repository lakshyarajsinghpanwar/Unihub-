const mongoose = require('mongoose');

const semesterSchema = new mongoose.Schema({
    name: { type: String, required: true }, // e.g. "Semester I" or "Semester II"
    startDate: { type: Date },
    endDate: { type: Date },
    status: {
        type: String,
        enum: ['Draft', 'Under Review', 'Approved', 'Published', 'Archived'],
        default: 'Draft'
    },
    submittedAt: { type: Date },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    rejectionReason: { type: String },
    changesRequested: { type: String },
    isArchived: { type: Boolean, default: false },
    archivedAt: { type: Date }
}, { _id: true });

const academicYearSchema = new mongoose.Schema({
    label: {
        type: String,
        required: [true, 'Academic year label is required'],
        unique: true
        // e.g. "2026-2027"
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: {
        type: String,
        enum: ['Not Started', 'Draft', 'Under Review', 'Published', 'Archived'],
        default: 'Not Started'
    },
    isActive: { type: Boolean, default: true },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    semesters: [semesterSchema],
    description: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('AcademicYear', academicYearSchema);

