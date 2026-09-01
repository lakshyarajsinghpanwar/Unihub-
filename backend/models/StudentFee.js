const mongoose = require('mongoose');

const feeComponentSchema = mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    amount: {
        type: Number,
        required: true,
        min: 0
    },
    paidAmount: {
        type: Number,
        default: 0,
        min: 0
    }
}, { _id: false });

// Authoritative per-student fee account (billing + collection state).
// Every payment flows through this record so Finance Officer and Student views
// always read the same single source of truth.
const studentFeeSchema = mongoose.Schema({
    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    academicYear: {
        type: String,
        required: true
    },
    semester: {
        type: Number,
        required: true,
        min: 1,
        max: 12
    },
    department: String,
    course: String,
    program: String,
    specialization: {
        type: String,
        default: 'Core'
    },
    division: String,
    components: [feeComponentSchema],
    totalFees: {
        type: Number,
        default: 0
    },
    paidAmount: {
        type: Number,
        default: 0
    },
    dueDate: {
        type: Date
    },
    status: {
        type: String,
        enum: ['Paid', 'Partially Paid', 'Pending', 'Overdue', 'Waived'],
        default: 'Pending'
    },
    waived: {
        type: Boolean,
        default: false
    },
    waivedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    waivedAt: Date,
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

studentFeeSchema.index({ student: 1, academicYear: 1, semester: 1 }, { unique: true });
studentFeeSchema.index({ status: 1 });
studentFeeSchema.index({ department: 1, semester: 1 });

module.exports = mongoose.model('StudentFee', studentFeeSchema);