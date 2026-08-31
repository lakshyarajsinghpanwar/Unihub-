const mongoose = require('mongoose');

const leaveRequestSchema = mongoose.Schema({
    staff: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Leaving staff member is required']
    },
    staffName: { type: String },
    staffId: { type: String },
    staffPosition: { type: String },
    staffDepartment: { type: String },

    leaveType: {
        type: String,
        enum: ['Casual', 'Medical', 'Earned', 'Emergency', 'Other'],
        required: [true, 'Leave type is required']
    },
    startDate: {
        type: Date,
        required: [true, 'Start date is required']
    },
    endDate: {
        type: Date,
        required: [true, 'End date is required']
    },
    days: {
        type: Number,
        required: [true, 'Leave days are required']
    },
    reason: {
        type: String,
        required: [true, 'Reason is required']
    },
    documentUrl: { type: String },

    status: {
        type: String,
        enum: ['Pending', 'Approved', 'Rejected', 'Cancelled'],
        default: 'Pending'
    },
    decision: {
        type: String,
        enum: ['', 'Approved', 'Rejected'],
        default: ''
    },

    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedByName: { type: String },
    reviewedAt: { type: Date },
    rejectionReason: { type: String },
    remarks: { type: String },

    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    cancelledByName: { type: String },
    cancelledAt: { type: Date }
}, {
    timestamps: true
});

leaveRequestSchema.index({ staff: 1, status: 1 });
leaveRequestSchema.index({ status: 1, startDate: -1 });

module.exports = mongoose.model('LeaveRequest', leaveRequestSchema);