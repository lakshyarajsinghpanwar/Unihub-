const express = require('express');
const router = express.Router();
const {
    getSubjects,
    getPrograms,
    getCourses,
    getDepartments,
    getSpecializations,
    createSubject,
    updateSubject,
    deleteSubject
} = require('../controllers/subjectController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { requirePermission } = require('../middleware/permissionMiddleware');

// All routes require authentication
router.use(protect);

// ── Hierarchy lookup routes (read-only, available to all authenticated admins + faculty for dropdowns) ──
router.get('/programs', getPrograms);
router.get('/courses', getCourses);
router.get('/departments', getDepartments);
router.get('/specializations', getSpecializations);

// ── Subject listing (used by registration form, timetable, etc.) ──
router.get('/', getSubjects);

// ── Subject CRUD — requires admin + Subject Master Management permission ──
router.post('/', authorize('admin'), requirePermission('Subject Master Management'), createSubject);
router.put('/:id', authorize('admin'), requirePermission('Subject Master Management'), updateSubject);
router.delete('/:id', authorize('admin'), requirePermission('Subject Master Management'), deleteSubject);

module.exports = router;
