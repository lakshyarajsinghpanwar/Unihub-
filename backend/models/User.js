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
        unique: true,
        lowercase: true,
        trim: true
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

    // ── Identification & Personal Records ─────────────────────────────────────
    idType: {
        type: String,
        enum: ['Aadhaar Card', 'PAN Card', 'Passport', 'Voter ID', 'Driving License', 'ABC ID', 'National ID', 'Other'],
        default: 'Aadhaar Card'
    },
    idNumber: {
        type: String
    },
    nationalId: {
        type: String // Preserved for backward compatibility
    },
    alternatePhone: {
        type: String
    },

    // ── Verification & Account Status ──────────────────────────────────────────
    verificationStatus: {
        type: String,
        enum: ['UNVERIFIED', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'OVERDUE', 'RESTRICTED'],
        default: 'UNVERIFIED'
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

    // Student specific fields
    enrollmentNo: {
        type: String,
        unique: true,
        sparse: true
    },
    admissionType: {
        type: String,
        enum: ['Regular', 'Lateral Entry', 'Diploma Entry', 'Transfer', 'International'],
        default: 'Regular'
    },
    academicHistory: {
        tenth: {
            schoolName: { type: String },
            board: { type: String },
            passingYear: { type: Number },
            percentage: { type: Number },
            scoreType: { type: String, enum: ['Percentage', 'CGPA', 'Grade'], default: 'Percentage' },
            scoreValue: { type: Number },
            qualificationType: { type: String, default: '10th / Secondary' }
        },
        twelfth: {
            schoolName: { type: String },
            board: { type: String },
            passingYear: { type: Number },
            percentage: { type: Number },
            scoreType: { type: String, enum: ['Percentage', 'CGPA', 'Grade'], default: 'Percentage' },
            scoreValue: { type: Number },
            qualificationType: { type: String, default: '12th / Higher Secondary' }
        },
        diploma: {
            collegeName: { type: String },
            universityBoard: { type: String },
            passingYear: { type: Number },
            percentage: { type: Number },
            branch: { type: String }
        },
        undergraduate: {
            collegeName: { type: String },
            university: { type: String },
            passingYear: { type: Number },
            percentage: { type: Number },
            degree: { type: String },
            specialization: { type: String }
        }
    },
    department: {
        type: String
    },
    course: {
        type: String,
        enum: [
            'B.Tech', 'B.Sc', 'BCA', 'BBA', 'B.Com',
            'M.Tech', 'M.Sc', 'MCA', 'MBA',
            'PhD',
            'Diploma in Engineering', 'Diploma in Computer Engineering', 'Diploma in Information Technology',
            'Diploma in Mechanical Engineering', 'Diploma in Civil Engineering', 
            'Diploma in Electrical Engineering', 'Diploma in Electronics Engineering'
        ]
    },
    programs: {
        type: String,
        enum: ['UG', 'PG', 'Doctoral Programs', 'Diploma']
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
    hostelStatus: {
        type: String,
        enum: ['Allocated', 'CheckedIn', 'Out', ''],
        default: ''
    },
    studentStatus: {
        type: String,
        enum: ['Active', 'Inactive', 'Graduated', 'Suspended', 'Withdrawn'],
        default: 'Active'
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
    areaOfExpertise: {
        type: String
    },
    researchArea: {
        type: String
    },
    publications: {
        type: String
    },
    assignedYear: {
        type: Number
    },
    assignedSemester: {
        type: Number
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
    
    // 1. Registrar
    universitySectionAssigned: [{ type: String }],
    documentAuthorizationLevel: { type: String },
    academicCalendarManagementAccess: { type: String },
    studentRecordsManagementAccess: { type: String },
    degreeCertificateIssuanceAuthority: { type: String },

    // 2. Examination Officer
    examSectionAssigned: [{ type: String }],
    resultManagementAccess: { type: String },
    examScheduleManagementAccess: { type: String },
    questionPaperUploadAuthority: { type: String },
    examHallAllocationAuthority: { type: String },
    resultPublicationAuthority: { type: String },

    // 3. Librarian
    librarySectionAssigned: [{ type: String }],
    bookInventoryAccess: { type: String },
    bookIssueReturnManagementAccess: { type: String },
    digitalLibraryManagementAccess: { type: String },
    libraryMembershipManagement: { type: String },

    // 4. IT Administrator
    systemAccessLevel: { type: String },
    serverManagementAccess: { type: String },
    databaseManagementAccess: { type: String },
    networkManagementAccess: { type: String },
    systemMaintenanceAuthority: { type: String },
    userAccountManagementAccess: { type: String },

    // 5. Hostel Warden
    hostelName: { type: String },
    // hostelBlock already exists globally
    hostelFloor: { type: String },
    roomResponsibilityRange: { type: String },
    hostelCapacity: { type: Number },
    hostelGender: { type: String },
    hostelDisciplineManagementAccess: { type: String },

    // 6. Finance Officer
    financialAuthorityLevel: { type: String },
    budgetManagementAccess: { type: String },
    feeCollectionManagement: { type: String },
    scholarshipManagementAccess: { type: String },
    financialReportAccess: { type: String },

    // 7. Placement Officer
    companyCoordinationAccess: { type: String },
    placementDatabaseAccess: { type: String },
    internshipManagementAccess: { type: String },
    studentPlacementEligibilityManagement: { type: String },
    companyVisitSchedulingAccess: { type: String },

    // 8. Transport Manager
    fleetManagementAccess: { type: String },
    routeManagementAccess: { type: String },
    vehicleAllocationManagement: { type: String },
    driverAssignmentAccess: { type: String },
    transportScheduleManagement: { type: String },

    // 9. Security Officer
    securityZone: { type: String },
    surveillanceAccess: { type: String },
    incidentReportingAccess: { type: String },
    securityStaffManagementAccess: { type: String },
    emergencyResponseAuthority: { type: String },

    // Admin specific fields
    adminId: {
        type: String
    },
    adminRole: {
        type: String,
        enum: ['Super Admin', 'System Admin', 'Academic Admin', 'Department Admin']
    },
    adminDepartment: {
        type: String
    },
    adminEmploymentLevel: {
        type: String,
        enum: ['Permanent', 'Temporary', 'Contract']
    },
    adminWorkStatus: {
        type: String,
        enum: ['Active', 'On Leave', 'Suspended']
    },
    adminShiftTiming: {
        type: String,
        enum: ['7:30 AM – 2:30 PM', '9:30 AM – 4:20 PM', 'Full Time']
    },
    officeLocation: {
        type: String
    },
    permissions: [{
        type: String,
        enum: [
            'User Management Access',
            'Student Records Management',
            'Teaching Staff Management',
            'Non-Teaching Staff Management',
            'Timetable Management',
            'Academic Calendar Management',
            'Subject Master Management',
            'System Configuration Access',
            'Database Management Access'
        ]
    }],

    // Generic
    profilePicture: {
        type: String,
        default: ''
    },

    // Security & Session Lockout
    failedLoginAttempts: {
        type: Number,
        default: 0
    },
    lockUntil: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

// Compound unique index for students: rollNumber must be unique within (department, semester, division)
userSchema.index(
    { department: 1, semester: 1, division: 1, rollNumber: 1 },
    { 
        unique: true, 
        partialFilterExpression: { role: 'student', rollNumber: { $exists: true } } 
    }
);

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
