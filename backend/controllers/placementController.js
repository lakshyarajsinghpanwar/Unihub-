const mongoose = require('mongoose');
const PlacementCompany = require('../models/PlacementCompany');
const PlacementRecruitment = require('../models/PlacementRecruitment');
const PlacementInternship = require('../models/PlacementInternship');
const PlacementApplication = require('../models/PlacementApplication');
const PlacementOffer = require('../models/PlacementOffer');
const PlacementDrive = require('../models/PlacementDrive');
const PlacementVisit = require('../models/PlacementVisit');
const PlacementTransportRequest = require('../models/PlacementTransportRequest');
const PlacementResume = require('../models/PlacementResume');
const Notification = require('../models/Notification');
const User = require('../models/User');
const Room = require('../models/Room');
const ExamSchedule = require('../models/ExamSchedule');
const TransportVehicle = require('../models/TransportVehicle');
const TransportDriver = require('../models/TransportDriver');
const { computeStudentPerformance, evaluateEligibility } = require('../utils/placementEligibility');

const asyncHandler = fn => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

const badRequest = (res, message) => {
    res.status(400);
    throw new Error(message);
};

const notFound = (res, message) => {
    res.status(404);
    throw new Error(message);
};

const isObjectId = id => mongoose.Types.ObjectId.isValid(id);

const escapeRegex = str => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const studentSearchOr = search => {
    const ors = [
        { name: { $regex: escapeRegex(search), $options: 'i' } },
        { enrollmentNo: { $regex: escapeRegex(search), $options: 'i' } },
        { department: { $regex: escapeRegex(search), $options: 'i' } }
    ];
    if (/^\d+$/.test(search)) ors.push({ rollNumber: Number(search) });
    return ors;
};

const round2 = n => Math.round(n * 100) / 100;

// ------------------------------------------------------------------ shared ----

const studentIdentityFields = 'name email enrollmentNo rollNumber department course programs semester year division studentSpecialization studentStatus profilePicture';

// Check whether a venue/date combination is already occupied by any placement
// drive, company visit or examination schedule.
const venueConflict = async ({ Model, dateField, venue, date, excludeId, label }) => {
    if (!venue) return null;
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);
    const q = {
        venue: { $regex: new RegExp(`^${escapeRegex(venue)}$`, 'i') },
        [dateField]: { $gte: start, $lte: end }
    };
    if (excludeId && isObjectId(excludeId)) q._id = { $ne: excludeId };
    const clash = await Model.findOne(q).select('title subject examDate driveDate visitDate').lean();
    if (clash && String(clash._id) !== String(excludeId)) return `The venue "${venue}" is already occupied by a${/^[aeiou]/i.test(label) ? 'n' : ''} ${label} on ${new Date(date).toLocaleDateString()}`;
    return null;
};

const assertDriveNoConflict = async (body, excludeId = null, OptionalModels = []) => {
    const driveClash = await venueConflict({ Model: PlacementDrive, dateField: 'driveDate', venue: body.venue, date: body.driveDate, excludeId, label: 'placement drive' });
    if (driveClash) return driveClash;
    const visitClash = await venueConflict({ Model: PlacementVisit, dateField: 'visitDate', venue: body.venue, date: body.driveDate, excludeId: null, label: 'company visit' });
    if (visitClash) return visitClash;
    const examClash = await venueConflict({ Model: ExamSchedule, dateField: 'examDate', venue: body.venue, date: body.driveDate, excludeId: null, label: 'examination schedule' });
    if (examClash) return examClash;
    return null;
};

const assertVisitNoConflict = async (body, excludeId = null) => {
    const driveClash = await venueConflict({ Model: PlacementDrive, dateField: 'driveDate', venue: body.venue, date: body.visitDate, excludeId: null, label: 'placement drive' });
    if (driveClash) return driveClash;
    const visitClash = await venueConflict({ Model: PlacementVisit, dateField: 'visitDate', venue: body.venue, date: body.visitDate, excludeId, label: 'company visit' });
    if (visitClash) return visitClash;
    const examClash = await venueConflict({ Model: ExamSchedule, dateField: 'examDate', venue: body.venue, date: body.visitDate, excludeId: null, label: 'examination schedule' });
    if (examClash) return examClash;
    return null;
};

const notifyTransportManager = async ({ title, message, actor }) =>
    Notification.create({ title, message, targetRole: 'staff', targetPosition: 'Transport Manager', source: 'placement', createdBy: actor });

const notifyPlacementOfficer = async ({ title, message, actor }) =>
    Notification.create({ title, message, targetRole: 'staff', targetPosition: 'Placement Officer', source: 'placement', createdBy: actor });

const eligibleStudentIds = async () => {
    const students = await User.find({ role: 'student', studentStatus: 'Active' }).select('_id').lean();
    const ids = [];
    for (const s of students) {
        const perf = await computeStudentPerformance(s._id);
        if (perf.hasResults && perf.backlogs === 0) ids.push(s._id);
    }
    return ids;
};

const applicantStudentIds = async () => {
    const rows = await PlacementApplication.find().select('student').lean();
    return [...new Set(rows.map(r => String(r.student)))];
};

const participatingStudentIds = async () => {
    const rows = await PlacementApplication.find({ status: { $in: ['Applied', 'Shortlisted', 'Selected'] } }).select('student').lean();
    return [...new Set(rows.map(r => String(r.student)))];
};

const selectedStudentIds = async () => {
    const rows = await PlacementApplication.find({ status: 'Selected' }).select('student').lean();
    const offered = await PlacementOffer.find({ status: { $in: ['Offered', 'Accepted'] } }).select('student').lean();
    return [...new Set([...rows.map(r => String(r.student)), ...offered.map(r => String(r.student))])];
};

const countActiveStudents = async () => {
    const students = await User.find({ role: 'student', studentStatus: 'Active' }).select('_id').lean();
    let eligible = 0;
    for (const s of students) {
        const perf = await computeStudentPerformance(s._id);
        if (perf.hasResults && perf.backlogs === 0) eligible += 1;
    }
    return { total: students.length, eligible };
};

