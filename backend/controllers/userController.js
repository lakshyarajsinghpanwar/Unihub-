const User = require('../models/User');
const { normalizeDepartmentName } = require('../utils/departmentUtils');

// @desc    Get all users
// @route   GET /api/users
// @access  Private/Admin
const getUsers = async (req, res) => {
    const users = await User.find({}).select('-password');
    res.json(users);
};

// @desc    Get single user
// @route   GET /api/users/:id
// @access  Private/Admin/Staff
const getUserById = async (req, res) => {
    const user = await User.findById(req.params.id).select('-password');
    if (user) {
        res.json(user);
    } else {
        res.status(404);
        throw new Error('User not found');
    }
};

// @desc    Delete user
// @route   DELETE /api/users/:id
// @access  Private/Admin
const deleteUser = async (req, res) => {
    const user = await User.findById(req.params.id);

    if (user) {
        await user.deleteOne();
        res.json({ message: 'User removed' });
    } else {
        res.status(404);
        throw new Error('User not found');
    }
}

// @desc    Update user
// @route   PUT /api/users/:id
// @access  Private/Admin
const updateUser = async (req, res) => {
    const user = await User.findById(req.params.id);

    if (user) {
        // Basic Info
        user.name = req.body.name || user.name;
        user.email = req.body.email || user.email;
        user.personalEmail = req.body.personalEmail || user.personalEmail;
        user.role = req.body.role || user.role;
        user.phoneNumber = req.body.phoneNumber || user.phoneNumber;
        user.dob = req.body.dob || user.dob;
        user.gender = req.body.gender || user.gender;
        user.bloodGroup = req.body.bloodGroup || user.bloodGroup;

        // Address
        user.currentAddress = req.body.currentAddress || user.currentAddress;
        user.permanentAddress = req.body.permanentAddress || user.permanentAddress;
        user.city = req.body.city || user.city;
        user.state = req.body.state || user.state;
        user.pincode = req.body.pincode || user.pincode;

        // Role-specific field updates
        if (user.role === 'student') {
            user.enrollmentNo = req.body.enrollmentNo || user.enrollmentNo;
            user.department = req.body.department ? normalizeDepartmentName(req.body.department) : user.department;
            user.course = req.body.course || user.course;
            user.programs = req.body.programs || user.programs;
            user.semester = req.body.semester || user.semester;
            user.year = req.body.year || user.year;
            user.division = req.body.division || user.division;
            user.fatherName = req.body.fatherName || user.fatherName;
            user.motherName = req.body.motherName || user.motherName;
            user.parentPhoneNumber = req.body.parentPhoneNumber || user.parentPhoneNumber;
            user.emergencyContact = req.body.emergencyContact || user.emergencyContact;
            user.isHostelite = req.body.isHostelite !== undefined ? req.body.isHostelite : user.isHostelite;
            user.hostelBlock = req.body.hostelBlock || user.hostelBlock;
            user.roomNumber = req.body.roomNumber || user.roomNumber;
        } else if (user.role === 'faculty') {
            user.department = req.body.department ? normalizeDepartmentName(req.body.department) : user.department;
            user.course = req.body.course || user.course;
            user.divisions = req.body.divisions || user.divisions;
            user.facultyPosition = req.body.facultyPosition || user.facultyPosition;
            user.subjects = req.body.subjects || user.subjects;
            user.qualification = req.body.qualification || user.qualification;
            user.experience = req.body.experience || user.experience;
            user.specialization = req.body.specialization || user.specialization;
            user.joiningDate = req.body.joiningDate || user.joiningDate;
        } else if (user.role === 'staff') {
            user.staffPosition = req.body.staffPosition || user.staffPosition;
            user.staffDepartment = req.body.staffDepartment || user.staffDepartment;
            user.staffType = req.body.staffType || user.staffType;
            user.joiningDate = req.body.joiningDate || user.joiningDate;
        }

        const updatedUser = await user.save();

        res.json({
            _id: updatedUser._id,
            name: updatedUser.name,
            email: updatedUser.email,
            role: updatedUser.role,
            // Returning full user object for the frontend to update its state
            ...updatedUser._doc
        });
    } else {
        res.status(404);
        throw new Error('User not found');
    }
}

// @desc    Change user password
// @route   PUT /api/users/change-password
// @access  Private
const changePassword = async (req, res) => {
    const { oldPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id);

    if (user && (await user.matchPassword(oldPassword))) {
        user.password = newPassword;
        await user.save();
        res.json({ message: 'Password updated successfully' });
    } else {
        res.status(401);
        throw new Error('Invalid old password');
    }
};

// @desc    Get students by division
// @route   GET /api/users/students/:division
// @access  Private/Faculty/Admin
const getStudentsByDivision = async (req, res) => {
    const students = await User.find({
        role: 'student',
        division: req.params.division
    })
        .select('name rollNumber _id')
        .sort({ rollNumber: 1 });

    res.json(students);
};

