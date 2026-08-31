const mongoose = require('mongoose');

const campusLocationSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Please add a location name'],
        trim: true,
        maxlength: [150, 'Location name cannot exceed 150 characters']
    },
    code: {
        type: String,
        trim: true,
        uppercase: true,
        default: ''
    },
    campus: {
        type: String,
        default: 'Parul University - Vadodara Main Campus',
        enum: ['Parul University - Vadodara Main Campus']
    },
    category: {
        type: String,
        enum: [
            'Academic Block',
            'Administrative Block',
            'Hostel',
            'Library',
            'Laboratory',
            'Classroom',
            'Hospital',
            'Food/Canteen',
            'Parking',
            'Transport',
            'Security',
            'Sports',
            'Stationery',
            'Office',
            'Gate',
            'Other'
        ],
        required: true,
        default: 'Academic Block'
    },
    latitude: {
        type: Number,
        required: true
    },
    longitude: {
        type: Number,
        required: true
    },
    building: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Building'
    },
    buildingName: {
        type: String,
        default: ''
    },
    floor: {
        type: String,
        default: 'Ground Floor'
    },
    roomNumbers: [{
        type: String,
        uppercase: true,
        trim: true
    }],
    aliases: [{
        type: String,
        trim: true
    }],
    description: {
        type: String,
        trim: true,
        maxlength: [1000, 'Description cannot exceed 1000 characters']
    },
    images: [{
        type: String
    }],
    verificationStatus: {
        type: String,
        enum: ['Approved', 'Pending', 'Under Review', 'Rejected', 'Outdated'],
        default: 'Pending',
        index: true
    },
    source: {
        type: String,
        enum: ['ADMIN', 'Official', 'User Contribution', 'Timetable Sync'],
        default: 'User Contribution'
    },
    contributedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    aiAnalysis: {
        detectedName: { type: String },
        detectedCategory: { type: String },
        confidence: { type: Number, min: 0, max: 1 },
        notes: { type: String },
        isSensitive: { type: Boolean, default: false }
    },
    reviewNotes: {
        type: String
    },
    reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    verifiedAt: {
        type: Date
    },
    isArchived: {
        type: Boolean,
        default: false
    },
    archivedAt: {
        type: Date
    },
    // Audit trail of changes to this location (coordinates, name, category, etc.)
    history: [{
        action: { type: String, enum: ['Created', 'Edited', 'Moved', 'Status Changed', 'Archived', 'Restored'] },
        field: { type: String },
        oldValue: mongoose.Schema.Types.Mixed,
        newValue: mongoose.Schema.Types.Mixed,
        oldCoordinates: {
            latitude: Number,
            longitude: Number
        },
        newCoordinates: {
            latitude: Number,
            longitude: Number
        },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        timestamp: { type: Date, default: Date.now }
    }],
    lastVerifiedDate: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

campusLocationSchema.index({ name: 'text', aliases: 'text', roomNumbers: 'text', code: 'text', description: 'text' });
campusLocationSchema.index({ category: 1, verificationStatus: 1 });
campusLocationSchema.index({ latitude: 1, longitude: 1 });

module.exports = mongoose.model('CampusLocation', campusLocationSchema);
