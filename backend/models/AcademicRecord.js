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
    labManualStatus: {
        type: String,
        enum: ['Checked', 'Unchecked', 'N/A'],
        default: 'Unchecked'
    }
}, {
    timestamps: true
});

// Unique record per student per subject per semester
academicRecordSchema.index({ student: 1, subject: 1, semester: 1 }, { unique: true });

module.exports = mongoose.model('AcademicRecord', academicRecordSchema);
