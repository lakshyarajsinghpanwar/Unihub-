const express = require('express');
const router = express.Router();
const {
    getRegistrarStudents,
    getRegistrarStudentById,
    updateStudentAcademicRecord,
    getRegistrations,
    getRegistrationById,
    approveRegistration,
    rejectRegistration,
    getUniversityReport,
    getUniversityStatistics,
} = require('../controllers/registrarController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');

// All registrar endpoints require a staff/faculty role with Registrar position
// (admin always passes per middleware convention). Non-registrar staff -> 403,
// students/faculty without position -> 403, unauthenticated -> 401.
router.use(protect, authorize('staff', 'admin'), authorizePosition('Registrar'));

// Student Records
router.get('/students', getRegistrarStudents);
router.get('/students/:id', getRegistrarStudentById);
router.put('/students/:id/academic', updateStudentAcademicRecord);

// Registration Approval
router.get('/registrations', getRegistrations);
router.get('/registrations/:id', getRegistrationById);
router.post('/registrations/:id/approve', approveRegistration);
router.post('/registrations/:id/reject', rejectRegistration);

// University Reports & Uni Statistics
router.get('/reports', getUniversityReport);
router.get('/statistics', getUniversityStatistics);

module.exports = router;
