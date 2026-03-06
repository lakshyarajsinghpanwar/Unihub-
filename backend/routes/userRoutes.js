const express = require('express');
const router = express.Router();
const {
    getUsers,
    getUserById,
    deleteUser,
    updateUser,
    changePassword,
    getStudentsByDivision
} = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

// Protect all routes
router.use(protect);

router.route('/')
    .get(authorize('admin', 'staff'), getUsers);

router.put('/change-password', changePassword);
router.get('/students/:division', authorize('faculty', 'admin'), getStudentsByDivision);

router.route('/:id')
    .get(authorize('admin', 'staff', 'faculty'), getUserById)
    .delete(authorize('admin'), deleteUser)
    .put(authorize('admin'), updateUser);

module.exports = router;
