const mongoose = require('mongoose');

const messMenuSchema = mongoose.Schema({
    scope: {
        type: String,
        enum: ['all', 'selected', 'single'],
        default: 'single'
    },
    hostel: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Hostel',
        required: false
    },
    hostels: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Hostel'
    }],
    dayOfWeek: {
        type: Number,
        required: [true, 'Please add day of week (0-6)'],
        min: 0,
        max: 6
    },
    meal: {
        type: String,
        enum: ['Breakfast', 'Lunch', 'Snacks', 'Dinner'],
        required: [true, 'Please add meal type']
    },
    items: {
        type: [String],
        default: []
    },
    note: {
        type: String,
        default: ''
    },
    published: {
        type: Boolean,
        default: false
    },
    publishedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    publishedAt: {
        type: Date
    },
    availableUntil: {
        type: Date
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

// Index for query optimization
messMenuSchema.index({ scope: 1, dayOfWeek: 1, meal: 1 });
messMenuSchema.index({ hostel: 1, dayOfWeek: 1, meal: 1 });
messMenuSchema.index({ hostels: 1 });

module.exports = mongoose.model('MessMenu', messMenuSchema);