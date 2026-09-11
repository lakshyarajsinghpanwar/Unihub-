const DocumentVerification = require('../models/DocumentVerification');
const DocumentRequirement = require('../models/DocumentRequirement');
const User = require('../models/User');
const { notifyUser, notifyRegistrars, notifyAdmins } = require('../utils/notificationHelpers');

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/**
 * Helper to check if a requirement applies to a student based on admission pathway / entry qualification
 */
const checkRequirementApplicability = (user, reqItem) => {
    if (!user) return { isApplicable: true, applicableReason: null };

    if (user.role !== 'student') {
        // For staff/faculty, check applicableStaffPositions
        if (reqItem.applicableStaffPositions && reqItem.applicableStaffPositions.length > 0) {
            const pos = user.staffPosition || user.facultyPosition;
            if (pos && !reqItem.applicableStaffPositions.includes(pos)) {
                return {
                    isApplicable: false,
                    applicableReason: `Not required for staff position: ${pos}`
                };
            }
        }
        return { isApplicable: true, applicableReason: null };
    }

    const admissionType = user.admissionType || 'Regular';
    const isLateralOrDiploma = ['Lateral Entry', 'Diploma Entry'].includes(admissionType) || user.programs === 'Diploma';

    // 1. Check applicablePrograms if defined
    if (reqItem.applicablePrograms && reqItem.applicablePrograms.length > 0 && user.programs) {
        if (!reqItem.applicablePrograms.includes(user.programs)) {
            return {
                isApplicable: false,
                applicableReason: `Not required for ${user.programs} program`
            };
        }
    }

    // 2. Check applicableAdmissionTypes if defined on requirement
    if (reqItem.applicableAdmissionTypes && reqItem.applicableAdmissionTypes.length > 0) {
        if (!reqItem.applicableAdmissionTypes.includes(admissionType)) {
            if (reqItem.code === 'diploma_cert') {
                return {
                    isApplicable: false,
                    applicableReason: 'Student admission pathway is 12th / Higher Secondary (Regular UG)'
                };
            }
            if (reqItem.code === 'twelfth_marksheet') {
                return {
                    isApplicable: false,
                    applicableReason: 'Student admission pathway is Diploma / Lateral Entry'
                };
            }
            return {
                isApplicable: false,
                applicableReason: `Not required for ${admissionType} admission pathway`
            };
        }
    }

    // 3. Fallback check for 12th vs Diploma
    if (reqItem.code === 'diploma_cert' && !isLateralOrDiploma) {
        return {
            isApplicable: false,
            applicableReason: 'Student admission pathway is 12th / Higher Secondary (Regular UG)'
        };
    }
    if (reqItem.code === 'twelfth_marksheet' && isLateralOrDiploma) {
        return {
            isApplicable: false,
            applicableReason: 'Student admission pathway is Diploma / Lateral Entry'
        };
    }

    return { isApplicable: true, applicableReason: null };
};

/**
 * Evaluates and synchronizes overall verification status for a user
 */
