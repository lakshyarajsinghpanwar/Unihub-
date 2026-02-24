const mongoose = require('mongoose');

const complaintSchema = mongoose.Schema({
    student: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'User'
    },
    category: {
        type: String,
        required: [true, 'Please select a category'],
        enum: ['Academic', 'Hostel', 'Mess', 'Infrastructure', 'Harassment', 'Other']
    },
    description: {
        type: String,
        required: [true, 'Please describe the issue']
    },
    priorityScore: {
        type: Number,
        default: 1 // 1: Low, 2: Medium, 3: High
    },
    status: {
        type: String,
        enum: ['Pending', 'In Progress', 'Resolved', 'Rejected'],
        default: 'Pending'
    },
    adminResponse: {
        type: String,
        default: ''
    },
    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User' // Staff or Faculty handling the complaint
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Complaint', complaintSchema);
