const mongoose = require('mongoose');

const locationReportSchema = new mongoose.Schema({
    location: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'CampusLocation',
        required: true
    },
    locationName: {
        type: String,
        required: true
    },
    reportedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    reportType: {
        type: String,
        enum: ['Incorrect Coordinates', 'Outdated Information', 'Wrong Room/Building', 'Location Closed/Demolished', 'Other'],
        required: true
    },
    details: {
        type: String,
        required: true,
        maxlength: [1000, 'Details cannot exceed 1000 characters']
    },
    suggestedCorrection: {
        name: String,
        category: String,
        roomNumber: String,
        latitude: Number,
        longitude: Number
    },
    status: {
        type: String,
        enum: ['Pending', 'Reviewed', 'Resolved', 'Dismissed'],
        default: 'Pending'
    },
    reviewNotes: {
        type: String
    },
    reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('LocationReport', locationReportSchema);
