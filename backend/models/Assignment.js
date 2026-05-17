const mongoose = require('mongoose');

const assignmentSchema = mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Please add a title']
    },
    description: {
        type: String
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
    faculty: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'User'
    },
    fileUrl: {
        type: String
    },
    originalFileName: {
        type: String
    },
    maxMarks: {
        type: Number,
        required: true,
        default: 100
    },
    deadline: {
        type: Date,
        required: [true, 'Please add a deadline']
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Assignment', assignmentSchema);
