const mongoose = require('mongoose');

const submissionSchema = mongoose.Schema({
    assignment: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'Assignment'
    },
    student: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'User'
    },
    fileUrl: {
        type: String,
        default: null
    },
    originalFileName: {
        type: String
    },
    submittedAt: {
        type: Date,
        default: Date.now
    },
    marks: {
        type: Number,
        default: null
    },
    remarks: {
        type: String
    },
    status: {
        type: String,
        enum: ['submitted', 'evaluated'],
        default: 'submitted'
    }
}, {
    timestamps: true
});

// Ensure a student can only submit once per assignment
submissionSchema.index({ assignment: 1, student: 1 }, { unique: true });

module.exports = mongoose.model('Submission', submissionSchema);
