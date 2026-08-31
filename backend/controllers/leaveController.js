const LeaveRequest = require('../models/LeaveRequest');
const { notifyAdministrativeOfficers } = require('../utils/notificationHelpers');

const computeDays = (startDate, endDate) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);
    return Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
};

// @desc    Staff submits a leave request
// @route   POST /api/leave
// @access  Private/Staff/Faculty
const createLeave = async (req, res) => {
    if (!['staff', 'faculty'].includes(req.user.role)) {
        res.status(403);
        throw new Error('Only staff and faculty members can apply for leave');
    }

    const { leaveType, startDate, endDate, reason, documentUrl } = req.body;
    if (!leaveType || !startDate || !endDate || !reason) {
        res.status(400);
        throw new Error('Leave type, start date, end date and reason are required');
    }

    const days = computeDays(startDate, endDate);
    if (days <= 0) {
        res.status(400);
        throw new Error('End date must be on or after the start date');
    }

    const overlap = await LeaveRequest.findOne({
        staff: req.user._id,
        status: { $in: ['Pending', 'Approved'] },
        startDate: { $lte: new Date(endDate) },
        endDate: { $gte: new Date(startDate) }
    });
    if (overlap) {
        res.status(400);
        throw new Error('You already have a leave application overlapping these dates');
    }

    const leave = await LeaveRequest.create({
        staff: req.user._id,
        staffName: req.user.name,
        staffId: req.user.staffId,
        staffPosition: req.user.staffPosition || req.user.facultyPosition,
        staffDepartment: req.user.staffDepartment || req.user.department,
        leaveType,
        startDate,
        endDate,
        days,
        reason,
        documentUrl: req.file ? `/uploads/${req.file.filename}` : documentUrl,
        status: 'Pending'
    });

    // Notify the Administrative Officer (approver) about the new application
    await notifyAdministrativeOfficers({
        title: 'New leave application',
        message: `${req.user.name} applied for ${leaveType} leave (${days} day${days > 1 ? 's' : ''}, ${startDate} to ${endDate}).`,
        createdBy: req.user._id
    });

    res.status(201).json(leave);
};

// @desc    Get current user's leave history
// @route   GET /api/leave/mine
// @access  Private/Staff/Faculty
const getMyLeaves = async (req, res) => {
    const leaves = await LeaveRequest.find({ staff: req.user._id }).sort({ createdAt: -1 });
    res.json(leaves);
};

// @desc    Cancel own pending leave request
// @route   PATCH /api/leave/:id/cancel
// @access  Private/Staff/Faculty
const cancelLeave = async (req, res) => {
    const leave = await LeaveRequest.findById(req.params.id);
    if (!leave) {
        res.status(404);
        throw new Error('Leave request not found');
    }
    if (leave.staff.toString() !== req.user._id.toString()) {
        res.status(403);
        throw new Error('You can only cancel your own leave requests');
    }
    if (leave.status !== 'Pending') {
        res.status(400);
        throw new Error(`Cannot cancel a request that is already ${leave.status}`);
    }

    leave.status = 'Cancelled';
    leave.cancelledBy = req.user._id;
    leave.cancelledByName = req.user.name;
    leave.cancelledAt = new Date();
    await leave.save();

    res.json(leave);
};

module.exports = { createLeave, getMyLeaves, cancelLeave };