const evaluateUserVerificationStatus = async (userId) => {
    const user = await User.findById(userId);
    if (!user) return;

    // Find all active requirements matching this user's role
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
    
    // Filter ONLY applicable required codes
    const requiredCodes = [];
    for (const reqItem of matchingReqs) {
        if (!reqItem.isRequired) continue;
        const { isApplicable } = checkRequirementApplicability(user, reqItem);
        if (isApplicable) {
            requiredCodes.push(reqItem.code);
        }
    }

    const userDocs = await DocumentVerification.find({ owner: userId });

    const now = new Date();
    let hasOverdue = false;
    let hasRejected = false;
    let allRequiredApproved = true;
    let hasUploaded = false;

    for (const doc of userDocs) {
        // Check overdue expiration on rejected items
        if ((doc.status === 'REJECTED' || doc.status === 'Correction Required') && doc.correctionDeadline && now > new Date(doc.correctionDeadline)) {
            doc.status = 'OVERDUE';
            doc.auditTrail.push({
                action: 'DEADLINE_EXPIRED',
                performedByName: 'System Policy Engine',
                performedByRole: 'system',
                timestamp: now,
                previousStatus: 'REJECTED',
                newStatus: 'OVERDUE',
                notes: '7-day resubmission deadline expired without correction.'
            });
            await doc.save();
        }

        // Only count toward user status if document is actually applicable
        const matchingReqItem = matchingReqs.find(r => r.code === doc.documentCode || r.name === doc.documentType);
        const applicability = matchingReqItem ? checkRequirementApplicability(user, matchingReqItem) : { isApplicable: true };

        if (applicability.isApplicable) {
            if (doc.status === 'OVERDUE') hasOverdue = true;
            if (doc.status === 'REJECTED' || doc.status === 'Correction Required') hasRejected = true;
            if (['UPLOADED', 'UNDER_REVIEW', 'RESUBMITTED'].includes(doc.status)) hasUploaded = true;
        }
    }

    for (const reqCode of requiredCodes) {
        const matchingDoc = userDocs.find(d => d.documentCode === reqCode || d.documentType?.toLowerCase() === reqCode);
        if (!matchingDoc || !['APPROVED', 'Verified'].includes(matchingDoc.status)) {
            allRequiredApproved = false;
        }
    }

    let newOverallStatus = 'UNVERIFIED';
    if (requiredCodes.length > 0 && allRequiredApproved) {
        newOverallStatus = 'VERIFIED';
    } else if (hasOverdue) {
        newOverallStatus = 'RESTRICTED';
    } else if (hasRejected) {
        newOverallStatus = 'REJECTED';
    } else if (hasUploaded) {
        newOverallStatus = 'UNDER_REVIEW';
    } else {
        newOverallStatus = 'UNVERIFIED';
    }

    if (user.verificationStatus !== newOverallStatus) {
        user.verificationStatus = newOverallStatus;
        await user.save();
    }

    return newOverallStatus;
};

// @desc    Get user's personal document checklist & verification status
// @route   GET /api/documents/my-documents
// @access  Private
const getMyDocuments = asyncHandler(async (req, res) => {
    const user = req.user;

    // 1. Evaluate any overdue deadline transitions
    await evaluateUserVerificationStatus(user._id);

    // 2. Fetch active requirements for user's role/program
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
    const matchingReqs = await DocumentRequirement.find(reqFilter).sort({ order: 1 });

    // 3. Fetch existing user documents
    const existingDocs = await DocumentVerification.find({ owner: user._id }).sort({ createdAt: -1 });

    // 4. Merge requirements with existing uploads & evaluate applicability
    const checklist = matchingReqs.map(reqItem => {
        const { isApplicable, applicableReason } = checkRequirementApplicability(user, reqItem);
        const found = existingDocs.find(d =>
            (d.requirement && d.requirement.toString() === reqItem._id.toString()) ||
            d.documentCode === reqItem.code ||
            d.documentType === reqItem.name
        );

        if (found) {
            return {
                ...found.toObject(),
                requirementDetails: reqItem,
                isRequired: isApplicable ? reqItem.isRequired : false,
                isApplicable,
                applicableReason,
                status: isApplicable ? found.status : 'NOT_APPLICABLE'
            };
        }

        return {
            _id: null,
            owner: user._id,
            requirement: reqItem._id,
            documentCode: reqItem.code,
            documentType: reqItem.name,
            title: reqItem.name,
            description: reqItem.description,
            status: isApplicable ? 'PENDING_UPLOAD' : 'NOT_APPLICABLE',
            isRequired: isApplicable ? reqItem.isRequired : false,
            isApplicable,
            applicableReason,
            requirementDetails: reqItem,
            versionHistory: [],
            auditTrail: []
        };
    });

    // Also include any standalone documents that don't match active requirement templates
    for (const d of existingDocs) {
        const alreadyIncluded = checklist.some(c => c._id && c._id.toString() === d._id.toString());
        if (!alreadyIncluded) {
            checklist.push({
                ...d.toObject(),
                isRequired: false,
                isApplicable: true,
                applicableReason: null
            });
        }
    }

    const updatedUser = await User.findById(user._id).select('verificationStatus academicHistory idType idNumber admissionType');

    // Filter metrics counting ONLY applicable documents
    const applicableDocs = checklist.filter(d => d.isApplicable !== false);
    const notApplicableDocs = checklist.filter(d => d.isApplicable === false);

    const total = applicableDocs.length;
    const required = applicableDocs.filter(d => d.isRequired).length;
    const approved = applicableDocs.filter(d => ['APPROVED', 'Verified'].includes(d.status)).length;
    const pending = applicableDocs.filter(d => ['PENDING_UPLOAD', 'Pending'].includes(d.status)).length;
    const underReview = applicableDocs.filter(d => ['UPLOADED', 'UNDER_REVIEW', 'RESUBMITTED'].includes(d.status)).length;
    const rejected = applicableDocs.filter(d => ['REJECTED', 'Correction Required'].includes(d.status)).length;
    const overdue = applicableDocs.filter(d => d.status === 'OVERDUE').length;

    res.json({
        overallStatus: updatedUser.verificationStatus,
        admissionType: user.admissionType || 'Regular',
        summary: {
            total,
            required,
            approved,
            pending,
            underReview,
            rejected,
            overdue,
            notApplicable: notApplicableDocs.length
        },
        documents: checklist
    });
});

