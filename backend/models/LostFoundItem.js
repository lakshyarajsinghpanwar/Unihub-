const mongoose = require('mongoose');

const lostFoundItemSchema = new mongoose.Schema({
    itemNumber: {
        type: String,
        unique: true,
        required: true
    },
    itemName: {
        type: String,
        required: [true, 'Please provide item name'],
        trim: true
    },
    category: {
        type: String,
        required: [true, 'Please select a category'],
        enum: [
            'Electronics & Gadgets',
            'Identity Cards & Wallets',
            'Keys & Locks',
            'Books & Stationery',
            'Clothing & Accessories',
            'Bags & Backpacks',
            'Watches & Jewelry',
            'Documents & Certificates',
            'Other'
        ],
        default: 'Other'
    },
    foundLocation: {
        type: String,
        required: [true, 'Please specify where the item was found'],
        trim: true
    },
    foundDate: {
        type: Date,
        default: Date.now
    },
    foundTime: {
        type: String,
        default: () => new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
    },
    description: {
        type: String,
        required: [true, 'Please provide a description'],
        trim: true
    },
    status: {
        type: String,
        enum: ['Found', 'Held in Security Office', 'Claim Pending', 'Claimed', 'Returned', 'Archived'],
        default: 'Held in Security Office'
    },
    finderName: {
        type: String,
        trim: true
    },
    finderContact: {
        type: String,
        trim: true
    },
    claimantName: {
        type: String,
        trim: true
    },
    claimantContact: {
        type: String,
        trim: true
    },
    claimantIdProof: {
        type: String,
        trim: true
    },
    claimDate: {
        type: Date
    },
    handoverRemarks: {
        type: String,
        trim: true
    },
    loggedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    handedOverBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    imageUrl: {
        type: String
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('LostFoundItem', lostFoundItemSchema);
