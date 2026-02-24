const mongoose = require('mongoose');

const noteSchema = mongoose.Schema({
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
        type: String,
        required: [true, 'Please upload a file']
    },
    originalFileName: {
        type: String
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Note', noteSchema);
