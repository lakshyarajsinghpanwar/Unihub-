const mongoose = require('mongoose');

const hostelRoomSchema = new mongoose.Schema({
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
    roomNumber: {
        type: String,
        required: [true, 'Room number is required'],
        trim: true,
        uppercase: true,
        maxlength: [20, 'Room number cannot exceed 20 characters']
    },
    capacity: {
        type: Number,
        required: [true, 'Room capacity (number of beds) is required'],
        min: [1, 'A room must have at least 1 bed']
    },
    roomType: {
        type: String,
        enum: ['Dormitory', 'Shared', 'Single', 'Other'],
        default: 'Shared'
    },
    description: {
        type: String,
        trim: true,
        maxlength: [300, 'Description cannot exceed 300 characters']
    },
    status: {
        type: String,
        enum: ['Active', 'Inactive', 'Maintenance'],
        default: 'Active'
    }
}, {
    timestamps: true
});

// Room number must be unique within a floor
hostelRoomSchema.index({ floor: 1, roomNumber: 1 }, { unique: true });

module.exports = mongoose.model('HostelRoom', hostelRoomSchema);