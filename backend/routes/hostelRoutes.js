const express = require('express');
const router = express.Router();
const {
    getScope,
    getHostelStudents,
    getStudentDetails,
    getRoomAvailability,
    checkIn,
    checkOut,
    getVisitors,
    addVisitor,
    checkOutVisitor,
    getMessMenu,
    getHostelComplaints,
    createAnnouncement,
    getAnnouncements,
    deleteAnnouncement,
    getHostelLeaveRequests,
    decideHostelLeave,
    completeHostelLeave
} = require('../controllers/hostelController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');
const { requireWardenScope } = require('../middleware/hostelMiddleware');

// All warden routes: authenticated, staff/admin role, Hostel Warden position,
// and must resolve the warden's assigned-floor scope server-side.
const wardenOnly = [protect, authorize('staff', 'admin'), authorizePosition('Hostel Warden'), requireWardenScope];

// Scope + students
router.get('/scope', ...wardenOnly, getScope);
router.get('/students', ...wardenOnly, getHostelStudents);
router.get('/students/:id', ...wardenOnly, getStudentDetails);

// Availability (read-only)
router.get('/availability', ...wardenOnly, getRoomAvailability);

// Check in / out (the single operational module)
router.post('/checkin', ...wardenOnly, checkIn);
router.post('/checkout', ...wardenOnly, checkOut);

// Complaints (floor-scoped)
router.get('/complaints', ...wardenOnly, getHostelComplaints);

// Leave / outpass requests (floor-scoped)
router.get('/leaves', ...wardenOnly, getHostelLeaveRequests);
router.post('/leaves/:id/decide', ...wardenOnly, decideHostelLeave);
router.post('/leaves/:id/complete', ...wardenOnly, completeHostelLeave);

// Announcements (floor-scoped)
router.get('/announcements', ...wardenOnly, getAnnouncements);
router.post('/announcements', ...wardenOnly, createAnnouncement);
router.delete('/announcements/:id', ...wardenOnly, deleteAnnouncement);

// Mess menu (read-only; managed by Administrative Officer)
router.get('/mess', ...wardenOnly, getMessMenu);

// Visitors (floor-scoped)
router.get('/visitors', ...wardenOnly, getVisitors);
router.post('/visitors', ...wardenOnly, addVisitor);
router.put('/visitors/:id/checkout', ...wardenOnly, checkOutVisitor);

module.exports = router;