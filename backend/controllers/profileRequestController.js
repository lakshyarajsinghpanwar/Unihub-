const ProfileRequest = require('../models/ProfileRequest');
const User = require('../models/User');
const UserAuditLog = require('../models/UserAuditLog');
const Notification = require('../models/Notification');
const {
    notifyUser,
    notifyAdmins,
    notifyRegistrars,
    notifyAdministrativeOfficers
} = require('../utils/notificationHelpers');

/**
 * Disallowed fields for security (prevent privilege escalation)
 */
const FORBIDDEN_FIELDS = [
    'role',
    'permissions',
    'password',
    'adminRole',
    'isVerified',
    'status',
    '_id',
    'createdAt',
    'updatedAt'
];

/**
 * Authority Resolution Engine
 * Determines responsible authority based on requester's role, position, department, and field.
 */
function resolveAuthority(user, correctionType, field) {
    const role = user.role;
    const pos = (user.facultyPosition || user.staffPosition || '').toLowerCase();

    // 1. Students reporting academic, personal, or registration issues -> Administrative Officer or Registrar
    if (role === 'student') {
        if (correctionType === 'Academic Information' || field.toLowerCase().includes('enrollment') || field.toLowerCase().includes('course')) {
            return {
                targetRole: 'staff',
                staffPosition: 'Registrar',
                authorityName: 'Office of the Registrar',
                notifyFn: notifyRegistrars
            };
        }
        return {
            targetRole: 'staff',
            staffPosition: 'Administrative Officer',
            authorityName: 'Student Administration / Verification Authority',
            notifyFn: notifyAdministrativeOfficers
        };
    }

    // 2. Faculty / HOD professional & institutional details -> Central Administration / Registrar
    if (role === 'faculty') {
        if (pos.includes('hod') || pos.includes('dean') || correctionType === 'Professional Information') {
            return {
                targetRole: 'admin',
                authorityName: 'Central Academic Administration',
                notifyFn: notifyAdmins
            };
        }
        return {
            targetRole: 'staff',
            staffPosition: 'Registrar',
            authorityName: 'Registrar / Academic Records',
            notifyFn: notifyRegistrars
        };
    }

    // 3. Non-teaching staff -> Administrative Officer or Central Admin
    if (role === 'staff') {
        return {
            targetRole: 'admin',
            authorityName: 'Central Administration Authority',
            notifyFn: notifyAdmins
        };
    }

    // Fallback -> Central Admins
    return {
        targetRole: 'admin',
        authorityName: 'Central University Administration',
        notifyFn: notifyAdmins
    };
}

