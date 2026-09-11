const mongoose = require('mongoose');
const Complaint = require('../models/Complaint');
const User = require('../models/User');
const Notification = require('../models/Notification');
const HostelAllocation = require('../models/HostelAllocation');
const HostelWardenAssignment = require('../models/HostelWardenAssignment');
const { classifyComplaint } = require('../services/aiAnalyticsService');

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

    // Run grounded UniHub AI classification
    const aiResult = classifyComplaint(subject, description, category);

    // AI priority is automatically determined unless student/caller explicitly overrode it
    const effectivePriority = priority || aiClassification?.suggestedPriority || aiResult.suggestedPriority || 'Medium';

    // Build rich AI classification metadata
    const aiMeta = {
        suggestedCategory: aiClassification?.suggestedCategory || aiResult.suggestedCategory,
        suggestedPriority: aiClassification?.suggestedPriority || aiResult.suggestedPriority,
        suggestedRecipient: aiClassification?.suggestedRecipient || aiResult.suggestedRecipient,
        recommendedRecipient: aiResult.recommendedRecipient,
        urgency: aiResult.urgency,
        aiSummary: aiClassification?.aiSummary || aiResult.aiSummary,
        aiReason: aiClassification?.aiReason || aiResult.aiReason,
        confidence: aiClassification?.confidence || aiResult.confidence,
        confidenceScore: aiResult.confidenceScore,
        wasOverridden: Boolean(priority && priority !== aiResult.suggestedPriority),
        originalAiPriority: aiResult.suggestedPriority,
        classifiedAt: new Date()
    };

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
        priority: effectivePriority,
        aiClassification: aiMeta,
        timeline: [{
            action: `Complaint Filed (AI Priority: ${effectivePriority})`,
            time: new Date(),
            user: req.user.name
        }]
    };

    // Auto-assign Hostel-warden complaints to the warden assigned to the student's floor.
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

    // Position-aware notification dispatch based on priority and category
    try {
        const notifPayloads = [];

        if (effectivePriority === 'Critical') {
            // Critical grievance escalation: always notify Administration
            notifPayloads.push({
                title: `🚨 CRITICAL Complaint: ${subject}`,
                message: `Immediate intervention required: [${category}] ${description.substring(0, 120)}... (Student: ${req.user.name})`,
                targetRole: 'admin',
                createdBy: req.user._id,
                source: 'complaint_critical'
            });

            // If security/theft: also notify Security Officer
            if (category === 'Security Issues' || /theft|stolen|assault|violence|ragging|harassment/i.test(subject + ' ' + description)) {
                notifPayloads.push({
                    title: `🚨 Security Incident: ${subject}`,
                    message: `Security incident reported: ${description.substring(0, 120)}...`,
                    targetRole: 'staff',
                    targetPosition: 'Security Officer',
                    createdBy: req.user._id,
                    source: 'complaint_security'
                });
            }

            // If hostel-related: also notify Hostel Warden
            if (recipient === 'Hostel Warden' || category === 'Hostel Issues' || /hostel|mess|dorm|room/i.test(description)) {
                notifPayloads.push({
                    title: `🚨 Critical Hostel Incident: ${subject}`,
                    message: `Critical hostel report from ${req.user.name}: ${description.substring(0, 120)}...`,
                    targetRole: 'staff',
                    targetPosition: 'Hostel Warden',
                    createdBy: req.user._id,
                    source: 'complaint_hostel'
                });
            }
        } else if (recipient === 'HOD' || category.includes('Academic') || category.includes('Faculty') || category.includes('Marks')) {
            // Academic complaint: scoped strictly to HOD of the student's department
            notifPayloads.push({
                title: `Academic Grievance: ${subject}`,
                message: `New student complaint submitted for ${req.user.department}: ${description.substring(0, 120)}...`,
                targetRole: 'faculty',
                targetPosition: 'HOD',
                targetDepartment: req.user.department,
                createdBy: req.user._id,
                source: 'complaint_academic'
            });
        } else if (recipient === 'Hostel Warden' || category === 'Hostel Issues') {
            // Hostel complaint: scoped strictly to Hostel Warden
            notifPayloads.push({
                title: `Hostel Grievance: ${subject}`,
                message: `New hostel complaint submitted by ${req.user.name}: ${description.substring(0, 120)}...`,
                targetRole: 'staff',
                targetPosition: 'Hostel Warden',
                createdBy: req.user._id,
                source: 'complaint_hostel'
            });
        } else {
            // General admin grievance
            notifPayloads.push({
                title: `New Grievance [${category}]: ${subject}`,
                message: `${req.user.name} filed a grievance (${effectivePriority} Priority): ${description.substring(0, 120)}...`,
                targetRole: 'admin',
                createdBy: req.user._id,
                source: 'complaint_admin'
            });
        }

        for (const np of notifPayloads) {
            await Notification.create(np);
        }
    } catch (notifErr) {
        console.error('Error dispatching position-aware complaint notifications:', notifErr.message);
    }

    // Emit socket event
    const io = req.app.get('io');
    if (io) io.emit('new_complaint', complaint);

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

    // Custom sort for priority: Critical > High > Medium > Low
    const priorityMap = { 'Critical': 0, 'High': 1, 'Medium': 2, 'Low': 3 };
    const sortedComplaints = complaints.sort((a, b) => {
        const pA = priorityMap[a.priority] !== undefined ? priorityMap[a.priority] : 4;
        const pB = priorityMap[b.priority] !== undefined ? priorityMap[b.priority] : 4;
        if (pA !== pB) {
            return pA - pB;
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

// @desc    Update complaint status / Admin override triage
// @route   PUT /api/complaints/:id
// @access  Private (Admin/Staff/HOD)
const updateComplaintStatus = asyncHandler(async (req, res) => {
    const { status, adminResponse, priority, category, recipient, overrideReason } = req.body;
    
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

    // Prevent updates to closed complaints unless reopening or changing status
    if (['Resolved', 'Rejected'].includes(complaint.status) && !status) {
        res.status(400);
        throw new Error('This complaint is closed and cannot be modified');
    }

    const oldStatus = complaint.status;
    const oldPriority = complaint.priority;
    const oldCategory = complaint.category;
    const oldRecipient = complaint.recipient;

    if (status) complaint.status = status;
    if (adminResponse !== undefined) complaint.adminResponse = adminResponse;

    // Admin priority review and override
    if (priority && priority !== oldPriority) {
        complaint.priority = priority;
        if (!complaint.aiClassification) complaint.aiClassification = {};
        complaint.aiClassification.wasOverridden = true;
        complaint.aiClassification.originalAiPriority = complaint.aiClassification.originalAiPriority || complaint.aiClassification.suggestedPriority || oldPriority;
        complaint.aiClassification.finalAdminPriority = priority;
        complaint.aiClassification.overrideReason = overrideReason || '';
        complaint.aiClassification.overriddenBy = req.user._id;
        complaint.aiClassification.overriddenAt = new Date();

        complaint.timeline.push({
            action: `Priority overridden from ${oldPriority} to ${priority} by ${req.user.name}${overrideReason ? ` (${overrideReason})` : ''}`,
            time: new Date(),
            user: req.user.name
        });
    }

    // Category correction
    if (category && category !== oldCategory) {
        complaint.category = category;
        complaint.timeline.push({
            action: `Category updated from ${oldCategory} to ${category} by ${req.user.name}`,
            time: new Date(),
            user: req.user.name
        });
    }

    // Recipient reassignment
    if (recipient && recipient !== oldRecipient) {
        complaint.recipient = recipient;
        complaint.timeline.push({
            action: `Recipient reassigned from ${oldRecipient} to ${recipient} by ${req.user.name}`,
            time: new Date(),
            user: req.user.name
        });
    }

    // Timeline Log for status / response
    if (oldStatus !== status && status) {
        complaint.timeline.push({
            action: `Status updated to ${status}`,
            time: new Date(),
            user: req.user.name
        });
    } else if (adminResponse && adminResponse !== complaint.adminResponse) {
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
    if (io) io.emit(`complaint_update_${complaint.student._id}`, updatedComplaint);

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
