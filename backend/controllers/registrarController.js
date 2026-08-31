const User = require('../models/User');
const Registration = require('../models/Registration');
const Department = require('../models/Department');
const Subject = require('../models/Subject');
const AcademicYear = require('../models/AcademicYear');
const ExamSchedule = require('../models/ExamSchedule');
const Notification = require('../models/Notification');
const { normalizeDepartmentName } = require('../utils/departmentUtils');

// @desc    Get current active academic year/semester from the authoritative store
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

// ---------------------------------------------------------------------------
// STUDENT RECORDS
// ---------------------------------------------------------------------------

// @desc    List student records (server-side search + filters)
// @route   GET /api/registrar/students
// @access  Private/Registrar
const getRegistrarStudents = async (req, res) => {
    try {
        const {
            search,
            academicYear,
            program,
            course,
            department,
            specialization,
            year,
            semester,
            division,
            studentStatus,
        } = req.query;

        const filter = { role: 'student' };

        if (department) filter.department = new RegExp(department, 'i');
        if (program) filter.programs = program;
        if (course) filter.course = course;
        if (specialization && specialization !== 'Core') filter.studentSpecialization = specialization;
        if (specialization === 'Core') filter.studentSpecialization = { $in: [null, 'Core', ''] };
        if (year) filter.year = Number(year);
        if (semester) filter.semester = Number(semester);
        if (division) filter.division = division;
        if (studentStatus) filter.studentStatus = studentStatus;

        // Academic year filter: match students whose admissionYear falls in the academic year range
        if (academicYear) {
            const [start, end] = String(academicYear).split('-').map((x) => parseInt(x, 10));
            if (!isNaN(start) && !isNaN(end) && start && end) {
                const startBound = new Date(Date.UTC(start, 5, 1));
                const endBound = new Date(Date.UTC(end, 4, 31));
                filter.admissionYear = { $gte: startBound, $lte: endBound };
            }
        }

        if (search && search.trim()) {
            const s = new RegExp(search.trim(), 'i');
            filter.$or = [
                { name: s },
                { enrollmentNo: s },
                { rollNumber: !isNaN(Number(search)) ? Number(search) : undefined },
                { email: s },
            ].filter((c) => c.rollNumber !== undefined || c.name || c.enrollmentNo || c.email);
        }

        const students = await User.find(filter)
            .select(
                'name enrollmentNo rollNumber email department course programs semester year division ' +
                    'studentSpecialization admissionYear studentStatus isHostelite phoneNumber currentAddress ' +
                    'personalEmail gender bloodGroup fatherName motherName parentPhoneNumber emergencyContact'
            )
            .sort({ department: 1, semester: 1, division: 1, rollNumber: 1 });

        res.json(students);
    } catch (error) {
        console.error('Error fetching registrar student records:', error);
        res.status(500).json({ message: 'Server error while fetching student records' });
    }
};

// @desc    Get single student record (full detail)
// @route   GET /api/registrar/students/:id
// @access  Private/Registrar
const getRegistrarStudentById = async (req, res) => {
    try {
        const student = await User.findOne({ _id: req.params.id, role: 'student' }).select('-password');
        if (!student) return res.status(404).json({ message: 'Student not found' });
        res.json(student);
    } catch (error) {
        console.error('Error fetching student detail:', error);
        res.status(500).json({ message: 'Server error while fetching student detail' });
    }
};

// Whitelist of academic-record fields a Registrar may update.
// Credentials, system permissions, roles and admin fields are NEVER mutable here.
const ACADEMIC_RECORD_FIELDS = [
    'department',
    'course',
    'programs',
    'studentSpecialization',
    'year',
    'semester',
    'division',
    'studentStatus',
];

