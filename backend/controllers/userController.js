const User = require('../models/User');
const Department = require('../models/Department');
const { normalizeDepartmentName } = require('../utils/departmentUtils');
const { getPermissionsForAdminRole } = require('../config/adminPermissions');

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
        // Department Admin cannot delete users
        if (req.user?.adminRole === 'Department Admin') {
            return res.status(403).json({ message: 'Access denied: Department Admins do not have deletion authority.' });
        }
        await User.deleteOne({ _id: user._id });
        res.json({ message: 'User removed' });
    } else {
        res.status(404);
        throw new Error('User not found');
    }
};

// @desc    Update user
// @route   PUT /api/users/:id
// @access  Private/Admin
const updateUser = async (req, res) => {
    const user = await User.findById(req.params.id);

    if (user) {
        // Department Admin scope verification
        if (req.user?.adminRole === 'Department Admin') {
            const adminDept = normalizeDepartmentName(req.user.adminDepartment || '');
            const targetDept = normalizeDepartmentName(user.department || user.staffDepartment || '');
            if (user.role === 'admin' || !adminDept || targetDept !== adminDept) {
                return res.status(403).json({ message: 'Access denied: You can only manage staff/students within your assigned department.' });
            }
            // Cannot elevate role or change department
            req.body.role = user.role;
            if (req.body.department) req.body.department = user.department;
            if (req.body.staffDepartment) req.body.staffDepartment = user.staffDepartment;
        }

        // System Admin privilege escalation guard
        if (req.user?.adminRole === 'System Admin') {
            const { ADMIN_ROLE_PERMISSIONS } = require('../config/adminPermissions');
            const systemAdminPerms = ADMIN_ROLE_PERMISSIONS['System Admin'];
            // Block changing own adminRole to a higher-privilege role
            if (req.body.adminRole && req.body.adminRole !== 'System Admin') {
                return res.status(403).json({ message: 'Access denied: System Admin cannot change admin roles.' });
            }
            // Block injecting arbitrary permissions
            if (req.body.permissions) {
                const requestedPerms = Array.isArray(req.body.permissions) ? req.body.permissions : [];
                const hasUnauthorized = requestedPerms.some(p => !systemAdminPerms.includes(p));
                if (hasUnauthorized) {
                    return res.status(403).json({ message: 'Access denied: System Admin cannot grant permissions outside its role.' });
                }
            }
        }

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
        } else if (user.role === 'admin') {
            user.adminRole = req.body.adminRole || user.adminRole;
            user.adminDepartment = req.body.adminDepartment ? normalizeDepartmentName(req.body.adminDepartment) : user.adminDepartment;
            user.adminEmploymentLevel = req.body.adminEmploymentLevel || user.adminEmploymentLevel;
            user.adminWorkStatus = req.body.adminWorkStatus || user.adminWorkStatus;
            user.adminShiftTiming = req.body.adminShiftTiming || user.adminShiftTiming;
            user.officeLocation = req.body.officeLocation || user.officeLocation;
            if (user.adminRole) {
                user.permissions = getPermissionsForAdminRole(user.adminRole);
            }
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
    // B.Tech (Undergraduate Engineering — 700s)
    'Computer Science & Engineering': '705',
    'Information Technology': '706',
    'Artificial Intelligence & Data Science': '707',
    'Electronics & Communication Engineering': '708',
    'Mechanical Engineering': '709',
    'Civil Engineering': '710',
    'Electrical Engineering': '711',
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

const getDepartmentCodeFromDB = async (deptIdentifier) => {
    if (!deptIdentifier) return null;
    const normDept = normalizeDepartmentName(deptIdentifier);
    const deptDoc = await Department.findOne({
        $or: [
            { name: new RegExp(`^${normDept}$`, 'i') },
            { name: new RegExp(`^${deptIdentifier}$`, 'i') },
            { shortForm: new RegExp(`^${deptIdentifier}$`, 'i') },
            { code: String(deptIdentifier) }
        ]
    });
    if (deptDoc && deptDoc.code) return deptDoc.code;
    return DEPARTMENT_CODES[normDept] || DEPARTMENT_CODES[deptIdentifier] || null;
};

const { resolveStaffPositionCode, getStaffPositionNumeric } = require('../utils/codeRegistryValidator');

const getNextEnrollmentNumber = async (req, res) => {
    const rawDept = req.query.department;
    const department = normalizeDepartmentName(rawDept);
    const { admissionYear, studentSpecialization } = req.query;

    if (!department || !admissionYear) {
        res.status(400);
        throw new Error('Please provide department and admission year');
    }

    const deptCode = await getDepartmentCodeFromDB(department);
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

    // Find the student with the highest sequence for this year and code
    const latestStudent = await User.findOne({
        role: 'student',
        enrollmentNo: new RegExp(`^${enrollmentPrefix}`)
    }).sort({ enrollmentNo: -1 });

    let nextSequence = 1;
    if (latestStudent && latestStudent.enrollmentNo) {
        const lastFour = parseInt(latestStudent.enrollmentNo.slice(-4));
        if (!isNaN(lastFour)) {
            nextSequence = lastFour + 1;
        }
    }

    // Global collision avoidance loop across entire User collection
    let formattedSequence = nextSequence.toString().padStart(4, '0');
    let candidateEnrollment = `${enrollmentPrefix}${formattedSequence}`;
    let candidateEmail = `${candidateEnrollment.toLowerCase()}@university.edu`;

    while (await User.findOne({ $or: [{ email: candidateEmail }, { enrollmentNo: candidateEnrollment }, { staffId: candidateEnrollment }] })) {
        nextSequence++;
        if (nextSequence > 9000) {
            res.status(400);
            throw new Error('Maximum enrollment capacity reached for this specialization.');
        }
        formattedSequence = nextSequence.toString().padStart(4, '0');
        candidateEnrollment = `${enrollmentPrefix}${formattedSequence}`;
        candidateEmail = `${candidateEnrollment.toLowerCase()}@university.edu`;
    }

    res.json({ enrollmentNo: candidateEnrollment });
};

const getNextStaffId = async (req, res) => {
    const rawDept = req.query.department;
    const department = normalizeDepartmentName(rawDept);
    const { dob } = req.query;

    if (!department || !dob) {
        res.status(400);
        throw new Error('Please provide department and dob');
    }

    const deptCode = await getDepartmentCodeFromDB(department);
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

    // Global collision avoidance loop across entire User collection
    let formattedSequence = nextSequence.toString().padStart(4, '0');
    let candidateStaffId = `${staffIdPrefix}${formattedSequence}`;
    let candidateEmail = `${candidateStaffId.toLowerCase()}@university.edu`;

    while (await User.findOne({ $or: [{ email: candidateEmail }, { staffId: candidateStaffId }, { enrollmentNo: candidateStaffId }] })) {
        nextSequence++;
        if (nextSequence > 5000) {
            res.status(400);
            throw new Error('Maximum staff capacity reached for this department.');
        }
        formattedSequence = nextSequence.toString().padStart(4, '0');
        candidateStaffId = `${staffIdPrefix}${formattedSequence}`;
        candidateEmail = `${candidateStaffId.toLowerCase()}@university.edu`;
    }

    res.json({ staffId: candidateStaffId });
};

// Canonical Non-Teaching Staff Position Codes (Plain 3-digit numeric)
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
        roleOrDeptCode = await getDepartmentCodeFromDB(adminDepartment);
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
        const lastThree = parseInt(latestAdmin.adminId.slice(-3));
        if (!isNaN(lastThree)) {
            nextSequence = lastThree + 1;
        }
    }

    // Global collision avoidance loop
    let formattedSequence = nextSequence.toString().padStart(3, '0');
    let candidateAdminId = `${adminIdPrefix}${formattedSequence}`;
    let candidateEmail = `${candidateAdminId.toLowerCase()}@university.edu`;

    while (await User.findOne({ $or: [{ email: candidateEmail }, { adminId: candidateAdminId }] })) {
        nextSequence++;
        if (nextSequence > 900) {
            res.status(400);
            throw new Error('Maximum admin capacity reached for this role.');
        }
        formattedSequence = nextSequence.toString().padStart(3, '0');
        candidateAdminId = `${adminIdPrefix}${formattedSequence}`;
        candidateEmail = `${candidateAdminId.toLowerCase()}@university.edu`;
    }

    res.json({ adminId: candidateAdminId });
};