const getNextRollNumber = async (req, res) => {
    const { department, semester } = req.query;

    if (!department || !semester) {
        res.status(400);
        throw new Error('Please provide department and semester');
    }

    // Count total students in this department and semester
    const totalStudents = await User.countDocuments({
        role: 'student',
        department,
        semester: Number(semester)
    });

    if (totalStudents >= 720) {
        res.status(400);
        throw new Error('Maximum student capacity reached for this department and semester.');
    }

    const divisionNumber = Math.floor(totalStudents / 72) + 1;
    const rollNumber = (totalStudents % 72) + 1;

    res.json({ divisionNumber, rollNumber });
};

const DEPARTMENT_CODES = {
    // B.Tech
    'Computer Science & Engineering': '105',
    'Information Technology': '106',
    'Artificial Intelligence & Data Science': '107',
    'Electronics & Communication Engineering': '108',
    'Mechanical Engineering': '109',
    'Civil Engineering': '110',
    'Electrical Engineering': '111',
    // BCA
    'Computer Applications': '205',
    // BBA
    'Business Administration': '305',
    'Marketing': '306',
    'Finance': '307',
    'Human Resource Management': '308',
    // M.Tech
    'Computer Science & Engineering': '405',
    'Data Science': '406',
    'Artificial Intelligence': '407',
    'VLSI Design': '408',
    'Structural Engineering': '409',
    // MBA
    'Marketing': '505',
    'Finance': '506',
    'Human Resources': '507',
    'Operations Management': '508',
    'Business Analytics': '509',
    // Diploma
    'Computer Engineering': '605',
    'Information Technology': '606',
    'Mechanical Engineering': '607',
    'Civil Engineering': '608',
    'Electrical Engineering': '609',
    'Electronics Engineering': '610',
    'Automobile Engineering': '611'
};

const SPECIALIZATION_CODES = {
    'Computer Science & Engineering': {
        'Artificial Intelligence': '151',
        'Data Science': '152',
        'Cyber Security': '153',
        'Cloud Computing': '154',
        'Machine Learning': '155',
        'Internet of Things': '156'
    },
    'Information Technology': {
        'Data Analytics': '161',
        'Cyber Security': '162',
        'Cloud Technology': '163',
        'Software Engineering': '164'
    },
    'Artificial Intelligence & Data Science': {
        'Machine Learning': '171',
        'Deep Learning': '172',
        'Big Data Analytics': '173',
        'AI Systems': '174'
    },
    'Mechanical Engineering': {
        'Thermal Engineering': '191',
        'Robotics': '192',
        'Automobile Engineering': '193',
        'Manufacturing Engineering': '194'
    },
    'Civil Engineering': {
        'Structural Engineering': '201',
        'Environmental Engineering': '202',
        'Transportation Engineering': '203',
        'Geotechnical Engineering': '204'
    }
};

const getNextEnrollmentNumber = async (req, res) => {
    const rawDept = req.query.department;
    const department = normalizeDepartmentName(rawDept);
    const { admissionYear, studentSpecialization } = req.query;

    if (!department || !admissionYear) {
        res.status(400);
        throw new Error('Please provide department and admission year');
    }

    const deptCode = DEPARTMENT_CODES[department];
    if (!deptCode) {
        res.status(400);
        throw new Error('Invalid department or department code not found');
    }

    let code = deptCode;
    if (studentSpecialization && studentSpecialization !== 'Core') {
        const specCodes = SPECIALIZATION_CODES[department];
        if (specCodes && specCodes[studentSpecialization]) {
            code = specCodes[studentSpecialization];
        } else {
            res.status(400);
            throw new Error(`Specialization code not found for ${studentSpecialization} in ${department}`);
        }
    }

    const fullYear = new Date(admissionYear).getFullYear();
    if (isNaN(fullYear)) {
        res.status(400);
        throw new Error('Invalid admission year format');
    }

    const enrollmentPrefix = `${fullYear}${code}`;

    // Find the student with the highest NNNN for this year and code
    // Enrollment format: YYYYCCCNNNN
    const latestStudent = await User.findOne({
        role: 'student',
        enrollmentNo: new RegExp(`^${enrollmentPrefix}`)
    }).sort({ enrollmentNo: -1 });

    let nextSequence = 1;
    if (latestStudent && latestStudent.enrollmentNo) {
        // Enrollment number is now YYYYCCCNNNN (11 digits)
        const lastFour = parseInt(latestStudent.enrollmentNo.slice(-4));
        if (!isNaN(lastFour)) {
            nextSequence = lastFour + 1;
        }
    }

    if (nextSequence > 5000) {
        res.status(400);
        throw new Error('Maximum enrollment capacity reached for this specialization.');
    }

    const formattedSequence = nextSequence.toString().padStart(4, '0');
    const enrollmentNo = `${enrollmentPrefix}${formattedSequence}`;

    res.json({ enrollmentNo });
};