// @desc    Submit a profile correction request
// @route   POST /api/profile-requests
// @access  Private
const createProfileRequest = async (req, res) => {
    try {
        const {
            correctionType = 'Personal Information',
            field,
            currentValue = '',
            requestedValue,
            reason,
            additionalMessage = '',
            attachmentUrl = ''
        } = req.body;

        if (!field || !field.trim()) {
            return res.status(400).json({ message: 'Field to correct is required' });
        }
        if (!requestedValue || !requestedValue.trim()) {
            return res.status(400).json({ message: 'Requested correct value is required' });
        }
        if (!reason || !reason.trim()) {
            return res.status(400).json({ message: 'Reason for correction is required' });
        }

        // Security validation against privilege escalation
        const normalizedField = field.trim().toLowerCase();
        if (FORBIDDEN_FIELDS.includes(normalizedField) || normalizedField.includes('role') || normalizedField.includes('password') || normalizedField.includes('permission')) {
            return res.status(403).json({
                message: 'Security policy violation: Role, password, and permission fields cannot be altered via Profile Correction.'
            });
        }

        // Generate unique request ID: PCR-XXXXXX
        const randomNum = Math.floor(100000 + Math.random() * 900000);
        const requestId = `PCR-${randomNum}`;

        // Resolve responsible authority
        const authority = resolveAuthority(req.user, correctionType, field);

        const request = await ProfileRequest.create({
            requestId,
            user: req.user._id,
            requesterName: req.user.name || '',
            requesterEmail: req.user.email || '',
            requesterRole: req.user.role || '',
            requesterPosition: req.user.facultyPosition || req.user.staffPosition || '',
            department: req.user.department || '',
            correctionType,
            field: field.trim(),
            currentValue: currentValue.trim(),
            requestedValue: requestedValue.trim(),
            reason: reason.trim(),
            additionalMessage: additionalMessage.trim(),
            attachmentUrl: attachmentUrl.trim(),
            resolvedAuthorityRole: authority.targetRole,
            resolvedAuthorityName: authority.authorityName,
            status: 'SUBMITTED'
        });

        // 1. Notify the requester that their request has been submitted
        await notifyUser(req.user._id, {
            title: `Profile Correction Request Submitted (${requestId})`,
            message: `Your request to correct '${field}' has been received and routed to ${authority.authorityName} for verification.`,
            source: 'profile',
            targetType: 'profile',
            targetId: requestId,
            actionLabel: 'View Profile',
            createdBy: req.user._id
        });

        // 2. Notify the resolved authority
        if (authority.notifyFn) {
            await authority.notifyFn({
                title: `Profile Correction Request (${requestId})`,
                message: `${req.user.name} (${req.user.role?.toUpperCase()}) requested correction for ${field}.`,
                source: 'profile_request',
                targetType: 'profile_request',
                targetId: requestId,
                actionLabel: 'Review Request',
                createdBy: req.user._id
            });
        }

        res.status(201).json(request);
    } catch (error) {
        console.error('[Create Profile Request Error]', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get current user's profile correction requests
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

// @desc    Get all profile correction requests routed to the caller's authority level
// @route   GET /api/profile-requests
// @access  Private (Authorized Authority: Admin, Super Admin, Registrar, Administrative Officer)
const getAllProfileRequests = async (req, res) => {
    try {
        const user = req.user;
        const query = {};

        // Scope requests based on caller's role
        if (user.role === 'admin') {
            // Admins see all requests or those routed to admin
        } else if (user.role === 'staff' && user.staffPosition === 'Registrar') {
            query.$or = [
                { resolvedAuthorityRole: 'staff', resolvedAuthorityName: /registrar/i },
                { requesterRole: 'student' }
            ];
        } else if (user.role === 'staff' && user.staffPosition === 'Administrative Officer') {
            query.$or = [
                { resolvedAuthorityRole: 'staff' },
                { requesterRole: 'student' }
            ];
        } else {
            return res.status(403).json({ message: 'Unauthorized to review profile correction requests' });
        }

        const requests = await ProfileRequest.find(query)
            .populate('user', 'name email role facultyPosition staffPosition enrollmentNo department division')
            .sort({ createdAt: -1 });
        res.status(200).json(requests);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Review and decide on a profile correction request (Approve / Reject / More Info)
// @route   PUT /api/profile-requests/:id
// @access  Private (Authorized Authority)
const updateProfileRequestStatus = async (req, res) => {
    try {
        const { status, adminComment = '' } = req.body;
        const request = await ProfileRequest.findById(req.params.id);

        if (!request) {
            return res.status(404).json({ message: 'Profile request not found' });
        }

        // Authorization check: Only authorized authorities can act
        const caller = req.user;
        const isAuthorized = caller.role === 'admin' ||
            (caller.role === 'staff' && (caller.staffPosition === 'Registrar' || caller.staffPosition === 'Administrative Officer'));

        if (!isAuthorized) {
            return res.status(403).json({ message: 'You do not have permission to approve or reject profile corrections.' });
        }

        const validStatuses = ['UNDER_REVIEW', 'APPROVED', 'REJECTED', 'MORE_INFORMATION_REQUIRED', 'RESOLVED'];
        if (status && !validStatuses.includes(status)) {
            return res.status(400).json({ message: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
        }

        const oldStatus = request.status;
        if (status) request.status = status;
        request.adminComment = adminComment;
        request.reviewedBy = caller._id;
        request.reviewerName = caller.name;
        request.reviewedAt = new Date();

        // If APPROVED: Apply the update to the authoritative User document
        if (status === 'APPROVED') {
            const targetUser = await User.findById(request.user);
            if (targetUser) {
                const fieldName = request.field;
                const oldVal = targetUser[fieldName];
                const newVal = request.requestedValue;

                // Safe field assignment
                if (!FORBIDDEN_FIELDS.includes(fieldName.toLowerCase())) {
                    targetUser[fieldName] = newVal;
                    await targetUser.save();

                    // Create immutable UserAuditLog
                    await UserAuditLog.create({
                        actor: {
                            userId: caller._id,
                            name: caller.name,
                            email: caller.email,
                            role: caller.role,
                            adminRole: caller.adminRole || caller.staffPosition || ''
                        },
                        targetUser: {
                            userId: targetUser._id,
                            name: targetUser.name,
                            email: targetUser.email,
                            role: targetUser.role
                        },
                        action: 'USER_UPDATED',
                        changedFields: [{
                            field: fieldName,
                            oldValue: oldVal,
                            newValue: newVal
                        }],
                        ipAddress: req.ip || ''
                    });
                }
            }
        }

        const updatedRequest = await request.save();

        // Send targeted notification to the requester
        let notificationMsg = '';
        if (status === 'APPROVED') {
            notificationMsg = `Your profile correction request ${request.requestId} for '${request.field}' has been APPROVED and updated by ${caller.name}.`;
        } else if (status === 'REJECTED') {
            notificationMsg = `Your profile correction request ${request.requestId} for '${request.field}' was REJECTED. Reason: ${adminComment || 'Information could not be verified'}.`;
        } else if (status === 'MORE_INFORMATION_REQUIRED') {
            notificationMsg = `Additional information is required for request ${request.requestId}: ${adminComment}.`;
        } else if (status === 'UNDER_REVIEW') {
            notificationMsg = `Your profile correction request ${request.requestId} is currently UNDER REVIEW by ${caller.name}.`;
        }

        if (notificationMsg) {
            await notifyUser(request.user, {
                title: `Profile Correction ${request.requestId}: ${status.replace(/_/g, ' ')}`,
                message: notificationMsg,
                source: 'profile',
                targetType: 'profile',
                targetId: request.requestId,
                actionLabel: 'View Profile',
                createdBy: caller._id
            });
        }

        res.status(200).json(updatedRequest);
    } catch (error) {
        console.error('[Update Profile Request Status Error]', error);
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    createProfileRequest,
    getMyProfileRequests,
    getAllProfileRequests,
    updateProfileRequestStatus
};
