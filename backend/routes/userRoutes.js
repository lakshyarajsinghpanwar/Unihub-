const express = require('express');
const router = express.Router();
const {
    getUsers,
    getUserSummaryCounts,
    getUserById,
    getMyProfile,
    deleteUser,
    updateUser,
    changePassword,
    getStudentsByDivision,
    getNextRollNumber,
    getNextEnrollmentNumber,
    getNextStaffId,
    getNextNonTeachingStaffId,
    getNextAdminId,
    getStudentsList,
    getTeachingStaffList,
    getNonTeachingStaffList
} = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { requirePermission } = require('../middleware/permissionMiddleware');

// Protect all routes
router.use(protect);

router.get('/profile', getMyProfile);

router.route('/')
    .get(authorize('admin', 'staff'), getUsers);

router.get('/counts', authorize('admin', 'staff'), getUserSummaryCounts);

router.put('/change-password', changePassword);
router.get('/students/:division', authorize('faculty', 'admin'), getStudentsByDivision);
router.get('/next-roll-number', authorize('admin'), getNextRollNumber);
router.get('/next-enrollment-number', authorize('admin'), getNextEnrollmentNumber);
router.get('/next-staff-id', authorize('admin'), getNextStaffId);
router.get('/next-non-teaching-staff-id', authorize('admin'), getNextNonTeachingStaffId);
router.get('/next-admin-id', authorize('admin'), getNextAdminId);

// Department Admin & Academic Admin Scoped Routes
router.get('/student-records', authorize('admin'), requirePermission('Student Records Management'), getStudentsList);
router.get('/teaching-staff', authorize('admin'), requirePermission('Teaching Staff Management'), getTeachingStaffList);
router.get('/non-teaching-staff', authorize('admin'), requirePermission('Non-Teaching Staff Management'), getNonTeachingStaffList);

router.route('/:id')
    .get(authorize('admin', 'staff', 'faculty'), getUserById)
    .delete(authorize('admin'), deleteUser)
    .put(authorize('admin'), updateUser);

module.exports = router;
