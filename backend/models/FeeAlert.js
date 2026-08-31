const mongoose = require('mongoose');

// Log of fee alerts sent by the Finance Officer. The actual delivery happens
// through the shared Notification collection (one record per recipient with an
// explicit audience). This document records the send action for history/audit.
const feeAlertSchema = mongoose.Schema({
    title: {
        type: String,
        required: true
    },
    message: {
        type: String,
        required: true
    },
    audience: {
        type: String,
        enum: ['specific', 'pending', 'overdue'],
        default: 'specific'
    },
    recipientStudents: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    recipientCount: {
        type: Number,
        default: 0
    },
    academicYear: {
        type: String
    },
    semester: {
        type: Number
    },
    department: {
        type: String
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('FeeAlert', feeAlertSchema);