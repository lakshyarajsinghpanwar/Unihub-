const mongoose = require('mongoose');

const documentChunkSchema = new mongoose.Schema({
    sourceId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },
    sourceType: {
        type: String,
        enum: ['Note', 'Circular', 'Assignment', 'Syllabus', 'Policy', 'AcademicCalendar'],
        required: true,
        index: true
    },
    title: {
        type: String,
        required: true
    },
    chunkIndex: {
        type: Number,
        required: true
    },
    totalChunks: {
        type: Number,
        required: true
    },
    content: {
        type: String,
        required: true
    },
    keywords: [{
        type: String,
        index: true
    }],
    // Security & Scope Metadata
    department: {
        type: String,
        index: true
    },
    course: {
        type: String
    },
    subject: {
        type: String,
        index: true
    },
    semester: {
        type: Number,
        index: true
    },
    division: {
        type: String
    },
    allowedRoles: [{
        type: String,
        enum: ['all', 'student', 'faculty', 'staff', 'admin']
    }],
    targetPosition: {
        type: String
    },
    uploader: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    isPublished: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

documentChunkSchema.index({ department: 1, semester: 1, subject: 1 });
documentChunkSchema.index({ content: 'text', title: 'text', keywords: 'text' });

module.exports = mongoose.model('DocumentChunk', documentChunkSchema);
