const mongoose = require('mongoose');

const timetableSchema = mongoose.Schema({
    faculty: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    division: {
        type: String,
        required: true
    },
    subject: {
        type: String,
        required: true
    },
    dayOfWeek: {
        type: String,
        enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        required: true
    },
    slotNumber: {
        type: Number,
        required: true,
        min: 1,
        max: 6
    }
}, {
    timestamps: true
});

// Ensure a slot in a division is unique for a given day
timetableSchema.index({ division: 1, dayOfWeek: 1, slotNumber: 1 }, { unique: true });

module.exports = mongoose.model('Timetable', timetableSchema);
