const mongoose = require('mongoose');
const Complaint = require('../models/Complaint');
const User = require('../models/User');
const HostelAllocation = require('../models/HostelAllocation');
const HostelWardenAssignment = require('../models/HostelWardenAssignment');

const asyncHandler = fn => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

// Resolve the set of floor _ids this warden is actively assigned to.
// Returns [] for non-wardens so scoping falls back to the recipient filter.
const wardenFloorIds = async (req) => {
    if (!req.user || req.user.role !== 'staff' || req.user.staffPosition !== 'Hostel Warden') return [];
    const assignments = await HostelWardenAssignment.find({ warden: req.user._id, status: 'Active' }).select('floor').lean();
    return assignments.map(a => a.floor);
};

// @desc    Create a new complaint
// @route   POST /api/complaints
// @access  Private (Student)
const createComplaint = asyncHandler(async (req, res) => {
    const { category, subject, description, priority, recipient, aiClassification } = req.body;

    if (!category || !subject || !description || !recipient) {
        res.status(400);
        throw new Error('Please add category, subject, description, and recipient');
    }

    // Build AI classification metadata if provided
    let aiMeta;
    if (aiClassification && aiClassification.suggestedPriority) {
        const submittedPriority = priority || 'Low';
        const submittedCategory = category;
        const submittedRecipient = recipient;
        aiMeta = {
            suggestedCategory: aiClassification.suggestedCategory || null,
            suggestedPriority: aiClassification.suggestedPriority || null,
            suggestedRecipient: aiClassification.suggestedRecipient || null,
            aiSummary: aiClassification.aiSummary || null,
            aiReason: aiClassification.aiReason || null,
            confidence: aiClassification.confidence || 'medium',
            wasOverridden: (
                submittedPriority !== aiClassification.suggestedPriority ||
                submittedCategory !== aiClassification.suggestedCategory ||
                submittedRecipient !== aiClassification.suggestedRecipient
            ),
            classifiedAt: new Date()
        };
    }

    const complaintData = {
        student: req.user.id,
        studentName: req.user.name,
        enrollmentNo: req.user.enrollmentNo,
        department: req.user.department,
        division: req.user.division,
        category,
        subject,
        description,
        recipient,
        priority: priority || 'Low',
        timeline: [{
            action: 'Complaint Filed',
            time: new Date(),
            user: req.user.name
        }]
    };

    if (aiMeta) complaintData.aiClassification = aiMeta;


    // Auto-assign Hostel-warden complaints to the warden assigned to the student's floor.
    // A warden may be assigned multiple floors (from HostelWardenAssignment).
    if (recipient === 'Hostel Warden' && req.user.isHostelite) {
        const assignment = await HostelAllocation.findOne({ student: req.user.id, isActive: true }).select('floor hostel');
        let warden = null;
        if (assignment) {
            const activeAssignments = await HostelWardenAssignment.find({
                status: 'Active',
                hostel: assignment.hostel,
                floor: assignment.floor
            }).select('warden').lean();
            if (activeAssignments.length > 0) {
                warden = activeAssignments[0];
            }
        }
        if (warden) complaintData.assignedTo = warden.warden;
    }

    if (req.file) {
        complaintData.attachmentUrl = `/uploads/${req.file.filename}`;
        complaintData.attachmentName = req.file.originalname;
    }

    const complaint = await Complaint.create(complaintData);

    // Emit socket event
    const io = req.app.get('io');
    io.emit('new_complaint', complaint);

    res.status(201).json(complaint);
});