const ANNOUNCEMENT_AUDIENCES = ['all', 'department', 'division', 'eligible', 'participating', 'applicants', 'selected'];

// ------------------------------------------------------------- summary ----

const getSummary = asyncHandler(async (req, res) => {
    const [companies, recruitments, internships, applications, offers, drives, visits, transportRequests, resumes, announcements, active] = await Promise.all([
        PlacementCompany.countDocuments({ status: 'Active' }),
        PlacementRecruitment.countDocuments(),
        PlacementInternship.countDocuments(),
        PlacementApplication.countDocuments(),
        PlacementOffer.countDocuments(),
        PlacementDrive.countDocuments(),
        PlacementVisit.countDocuments(),
        PlacementTransportRequest.countDocuments(),
        PlacementResume.countDocuments(),
        Notification.countDocuments({ source: 'placement' }),
        countActiveStudents()
    ]);

    const [openRecruitments, openInternships, pendingApplications, shortlistedCount, selectedCount, rejectedCount] = await Promise.all([
        PlacementRecruitment.countDocuments({ status: 'Open' }),
        PlacementInternship.countDocuments({ status: 'Open' }),
        PlacementApplication.countDocuments({ status: 'Applied' }),
        PlacementApplication.countDocuments({ status: 'Shortlisted' }),
        PlacementApplication.countDocuments({ status: 'Selected' }),
        PlacementApplication.countDocuments({ status: 'Rejected' })
    ]);

    const [pendingOffers, acceptedOffers] = await Promise.all([
        PlacementOffer.countDocuments({ status: { $in: ['Pending', 'Offered'] } }),
        PlacementOffer.countDocuments({ status: 'Accepted' })
    ]);

    const placedRows = await PlacementOffer.find({ status: 'Accepted' }).distinct('student');

    res.json({
        totalCompanies: companies,
        totalRecruitments: recruitments,
        openRecruitments,
        totalInternships: internships,
        openInternships,
        totalApplications: applications,
        applicationsByStatus: {
            Applied: pendingApplications,
            Shortlisted: shortlistedCount,
            Selected: selectedCount,
            Rejected: rejectedCount
        },
        totalOffers: offers,
        pendingOffers,
        placedStudents: placedRows.length,
        acceptedOffers,
        totalDrives: drives,
        totalVisits: visits,
        pendingTransportRequests: transportRequests,
        totalResumes: resumes,
        totalAnnouncements: announcements,
        totalStudents: active.total,
        eligibleStudents: active.eligible
    });
});

