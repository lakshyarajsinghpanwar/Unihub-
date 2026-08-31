const Subject = require('../models/Subject');

// @desc    Get subjects based on filters
// @route   GET /api/subjects
// @access  Private
const getSubjects = async (req, res) => {
    try {
        const { program, course, department, specialization, year, semester } = req.query;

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

// @desc    Get distinct programs from Subject collection
// @route   GET /api/subjects/programs
// @access  Private/Admin
const getPrograms = async (req, res) => {
    try {
        const programs = await Subject.distinct('program');
        res.json(programs.sort());
    } catch (error) {
        console.error('Error fetching programs:', error);
        res.status(500).json({ message: 'Server error while fetching programs' });
    }
};

// @desc    Get distinct courses for a given program
// @route   GET /api/subjects/courses?program=UG
// @access  Private/Admin
const getCourses = async (req, res) => {
    try {
        const { program } = req.query;
        const filter = {};
        if (program) filter.program = program;
        const courses = await Subject.distinct('course', filter);
        res.json(courses.sort());
    } catch (error) {
        console.error('Error fetching courses:', error);
        res.status(500).json({ message: 'Server error while fetching courses' });
    }
};

// @desc    Get distinct departments for a given program+course
// @route   GET /api/subjects/departments?program=UG&course=B.Tech
// @access  Private/Admin
const getDepartments = async (req, res) => {
    try {
        const { program, course } = req.query;
        const filter = {};
        if (program) filter.program = program;
        if (course) filter.course = course;
        const departments = await Subject.distinct('department', filter);
        res.json(departments.sort());
    } catch (error) {
        console.error('Error fetching departments:', error);
        res.status(500).json({ message: 'Server error while fetching departments' });
    }
};

// @desc    Get distinct specializations for a given program+course+department
// @route   GET /api/subjects/specializations?program=UG&course=B.Tech&department=CSE
// @access  Private/Admin
const getSpecializations = async (req, res) => {
    try {
        const { program, course, department } = req.query;
        const filter = {};
        if (program) filter.program = program;
        if (course) filter.course = course;
        if (department) filter.department = department;
        const specs = await Subject.distinct('specialization', filter);
        res.json(specs.sort());
    } catch (error) {
        console.error('Error fetching specializations:', error);
        res.status(500).json({ message: 'Server error while fetching specializations' });
    }
};

// @desc    Create a new subject
// @route   POST /api/subjects
// @access  Private/Admin (requires 'Subject Master Management' permission)
const createSubject = async (req, res) => {
    try {
        const { program, course, department, specialization, year, semester, subjectName, subjectCode, credits, isTheory, isPractical, isLab } = req.body;

        // Validate required fields
        if (!program || !course || !department || !year || !semester || !subjectName || !subjectCode) {
            return res.status(400).json({ message: 'program, course, department, year, semester, subjectName, and subjectCode are required' });
        }

        // Validate year range
        if (year < 1 || year > 4) {
            return res.status(400).json({ message: 'Year must be between 1 and 4' });
        }

        // Validate semester range
        if (semester < 1 || semester > 8) {
            return res.status(400).json({ message: 'Semester must be between 1 and 8' });
        }

        const subject = new Subject({
            program,
            course,
            department,
            specialization: specialization || 'Core',
            year: Number(year),
            semester: Number(semester),
            subjectName: subjectName.trim(),
            subjectCode: subjectCode.trim().toUpperCase(),
            credits: credits ? Number(credits) : 0,
            isTheory: isTheory || false,
            isPractical: isPractical || false,
            isLab: isLab || false
        });

        const savedSubject = await subject.save();
        res.status(201).json(savedSubject);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ message: 'A subject with this code already exists for the selected program/course/department/specialization/year/semester combination' });
        }
        console.error('Error creating subject:', error);
        res.status(500).json({ message: 'Server error while creating subject' });
    }
};

// @desc    Update a subject
// @route   PUT /api/subjects/:id
// @access  Private/Admin (requires 'Subject Master Management' permission)
const updateSubject = async (req, res) => {
    try {
        const subject = await Subject.findById(req.params.id);
        if (!subject) {
            return res.status(404).json({ message: 'Subject not found' });
        }

        const { program, course, department, specialization, year, semester, subjectName, subjectCode, credits, isTheory, isPractical, isLab } = req.body;

        if (program) subject.program = program;
        if (course) subject.course = course;
        if (department) subject.department = department;
        if (specialization !== undefined) subject.specialization = specialization || 'Core';
        if (year) subject.year = Number(year);
        if (semester) subject.semester = Number(semester);
        if (subjectName) subject.subjectName = subjectName.trim();
        if (subjectCode) subject.subjectCode = subjectCode.trim().toUpperCase();
        if (credits !== undefined) subject.credits = Number(credits);
        if (isTheory !== undefined) subject.isTheory = isTheory;
        if (isPractical !== undefined) subject.isPractical = isPractical;
        if (isLab !== undefined) subject.isLab = isLab;

        const updatedSubject = await subject.save();
        res.json(updatedSubject);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ message: 'A subject with this code already exists for the selected combination' });
        }
        console.error('Error updating subject:', error);
        res.status(500).json({ message: 'Server error while updating subject' });
    }
};

// @desc    Delete a subject
// @route   DELETE /api/subjects/:id
// @access  Private/Admin (requires 'Subject Master Management' permission)
const deleteSubject = async (req, res) => {
    try {
        const subject = await Subject.findById(req.params.id);
        if (!subject) {
            return res.status(404).json({ message: 'Subject not found' });
        }

        await subject.deleteOne();
        res.json({ message: 'Subject deleted successfully' });
    } catch (error) {
        console.error('Error deleting subject:', error);
        res.status(500).json({ message: 'Server error while deleting subject' });
    }
};

module.exports = {
    getSubjects,
    getPrograms,
    getCourses,
    getDepartments,
    getSpecializations,
    createSubject,
    updateSubject,
    deleteSubject
};