// @desc    Get all complaints
// @route   GET /api/complaints
// @access  Private (Admin/Faculty - HOD)
const getComplaints = asyncHandler(async (req, res) => {
    let query = {};
    // Role-based recipient filter
    if (req.user.role === 'admin') {
        query.recipient = 'Admin';
    } else if (req.user.role === 'faculty' && req.user.facultyPosition === 'HOD') {
        query.recipient = 'HOD';
        query.department = req.user.department; // Only see their department's complaints
    } else if (req.user.role === 'staff' && req.user.staffPosition === 'Hostel Warden') {
        query.recipient = 'Hostel Warden';
        // Floor-scoping: only students with an active allocation inside this
        // warden's assigned floors may appear in their queue.
        const floorIds = await wardenFloorIds(req);
        query.student = {
            $in: await HostelAllocation.find({
                isActive: true,
                floor: { $in: floorIds }
            }).distinct('student')
        };
    } else {
        res.status(403);
        throw new Error('Not authorized to view complaints');
    }

    // Comprehensive Filters
    if (req.query.status && req.query.status !== 'All') query.status = req.query.status;
    if (req.query.category && req.query.category !== 'All') query.category = req.query.category;
    if (req.query.priority && req.query.priority !== 'All') query.priority = req.query.priority;
    if (req.query.department && req.query.department !== 'All') query.department = req.query.department;

    // Search by ID, Name, or Subject
    if (req.query.search) {
        const search = req.query.search;
        const searchRegex = { $regex: search, $options: 'i' };
        
        const orConditions = [
            { subject: searchRegex },
            { studentName: searchRegex },
            { enrollmentNo: searchRegex }
        ];

        if (mongoose.isValidObjectId(search)) {
            orConditions.push({ _id: search });
        }

        query.$or = orConditions;
    }

    const complaints = await Complaint.find(query)
        .populate('student', 'name email enrollmentNo department division')
        .sort({ 
            priority: 1, // High first logic: we need to handle this manually or map strings
            createdAt: -1 
        });

    // Custom sort for priority: High > Medium > Low
    const priorityMap = { 'High': 1, 'Medium': 2, 'Low': 3 };
    const sortedComplaints = complaints.sort((a, b) => {
        if (priorityMap[a.priority] !== priorityMap[b.priority]) {
            return priorityMap[a.priority] - priorityMap[b.priority];
        }
        return new Date(b.createdAt) - new Date(a.createdAt);
    });

    res.json(sortedComplaints);
});

// @desc    Get my complaints
// @route   GET /api/complaints/my
// @access  Private (Student)
const getMyComplaints = asyncHandler(async (req, res) => {
    let query = { student: req.user.id };

    if (req.query.status) query.status = req.query.status;
    if (req.query.category) query.category = req.query.category;
    if (req.query.recipient) query.recipient = req.query.recipient;
    
    // Search by Subject or ID
    if (req.query.search) {
        query.$or = [
            { subject: { $regex: req.query.search, $options: 'i' } },
            { _id: mongoose.isValidObjectId(req.query.search) ? req.query.search : undefined }
        ].filter(q => q._id !== undefined || q.subject !== undefined);
    }

    const complaints = await Complaint.find(query).sort({ createdAt: -1 });
    res.json(complaints);
});

// @desc    Update complaint (Student edit window)
// @route   PUT /api/complaints/:id/student
// @access  Private (Student)
const updateComplaint = asyncHandler(async (req, res) => {
    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) {
        res.status(404);
        throw new Error('Complaint not found');
    }

    // Check ownership
    if (complaint.student.toString() !== req.user.id) {
        res.status(401);
        throw new Error('Not authorized');
    }

    // Check if complaint is closed
    if (['Resolved', 'Rejected'].includes(complaint.status)) {
        res.status(400);
        throw new Error('This complaint is closed and cannot be modified');
    }

    // Check 24-hour window
    const now = new Date();
    const created = new Date(complaint.createdAt);
    const hoursDiff = (now - created) / (1000 * 60 * 60);

    if (hoursDiff > 24) {
        res.status(400);
        throw new Error('Edit window (24 hours) has expired');
    }

    const { category, subject, description, priority, recipient } = req.body;

    complaint.category = category || complaint.category;
    complaint.subject = subject || complaint.subject;
    complaint.description = description || complaint.description;
    complaint.priority = priority || complaint.priority;
    complaint.recipient = recipient || complaint.recipient;

    if (req.file) {
        complaint.attachmentUrl = `/uploads/${req.file.filename}`;
        complaint.attachmentName = req.file.originalname;
    }

    complaint.timeline.push({
        action: 'Complaint Edited by Student',
        time: new Date(),
        user: req.user.name
    });

    const updatedComplaint = await complaint.save();
    res.json(updatedComplaint);
});

