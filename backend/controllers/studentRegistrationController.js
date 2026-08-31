const User = require('../models/User');
const Registration = require('../models/Registration');
const Subject = require('../models/Subject');
const AcademicYear = require('../models/AcademicYear');

const getCurrentAcademicContext = async () => {
    const year = await AcademicYear.findOne({ status: 'Published' }).sort({ createdAt: -1 });
    if (year && year.label) {
        const semesters = year.semesters || [];
        const approved = semesters.find((s) => s.status === 'Approved' || s.status === 'Published');
        return {
            academicYear: year.label,
            semester: approved ? approved.name : null,
        };
    }
    return { academicYear: null, semester: null };
};

// @desc    Get the current student's registrations and status
// @route   GET /api/registrations/my
// @access  Private/Student
const getMyRegistrations = async (req, res) => {
    try {
        const registrations = await Registration.find({ student: req.user._id }).sort({ submittedAt: -1 });
        res.json(registrations);
    } catch (error) {
        console.error('Error fetching my registrations:', error);
        res.status(500).json({ message: 'Server error while fetching your registrations' });
    }
};

// @desc    Submit a new registration for the current student
// @route   POST /api/registrations/my
// @access  Private/Student
const submitRegistration = async (req, res) => {
    try {
        const student = req.user;
        if (!student.department || !student.course || !student.programs || !student.semester) {
            return res.status(400).json({ message: 'Your profile is missing academic information required for registration' });
        }

        const { subjects = [], academicYear, semester } = req.body;

        const context = await getCurrentAcademicContext();
        const targetYear = academicYear || context.academicYear;
        const targetSemester = semester || context.semester;
        const targetSemNum = Number(targetSemester ? String(targetSemester).replace(/\D/g, '') : student.semester) || student.semester;

        if (!targetYear) {
            return res.status(400).json({ message: 'No active academic year. Please contact the Registrar.' });
        }

        const existing = await Registration.findOne({
            student: student._id,
            academicYear: targetYear,
            semester: targetSemNum,
        });
        if (existing && existing.status !== 'rejected') {
            return res.status(400).json({ message: 'A registration already exists for this academic year and semester' });
        }
        // If a previous registration was rejected, allow the student to resubmit by replacing it
        if (existing && existing.status === 'rejected') {
            await existing.deleteOne();
        }

        // Build the subject list with names from the authoritative Subject store
        const subjectDocs = await Subject.find({
            program: student.programs,
            course: student.course,
            department: student.department,
            semester: targetSemNum,
            year: student.year || Math.ceil(targetSemNum / 2),
        }).select('subjectCode subjectName');

        let selectedSubjects = [];
        if (Array.isArray(subjects) && subjects.length) {
            const allCodes = new Set(subjectDocs.map((s) => s.subjectCode.toUpperCase()));
            const invalid = subjects.filter((c) => !allCodes.has(String(c).toUpperCase()));
            if (invalid.length) {
                return res.status(400).json({
                    message: 'One or more selected subjects are invalid for your academic context',
                    invalidSubjects: invalid,
                });
            }
            const byCode = new Map(subjectDocs.map((s) => [s.subjectCode.toUpperCase(), s]));
            selectedSubjects = subjects.map((c) => {
                const doc = byCode.get(String(c).toUpperCase());
                return { subjectCode: String(c).toUpperCase(), subjectName: doc ? doc.subjectName : String(c) };
            });
        } else {
            // Default to the full subject list for the student's context
            selectedSubjects = subjectDocs.map((s) => ({ subjectCode: s.subjectCode, subjectName: s.subjectName }));
        }

        if (!selectedSubjects.length) {
            return res.status(400).json({ message: 'No subjects are currently defined for your academic context' });
        }

        const registration = await Registration.create({
            student: student._id,
            academicYear: targetYear,
            program: student.programs,
            course: student.course,
            department: student.department,
            specialization: student.studentSpecialization || 'Core',
            year: student.year || Math.ceil(targetSemNum / 2),
            semester: targetSemNum,
            division: student.division,
            subjects: selectedSubjects,
            status: 'submitted',
            submittedAt: new Date(),
        });

        res.status(201).json(registration);
    } catch (error) {
        console.error('Error submitting registration:', error);
        if (error.code === 11000) {
            return res.status(400).json({ message: 'A registration already exists for this academic year and semester' });
        }
        res.status(500).json({ message: 'Server error while submitting your registration' });
    }
};

module.exports = {
    getMyRegistrations,
    submitRegistration,
};
