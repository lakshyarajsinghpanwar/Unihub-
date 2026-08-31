const mongoose = require('mongoose');

/* ─── Version Snapshot Sub-schema ─────────────────────────── */
const versionSchema = new mongoose.Schema({
    versionNumber: { type: Number, required: true },
    snapshot: { type: mongoose.Schema.Types.Mixed }, // full event data at that version
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    changedAt: { type: Date, default: Date.now },
    changeNote: { type: String }
}, { _id: false });

/* ─── Audit Log Entry Sub-schema ───────────────────────────── */
const auditEntrySchema = new mongoose.Schema({
    action: {
        type: String,
        enum: [
            'Created', 'Updated', 'Submitted', 'Approved', 'Rejected',
            'Changes Requested', 'Published', 'Unpublished', 'Archived',
            'Restored', 'Deleted', 'Synced'
        ],
        required: true
    },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    performedByName: { type: String },
    performedAt: { type: Date, default: Date.now },
    details: { type: String }
}, { _id: false });

/* ─── Main Academic Event Schema ───────────────────────────── */
const academicEventSchema = new mongoose.Schema({

    // ── Academic Context ────────────────────────────────────────
    academicYear: { type: String }, // e.g. "2026-2027"
    semester: { type: String },     // e.g. "1", "2", "Odd", "Even"

    // ── Core Fields ─────────────────────────────────────────────
    title: { type: String, required: [true, 'Event title is required'] },
    description: { type: String },
    venue: { type: String },
    attachmentUrl: { type: String },
    priority: {
        type: String,
        enum: ['Low', 'Medium', 'High', 'Critical'],
        default: 'Medium'
    },
    colorCode: { type: String }, // hex color override

    // ── Date / Time ──────────────────────────────────────────────
    startDate: { type: Date, required: [true, 'Start date is required'] },
    endDate: { type: Date },
    startTime: { type: String }, // "09:00"
    endTime: { type: String },   // "11:00"
    isAllDay: { type: Boolean, default: false },

    // ── Event Classification ─────────────────────────────────────
    eventCategory: {
        type: String,
        enum: [
            'University',    // Registrar — university-wide
            'Department',    // HOD — department-level
            'Examination',   // Examination Officer
            'Faculty',       // Teaching staff — auto-publish
            'Placement',     // Placement Officer — auto-publish
            'Hostel',        // Hostel Warden — auto-publish
            'Transport',     // Transport Manager — auto-publish
            'Library',       // Librarian — auto-publish
            'Finance',       // Finance Officer — auto-publish
            'Holiday',       // Special holiday marker
            'Other'
        ],
        required: true
    },
    eventType: { type: String }, // Specific type within the category

    // ── Creator ──────────────────────────────────────────────────
    creatorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    creatorName: { type: String },                         // denormalized
    creatorPosition: { type: String },                     // denormalized
    creatorRole: {
        type: String,
        enum: ['student', 'faculty', 'staff', 'admin']
    },

    // ── Scope ────────────────────────────────────────────────────
    department: { type: String },                          // null = university-wide
    course: { type: String },
    targetSemester: { type: Number },
    division: { type: String },
    visibilityScope: {
        type: String,
        enum: ['All', 'Department', 'Division', 'Hostel', 'Transport', 'Placement-Eligible', 'Subject'],
        default: 'All'
    },
    subjectName: { type: String },                        // for faculty events

    // ── Workflow ─────────────────────────────────────────────────
    approvalStatus: {
        type: String,
        enum: ['Draft', 'Pending', 'Approved', 'Rejected', 'Changes-Requested'],
        default: 'Draft'
    },
    isPublished: { type: Boolean, default: false },
    autoPublish: { type: Boolean, default: false },        // faculty/placement/hostel/transport
    rejectionReason: { type: String },
    adminComment: { type: String },

    // ── Approver / Publisher ─────────────────────────────────────
    submittedAt: { type: Date },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedByName: { type: String },
    approvedAt: { type: Date },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    publishedByName: { type: String },
    publishedAt: { type: Date },

    // ── Module Integration ───────────────────────────────────────
    sourceModule: {
        type: String,
        enum: ['Manual', 'Assignment', 'Timetable', 'Placement', 'Complaint', 'ExamSchedule'],
        default: 'Manual'
    },
    sourceId: { type: mongoose.Schema.Types.ObjectId },    // ref to Assignment/Timetable etc.

    // ── Archive ──────────────────────────────────────────────────
    isArchived: { type: Boolean, default: false },
    archivedAt: { type: Date },
    archivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    // ── Version Control ──────────────────────────────────────────
    versionNumber: { type: Number, default: 1 },
    versions: [versionSchema],
    auditLog: [auditEntrySchema],

    // ── Pinned ───────────────────────────────────────────────────
    isPinned: { type: Boolean, default: false }

}, { timestamps: true });

/* ─── Indexes ───────────────────────────────────────────────── */
academicEventSchema.index({ startDate: 1, isPublished: 1, isArchived: 1 });
academicEventSchema.index({ department: 1, eventCategory: 1 });
academicEventSchema.index({ creatorId: 1 });
academicEventSchema.index({ sourceModule: 1, sourceId: 1 }, { sparse: true });
academicEventSchema.index({ approvalStatus: 1, isPublished: 1 });

/* ─── Helper method: take version snapshot ───────────────────── */
academicEventSchema.methods.takeSnapshot = function (changedBy, changedByName, changeNote) {
    const snapshot = this.toObject();
    delete snapshot.versions;
    delete snapshot.auditLog;
    this.versions.push({
        versionNumber: this.versionNumber,
        snapshot,
        changedBy,
        changedAt: new Date(),
        changeNote
    });
    this.versionNumber += 1;
};

/* ─── Helper method: add audit entry ────────────────────────── */
academicEventSchema.methods.addAudit = function (action, userId, userName, details) {
    this.auditLog.push({
        action,
        performedBy: userId,
        performedByName: userName,
        performedAt: new Date(),
        details
    });
};

module.exports = mongoose.model('AcademicEvent', academicEventSchema);
