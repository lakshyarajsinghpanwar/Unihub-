const mongoose = require('mongoose');

const documentRequirementSchema = mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Document requirement name is required'],
        trim: true
    },
    code: {
        type: String,
        required: [true, 'Document requirement code is required'],
        unique: true,
        trim: true,
        lowercase: true
    },
    description: {
        type: String,
        default: ''
    },
    applicableRole: {
        type: String,
        enum: ['student', 'faculty', 'staff', 'all'],
        default: 'student'
    },
    applicablePrograms: [{
        type: String // e.g. 'UG', 'PG', 'Diploma', 'Doctoral Programs'
    }],
    applicableAdmissionTypes: [{
        type: String // e.g. 'Regular', 'Lateral Entry', 'Diploma Entry'
    }],
    applicableStaffPositions: [{
        type: String // e.g. 'Security Officer', 'Librarian', 'Finance Officer', 'Hostel Warden'
    }],
    isRequired: {
        type: Boolean,
        default: true
    },
    verifierRole: {
        type: String,
        enum: ['Registrar', 'Admin', 'Administrative Officer'],
        default: 'Registrar'
    },
    correctionPeriodDays: {
        type: Number,
        default: 7,
        min: 1,
        max: 30
    },
    maxFileSizeBytes: {
        type: Number,
        default: 5 * 1024 * 1024 // 5MB default
    },
    allowedMimeTypes: [{
        type: String,
        default: ['application/pdf', 'image/jpeg', 'image/png']
    }],
    order: {
        type: Number,
        default: 1
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

documentRequirementSchema.index({ applicableRole: 1, isActive: 1 });

module.exports = mongoose.model('DocumentRequirement', documentRequirementSchema);