const getNextNonTeachingStaffId = async (req, res) => {
    const { dob, staffPosition } = req.query;

    if (!dob || !staffPosition) {
        res.status(400);
        throw new Error('Please provide dob and staffPosition');
    }

    const positionNumeric = getStaffPositionNumeric(staffPosition);
    if (!positionNumeric) {
        res.status(400);
        throw new Error('Invalid staffPosition or position code not found');
    }

    const birthYear = new Date(dob).getFullYear();
    if (isNaN(birthYear)) {
        res.status(400);
        throw new Error('Invalid dob format');
    }

    // Plain numeric Staff ID prefix: <birthYear><positionCode> (e.g. 2004105)
    const staffIdPrefix = `${birthYear}${positionNumeric}`;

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

    // Global collision avoidance loop across the entire User collection
    let formattedSequence = nextSequence.toString().padStart(4, '0');
    let candidateStaffId = `${staffIdPrefix}${formattedSequence}`;
    let candidateEmail = `${candidateStaffId.toLowerCase()}@university.edu`;

    while (await User.findOne({ $or: [{ email: candidateEmail }, { staffId: candidateStaffId }, { enrollmentNo: candidateStaffId }] })) {
        nextSequence++;
        if (nextSequence > 5000) {
            res.status(400);
            throw new Error('Maximum staff capacity reached for this position.');
        }
        formattedSequence = nextSequence.toString().padStart(4, '0');
        candidateStaffId = `${staffIdPrefix}${formattedSequence}`;
        candidateEmail = `${candidateStaffId.toLowerCase()}@university.edu`;
    }

    res.json({
        staffId: candidateStaffId,
        email: candidateEmail,
        positionCode: positionNumeric
    });
};

