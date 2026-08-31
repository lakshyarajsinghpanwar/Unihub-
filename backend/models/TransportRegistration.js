const mongoose = require('mongoose');

const transportRegistrationSchema = mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Please add a user']
    },
    route: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TransportRoute',
        required: [true, 'Please select a route']
    },
    stop: {
        type: String,
        trim: true
    },
    vehicle: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TransportVehicle'
    },
    pickupTime: {
        type: String,
        trim: true
    },
    academicYear: {
        type: String,
        trim: true
    },
    status: {
        type: String,
        enum: ['Pending', 'Approved', 'Rejected', 'Active', 'Cancelled'],
        default: 'Pending'
    },
    requestedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    reviewNote: {
        type: String,
        default: ''
    }
}, {
    timestamps: true
});

// A user may hold at most one unresolved registration on the same route
transportRegistrationSchema.index({ user: 1, route: 1 }, {
    unique: true,
    partialFilterExpression: {
        status: { $in: ['Pending', 'Approved', 'Active'] }
    }
});

module.exports = mongoose.model('TransportRegistration', transportRegistrationSchema);