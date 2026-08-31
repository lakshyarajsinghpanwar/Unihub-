const mongoose = require('mongoose');

// A transport request raised by the Placement Officer on behalf of a company
// visit, forwarded to the Transport Manager for vehicle/driver allocation.
const placementTransportRequestSchema = mongoose.Schema({
    visit: { type: mongoose.Schema.Types.ObjectId, ref: 'PlacementVisit', required: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'TransportVehicle', default: null },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'TransportDriver', default: null },
    pickupLocation: { type: String, default: 'Campus Main Gate' },
    dropLocation: { type: String, default: '' },
    requiredSeating: { type: Number, default: 10 },
    preferredVehicleType: {
        type: String,
        enum: ['Bus', 'AC Bus', 'Mini Bus', 'Van', 'Car', 'Auto'],
        default: 'Bus'
    },
    approximateArrivalTime: { type: String, default: '' },
    approximateDepartureTime: { type: String, default: '' },
    driverPhone: { type: String, default: '' },
    status: {
        type: String,
        enum: ['Pending', 'Approved', 'Rejected', 'Cancelled'],
        default: 'Pending'
    },
    assignedVehicleNumber: { type: String, default: '' },
    assignedDriver: { type: String, default: '' },
    notes: { type: String, default: '' },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date }
}, { timestamps: true });

module.exports = mongoose.model('PlacementTransportRequest', placementTransportRequestSchema);