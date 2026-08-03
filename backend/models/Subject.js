const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema({
    program: {
        type: String,
        required: true,
        enum: ['UG', 'PG', 'Doctoral Programs', 'Diploma']
    },
    course: {
        type: String,
        required: true
    },
    department: {
        type: String,
        required: true
    },
    specialization: {
        type: String,
        default: 'Core'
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
    subjectName: {
        type: String,
        required: true
    },
    subjectCode: {
        type: String,
        required: true
    },
    credits: {
        type: Number,
        default: 0,
        min: 0
    },
    isTheory: {
        type: Boolean,
        default: false
    },
    isPractical: {
        type: Boolean,
        default: false
    },
    isLab: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

// Compound index to ensure no duplicate subject codes exist for the same exact criteria, and optimize queries
subjectSchema.index({ program: 1, course: 1, department: 1, specialization: 1, year: 1, semester: 1, subjectCode: 1 }, { unique: true });

const Subject = mongoose.model('Subject', subjectSchema);
module.exports = Subject;