// @desc    Update a student's academic record (controlled whitelist)
// @route   PUT /api/registrar/students/:id/academic
// @access  Private/Registrar
const updateStudentAcademicRecord = async (req, res) => {
    try {
        const student = await User.findOne({ _id: req.params.id, role: 'student' });
        if (!student) return res.status(404).json({ message: 'Student not found' });

        if (req.body.studentStatus) {
            const allowed = ['Active', 'Inactive', 'Graduated', 'Suspended', 'Withdrawn'];
            if (!allowed.includes(req.body.studentStatus)) {
                return res.status(400).json({ message: 'Invalid student status' });
            }
        }

        ACADEMIC_RECORD_FIELDS.forEach((field) => {
            if (req.body[field] !== undefined) {
                student[field] = req.body[field];
            }
        });

        if (req.body.department) {
            student.department = normalizeDepartmentName(req.body.department);
        }

        if (req.body.year !== undefined) student.year = Number(req.body.year);
        if (req.body.semester !== undefined) student.semester = Number(req.body.semester);

        const updated = await student.save();
        res.json({
            _id: updated._id,
            name: updated.name,
            enrollmentNo: updated.enrollmentNo,
            department: updated.department,
            course: updated.course,
            programs: updated.programs,
            studentSpecialization: updated.studentSpecialization,
            year: updated.year,
            semester: updated.semester,
            division: updated.division,
            studentStatus: updated.studentStatus,
        });
    } catch (error) {
        console.error('Error updating student academic record:', error);
        res.status(500).json({ message: 'Server error while updating student academic record' });
    }
};

// ---------------------------------------------------------------------------
// REGISTRATION APPROVAL
// ---------------------------------------------------------------------------

const REGISTRATION_STATUSES = ['submitted', 'approved', 'rejected'];

// @desc    List registrations with filters
// @route   GET /api/registrar/registrations
// @access  Private/Registrar
const getRegistrations = async (req, res) => {
    try {
        const {
            search,
            status,
            academicYear,
            semester,
            department,
            program,
            course,
            pending,
        } = req.query;

        const filter = {};

        if (status) {
            if (!REGISTRATION_STATUSES.includes(status)) {
                return res.status(400).json({ message: 'Invalid registration status' });
            }
            filter.status = status;
        }
        if (pending === '1' || pending === 'true') filter.status = 'submitted';
        if (academicYear) filter.academicYear = academicYear;
        if (semester) filter.semester = Number(semester);
        if (department) filter.department = new RegExp(department, 'i');
        if (program) filter.program = program;
        if (course) filter.course = course;

        // Build an independent filter excluding the status so we can report the
        // full pending/approved/rejected/total breakdown for the current context.
        const countsFilter = { ...filter };

        let registrations = await Registration.find(filter)
            .populate('student', 'name enrollmentNo rollNumber email department course programs semester year division studentSpecialization studentStatus')
            .sort({ submittedAt: -1 });

        if (search && search.trim()) {
            const s = search.trim().toLowerCase();
            registrations = registrations.filter((r) => {
                const st = r.student;
                if (!st) return false;
                return (
                    (st.name && st.name.toLowerCase().includes(s)) ||
                    (st.enrollmentNo && st.enrollmentNo.toLowerCase().includes(s)) ||
                    (r._id && r._id.toString() === s)
                );
            });
        }

        // Accurate, database-backed counts for the same filter context (status excluded).
        delete countsFilter.status;
        const counts = await Registration.aggregate([
            { $match: countsFilter },
            { $group: { _id: '$status', n: { $sum: 1 } } },
        ]);
        const countMap = {};
        counts.forEach((c) => { countMap[c._id] = c.n; });
        const pendingCount = countMap.submitted || 0;

        res.json({
            registrations,
            pendingCount,
            counts: {
                pending: pendingCount,
                approved: countMap.approved || 0,
                rejected: countMap.rejected || 0,
                total: registrations.length === 0 && Object.keys(filter).length === 0
                    ? (countMap.submitted || 0) + (countMap.approved || 0) + (countMap.rejected || 0)
                    : Object.values(countMap).reduce((a, b) => a + b, 0),
            },
        });
    } catch (error) {
        console.error('Error fetching registrations:', error);
        res.status(500).json({ message: 'Server error while fetching registrations' });
    }
};

