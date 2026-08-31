const Meeting = require('../models/Meeting');

// @desc    Meetings the current user is a participant in
// @route   GET /api/meetings/mine
// @access  Protected
const getMyMeetings = async (req, res) => {
    const { status } = req.query;
    const filter = { attendees: req.user._id };
    if (status) filter.status = status;

    const meetings = await Meeting.find(filter)
        .populate('attendees', 'name staffId staffPosition facultyPosition email')
        .sort({ scheduledDate: -1 });

    res.json(meetings);
};

// @desc    Single meeting (participant or admin/AO visibility)
// @route   GET /api/meetings/:id
// @access  Protected
const getMeetingById = async (req, res) => {
    const meeting = await Meeting.findById(req.params.id)
        .populate('attendees', 'name staffId staffPosition facultyPosition email');
    if (!meeting) {
        res.status(404);
        throw new Error('Meeting not found');
    }

    const isParticipant = meeting.attendees.some(a => String(a._id) === String(req.user._id));
    const isAdmin = req.user.role === 'admin';
    if (!isParticipant && !isAdmin) {
        res.status(403);
        throw new Error('Only participants can view this meeting');
    }

    res.json(meeting);
};

module.exports = { getMyMeetings, getMeetingById };