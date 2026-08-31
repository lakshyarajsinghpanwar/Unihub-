const mongoose = require('mongoose');

// Student hostel leave / outpass request, managed by the Hostel Warden
// responsible for the student's assigned floor. Statuses follow the full
// lifecycle: Pending -> Approved -> Completed, with Rejected/Cancelled terminal
// states. The single workflow is shared by warden and student views.
const hostelLeaveSchema = mongoose.Schema({
    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    studentName: {
        type: String,
        required: true
    },
    enrollmentNo: {
        type: String,
        required: true
    },
    department: {
        type: String
    },
    // Hostel context (denormalized from the active allocation at request time)
    hostel: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Hostel',
        required: true
    },
    hostelName: {
        type: String
    },
    floor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'HostelFloor'
    },
    floorNumber: {
        type: Number
    },
    roomNumber: {
        type: String
    },
    bedNumber: {
        type: String
    },
    type: {
        type: String,
        enum: ['Leave', 'Outpass'],
        default: 'Leave'
    },
    fromDate: {
        type: Date,
        required: true
    },
    toDate: {
        type: Date,
        required: true
    },
    reason: {
        type: String,
        required: true
    },
    destination: {
        type: String,
        default: ''
    },
    contactNumber: {
        type: String,
        default: ''
    },
    status: {
        type: String,
        enum: ['Pending', 'Approved', 'Rejected', 'Cancelled', 'Completed'],
        default: 'Pending'
    },
    decisionNote: {
        type: String,
        default: ''
    },
    decidedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    decidedAt: {
        type: Date
    },
    completedAt: {
        type: Date
    }
}, {
    timestamps: true
});

hostelLeaveSchema.index({ student: 1, status: 1 });
hostelLeaveSchema.index({ floor: 1, status: 1 });

module.exports = mongoose.model('HostelLeave', hostelLeaveSchema);