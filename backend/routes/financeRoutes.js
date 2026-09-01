const express = require('express');
const router = express.Router();
const {
    getFeeStructures,
    createFeeStructure,
    updateFeeStructure,
    activateFeeStructure,
    deactivateFeeStructure,
    duplicateFeeStructures,
    generateStudentFees,
    listStudentFees,
    getStudentFeeDetail,
    updateStudentFee,
    waiveStudentFee,
    recordPayment,
    initiateOnlinePayment,
    executeOnlinePayment,
    generateReceipt,
    listReceipts,
    getReceipt,
    listTransactions,
    getStatistics,
    sendFeeAlerts,
    listFeeAlerts,
    getMyFees,
    getOptions,
    getHostelFeeStatus
} = require('../controllers/financeController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { authorizePosition } = require('../middleware/positionMiddleware');

// Authoritative Hostel Fee Status (for Registration & Profile Views)
router.get('/student-hostel-fee/:studentId', protect, getHostelFeeStatus);

// Student: read own fee account only
router.get('/me', protect, authorize('student'), getMyFees);
// Student: online payment lifecycle (own fee account)
router.post('/me/payments/initiate', protect, authorize('student'), initiateOnlinePayment);
router.post('/me/payments/:id/execute', protect, authorize('student'), executeOnlinePayment);

// Filter option values (data-driven dropdowns)
router.get('/options', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), getOptions);

// Fee structure library
router.get('/fee-structures', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), getFeeStructures);
router.post('/fee-structures', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), createFeeStructure);
router.post('/fee-structures/duplicate', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), duplicateFeeStructures);
router.patch('/fee-structures/:id', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), updateFeeStructure);
router.post('/fee-structures/:id/activate', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), activateFeeStructure);
router.post('/fee-structures/:id/deactivate', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), deactivateFeeStructure);

// Student fee accounts
router.post('/student-fees/generate', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), generateStudentFees);
router.get('/students', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), listStudentFees);
router.get('/students/:studentId', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), getStudentFeeDetail);
router.patch('/student-fees/:id', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), updateStudentFee);
router.post('/student-fees/:id/waive', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), waiveStudentFee);

// Payments, receipts, transactions
router.post('/payments', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), recordPayment);
router.post('/receipts', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), generateReceipt);
router.get('/receipts', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), listReceipts);
router.get('/receipts/:id', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), getReceipt);
router.get('/transactions', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), listTransactions);
router.get('/statistics', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), getStatistics);

// Fee alerts
router.post('/alerts', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), sendFeeAlerts);
router.get('/alerts', protect, authorize('staff', 'admin'), authorizePosition('Finance Officer'), listFeeAlerts);

module.exports = router;