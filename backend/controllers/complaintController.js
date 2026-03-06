const Complaint = require('../models/Complaint');

// @desc    Create a new complaint
// @route   POST /api/complaints
// @access  Private (Student)
const createComplaint = async (req, res) => {
    const { category, description, priorityScore } = req.body;

    if (!category || !description) {
        res.status(400);
        throw new Error('Please add category and description');
    }

    const complaint = await Complaint.create({
        student: req.user.id,
        category,
        description,
        priorityScore: priorityScore || 1
    });

    // Emit socket event to notifies staff/admin (to be implemented)
    const io = req.app.get('io');
    io.emit('new_complaint', complaint);

    res.status(201).json(complaint);
};

// @desc    Get all complaints
// @route   GET /api/complaints
// @access  Private (Admin/Staff)
const getComplaints = async (req, res) => {
    const complaints = await Complaint.find({})
        .populate('student', 'name email enrollmentNo')
        .sort({ priorityScore: -1, createdAt: -1 }); // High priority first

    res.json(complaints);
};

// @desc    Get my complaints
// @route   GET /api/complaints/my
// @access  Private (Student)
const getMyComplaints = async (req, res) => {
    const complaints = await Complaint.find({ student: req.user.id })
        .sort({ createdAt: -1 });

    res.json(complaints);
};

// @desc    Update complaint status
// @route   PUT /api/complaints/:id
// @access  Private (Admin/Staff)
const updateComplaintStatus = async (req, res) => {
    const { status, assignedTo, adminResponse } = req.body;

    const complaint = await Complaint.findById(req.params.id).populate('student', 'name email');

    if (!complaint) {
        res.status(404);
        throw new Error('Complaint not found');
    }

    const oldStatus = complaint.status;
    complaint.status = status || complaint.status;
    complaint.adminResponse = adminResponse || complaint.adminResponse;
    if (assignedTo) complaint.assignedTo = assignedTo;

    const updatedComplaint = await complaint.save();

    // Create notification for the SPECIFIC student if status changed
    if (oldStatus !== status && status) {
        const Notification = require('../models/Notification');

        let notificationMessage = '';
        if (status === 'In Progress') {
            notificationMessage = adminResponse
                ? `Your complaint regarding "${complaint.category}" is being processed. Admin response: ${adminResponse}`
                : `Your complaint regarding "${complaint.category}" is now being processed.`;
        } else if (status === 'Resolved') {
            notificationMessage = adminResponse
                ? `Your complaint regarding "${complaint.category}" has been resolved. Admin response: ${adminResponse}`
                : `Your complaint regarding "${complaint.category}" has been resolved.`;
        } else if (status === 'Rejected') {
            notificationMessage = adminResponse
                ? `Your complaint regarding "${complaint.category}" has been rejected. Admin response: ${adminResponse}`
                : `Your complaint regarding "${complaint.category}" has been reviewed and rejected.`;
        } else if (status === 'Pending') {
            notificationMessage = `Your complaint regarding "${complaint.category}" is pending review.`;
        }

        if (notificationMessage) {
            // Create notification targeting specific student
            await Notification.create({
                title: `Complaint Status Update: ${status}`,
                message: notificationMessage,
                targetRole: 'student',
                createdBy: req.user._id,
                targetUser: complaint.student._id // Target specific student
            });
        }
    }

    // Notify student via socket
    const io = req.app.get('io');
    io.emit(`complaint_update_${complaint.student}`, updatedComplaint);

    res.json(updatedComplaint);
};

// @desc    Delete a complaint
// @route   DELETE /api/complaints/:id
// @access  Private (Admin)
const deleteComplaint = async (req, res) => {
    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) {
        res.status(404);
        throw new Error('Complaint not found');
    }

    await complaint.deleteOne();
    res.json({ message: 'Complaint removed' });
};

module.exports = {
    createComplaint,
    getComplaints,
    getMyComplaints,
    updateComplaintStatus,
    deleteComplaint
};
