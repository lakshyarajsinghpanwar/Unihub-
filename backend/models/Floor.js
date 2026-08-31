const mongoose = require('mongoose');

const floorSchema = new mongoose.Schema({
    building: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Building',
        required: [true, 'Building reference is required']
    },
    floorNumber: {
        type: Number,
        required: [true, 'Floor number is required'],
        default: 0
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
        enum: ['Active', 'Inactive', 'Maintenance'],
        default: 'Active'
    }
}, {
    timestamps: true
});

// Composite unique constraint: Each building cannot have duplicate floor numbers
floorSchema.index({ building: 1, floorNumber: 1 }, { unique: true });

module.exports = mongoose.model('Floor', floorSchema);
