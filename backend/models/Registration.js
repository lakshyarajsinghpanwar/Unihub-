const mongoose = require('mongoose');

const registrationSubjectSchema = new mongoose.Schema(
    {
        subjectCode: { type: String, required: true },
        subjectName: { type: String, required: true },
    },
    { _id: false }
);

const registrationSchema = mongoose.Schema(
    {
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: [true, 'Student is required'],
        },
        academicYear: {
            type: String,
            required: true,
        },
        program: { type: String },
        course: { type: String },
        department: { type: String },
        specialization: { type: String, default: 'Core' },
        year: { type: Number },
        semester: { type: Number, required: true },
        division: { type: String },
        subjects: [registrationSubjectSchema],
        status: {
            type: String,
            enum: ['submitted', 'approved', 'rejected'],
            default: 'submitted',
        },
        rejectionReason: { type: String },
        submittedAt: { type: Date, default: Date.now },
        reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        reviewedByName: { type: String },
        reviewedAt: { type: Date },
    },
    {
        timestamps: true,
    }
);

// Prevent accidental duplicate registrations for the same student + academic context.
// The semester is the academic context that would be enrolled for a given academic year.
registrationSchema.index(
    { student: 1, academicYear: 1, semester: 1 },
    { unique: true }
);

module.exports = mongoose.model('Registration', registrationSchema);
