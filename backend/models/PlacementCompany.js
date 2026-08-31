const mongoose = require('mongoose');

const companyContactSchema = new mongoose.Schema({
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    phone: { type: String, default: '' },
    designation: { type: String, default: '' }
}, { _id: false });

const placementCompanySchema = mongoose.Schema({
    name: { type: String, required: [true, 'Please add a company name'], trim: true },
    industry: { type: String, default: '' },
    website: { type: String, default: '' },
    location: { type: String, default: '' },
    description: { type: String, default: '' },
    contactPerson: companyContactSchema,
    hr: companyContactSchema,
    convenor: { type: String, default: '' },
    status: {
        type: String,
        enum: ['Active', 'Inactive'],
        default: 'Active'
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

module.exports = mongoose.model('PlacementCompany', placementCompanySchema);