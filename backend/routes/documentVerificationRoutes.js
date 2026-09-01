const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');
const upload = require('../middleware/uploadMiddleware');

const {
    getMyDocuments,
    uploadDocument,
    getRegistrarQueue,
    getStaffQueue,
    decideDocument,
    analyzeDocumentWithAI,
    getDocumentRequirements,
    createDocumentRequirement,
    updateDocumentRequirement,
    deleteDocumentRequirement
} = require('../controllers/documentVerificationController');

// ── User Self-Service (Students, Faculty, Staff) ──────────────────────────────
router.get('/my-documents', protect, getMyDocuments);
router.post('/upload', protect, upload.single('file'), uploadDocument);

// ── Registrar Student Verification Queue ──────────────────────────────────────
router.get(
    '/registrar/queue',
    protect,
    authorize('staff', 'admin'),
    authorizePosition('Registrar'),
    getRegistrarQueue
);

// ── Admin Staff Verification Queue ────────────────────────────────────────────
router.get(
    '/staff/queue',
    protect,
    authorize('admin'),
    getStaffQueue
);

// ── Review & Verification Actions (Registrar + Admin) ─────────────────────────
router.patch(
    '/:id/decision',
    protect,
    authorize('staff', 'admin'),
    decideDocument
);

// ── AI Document Inspection Advisory ───────────────────────────────────────────
router.post(
    '/:id/ai-analyze',
    protect,
    authorize('staff', 'admin'),
    analyzeDocumentWithAI
);

// ── Super Admin Requirements Management ───────────────────────────────────────
router.get('/admin/requirements', protect, authorize('admin'), getDocumentRequirements);
router.post('/admin/requirements', protect, authorize('admin'), createDocumentRequirement);
router.put('/admin/requirements/:id', protect, authorize('admin'), updateDocumentRequirement);
router.delete('/admin/requirements/:id', protect, authorize('admin'), deleteDocumentRequirement);

module.exports = router;
