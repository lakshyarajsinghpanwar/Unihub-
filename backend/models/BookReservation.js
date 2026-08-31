const mongoose = require('mongoose');

// A reservation request for a Book title. Queue position is derived from the
// creation order of non-resolved reservations for the same book. When a copy
// becomes available it may be locked (copy set) for an approved reservation.
const bookReservationSchema = mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    book: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Book',
        required: true,
        index: true
    },
    copy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'BookCopy'
    },
    status: {
        type: String,
        enum: ['Pending', 'Approved', 'Issued', 'Cancelled', 'Expired', 'Rejected'],
        default: 'Pending',
        index: true
    },
    approvedDate: {
        type: Date
    },
    expiryDate: {
        type: Date
    },
    resolvedDate: {
        type: Date
    },
    cancelReason: {
        type: String,
        default: ''
    },
    handledBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('BookReservation', bookReservationSchema);