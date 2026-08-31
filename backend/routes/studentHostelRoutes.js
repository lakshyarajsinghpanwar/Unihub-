const express = require('express');
const router = express.Router();
const {
    getMyHostelOverview,
    getMyMessMenu,
    getMyHostelAnnouncements,
    applyHostelLeave,
    getMyHostelLeaves,
    cancelMyHostelLeave
} = require('../controllers/studentHostelController');
const { protect } = require('../middleware/authMiddleware');

router.get('/overview', protect, getMyHostelOverview);
router.get('/mess', protect, getMyMessMenu);
router.get('/announcements', protect, getMyHostelAnnouncements);
router.post('/leaves', protect, applyHostelLeave);
router.get('/leaves', protect, getMyHostelLeaves);
router.patch('/leaves/:id/cancel', protect, cancelMyHostelLeave);

module.exports = router;