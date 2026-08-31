const mongoose = require('mongoose');

const hostelVisitorSchema = mongoose.Schema({
    visitorName: {
        type: String,
        required: [true, 'Please add visitor name'],
        trim: true
    },
    phone: {
        type: String,
        required: [true, 'Please add visitor phone'],
        trim: true
    },
    purpose: {
        type: String,
        required: [true, 'Please add purpose of visit'],
        trim: true
    },
    vehicleNo: {
        type: String,
        trim: true,
        default: ''
    },
    relation: {
        type: String,
        trim: true,
        default: ''
    },
    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    hostel: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Hostel'
    },
    floor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'HostelFloor'
    },
    roomNumber: {
        type: String,
        trim: true,
        default: ''
    },
    note: {
        type: String,
        default: ''
    },
    checkInTime: {
        type: Date,
        default: Date.now
    },
    checkOutTime: {
        type: Date
    },
    status: {
        type: String,
        enum: ['Checked In', 'Out'],
        default: 'Checked In'
    },
    enteredBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('HostelVisitor', hostelVisitorSchema);
