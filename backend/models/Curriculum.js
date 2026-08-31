const mongoose = require('mongoose');

const curriculumSubjectSchema = new mongoose.Schema({
    subjectCode: {
        type: String,
        required: true,
        trim: true,
        uppercase: true
    },
    subjectName: {
        type: String,
        required: true,
        trim: true
    },
    credits: {
        type: Number,
        default: 0,
        min: 0
    },
    isTheory: {
        type: Boolean,
        default: true
    },
    isPractical: {
        type: Boolean,
        default: false
    },
    isLab: {
        type: Boolean,
        default: false
    },
    subjectType: {
        type: String,
        enum: ['Core', 'Elective', 'Lab', 'Practical', 'Project', 'Audit', 'Seminar'],
        default: 'Core'
    }
}, { _id: false });

const curriculumSchema = new mongoose.Schema({
    program: {
        type: String,
        required: true,
        trim: true
    },
    course: {
        type: String,
        required: true,
        trim: true
    },
    department: {
        type: String,
        required: true,
        trim: true
    },
    specialization: {
        type: String,
        default: 'Core',
        trim: true
    },
    year: {
        type: Number,
        required: true,
        min: 1,
        max: 4
    },
    semester: {
        type: Number,
        required: true,
        min: 1,
        max: 8
    },
    academicSession: {
        type: String,
        default: '2026-2027',
        trim: true
    },
    subjects: [curriculumSubjectSchema],
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

curriculumSchema.index(
    { program: 1, course: 1, department: 1, specialization: 1, year: 1, semester: 1 },
    { unique: true }
);

module.exports = mongoose.model('Curriculum', curriculumSchema);