const getStats = asyncHandler(async (req, res) => {
    const { department, semester, academicYear } = req.query;

    // Student filter cohort
    const studentQuery = { role: 'student', studentStatus: 'Active' };
    if (department) studentQuery.department = department;
    if (semester) studentQuery.semester = Number(semester);
    if (academicYear) {
        studentQuery.$or = [
            { academicYear: academicYear },
            { year: Number(academicYear) || academicYear },
            { admissionYear: Number(academicYear) || academicYear }
        ];
    }

    const [
        matchingStudents,
        allActiveStudents,
        totalCompanies,
        totalRecruitments,
        totalInternships,
        totalDrives,
        totalVisits,
        totalResumes,
        totalAnnouncements
    ] = await Promise.all([
        User.find(studentQuery).select('_id name department semester course academicYear year').lean(),
        User.find({ role: 'student', studentStatus: 'Active' }).select('_id department semester academicYear year').lean(),
        PlacementCompany.countDocuments(),
        PlacementRecruitment.countDocuments(),
        PlacementInternship.countDocuments(),
        PlacementDrive.countDocuments(),
        PlacementVisit.countDocuments(),
        PlacementResume.countDocuments(),
        Notification.countDocuments({ source: 'placement' })
    ]);

    const matchingStudentIds = matchingStudents.map(s => s._id);
    const matchingStudentIdStrs = new Set(matchingStudentIds.map(id => String(id)));

    // Calculate eligibility for matching students
    let eligibleStudentsCount = 0;
    const studentEligibilityMap = new Map();
    for (const s of matchingStudents) {
        const perf = await computeStudentPerformance(s._id);
        const isEligible = Boolean(perf.hasResults && perf.backlogs === 0);
        studentEligibilityMap.set(String(s._id), isEligible);
        if (isEligible) eligibleStudentsCount += 1;
    }

    // Determine query scope for applications and offers
    const isFiltered = Boolean(department || semester || academicYear);
    const appQuery = isFiltered ? { student: { $in: matchingStudentIds } } : {};
    const offerQuery = isFiltered ? { student: { $in: matchingStudentIds } } : {};

    const [allApps, allOffers] = await Promise.all([
        PlacementApplication.find(appQuery)
            .sort({ createdAt: -1 })
            .populate('student', 'name enrollmentNo department semester')
            .populate('company', 'name')
            .lean(),
        PlacementOffer.find(offerQuery)
            .populate('student', 'name enrollmentNo department')
            .populate('company', 'name')
            .lean()
    ]);

    // Application status counts
    const applicationsByStatus = { Applied: 0, Shortlisted: 0, Selected: 0, Rejected: 0, Withdrawn: 0 };
    for (const app of allApps) {
        if (applicationsByStatus[app.status] !== undefined) {
            applicationsByStatus[app.status] += 1;
        }
    }

    // Offers status counts
    const offersByStatus = { Pending: 0, Offered: 0, Accepted: 0, Declined: 0 };
    for (const off of allOffers) {
        if (offersByStatus[off.status] !== undefined) {
            offersByStatus[off.status] += 1;
        }
    }

    // Placed students (distinct students with Accepted offers)
    const placedStudentIds = new Set(
        allOffers
            .filter(o => o.status === 'Accepted')
            .map(o => String(o.student?._id || o.student))
    );
    const placedStudentsCount = placedStudentIds.size;

    // Placement Rate: placed / eligible * 100
    const placementRate = eligibleStudentsCount > 0
        ? Math.round((placedStudentsCount / eligibleStudentsCount) * 1000) / 10
        : 0;

    // Acceptance Rate: accepted / totalOffers * 100
    const acceptedOffersCount = offersByStatus.Accepted || 0;
    const acceptanceRate = allOffers.length > 0
        ? Math.round((acceptedOffersCount / allOffers.length) * 1000) / 10
        : 0;

    // Application Funnel progression
    const applicationFunnel = {
        applied: allApps.length,
        shortlisted: allApps.filter(a => ['Shortlisted', 'Selected'].includes(a.status)).length,
        selected: allApps.filter(a => a.status === 'Selected').length,
        offered: allOffers.length,
        accepted: acceptedOffersCount
    };

    // Package stats
    const offerPackages = allOffers.map(o => Number(o.packageLPA)).filter(p => !isNaN(p) && p > 0);
    if (offerPackages.length === 0) {
        const recs = await PlacementRecruitment.find().select('packageLPA').lean();
        recs.forEach(r => {
            const p = Number(r.packageLPA);
            if (!isNaN(p) && p > 0) offerPackages.push(p);
        });
    }
    offerPackages.sort((a, b) => a - b);
    const highestPackage = offerPackages.length ? Math.max(...offerPackages) : 0;
    const averagePackage = offerPackages.length
        ? Math.round((offerPackages.reduce((a, b) => a + b, 0) / offerPackages.length) * 10) / 10
        : 0;
    const medianPackage = offerPackages.length
        ? (offerPackages.length % 2 === 0
            ? Math.round(((offerPackages[offerPackages.length / 2 - 1] + offerPackages[offerPackages.length / 2]) / 2) * 10) / 10
            : offerPackages[Math.floor(offerPackages.length / 2)])
        : 0;

    // Top Recruiting Companies
    const allCompanies = await PlacementCompany.find().select('_id name location').lean();
    const companyMap = new Map();
    for (const c of allCompanies) {
        companyMap.set(String(c._id), {
            _id: c._id,
            name: c.name,
            location: c.location || '',
            applicationsCount: 0,
            offersCount: 0,
            placementsCount: 0,
            highestPackage: 0
        });
    }
    for (const app of allApps) {
        const cId = String(app.company?._id || app.company);
        if (companyMap.has(cId)) {
            companyMap.get(cId).applicationsCount += 1;
        }
    }
    for (const off of allOffers) {
        const cId = String(off.company?._id || off.company);
        if (companyMap.has(cId)) {
            const item = companyMap.get(cId);
            item.offersCount += 1;
            if (off.status === 'Accepted') item.placementsCount += 1;
            if (off.packageLPA > item.highestPackage) item.highestPackage = off.packageLPA;
        }
    }
    const topCompanies = Array.from(companyMap.values())
        .sort((a, b) => (b.placementsCount - a.placementsCount) || (b.offersCount - a.offersCount) || (b.applicationsCount - a.applicationsCount))
        .slice(0, 8);

    // Department-wise breakdown
    const deptMap = new Map();
    for (const s of matchingStudents) {
        const d = s.department || 'General';
        if (!deptMap.has(d)) {
            deptMap.set(d, { department: d, totalStudents: 0, eligible: 0, applications: 0, placed: 0, placementRate: 0 });
        }
        const item = deptMap.get(d);
        item.totalStudents += 1;
        if (studentEligibilityMap.get(String(s._id))) {
            item.eligible += 1;
        }
    }
    for (const app of allApps) {
        const d = app.student?.department || 'General';
        if (deptMap.has(d)) deptMap.get(d).applications += 1;
    }
    for (const off of allOffers) {
        if (off.status === 'Accepted') {
            const d = off.student?.department || 'General';
            if (deptMap.has(d)) deptMap.get(d).placed += 1;
        }
    }
    for (const item of deptMap.values()) {
        item.placementRate = item.eligible > 0
            ? Math.round((item.placed / item.eligible) * 1000) / 10
            : 0;
    }
    const departmentBreakdown = Array.from(deptMap.values()).sort((a, b) => b.eligible - a.eligible);

    // Upcoming Drives & Visits
    const [upcomingDrives, upcomingVisits] = await Promise.all([
        PlacementDrive.find({ status: 'Scheduled', driveDate: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) } })
            .sort({ driveDate: 1 })
            .limit(6)
            .populate('company', 'name')
            .lean(),
        PlacementVisit.find({ status: { $in: ['Proposed', 'Confirmed'] }, visitDate: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) } })
            .sort({ visitDate: 1 })
            .limit(6)
            .populate('company', 'name')
            .lean()
    ]);

    // Available filter options
    const filterOptions = {
        departments: [...new Set(allActiveStudents.map(s => s.department).filter(Boolean))].sort(),
        semesters: [...new Set(allActiveStudents.map(s => s.semester).filter(Boolean))].sort((a, b) => a - b),
        academicYears: [...new Set(allActiveStudents.map(s => s.academicYear || s.year).filter(Boolean))].sort()
    };

    res.json({
        totalCompanies,
        totalRecruitments,
        totalInternships,
        totalApplications: allApps.length,
        applicationsByStatus,
        applicationFunnel,
        totalOffers: allOffers.length,
        offersByStatus,
        pendingOffers: (offersByStatus.Pending || 0) + (offersByStatus.Offered || 0),
        acceptedOffers: acceptedOffersCount,
        acceptanceRate,
        placedStudents: placedStudentsCount,
        placementRate,
        packageStats: {
            highest: highestPackage,
            average: averagePackage,
            median: medianPackage
        },
        topCompanies,
        departmentBreakdown,
        totalDrives,
        totalVisits,
        totalResumes,
        totalAnnouncements,
        totalStudents: matchingStudents.length,
        eligibleStudents: eligibleStudentsCount,
        upcomingDrives,
        upcomingVisits,
        recentApplications: allApps.slice(0, 6),
        filterOptions
    });
});

// -------------------------------------------------------------- companies ----

const getCompanies = asyncHandler(async (req, res) => {
    const search = req.query.search || '';
    const query = search
        ? { name: { $regex: escapeRegex(search), $options: 'i' } }
        : {};
    const companies = await PlacementCompany.find(query).sort({ createdAt: -1 });
    res.json(companies);
});

