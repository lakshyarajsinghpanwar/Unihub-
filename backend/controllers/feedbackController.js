const Feedback = require('../models/Feedback');
const Timetable = require('../models/Timetable');
const User = require('../models/User');

// --- HELPER ---
const normalizeSubjectName = (name) => {
    if (!name) return '';
    return name.replace(/\s*\(cont\.\)$/i, '').trim();
};

// @desc    Get subjects and faculty eligible for feedback this month
// @route   GET /api/feedback/eligible
// @access  Private (Student)
const getEligibleSubjects = async (req, res) => {
    try {
        const student = req.user;
        const currentMonth = new Date().toISOString().slice(5, 7) + '-' + new Date().getFullYear();

        // Find published timetable for student's dept and semester
        const timetable = await Timetable.findOne({
            department: student.department,
            semester: student.semester,
            status: 'published'
        });

        if (!timetable) {
            return res.status(404).json({ message: 'No published timetable found for your semester.' });
        }

        const divSched = timetable.publishedSchedule.find(d => d.division === student.division);
        if (!divSched) {
            return res.status(404).json({ message: 'No schedule found for your division.' });
        }
        // Extract unique subject-faculty pairs
        const subjectsMap = new Map();
        if (divSched.schedule && Array.isArray(divSched.schedule)) {
            divSched.schedule.forEach(day => {
                if (day && day.slots && Array.isArray(day.slots)) {
                    day.slots.forEach(slot => {
                        if (slot && !slot.isEmpty && slot.subject && slot.teachingStaff) {
                            const normalizedSubject = normalizeSubjectName(slot.subject);
                            const key = `${normalizedSubject}-${slot.teachingStaff}`;
                            if (!subjectsMap.has(key)) {
                                subjectsMap.set(key, {
                                    subject: normalizedSubject,
                                    facultyId: slot.teachingStaff,
                                    facultyName: slot.teachingStaffName
                                });
                            }
                        }
                    });
                }
            });
        }

        const eligibleList = Array.from(subjectsMap.values());

        // Check which have already been submitted this month
        const results = await Promise.all(eligibleList.map(async (item) => {
            const existing = await Feedback.findOne({
                student: student._id,
                faculty: item.facultyId,
                subject: item.subject,
                month: currentMonth
            });

            return {
                ...item,
                isSubmitted: !!existing,
                submittedAt: existing?.submittedAt || null
            };
        }));

        res.json(results);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Submit feedback for a subject/faculty
// @route   POST /api/feedback/submit
// @access  Private (Student)
const submitFeedback = async (req, res) => {
    try {
        let { facultyId, subject, ratings, remarks } = req.body;
        const student = req.user;
        const currentMonth = new Date().toISOString().slice(5, 7) + '-' + new Date().getFullYear();

        subject = normalizeSubjectName(subject);

        if (!facultyId || !subject || !ratings) {
            return res.status(400).json({ message: 'Missing required feedback data.' });
        }

        // Check if student has already submitted for this month
        const existing = await Feedback.findOne({
            student: student._id,
            faculty: facultyId,
            subject: subject,
            month: currentMonth
        });

        if (existing) {
            return res.status(400).json({ message: 'Feedback already submitted for this subject this month.' });
        }

        const feedback = await Feedback.create({
            student: student._id,
            faculty: facultyId,
            subject,
            division: student.division,
            semester: student.semester,
            month: currentMonth,
            ratings,
            remarks
        });

        res.status(201).json({ message: 'Feedback submitted successfully!' });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ message: 'Feedback already submitted for this month.' });
        }
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get aggregated feedback for a faculty member
// @route   GET /api/feedback/faculty
// @access  Private (Faculty)
const getFacultyFeedback = async (req, res) => {
    try {
        const facultyId = req.user._id;

        const feedbacks = await Feedback.find({ faculty: facultyId })
            .select('-student') // Never reveal student identity
            .sort({ createdAt: -1 });

        // Aggregate by Subject and Division
        const aggregated = {};

        feedbacks.forEach(fb => {
            const key = `${fb.subject} - ${fb.division}`;
            if (!aggregated[key]) {
                aggregated[key] = {
                    subject: fb.subject,
                    division: fb.division,
                    count: 0,
                    sums: {
                        clarity: 0, preparation: 0, participation: 0,
                        support: 0, pace: 0, responsiveness: 0,
                        environment: 0, overall: 0
                    },
                    remarks: []
                };
            }

            const agg = aggregated[key];
            agg.count++;
            agg.sums.clarity += fb.ratings.teachingQuality.clarity;
            agg.sums.preparation += fb.ratings.teachingQuality.preparation;
            agg.sums.participation += fb.ratings.teachingQuality.participation;
            agg.sums.support += fb.ratings.subjectUnderstanding.support;
            agg.sums.pace += fb.ratings.subjectUnderstanding.pace;
            agg.sums.responsiveness += fb.ratings.interaction.responsiveness;
            agg.sums.environment += fb.ratings.interaction.environment;
            agg.sums.overall += fb.ratings.overall;
            
            if (fb.remarks) {
                agg.remarks.push({
                    text: fb.remarks,
                    date: fb.submittedAt
                });
            }
        });

        const result = Object.values(aggregated).map(agg => ({
            subject: agg.subject,
            division: agg.division,
            totalSubmissions: agg.count,
            averages: {
                clarity: (agg.sums.clarity / agg.count).toFixed(1),
                preparation: (agg.sums.preparation / agg.count).toFixed(1),
                participation: (agg.sums.participation / agg.count).toFixed(1),
                support: (agg.sums.support / agg.count).toFixed(1),
                pace: (agg.sums.pace / agg.count).toFixed(1),
                responsiveness: (agg.sums.responsiveness / agg.count).toFixed(1),
                environment: (agg.sums.environment / agg.count).toFixed(1),
                overall: (agg.sums.overall / agg.count).toFixed(1)
            },
            remarks: agg.remarks
        }));

        res.json(result);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get full analytical reports for HOD/Dean/Admin
// @route   GET /api/feedback/analytics
// @access  Private (Admin, HOD, Dean)
const getFeedbackAnalytics = async (req, res) => {
    try {
        const query = {};
        if (req.user.role === 'faculty' && req.user.facultyPosition === 'HOD') {
            const deptFaculty = await User.find({ department: req.user.department }).select('_id');
            query.faculty = { $in: deptFaculty.map(f => f._id) };
        }

        const feedbacks = await Feedback.find(query)
            .populate('faculty', 'name facultyPosition department')
            .select('-student');

        res.json(feedbacks);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get aggregated feedback detail for a specific faculty (for HOD/Dean analytics drill-down)
// @route   GET /api/feedback/analytics/:facultyId
// @access  Private (HOD, Dean)
const getFacultyFeedbackDetail = async (req, res) => {
    try {
        const { facultyId } = req.params;
        if (!facultyId || !facultyId.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({ message: 'Invalid faculty ID.' });
        }

        // Fetch faculty info (exclude sensitive fields)
        const faculty = await User.findById(facultyId).select('name facultyPosition department specialization email');
        if (!faculty) {
            return res.status(404).json({ message: 'Faculty member not found.' });
        }

        // Department scope: HOD can only view their department's faculty
        if (req.user.role === 'faculty' && req.user.facultyPosition === 'HOD') {
            if (faculty.department !== req.user.department) {
                return res.status(403).json({ message: 'Access restricted to your department only.' });
            }
        }

        // Fetch feedback — never populate student field
        const feedbacks = await Feedback.find({ faculty: facultyId }).select('-student');

        if (feedbacks.length === 0) {
            return res.json({
                faculty: { name: faculty.name, position: faculty.facultyPosition, department: faculty.department },
                totalSubmissions: 0,
                overallAvg: null,
                bySubject: []
            });
        }

        // Aggregate overall and per-subject
        const bySubjectMap = {};
        let overallSum = 0;

        feedbacks.forEach(fb => {
            overallSum += fb.ratings.overall;
            const key = `${fb.subject}__${fb.division}`;
            if (!bySubjectMap[key]) {
                bySubjectMap[key] = {
                    subject: fb.subject,
                    division: fb.division,
                    count: 0,
                    sums: { clarity: 0, preparation: 0, participation: 0, support: 0, pace: 0, responsiveness: 0, environment: 0, overall: 0 },
                    remarks: []
                };
            }
            const agg = bySubjectMap[key];
            agg.count++;
            agg.sums.clarity      += fb.ratings.teachingQuality.clarity;
            agg.sums.preparation  += fb.ratings.teachingQuality.preparation;
            agg.sums.participation+= fb.ratings.teachingQuality.participation;
            agg.sums.support      += fb.ratings.subjectUnderstanding.support;
            agg.sums.pace         += fb.ratings.subjectUnderstanding.pace;
            agg.sums.responsiveness += fb.ratings.interaction.responsiveness;
            agg.sums.environment  += fb.ratings.interaction.environment;
            agg.sums.overall      += fb.ratings.overall;
            if (fb.remarks) agg.remarks.push({ text: fb.remarks, date: fb.submittedAt || fb.createdAt });
        });

        const bySubject = Object.values(bySubjectMap).map(agg => ({
            subject: agg.subject,
            division: agg.division,
            totalSubmissions: agg.count,
            averages: {
                clarity:       (agg.sums.clarity       / agg.count).toFixed(1),
                preparation:   (agg.sums.preparation   / agg.count).toFixed(1),
                participation: (agg.sums.participation / agg.count).toFixed(1),
                support:       (agg.sums.support       / agg.count).toFixed(1),
                pace:          (agg.sums.pace          / agg.count).toFixed(1),
                responsiveness:(agg.sums.responsiveness/ agg.count).toFixed(1),
                environment:   (agg.sums.environment   / agg.count).toFixed(1),
                overall:       (agg.sums.overall       / agg.count).toFixed(1)
            },
            remarks: agg.remarks
        }));

        res.json({
            faculty: { name: faculty.name, position: faculty.facultyPosition, department: faculty.department, specialization: faculty.specialization || '' },
            totalSubmissions: feedbacks.length,
            overallAvg: (overallSum / feedbacks.length).toFixed(1),
            bySubject
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    getEligibleSubjects,
    submitFeedback,
    getFacultyFeedback,
    getFeedbackAnalytics,
    getFacultyFeedbackDetail
};
