const express = require('express');
const router = express.Router();
const {
    getDeptData,
    generateTimetable,
    selectOption,
    sendForApproval,
    getPendingApprovals,
    deanAction,
    publishTimetable,
    getStudentTimetable,
    getFacultyTimetable,
    getMyTimetable,
    getTimetableVersions,
    getDeanView,
    getApprovalHistory,
    getHodTimetableHistory,
    getTimetable,
    getAdminTimetableView,
    validateTimetableForAdmin,
    publishTimetableAdmin,
    notifyRoomShortage
} = require('../controllers/timetableController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');
const { requirePermission } = require('../middleware/permissionMiddleware');

router.use(protect);

router.get('/', authorize('faculty', 'student'), getTimetable);

// ── HOD only ──────────────────────────────────────────────────────────────────
router.get('/dept-data', authorize('faculty'), authorizePosition('HOD'), getDeptData);
router.post('/generate', authorize('faculty'), authorizePosition('HOD'), generateTimetable);
router.patch('/select-option', authorize('faculty'), authorizePosition('HOD'), selectOption);
router.patch('/send-for-approval', authorize('faculty'), authorizePosition('HOD'), sendForApproval);
router.patch('/publish', authorize('faculty'), authorizePosition('HOD'), publishTimetable);
router.post('/notify-room-shortage', authorize('faculty'), authorizePosition('HOD'), notifyRoomShortage);
router.get('/my', authorize('faculty'), authorizePosition('HOD'), getMyTimetable);
router.get('/versions', authorize('faculty', 'admin'), getTimetableVersions);
router.get('/hod-history', authorize('faculty'), authorizePosition('HOD'), getHodTimetableHistory);

// ── Dean only ─────────────────────────────────────────────────────────────────
router.get('/pending-approvals', authorize('faculty'), authorizePosition('Dean'), getPendingApprovals);
router.patch('/dean-action', authorize('faculty'), authorizePosition('Dean'), deanAction);
router.get('/dean-view', authorize('faculty'), authorizePosition('Dean'), getDeanView);
router.get('/approval-history', authorize('faculty'), authorizePosition('Dean'), getApprovalHistory);

// ── Students ──────────────────────────────────────────────────────────────────
router.get('/student-view', authorize('student'), getStudentTimetable);

// ── Faculty personal timetable ────────────────────────────────────────────────
router.get('/faculty-view', authorize('faculty'), authorizePosition('Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor', 'HOD'), getFacultyTimetable);

// ── Academic Admin: overview, conflict validation & authoritative publishing ─
router.get('/admin-view', authorize('admin'), requirePermission('Timetable Management'), getAdminTimetableView);
router.post('/:id/validate', authorize('admin', 'faculty'), validateTimetableForAdmin);
router.patch('/:id/publish', authorize('admin', 'faculty'), publishTimetableAdmin);

module.exports = router;
