const express = require('express');
const router = express.Router();
const {
    getStaff,
    getStaffById,
    updateStaff,
    deactivateStaff,
    getLeaveRequests,
    getLeaveById,
    decideLeave,
    getDocuments,
    getDocumentById,
    createDocument,
    decideDocument,
    getCirculars,
    createCircular,
    updateCircular,
    deleteCircular,
    togglePublishCircular,
    archiveCircular,
    expireCircular,
    getMeetings,
    createMeeting,
    updateMeeting,
    deleteMeeting,
    setMeetingStatus,
    getOverviewReport,
    getStaffReport,
    getFullReport
} = require('../controllers/adminOfficerController');

const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');
const upload = require('../middleware/uploadMiddleware');

// All modules are position-scoped to the Administrative Officer
// (admin passes through via authorizePosition).
router.use(protect, authorize('staff', 'admin'), authorizePosition('Administrative Officer'));

// ── Staff Management ────────────────────────────────────────────────────────
router.get('/staff', getStaff);
router.get('/staff/:id', getStaffById);
router.put('/staff/:id', updateStaff);
router.patch('/staff/:id/deactivate', deactivateStaff);

// ── Leave Management ────────────────────────────────────────────────────────
router.get('/leave', getLeaveRequests);
router.get('/leave/:id', getLeaveById);
router.patch('/leave/:id/decision', decideLeave);

// ── Document Verification ───────────────────────────────────────────────────
router.get('/documents', getDocuments);
router.post('/documents', upload.single('file'), createDocument);
router.get('/documents/:id', getDocumentById);
router.patch('/documents/:id/decision', decideDocument);

// ── Circulars & Notices ─────────────────────────────────────────────────────
router.get('/circulars', getCirculars);
router.post('/circulars', upload.single('file'), createCircular);
router.put('/circulars/:id', upload.single('file'), updateCircular);
router.delete('/circulars/:id', deleteCircular);
router.patch('/circulars/:id/publish', togglePublishCircular);
router.patch('/circulars/:id/archive', archiveCircular);
router.patch('/circulars/:id/expire', expireCircular);

// ── Meeting Schedule ────────────────────────────────────────────────────────
router.get('/meetings', getMeetings);
router.post('/meetings', createMeeting);
router.put('/meetings/:id', updateMeeting);
router.delete('/meetings/:id', deleteMeeting);
router.patch('/meetings/:id/status', setMeetingStatus);

// ── Admin Reports ───────────────────────────────────────────────────────────
router.get('/reports/overview', getOverviewReport);
router.get('/reports/staff', getStaffReport);
router.get('/reports/full', getFullReport);

module.exports = router;