const getCompanyById = asyncHandler(async (req, res) => {
    const company = await PlacementCompany.findById(req.params.id);
    if (!company) return notFound(res, 'Company not found');
    res.json(company);
});

const createCompany = asyncHandler(async (req, res) => {
    const { name } = req.body;
    if (!name) return badRequest(res, 'Please provide a company name');
    const company = await PlacementCompany.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json(company);
});

const updateCompany = asyncHandler(async (req, res) => {
    const company = await PlacementCompany.findById(req.params.id);
    if (!company) return notFound(res, 'Company not found');
    Object.keys(req.body).forEach((key) => {
        if (key !== '_id' && key !== 'createdBy') company[key] = req.body[key];
    });
    await company.save();
    res.json(company);
});

const deleteCompany = asyncHandler(async (req, res) => {
    const company = await PlacementCompany.findById(req.params.id);
    if (!company) return notFound(res, 'Company not found');
    const linked = await PlacementRecruitment.countDocuments({ company: company._id }) +
        await PlacementInternship.countDocuments({ company: company._id }) +
        await PlacementDrive.countDocuments({ company: company._id }) +
        await PlacementVisit.countDocuments({ company: company._id });
    if (linked > 0) return badRequest(res, 'This company is referenced by placement records and cannot be deleted');
    await company.deleteOne();
    res.json({ message: 'Company removed' });
});

// ------------------------------------------------------------ recruitments ----

const getRecruitments = asyncHandler(async (req, res) => {
    const recruitments = await PlacementRecruitment.find()
        .sort({ createdAt: -1 })
        .populate('company', 'name industry location website');
    res.json(recruitments);
});

const createRecruitment = asyncHandler(async (req, res) => {
    const { company, roleTitle } = req.body;
    if (!company || !isObjectId(company)) return badRequest(res, 'Please provide a valid company');
    if (!roleTitle) return badRequest(res, 'Please provide a role title');
    const exists = await PlacementCompany.findById(company).lean();
    if (!exists) return badRequest(res, 'Company does not exist');
    const recruitment = await PlacementRecruitment.create({ ...req.body, category: req.body.category || 'Placement', createdBy: req.user._id });
    res.status(201).json(recruitment);
});

const updateRecruitment = asyncHandler(async (req, res) => {
    const recruitment = await PlacementRecruitment.findById(req.params.id);
    if (!recruitment) return notFound(res, 'Recruitment not found');
    Object.keys(req.body).forEach((key) => {
        if (key !== '_id' && key !== 'createdBy') recruitment[key] = req.body[key];
    });
    await recruitment.save();
    res.json(recruitment);
});

const deleteRecruitment = asyncHandler(async (req, res) => {
    const recruitment = await PlacementRecruitment.findById(req.params.id);
    if (!recruitment) return notFound(res, 'Recruitment not found');
    const applications = await PlacementApplication.countDocuments({ recruitment: recruitment._id });
    if (applications > 0) return badRequest(res, 'Applications exist for this recruitment and it cannot be deleted');
    await recruitment.deleteOne();
    res.json({ message: 'Recruitment removed' });
});

// ------------------------------------------------------------- internships ----

const getInternships = asyncHandler(async (req, res) => {
    const internships = await PlacementInternship.find()
        .sort({ createdAt: -1 })
        .populate('company', 'name industry location website');
    res.json(internships);
});

const createInternship = asyncHandler(async (req, res) => {
    const { company, internTitle } = req.body;
    if (!company || !isObjectId(company)) return badRequest(res, 'Please provide a valid company');
    if (!internTitle) return badRequest(res, 'Please provide an internship title');
    const exists = await PlacementCompany.findById(company).lean();
    if (!exists) return badRequest(res, 'Company does not exist');
    const internship = await PlacementInternship.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json(internship);
});

const updateInternship = asyncHandler(async (req, res) => {
    const internship = await PlacementInternship.findById(req.params.id);
    if (!internship) return notFound(res, 'Internship not found');
    Object.keys(req.body).forEach((key) => {
        if (key !== '_id' && key !== 'createdBy') internship[key] = req.body[key];
    });
    await internship.save();
    res.json(internship);
});

const deleteInternship = asyncHandler(async (req, res) => {
    const internship = await PlacementInternship.findById(req.params.id);
    if (!internship) return notFound(res, 'Internship not found');
    const applications = await PlacementApplication.countDocuments({ internship: internship._id });
    if (applications > 0) return badRequest(res, 'Applications exist for this internship and it cannot be deleted');
    await internship.deleteOne();
    res.json({ message: 'Internship removed' });
});

// ------------------------------------------------------------ applications ----

const getApplications = asyncHandler(async (req, res) => {
    const { status, postingType, search } = req.query;
    const query = {};
    if (status) query.status = status;
    if (postingType) query.postingType = postingType;
    if (search) {
        const students = await User.find({
            role: 'student',
            $or: studentSearchOr(search)
        }).select('_id').lean();
        query.student = { $in: students.map(s => s._id) };
    }

    const applications = await PlacementApplication.find(query)
        .sort({ createdAt: -1 })
        .populate('student', studentIdentityFields)
        .populate('company', 'name')
        .populate('recruitment', 'roleTitle packageLPA jobLocation applicationDeadline')
        .populate('internship', 'internTitle stipend durationMonths department applicationDeadline')
        .populate('reviewedBy', 'name');
    res.json(applications);
});

const updateApplicationStatus = asyncHandler(async (req, res) => {
    const application = await PlacementApplication.findById(req.params.id);
    if (!application) return notFound(res, 'Application not found');
    const { status, notes } = req.body;
    if (!status) return badRequest(res, 'Please provide a status');
    if (!application.schema.path('status').enumValues.includes(status)) return badRequest(res, `Status must be one of ${application.schema.path('status').enumValues.join(', ')}`);
    application.status = status;
    if (notes !== undefined) application.notes = notes;
    application.reviewedBy = req.user._id;
    application.reviewedAt = new Date();
    await application.save();
    res.json(application);
});