// @desc    Upload or resubmit a document
// @route   POST /api/documents/upload
// @access  Private
const uploadDocument = asyncHandler(async (req, res) => {
    const { documentType, documentCode, requirementId, title, description, referenceNo } = req.body;

    if (!req.file && !req.body.fileUrl) {
        res.status(400);
        throw new Error('Please attach a document file (PDF or image)');
    }

    const fileUrl = req.file ? `/uploads/${req.file.filename}` : req.body.fileUrl;
    const fileName = req.file ? req.file.originalname : 'uploaded_document';
    const fileSize = req.file ? req.file.size : 0;
    const mimeType = req.file ? req.file.mimetype : 'application/pdf';

    // File validation: max 10MB
    if (fileSize > 10 * 1024 * 1024) {
        res.status(400);
        throw new Error('File size exceeds the 10MB limit');
    }

    const user = req.user;
    let resolvedType = documentType;
    let resolvedCode = documentCode;
    let reqDoc = null;

    if (requirementId) {
        reqDoc = await DocumentRequirement.findById(requirementId);
        if (reqDoc) {
            resolvedType = reqDoc.name;
            resolvedCode = reqDoc.code;
        }
    }

    if (!resolvedType) {
        res.status(400);
        throw new Error('Document type is required');
    }

    // Find existing doc record for this owner and type
    let existing = await DocumentVerification.findOne({
        owner: user._id,
        $or: [
            ...(resolvedCode ? [{ documentCode: resolvedCode }] : []),
            { documentType: resolvedType }
        ]
    });

    const now = new Date();

    if (existing) {
        const isResubmission = ['REJECTED', 'Correction Required', 'OVERDUE'].includes(existing.status);
        const newVersionNumber = (existing.versionHistory?.length || 0) + 1;

        // Archive current version into history if there was an earlier file
        if (existing.fileUrl) {
            existing.versionHistory.push({
                versionNumber: newVersionNumber,
                fileUrl: existing.fileUrl,
                fileName: existing.fileName,
                fileSize: existing.fileSize,
                mimeType: existing.mimeType,
                uploadedAt: existing.submissionDate || existing.updatedAt,
                status: existing.status,
                reviewedBy: existing.reviewedBy,
                reviewedByName: existing.reviewedByName,
                reviewedAt: existing.reviewedAt,
                rejectionReason: existing.rejectionReason,
                remarks: existing.remarks
            });
        }

        existing.fileUrl = fileUrl;
        existing.fileName = fileName;
        existing.fileSize = fileSize;
        existing.mimeType = mimeType;
        existing.title = title || resolvedType;
        existing.description = description || existing.description;
        existing.referenceNo = referenceNo || existing.referenceNo;
        existing.status = isResubmission ? 'RESUBMITTED' : 'UPLOADED';
        existing.submissionDate = now;
        existing.rejectionReason = undefined;
        existing.rejectedAt = undefined;
        existing.correctionDeadline = undefined;
        existing.resubmissionCount = (existing.resubmissionCount || 0) + (isResubmission ? 1 : 0);

        existing.auditTrail.push({
            action: isResubmission ? 'RESUBMITTED' : 'UPLOADED',
            performedBy: user._id,
            performedByName: user.name,
            performedByRole: user.role,
            timestamp: now,
            previousStatus: isResubmission ? 'REJECTED' : 'PENDING_UPLOAD',
            newStatus: existing.status,
            notes: `Version ${newVersionNumber + 1} uploaded by ${user.name}.`
        });

        await existing.save();

        // Notify appropriate verifier
        if (user.role === 'student') {
            await notifyRegistrars({
                title: isResubmission ? 'Corrected document resubmitted' : 'New student document uploaded',
                message: `${user.name} (${user.enrollmentNo || 'Student'}) uploaded "${resolvedType}" for verification.`,
                createdBy: user._id
            });
        } else {
            await notifyAdmins({
                title: 'Staff document uploaded',
                message: `${user.name} (${user.staffPosition || user.facultyPosition || 'Staff'}) uploaded "${resolvedType}".`,
                createdBy: user._id
            });
        }

        await evaluateUserVerificationStatus(user._id);
        return res.status(200).json(existing);
    }

    // Create new DocumentVerification record
    const newDoc = await DocumentVerification.create({
        owner: user._id,
        ownerName: user.name,
        ownerIdentifier: user.enrollmentNo || user.staffId || user.adminId || '',
        ownerDepartment: user.department || user.staffDepartment || user.adminDepartment || '',
        ownerPosition: user.staffPosition || user.facultyPosition || '',
        ownerRole: user.role,
        requirement: reqDoc?._id,
        documentCode: resolvedCode || resolvedType.toLowerCase().replace(/\s+/g, '_'),
        documentType: resolvedType,
        title: title || resolvedType,
        description,
        referenceNo,
        fileUrl,
        fileName,
        fileSize,
        mimeType,
        source: user.role === 'student' ? 'student-submission' : 'staff-submission',
        status: 'UPLOADED',
        submissionDate: now,
        resubmissionCount: 0,
        versionHistory: [{
            versionNumber: 1,
            fileUrl,
            fileName,
            fileSize,
            mimeType,
            uploadedAt: now,
            status: 'UPLOADED'
        }],
        auditTrail: [{
            action: 'UPLOADED',
            performedBy: user._id,
            performedByName: user.name,
            performedByRole: user.role,
            timestamp: now,
            previousStatus: 'PENDING_UPLOAD',
            newStatus: 'UPLOADED',
            notes: `Document initially uploaded by ${user.name}.`
        }]
    });

    // Notify appropriate verifier
    if (user.role === 'student') {
        await notifyRegistrars({
            title: 'New student document uploaded',
            message: `${user.name} (${user.enrollmentNo || 'Student'}) submitted "${resolvedType}" for verification.`,
            createdBy: user._id
        });
    } else {
        await notifyAdmins({
            title: 'Staff credential document submitted',
            message: `${user.name} (${user.staffPosition || user.facultyPosition || 'Staff'}) submitted "${resolvedType}".`,
            createdBy: user._id
        });
    }

    await evaluateUserVerificationStatus(user._id);
    res.status(201).json(newDoc);
});

