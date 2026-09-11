const mongoose = require('mongoose');

const semesterSchema = new mongoose.Schema({
    name: { type: String, required: true }, // e.g. "Semester I" or "Semester II"
    department: { type: String, default: null }, // null = university-wide, or specific department
    program: { type: String, default: 'UG' },
    course: { type: String, default: 'B.Tech' },
    startDate: { type: Date },
    endDate: { type: Date },
    status: {
        type: String,
        enum: ['Draft', 'Under Review', 'Approved', 'Published', 'Archived', 'Changes-Requested', 'Rejected'],
        default: 'Draft'
    },
    version: { type: Number, default: 1 },
    isActive: { type: Boolean, default: false },
    submittedAt: { type: Date },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    submittedByName: { type: String },
    reviewedAt: { type: Date },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedByName: { type: String },
    approvedAt: { type: Date },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedByName: { type: String },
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

