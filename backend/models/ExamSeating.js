const mongoose = require('mongoose');

const examSeatingSchema = mongoose.Schema({
    examination: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamSchedule', required: true, index: true },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    seatNumber: { type: String },
    allocatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    allocatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

// A student can have exactly one seat per examination
examSeatingSchema.index({ examination: 1, student: 1 }, { unique: true });

module.exports = mongoose.model('ExamSeating', examSeatingSchema);