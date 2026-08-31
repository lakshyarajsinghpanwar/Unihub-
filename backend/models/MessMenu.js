const mongoose = require('mongoose');

const messMenuSchema = mongoose.Schema({
    hostel: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Hostel',
        required: [true, 'Hostel reference is required']
    },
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

// One menu entry per hostel/day/meal
messMenuSchema.index({ hostel: 1, dayOfWeek: 1, meal: 1 }, { unique: true });

module.exports = mongoose.model('MessMenu', messMenuSchema);