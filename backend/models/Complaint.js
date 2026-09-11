const mongoose = require('mongoose');

const complaintSchema = mongoose.Schema({
    student: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'User'
    },
    subject: {
        type: String,
        required: [true, 'Please add a subject']
    },
    category: {
        type: String,
        required: [true, 'Please select a category'],
        enum: [
            'Infrastructure Issues', 'Hostel Issues', 'Transport Issues', 'Library Issues', 
            'IT / Technical Issues', 'Campus Cleanliness Issues', 'Security Issues', 'Other',
            'Academic Issues', 'Faculty Teaching Issues', 'Subject Related Issues', 
            'Lab Equipment Issues', 'Course Content Issues', 'Internal Marks Issues', 
            'Assignment Issues', 'Department Administration Issues'
        ]
    },
    description: {
        type: String,
        required: [true, 'Please describe the issue']
    },
    recipient: {
        type: String,
        required: [true, 'Please select a recipient'],
        enum: ['Admin', 'HOD', 'Hostel Warden']
    },
    studentName: {
        type: String,
        required: true
    },
    enrollmentNo: {
        type: String,
        required: true
    },
    department: {
        type: String,
        required: true
    },
    division: {
        type: String,
        required: true
    },
    priority: {
        type: String,
        enum: ['Low', 'Medium', 'High', 'Critical'],
        default: 'Low'
    },
    status: {
        type: String,
        enum: ['Pending', 'In Review', 'In Progress', 'Resolved', 'Rejected'],
        default: 'Pending'
    },
    adminResponse: {
        type: String,
        default: ''
    },
    attachmentUrl: {
        type: String
    },
    attachmentName: {
        type: String
    },
    timeline: [{
        action: { type: String, required: true },
        time: { type: Date, default: Date.now },
        user: { type: String } // Optional: user who performed the action
    }],
    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    // AI Classification metadata — stored at submit time for audit and triage
    aiClassification: {
        suggestedCategory: { type: String },
        suggestedPriority: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'] },
        suggestedRecipient: { type: String },
        recommendedRecipient: { type: String },
        urgency: { type: String },
        aiSummary: { type: String },
        aiReason: { type: String },
        confidence: { type: String },
        confidenceScore: { type: Number },
        wasOverridden: { type: Boolean, default: false },
        originalAiPriority: { type: String },
        finalAdminPriority: { type: String },
        overrideReason: { type: String },
        overriddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        overriddenAt: { type: Date },
        classifiedAt: { type: Date }
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Complaint', complaintSchema);
