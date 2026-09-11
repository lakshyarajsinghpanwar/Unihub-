const mongoose = require('mongoose');

// ── Per-slot entry ────────────────────────────────────────────────────────────
const slotEntrySchema = new mongoose.Schema({
    slotNumber:       { type: Number, min: 1, max: 6 },
    subject:          { type: String, default: '' },
    teachingStaff:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    teachingStaffName:{ type: String, default: '' },
    isLab:            { type: Boolean, default: false },
    labSlotLength:    { type: Number, default: 1, enum: [1, 2] },
    isEmpty:          { type: Boolean, default: true },
    // ── Room allocation ───────────────────────────────────────────────────────
    room:             { type: mongoose.Schema.Types.ObjectId, ref: 'Room', default: null },
    roomName:         { type: String, default: '' },   // denormalized: room.roomNumber
    buildingName:     { type: String, default: '' },   // denormalized: room.building.name
    // ── Allocation status (ASSIGNED | UNAVAILABLE | NONE) ────────────────────
    roomAllocationStatus: { type: String, default: 'NONE' }
}, { _id: false });

// ── Per-day schedule ──────────────────────────────────────────────────────────
const dayScheduleSchema = new mongoose.Schema({
    day: {
        type: String,
        required: true,
        enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    },
    slots: { type: [slotEntrySchema], default: () => Array(6).fill(null).map(() => ({})) }
}, { _id: false });

// ── Per-division schedule ─────────────────────────────────────────────────────
const divisionScheduleSchema = new mongoose.Schema({
    division: { type: String, required: true },
    schedule: [dayScheduleSchema]
}, { _id: false });

// ── One generated option (scored + validated) ─────────────────────────────────
const timetableOptionSchema = new mongoose.Schema({
    optionIndex:      { type: Number, required: true },
    divisions:        [divisionScheduleSchema],
    // AI scoring metadata (persisted so Dean can see scores without regenerating)
    score:            { type: Number, default: null },
    badges:           { type: [String], default: [] },
    warnings:         { type: [String], default: [] },
    validationResult: {
        valid:     { type: Boolean, default: null },
        conflicts: { type: [String], default: [] }
    }
}, { _id: false });

// ── Root timetable document ───────────────────────────────────────────────────
const timetableSchema = new mongoose.Schema({
    timetableVersionId: { type: String, default: '' },
    versionNumber:      { type: Number, default: 1 },
    academicYear:       { type: String, default: '2025-2026' },
    department:         { type: String, required: true },
    semester:           { type: Number, required: true, min: 1, max: 8 },
    program:            { type: String, required: true },
    course:             { type: String, required: true },
    slotPattern:        { type: String, required: true, enum: ['A', 'B'] },
    isActive:           { type: Boolean, default: false },
    createdBy:          { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
        type: String,
        default: 'draft',
        enum: ['draft', 'pending_approval', 'approved', 'rejected', 'published', 'archived']
    },
    generatedOptions:           [timetableOptionSchema],
    selectedOptionIndex:        { type: Number, default: null },
    batchIndex:                 { type: Number, default: 1 },
    candidateFingerprints:      { type: [String], default: [] },
    publishedSchedule:          [divisionScheduleSchema],
    // Snapshot served while the new draft is under review
    previousPublishedSchedule:  { type: [divisionScheduleSchema], default: [] },
    previousSlotPattern:        { type: String, default: '' },
    submittedBy:                { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    submittedAt:                { type: Date },
    deanApprovedBy:             { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedBy:                 { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt:                 { type: Date },
    publishedBy:                { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    publishedAt:                { type: Date },
    archivedAt:                 { type: Date },
    rejectionReason:            { type: String, default: '' }
}, { timestamps: true });

// Versioned index: unique version per program+course+dept+semester
timetableSchema.index(
    { program: 1, course: 1, department: 1, semester: 1, versionNumber: 1 },
    { unique: true }
);

// Fast lookups for active timetable and statuses
timetableSchema.index(
    { program: 1, course: 1, department: 1, semester: 1, status: 1 }
);
timetableSchema.index(
    { program: 1, course: 1, department: 1, semester: 1, isActive: 1 }
);

module.exports = mongoose.model('Timetable', timetableSchema);
