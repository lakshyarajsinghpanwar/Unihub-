const mongoose = require('mongoose');

const hostelAllocationSchema = mongoose.Schema({
    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    hostel: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Hostel'
    },
    block: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'HostelBlock'
    },
    floor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'HostelFloor'
    },
    room: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'HostelRoom'
    },
    bed: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'HostelBed'
    },
    // Denormalized convenience labels (searched/displayed; hierarchy governed by refs)
    hostelName: {
        type: String,
        trim: true
    },
    blockName: {
        type: String,
        trim: true
    },
    floorNumber: {
        type: Number
    },
    roomNumber: {
        type: String,
        trim: true
    },
    bedNumber: {
        type: String,
        trim: true
    },
    action: {
        type: String,
        enum: ['Allocate', 'Reallocate', 'Release', 'CheckIn', 'CheckOut'],
        required: true
    },
    previousRoom: {
        type: String,
        trim: true,
        default: ''
    },
    status: {
        type: String,
        enum: ['Allocated', 'Released', 'Active'],
        default: 'Active'
    },
    // Whether this record represents the student's CURRENT active residency
    isActive: {
        type: Boolean,
        default: false
    },
    performedBy: {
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

// A student can have at most ONE current active residency
hostelAllocationSchema.index({ student: 1 }, {
    unique: true,
    partialFilterExpression: { isActive: true }
});

// A bed can be held by at most ONE current active residency
hostelAllocationSchema.index({ bed: 1 }, {
    unique: true,
    partialFilterExpression: { isActive: true }
});

module.exports = mongoose.model('HostelAllocation', hostelAllocationSchema);