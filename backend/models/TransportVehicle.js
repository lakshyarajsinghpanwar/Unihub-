const mongoose = require('mongoose');

const transportVehicleSchema = mongoose.Schema({
    // Auto-generated business key, e.g. "VH-0001"
    vehicleId: {
        type: String,
        unique: true,
        trim: true
    },
    registrationNumber: {
        type: String,
        required: [true, 'Please add a registration number'],
        unique: true,
        trim: true,
        uppercase: true
    },
    type: {
        type: String,
        enum: ['Bus', 'Mini Bus', 'Van', 'Car', 'Utility Vehicle'],
        required: [true, 'Please select a vehicle type']
    },
    modelName: {
        type: String,
        trim: true
    },
    seatingCapacity: {
        type: Number,
        min: 1
    },
    status: {
        type: String,
        enum: ['Active', 'In Maintenance', 'Inactive', 'Retired'],
        default: 'Active'
    },
    assignedRoute: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TransportRoute'
    },
    assignedDriver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TransportDriver'
    },
    purchaseDate: {
        type: Date
    },
    insuranceExpiry: {
        type: Date
    },
    fitnessExpiry: {
        type: Date
    },
    permitExpiry: {
        type: Date
    },
    notes: {
        type: String,
        default: ''
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('TransportVehicle', transportVehicleSchema);