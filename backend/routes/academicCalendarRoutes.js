const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const {
    createEvent,
    getStudentCalendar,
    getMyEvents,
    getAllEvents,
    getDeanDashboard,
    getRegistrarDashboard,
    getHODCalendar,
    getFacultyCalendar,
    getEventById,
    updateEvent,
    deleteEvent,
    restoreEvent,
    submitEvent,
    submitSemesterForApproval,
    approveSemester,
    rejectSemester,
    requestChangesSemester,
    archiveSemester,
    getEventsPreview,
    getVersionHistory,
    getAuditLog,
    duplicateSemester,
    generateTemplate,
    createAcademicYear,
    getAcademicYears,
    updateAcademicYear,
    deleteAcademicYear,
    getAnalytics,
    getCurrentAcademicPeriod
} = require('../controllers/academicCalendarController');

// All routes require authentication
router.use(protect);

/* ─── Academic Year Routes ──────────────────── */
router.get('/years', getAcademicYears);
router.post('/years', createAcademicYear);
router.put('/years/:id', updateAcademicYear);
router.delete('/years/:id', deleteAcademicYear);
router.get('/current-period', getCurrentAcademicPeriod);

/* ─── Registrar Tools ───────────────────────── */
router.post('/duplicate', duplicateSemester);
router.post('/template', generateTemplate);

/* ─── Event Dashboard Routes ────────────────── */
router.get('/events/student', getStudentCalendar);    // personalized merged view
router.get('/events/mine', getMyEvents);              // creator's own events
router.get('/events/admin', getAllEvents);             // admin full view
router.get('/events/dean', getDeanDashboard);         // dean workflow view
router.get('/events/registrar', getRegistrarDashboard); // registrar dashboard
router.get('/events/hod', getHODCalendar);            // HOD dept calendar
router.get('/events/faculty', getFacultyCalendar);    // faculty calendar
router.get('/events/preview', getEventsPreview);      // semester preview
router.get('/events/calendar-view', getEventsPreview); // semester calendar view alias

/* ─── Analytics & Logs ──────────────────────── */
router.get('/analytics', getAnalytics);
router.get('/audit', getAuditLog);

/* ─── Event CRUD ────────────────────────────── */
router.post('/events', upload.single('attachment'), createEvent);
router.get('/events/:id', getEventById);
router.put('/events/:id', upload.single('attachment'), updateEvent);
router.delete('/events/:id', deleteEvent);

/* ─── Workflow Actions ──────────────────────── */
router.post('/events/:id/restore', restoreEvent);
router.post('/events/:id/submit', submitEvent);

/* ─── Semester Planning & Lifecycle ─────────── */
router.post('/semesters/submit', submitSemesterForApproval);
router.post('/semesters/approve', approveSemester);
router.post('/semesters/reject', rejectSemester);
router.post('/semesters/request-changes', requestChangesSemester);
router.post('/semesters/archive', archiveSemester);

/* ─── Version Control ───────────────────────── */
router.get('/events/:id/versions', getVersionHistory);

module.exports = router;
