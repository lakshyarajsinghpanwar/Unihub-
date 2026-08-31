const mongoose = require('mongoose');

const placementInternshipSchema = mongoose.Schema({
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'PlacementCompany', required: true },
    internTitle: { type: String, required: [true, 'Please add an internship title'], trim: true },
    department: { type: String, default: '' },
    durationMonths: { type: Number, default: 3 },
    stipend: { type: Number, default: 0 },
    positions: { type: Number, default: 1 },
    skills: { type: [String], default: [] },
    eligibilityCriteria: {
        minCGPA: { type: Number, default: 0 },
        minPercentage: { type: Number, default: 0 },
        maxBacklogs: { type: Number, default: 99 },
        allowedDept: { type: [String], default: [] },
        mode: {
            type: String,
            enum: ['all', 'any-one', 'any-two'],
            default: 'all'
        }
    },
    description: { type: String, default: '' },
    applicationDeadline: { type: Date },
    startDate: { type: Date },
    status: {
        type: String,
        enum: ['Open', 'Closed', 'Completed', 'Cancelled'],
        default: 'Open'
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

placementInternshipSchema.index({ company: 1, internTitle: 1 });

module.exports = mongoose.model('PlacementInternship', placementInternshipSchema);