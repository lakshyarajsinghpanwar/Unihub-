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

    // ── Shared fields for Teaching & Non-Teaching Staff ──────────────────────
    staffId: {
        type: String,
        sparse: true
    },
    maritalStatus: {
        type: String,
        enum: ['Single', 'Married', 'Divorced', 'Widowed']
    },
    nationalId: {
        type: String
    },
    alternatePhone: {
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
    rollNumber: {
        type: Number
    },
    admissionYear: {
        type: Date
    },
    studentSpecialization: {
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
    bedNumber: {
        type: String
    },

    // Faculty specific fields
    divisions: [{
        type: String
    }],
    facultyPosition: {
        type: String,
        enum: ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'HOD', 'Dean', 'Teaching Assistant', 'Lab Instructor']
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
    employmentType: {
        type: String,
        enum: ['Full Time', 'Part Time', 'Contract']
    },
    workStatus: {
        type: String,
        enum: ['Active', 'On Leave', 'Retired']
    },
    officeRoomNumber: {
        type: String
    },
    shiftTiming: {
        type: String
    },

    // Staff specific fields
    staffPosition: {
        type: String
    },
    staffDepartment: {
        type: String
    },
    staffType: {
        type: String
    },

    // Position Specific Dynamic Fields
    // 1. Hostel Warden
    hostelName: { type: String },
    hostelType: { type: String, enum: ['Boys', 'Girls'] },
    // hostelBlock: { type: String }, // Already exists in shared fields or student section
    hostelFloor: { type: String },
    totalRoomsManaged: { type: Number },

    // 2. Librarian
    libraryName: { type: String },
    librarySection: { type: String },
    libraryWorkingShift: { type: String },

    // 3. Finance Officer
    financeDepartmentOffice: { type: String },
    accountSection: { type: String },
    authorizationLevel: { type: String },

    // 4. Placement Officer
    placementCellName: { type: String },
    industryPartnerships: { type: String },
    placementOfficeLocation: { type: String },

    // 5. Transport Manager
    transportOffice: { type: String },
    numberOfBusesManaged: { type: Number },
    driverManagementAccess: { type: Boolean },

    // 6. Security Officer
    securityZone: { type: String },
    securityShiftTiming: { type: String },
    numberOfSecurityStaffManaged: { type: Number },

    // 7. IT Administrator
    itOfficeLocation: { type: String },
    systemAccessLevel: { type: String },
    serverAccessPermission: { type: String },

    // 8. Examination Officer
    examCellOffice: { type: String },
    examResponsibilityArea: { type: String },
    examSystemAccess: { type: String },

    // 9. Administrative Officer
    officeSection: { type: String },
    administrativeArea: { type: String },
    reportingDepartment: { type: String },

    // 10. Registrar
    registrarOfficeLocation: { type: String },
    academicAuthorityLevel: { type: String },
    administrativeAuthorityLevel: { type: String },

    // Admin specific fields
    adminRole: {
        type: String
    },
    adminDepartment: {
        type: String
    },
    officeLocation: {
        type: String
    },
    adminLevel: {
        type: String,
        enum: ['Super Admin', 'System Admin', 'Department Admin']
    },
    permissions: [{
        type: String,
        enum: ['Manage Students', 'Manage Staff', 'Manage Courses', 'Manage Notifications', 'Manage Complaints', 'Manage Hostel']
    }],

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
