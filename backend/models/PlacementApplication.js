const mongoose = require('mongoose');

const placementApplicationSchema = mongoose.Schema({
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'PlacementCompany', required: true },
    postingType: {
        type: String,
        enum: ['recruitment', 'internship'],
        required: true
    },
    recruitment: { type: mongoose.Schema.Types.ObjectId, ref: 'PlacementRecruitment', default: null },
    internship: { type: mongoose.Schema.Types.ObjectId, ref: 'PlacementInternship', default: null },
    status: {
        type: String,
        enum: ['Applied', 'Shortlisted', 'Rejected', 'Selected', 'Withdrawn'],
        default: 'Applied'
    },
    notes: { type: String, default: '' },
    appliedAt: { type: Date, default: Date.now },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date }
}, { timestamps: true });

placementApplicationSchema.index({ student: 1, postingType: 1 });
placementApplicationSchema.index(
    { student: 1, recruitment: 1 },
    {
        unique: true,
        partialFilterExpression: { recruitment: { $type: 'objectId' } }
    }
);
placementApplicationSchema.index(
    { student: 1, internship: 1 },
    {
        unique: true,
        partialFilterExpression: { internship: { $type: 'objectId' } }
    }
);

module.exports = mongoose.model('PlacementApplication', placementApplicationSchema);