const createOffer = asyncHandler(async (req, res) => {
    const { student, company, application, role, type, packageLPA, stipend, status, notes } = req.body;
    if (!student || !isObjectId(student)) return badRequest(res, 'Please provide a valid student');
    if (!company || !isObjectId(company)) return badRequest(res, 'Please provide a valid company');
    const studentDoc = await User.findById(student).lean();
    if (!studentDoc) return badRequest(res, 'Student does not exist');
    const offer = await PlacementOffer.create({
        student,
        company,
        application: application || undefined,
        role: role || 'Placement Officer Offer',
        type: type || 'Placement',
        packageLPA: packageLPA || 0,
        stipend: stipend || 0,
        status: status || 'Pending',
        notes: notes || '',
        offeredBy: req.user._id
    });

    await Notification.create({
        title: 'Placement offer released',
        message: `${studentDoc.name} has been offered a placement / internship opportunity. Please review your offers.`,
        targetRole: 'student',
        targetUser: student,
        source: 'placement',
        createdBy: req.user._id
    });

    res.status(201).json(offer);
});

const getOffers = asyncHandler(async (req, res) => {
    const offers = await PlacementOffer.find()
        .sort({ createdAt: -1 })
        .populate('student', studentIdentityFields)
        .populate('company', 'name')
        .populate('application', 'postingType')
        .populate('offeredBy', 'name');
    res.json(offers);
});

const updateOffer = asyncHandler(async (req, res) => {
    const offer = await PlacementOffer.findById(req.params.id);
    if (!offer) return notFound(res, 'Offer not found');
    Object.keys(req.body).forEach((key) => {
        if (key !== '_id') offer[key] = req.body[key];
    });
    await offer.save();
    res.json(offer);
});

// ------------------------------------------------------------------ drives ----

const getDrives = asyncHandler(async (req, res) => {
    const drives = await PlacementDrive.find()
        .sort({ driveDate: -1 })
        .populate('company', 'name industry location')
        .populate('room', 'roomNumber capacity building');
    res.json(drives);
});

const createDrive = asyncHandler(async (req, res) => {
    const { company, title, driveDate } = req.body;
    if (!company || !isObjectId(company)) return badRequest(res, 'Please provide a valid company');
    if (!title) return badRequest(res, 'Please provide a drive title');
    if (!driveDate) return badRequest(res, 'Please provide a drive date');
    const conflict = await assertDriveNoConflict(req.body);
    if (conflict) return badRequest(res, conflict);
    const drive = await PlacementDrive.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json(drive);
});

const updateDrive = asyncHandler(async (req, res) => {
    const drive = await PlacementDrive.findById(req.params.id);
    if (!drive) return notFound(res, 'Drive not found');
    const conflict = await assertDriveNoConflict(req.body, drive._id);
    if (conflict) return badRequest(res, conflict);
    Object.keys(req.body).forEach((key) => {
        if (key !== '_id' && key !== 'createdBy') drive[key] = req.body[key];
    });
    await drive.save();
    res.json(drive);
});

const deleteDrive = asyncHandler(async (req, res) => {
    const drive = await PlacementDrive.findById(req.params.id);
    if (!drive) return notFound(res, 'Drive not found');
    await drive.deleteOne();
    res.json({ message: 'Drive removed' });
});

// ------------------------------------------------------------------ venues ----

const getVenues = asyncHandler(async (req, res) => {
    const rooms = await Room.find({ status: 'Active' }).populate('building', 'name').select('roomNumber capacity roomType department building').lean();
    const blocked = await PlacementDrive.find().select('venue driveDate startTime endTime status').lean();
    const examBlocked = await ExamSchedule.find({ status: { $ne: 'cancelled' } }).select('venue examDate startTime endTime subject').lean();
    const visitBlocked = await PlacementVisit.find().select('venue visitDate startTime endTime status').lean();
    res.json({
        rooms: rooms.map(r => ({ _id: r._id, label: `${r.roomNumber}${r.building && r.building.name ? ` (${r.building.name})` : ''}${r.capacity ? ` — ${r.capacity} seats` : ''}` })),
        blocked: [
            ...blocked.map(b => ({ venue: b.venue, date: b.driveDate, startTime: b.startTime, endTime: b.endTime, reason: `Placement drive${b.status ? ` (${b.status})` : ''}` })),
            ...examBlocked.map(b => ({ venue: b.venue, date: b.examDate, startTime: b.startTime, endTime: b.endTime, reason: `Examination (${b.subject})` })),
            ...visitBlocked.map(v => ({ venue: v.venue, date: v.visitDate, startTime: v.startTime, endTime: v.endTime, reason: `Company visit${v.status ? ` (${v.status})` : ''}` }))
        ].filter(b => b.venue && b.date)
    });
});

// ------------------------------------------------------------------ visits ----

const getVisits = asyncHandler(async (req, res) => {
    const visits = await PlacementVisit.find()
        .sort({ visitDate: -1 })
        .populate('company', 'name industry location website contactPerson hr')
        .populate('room', 'roomNumber capacity');
    res.json(visits);
});

const createVisit = asyncHandler(async (req, res) => {
    const { company, visitDate } = req.body;
    if (!company || !isObjectId(company)) return badRequest(res, 'Please provide a valid company');
    if (!visitDate) return badRequest(res, 'Please provide a visit date');
    const conflict = await assertVisitNoConflict(req.body);
    if (conflict) return badRequest(res, conflict);
    const visit = await PlacementVisit.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json(visit);
});

const updateVisit = asyncHandler(async (req, res) => {
    const visit = await PlacementVisit.findById(req.params.id);
    if (!visit) return notFound(res, 'Visit not found');
    const conflict = await assertVisitNoConflict(req.body, visit._id);
    if (conflict) return badRequest(res, conflict);
    Object.keys(req.body).forEach((key) => {
        if (key !== '_id' && key !== 'createdBy') visit[key] = req.body[key];
    });
    await visit.save();
    res.json(visit);
});

const deleteVisit = asyncHandler(async (req, res) => {
    const visit = await PlacementVisit.findById(req.params.id);
    if (!visit) return notFound(res, 'Visit not found');
    const trs = await PlacementTransportRequest.countDocuments({ visit: visit._id });
    if (trs > 0) {
        await PlacementTransportRequest.deleteMany({ visit: visit._id });
    }
    await visit.deleteOne();
    res.json({ message: 'Visit removed' });
});

