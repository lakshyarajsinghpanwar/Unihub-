const User = require('../models/User');
const Department = require('../models/Department');
const SystemConfig = require('../models/SystemConfig');
const UserAuditLog = require('../models/UserAuditLog');
const { normalizeDepartmentName } = require('../utils/departmentUtils');
const { getPermissionsForAdminRole } = require('../config/adminPermissions');

// Dereference-safe regex builder (escapes user input used inside RegExp)
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// References that make a hard-delete unsafe. Deleting a user who has any of
// these would orphan critical institutional/historical records.
const USER_DEPENDENCY_CHECKS = [
    { model: 'AcademicRecord', field: 'student', label: 'academic records' },
    { model: 'Attendance', field: 'records.student', label: 'attendance records' },
    { model: 'Result', field: 'student', label: 'results' },
    { model: 'Registration', field: 'student', label: 'registrations' },
    { model: 'StudentFee', field: 'student', label: 'fee records' },
    { model: 'FeeTransaction', field: 'student', label: 'fee transactions' },
    { model: 'FeeAlert', field: 'student', label: 'fee alerts' },
    { model: 'Complaint', field: 'student', label: 'complaints' },
    { model: 'HostelAllocation', field: 'student', label: 'hostel allocations' },
    { model: 'HostelLeave', field: 'student', label: 'hostel leave records' },
    { model: 'ExamSeating', field: 'student', label: 'exam seating' },
    { model: 'LibraryLoan', field: 'user', label: 'library loans' },
    { model: 'LibraryMember', field: 'user', label: 'library membership' },
    { model: 'LibraryFine', field: 'user', label: 'library fines' },
    { model: 'DocumentVerification', field: 'owner', label: 'document verification records' },
    { model: 'Notification', field: 'targetUser', label: 'notifications' },
    { model: 'LeaveRequest', field: 'staff', label: 'leave requests' },
    { model: 'CourseAllocation', field: 'faculty', label: 'course allocations' },
    { model: 'Timetable', field: 'teachingStaff', label: 'timetable schedules' },
    { model: 'PlacementApplication', field: 'student', label: 'placement applications' },
    { model: 'PlacementOffer', field: 'student', label: 'placement offers' },
    { model: 'PlacementResume', field: 'student', label: 'placement resumes' },
    { model: 'ProfileRequest', field: 'user', label: 'profile requests' },
    { model: 'TransportRegistration', field: 'user', label: 'transport registrations' },
    { model: 'GateLog', field: 'user', label: 'gate logs' },
    { model: 'VisitorLog', field: 'user', label: 'visitor logs' },
    { model: 'LocationReport', field: 'user', label: 'location reports' }
];

const findUserDependencies = async (userId) => {
    const found = [];
    for (const dep of USER_DEPENDENCY_CHECKS) {
        try {
            const Model = require(`../models/${dep.model}`);
            const condition = {};
            condition[dep.field] = userId;
            if (await Model.countDocuments(condition)) {
                found.push(dep.label);
            }
        } catch (err) {
            // Model or field unavailable — skip rather than blocking deletion.
        }
    }
    return found;
};

// @desc    Get all users
// @route   GET /api/users
// @access  Private/Admin/Staff
// Supports server-side filtering: ?search=&role=&position=&department=&status=&limit=
const getUsers = async (req, res) => {
    const { search, role, position, department, status, limit } = req.query;

    const filter = {};

    if (role) {
        filter.role = role;
    }

    // Each dimension is an OR-across-the-alternative-fields group; dimensions
    // must logically AND with one another.
    const andGroups = [];

    if (position) {
        andGroups.push({
            $or: [
                { facultyPosition: position },
                { staffPosition: position },
                { adminRole: position }
            ]
        });
    }

    if (department) {
        const deptRe = new RegExp(`^${escapeRegExp(department)}$`, 'i');
        andGroups.push({
            $or: [
                { department: deptRe },
                { staffDepartment: deptRe },
                { adminDepartment: deptRe }
            ]
        });
    }

    if (search) {
        const searchRe = new RegExp(escapeRegExp(search), 'i');
        andGroups.push({
            $or: [
                { name: searchRe },
                { email: searchRe },
                { enrollmentNo: searchRe },
                { staffId: searchRe }
            ]
        });
    }

    if (status) {
        andGroups.push({
            $or: [
                { studentStatus: status },
                { workStatus: status },
                { adminWorkStatus: status }
            ]
        });
    }

    if (andGroups.length) {
        filter.$and = andGroups;
    }

    let query = User.find(filter).select('-password');

    const maxResults = limit && limit !== 'all' ? Math.min(Number(limit) || 500, 1000) : null;
    if (maxResults) {
        query = query.limit(maxResults);
    }

    const users = await query.sort({ role: 1, name: 1 });
    res.json(users);
};

