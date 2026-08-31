const mongoose = require('mongoose');

const placementRecruitmentSchema = mongoose.Schema({
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'PlacementCompany', required: true },
    roleTitle: { type: String, required: [true, 'Please add a role title'], trim: true },
    category: {
        type: String,
        enum: ['Placement', 'Internship'],
        default: 'Placement'
    },
    jobLocation: { type: String, default: '' },
    positions: { type: Number, default: 1 },
    packageLPA: { type: Number, default: 0 },
    stipend: { type: Number, default: 0 },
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
    driveDate: { type: Date },
    status: {
        type: String,
        enum: ['Open', 'Closed', 'Completed', 'Cancelled'],
        default: 'Open'
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

placementRecruitmentSchema.index({ company: 1, roleTitle: 1 });

module.exports = mongoose.model('PlacementRecruitment', placementRecruitmentSchema);