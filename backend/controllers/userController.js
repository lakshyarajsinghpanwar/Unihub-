const User = require('../models/User');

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
            user.department = req.body.department || user.department;
            user.course = req.body.course || user.course;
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
            user.department = req.body.department || user.department;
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

module.exports = {
    getUsers,
    getUserById,
    deleteUser,
    updateUser,
    changePassword,
    getStudentsByDivision
};
