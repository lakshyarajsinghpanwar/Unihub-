const mongoose = require('mongoose');

const gateLogSchema = new mongoose.Schema({
    gate: {
        type: String,
        required: [true, 'Please specify the gate'],
        enum: ['Gate 1 (Main Gate)', 'Gate 2 (Hostel Gate)', 'Gate 3 (Service Gate)', 'Gate 4 (Sports Complex)'],
        default: 'Gate 1 (Main Gate)'
    },
    entryType: {
        type: String,
        required: [true, 'Please specify Entry or Exit'],
        enum: ['Entry', 'Exit'],
        default: 'Entry'
    },
    personCategory: {
        type: String,
        required: [true, 'Please specify person category'],
        enum: ['Student', 'Teaching Staff', 'Non-Teaching Staff', 'Visitor', 'Vendor / Service Personnel', 'Other'],
        default: 'Student'
    },
    personName: {
        type: String,
        required: [true, 'Please specify person name'],
        trim: true
    },
    personId: {
        type: String,
        trim: true
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    vehicleType: {
        type: String,
        enum: ['Pedestrian / None', 'Two Wheeler', 'Four Wheeler', 'Heavy Vehicle / Bus / Truck'],
        default: 'Pedestrian / None'
    },
    vehicleNumber: {
        type: String,
        trim: true
    },
    purpose: {
        type: String,
        trim: true
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    loggedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    remarks: {
        type: String,
        trim: true
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('GateLog', gateLogSchema);
