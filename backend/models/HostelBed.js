const mongoose = require('mongoose');

const hostelBedSchema = new mongoose.Schema({
    hostel: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Hostel',
        required: [true, 'Hostel reference is required']
    },
    block: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'HostelBlock',
        required: [true, 'Block reference is required']
    },
    floor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'HostelFloor',
        required: [true, 'Floor reference is required']
    },
    room: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'HostelRoom',
        required: [true, 'Room reference is required']
    },
    bedNumber: {
        type: String,
        required: [true, 'Bed number is required'],
        trim: true,
        maxlength: [20, 'Bed number cannot exceed 20 characters']
    },
    status: {
        type: String,
        enum: ['Available', 'Occupied', 'Inactive'],
        default: 'Available'
    },
    occupiedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    description: {
        type: String,
        trim: true,
        maxlength: [200, 'Description cannot exceed 200 characters']
    }
}, {
    timestamps: true
});

// Bed number must be unique within a room
hostelBedSchema.index({ room: 1, bedNumber: 1 }, { unique: true });

// Enforce one bed -> at most one currently-occupied student at the DB level:
// a bed can only have a single active (occupied) allocation
hostelBedSchema.index({ occupiedBy: 1, status: 1 }, {
    unique: true,
    partialFilterExpression: { status: 'Occupied' }
});

module.exports = mongoose.model('HostelBed', hostelBedSchema);