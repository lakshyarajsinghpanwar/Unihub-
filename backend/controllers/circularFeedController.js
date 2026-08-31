const Circular = require('../models/Circular');
const { circularAppliesToUser, isCircularLive } = require('../utils/circularAudience');

// @desc    Circulars & notices visible to the current user (audience enforced on backend)
// @route   GET /api/circulars
// @access  Protected
const getVisibleCirculars = async (req, res) => {
    const { category, priority, limit } = req.query;

    const circulars = await Circular.find({ isPublished: true, status: { $nin: ['Expired', 'Archived'] } })
        .sort({ publishedAt: -1, createdAt: -1 })
        .lean();

    const now = new Date();
    const visible = circulars
        .filter(c => isCircularLive(c, now))
        .filter(c => circularAppliesToUser(c, req.user))
        .filter(c => {
            if (category && c.category !== category) return false;
            if (priority && c.priority !== priority) return false;
            return true;
        });

    const n = Number(limit);
    const result = Number.isInteger(n) && n > 0 ? visible.slice(0, n) : visible;
    res.json(result);
};

module.exports = { getVisibleCirculars };