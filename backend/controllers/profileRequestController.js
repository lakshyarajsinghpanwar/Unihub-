const ProfileRequest = require('../models/ProfileRequest');

// @desc    Create a profile update request
// @route   POST /api/profile-requests
// @access  Private
const createProfileRequest = async (req, res) => {
    try {
        const { message } = req.body;

        if (!message || !message.trim()) {
            return res.status(400).json({ message: 'Please describe the changes needed' });
        }

        const request = await ProfileRequest.create({
            user: req.user._id,
            message: message.trim()
        });

        res.status(201).json(request);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get current user's profile update requests
// @route   GET /api/profile-requests/my
// @access  Private
const getMyProfileRequests = async (req, res) => {
    try {
        const requests = await ProfileRequest.find({ user: req.user._id })
            .sort({ createdAt: -1 });
        res.status(200).json(requests);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get all profile update requests (Admin only)
// @route   GET /api/profile-requests
// @access  Private/Admin
const getAllProfileRequests = async (req, res) => {
    try {
        const requests = await ProfileRequest.find()
            .populate('user', 'name email role facultyPosition staffPosition enrollmentNo department division')
            .sort({ createdAt: -1 });
        res.status(200).json(requests);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Update profile request status (Admin only)
// @route   PUT /api/profile-requests/:id
// @access  Private/Admin
const updateProfileRequestStatus = async (req, res) => {
    try {
        const { status, adminComment } = req.body;
        const request = await ProfileRequest.findById(req.params.id);

        if (!request) {
            return res.status(404).json({ message: 'Profile request not found' });
        }

        if (status) {
            request.status = status;
        }
        if (adminComment !== undefined) {
            request.adminComment = adminComment;
        }

        const updatedRequest = await request.save();
        res.status(200).json(updatedRequest);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    createProfileRequest,
    getMyProfileRequests,
    getAllProfileRequests,
    updateProfileRequestStatus
};
