const mongoose = require('mongoose');

const specializationSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Specialization name is required'],
        trim: true
    },
    code: {
        type: String,
        trim: true
    },
    department: {
        type: String,
        required: [true, 'Associated department is required'],
        trim: true
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

specializationSchema.index({ department: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Specialization', specializationSchema);
