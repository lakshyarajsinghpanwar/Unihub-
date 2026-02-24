const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Please add a name']
    },
    email: {
        type: String,
        required: [true, 'Please add an email'],
        unique: true
    },
    password: {
        type: String,
        required: [true, 'Please add a password']
    },
    role: {
        type: String,
        enum: ['student', 'faculty', 'staff', 'admin'],
        default: 'student'
    },

    // Common fields for all roles
    personalEmail: {
        type: String
    },
    phoneNumber: {
        type: String
    },
    dob: {
        type: Date
    },
    gender: {
        type: String,
        enum: ['Male', 'Female', 'Other']
    },
    bloodGroup: {
        type: String,
        enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
    },
    currentAddress: {
        type: String
    },
    permanentAddress: {
        type: String
    },
    city: {
        type: String
    },
    state: {
        type: String
    },
    pincode: {
        type: String
    },

    // Student specific fields
    enrollmentNo: {
        type: String,
        unique: true,
        sparse: true
    },
    department: {
        type: String
    },
    course: {
        type: String,
        enum: ['B.Tech', 'M.Tech', 'BCA', 'MCA', 'B.Sc', 'M.Sc', 'Diploma']
    },
    semester: {
        type: Number,
        min: 1,
        max: 8
    },
    year: {
        type: Number,
        min: 1,
        max: 4
    },
    division: {
        type: String
    },
    fatherName: {
        type: String
    },
    motherName: {
        type: String
    },
    parentPhoneNumber: {
        type: String
    },
    emergencyContact: {
        type: String
    },
    isHostelite: {
        type: Boolean,
        default: false
    },
    hostelBlock: {
        type: String
    },
    roomNumber: {
        type: String
    },

    // Faculty specific fields
    divisions: [{
        type: String
    }],
    facultyPosition: {
        type: String,
        enum: ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Visiting Faculty']
    },
    subjects: [{
        type: String
    }],
    qualification: {
        type: String
    },
    experience: {
        type: Number // Years of experience
    },
    specialization: {
        type: String
    },
    joiningDate: {
        type: Date
    },

    // Staff specific fields
    staffPosition: {
        type: String
    },
    staffDepartment: {
        type: String
    },
    staffType: {
        type: String,
        enum: ['Administrative', 'Technical', 'Support', 'Maintenance', 'Security', 'Other']
    },

    // Generic
    profilePicture: {
        type: String,
        default: ''
    }
}, {
    timestamps: true
});

// Encrypt password using bcrypt
userSchema.pre('save', async function () {
    if (!this.isModified('password')) {
        return;
    }

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

// Match user entered password to hashed password in database
userSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
