const mongoose = require('mongoose');

// Singleton configuration of configurable library business rules. One document
// per application instance (enforced by the unique `singleton` field).
const librarySettingSchema = new mongoose.Schema(
    {
        singleton: {
            type: String,
            default: 'library',
            unique: true,
            immutable: true
        },

        maxLoans: {
            student: { type: Number, default: 5, min: 0 },
            faculty: { type: Number, default: 8, min: 0 },
            staff: { type: Number, default: 5, min: 0 }
        },
        loanDurationDays: {
            student: { type: Number, default: 14, min: 1 },
            faculty: { type: Number, default: 28, min: 1 },
            staff: { type: Number, default: 14, min: 1 }
        },
        renewalLimit: {
            type: Number,
            default: 2,
            min: 0
        },
        maxReservationsPerUser: {
            type: Number,
            default: 5,
            min: 1
        },
        overdueFinePerDay: {
            type: Number,
            default: 5,
            min: 0
        },
        damageFine: {
            type: Number,
            default: 200,
            min: 0
        },
        lostFine: {
            type: Number,
            default: 2000,
            min: 0
        },
        reservationExpiryDays: {
            type: Number,
            default: 3,
            min: 1
        },
        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        }
    },
    { timestamps: true }
);

const LibrarySetting = mongoose.model('LibrarySetting', librarySettingSchema);

module.exports = LibrarySetting;