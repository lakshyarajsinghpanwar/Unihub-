const mongoose = require('mongoose');

const visitorLogSchema = new mongoose.Schema({
    passNumber: {
        type: String,
        unique: true,
        required: true
    },
    visitorName: {
        type: String,
        required: [true, 'Please provide visitor name'],
        trim: true
    },
    phoneNumber: {
        type: String,
        required: [true, 'Please provide contact number'],
        trim: true
    },
    idProofType: {
        type: String,
        enum: ['Aadhaar Card', 'Driving License', 'Voter ID', 'Passport', 'Government ID', 'Student ID', 'Other'],
        default: 'Government ID'
    },
    idProofNumber: {
        type: String,
        required: [true, 'Please provide ID proof number'],
        trim: true
    },
    personToVisit: {
        type: String,
        required: [true, 'Please specify person/department being visited'],
        trim: true
    },
    hostUser: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    hostDepartment: {
        type: String,
        trim: true
    },
    purpose: {
        type: String,
        required: [true, 'Please specify the visit purpose'],
        enum: [
            'Official Meeting',
            'Parent / Guardian Visit',
            'Vendor / Delivery',
            'Campus Tour',
            'Event / Seminar',
            'Maintenance Work',
            'Interview / Recruitment',
            'Other'
        ],
        default: 'Official Meeting'
    },
    gateNumber: {
        type: String,
        enum: ['Gate 1 (Main Gate)', 'Gate 2 (Hostel Gate)', 'Gate 3 (Service Gate)', 'Gate 4 (Sports Complex)'],
        default: 'Gate 1 (Main Gate)'
    },
    badgeNumber: {
        type: String,
        trim: true
    },
    vehicleNumber: {
        type: String,
        trim: true
    },
    checkInTime: {
        type: Date,
        default: Date.now
    },
    checkOutTime: {
        type: Date
    },
    status: {
        type: String,
        enum: ['Checked In', 'Checked Out', 'Overstayed', 'Flagged'],
        default: 'Checked In'
    },
    notes: {
        type: String,
        trim: true
    },
    loggedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('VisitorLog', visitorLogSchema);