// @desc    Update complaint status
// @route   PUT /api/complaints/:id
// @access  Private (Admin/Staff/HOD)
const updateComplaintStatus = asyncHandler(async (req, res) => {
    const { status, adminResponse } = req.body;
    
    if (!mongoose.isValidObjectId(req.params.id)) {
        res.status(400);
        throw new Error('Invalid complaint ID');
    }

    const complaint = await Complaint.findById(req.params.id).populate('student', 'name email');

    if (!complaint) {
        res.status(404);
        throw new Error('Complaint not found');
    }

    // Hostel Warden may only update complaints from students in their assigned floors
    if (req.user.role === 'staff' && req.user.staffPosition === 'Hostel Warden') {
        const floorIds = await wardenFloorIds(req);
        if (!floorIds.length) {
            res.status(403);
            throw new Error('No hostel floors assigned to you');
        }
        const inScope = await HostelAllocation.exists({
            student: complaint.student ? complaint.student._id : complaint.student,
            isActive: true,
            floor: { $in: floorIds }
        });
        if (!inScope) {
            res.status(403);
            throw new Error('Access denied: complaint is outside your assigned hostel floors');
        }
    }

    // Prevent updates to closed complaints
    if (['Resolved', 'Rejected'].includes(complaint.status)) {
        res.status(400);
        throw new Error('This complaint is closed and cannot be modified');
    }

    const oldStatus = complaint.status;
    complaint.status = status || complaint.status;
    complaint.adminResponse = adminResponse || complaint.adminResponse;

    // Timeline Log
    if (oldStatus !== status && status) {
        complaint.timeline.push({
            action: `Status updated to ${status}`,
            time: new Date(),
            user: req.user.name
        });
    } else if (adminResponse) {
        const responder = req.user.role === 'admin' ? 'Admin'
            : req.user.role === 'staff' && req.user.staffPosition === 'Hostel Warden' ? 'Hostel Warden'
            : 'HOD';
        complaint.timeline.push({
            action: `Response added by ${responder}`,
            time: new Date(),
            user: req.user.name
        });
    }

    const updatedComplaint = await complaint.save();

    // Create notification if status changed
    if (oldStatus !== status && status) {
        const Notification = require('../models/Notification');
        const notificationMessage = `Your complaint regarding "${complaint.subject}" has been updated to "${status}". ${adminResponse ? 'Response: ' + adminResponse : ''}`;

        await Notification.create({
            title: `Complaint Status: ${status}`,
            message: notificationMessage,
            targetRole: 'student',
            createdBy: req.user._id,
            targetUser: complaint.student._id
        });
    }

    // Notify student via socket
    const io = req.app.get('io');
    io.emit(`complaint_update_${complaint.student._id}`, updatedComplaint);

    res.json(updatedComplaint);
});

// @desc    Delete a complaint
// @route   DELETE /api/complaints/:id
// @access  Private (Admin)
const deleteComplaint = asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        res.status(400);
        throw new Error('Invalid complaint ID');
    }
    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) {
        res.status(404);
        throw new Error('Complaint not found');
    }

    // Authorization Check
    const isAdmin = req.user.role === 'admin';
    const isHOD = req.user.role === 'faculty' && req.user.facultyPosition === 'HOD';

    if (!isAdmin) {
        if (isHOD) {
            // HOD can only delete if it's their department and recipient is HOD
            if (complaint.recipient !== 'HOD' || complaint.department !== req.user.department) {
                res.status(403);
                throw new Error('Not authorized to delete complaints outside your department');
            }
        } else {
            res.status(403);
            throw new Error('Not authorized to delete complaints');
        }
    }

    await complaint.deleteOne();
    res.json({ message: 'Complaint removed' });
});

module.exports = {
    createComplaint,
    getComplaints,
    getMyComplaints,
    updateComplaint,
    updateComplaintStatus,
    deleteComplaint
};
