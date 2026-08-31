const mongoose = require('mongoose');

const circularSchema = mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Circular title is required']
    },
    content: {
        type: String,
        required: [true, 'Circular content is required']
    },
    category: {
        type: String,
        enum: ['Circular', 'Notice', 'Announcement', 'Memo'],
        default: 'Circular'
    },
    audienceScope: {
        type: String,
        enum: ['All', 'Students', 'Faculty', 'Staff', 'Administrative Staff', 'Teaching Staff'],
        default: 'All'
    },
    department: { type: String },
    attachmentUrl: { type: String },
    priority: {
        type: String,
        enum: ['Low', 'Medium', 'High'],
        default: 'Medium'
    },

    isPublished: { type: Boolean, default: false },
    status: {
        type: String,
        enum: ['Draft', 'Published', 'Expired', 'Archived'],
        default: 'Draft'
    },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    publishedByName: { type: String },
    publishedAt: { type: Date },
    expiredAt: { type: Date },
    archivedAt: { type: Date },
    expiryDate: { type: Date },

    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    createdByName: { type: String },
    createdByPosition: { type: String }
}, {
    timestamps: true
});

circularSchema.index({ isPublished: 1, createdAt: -1 });
circularSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Circular', circularSchema);