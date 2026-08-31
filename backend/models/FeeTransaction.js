const mongoose = require('mongoose');

// A single fee payment attempt (pending / success / failed / cancelled / refunded).
// A successful transaction updates the student's fee account and can be the
// basis of a receipt. Pending and failed payments never produce receipts.
const feeTransactionSchema = mongoose.Schema({
    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    studentFee: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'StudentFee'
    },
    academicYear: String,
    semester: Number,
    amount: {
        type: Number,
        required: [true, 'Amount is required'],
        min: 0
    },
    referenceId: {
        type: String,
        sparse: true,
        unique: true
    },
    paymentMode: {
        type: String,
        enum: ['Cash', 'Card', 'UPI', 'Net Banking', 'Bank Transfer', 'Cheque', 'Other'],
        default: 'Other'
    },
    // Where the payment originated: 'offline' (recorded by the Finance Office)
    // or 'online' (initiated by the student through the payment gateway).
    channel: {
        type: String,
        enum: ['offline', 'online'],
        default: 'offline'
    },
    paymentDate: {
        type: Date,
        default: Date.now
    },
    status: {
        type: String,
        enum: ['pending', 'success', 'failed', 'cancelled', 'refunded'],
        default: 'success'
    },
    note: String,
    // Populated once a receipt is generated for this transaction.
    receiptNumber: {
        type: String,
        sparse: true,
        unique: true
    },
    receiptIssuedAt: Date,
    recordedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

feeTransactionSchema.index({ student: 1, academicYear: 1, semester: 1, paymentDate: -1 });

module.exports = mongoose.model('FeeTransaction', feeTransactionSchema);