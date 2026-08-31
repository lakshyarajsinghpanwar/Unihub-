const mongoose = require('mongoose');

// A fee component (e.g. Tuition Fee, Examination Fee, Library Fee) applicable
// to a class (department + course + program + semester) for a given academic year.
const feeStructureSchema = mongoose.Schema({
    department: {
        type: String,
        required: [true, 'Department is required']
    },
    course: {
        type: String,
        required: [true, 'Course is required']
    },
    program: {
        type: String
    },
    semester: {
        type: Number,
        required: [true, 'Semester is required'],
        min: 1,
        max: 8
    },
    academicYear: {
        type: String,
        required: [true, 'Academic year is required']
    },
    name: {
        type: String,
        required: [true, 'Fee component name is required']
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
    }
}, {
    timestamps: true
});

feeStructureSchema.index(
    { department: 1, course: 1, semester: 1, academicYear: 1, name: 1 },
    { unique: true }
);

module.exports = mongoose.model('FeeStructure', feeStructureSchema);