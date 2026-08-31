const mongoose = require('mongoose');

// A company visit is the "contact face" for a campus visit: it carries the
// agenda, the contact persons and the transport requirements that a Placement
// Officer forwards to the Transport Manager for vehicle allocation.
const placementVisitSchema = mongoose.Schema({
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'PlacementCompany', required: true },
    visitDate: { type: Date, required: true },
    startTime: { type: String, default: '09:00' },
    endTime: { type: String, default: '17:00' },
    venue: { type: String, default: '' },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', default: null },
    agenda: { type: String, default: '' },
    purpose: { type: String, default: '' },
    contactPerson: {
        name: { type: String, default: '' },
        email: { type: String, default: '' },
        phone: { type: String, default: '' },
        designation: { type: String, default: '' }
    },
    convenor: { type: String, default: '' },
    convenorContact: { type: String, default: '' },
    coordinator: { type: String, default: '' },
    expectedAttendees: { type: Number, default: 0 },
    status: {
        type: String,
        enum: ['Proposed', 'Confirmed', 'Completed', 'Cancelled'],
        default: 'Proposed'
    },
    notes: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

placementVisitSchema.index({ visitDate: 1, venue: 1 });

module.exports = mongoose.model('PlacementVisit', placementVisitSchema);