const mongoose = require('mongoose');

const hostelFloorSchema = new mongoose.Schema({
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
    floorNumber: {
        type: Number,
        required: [true, 'Floor number is required'],
        min: [0, 'Floor number cannot be negative']
    },
    floorName: {
        type: String,
        required: [true, 'Floor name is required'],
        trim: true,
        maxlength: [50, 'Floor name cannot exceed 50 characters']
    },
    description: {
        type: String,
        trim: true,
        maxlength: [300, 'Description cannot exceed 300 characters']
    },
    status: {
        type: String,
        enum: ['Active', 'Inactive'],
        default: 'Active'
    }
}, {
    timestamps: true
});

// A floor number must be unique within a block
hostelFloorSchema.index({ block: 1, floorNumber: 1 }, { unique: true });

module.exports = mongoose.model('HostelFloor', hostelFloorSchema);