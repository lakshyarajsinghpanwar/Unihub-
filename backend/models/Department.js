const mongoose = require('mongoose');

const departmentSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Department name is required'],
        trim: true
    },
    code: {
        type: String,
        required: [true, 'Department code is required'],
        trim: true
    },
    shortForm: {
        type: String,
        trim: true,
        uppercase: true
    },
    courses: [{
        type: String,
        trim: true
    }],
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

departmentSchema.index({ name: 1 });
departmentSchema.index({ code: 1 });

module.exports = mongoose.model('Department', departmentSchema);
