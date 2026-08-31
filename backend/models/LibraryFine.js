const mongoose = require('mongoose');

// Fines are always derived from real loan/return data by the backend.
const libraryFineSchema = mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    loan: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'LibraryLoan'
    },
    book: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Book'
    },
    copy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'BookCopy'
    },
    amount: {
        type: Number,
        required: true,
        min: 0
    },
    reason: {
        type: String,
        enum: ['Overdue', 'Damage', 'Lost'],
        required: true
    },
    daysOverdue: {
        type: Number,
        default: 0
    },
    status: {
        type: String,
        enum: ['Outstanding', 'Paid', 'Waived'],
        default: 'Outstanding',
        index: true
    },
    paidDate: {
        type: Date
    },
    paidAmount: {
        type: Number
    },
    waivedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    waiverReason: {
        type: String,
        default: ''
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('LibraryFine', libraryFineSchema);