// @desc    Authoritative user population counts
// @route   GET /api/users/counts
// @access  Private/Admin/Staff
const getUserSummaryCounts = async (req, res) => {
    const [total, students, teachingStaff, nonTeachingStaff, admins] = await Promise.all([
        User.countDocuments({}),
        User.countDocuments({ role: 'student' }),
        User.countDocuments({ role: 'faculty' }),
        User.countDocuments({ role: 'staff' }),
        User.countDocuments({ role: 'admin' })
    ]);

    res.json({
        total,
        students,
        teachingStaff,
        nonTeachingStaff,
        admins,
        byRole: {
            student: students,
            faculty: teachingStaff,
            staff: nonTeachingStaff,
            admin: admins
        }
    });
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
// Serves as a soft-guard: admins cannot hard-delete a user that owns critical
// historical records (academic, fees, attendance, hostel, library, etc.).
// Those accounts should be retained/deactivated instead of hard-deleted.
const deleteUser = async (req, res) => {
    const user = await User.findById(req.params.id);

    if (user) {
        // Department Admin cannot delete users
        if (req.user?.adminRole === 'Department Admin') {
            return res.status(403).json({ message: 'Access denied: Department Admins do not have deletion authority.' });
        }

        // Do not allow an admin to remove their own account.
        if (req.user && user._id.equals(req.user._id)) {
            return res.status(400).json({ message: 'You cannot delete your own account.' });
        }

        const dependencies = await findUserDependencies(user._id);
        if (dependencies.length) {
            const shortList = dependencies.slice(0, 6).join(', ');
            const more = dependencies.length > 6 ? ` and ${dependencies.length - 6} more reference(s)` : '';
            return res.status(409).json({
                message: `Cannot delete '${user.name}' — this account has associated records (${shortList}${more}). ` +
                    'Deactivate or retain the account instead; hard-deletion would corrupt historical data.'
            });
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

        // Track changed fields for Audit Log
        const changedFields = [];
        const trackChange = (field, oldVal, newVal) => {
            if (newVal !== undefined && newVal !== null && String(oldVal || '') !== String(newVal || '')) {
                changedFields.push({ field, oldValue: oldVal, newValue: newVal });
            }
        };

        // Basic Info
        if (req.body.name !== undefined) { trackChange('name', user.name, req.body.name); user.name = req.body.name; }
        if (req.body.personalEmail !== undefined) { trackChange('personalEmail', user.personalEmail, req.body.personalEmail); user.personalEmail = req.body.personalEmail; }
        if (req.body.phoneNumber !== undefined) { trackChange('phoneNumber', user.phoneNumber, req.body.phoneNumber); user.phoneNumber = req.body.phoneNumber; }
        if (req.body.alternatePhone !== undefined) { trackChange('alternatePhone', user.alternatePhone, req.body.alternatePhone); user.alternatePhone = req.body.alternatePhone; }
        if (req.body.dob !== undefined) { trackChange('dob', user.dob, req.body.dob); user.dob = req.body.dob; }
        if (req.body.gender !== undefined) { trackChange('gender', user.gender, req.body.gender); user.gender = req.body.gender; }
        if (req.body.bloodGroup !== undefined) { trackChange('bloodGroup', user.bloodGroup, req.body.bloodGroup); user.bloodGroup = req.body.bloodGroup; }
        if (req.body.maritalStatus !== undefined) { trackChange('maritalStatus', user.maritalStatus, req.body.maritalStatus); user.maritalStatus = req.body.maritalStatus; }
        if (req.body.idType !== undefined) { trackChange('idType', user.idType, req.body.idType); user.idType = req.body.idType; }
        if (req.body.idNumber !== undefined) { trackChange('idNumber', user.idNumber, req.body.idNumber); user.idNumber = req.body.idNumber; user.nationalId = req.body.idNumber; }
        if (req.body.nationalId !== undefined && !req.body.idNumber) { trackChange('nationalId', user.nationalId, req.body.nationalId); user.nationalId = req.body.nationalId; user.idNumber = req.body.nationalId; }
        if (req.body.verificationStatus !== undefined) { trackChange('verificationStatus', user.verificationStatus, req.body.verificationStatus); user.verificationStatus = req.body.verificationStatus; }

        // Address
        if (req.body.currentAddress !== undefined) { trackChange('currentAddress', user.currentAddress, req.body.currentAddress); user.currentAddress = req.body.currentAddress; }
        if (req.body.permanentAddress !== undefined) { trackChange('permanentAddress', user.permanentAddress, req.body.permanentAddress); user.permanentAddress = req.body.permanentAddress; }
        if (req.body.city !== undefined) { trackChange('city', user.city, req.body.city); user.city = req.body.city; }
        if (req.body.state !== undefined) { trackChange('state', user.state, req.body.state); user.state = req.body.state; }
        if (req.body.pincode !== undefined) { trackChange('pincode', user.pincode, req.body.pincode); user.pincode = req.body.pincode; }

        // Role-specific field updates
        if (user.role === 'student') {
            if (req.body.enrollmentNo !== undefined) { trackChange('enrollmentNo', user.enrollmentNo, req.body.enrollmentNo); user.enrollmentNo = req.body.enrollmentNo; }
            if (req.body.rollNumber !== undefined) { trackChange('rollNumber', user.rollNumber, req.body.rollNumber); user.rollNumber = req.body.rollNumber ? Number(req.body.rollNumber) : undefined; }
            if (req.body.department !== undefined) {
                const normDept = normalizeDepartmentName(req.body.department);
                trackChange('department', user.department, normDept);
                user.department = normDept;
            }
            if (req.body.course !== undefined) { trackChange('course', user.course, req.body.course); user.course = req.body.course; }
            if (req.body.programs !== undefined) { trackChange('programs', user.programs, req.body.programs); user.programs = req.body.programs; }
            if (req.body.studentSpecialization !== undefined) { trackChange('studentSpecialization', user.studentSpecialization, req.body.studentSpecialization); user.studentSpecialization = req.body.studentSpecialization; }
            if (req.body.semester !== undefined) { trackChange('semester', user.semester, req.body.semester); user.semester = req.body.semester ? Number(req.body.semester) : undefined; }
            if (req.body.year !== undefined) { trackChange('year', user.year, req.body.year); user.year = req.body.year ? Number(req.body.year) : undefined; }
            if (req.body.division !== undefined) { trackChange('division', user.division, req.body.division); user.division = req.body.division; }
            if (req.body.admissionType !== undefined) { trackChange('admissionType', user.admissionType, req.body.admissionType); user.admissionType = req.body.admissionType; }
            if (req.body.admissionYear !== undefined) { trackChange('admissionYear', user.admissionYear, req.body.admissionYear); user.admissionYear = req.body.admissionYear; }
            if (req.body.studentStatus !== undefined) { trackChange('studentStatus', user.studentStatus, req.body.studentStatus); user.studentStatus = req.body.studentStatus; }

            // Parent & Guardian Details
            if (req.body.fatherName !== undefined) { trackChange('fatherName', user.fatherName, req.body.fatherName); user.fatherName = req.body.fatherName; }
            if (req.body.motherName !== undefined) { trackChange('motherName', user.motherName, req.body.motherName); user.motherName = req.body.motherName; }
            if (req.body.parentPhoneNumber !== undefined) { trackChange('parentPhoneNumber', user.parentPhoneNumber, req.body.parentPhoneNumber); user.parentPhoneNumber = req.body.parentPhoneNumber; }
            if (req.body.emergencyContact !== undefined) { trackChange('emergencyContact', user.emergencyContact, req.body.emergencyContact); user.emergencyContact = req.body.emergencyContact; }

            // Hostel Details
            if (req.body.isHostelite !== undefined) {
                trackChange('isHostelite', user.isHostelite, req.body.isHostelite);
                user.isHostelite = req.body.isHostelite;
                if (!req.body.isHostelite) {
                    user.hostelName = '';
                    user.hostelBlock = '';
                    user.hostelFloor = '';
                    user.roomNumber = '';
                    user.bedNumber = '';
                    user.hostelStatus = '';
                }
            }
            if (user.isHostelite) {
                if (req.body.hostelName !== undefined) { trackChange('hostelName', user.hostelName, req.body.hostelName); user.hostelName = req.body.hostelName; }
                if (req.body.hostelBlock !== undefined) { trackChange('hostelBlock', user.hostelBlock, req.body.hostelBlock); user.hostelBlock = req.body.hostelBlock; }
                if (req.body.hostelFloor !== undefined) { trackChange('hostelFloor', user.hostelFloor, req.body.hostelFloor); user.hostelFloor = req.body.hostelFloor; }
                if (req.body.roomNumber !== undefined) { trackChange('roomNumber', user.roomNumber, req.body.roomNumber); user.roomNumber = req.body.roomNumber; }
                if (req.body.bedNumber !== undefined) { trackChange('bedNumber', user.bedNumber, req.body.bedNumber); user.bedNumber = req.body.bedNumber; }
                if (req.body.hostelStatus !== undefined) { trackChange('hostelStatus', user.hostelStatus, req.body.hostelStatus); user.hostelStatus = req.body.hostelStatus; }
            }

            // Student Academic History (10th / 12th)
            if (req.body.academicHistory) {
                user.academicHistory = {
                    ...user.academicHistory,
                    ...req.body.academicHistory
                };
            }
        } else if (user.role === 'faculty') {
            if (req.body.staffId !== undefined) { trackChange('staffId', user.staffId, req.body.staffId); user.staffId = req.body.staffId; }
            if (req.body.department !== undefined) {
                const normDept = normalizeDepartmentName(req.body.department);
                trackChange('department', user.department, normDept);
                user.department = normDept;
            }
            if (req.body.course !== undefined) { trackChange('course', user.course, req.body.course); user.course = req.body.course; }
            if (req.body.divisions !== undefined) { trackChange('divisions', JSON.stringify(user.divisions), JSON.stringify(req.body.divisions)); user.divisions = req.body.divisions; }
            if (req.body.facultyPosition !== undefined) { trackChange('facultyPosition', user.facultyPosition, req.body.facultyPosition); user.facultyPosition = req.body.facultyPosition; }
            if (req.body.subjects !== undefined) { trackChange('subjects', JSON.stringify(user.subjects), JSON.stringify(req.body.subjects)); user.subjects = req.body.subjects; }
            if (req.body.qualification !== undefined) { trackChange('qualification', user.qualification, req.body.qualification); user.qualification = req.body.qualification; }
            if (req.body.experience !== undefined) { trackChange('experience', user.experience, req.body.experience); user.experience = req.body.experience; }
            if (req.body.specialization !== undefined) { trackChange('specialization', user.specialization, req.body.specialization); user.specialization = req.body.specialization; }
            if (req.body.areaOfExpertise !== undefined) { trackChange('areaOfExpertise', user.areaOfExpertise, req.body.areaOfExpertise); user.areaOfExpertise = req.body.areaOfExpertise; }
            if (req.body.researchArea !== undefined) { trackChange('researchArea', user.researchArea, req.body.researchArea); user.researchArea = req.body.researchArea; }
            if (req.body.publications !== undefined) { trackChange('publications', user.publications, req.body.publications); user.publications = req.body.publications; }
            if (req.body.assignedYear !== undefined) { trackChange('assignedYear', user.assignedYear, req.body.assignedYear); user.assignedYear = req.body.assignedYear ? Number(req.body.assignedYear) : undefined; }
            if (req.body.assignedSemester !== undefined) { trackChange('assignedSemester', user.assignedSemester, req.body.assignedSemester); user.assignedSemester = req.body.assignedSemester ? Number(req.body.assignedSemester) : undefined; }
            if (req.body.joiningDate !== undefined) { trackChange('joiningDate', user.joiningDate, req.body.joiningDate); user.joiningDate = req.body.joiningDate; }
            if (req.body.employmentType !== undefined) { trackChange('employmentType', user.employmentType, req.body.employmentType); user.employmentType = req.body.employmentType; }
            if (req.body.workStatus !== undefined) { trackChange('workStatus', user.workStatus, req.body.workStatus); user.workStatus = req.body.workStatus; }
            if (req.body.officeRoomNumber !== undefined) { trackChange('officeRoomNumber', user.officeRoomNumber, req.body.officeRoomNumber); user.officeRoomNumber = req.body.officeRoomNumber; }
            if (req.body.shiftTiming !== undefined) { trackChange('shiftTiming', user.shiftTiming, req.body.shiftTiming); user.shiftTiming = req.body.shiftTiming; }
        } else if (user.role === 'staff') {
            if (req.body.staffId !== undefined) { trackChange('staffId', user.staffId, req.body.staffId); user.staffId = req.body.staffId; }
            if (req.body.staffPosition !== undefined) { trackChange('staffPosition', user.staffPosition, req.body.staffPosition); user.staffPosition = req.body.staffPosition; }
            if (req.body.staffDepartment !== undefined) {
                const normDept = normalizeDepartmentName(req.body.staffDepartment);
                trackChange('staffDepartment', user.staffDepartment, normDept);
                user.staffDepartment = normDept;
            }
            if (req.body.staffType !== undefined) { trackChange('staffType', user.staffType, req.body.staffType); user.staffType = req.body.staffType; }
            if (req.body.employmentType !== undefined) { trackChange('employmentType', user.employmentType, req.body.employmentType); user.employmentType = req.body.employmentType; }
            if (req.body.workStatus !== undefined) { trackChange('workStatus', user.workStatus, req.body.workStatus); user.workStatus = req.body.workStatus; }
            if (req.body.officeLocation !== undefined) { trackChange('officeLocation', user.officeLocation, req.body.officeLocation); user.officeLocation = req.body.officeLocation; }
            if (req.body.shiftTiming !== undefined) { trackChange('shiftTiming', user.shiftTiming, req.body.shiftTiming); user.shiftTiming = req.body.shiftTiming; }
            if (req.body.joiningDate !== undefined) { trackChange('joiningDate', user.joiningDate, req.body.joiningDate); user.joiningDate = req.body.joiningDate; }

            // Position-Specific Dynamic Fields
            const staffPosFields = [
                'universitySectionAssigned', 'documentAuthorizationLevel', 'academicCalendarManagementAccess', 'studentRecordsManagementAccess', 'degreeCertificateIssuanceAuthority',
                'examSectionAssigned', 'resultManagementAccess', 'examScheduleManagementAccess', 'questionPaperUploadAuthority', 'examHallAllocationAuthority', 'resultPublicationAuthority',
                'librarySectionAssigned', 'bookInventoryAccess', 'bookIssueReturnManagementAccess', 'digitalLibraryManagementAccess', 'libraryMembershipManagement',
                'systemAccessLevel', 'serverManagementAccess', 'databaseManagementAccess', 'networkManagementAccess', 'systemMaintenanceAuthority', 'userAccountManagementAccess',
                'hostelName', 'hostelBlock', 'hostelFloor', 'roomResponsibilityRange', 'hostelCapacity', 'hostelGender', 'hostelDisciplineManagementAccess',
                'financialAuthorityLevel', 'budgetManagementAccess', 'feeCollectionManagement', 'scholarshipManagementAccess', 'financialReportAccess',
                'companyCoordinationAccess', 'placementDatabaseAccess', 'internshipManagementAccess', 'studentPlacementEligibilityManagement', 'companyVisitSchedulingAccess',
                'fleetManagementAccess', 'routeManagementAccess', 'vehicleAllocationManagement', 'driverAssignmentAccess', 'transportScheduleManagement',
                'securityZone', 'surveillanceAccess', 'incidentReportingAccess', 'securityStaffManagementAccess', 'emergencyResponseAuthority'
            ];
            staffPosFields.forEach(f => {
                if (req.body[f] !== undefined) {
                    trackChange(f, user[f], req.body[f]);
                    user[f] = req.body[f];
                }
            });
        } else if (user.role === 'admin') {
            if (req.body.adminId !== undefined) { trackChange('adminId', user.adminId, req.body.adminId); user.adminId = req.body.adminId; }
            if (req.body.adminRole !== undefined) { trackChange('adminRole', user.adminRole, req.body.adminRole); user.adminRole = req.body.adminRole; }
            if (req.body.adminDepartment !== undefined) {
                const normDept = normalizeDepartmentName(req.body.adminDepartment);
                trackChange('adminDepartment', user.adminDepartment, normDept);
                user.adminDepartment = normDept;
            }
            if (req.body.adminEmploymentLevel !== undefined) { trackChange('adminEmploymentLevel', user.adminEmploymentLevel, req.body.adminEmploymentLevel); user.adminEmploymentLevel = req.body.adminEmploymentLevel; }
            if (req.body.adminWorkStatus !== undefined) { trackChange('adminWorkStatus', user.adminWorkStatus, req.body.adminWorkStatus); user.adminWorkStatus = req.body.adminWorkStatus; }
            if (req.body.adminShiftTiming !== undefined) { trackChange('adminShiftTiming', user.adminShiftTiming, req.body.adminShiftTiming); user.adminShiftTiming = req.body.adminShiftTiming; }
            if (req.body.officeLocation !== undefined) { trackChange('officeLocation', user.officeLocation, req.body.officeLocation); user.officeLocation = req.body.officeLocation; }
            if (user.adminRole) {
                user.permissions = getPermissionsForAdminRole(user.adminRole);
            }
        }

        const updatedUser = await user.save();

        // Write Audit Log if any changes were made
        if (changedFields.length > 0) {
            try {
                await UserAuditLog.create({
                    actor: {
                        userId: req.user?._id,
                        name: req.user?.name || 'Administrator',
                        email: req.user?.email || '',
                        role: req.user?.role || 'admin',
                        adminRole: req.user?.adminRole || ''
                    },
                    targetUser: {
                        userId: updatedUser._id,
                        name: updatedUser.name,
                        email: updatedUser.email,
                        role: updatedUser.role
                    },
                    action: 'USER_UPDATED',
                    changedFields,
                    ipAddress: req.ip || ''
                });
            } catch (auditErr) {
                console.warn('Failed to record UserAuditLog entry:', auditErr.message);
            }
        }

        // Return user document with sensitive password field completely removed
        const cleanUser = updatedUser.toObject ? updatedUser.toObject() : { ...updatedUser._doc };
        delete cleanUser.password;

        res.json(cleanUser);
    } else {
        res.status(404);
        throw new Error('User not found');
    }
};

// @desc    Change user password
// @route   PUT /api/users/change-password
// @access  Private
const changePassword = async (req, res) => {
    const { oldPassword, newPassword } = req.body;

    if (!newPassword) {
        res.status(400);
        throw new Error('Please provide a new password');
    }

    const sysConfig = await SystemConfig.findOne({ singleton: 'global' });
    const minLength = sysConfig?.passwordMinLength || 8;
    if (newPassword.length < minLength) {
        res.status(400);
        throw new Error(`New password must be at least ${minLength} characters long as per security policy`);
    }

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

// @desc    Get current authenticated user's complete profile
// @route   GET /api/users/profile
// @access  Private (all authenticated roles)
const getMyProfile = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('-password');
        if (!user) {
            return res.status(404).json({ message: 'User profile not found' });
        }
        res.json(user);
    } catch (error) {
        console.error('Error fetching own profile:', error);
        res.status(500).json({ message: 'Server error while fetching profile' });
    }
};

module.exports = {
    getUsers,
    getUserSummaryCounts,
    getUserById,
    getMyProfile,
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