// ------------------------------------------------------ company visit transport --

const createVisitTransportRequest = asyncHandler(async (req, res) => {
    const visit = await PlacementVisit.findById(req.params.id).populate('company', 'name').lean();
    if (!visit) return notFound(res, 'Visit not found');

    const existing = await PlacementTransportRequest.findOne({ visit: visit._id, status: { $ne: 'Cancelled' } }).lean();
    if (existing) return badRequest(res, 'A transport request already exists for this visit');

    const {
        pickupLocation,
        dropLocation,
        requiredSeating,
        preferredVehicleType,
        approximateArrivalTime,
        approximateDepartureTime,
        driverPhone,
        notes
    } = req.body;

    const transportRequest = await PlacementTransportRequest.create({
        visit: visit._id,
        pickupLocation: pickupLocation || 'Campus Main Gate',
        dropLocation: dropLocation || '',
        requiredSeating: requiredSeating || 10,
        preferredVehicleType: preferredVehicleType || 'Bus',
        approximateArrivalTime: approximateArrivalTime || visit.startTime || '',
        approximateDepartureTime: approximateDepartureTime || '',
        driverPhone: driverPhone || '',
        notes: notes || '',
        requestedBy: req.user._id
    });

    await notifyTransportManager({
        title: 'Transport request from Placement',
        message: `Whether for ${visit.company ? visit.company.name : 'a company'} visit on ${new Date(visit.visitDate).toLocaleDateString()}, a ${transportRequest.preferredVehicleType} with "${transportRequest.requiredSeating}" seats is requested (${
            transportRequest.pickupLocation || 'Campus Main Gate'
        }, ${transportRequest.approximateArrivalTime || 'TBD'}).`,
        actor: req.user._id
    });

    res.status(201).json(transportRequest);
});

const getVisitTransportRequest = asyncHandler(async (req, res) => {
    const request = await PlacementTransportRequest.findOne({ visit: req.params.id })
        .populate({ path: 'visit', select: 'visitDate startTime endTime venue company', populate: { path: 'company', select: 'name' } })
        .populate('vehicle', 'registrationNumber modelName seatingCapacity')
        .populate('driver', 'name phone');
    if (!request) return notFound(res, 'Transport request not found');
    res.json(request);
});

const getTransportRequests = asyncHandler(async (req, res) => {
    const requests = await PlacementTransportRequest.find()
        .sort({ createdAt: -1 })
        .populate({ path: 'visit', select: 'visitDate startTime venue company status', populate: { path: 'company', select: 'name' } })
        .populate('requestedBy', 'name')
        .populate('vehicle', 'registrationNumber modelName seatingCapacity')
        .populate('driver', 'name phone')
        .populate('reviewedBy', 'name');
    res.json(requests);
});

// Generated for the Transport Manager to review requests from the placement office.
const getTransportManagerRequests = getTransportRequests;

const updateTransportRequestStatus = asyncHandler(async (req, res) => {
    const request = await PlacementTransportRequest.findById(req.params.id).populate('visit').lean();
    if (!request) return notFound(res, 'Transport request not found');

    const { status, vehicleId, driverId, assignedVehicleNumber, assignedDriver, driverPhone, notes } = req.body;
    if (!status) return badRequest(res, 'Please provide a status');
    if (!['Approved', 'Rejected', 'Cancelled'].includes(status)) return badRequest(res, 'Status must be Approved, Rejected or Cancelled');

    const update = { status, reviewedBy: req.user._id, reviewedAt: new Date() };
    if (notes !== undefined) update.notes = notes;

    let vehicle = null;
    let driver = null;
    if (vehicleId) {
        if (!isObjectId(vehicleId)) return badRequest(res, 'Invalid vehicle id');
        vehicle = await TransportVehicle.findById(vehicleId).lean();
        if (!vehicle) return badRequest(res, 'Vehicle not found');
        if (status === 'Approved') {
            update.vehicle = vehicle._id;
            update.assignedVehicleNumber = vehicle.registrationNumber || assignedVehicleNumber || '';
        }
    }
    if (driverId) {
        if (!isObjectId(driverId)) return badRequest(res, 'Invalid driver id');
        driver = await TransportDriver.findById(driverId).lean();
        if (!driver) return badRequest(res, 'Driver not found');
        if (status === 'Approved') {
            update.driver = driver._id;
            update.assignedDriver = driver.name || assignedDriver || '';
            update.driverPhone = driver.phone || driverPhone || '';
        }
    }
    if (assignedVehicleNumber) update.assignedVehicleNumber = assignedVehicleNumber;
    if (assignedDriver) update.assignedDriver = assignedDriver;

    const updated = await PlacementTransportRequest.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });

    const PO = await User.findOne({ role: 'staff', staffPosition: 'Placement Officer' }).select('_id name').lean();
    if (PO) {
        await notifyPlacementOfficer({
            title: `Transport request ${status}`,
            message: `The transport request for the ${request.visit && request.visit.venue ? `${request.visit.venue} ` : ''}visit has been ${status.toLowerCase()}${
                status === 'Approved' ? ` and assigned ${update.assignedVehicleNumber || 'a vehicle'}` : ''
            }.`,
            actor: req.user._id
        });
    }

    res.json(updated);
});

// ------------------------------------------------------------------ resumes ----

const getResumes = asyncHandler(async (req, res) => {
    const search = req.query.search || '';
    const query = {};
    if (search) {
        const students = await User.find({
            role: 'student',
            $or: [
                { name: { $regex: escapeRegex(search), $options: 'i' } },
                { enrollmentNo: { $regex: escapeRegex(search), $options: 'i' } }
            ]
        }).select('_id').lean();
        query.student = { $in: students.map(s => s._id) };
    }
    const resumes = await PlacementResume.find(query)
        .sort({ createdAt: -1 })
        .populate('student', studentIdentityFields);
    res.json(resumes);
});

