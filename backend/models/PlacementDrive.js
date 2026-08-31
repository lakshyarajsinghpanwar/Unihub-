const mongoose = require('mongoose');

const placementDriveSchema = mongoose.Schema({
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'PlacementCompany', required: true },
    title: { type: String, required: [true, 'Please add a drive title'], trim: true },
    driveDate: { type: Date, required: true },
    startTime: { type: String, default: '09:00' },
    endTime: { type: String, default: '17:00' },
    venue: { type: String, default: '' },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', default: null },
    seats: { type: Number, default: 0 },
    mode: {
        type: String,
        enum: ['On-Campus', 'Off-Campus', 'Virtual'],
        default: 'On-Campus'
    },
    rounds: { type: Number, default: 3 },
    description: { type: String, default: '' },
    status: {
        type: String,
        enum: ['Scheduled', 'Ongoing', 'Completed', 'Cancelled'],
        default: 'Scheduled'
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

placementDriveSchema.index({ driveDate: 1, venue: 1 });

module.exports = mongoose.model('PlacementDrive', placementDriveSchema);