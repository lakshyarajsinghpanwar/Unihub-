const mongoose = require('mongoose');

const transportMaintenanceSchema = mongoose.Schema({
    vehicle: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TransportVehicle',
        required: [true, 'Please select a vehicle']
    },
    type: {
        type: String,
        enum: ['Routine Service', 'Repair', 'Engine', 'Bodywork', 'Tyre', 'Brakes', 'Electrical', 'Inspection', 'Other'],
        required: [true, 'Please select a maintenance type']
    },
    date: {
        type: Date,
        required: [true, 'Please add a maintenance date']
    },
    description: {
        type: String,
        trim: true
    },
    cost: {
        type: Number,
        min: 0
    },
    status: {
        type: String,
        enum: ['Scheduled', 'In Progress', 'Completed', 'Cancelled'],
        default: 'Scheduled'
    },
    completedAt: {
        type: Date
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

transportMaintenanceSchema.index({ vehicle: 1, date: 1 });

// An unresolved maintenance record can exist on a vehicle at most once
transportMaintenanceSchema.index({ vehicle: 1 }, {
    unique: true,
    partialFilterExpression: {
        status: { $in: ['Scheduled', 'In Progress'] }
    }
});

module.exports = mongoose.model('TransportMaintenance', transportMaintenanceSchema);