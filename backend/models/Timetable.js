const mongoose = require('mongoose');

const slotEntrySchema = new mongoose.Schema({
    slotNumber: { type: Number, min: 1, max: 6 },
    subject: { type: String, default: '' },
    teachingStaff: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    teachingStaffName: { type: String, default: '' },
    isLab: { type: Boolean, default: false },
    labSlotLength: { type: Number, default: 1, enum: [1, 2] },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', default: null },
    roomName: { type: String, default: '' },
    isEmpty: { type: Boolean, default: true }
}, { _id: false });

const dayScheduleSchema = new mongoose.Schema({
    day: {
        type: String,
        required: true,
        enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    },
    slots: { type: [slotEntrySchema], default: () => Array(6).fill(null).map(() => ({})) }
}, { _id: false });

const divisionScheduleSchema = new mongoose.Schema({
    division: { type: String, required: true },
    schedule: [dayScheduleSchema]
}, { _id: false });

const timetableOptionSchema = new mongoose.Schema({
    optionIndex: { type: Number, required: true },
    divisions: [divisionScheduleSchema]
}, { _id: false });

const timetableSchema = new mongoose.Schema({
    department: { type: String, required: true },
    semester: { type: Number, required: true, min: 1, max: 8 },
    program: { type: String, required: true },
    course: { type: String, required: true },
    slotPattern: { type: String, required: true, enum: ['A', 'B'] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
        type: String,
        default: 'draft',
        enum: ['draft', 'pending_approval', 'approved', 'rejected', 'published']
    },
    generatedOptions: [timetableOptionSchema],
    selectedOptionIndex: { type: Number, default: null },
    publishedSchedule: [divisionScheduleSchema],
    // Snapshot of the last published schedule — served to students/faculty
    // while a new draft is pending approval and not yet published.
    previousPublishedSchedule: { type: [divisionScheduleSchema], default: [] },
    previousSlotPattern: { type: String, default: '' },
    deanApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    rejectionReason: { type: String, default: '' },
    submittedAt: { type: Date },
    publishedAt: { type: Date }
}, { timestamps: true });

// One timetable per program+course+dept+semester+pattern (Pattern A & B can coexist)
timetableSchema.index({ program: 1, course: 1, department: 1, semester: 1, slotPattern: 1 }, { unique: true });

module.exports = mongoose.model('Timetable', timetableSchema);
