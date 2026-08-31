const mongoose = require('mongoose');

const notificationSchema = mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Please add a title']
    },
    message: {
        type: String,
        required: [true, 'Please add a message']
    },
    targetRole: {
        type: String,
        enum: ['all', 'student', 'faculty', 'staff', 'admin'],
        default: 'all'
    },
    // Specific staff position (e.g. 'Examination Officer', 'Finance Officer',
    // 'Hostel Warden') or faculty position (e.g. 'Dean', 'HOD') for scoped
    // targeting. When absent, the notification is a role-wide broadcast.
    targetPosition: {
        type: String
    },
    targetDepartment: {
        type: String
    },
    targetDivision: {
        type: String
    },
    // Transport-specific targeting: restrict a broadcast to users holding an
    // active registration on the referenced TransportRoute (ObjectId string).
    targetRoute: {
        type: String
    },
    // Optional source label so modules (e.g. Transport announcements) can be
    // listed/filtered independently of the generic notification feed.
    source: {
        type: String
    },
    hostelOnly: {
        type: Boolean,
        default: false
    },
    hostel: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Hostel'
    },
    floorIds: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'HostelFloor'
    }],
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    targetUser: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User' // For user-specific notifications
    },
    dismissedBy: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }]
}, {
    timestamps: true
});

module.exports = mongoose.model('Notification', notificationSchema);
