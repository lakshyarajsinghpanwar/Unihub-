const mongoose = require('mongoose');

const courseAllocationSchema = new mongoose.Schema({
    academicYear: {
        type: String,
        required: [true, 'Academic year is required'],
        trim: true,
        default: '2026-2027'
    },
    program: {
        type: String,
        trim: true,
        default: 'UG'
    },
    course: {
        type: String,
        required: [true, 'Course is required'],
        trim: true,
        default: 'B.Tech'
    },
    department: {
        type: String,
        required: [true, 'Department is required'],
        trim: true
    },
    specialization: {
        type: String,
        default: 'Core',
        trim: true
    },
    year: {
        type: Number,
        default: 1
    },
    semester: {
        type: Number,
        required: [true, 'Semester is required'],
        min: 1,
        max: 8
    },
    subjectCode: {
        type: String,
        trim: true,
        uppercase: true,
        default: ''
    },
    subjectName: {
        type: String,
        required: [true, 'Subject name is required'],
        trim: true
    },
    subjectType: {
        type: String,
        enum: ['Theory', 'Lab'],
        default: 'Theory'
    },
    faculty: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    divisions: [{
        type: String,
        trim: true
    }],
    room: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Room',
        default: null
    },
    credits: {
        type: Number,
        default: 3
    },
    allocatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

courseAllocationSchema.index({ academicYear: 1, department: 1, semester: 1, subjectName: 1, subjectType: 1 }, { unique: true });

module.exports = mongoose.model('CourseAllocation', courseAllocationSchema);
