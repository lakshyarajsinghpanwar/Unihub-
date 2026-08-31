const mongoose = require('mongoose');

const meetingSchema = mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Meeting title is required']
    },
    agenda: { type: String },
    scheduledDate: {
        type: Date,
        required: [true, 'Meeting date is required']
    },
    startTime: { type: String },
    endTime: { type: String },
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room' },
    venue: { type: String },
    meetingLink: { type: String },

    attendees: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    attendeeRoles: [{ type: String }],

    status: {
        type: String,
        enum: ['Scheduled', 'Completed', 'Cancelled', 'Rescheduled'],
        default: 'Scheduled'
    },
    minutes: { type: String },
    followUp: { type: String },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdByName: { type: String }
}, {
    timestamps: true
});

meetingSchema.index({ scheduledDate: -1, status: 1 });

module.exports = mongoose.model('Meeting', meetingSchema);