const updateResume = asyncHandler(async (req, res) => {
    const resume = await PlacementResume.findById(req.params.id);
    if (!resume) return notFound(res, 'Resume not found');
    if (req.body.skills !== undefined) resume.skills = Array.isArray(req.body.skills) ? req.body.skills : [];
    if (req.body.headline !== undefined) resume.headline = req.body.headline;
    resume.uploadedBy = req.user._id;
    await resume.save();
    res.json(resume);
});

const deleteResume = asyncHandler(async (req, res) => {
    const resume = await PlacementResume.findById(req.params.id);
    if (!resume) return notFound(res, 'Resume not found');
    await resume.deleteOne();
    res.json({ message: 'Resume removed' });
});

// --------------------------------------------------------------- eligibility --

const getEligibilityStudents = asyncHandler(async (req, res) => {
    const search = req.query.search || '';
    const query = { role: 'student', studentStatus: 'Active' };
    if (search) {
        query.$or = studentSearchOr(search);
    }
    const students = await User.find(query)
        .select(studentIdentityFields)
        .sort({ name: 1 })
        .limit(300)
        .lean();

    const into = [];
    for (const student of students) {
        const perf = await computeStudentPerformance(student._id);
        into.push({ ...student, performance: perf });
    }
    res.json(into);
});

const evaluateEligibilitySet = asyncHandler(async (req, res) => {
    const { studentIds, criteria } = req.body;
    if (!Array.isArray(studentIds) || studentIds.length === 0) return badRequest(res, 'Please provide at least one student');
    if (!criteria || typeof criteria !== 'object') return badRequest(res, 'Please provide eligibility criteria');

    const results = [];
    for (const id of studentIds) {
        if (!isObjectId(id)) continue;
        const student = await User.findById(id).select(studentIdentityFields).lean();
        if (!student) continue;
        const perf = await computeStudentPerformance(id);
        const evaluation = evaluateEligibility(perf, criteria);
        results.push({ ...student, performance: perf, eligibility: evaluation });
    }
    res.json(results);
});

// -------------------------------------------------------------- announcements --

const getAnnouncements = asyncHandler(async (req, res) => {
    const notifications = await Notification.find({ source: 'placement' })
        .sort({ createdAt: -1 })
        .limit(300)
        .populate('createdBy', 'name')
        .lean();
    res.json(notifications);
});

const createAnnouncement = asyncHandler(async (req, res) => {
    const { title, message, audience, audienceValue } = req.body;
    if (!title || !message) return badRequest(res, 'Please provide a title and message');
    const aud = audience || 'all';
    if (!ANNOUNCEMENT_AUDIENCES.includes(aud)) return badRequest(res, 'Invalid audience');

    const base = { title, message, source: 'placement', createdBy: req.user._id };

    if (aud === 'all') {
        const notification = await Notification.create({ ...base, targetRole: 'student' });
        return res.status(201).json({ notification, count: 1, message: 'Announcement published to all students' });
    }

    if (aud === 'department' || aud === 'division') {
        if (!audienceValue) return badRequest(res, `Please provide the target ${aud}`);
        const notification = await Notification.create({
            ...base,
            targetRole: 'student',
            targetDepartment: aud === 'department' ? audienceValue : undefined,
            targetDivision: aud === 'division' ? audienceValue : undefined
        });
        return res.status(201).json({ notification, count: 1, message: `Announcement published to students of that ${aud}` });
    }

    let ids = [];
    if (aud === 'eligible') ids = await eligibleStudentIds();
    else if (aud === 'participating') ids = await participatingStudentIds();
    else if (aud === 'applicants') ids = await applicantStudentIds();
    else if (aud === 'selected') ids = await selectedStudentIds();

    if (ids.length === 0) return badRequest(res, `No students match the "${aud}" audience`);
    const uniq = [...new Set(ids)];
    const created = await Notification.insertMany(uniq.map(id => ({ ...base, targetRole: 'student', targetUser: id })));
    res.status(201).json({ count: created.length, message: `Announcement published to ${created.length} students` });
});

const deleteAnnouncement = asyncHandler(async (req, res) => {
    const notification = await Notification.findById(req.params.id);
    if (!notification) return notFound(res, 'Announcement not found');
    if (notification.source !== 'placement') return badRequest(res, 'This notification is not a placement announcement');
    await notification.deleteOne();
    res.json({ message: 'Announcement removed' });
});

// ----------------------------------------------------------- student self-service

const getOpportunities = asyncHandler(async (req, res) => {
    const now = new Date();
    const query = { status: 'Open', $or: [{ applicationDeadline: { $gte: now } }, { applicationDeadline: { $exists: false } }] };

    const [recruitments, internships, myAppsRaw, myApplications, myResume, myOffers] = await Promise.all([
        PlacementRecruitment.find(query)
            .sort({ createdAt: -1 })
            .populate('company', 'name industry location website')
            .lean(),
        PlacementInternship.find(query)
            .sort({ createdAt: -1 })
            .populate('company', 'name industry location website')
            .lean(),
        PlacementApplication.find({ student: req.user._id }).select('postingType recruitment internship').lean(),
        PlacementApplication.find({ student: req.user._id })
            .sort({ createdAt: -1 })
            .select('postingType recruitment internship status company')
            .populate('recruitment', 'roleTitle packageLPA jobLocation status')
            .populate('internship', 'internTitle stipend durationMonths department status')
            .populate('company', 'name')
            .lean(),
        PlacementResume.findOne({ student: req.user._id }).lean(),
        PlacementOffer.find({ student: req.user._id }).populate('company', 'name').lean()
    ]);

    const appliedSet = new Set(myAppsRaw.map(a => `${a.postingType}:${a.recruitment || a.internship}`));

    const perf = await computeStudentPerformance(req.user._id);

    const processed = async (list, type, idField, titleField) => {
        const out = [];
        for (const item of list) {
            const evaluation = evaluateEligibility(perf, item.eligibilityCriteria || {});
            out.push({
                ...item,
                type,
                applied: appliedSet.has(`${type}:${item._id}`),
                eligible: evaluation.eligible,
                eligibilityReasons: evaluation.reasons
            });
        }
        return out;
    };

    res.json({
        performance: perf,
        recruitments: await processed(recruitments, 'recruitment', '_id', 'roleTitle'),
        internships: await processed(internships, 'internship', '_id', 'internTitle'),
        myApplications,
        myResume,
        myOffers
    });
});

