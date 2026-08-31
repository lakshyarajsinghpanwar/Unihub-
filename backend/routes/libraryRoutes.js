const express = require('express');
const router = express.Router();
const {
    getSettingsHandler,
    updateSettingsHandler,
    getCatalog,
    getCatalogBookById,
    getBooks,
    createBook,
    updateBook,
    setBookStatus,
    addCopies,
    getCopies,
    updateCopy,
    getLoans,
    getLoanHistory,
    createLoan,
    renewLoan,
    returnLoan,
    getFines,
    payFine,
    waiveFine,
    getReservations,
    approveReservation,
    rejectReservation,
    cancelReservationLibrarian,
    issueReservation,
    getMembers,
    getMemberById,
    setMemberStatus,
    getMyOverview,
    getMyLoans,
    getMyHistory,
    getMyFines,
    getMyReservations,
    createReservation,
    cancelMyReservation,
    getMyNotifications,
    getLibraryNotifications,
    getReports
} = require('../controllers/libraryController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');

// Library management is exclusively a Librarian (or admin) capability. Other
// non-teaching staff positions never receive library-management permissions.
const librarianOnly = [protect, authorize('staff', 'admin'), authorizePosition('Librarian')];

// Students and Teaching Staff are library USERS (self-service only).
const selfOnly = [protect, authorize('student', 'faculty')];

// The shared catalog is read-only for every authenticated user.
const catalogView = [protect, authorize('student', 'faculty', 'staff', 'admin')];

// ── Settings (configurable borrowing rules) ───────────────────────────────
router.get('/settings', ...librarianOnly, getSettingsHandler);
router.put('/settings', ...librarianOnly, updateSettingsHandler);

// ── Shared catalog ────────────────────────────────────────────────────────
router.get('/catalog', ...catalogView, getCatalog);
router.get('/catalog/:id', ...catalogView, getCatalogBookById);

// ── Books / inventory (librarian) ─────────────────────────────────────────
router.get('/books', ...librarianOnly, getBooks);
router.post('/books', ...librarianOnly, createBook);
router.put('/books/:id', ...librarianOnly, updateBook);
router.post('/books/:id/status', ...librarianOnly, setBookStatus);
router.post('/books/:id/copies', ...librarianOnly, addCopies);
router.get('/copies', ...librarianOnly, getCopies);
router.patch('/copies/:id', ...librarianOnly, updateCopy);

// ── Loans (librarian) ─────────────────────────────────────────────────────
router.get('/loans', ...librarianOnly, getLoans);
router.get('/loans/history', ...librarianOnly, getLoanHistory);
router.post('/loans', ...librarianOnly, createLoan);
router.post('/loans/:id/renew', ...librarianOnly, renewLoan);
router.post('/loans/:id/return', ...librarianOnly, returnLoan);

// ── Fines (librarian) ─────────────────────────────────────────────────────
router.get('/fines', ...librarianOnly, getFines);
router.post('/fines/:id/pay', ...librarianOnly, payFine);
router.post('/fines/:id/waive', ...librarianOnly, waiveFine);

// ── Reservations (librarian) ──────────────────────────────────────────────
router.get('/reservations', ...librarianOnly, getReservations);
router.post('/reservations/:id/approve', ...librarianOnly, approveReservation);
router.post('/reservations/:id/reject', ...librarianOnly, rejectReservation);
router.post('/reservations/:id/cancel', ...librarianOnly, cancelReservationLibrarian);
router.post('/reservations/:id/issue', ...librarianOnly, issueReservation);

// ── Members (librarian) ───────────────────────────────────────────────────
router.get('/members', ...librarianOnly, getMembers);
router.get('/members/:id', ...librarianOnly, getMemberById);
router.patch('/members/:id', ...librarianOnly, setMemberStatus);

// ── Reports + librarian notifications ─────────────────────────────────────
router.get('/reports', ...librarianOnly, getReports);
router.get('/notifications', ...librarianOnly, getLibraryNotifications);

// ── Self service (students & teaching staff) ──────────────────────────────
router.get('/me/overview', ...selfOnly, getMyOverview);
router.get('/me/loans', ...selfOnly, getMyLoans);
router.get('/me/history', ...selfOnly, getMyHistory);
router.get('/me/fines', ...selfOnly, getMyFines);
router.get('/me/reservations', ...selfOnly, getMyReservations);
router.post('/me/reservations', ...selfOnly, createReservation);
router.delete('/me/reservations/:id', ...selfOnly, cancelMyReservation);
router.get('/me/notifications', ...selfOnly, getMyNotifications);

module.exports = router;