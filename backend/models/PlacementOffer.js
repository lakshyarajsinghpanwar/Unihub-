const mongoose = require('mongoose');

const placementOfferSchema = mongoose.Schema({
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'PlacementCompany', required: true },
    application: { type: mongoose.Schema.Types.ObjectId, ref: 'PlacementApplication', default: null },
    role: { type: String, default: '' },
    type: {
        type: String,
        enum: ['Placement', 'Internship'],
        default: 'Placement'
    },
    packageLPA: { type: Number, default: 0 },
    stipend: { type: Number, default: 0 },
    status: {
        type: String,
        enum: ['Pending', 'Offered', 'Accepted', 'Declined'],
        default: 'Pending'
    },
    offerLetterUrl: { type: String, default: '' },
    notes: { type: String, default: '' },
    offeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

placementOfferSchema.index({ student: 1, status: 1 });

module.exports = mongoose.model('PlacementOffer', placementOfferSchema);