const mongoose = require('mongoose');

const hostelSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Please provide a hostel name'],
        trim: true,
        unique: true,
        maxlength: [100, 'Hostel name cannot exceed 100 characters']
    },
    code: {
        type: String,
        required: [true, 'Please provide a unique hostel code'],
        unique: true,
        uppercase: true,
        trim: true,
        maxlength: [20, 'Hostel code cannot exceed 20 characters']
    },
    gender: {
        type: String,
        enum: ['Boys Hostel', 'Girls Hostel', 'Co-ed Hostel'],
        default: 'Boys Hostel'
    },
    capacity: {
        type: Number,
        default: 0,
        min: [0, 'Capacity cannot be negative']
    },
    status: {
        type: String,
        enum: ['Active', 'Inactive'],
        default: 'Active'
    },
    locationArea: {
        type: String,
        trim: true,
        default: 'Main Campus',
        maxlength: [150, 'Location area cannot exceed 150 characters']
    },
    description: {
        type: String,
        trim: true,
        maxlength: [500, 'Description cannot exceed 500 characters']
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Hostel', hostelSchema);