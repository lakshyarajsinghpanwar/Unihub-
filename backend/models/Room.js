const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
    roomNumber: {
        type: String,
        required: [true, 'Room number/code is required'],
        trim: true,
        uppercase: true,
        maxlength: [50, 'Room number cannot exceed 50 characters']
    },
    building: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Building',
        required: [true, 'Building reference is required']
    },
    floor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Floor',
        required: [true, 'Floor reference is required']
    },
    roomType: {
        type: String,
        enum: ['Classroom', 'Laboratory', 'Seminar Hall', 'Auditorium', 'Office', 'Conference Room', 'Other'],
        default: 'Classroom',
        required: true
    },
    capacity: {
        type: Number,
        required: [true, 'Room capacity is required'],
        default: 72,
        min: [1, 'Capacity must be at least 1']
    },
    status: {
        type: String,
        enum: ['Active', 'Inactive', 'Maintenance'],
        default: 'Active'
    },
    department: {
        type: String,
        trim: true,
        default: '',
        maxlength: [100, 'Department metadata cannot exceed 100 characters']
    },
    facilities: {
        type: [String],
        default: []
    },
    description: {
        type: String,
        trim: true,
        maxlength: [500, 'Description cannot exceed 500 characters']
    }
}, {
    timestamps: true
});

// Composite unique constraint: Room number must be unique within the same building
roomSchema.index({ building: 1, roomNumber: 1 }, { unique: true });

module.exports = mongoose.model('Room', roomSchema);
