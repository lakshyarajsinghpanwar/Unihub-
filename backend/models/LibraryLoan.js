const mongoose = require('mongoose');

// One loan per issued physical copy. Returned loans are never deleted so the
// borrowing history is preserved for reports and member history.
const libraryLoanSchema = mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    member: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'LibraryMember'
    },
    book: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Book',
        required: true
    },
    copy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'BookCopy',
        required: true
    },
    issueDate: {
        type: Date,
        default: Date.now
    },
    dueDate: {
        type: Date,
        required: true
    },
    renewals: {
        type: Number,
        default: 0
    },
    renewedDate: {
        type: Date
    },
    returnedDate: {
        type: Date
    },
    status: {
        type: String,
        enum: ['Active', 'Returned'],
        default: 'Active',
        index: true
    },
    returnCondition: {
        type: String,
        enum: ['Good', 'Damaged', 'Lost']
    },
    issuedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    returnedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    source: {
        type: String,
        enum: ['Issue', 'Reservation'],
        default: 'Issue'
    },
    notes: {
        type: String,
        default: ''
    }
}, {
    timestamps: true
});

libraryLoanSchema.index({ copy: 1, status: 1 });

module.exports = mongoose.model('LibraryLoan', libraryLoanSchema);