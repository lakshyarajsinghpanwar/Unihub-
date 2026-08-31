const mongoose = require('mongoose');

const buildingSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Please provide a building name'],
        trim: true,
        maxlength: [100, 'Building name cannot exceed 100 characters']
    },
    code: {
        type: String,
        required: [true, 'Please provide a unique building code'],
        unique: true,
        uppercase: true,
        trim: true,
        maxlength: [20, 'Building code cannot exceed 20 characters']
    },
    numberOfFloors: {
        type: Number,
        default: 1,
        min: [1, 'A building must have at least 1 floor']
    },
    locationArea: {
        type: String,
        trim: true,
        default: 'Main Campus',
        maxlength: [150, 'Location area cannot exceed 150 characters']
    },
    status: {
        type: String,
        enum: ['Active', 'Inactive', 'Maintenance'],
        default: 'Active'
    },
    description: {
        type: String,
        trim: true,
        maxlength: [500, 'Description cannot exceed 500 characters']
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Building', buildingSchema);
