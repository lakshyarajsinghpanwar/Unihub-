const Subject = require('../models/Subject');

// @desc    Get subjects based on filters
// @route   GET /api/subjects
// @access  Private
const getSubjects = async (req, res) => {
    try {
        const { program, course, department, specialization, year, semester } = req.query;

        // Build filter object based on provided query params
        // Only add field to query if it was provided
        const filter = {};
        if (program) filter.program = program;
        if (course) filter.course = course;
        if (department) filter.department = department;
        if (specialization) filter.specialization = specialization;
        if (year) filter.year = Number(year);
        if (semester) filter.semester = Number(semester);

        const subjects = await Subject.find(filter).sort({ subjectCode: 1 });

        res.json(subjects);
    } catch (error) {
        console.error('Error fetching subjects:', error);
        res.status(500);
        throw new Error('Server error while fetching subjects');
    }
};

module.exports = {
    getSubjects
};
