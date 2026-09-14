const mongoose = require('mongoose');

const resultEntrySchema = new mongoose.Schema({
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rollNumber: { type: String },
    studentName: { type: String },
    internalMarks: { type: Number, default: 0 },
    internalMax: { type: Number, default: 0 },
    examMarks: { type: Number, default: 0 },
    examMax: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    outOf: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    grade: { type: String },
    result: { type: String, enum: ['PASS', 'FAIL'], default: 'FAIL' },
    complete: { type: Boolean },
    remarks: { type: String }
}, { _id: false });

const resultSchema = mongoose.Schema({
    academicYear: { type: String, required: true },
    semester: { type: Number, required: true },
    department: { type: String, required: true },
    division: { type: String, required: true },
    subject: { type: String, required: true },
    subjectCode: { type: String },
    examination: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamSchedule', default: null },
    entries: [resultEntrySchema],
    status: {
        type: String,
        enum: ['prepared', 'under_review', 'finalized', 'published', 'archived', 'reopened'],
        default: 'prepared'
    },
    gradingScale: {
        type: String,
        default: 'Standard 10-point letter grading based on percentage (A+ ≥ 90, A ≥ 80, B+ ≥ 70, B ≥ 60, C ≥ 50, D ≥ 40, F < 40; pass at 40%).'
    },
    preparedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    preparedAt: { type: Date },
    finalizedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    finalizedAt: { type: Date },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    publishedAt: { type: Date },
    publicationNote: { type: String },
    archivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    archivedAt: { type: Date }
}, { timestamps: true });

// One result sheet per subject per class per academic period
resultSchema.index({ academicYear: 1, semester: 1, department: 1, division: 1, subject: 1 }, { unique: true });

module.exports = mongoose.model('Result', resultSchema);