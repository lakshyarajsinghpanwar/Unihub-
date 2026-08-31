const mongoose = require('mongoose');

const hostelBlockSchema = new mongoose.Schema({
    hostel: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Hostel',
        required: [true, 'Hostel reference is required']
    },
    name: {
        type: String,
        required: [true, 'Block name is required'],
        trim: true,
        maxlength: [50, 'Block name cannot exceed 50 characters']
    },
    code: {
        type: String,
        trim: true,
        uppercase: true,
        maxlength: [20, 'Block code cannot exceed 20 characters']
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

// A block name must be unique within its hostel
hostelBlockSchema.index({ hostel: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('HostelBlock', hostelBlockSchema);