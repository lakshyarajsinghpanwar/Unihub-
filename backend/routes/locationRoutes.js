const express = require('express');
const router = express.Router();
const { getLocations, addLocation } = require('../controllers/locationController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);

router.route('/')
    .get(getLocations)
    .post(authorize('admin'), addLocation);

module.exports = router;