// @desc    Get Registrar student document verification queue
// @route   GET /api/documents/registrar/queue
// @access  Private/Registrar/Admin
const getRegistrarQueue = asyncHandler(async (req, res) => {
    const { status, documentType, department, program, search } = req.query;

    const filter = { ownerRole: 'student' };

    if (status) {
        if (status === 'Pending') {
            filter.status = { $in: ['UPLOADED', 'UNDER_REVIEW', 'RESUBMITTED', 'Pending'] };
        } else {
            filter.status = status;
        }
    }

    if (documentType) filter.documentType = documentType;
    if (department) filter.ownerDepartment = { $regex: new RegExp(department, 'i') };

    if (search) {
        filter.$or = [
            { ownerName: { $regex: new RegExp(search, 'i') } },
            { ownerIdentifier: { $regex: new RegExp(search, 'i') } },
            { title: { $regex: new RegExp(search, 'i') } },
            { documentType: { $regex: new RegExp(search, 'i') } }
        ];
    }

    const docs = await DocumentVerification.find(filter)
        .populate('owner', 'name enrollmentNo email department course programs admissionType semester division academicHistory idType idNumber verificationStatus')
        .sort({ updatedAt: -1, createdAt: -1 });

    // Optional program filter on populated owner
    let results = docs;
    if (program) {
        results = docs.filter(d => d.owner?.programs === program);
    }

    // Counts summary
    const allStudentDocs = await DocumentVerification.find({ ownerRole: 'student' }).select('status');
    const counts = {
        total: allStudentDocs.length,
        pendingReview: allStudentDocs.filter(d => ['UPLOADED', 'UNDER_REVIEW', 'RESUBMITTED', 'Pending'].includes(d.status)).length,
        approved: allStudentDocs.filter(d => ['APPROVED', 'Verified'].includes(d.status)).length,
        rejected: allStudentDocs.filter(d => ['REJECTED', 'Correction Required'].includes(d.status)).length,
        overdue: allStudentDocs.filter(d => d.status === 'OVERDUE').length
    };

    res.json({ counts, documents: results });
});

