const mongoose = require('mongoose');

// Library membership reuses the existing UniHub User records. One member per
// user. A member must be Active before the librarian can issue books.
const libraryMemberSchema = mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        unique: true
    },
    membershipId: {
        type: String,
        unique: true,
        sparse: true,
        trim: true
    },
    status: {
        type: String,
        enum: ['Active', 'Inactive', 'Suspended'],
        default: 'Active'
    },
    joinedOn: {
        type: Date,
        default: Date.now
    },
    expiryDate: {
        type: Date
    },
    maxLoansOverride: {
        type: Number
    },
    notes: {
        type: String,
        default: ''
    },
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('LibraryMember', libraryMemberSchema);