const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Department = require('../models/Department');
const { normalizeDepartmentName } = require('../utils/departmentUtils');
const { getPermissionsForAdminRole } = require('../config/adminPermissions');

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public (or Admin only depending on requirements)
const registerUser = async (req, res) => {
    console.log('>>> [registerUser] Called with payload:', JSON.stringify(req.body, null, 2));
    const { email, password, role, enrollmentNo } = req.body;

    if (!email || !password) {
        res.status(400);
        throw new Error('Please add email and password');
    }

    // Check if user exists
    const userExists = await User.findOne({ email });

    if (userExists) {
        res.status(400);
        throw new Error('User already exists');
    }

    // Extra check for unique enrollment number if student
    if (role === 'student' && enrollmentNo) {
        const enrollmentExists = await User.findOne({ enrollmentNo });
        if (enrollmentExists) {
            res.status(400);
            throw new Error('Enrollment number already exists');
        }
    }

    // Normalize department to canonical form before storing
    const bodyData = { ...req.body };
    if (bodyData.department) bodyData.department = normalizeDepartmentName(bodyData.department);
    if (bodyData.staffDepartment) bodyData.staffDepartment = normalizeDepartmentName(bodyData.staffDepartment);
    if (bodyData.adminDepartment) bodyData.adminDepartment = normalizeDepartmentName(bodyData.adminDepartment);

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

    // Create user with all fields from request body
    const user = await User.create({
        ...bodyData,
        role: role || 'student'
    });

    if (user) {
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
