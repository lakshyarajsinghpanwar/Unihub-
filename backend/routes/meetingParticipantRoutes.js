const express = require('express');
const router = express.Router();
const {
    getMyMeetings,
    getMeetingById
} = require('../controllers/meetingParticipantController');
const { protect } = require('../middleware/authMiddleware');

// Participant-facing meeting views
router.use(protect);

router.get('/mine', getMyMeetings);
router.get('/:id', getMeetingById);

module.exports = router;