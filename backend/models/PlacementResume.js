const mongoose = require('mongoose');

const placementResumeSchema = mongoose.Schema({
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    fileName: { type: String, default: '' },
    fileUrl: { type: String, required: true },
    fileSize: { type: Number, default: 0 },
    fileType: { type: String, default: '' },
    skills: { type: [String], default: [] },
    headline: { type: String, default: '' },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

placementResumeSchema.index({ student: 1 }, { unique: true });

module.exports = mongoose.model('PlacementResume', placementResumeSchema);