// @desc    Get a single registration with full detail
// @route   GET /api/registrar/registrations/:id
// @access  Private/Registrar
const getRegistrationById = async (req, res) => {
    try {
        const registration = await Registration.findById(req.params.id)
            .populate('student', 'name enrollmentNo rollNumber email department course programs semester year division studentSpecialization studentStatus personalEmail phoneNumber fatherName motherName parentPhoneNumber');
        if (!registration) return res.status(404).json({ message: 'Registration not found' });
        res.json(registration);
    } catch (error) {
        console.error('Error fetching registration:', error);
        res.status(500).json({ message: 'Server error while fetching registration' });
    }
};

// Validate that the selected subjects belong to the student's academic context
const validateSubjectsForContext = async (registration) => {
    const filter = {
        program: registration.program,
        course: registration.course,
        department: registration.department,
        semester: Number(registration.semester),
        year: Number(registration.year),
    };

    // specialization: 'Core' matches subjects with 'Core' or unset specialization
    const spec = registration.specialization || 'Core';
    filter.specialization = spec === 'Core' ? { $in: ['Core', '', null] } : spec;

    const validSubjects = await Subject.find(filter).select('subjectCode subjectName');
    const validCodes = new Set(validSubjects.map((s) => s.subjectCode.toUpperCase()));
    const validNames = new Set(validSubjects.map((s) => s.subjectName));

    const invalid = [];
    for (const sub of registration.subjects || []) {
        const codeOk = validCodes.has(String(sub.subjectCode || '').toUpperCase());
        const nameOk = validNames.has(String(sub.subjectName || ''));
        if (!codeOk && !nameOk) {
            invalid.push(`${sub.subjectName || sub.subjectCode || 'Unknown subject'}`);
        }
    }
    return invalid;
};

// @desc    Approve a registration
// @route   POST /api/registrar/registrations/:id/approve
// @access  Private/Registrar
const approveRegistration = async (req, res) => {
    try {
        const registration = await Registration.findById(req.params.id);
        if (!registration) return res.status(404).json({ message: 'Registration not found' });

        // Duplicate approval protection: do not create another approval record
        if (registration.status === 'approved') {
            return res.status(400).json({ message: 'This registration is already approved' });
        }
        if (registration.subjects && registration.subjects.length) {
            const invalid = await validateSubjectsForContext(registration);
            if (invalid.length) {
                return res.status(400).json({
                    message: 'Registration contains subjects invalid for this student\u2019s academic context',
                    invalidSubjects: invalid,
                });
            }
        }

        registration.status = 'approved';
        registration.rejectionReason = undefined;
        registration.reviewedBy = req.user._id;
        registration.reviewedByName = req.user.name || req.user.facultyPosition || req.user.staffPosition;
        registration.reviewedAt = new Date();

        await registration.save();

        // Notification to the student via the existing Notification model
        try {
            await Notification.create({
                title: '✅ Semester Registration Approved',
                message: `Your semester registration (${registration.academicYear}, Semester ${registration.semester}) has been approved.`,
                targetRole: 'student',
                targetUser: registration.student,
                createdBy: req.user._id,
            });
        } catch (notifErr) {
            console.error('Failed to send approval notification:', notifErr.message);
        }

        res.json({ message: 'Registration approved', registration });
    } catch (error) {
        console.error('Error approving registration:', error);
        res.status(500).json({ message: 'Server error while approving registration' });
    }
};

// @desc    Reject a registration (reason required)
// @route   POST /api/registrar/registrations/:id/reject
// @access  Private/Registrar
const rejectRegistration = async (req, res) => {
    try {
        const { reason } = req.body;
        if (!reason || !String(reason).trim()) {
            return res.status(400).json({ message: 'A rejection reason is required' });
        }

        const registration = await Registration.findById(req.params.id);
        if (!registration) return res.status(404).json({ message: 'Registration not found' });
        if (registration.status === 'approved') {
            return res.status(400).json({ message: 'An approved registration cannot be rejected' });
        }

        registration.status = 'rejected';
        registration.rejectionReason = String(reason).trim();
        registration.reviewedBy = req.user._id;
        registration.reviewedByName = req.user.name || req.user.facultyPosition || req.user.staffPosition;
        registration.reviewedAt = new Date();

        await registration.save();

        try {
            await Notification.create({
                title: '❌ Semester Registration Rejected',
                message: `Your semester registration (${registration.academicYear}, Semester ${registration.semester}) was rejected. Reason: ${registration.rejectionReason}`,
                targetRole: 'student',
                targetUser: registration.student,
                createdBy: req.user._id,
            });
        } catch (notifErr) {
            console.error('Failed to send rejection notification:', notifErr.message);
        }

        res.json({ message: 'Registration rejected', registration });
    } catch (error) {
        console.error('Error rejecting registration:', error);
        res.status(500).json({ message: 'Server error while rejecting registration' });
    }
};

