const mongoose = require('mongoose');

// A BookCopy is a single PHYSICAL copy of a Book title. All circulation
// actions (issue/return/fine) operate against a specific physical copy so
// inventory counts always reflect the actual set of copies.
const bookCopySchema = mongoose.Schema({
    book: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Book',
        required: true
    },
    copyCode: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        uppercase: true
    },
    copyNumber: {
        type: Number
    },
    status: {
        type: String,
        enum: ['Available', 'Issued', 'Reserved', 'Damaged', 'Lost', 'Retired'],
        default: 'Available',
        index: true
    },
    condition: {
        type: String,
        enum: ['Good', 'Damaged', 'Lost'],
        default: 'Good'
    },
    acquisitionDate: {
        type: Date,
        default: Date.now
    },
    notes: {
        type: String,
        default: ''
    }
}, {
    timestamps: true
});

// A copy that is not available cannot be issued again.
bookCopySchema.index({ book: 1, copyNumber: 1 }, { unique: true });

module.exports = mongoose.model('BookCopy', bookCopySchema);