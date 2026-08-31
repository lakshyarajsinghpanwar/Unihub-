const mongoose = require('mongoose');

const auditEntrySchema = new mongoose.Schema({
    action: { type: String, required: true },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    performedByName: { type: String },
    performedAt: { type: Date, default: Date.now },
    details: { type: String }
}, { _id: false });

const examScheduleSchema = mongoose.Schema({
    academicYear: { type: String, required: true },
    semester: { type: Number, required: true },
    department: { type: String, required: true },
    division: { type: String, required: true },
    subject: { type: String, required: true },
    subjectCode: { type: String },
    credits: { type: Number },
    managedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    examType: {
        type: String,
        enum: ['Mid Semester', 'End Semester', 'Practical', 'Viva', 'Backlog', 'Improvement', 'Department Test', 'Lab Examination', 'Internal Viva', 'Department Assessment'],
        required: true
    },
    examDate: { type: Date, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    venue: { type: String, default: '' },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', default: null },
    duration: { type: Number },
    maxMarks: { type: Number, default: 100 },
    passingMarks: { type: Number, default: 40 },
    instructions: { type: String },
    attachment: { type: String },
    priority: { type: String, enum: ['Normal', 'High', 'Urgent'], default: 'Normal' },
    status: {
        type: String,
        enum: ['draft', 'pending_registrar', 'pending_approval', 'approved', 'rejected', 'published', 'archived', 'cancelled'],
        default: 'draft'
    },
    seatingStatus: {
        type: String,
        enum: ['open', 'published'],
        default: 'open',
    },
    seatingPublishedAt: { type: Date },
    seatingPublishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvalLevel: { type: String, enum: ['university', 'department'], default: 'university' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    rejectionReason: { type: String },
    submittedAt: { type: Date },
    submittedToRegistrarAt: { type: Date },
    approvedAt: { type: Date },
    publishedAt: { type: Date },
    archivedAt: { type: Date },
    academicEventRef: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicEvent' },
    isActive: { type: Boolean, default: true },
    auditLog: [auditEntrySchema]
}, { timestamps: true });

examScheduleSchema.index({ department: 1, semester: 1, division: 1, subject: 1, examDate: 1 });

examScheduleSchema.methods.addAudit = function (action, userId, userName, details) {
    this.auditLog.push({
        action,
        performedBy: userId,
        performedByName: userName,
        performedAt: new Date(),
        details
    });
};

module.exports = mongoose.model('ExamSchedule', examScheduleSchema);
