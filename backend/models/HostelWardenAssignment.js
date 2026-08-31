const mongoose = require('mongoose');

const hostelWardenAssignmentSchema = new mongoose.Schema({
    warden: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Warden (staff) reference is required']
    },
    hostel: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Hostel',
        required: [true, 'Hostel reference is required']
    },
    floor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'HostelFloor',
        required: [true, 'Floor reference is required']
    },
    status: {
        type: String,
        enum: ['Active', 'Inactive'],
        default: 'Active'
    },
    assignedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    note: {
        type: String,
        default: ''
    }
}, {
    timestamps: true
});

// A warden can be assigned to a specific floor only once
hostelWardenAssignmentSchema.index({ warden: 1, floor: 1 }, { unique: true });

// Enforce at most one active assignment per warden-floor
hostelWardenAssignmentSchema.index({ warden: 1, floor: 1, status: 1 }, {
    unique: true,
    partialFilterExpression: { status: 'Active' }
});

module.exports = mongoose.model('HostelWardenAssignment', hostelWardenAssignmentSchema);