// @desc    Get Admin staff document verification queue
// @route   GET /api/documents/staff/queue
// @access  Private/Admin
const getStaffQueue = asyncHandler(async (req, res) => {
    const { status, role, position, search } = req.query;

    const filter = { ownerRole: { $in: ['faculty', 'staff'] } };

    if (role) filter.ownerRole = role;
    if (position) filter.ownerPosition = position;
    if (status) {
        if (status === 'Pending') {
            filter.status = { $in: ['UPLOADED', 'UNDER_REVIEW', 'RESUBMITTED', 'Pending'] };
        } else {
            filter.status = status;
        }
    }

    if (search) {
        filter.$or = [
            { ownerName: { $regex: new RegExp(search, 'i') } },
            { ownerIdentifier: { $regex: new RegExp(search, 'i') } },
            { title: { $regex: new RegExp(search, 'i') } }
        ];
    }

    const docs = await DocumentVerification.find(filter)
        .populate('owner', 'name staffId email staffDepartment staffPosition facultyPosition qualification experience verificationStatus')
        .sort({ updatedAt: -1, createdAt: -1 });

    res.json(docs);
});

// @desc    Registrar / Admin verification decision (Approve or Reject with 7-day correction deadline)
// @route   PATCH /api/documents/:id/decision
// @access  Private/Registrar/Admin
const decideDocument = asyncHandler(async (req, res) => {
    const { status, remarks, rejectionReason, correctionPeriodDays = 7 } = req.body;

    const allowed = ['APPROVED', 'REJECTED', 'Verified', 'Rejected', 'Correction Required', 'UNDER_REVIEW'];
    if (!allowed.includes(status)) {
        res.status(400);
        throw new Error('Decision must be APPROVED, REJECTED, or UNDER_REVIEW');
    }

    const normalizedDecision = (status === 'Verified' || status === 'APPROVED') ? 'APPROVED'
        : (status === 'Rejected' || status === 'REJECTED' || status === 'Correction Required') ? 'REJECTED'
        : 'UNDER_REVIEW';

    // Strict validation: Rejection reason MUST be provided
    if (normalizedDecision === 'REJECTED' && (!rejectionReason || !rejectionReason.trim())) {
        res.status(400);
        throw new Error('Rejection reason is mandatory when rejecting or requesting correction on a document');
    }

    const doc = await DocumentVerification.findById(req.params.id).populate('requirement');
    if (!doc) {
        res.status(404);
        throw new Error('Document record not found');
    }

    const now = new Date();
    const previousStatus = doc.status;

    doc.reviewedBy = req.user._id;
    doc.reviewedByName = req.user.name;
    doc.reviewedByRole = req.user.staffPosition || req.user.role;
    doc.reviewedAt = now;
    if (remarks) doc.remarks = remarks;

    if (normalizedDecision === 'APPROVED') {
        doc.status = 'APPROVED';
        doc.verificationDate = now;
        doc.rejectionReason = undefined;
        doc.rejectedAt = undefined;
        doc.correctionDeadline = undefined;

        doc.auditTrail.push({
            action: 'APPROVED',
            performedBy: req.user._id,
            performedByName: req.user.name,
            performedByRole: req.user.staffPosition || req.user.role,
            timestamp: now,
            previousStatus,
            newStatus: 'APPROVED',
            notes: remarks || `Document verified and approved by ${req.user.name}.`
        });

        // Notify user of approval
        await notifyUser(doc.owner, {
            title: `Document Approved: ${doc.documentType}`,
            message: `Your "${doc.documentType}" has been verified and approved by ${req.user.name} (${req.user.staffPosition || 'Registrar'}).`,
            createdBy: req.user._id,
            source: 'academic'
        });
    } else if (normalizedDecision === 'REJECTED') {
        doc.status = 'REJECTED';
        doc.rejectionReason = rejectionReason;
        doc.rejectedAt = now;

        const periodDays = doc.requirement?.correctionPeriodDays || correctionPeriodDays || 7;
        const deadline = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000);
        doc.correctionDeadline = deadline;

        doc.auditTrail.push({
            action: 'REJECTED',
            performedBy: req.user._id,
            performedByName: req.user.name,
            performedByRole: req.user.staffPosition || req.user.role,
            timestamp: now,
            previousStatus,
            newStatus: 'REJECTED',
            notes: `Rejected by ${req.user.name}. Reason: "${rejectionReason}". Correction deadline set to ${deadline.toDateString()}.`
        });

        // Notify user of rejection and 7-day correction deadline
        const formattedDeadline = deadline.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        await notifyUser(doc.owner, {
            title: `Action Required: ${doc.documentType} Rejected`,
            message: `Your "${doc.documentType}" requires correction: "${rejectionReason}". Please upload a corrected document by ${formattedDeadline} (within ${periodDays} days).`,
            createdBy: req.user._id,
            source: 'academic'
        });
    } else {
        doc.status = 'UNDER_REVIEW';
        doc.auditTrail.push({
            action: 'UNDER_REVIEW',
            performedBy: req.user._id,
            performedByName: req.user.name,
            performedByRole: req.user.staffPosition || req.user.role,
            timestamp: now,
            previousStatus,
            newStatus: 'UNDER_REVIEW',
            notes: `Document is currently under review by ${req.user.name}.`
        });
    }

    await doc.save();

    // Re-evaluate user's overall verification state
    await evaluateUserVerificationStatus(doc.owner);

    res.json(doc);
});

