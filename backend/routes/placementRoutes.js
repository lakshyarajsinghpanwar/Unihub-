const express = require('express');
const router = express.Router();
const {
    getSummary,
    getStats,
    getCompanies,
    getCompanyById,
    createCompany,
    updateCompany,
    deleteCompany,
    getRecruitments,
    createRecruitment,
    updateRecruitment,
    deleteRecruitment,
    getInternships,
    createInternship,
    updateInternship,
    deleteInternship,
    getApplications,
    updateApplicationStatus,
    getOffers,
    createOffer,
    updateOffer,
    getDrives,
    createDrive,
    updateDrive,
    deleteDrive,
    getVenues,
    getVisits,
    createVisit,
    updateVisit,
    deleteVisit,
    createVisitTransportRequest,
    getVisitTransportRequest,
    getTransportRequests,
    getTransportManagerRequests,
    updateTransportRequestStatus,
    getResumes,
    updateResume,
    deleteResume,
    getEligibilityStudents,
    evaluateEligibilitySet,
    getAnnouncements,
    createAnnouncement,
    deleteAnnouncement,
    getOpportunities,
    getMyApplications,
    applyToPlacement,
    getMyOverview,
    uploadStudentResume,
    getMyResume,
    deleteMyResume
} = require('../controllers/placementController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Only the Placement Officer (or an admin) may manage the placement module,
// mirroring the guard used by the Transport Manager module.
const placementOfficerOnly = [protect, authorize('staff', 'admin'), authorizePosition('Placement Officer')];

// Self-service endpoints for students interacting with the placement office.
const studentOnly = [protect, authorize('student')];

// Transport Manager reviews transport requests raised for company visits.
const transportManagerOnly = [protect, authorize('staff', 'admin'), authorizePosition('Transport Manager')];

// -- shared access (students + staff + admin need nothing extra here because
//    the individual guards are applied per endpoint) --

// Placement Officer module
router.get('/summary', ...placementOfficerOnly, getSummary);
router.get('/stats', ...placementOfficerOnly, getStats);

router.get('/companies', ...placementOfficerOnly, getCompanies);
router.get('/companies/:id', ...placementOfficerOnly, getCompanyById);
router.post('/companies', ...placementOfficerOnly, createCompany);
router.patch('/companies/:id', ...placementOfficerOnly, updateCompany);
router.delete('/companies/:id', ...placementOfficerOnly, deleteCompany);

router.get('/recruitments', ...placementOfficerOnly, getRecruitments);
router.post('/recruitments', ...placementOfficerOnly, createRecruitment);
router.patch('/recruitments/:id', ...placementOfficerOnly, updateRecruitment);
router.delete('/recruitments/:id', ...placementOfficerOnly, deleteRecruitment);

router.get('/internships', ...placementOfficerOnly, getInternships);
router.post('/internships', ...placementOfficerOnly, createInternship);
router.patch('/internships/:id', ...placementOfficerOnly, updateInternship);
router.delete('/internships/:id', ...placementOfficerOnly, deleteInternship);

router.get('/applications', ...placementOfficerOnly, getApplications);
router.patch('/applications/:id/status', ...placementOfficerOnly, updateApplicationStatus);

router.get('/offers', ...placementOfficerOnly, getOffers);
router.post('/offers', ...placementOfficerOnly, createOffer);
router.patch('/offers/:id', ...placementOfficerOnly, updateOffer);

router.get('/drives', ...placementOfficerOnly, getDrives);
router.post('/drives', ...placementOfficerOnly, createDrive);
router.patch('/drives/:id', ...placementOfficerOnly, updateDrive);
router.delete('/drives/:id', ...placementOfficerOnly, deleteDrive);

router.get('/venues', ...placementOfficerOnly, getVenues);

router.get('/visits', ...placementOfficerOnly, getVisits);
router.post('/visits', ...placementOfficerOnly, createVisit);
router.patch('/visits/:id', ...placementOfficerOnly, updateVisit);
router.delete('/visits/:id', ...placementOfficerOnly, deleteVisit);
router.post('/visits/:id/transport', ...placementOfficerOnly, createVisitTransportRequest);
router.get('/visits/:id/transport', ...placementOfficerOnly, getVisitTransportRequest);

router.get('/transport-requests', ...placementOfficerOnly, getTransportRequests);

router.get('/resumes', ...placementOfficerOnly, getResumes);
router.patch('/resumes/:id', ...placementOfficerOnly, updateResume);
router.delete('/resumes/:id', ...placementOfficerOnly, deleteResume);

router.get('/eligibility/students', ...placementOfficerOnly, getEligibilityStudents);
router.post('/eligibility/evaluate', ...placementOfficerOnly, evaluateEligibilitySet);

router.get('/announcements', ...placementOfficerOnly, getAnnouncements);
router.post('/announcements', ...placementOfficerOnly, createAnnouncement);
router.delete('/announcements/:id', ...placementOfficerOnly, deleteAnnouncement);

// Transport Manager workflow
router.get('/tm/transport-requests', ...transportManagerOnly, getTransportManagerRequests);
router.patch('/tm/transport-requests/:id', ...transportManagerOnly, updateTransportRequestStatus);

// Student self-service
router.get('/opportunities', ...studentOnly, getOpportunities);
router.get('/my/applications', ...studentOnly, getMyApplications);
router.get('/my/overview', ...studentOnly, getMyOverview);
router.post('/apply', ...studentOnly, applyToPlacement);
router.post('/my/resume', ...studentOnly, upload.single('resume'), uploadStudentResume);
router.get('/my/resume', ...studentOnly, getMyResume);
router.delete('/my/resume', ...studentOnly, deleteMyResume);

module.exports = router;