const getNextStaffId = async (req, res) => {
    const rawDept = req.query.department;
    const department = normalizeDepartmentName(rawDept);
    const { dob } = req.query;

    if (!department || !dob) {
        res.status(400);
        throw new Error('Please provide department and dob');
    }

    const deptCode = DEPARTMENT_CODES[department];
    if (!deptCode) {
        res.status(400);
        throw new Error('Invalid department or department code not found');
    }

    const birthYear = new Date(dob).getFullYear();
    if (isNaN(birthYear)) {
        res.status(400);
        throw new Error('Invalid dob format');
    }

    const staffIdPrefix = `${birthYear}${deptCode}`;

    const latestStaff = await User.findOne({
        role: 'faculty',
        staffId: new RegExp(`^${staffIdPrefix}`)
    }).sort({ staffId: -1 });

    let nextSequence = 1;
    if (latestStaff && latestStaff.staffId) {
        const lastFour = parseInt(latestStaff.staffId.slice(-4));
        if (!isNaN(lastFour)) {
            nextSequence = lastFour + 1;
        }
    }

    if (nextSequence > 1000) {
        res.status(400);
        throw new Error('Maximum staff capacity reached for this department.');
    }

    const formattedSequence = nextSequence.toString().padStart(4, '0');
    const staffId = `${staffIdPrefix}${formattedSequence}`;

    res.json({ staffId });
};

// Non-teaching staff position codes (mirrors frontend constants)
const STAFF_POSITION_CODES = {
    'Registrar': '101',
    'Administrative Officer': '102',
    'Examination Officer': '103',
    'Librarian': '104',
    'IT Administrator': '105',
    'Finance Officer': '106',
    'Placement Officer': '107',
    'Transport Manager': '108',
    'Security Officer': '109',
    'Hostel Warden': '111'
};

const getNextAdminId = async (req, res) => {
    const { dob, adminRole, adminDepartment } = req.query;

    if (!dob || !adminRole) {
        res.status(400);
        throw new Error('Please provide dob and adminRole');
    }

    const ADMIN_ROLE_CODES = {
        'Super Admin': '121',
        'System Admin': '122',
        'Academic Admin': '123'
    };

    let roleOrDeptCode = '';
    
    if (adminRole === 'Department Admin') {
        if (!adminDepartment) {
            res.status(400);
            throw new Error('Department is required for Department Admin role');
        }
        roleOrDeptCode = DEPARTMENT_CODES[adminDepartment];
        if (!roleOrDeptCode) {
            res.status(400);
            throw new Error('Invalid department or code not found');
        }
    } else {
        roleOrDeptCode = ADMIN_ROLE_CODES[adminRole];
        if (!roleOrDeptCode) {
            res.status(400);
            throw new Error('Invalid Admin Role or code not found');
        }
    }

    const birthYear = new Date(dob).getFullYear();
    if (isNaN(birthYear)) {
        res.status(400);
        throw new Error('Invalid dob format');
    }

    const adminIdPrefix = `${birthYear}${roleOrDeptCode}`;

    // Find the highest admin ID matching the prefix for admin users
    const latestAdmin = await User.findOne({
        role: 'admin',
        adminId: new RegExp(`^${adminIdPrefix}`)
    }).sort({ adminId: -1 });

    let nextSequence = 1;
    if (latestAdmin && latestAdmin.adminId) {
        // Extract the sequence number, which is the last 3 digits for admin
        const lastThree = parseInt(latestAdmin.adminId.slice(-3));
        if (!isNaN(lastThree)) {
            nextSequence = lastThree + 1;
        }
    }

    if (nextSequence > 100) {
        res.status(400);
        throw new Error('Maximum admin capacity reached for this role.');
    }

    // Format sequence as 3 digits
    const formattedSequence = nextSequence.toString().padStart(3, '0');
    const newAdminId = `${adminIdPrefix}${formattedSequence}`;

    res.json({ adminId: newAdminId });
};

const getNextNonTeachingStaffId = async (req, res) => {
    const { dob, staffPosition } = req.query;

    if (!dob || !staffPosition) {
        res.status(400);
        throw new Error('Please provide dob and staffPosition');
    }

    const positionCode = STAFF_POSITION_CODES[staffPosition];
    if (!positionCode) {
        res.status(400);
        throw new Error('Invalid staffPosition or position code not found');
    }

    const birthYear = new Date(dob).getFullYear();
    if (isNaN(birthYear)) {
        res.status(400);
        throw new Error('Invalid dob format');
    }

    const staffIdPrefix = `${birthYear}${positionCode}`;

    const latestStaff = await User.findOne({
        role: 'staff',
        staffId: new RegExp(`^${staffIdPrefix}`)
    }).sort({ staffId: -1 });

    let nextSequence = 1;
    if (latestStaff && latestStaff.staffId) {
        const lastFour = parseInt(latestStaff.staffId.slice(-4));
        if (!isNaN(lastFour)) {
            nextSequence = lastFour + 1;
        }
    }

    if (nextSequence > 1000) {
        res.status(400);
        throw new Error('Maximum staff capacity reached for this position.');
    }

    const formattedSequence = nextSequence.toString().padStart(4, '0');
    const newStaffId = `${staffIdPrefix}${formattedSequence}`;

    res.json({ staffId: newStaffId });
};

module.exports = {
    getUsers,
    getUserById,
    deleteUser,
    updateUser,
    changePassword,
    getStudentsByDivision,
    getNextRollNumber,
    getNextEnrollmentNumber,
    getNextStaffId,
    getNextNonTeachingStaffId,
    getNextAdminId
};