// ---------------------------------------------------------------------------
// UNIVERSITY REPORTS
// ---------------------------------------------------------------------------

const applyStudentFilter = (query, filter) => {
    if (filter.academicYear) {
        const [start, end] = String(filter.academicYear).split('-').map((x) => parseInt(x, 10));
        if (!isNaN(start) && !isNaN(end) && start && end) {
            query.admissionYear = {
                $gte: new Date(Date.UTC(start, 5, 1)),
                $lte: new Date(Date.UTC(end, 4, 31)),
            };
        }
    }
    if (filter.program) query.programs = filter.program;
    if (filter.course) query.course = filter.course;
    if (filter.department) query.department = new RegExp(filter.department, 'i');
    if (filter.specialization && filter.specialization === 'Core') {
        query.studentSpecialization = { $in: [null, 'Core', ''] };
    } else if (filter.specialization) {
        query.studentSpecialization = filter.specialization;
    }
    if (filter.year) query.year = Number(filter.year);
    if (filter.semester) query.semester = Number(filter.semester);
    if (filter.division) query.division = filter.division;
    if (filter.studentStatus) query.studentStatus = filter.studentStatus;
    return query;
};

// @desc    Generate a university report by category
// @route   GET /api/registrar/reports
// @access  Private/Registrar
const getUniversityReport = async (req, res) => {
    try {
        const reportType = req.query.type || 'enrollment';
        const filter = req.query;
        const baseQuery = applyStudentFilter({ role: 'student' }, filter);

        let rows = [];
        let columns = [];

        switch (reportType) {
            case 'enrollment':
                columns = [
                    { key: 'name', label: 'Student Name' },
                    { key: 'enrollmentNo', label: 'Enrollment No' },
                    { key: 'rollNumber', label: 'Roll No' },
                    { key: 'program', label: 'Program' },
                    { key: 'course', label: 'Course' },
                    { key: 'department', label: 'Department' },
                    { key: 'specialization', label: 'Specialization' },
                    { key: 'year', label: 'Year' },
                    { key: 'semester', label: 'Semester' },
                    { key: 'division', label: 'Division' },
                    { key: 'studentStatus', label: 'Status' },
                ];
                rows = await User.find(baseQuery).select('name enrollmentNo rollNumber programs course department studentSpecialization year semester division studentStatus').lean();
                break;

            case 'department':
                columns = [
                    { key: 'department', label: 'Department' },
                    { key: 'total', label: 'Total Students' },
                    { key: 'active', label: 'Active' },
                    { key: 'graduated', label: 'Graduated' },
                    { key: 'suspended', label: 'Suspended' },
                    { key: 'withdrawn', label: 'Withdrawn' },
                ];
                rows = await User.aggregate([
                    { $match: baseQuery },
                    {
                        $group: {
                            _id: '$department',
                            total: { $sum: 1 },
                            active: { $sum: { $cond: [{ $eq: ['$studentStatus', 'Active'] }, 1, 0] } },
                            graduated: { $sum: { $cond: [{ $eq: ['$studentStatus', 'Graduated'] }, 1, 0] } },
                            suspended: { $sum: { $cond: [{ $eq: ['$studentStatus', 'Suspended'] }, 1, 0] } },
                            withdrawn: { $sum: { $cond: [{ $eq: ['$studentStatus', 'Withdrawn'] }, 1, 0] } },
                        },
                    },
                    { $sort: { _id: 1 } },
                ]);
                rows = rows.map((r) => ({
                    department: r._id || 'Unassigned',
                    total: r.total,
                    active: r.active,
                    graduated: r.graduated,
                    suspended: r.suspended,
                    withdrawn: r.withdrawn,
                }));
                break;

            case 'course':
                columns = [
                    { key: 'program', label: 'Program' },
                    { key: 'course', label: 'Course' },
                    { key: 'total', label: 'Total Students' },
                ];
                rows = await User.aggregate([
                    { $match: baseQuery },
                    {
                        $group: {
                            _id: { program: '$programs', course: '$course' },
                            total: { $sum: 1 },
                        },
                    },
                    { $sort: { '_id.program': 1, '_id.course': 1 } },
                ]);
                rows = rows.map((r) => ({
                    program: r._id.program || 'N/A',
                    course: r._id.course || 'N/A',
                    total: r.total,
                }));
                break;

            case 'semester':
                columns = [
                    { key: 'year', label: 'Year of Study' },
                    { key: 'semester', label: 'Semester' },
                    { key: 'total', label: 'Total Students' },
                ];
                rows = await User.aggregate([
                    { $match: baseQuery },
                    {
                        $group: {
                            _id: { year: '$year', semester: '$semester' },
                            total: { $sum: 1 },
                        },
                    },
                    { $sort: { '_id.year': 1, '_id.semester': 1 } },
                ]);
                rows = rows.map((r) => ({
                    year: r._id.year || 'N/A',
                    semester: r._id.semester || 'N/A',
                    total: r.total,
                }));
                break;

            case 'year':
                columns = [
                    { key: 'year', label: 'Year of Study' },
                    { key: 'total', label: 'Total Students' },
                ];
                rows = await User.aggregate([
                    { $match: baseQuery },
                    { $group: { _id: '$year', total: { $sum: 1 } } },
                    { $sort: { _id: 1 } },
                ]);
                rows = rows.map((r) => ({ year: r._id || 'N/A', total: r.total }));
                break;

            case 'status':
                columns = [
                    { key: 'studentStatus', label: 'Student Status' },
                    { key: 'total', label: 'Total Students' },
                ];
                rows = await User.aggregate([
                    { $match: baseQuery },
                    { $group: { _id: '$studentStatus', total: { $sum: 1 } } },
                    { $sort: { _id: 1 } },
                ]);
                rows = rows.map((r) => ({ studentStatus: r._id || 'Unassigned', total: r.total }));
                break;

            case 'registration':
                columns = [
                    { key: 'status', label: 'Registration Status' },
                    { key: 'total', label: 'Total Registrations' },
                ];
                const regFilter = {};
                if (filter.academicYear) regFilter.academicYear = filter.academicYear;
                if (filter.semester) regFilter.semester = Number(filter.semester);
                if (filter.registrationStatus) regFilter.status = filter.registrationStatus;
                rows = await Registration.aggregate([
                    { $match: regFilter },
                    { $group: { _id: '$status', total: { $sum: 1 } } },
                    { $sort: { _id: 1 } },
                ]);
                rows = rows.map((r) => ({ status: r._id, total: r.total }));
                break;

            case 'exam':
                columns = [
                    { key: 'examType', label: 'Exam Type' },
                    { key: 'published', label: 'Published Exams' },
                ];
                const examFilter = { status: 'published' };
                if (filter.academicYear) examFilter.academicYear = filter.academicYear;
                if (filter.semester) examFilter.semester = Number(filter.semester);
                if (filter.department) examFilter.department = new RegExp(filter.department, 'i');
                rows = await ExamSchedule.aggregate([
                    { $match: examFilter },
                    { $group: { _id: '$examType', published: { $sum: 1 } } },
                    { $sort: { _id: 1 } },
                ]);
                rows = rows.map((r) => ({ examType: r._id || 'N/A', published: r.published }));
                break;

            default:
                return res.status(400).json({ message: 'Unknown report type' });
        }

        res.json({ reportType, columns, rows });
    } catch (error) {
        console.error('Error generating university report:', error);
        res.status(500).json({ message: 'Server error while generating report' });
    }
};