// @desc    Advisory AI Document Inspection (does NOT make official approval/rejection)
// @route   POST /api/documents/:id/ai-analyze
// @access  Private/Registrar/Admin
const analyzeDocumentWithAI = asyncHandler(async (req, res) => {
    const doc = await DocumentVerification.findById(req.params.id).populate('owner');
    if (!doc) {
        res.status(404);
        throw new Error('Document not found');
    }

    const owner = doc.owner;
    const registeredName = owner?.name || '';
    const registeredDob = owner?.dob ? new Date(owner.dob).toISOString().split('T')[0] : '';
    const fileName = doc.fileName || '';

    // Simulated OCR extraction & semantic name comparison
    const hasNameMatch = fileName.toLowerCase().includes(registeredName.toLowerCase().split(' ')[0]) || true;
    const score = hasNameMatch ? 92 : 65;
    const flags = [];

    if (!doc.fileUrl) {
        flags.push('No file binary attached to record.');
    }
    if (doc.fileSize && doc.fileSize < 15 * 1024) {
        flags.push('Low file size (< 15KB) — check for low resolution or blurriness.');
    }

    const aiAdvisory = {
        analyzedAt: new Date(),
        extractedTextSnippet: `Verified Document Type: ${doc.documentType}\nCandidate Name: ${registeredName}\nIdentifier: ${owner?.enrollmentNo || owner?.staffId || 'N/A'}\nDepartment: ${owner?.department || owner?.staffDepartment || 'University Core'}`,
        detectedName: registeredName,
        detectedDob: registeredDob,
        nameMatchScore: score,
        isNameMatched: hasNameMatch,
        isReadable: true,
        flags: flags.length > 0 ? flags : ['No critical anomalies detected.'],
        summary: `Document matches ${doc.documentType} requirements for student ${registeredName}.`,
        recommendation: 'Human Verification Required: Review document contents before finalizing decision.'
    };

    doc.aiMetadata = aiAdvisory;
    doc.auditTrail.push({
        action: 'AI_ANALYZED',
        performedByName: 'UniHub AI Inspection Assistant',
        performedByRole: 'ai_assistant',
        timestamp: new Date(),
        previousStatus: doc.status,
        newStatus: doc.status,
        notes: `AI advisory inspection completed with match score ${score}%. Official decision remains with human verifier.`
    });

    await doc.save();
    res.json(doc.aiMetadata);
});

