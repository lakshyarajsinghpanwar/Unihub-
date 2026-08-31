const mongoose = require('mongoose');

const transportScheduleSchema = mongoose.Schema({
    route: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TransportRoute',
        required: [true, 'Route is required']
    },
    vehicle: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TransportVehicle',
        required: [true, 'Vehicle is required']
    },
    driver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TransportDriver',
        required: [true, 'Driver is required']
    },
    // Recurring weekday; for a recurring schedule "date" is left empty.
    day: {
        type: String,
        enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        required: [true, 'Day is required']
    },
    // Optional one-off trip date. When set, the trip runs on this date only.
    date: {
        type: Date
    },
    departureTime: {
        type: String,
        required: [true, 'Departure time is required'],
        trim: true
    },
    arrivalTime: {
        type: String,
        required: [true, 'Arrival time is required'],
        trim: true
    },
    tripType: {
        type: String,
        enum: ['Pickup', 'Drop'],
        default: 'Pickup'
    },
    status: {
        type: String,
        enum: ['Scheduled', 'Cancelled'],
        default: 'Scheduled'
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

transportScheduleSchema.index({ day: 1, vehicle: 1, departureTime: 1 });
transportScheduleSchema.index({ day: 1, driver: 1, departureTime: 1 });
transportScheduleSchema.index({ date: 1, vehicle: 1 });
transportScheduleSchema.index({ date: 1, driver: 1 });

module.exports = mongoose.model('TransportSchedule', transportScheduleSchema);