// @desc    Get all students with academic details (scoped for Department Admin)
// @route   GET /api/users/student-records
// @access  Private/Admin (requires 'Student Records Management' permission)
const getStudentsList = async (req, res) => {
    try {
        const { department, program, course, semester, year, specialization, search } = req.query;

        const filter = { role: 'student' };

        // Department scoping for Department Admin
        if (req.user?.adminRole === 'Department Admin') {
            const adminDept = req.user.adminDepartment;
            if (adminDept) {
                const normDept = normalizeDepartmentName(adminDept);
                filter.department = { $regex: new RegExp(`^${normDept}$`, 'i') };
            } else {
                return res.json([]);
            }
        } else if (department) {
            filter.department = { $regex: new RegExp(department, 'i') };
        }

        if (program) filter.programs = program;
        if (course) filter.course = course;
        if (semester) filter.semester = Number(semester);
        if (year) filter.year = Number(year);
        if (specialization) filter.studentSpecialization = specialization;
        if (search) {
            filter.$or = [
                { name: { $regex: new RegExp(search, 'i') } },
                { enrollmentNo: { $regex: new RegExp(search, 'i') } },
                { email: { $regex: new RegExp(search, 'i') } }
            ];
        }

        const students = await User.find(filter)
            .select(
                'name enrollmentNo rollNumber email department course programs semester year division ' +
                'studentSpecialization admissionYear adminWorkStatus isHostelite phoneNumber currentAddress personalEmail gender bloodGroup'
            )
            .sort({ department: 1, semester: 1, division: 1, rollNumber: 1 });

        res.json(students);
    } catch (error) {
        console.error('Error fetching student records:', error);
        res.status(500).json({ message: 'Server error while fetching student records' });
    }
};

// @desc    Get teaching staff with department scoping
// @route   GET /api/users/teaching-staff
// @access  Private/Admin (requires 'Teaching Staff Management' permission)
const getTeachingStaffList = async (req, res) => {
    try {
        const { department, position, search } = req.query;
        const filter = { role: 'faculty' };

        // Department scoping for Department Admin
        if (req.user?.adminRole === 'Department Admin') {
            const adminDept = req.user.adminDepartment;
            if (adminDept) {
                const normDept = normalizeDepartmentName(adminDept);
                filter.department = { $regex: new RegExp(`^${normDept}$`, 'i') };
            } else {
                return res.json([]);
            }
        } else if (department) {
            filter.department = { $regex: new RegExp(department, 'i') };
        }

        if (position) filter.facultyPosition = position;
        if (search) {
            filter.$or = [
                { name: { $regex: new RegExp(search, 'i') } },
                { staffId: { $regex: new RegExp(search, 'i') } },
                { email: { $regex: new RegExp(search, 'i') } }
            ];
        }

        const faculty = await User.find(filter)
            .select(
                'name staffId email personalEmail phoneNumber department course facultyPosition ' +
                'qualification experience specialization joiningDate subjects divisions ' +
                'adminWorkStatus officeLocation gender bloodGroup currentAddress permanentAddress'
            )
            .sort({ facultyPosition: 1, name: 1 });

        res.json(faculty);
    } catch (error) {
        console.error('Error fetching teaching staff:', error);
        res.status(500).json({ message: 'Server error while fetching teaching staff' });
    }
};

// @desc    Get non-teaching staff with department scoping
// @route   GET /api/users/non-teaching-staff
// @access  Private/Admin (requires 'Non-Teaching Staff Management' permission)
const getNonTeachingStaffList = async (req, res) => {
    try {
        const { department, position, search } = req.query;
        const filter = { role: 'staff' };

        // Department scoping for Department Admin
        if (req.user?.adminRole === 'Department Admin') {
            const adminDept = req.user.adminDepartment;
            if (adminDept) {
                const normDept = normalizeDepartmentName(adminDept);
                filter.staffDepartment = { $regex: new RegExp(`^${normDept}$`, 'i') };
            } else {
                return res.json([]);
            }
        } else if (department) {
            filter.staffDepartment = { $regex: new RegExp(department, 'i') };
        }

        if (position) filter.staffPosition = position;
        if (search) {
            filter.$or = [
                { name: { $regex: new RegExp(search, 'i') } },
                { staffId: { $regex: new RegExp(search, 'i') } },
                { email: { $regex: new RegExp(search, 'i') } }
            ];
        }

        const staff = await User.find(filter)
            .select(
                'name staffId email personalEmail phoneNumber staffDepartment staffPosition ' +
                'staffType joiningDate adminWorkStatus officeLocation gender bloodGroup adminShiftTiming currentAddress permanentAddress'
            )
            .sort({ staffPosition: 1, name: 1 });

        res.json(staff);
    } catch (error) {
        console.error('Error fetching non-teaching staff:', error);
        res.status(500).json({ message: 'Server error while fetching non-teaching staff' });
    }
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
    getNextAdminId,
    getStudentsList,
    getTeachingStaffList,
    getNonTeachingStaffList
};