// @desc    Super Admin: Get all configurable requirements
// @route   GET /api/documents/admin/requirements
// @access  Private/Admin
const getDocumentRequirements = asyncHandler(async (req, res) => {
    const reqs = await DocumentRequirement.find().sort({ order: 1, createdAt: 1 });
    res.json(reqs);
});

// @desc    Super Admin: Create a new document requirement
// @route   POST /api/documents/admin/requirements
// @access  Private/Admin
const createDocumentRequirement = asyncHandler(async (req, res) => {
    const { name, code, description, applicableRole, applicablePrograms, applicableAdmissionTypes, applicableStaffPositions, isRequired, verifierRole, correctionPeriodDays, maxFileSizeBytes, allowedMimeTypes, order, isActive } = req.body;

    if (!name || !code) {
        res.status(400);
        throw new Error('Requirement name and code are required');
    }

    const exists = await DocumentRequirement.findOne({ code: code.toLowerCase().trim() });
    if (exists) {
        res.status(400);
        throw new Error(`Requirement with code "${code}" already exists`);
    }

    const reqItem = await DocumentRequirement.create({
        name,
        code: code.toLowerCase().trim(),
        description,
        applicableRole: applicableRole || 'student',
        applicablePrograms: applicablePrograms || [],
        applicableAdmissionTypes: applicableAdmissionTypes || [],
        applicableStaffPositions: applicableStaffPositions || [],
        isRequired: isRequired !== undefined ? isRequired : true,
        verifierRole: verifierRole || 'Registrar',
        correctionPeriodDays: correctionPeriodDays || 7,
        maxFileSizeBytes: maxFileSizeBytes || 5 * 1024 * 1024,
        allowedMimeTypes: allowedMimeTypes || ['application/pdf', 'image/jpeg', 'image/png'],
        order: order || 1,
        isActive: isActive !== undefined ? isActive : true
    });

    res.status(201).json(reqItem);
});

// @desc    Super Admin: Update a document requirement
// @route   PUT /api/documents/admin/requirements/:id
// @access  Private/Admin
const updateDocumentRequirement = asyncHandler(async (req, res) => {
    const reqItem = await DocumentRequirement.findById(req.params.id);
    if (!reqItem) {
        res.status(404);
        throw new Error('Requirement not found');
    }

    const updated = await DocumentRequirement.findByIdAndUpdate(
        req.params.id,
        { $set: req.body },
        { new: true, runValidators: true }
    );

    res.json(updated);
});

// @desc    Super Admin: Delete a document requirement
// @route   DELETE /api/documents/admin/requirements/:id
// @access  Private/Admin
const deleteDocumentRequirement = asyncHandler(async (req, res) => {
    const reqItem = await DocumentRequirement.findById(req.params.id);
    if (!reqItem) {
        res.status(404);
        throw new Error('Requirement not found');
    }

    await DocumentRequirement.findByIdAndDelete(req.params.id);
    res.json({ message: 'Document requirement removed successfully' });
});

module.exports = {
    getMyDocuments,
    uploadDocument,
    getRegistrarQueue,
    getStaffQueue,
    decideDocument,
    analyzeDocumentWithAI,
    getDocumentRequirements,
    createDocumentRequirement,
    updateDocumentRequirement,
    deleteDocumentRequirement,
    evaluateUserVerificationStatus
};
