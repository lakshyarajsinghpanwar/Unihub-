const mongoose = require('mongoose');

// A fee component (e.g. Tuition Fee, Examination Fee, Library Fee) applicable
// to a class (program + course + department + specialization + semester) for a given academic year.
const feeStructureSchema = mongoose.Schema({
    program: {
        type: String,
        required: [true, 'Program is required'],
        default: 'UG',
        trim: true
    },
    course: {
        type: String,
        required: [true, 'Course is required'],
        trim: true
    },
    department: {
        type: String,
        required: [true, 'Department is required'],
        trim: true
    },
    specialization: {
        type: String,
        required: [true, 'Specialization is required'],
        default: 'Core',
        trim: true
    },
    semester: {
        type: Number,
        required: [true, 'Semester is required'],
        min: 1,
        max: 12
    },
    academicYear: {
        type: String,
        required: [true, 'Academic year is required'],
        trim: true
    },
    name: {
        type: String,
        required: [true, 'Fee component name is required'],
        trim: true
    },
    amount: {
        type: Number,
        required: [true, 'Amount is required'],
        min: 0
    },
    isActive: {
        type: Boolean,
        default: true
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

feeStructureSchema.index(
    { program: 1, course: 1, department: 1, specialization: 1, academicYear: 1, semester: 1, name: 1 },
    { unique: true }
);

module.exports = mongoose.model('FeeStructure', feeStructureSchema);