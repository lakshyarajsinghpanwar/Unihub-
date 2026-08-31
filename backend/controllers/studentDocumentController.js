const DocumentVerification = require('../models/DocumentVerification');
const { DOCUMENT_TYPES } = require('../models/DocumentVerification');
const { notifyAdministrativeOfficers } = require('../utils/notificationHelpers');

// @desc    Required admission/document types a student may submit
// @route   GET /api/student/documents/types
// @access  Private/Student
const getDocumentTypes = async (req, res) => {
    res.json(DOCUMENT_TYPES);
};

// @desc    Submit a document for verification (admission / student documents)
// @route   POST /api/student/documents
// @access  Private/Student
const submitDocument = async (req, res) => {
    if (req.user.role !== 'student') {
        res.status(403);
        throw new Error('Only students can submit documents');
    }

    const { documentType, title, description, referenceNo } = req.body;
    if (!documentType) {
        res.status(400);
        throw new Error('Document type is required');
    }
    if (!DOCUMENT_TYPES.includes(documentType)) {
        res.status(400);
        throw new Error(`Document type must be one of: ${DOCUMENT_TYPES.join(', ')}`);
    }

    // Existing record for this student + type
    const existing = await DocumentVerification.findOne({
        owner: req.user._id,
        documentType
    }).sort({ createdAt: -1 });

    if (existing && (existing.status === 'Pending' || existing.status === 'Verified')) {
        res.status(400);
        throw new Error(`You already have a ${existing.status.toLowerCase()} submission for "${documentType}"`);
    }
    if (existing && existing.status === 'Rejected') {
        res.status(400);
        throw new Error(`"${documentType}" was finalized as Rejected and cannot be resubmitted`);
    }

    // Correction Required -> re-submission resets to Pending
    const payload = {
        owner: req.user._id,
        ownerName: req.user.name,
        ownerIdentifier: req.user.enrollmentNo || req.user.studentId || '',
        ownerDepartment: req.user.department || '',
        ownerPosition: '',
        source: 'student-submission',
        documentType,
        title: title || documentType,
        description,
        referenceNo,
        fileUrl: req.file ? `/uploads/${req.file.filename}` : undefined,
        status: 'Pending'
    };

    let doc;
    if (existing && existing.status === 'Correction Required') {
        doc = await DocumentVerification.findByIdAndUpdate(
            existing._id,
            {
                $set: {
                    title: payload.title,
                    description: payload.description,
                    referenceNo: payload.referenceNo,
                    fileUrl: payload.fileUrl,
                    status: 'Pending'
                },
                $unset: {
                    reviewedBy: 1,
                    reviewedByName: 1,
                    reviewedAt: 1,
                    remarks: 1,
                    rejectionReason: 1
                }
            },
            { new: true, setDefaultsOnInsert: true }
        );
    } else {
        doc = await DocumentVerification.create(payload);
    }

    // Notify the Administrative Officer about the new submission
    await notifyAdministrativeOfficers({
        title: 'New document submitted',
        message: `${req.user.name} (${req.user.enrollmentNo || ''}) submitted "${documentType}" for verification.`,
        createdBy: req.user._id
    });

    res.status(201).json(doc);
};

// @desc    Get my submissions and their verification status
// @route   GET /api/student/documents/mine
// @access  Private/Student
const getMyDocuments = async (req, res) => {
    const docs = await DocumentVerification.find({ owner: req.user._id })
        .sort({ createdAt: -1 });
    res.json(docs);
};

module.exports = { getDocumentTypes, submitDocument, getMyDocuments };