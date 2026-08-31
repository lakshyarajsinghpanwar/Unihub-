const express = require('express');
const router = express.Router();
const {
    getPrograms,
    createProgram,
    updateProgram,
    deleteProgram,
    getCourses,
    createCourse,
    updateCourse,
    deleteCourse,
    getDepartments,
    createDepartment,
    updateDepartment,
    deleteDepartment,
    getSpecializations,
    createSpecialization,
    updateSpecialization,
    deleteSpecialization,
    getCurriculums,
    getCurriculumSubjects,
    upsertCurriculum,
    deleteCurriculum,
    getHierarchyTree,
    importLegacyCurriculum
} = require('../controllers/academicMasterController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { requirePermission } = require('../middleware/permissionMiddleware');

// All endpoints require authentication
router.use(protect);

// ── Public / Read-only hierarchy lookup (available for registration dropdowns, timetable, student records) ──
router.get('/hierarchy', getHierarchyTree);
router.get('/programs', getPrograms);
router.get('/courses', getCourses);
router.get('/departments', getDepartments);
router.get('/specializations', getSpecializations);
router.get('/curriculums', getCurriculums);
router.get('/curriculum/subjects', getCurriculumSubjects);

// ── Academic Master Management (Admin only, requires 'Subject Master Management' permission) ──
// Programs CRUD
router.post('/programs', authorize('admin'), requirePermission('Subject Master Management'), createProgram);
router.put('/programs/:id', authorize('admin'), requirePermission('Subject Master Management'), updateProgram);
router.delete('/programs/:id', authorize('admin'), requirePermission('Subject Master Management'), deleteProgram);

// Courses CRUD
router.post('/courses', authorize('admin'), requirePermission('Subject Master Management'), createCourse);
router.put('/courses/:id', authorize('admin'), requirePermission('Subject Master Management'), updateCourse);
router.delete('/courses/:id', authorize('admin'), requirePermission('Subject Master Management'), deleteCourse);

// Departments CRUD
router.post('/departments', authorize('admin'), requirePermission('Subject Master Management'), createDepartment);
router.put('/departments/:id', authorize('admin'), requirePermission('Subject Master Management'), updateDepartment);
router.delete('/departments/:id', authorize('admin'), requirePermission('Subject Master Management'), deleteDepartment);

// Specializations CRUD
router.post('/specializations', authorize('admin'), requirePermission('Subject Master Management'), createSpecialization);
router.put('/specializations/:id', authorize('admin'), requirePermission('Subject Master Management'), updateSpecialization);
router.delete('/specializations/:id', authorize('admin'), requirePermission('Subject Master Management'), deleteSpecialization);

// Curriculum Mappings CRUD
router.post('/curriculums', authorize('admin'), requirePermission('Subject Master Management'), upsertCurriculum);
router.delete('/curriculums/:id', authorize('admin'), requirePermission('Subject Master Management'), deleteCurriculum);

// One-time legacy migration from JSON
router.post('/import-legacy', authorize('admin'), requirePermission('Subject Master Management'), importLegacyCurriculum);

module.exports = router;
