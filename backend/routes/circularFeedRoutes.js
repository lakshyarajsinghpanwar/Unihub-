const express = require('express');
const router = express.Router();
const { getVisibleCirculars } = require('../controllers/circularFeedController');
const { protect } = require('../middleware/authMiddleware');

// Audience-filtered circular feed (backend enforcement per viewing user)
router.use(protect);
router.get('/', getVisibleCirculars);

module.exports = router;