// ---------------------------------------------------------------------------
// UNI STATISTICS
// ---------------------------------------------------------------------------

// @desc    Get university statistics (KPIs + chart groupings)
// @route   GET /api/registrar/statistics
// @access  Private/Registrar
const getUniversityStatistics = async (req, res) => {
    try {
        const { academicYear, semester, department, program, course } = req.query;

        const studentFilter = { role: 'student' };
        if (department) studentFilter.department = new RegExp(department, 'i');
        if (semester) studentFilter.semester = Number(semester);
        if (program) studentFilter.programs = program;
        if (course) studentFilter.course = course;
        if (academicYear) {
            const [start, end] = String(academicYear).split('-').map((x) => parseInt(x, 10));
            if (!isNaN(start) && !isNaN(end) && start && end) {
                studentFilter.admissionYear = {
                    $gte: new Date(Date.UTC(start, 5, 1)),
                    $lte: new Date(Date.UTC(end, 4, 31)),
                };
            }
        }

        const departmentFilter = {};
        if (department) departmentFilter.name = new RegExp(department, 'i');

        const [totalStudents, activeStudents, totalDepartments, totalTeachingStaff, totalNonTeachingStaff, activeCourses] =
            await Promise.all([
                User.countDocuments(studentFilter),
                User.countDocuments({ ...studentFilter, studentStatus: 'Active' }),
                Department.countDocuments(departmentFilter),
                User.countDocuments({ role: 'faculty' }),
                User.countDocuments({ role: 'staff' }),
                User.countDocuments({ role: 'student', ...(course ? { course } : { course: { $exists: true, $ne: '' } }) }),
            ]);

        const pendingRegistrations = await Registration.countDocuments({ status: 'submitted' });
        const currentContext = await getCurrentAcademicContext();

        // Chart groupings
        const studentsByDepartment = await User.aggregate([
            { $match: studentFilter },
            { $group: { _id: '$department', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
        ]);
        const studentsByProgram = await User.aggregate([
            { $match: studentFilter },
            { $group: { _id: '$programs', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
        ]);
        const studentsByYear = await User.aggregate([
            { $match: studentFilter },
            { $group: { _id: '$year', count: { $sum: 1 } } },
            { $sort: { _id: 1 } },
        ]);
        const studentsBySemester = await User.aggregate([
            { $match: studentFilter },
            { $group: { _id: '$semester', count: { $sum: 1 } } },
            { $sort: { _id: 1 } },
        ]);
        const studentStatusDist = await User.aggregate([
            { $match: studentFilter },
            { $group: { _id: '$studentStatus', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
        ]);

        const regFilter = {};
        if (academicYear) regFilter.academicYear = academicYear;
        if (semester) regFilter.semester = Number(semester);
        if (department) regFilter.department = new RegExp(department, 'i');
        const registrationStatusDist = await Registration.aggregate([
            { $match: regFilter },
            { $group: { _id: '$status', count: { $sum: 1 } } },
        ]);

        const kpis = {
            totalStudents,
            activeStudents,
            totalDepartments,
            totalTeachingStaff,
            totalNonTeachingStaff,
            activeCourses,
            currentAcademicYear: currentContext.academicYear,
            currentSemester: currentContext.semester,
            pendingRegistrations,
        };

        res.json({
            kpis,
            charts: {
                studentsByDepartment: studentsByDepartment.map((r) => ({ name: r._id || 'Unassigned', value: r.count })),
                studentsByProgram: studentsByProgram.map((r) => ({ name: r._id || 'N/A', value: r.count })),
                studentsByYear: studentsByYear.map((r) => ({ name: `Year ${r._id || 'N/A'}`, value: r.count })),
                studentsBySemester: studentsBySemester.map((r) => ({ name: `Sem ${r._id || 'N/A'}`, value: r.count })),
                studentStatusDist: studentStatusDist.map((r) => ({ name: r._id || 'Unassigned', value: r.count })),
                registrationStatusDist: registrationStatusDist.map((r) => ({ name: r._id || 'N/A', value: r.count })),
            },
        });
    } catch (error) {
        console.error('Error fetching university statistics:', error);
        res.status(500).json({ message: 'Server error while fetching statistics' });
    }
};

module.exports = {
    getRegistrarStudents,
    getRegistrarStudentById,
    updateStudentAcademicRecord,
    getRegistrations,
    getRegistrationById,
    approveRegistration,
    rejectRegistration,
    getUniversityReport,
    getUniversityStatistics,
};