const getMyApplications = asyncHandler(async (req, res) => {
    const applications = await PlacementApplication.find({ student: req.user._id })
        .sort({ createdAt: -1 })
        .populate('company', 'name')
        .populate('recruitment', 'roleTitle packageLPA jobLocation status')
        .populate('internship', 'internTitle stipend durationMonths department status');
    res.json(applications);
});

const applyToPlacement = asyncHandler(async (req, res) => {
    const { postingType, postingId } = req.body;
    if (!['recruitment', 'internship'].includes(postingType)) return badRequest(res, 'Invalid posting type');
    if (!postingId || !isObjectId(postingId)) return badRequest(res, 'Invalid posting');

    let posting;
    if (postingType === 'recruitment') {
        posting = await PlacementRecruitment.findById(postingId).populate('company', 'name').lean();
    } else {
        posting = await PlacementInternship.findById(postingId).populate('company', 'name').lean();
    }
    if (!posting) return notFound(res, 'Opportunity not found');
    if (posting.status !== 'Open') return badRequest(res, 'This opportunity is no longer open');
    if (posting.applicationDeadline && new Date(posting.applicationDeadline) < new Date()) {
        return badRequest(res, 'The application deadline has passed');
    }

    const existing = await PlacementApplication.findOne({
        student: req.user._id,
        [postingType]: postingId
    }).lean();
    if (existing) return badRequest(res, 'You have already applied for this opportunity');

    const perf = await computeStudentPerformance(req.user._id);
    const evaluation = evaluateEligibility(perf, posting.eligibilityCriteria || {});
    if (!evaluation.eligible) {
        return badRequest(res, evaluation.reasons[0] || 'You do not meet the eligibility criteria for this opportunity');
    }

    const application = await PlacementApplication.create({
        student: req.user._id,
        company: posting.company._id,
        postingType,
        recruitment: postingType === 'recruitment' ? postingId : null,
        internship: postingType === 'internship' ? postingId : null,
        status: 'Applied'
    });

    const PO = await User.findOne({ role: 'staff', staffPosition: 'Placement Officer' }).select('_id').lean();
    if (PO) {
        await notifyPlacementOfficer({
            title: 'New placement application',
            message: `${req.user.name} (${req.user.enrollmentNo || req.user.rollNumber || ''}) applied for ${postingType === 'recruitment' ? posting.roleTitle : posting.internTitle} at ${posting.company.name}.`,
            actor: req.user._id
        });
    }

    res.status(201).json(application);
});

const getMyOverview = asyncHandler(async (req, res) => {
    const [applications, offers] = await Promise.all([
        PlacementApplication.find({ student: req.user._id })
            .populate('company', 'name')
            .populate('recruitment', 'roleTitle packageLPA')
            .populate('internship', 'internTitle stipend durationMonths')
            .sort({ createdAt: -1 }),
        PlacementOffer.find({ student: req.user._id })
            .populate('company', 'name')
            .sort({ createdAt: -1 })
    ]);
    const resume = await PlacementResume.findOne({ student: req.user._id });
    res.json({ applications, offers, resume });
});

const uploadStudentResume = asyncHandler(async (req, res) => {
    const { skills, headline } = req.body;
    if (!req.file) return badRequest(res, 'Please upload a resume file');

    const existing = await PlacementResume.findOne({ student: req.user._id });
    const payload = {
        student: req.user._id,
        fileName: req.file.originalname,
        fileUrl: `/uploads/${req.file.filename}`,
        fileSize: req.file.size || 0,
        fileType: req.file.mimetype || '',
        skills: skills ? (Array.isArray(skills) ? skills : skills.split(',').map(s => s.trim()).filter(Boolean)) : [],
        headline: headline || '',
        uploadedBy: req.user._id
    };

    const resume = existing
        ? await PlacementResume.findByIdAndUpdate(existing._id, payload, { new: true })
        : await PlacementResume.create(payload);

    const PO = await User.findOne({ role: 'staff', staffPosition: 'Placement Officer' }).select('_id').lean();
    if (PO) {
        await notifyPlacementOfficer({
            title: 'Resume uploaded',
            message: `${req.user.name} (${req.user.enrollmentNo || ''}) uploaded a resume to the placement database.`,
            actor: req.user._id
        });
    }

    res.status(201).json(resume);
});

const getMyResume = asyncHandler(async (req, res) => {
    const resume = await PlacementResume.findOne({ student: req.user._id });
    if (!resume) return res.status(404).json({ message: 'No resume uploaded yet' });
    res.json(resume);
});

const deleteMyResume = asyncHandler(async (req, res) => {
    const resume = await PlacementResume.findOne({ student: req.user._id });
    if (!resume) return notFound(res, 'No resume uploaded yet');
    await resume.deleteOne();
    res.json({ message: 'Resume removed' });
});

module.exports = {
    getSummary,
    getStats,
    getCompanies,
    getCompanyById,
    createCompany,
    updateCompany,
    deleteCompany,
    getRecruitments,
    createRecruitment,
    updateRecruitment,
    deleteRecruitment,
    getInternships,
    createInternship,
    updateInternship,
    deleteInternship,
    getApplications,
    updateApplicationStatus,
    getOffers,
    createOffer,
    updateOffer,
    getDrives,
    createDrive,
    updateDrive,
    deleteDrive,
    getVenues,
    getVisits,
    createVisit,
    updateVisit,
    deleteVisit,
    createVisitTransportRequest,
    getVisitTransportRequest,
    getTransportRequests,
    getTransportManagerRequests,
    updateTransportRequestStatus,
    getResumes,
    updateResume,
    deleteResume,
    getEligibilityStudents,
    evaluateEligibilitySet,
    getAnnouncements,
    createAnnouncement,
    deleteAnnouncement,
    getOpportunities,
    getMyApplications,
    applyToPlacement,
    getMyOverview,
    uploadStudentResume,
    getMyResume,
    deleteMyResume
};