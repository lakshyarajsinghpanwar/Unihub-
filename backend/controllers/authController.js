const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Department = require('../models/Department');
const DocumentRequirement = require('../models/DocumentRequirement');
const DocumentVerification = require('../models/DocumentVerification');
const { notifyUser } = require('../utils/notificationHelpers');
const { normalizeDepartmentName } = require('../utils/departmentUtils');
const { getPermissionsForAdminRole } = require('../config/adminPermissions');

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public (or Admin only depending on requirements)
const registerUser = async (req, res) => {
    console.log('>>> [registerUser] Called with payload:', JSON.stringify(req.body, null, 2));
    const { email, password, role, enrollmentNo, idType, idNumber, nationalId } = req.body;

    if (!email || !password) {
        res.status(400);
        throw new Error('Please add email and password');
    }

    const cleanEmail = email.trim().toLowerCase();

    // Check if user exists with this university email
    const userExists = await User.findOne({ email: new RegExp(`^${cleanEmail}$`, 'i') });

    if (userExists) {
        res.status(400);
        throw new Error(`User already exists with this university email (${userExists.role} account)`);
    }

    // Extra check for unique enrollment number if student
    if (role === 'student' && enrollmentNo) {
        const enrollmentExists = await User.findOne({ enrollmentNo: enrollmentNo.trim() });
        if (enrollmentExists) {
            res.status(400);
            throw new Error('Enrollment number already exists');
        }
    }

    // Extra check for unique staff ID if staff/faculty
    if ((role === 'staff' || role === 'faculty') && req.body.staffId) {
        const staffIdExists = await User.findOne({ staffId: req.body.staffId.trim() });
        if (staffIdExists) {
            res.status(400);
            throw new Error('Staff ID already exists');
        }
    }

    // Extra check for unique admin ID if admin
    if (role === 'admin' && req.body.adminId) {
        const adminIdExists = await User.findOne({ adminId: req.body.adminId.trim() });
        if (adminIdExists) {
            res.status(400);
            throw new Error('Admin ID already exists');
        }
    }

    // ── Validation: ID Type & Number ──────────────────────────────────────────
    const resolvedIdNumber = idNumber || nationalId;
    if (resolvedIdNumber) {
        const cleanId = String(resolvedIdNumber).trim();
        if (cleanId.length < 4) {
            res.status(400);
            throw new Error('Identification number must be at least 4 characters');
        }
    }

    // ── Validation: Student Academic History ──────────────────────────────────
    const bodyData = { ...req.body };
    const currentYear = new Date().getFullYear();

    if (role === 'student' || bodyData.role === 'student') {
        const acad = bodyData.academicHistory || {};
        const admType = bodyData.admissionType || 'Regular';
        const prog = bodyData.programs || 'UG';

        // 10th Validation (Mandatory across admission pathways)
        if (acad.tenth && (acad.tenth.schoolName || acad.tenth.board || acad.tenth.passingYear || acad.tenth.percentage)) {
            const { schoolName, board, passingYear, percentage, scoreValue } = acad.tenth;
            const pct = percentage !== undefined ? Number(percentage) : Number(scoreValue);
            if (pct !== undefined && !isNaN(pct)) {
                if (pct < 0 || pct > 100) {
                    res.status(400);
                    throw new Error('10th Percentage must be between 0 and 100');
                }
            }
            if (passingYear) {
                const yr = Number(passingYear);
                if (isNaN(yr) || yr < 1970 || yr > currentYear) {
                    res.status(400);
                    throw new Error(`10th Completion Year must be a valid year up to ${currentYear}`);
                }
            }
        }

        // 12th Validation (Mandatory for Regular UG, optional for Diploma Entry)
        if (admType === 'Regular' && prog === 'UG') {
            if (acad.twelfth) {
                const { schoolName, board, passingYear, percentage, scoreValue } = acad.twelfth;
                const pct = percentage !== undefined ? Number(percentage) : Number(scoreValue);
                if (pct !== undefined && !isNaN(pct)) {
                    if (pct < 0 || pct > 100) {
                        res.status(400);
                        throw new Error('12th Percentage must be between 0 and 100');
                    }
                }
                if (passingYear) {
                    const yr = Number(passingYear);
                    if (isNaN(yr) || yr < 1972 || yr > currentYear) {
                        res.status(400);
                        throw new Error(`12th Completion Year must be a valid year up to ${currentYear}`);
                    }
                    if (acad.tenth?.passingYear && yr < Number(acad.tenth.passingYear) + 2) {
                        res.status(400);
                        throw new Error('12th Completion Year must be at least 2 years after 10th Completion Year');
                    }
                }
            }
        }

        // Hostel data cleanup: if not hostelite, clear stale hostel allocation fields
        if (!bodyData.isHostelite) {
            bodyData.hostelName = '';
            bodyData.hostelBlock = '';
            bodyData.hostelFloor = '';
            bodyData.roomNumber = '';
            bodyData.bedNumber = '';
            bodyData.hostelStatus = '';
        }
    }

    // ── Validation: Faculty & Teaching Staff ─────────────────────────────────
    if (role === 'faculty' || bodyData.role === 'faculty') {
        if (!bodyData.facultyPosition) {
            res.status(400);
            throw new Error('Faculty Position is required for Teaching Staff');
        }
        if (!bodyData.department && !bodyData.staffDepartment) {
            res.status(400);
            throw new Error('Academic Department is required for Teaching Staff');
        }
    }

    // ── Validation: Non-Teaching Staff ───────────────────────────────────────
    if (role === 'staff' || bodyData.role === 'staff') {
        if (!bodyData.staffPosition) {
            res.status(400);
            throw new Error('Staff Position is required for Non-Teaching Staff');
        }
        if (!bodyData.staffDepartment) {
            res.status(400);
            throw new Error('Staff Department is required for Non-Teaching Staff');
        }
    }

    // Normalize department to canonical form before storing
    if (bodyData.department) bodyData.department = normalizeDepartmentName(bodyData.department);
    if (bodyData.staffDepartment) bodyData.staffDepartment = normalizeDepartmentName(bodyData.staffDepartment);
    if (bodyData.adminDepartment) bodyData.adminDepartment = normalizeDepartmentName(bodyData.adminDepartment);

    // Keep nationalId and idNumber synchronized
    if (resolvedIdNumber) {
        bodyData.idNumber = resolvedIdNumber;
        bodyData.nationalId = resolvedIdNumber;
    }
    if (idType) bodyData.idType = idType;

    // Enforce strict server-side permissions and department validation based on Admin Role
    if ((role === 'admin' || bodyData.role === 'admin') && bodyData.adminRole) {
        bodyData.permissions = getPermissionsForAdminRole(bodyData.adminRole);

        if (bodyData.adminRole === 'Department Admin') {
            if (!bodyData.adminDepartment) {
                res.status(400);
                throw new Error('Department is required for Department Admin role');
            }
            const normDept = normalizeDepartmentName(bodyData.adminDepartment);
            const deptDoc = await Department.findOne({
                $or: [
                    { name: new RegExp(`^${normDept}$`, 'i') },
                    { name: new RegExp(`^${bodyData.adminDepartment}$`, 'i') },
                    { shortForm: new RegExp(`^${bodyData.adminDepartment}$`, 'i') },
                    { code: bodyData.adminDepartment }
                ]
            });
            if (deptDoc) {
                bodyData.adminDepartment = deptDoc.name;
                bodyData.department = deptDoc.name;
            } else {
                bodyData.adminDepartment = normDept;
                bodyData.department = normDept;
            }
        } else {
            bodyData.adminDepartment = undefined;
        }
    }

    // Set initial verification status
    bodyData.verificationStatus = 'UNVERIFIED';

    // Create user with all fields from request body
    const user = await User.create({
        ...bodyData,
        role: role || 'student'
    });

    if (user) {
        // ── Auto-Initialize Required Document Verification Records ───────────
        try {
            const reqFilter = {
                isActive: true,
                applicableRole: { $in: [user.role, 'all'] }
            };
            if (user.role === 'student' && user.programs) {
                reqFilter.$or = [
                    { applicablePrograms: { $size: 0 } },
                    { applicablePrograms: user.programs }
                ];
            }

            const matchingReqs = await DocumentRequirement.find(reqFilter);

            for (const reqItem of matchingReqs) {
                // Check if admission type matches if specified
                if (reqItem.applicableAdmissionTypes && reqItem.applicableAdmissionTypes.length > 0) {
                    if (user.admissionType && !reqItem.applicableAdmissionTypes.includes(user.admissionType)) {
                        continue;
                    }
                }
                // Check staff position if specified
                if (reqItem.applicableStaffPositions && reqItem.applicableStaffPositions.length > 0) {
                    if (user.staffPosition && !reqItem.applicableStaffPositions.includes(user.staffPosition)) {
                        continue;
                    }
                }

                await DocumentVerification.create({
                    owner: user._id,
                    ownerName: user.name,
                    ownerIdentifier: user.enrollmentNo || user.staffId || user.adminId || '',
                    ownerDepartment: user.department || user.staffDepartment || user.adminDepartment || '',
                    ownerPosition: user.staffPosition || user.facultyPosition || '',
                    ownerRole: user.role,
                    requirement: reqItem._id,
                    documentCode: reqItem.code,
                    documentType: reqItem.name,
                    title: reqItem.name,
                    description: reqItem.description,
                    status: 'PENDING_UPLOAD',
                    source: 'system-generated',
                    auditTrail: [{
                        action: 'CREATED',
                        performedBy: req.user?._id || user._id,
                        performedByName: req.user?.name || 'System Registration',
                        performedByRole: req.user?.role || 'admin',
                        timestamp: new Date(),
                        previousStatus: 'None',
                        newStatus: 'PENDING_UPLOAD',
                        notes: `Required document checklist item initialized upon account registration.`
                    }]
                });
            }

            // Dispatch welcome / verification notification to new user
            await notifyUser(user._id, {
                title: 'Document Verification Required',
                message: `Welcome to UniHub, ${user.name}! Please upload your required identification and qualification documents in the Document Verification portal.`,
                createdBy: req.user?._id || user._id,
                source: 'system'
            });
        } catch (initErr) {
            console.error('[DocumentVerification Init Warning]:', initErr.message);
        }

        res.status(201).json({
            _id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            token: generateToken(user._id),
            ...user._doc
        });
    } else {
        res.status(400);
        throw new Error('Invalid user data');
    }
};

// @desc    Authenticate a user
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res) => {
    const { email, password, role } = req.body;
    console.log(`[Login Attempt] Email: ${email}, Role: ${role}`); // Debug

    const user = await User.findOne({ email });

    if (!user) {
        console.log('[Login Failed] User not found');
        res.status(400);
        throw new Error('Invalid credentials');
    }

    // Check if role matches
    if (user.role !== role) {
        console.log(`[Login Failed] Role mismatch. User role: ${user.role}, Attempted role: ${role}`);
        res.status(400);
        throw new Error(`Invalid credentials. Please select the correct role.`);
    }

    // Check password
    if (await user.matchPassword(password)) {
        console.log('[Login Success] User authenticated');
        const userObj = user.toObject();
        delete userObj.password;

        res.json({
            ...userObj,
            _id: user.id,
            token: generateToken(user._id),
        });
    } else {
        console.log('[Login Failed] Invalid password');
        res.status(400);
        throw new Error('Invalid credentials');
    }
};

// @desc    Get user data
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
    res.status(200).json(req.user);
};

// Generate JWT
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: '30d',
    });
};

module.exports = {
    registerUser,
    loginUser,
    getMe,
};
