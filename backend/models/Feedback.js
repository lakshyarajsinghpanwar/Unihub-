const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema({
    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    faculty: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    subject: {
        type: String,
        required: true
    },
    division: {
        type: String,
        required: true
    },
    semester: {
        type: Number,
        required: true
    },
    month: {
        type: String, // Format: MM-YYYY
        required: true
    },
    ratings: {
        teachingQuality: {
            clarity: { type: Number, required: true, min: 1, max: 5 },
            preparation: { type: Number, required: true, min: 1, max: 5 },
            participation: { type: Number, required: true, min: 1, max: 5 }
        },
        subjectUnderstanding: {
            support: { type: Number, required: true, min: 1, max: 5 },
            pace: { type: Number, required: true, min: 1, max: 5 }
        },
        interaction: {
            responsiveness: { type: Number, required: true, min: 1, max: 5 },
            environment: { type: Number, required: true, min: 1, max: 5 }
        },
        overall: { type: Number, required: true, min: 1, max: 5 }
    },
    remarks: {
        type: String,
        maxLength: 500
    },
    submittedAt: {
        type: Date,
        default: Date.now
    }
}, { timestamps: true });

// Enforce one feedback per student per faculty per subject per month
feedbackSchema.index({ student: 1, faculty: 1, subject: 1, month: 1 }, { unique: true });

module.exports = mongoose.model('Feedback', feedbackSchema);
