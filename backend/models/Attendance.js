const mongoose = require('mongoose');

const attendanceSchema = mongoose.Schema({
    faculty: {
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
    date: {
        type: Date,
        required: [true, 'Please add a date']
    },
    slotNumber: {
        type: Number,
        required: [true, 'Please add a slot number'],
        min: 1,
        max: 6
    },
    slotEnd: {
        type: Number,
        min: 1,
        max: 6
    },
    isLab: {
        type: Boolean,
        default: false
    },
    records: [{
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        rollNumber: {
            type: Number,
            required: true
        },
        status: {
            type: String,
            enum: ['Present', 'Absent'],
            required: true
        }
    }],
    semester: {
        type: Number,
        required: true
    },
    lastEditedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// To ensure only one attendance record exists for the same date, division, subject, and slot
attendanceSchema.index({ date: 1, division: 1, subject: 1, slotNumber: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
