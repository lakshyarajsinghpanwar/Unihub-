const mongoose = require('mongoose');

const campusLocationSchema = mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Please add a location name']
    },
    type: {
        type: String,
        enum: ['Department', 'Hostel', 'Lab', 'Classroom', 'Admin', 'Other'],
        required: true
    },
    latitude: {
        type: Number,
        required: true
    },
    longitude: {
        type: Number,
        required: true
    },
    description: {
        type: String
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('CampusLocation', campusLocationSchema);
