const mongoose = require('mongoose');

// A Book is a TITLE-level record. Physical copies live in BookCopy so one
// title can legitimately have many copies without duplicating metadata.
const bookSchema = mongoose.Schema({
    bookId: {
        type: String,
        required: [true, 'Please add a book ID'],
        unique: true,
        trim: true,
        uppercase: true
    },
    isbn: {
        type: String,
        trim: true,
        default: ''
    },
    title: {
        type: String,
        required: [true, 'Please add a title'],
        trim: true
    },
    author: {
        type: String,
        trim: true,
        default: ''
    },
    publisher: {
        type: String,
        trim: true,
        default: ''
    },
    edition: {
        type: String,
        trim: true,
        default: ''
    },
    category: {
        type: String,
        trim: true,
        default: ''
    },
    subject: {
        type: String,
        trim: true,
        default: ''
    },
    language: {
        type: String,
        trim: true,
        default: 'English'
    },
    publicationYear: {
        type: Number
    },
    shelfLocation: {
        type: String,
        trim: true,
        default: ''
    },
    description: {
        type: String,
        default: ''
    },
    status: {
        type: String,
        enum: ['Active', 'Inactive', 'Retired'],
        default: 'Active'
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Book', bookSchema);