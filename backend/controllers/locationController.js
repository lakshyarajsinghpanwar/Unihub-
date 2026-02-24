const CampusLocation = require('../models/CampusLocation');

// @desc    Get all locations
// @route   GET /api/locations
// @access  Private
const getLocations = async (req, res) => {
    const locations = await CampusLocation.find({});
    res.json(locations);
};

// @desc    Add a location
// @route   POST /api/locations
// @access  Private (Admin)
const addLocation = async (req, res) => {
    const { name, type, latitude, longitude, description } = req.body;

    const location = await CampusLocation.create({
        name,
        type,
        latitude,
        longitude,
        description
    });

    res.status(201).json(location);
};

module.exports = {
    getLocations,
    addLocation
};
