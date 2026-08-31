const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Course name is required'],
        trim: true
    },
    code: {
        type: String,
        trim: true,
        uppercase: true
    },
    program: {
        type: String,
        required: [true, 'Associated program is required'],
        trim: true
    },
    durationYears: {
        type: Number,
        default: 4,
        min: 1,
        max: 6
    },
    totalSemesters: {
        type: Number,
        default: 8,
        min: 1,
        max: 12
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

courseSchema.index({ program: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Course', courseSchema);
