const mongoose = require('mongoose');

const transportDriverSchema = mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Please add the driver name'],
        trim: true
    },
    phone: {
        type: String,
        trim: true
    },
    licenseNumber: {
        type: String,
        trim: true,
        uppercase: true
    },
    licenseExpiry: {
        type: Date
    },
    status: {
        type: String,
        enum: ['Active', 'Inactive'],
        default: 'Active'
    },
    // Optional link to an existing UniHub user record so a driver who is also
    // a member of the university staff is not stored as a duplicate identity.
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    notes: {
        type: String,
        default: ''
    }
}, {
    timestamps: true
});

// A driver can hold only one licence number
transportDriverSchema.index({ licenseNumber: 1 }, {
    unique: true,
    sparse: true
});

module.exports = mongoose.model('TransportDriver', transportDriverSchema);