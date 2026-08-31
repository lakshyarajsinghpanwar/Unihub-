const mongoose = require('mongoose');

const stopSchema = mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Stop name is required'],
        trim: true
    },
    order: {
        type: Number,
        required: [true, 'Stop order is required'],
        min: 0
    },
    departureTime: {
        type: String,
        trim: true
    }
}, {
    _id: true
});

const transportRouteSchema = mongoose.Schema({
    routeNumber: {
        type: String,
        required: [true, 'Please add a route number'],
        unique: true,
        trim: true,
        uppercase: true
    },
    routeName: {
        type: String,
        trim: true
    },
    origin: {
        type: String,
        required: [true, 'Please add an origin'],
        trim: true
    },
    destination: {
        type: String,
        required: [true, 'Please add a destination'],
        trim: true
    },
    stops: [stopSchema],
    assignedVehicle: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TransportVehicle'
    },
    assignedDriver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TransportDriver'
    },
    status: {
        type: String,
        enum: ['Active', 'Inactive'],
        default: 'Active'
    }
}, {
    timestamps: true
});

transportRouteSchema.index({ origin: 1, destination: 1, routeName: 1 });

module.exports = mongoose.model('TransportRoute', transportRouteSchema);