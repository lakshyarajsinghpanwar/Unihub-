const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const SecurityIncident = require('../models/SecurityIncident');
const VisitorLog = require('../models/VisitorLog');
const GateLog = require('../models/GateLog');
const SecurityAlert = require('../models/SecurityAlert');
const LostFoundItem = require('../models/LostFoundItem');
const SafetyReport = require('../models/SafetyReport');
const Notification = require('../models/Notification');
const User = require('../models/User');

// =========================================================================
// 1. DASHBOARD & LIVE STATS
// =========================================================================

// @desc    Get live operational security metrics for dashboard
// @route   GET /api/security/stats
// @access  Private/Staff (Security Officer) & Admin
const getSecurityStats = asyncHandler(async (req, res) => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
        openIncidents,
        activeVisitors,
        todayGateEntries,
        todayGateExits,
        activeAlerts,
        openSafetyReports,
        pendingLostFound,
        recentIncidents,
        recentVisitors
    ] = await Promise.all([
        SecurityIncident.countDocuments({ status: { $in: ['Reported', 'Under Investigation', 'Escalated'] } }),
        VisitorLog.countDocuments({ status: 'Checked In' }),
        GateLog.countDocuments({ entryType: 'Entry', timestamp: { $gte: todayStart } }),
        GateLog.countDocuments({ entryType: 'Exit', timestamp: { $gte: todayStart } }),
        SecurityAlert.countDocuments({ status: 'Active' }),
        SafetyReport.countDocuments({ status: { $in: ['Reported', 'Inspection In Progress', 'Action Ordered'] } }),
        LostFoundItem.countDocuments({ status: { $in: ['Found', 'Held in Security Office', 'Claim Pending'] } }),
        SecurityIncident.find().sort({ createdAt: -1 }).limit(5).populate('reportedBy', 'name email'),
        VisitorLog.find({ status: 'Checked In' }).sort({ checkInTime: -1 }).limit(5)
    ]);

    res.json({
        openIncidents,
        activeVisitors,
        todayGateEntries,
        todayGateExits,
        todayGateActivity: todayGateEntries + todayGateExits,
        activeAlerts,
        openSafetyReports,
        pendingLostFound,
        recentIncidents,
        recentVisitors
    });
});

// =========================================================================
// 2. INCIDENT REPORTS
// =========================================================================

// @desc    Get all incident reports with filtering
// @route   GET /api/security/incidents
const getIncidents = asyncHandler(async (req, res) => {
    const { status, severity, incidentType, search, startDate, endDate } = req.query;
    const query = {};

    if (status && status !== 'ALL') query.status = status;
    if (severity && severity !== 'ALL') query.severity = severity;
    if (incidentType && incidentType !== 'ALL') query.incidentType = incidentType;

    if (startDate || endDate) {
        query.incidentDate = {};
        if (startDate) query.incidentDate.$gte = new Date(startDate);
        if (endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            query.incidentDate.$lte = end;
        }
    }

    if (search) {
        query.$or = [
            { incidentNumber: new RegExp(search, 'i') },
            { title: new RegExp(search, 'i') },
            { location: new RegExp(search, 'i') },
            { description: new RegExp(search, 'i') },
            { peopleInvolved: new RegExp(search, 'i') }
        ];
    }

    const incidents = await SecurityIncident.find(query)
        .sort({ incidentDate: -1, createdAt: -1 })
        .populate('reportedBy', 'name email staffPosition')
        .populate('assignedOfficer', 'name email');

    res.json(incidents);
});

// @desc    Create new incident report
// @route   POST /api/security/incidents
const createIncident = asyncHandler(async (req, res) => {
    const {
        title,
        incidentType,
        incidentDate,
        incidentTime,
        location,
        locationDetails,
        severity,
        description,
        peopleInvolved,
        witnesses,
        immediateActionTaken
    } = req.body;

    if (!title || !incidentType || !location || !description) {
        res.status(400);
        throw new Error('Please provide title, incident type, location, and description');
    }

    const year = new Date().getFullYear();
    const count = await SecurityIncident.countDocuments();
    const incidentNumber = `INC-${year}-${String(count + 1).padStart(4, '0')}`;

    const incident = await SecurityIncident.create({
        incidentNumber,
        title,
        incidentType,
        incidentDate: incidentDate || new Date(),
        incidentTime: incidentTime || new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
        location,
        locationDetails,
        severity: severity || 'Medium',
        description,
        peopleInvolved,
        witnesses,
        immediateActionTaken,
        status: 'Reported',
        reportedBy: req.user._id,
        timeline: [{
            action: 'Incident Reported',
            time: new Date(),
            officer: req.user.name
        }]
    });

    // Notify Security staff if severity is High or Critical
    if (['High', 'Critical'].includes(severity)) {
        await Notification.create({
            title: `🚨 ${severity.toUpperCase()} Security Incident Reported`,
            message: `[${incidentNumber}] ${title} at ${location}. Immediate security attention required.`,
            targetRole: 'staff',
            targetPosition: 'Security Officer',
            source: 'security',
            createdBy: req.user._id
        });
    }

    res.status(201).json(incident);
});

// @desc    Update incident report
// @route   PATCH /api/security/incidents/:id
const updateIncident = asyncHandler(async (req, res) => {
    const incident = await SecurityIncident.findById(req.params.id);
    if (!incident) {
        res.status(404);
        throw new Error('Incident report not found');
    }

    const { status, severity, resolutionNotes, immediateActionTaken, description, location, locationDetails } = req.body;

    if (status && status !== incident.status) {
        incident.timeline.push({
            action: `Status changed from ${incident.status} to ${status}${resolutionNotes ? ': ' + resolutionNotes : ''}`,
            time: new Date(),
            officer: req.user.name
        });
        incident.status = status;
    }

    if (severity) incident.severity = severity;
    if (resolutionNotes !== undefined) incident.resolutionNotes = resolutionNotes;
    if (immediateActionTaken !== undefined) incident.immediateActionTaken = immediateActionTaken;
    if (description) incident.description = description;
    if (location) incident.location = location;
    if (locationDetails !== undefined) incident.locationDetails = locationDetails;

    await incident.save();
    res.json(incident);
});

// =========================================================================
// 3. VISITOR MANAGEMENT
// =========================================================================

// @desc    Get all visitor logs
// @route   GET /api/security/visitors
const getVisitors = asyncHandler(async (req, res) => {
    const { status, gateNumber, search, activeOnly } = req.query;
    const query = {};

    if (activeOnly === 'true') {
        query.status = 'Checked In';
    } else if (status && status !== 'ALL') {
        query.status = status;
    }

    if (gateNumber && gateNumber !== 'ALL') {
        query.gateNumber = gateNumber;
    }

    if (search) {
        query.$or = [
            { passNumber: new RegExp(search, 'i') },
            { visitorName: new RegExp(search, 'i') },
            { phoneNumber: new RegExp(search, 'i') },
            { personToVisit: new RegExp(search, 'i') },
            { idProofNumber: new RegExp(search, 'i') },
            { vehicleNumber: new RegExp(search, 'i') }
        ];
    }

    const visitors = await VisitorLog.find(query)
        .sort({ checkInTime: -1 })
        .populate('loggedBy', 'name email');

    res.json(visitors);
});

// @desc    Check-in visitor (with duplicate active check-in prevention)
// @route   POST /api/security/visitors/check-in
const checkInVisitor = asyncHandler(async (req, res) => {
    const {
        visitorName,
        phoneNumber,
        idProofType,
        idProofNumber,
        personToVisit,
        hostDepartment,
        purpose,
        gateNumber,
        badgeNumber,
        vehicleNumber,
        notes
    } = req.body;

    if (!visitorName || !phoneNumber || !idProofNumber || !personToVisit) {
        res.status(400);
        throw new Error('Please provide visitor name, phone number, ID proof number, and person to visit');
    }

    // Prevent duplicate active check-in for the same ID proof or phone number
    const activeVisitor = await VisitorLog.findOne({
        $or: [
            { idProofNumber: idProofNumber.trim(), status: 'Checked In' },
            { phoneNumber: phoneNumber.trim(), status: 'Checked In' }
        ]
    });

    if (activeVisitor) {
        res.status(400);
        throw new Error(`Visitor "${activeVisitor.visitorName}" (Pass #${activeVisitor.passNumber}) is already checked in at ${activeVisitor.gateNumber}. Please check them out before creating a new entry.`);
    }

    const year = new Date().getFullYear();
    const count = await VisitorLog.countDocuments();
    const passNumber = `VP-${year}-${String(count + 1).padStart(4, '0')}`;

    const visitor = await VisitorLog.create({
        passNumber,
        visitorName,
        phoneNumber,
        idProofType: idProofType || 'Government ID',
        idProofNumber,
        personToVisit,
        hostDepartment,
        purpose: purpose || 'Official Meeting',
        gateNumber: gateNumber || 'Gate 1 (Main Gate)',
        badgeNumber,
        vehicleNumber,
        checkInTime: new Date(),
        status: 'Checked In',
        notes,
        loggedBy: req.user._id
    });

    // Also auto-log a Gate Entry event
    await GateLog.create({
        gate: gateNumber || 'Gate 1 (Main Gate)',
        entryType: 'Entry',
        personCategory: 'Visitor',
        personName: visitorName,
        personId: passNumber,
        vehicleType: vehicleNumber ? 'Four Wheeler' : 'Pedestrian / None',
        vehicleNumber,
        purpose: `Visit ${personToVisit} (${purpose || 'Meeting'})`,
        loggedBy: req.user._id
    });

    res.status(201).json(visitor);
});

// @desc    Check-out visitor
// @route   POST /api/security/visitors/:id/check-out
const checkOutVisitor = asyncHandler(async (req, res) => {
    const visitor = await VisitorLog.findById(req.params.id);
    if (!visitor) {
        res.status(404);
        throw new Error('Visitor pass not found');
    }

    if (visitor.status === 'Checked Out') {
        res.status(400);
        throw new Error('Visitor is already checked out');
    }

    visitor.status = 'Checked Out';
    visitor.checkOutTime = new Date();
    if (req.body.notes) {
        visitor.notes = visitor.notes ? `${visitor.notes} | ${req.body.notes}` : req.body.notes;
    }
    await visitor.save();

    // Auto-log a Gate Exit event
    await GateLog.create({
        gate: visitor.gateNumber || 'Gate 1 (Main Gate)',
        entryType: 'Exit',
        personCategory: 'Visitor',
        personName: visitor.visitorName,
        personId: visitor.passNumber,
        vehicleType: visitor.vehicleNumber ? 'Four Wheeler' : 'Pedestrian / None',
        vehicleNumber: visitor.vehicleNumber,
        purpose: `Completed visit to ${visitor.personToVisit}`,
        loggedBy: req.user._id
    });

    res.json(visitor);
});

// =========================================================================
// 4. GATE LOGS
// =========================================================================

// @desc    Get all gate logs with filtering
// @route   GET /api/security/gate-logs
const getGateLogs = asyncHandler(async (req, res) => {
    const { gate, entryType, personCategory, search, date } = req.query;
    const query = {};

    if (gate && gate !== 'ALL') query.gate = gate;
    if (entryType && entryType !== 'ALL') query.entryType = entryType;
    if (personCategory && personCategory !== 'ALL') query.personCategory = personCategory;

    if (date) {
        const start = new Date(date);
        start.setHours(0, 0, 0, 0);
        const end = new Date(date);
        end.setHours(23, 59, 59, 999);
        query.timestamp = { $gte: start, $lte: end };
    }

    if (search) {
        query.$or = [
            { personName: new RegExp(search, 'i') },
            { personId: new RegExp(search, 'i') },
            { vehicleNumber: new RegExp(search, 'i') },
            { purpose: new RegExp(search, 'i') }
        ];
    }

    const logs = await GateLog.find(query)
        .sort({ timestamp: -1 })
        .limit(200)
        .populate('loggedBy', 'name email');

    res.json(logs);
});

// @desc    Create new gate entry/exit log
// @route   POST /api/security/gate-logs
const createGateLog = asyncHandler(async (req, res) => {
    const { gate, entryType, personCategory, personName, personId, vehicleType, vehicleNumber, purpose, remarks } = req.body;

    if (!gate || !entryType || !personName) {
        res.status(400);
        throw new Error('Please specify gate, entry type, and person name');
    }

    const log = await GateLog.create({
        gate: gate || 'Gate 1 (Main Gate)',
        entryType: entryType || 'Entry',
        personCategory: personCategory || 'Student',
        personName,
        personId,
        vehicleType: vehicleType || 'Pedestrian / None',
        vehicleNumber,
        purpose,
        remarks,
        timestamp: new Date(),
        loggedBy: req.user._id
    });

    res.status(201).json(log);
});

// =========================================================================
// 5. SECURITY ALERTS
// =========================================================================

// @desc    Get all security alerts
// @route   GET /api/security/alerts
const getAlerts = asyncHandler(async (req, res) => {
    const { status, severity, activeOnly } = req.query;
    const query = {};

    if (activeOnly === 'true') {
        query.status = 'Active';
    } else if (status && status !== 'ALL') {
        query.status = status;
    }

    if (severity && severity !== 'ALL') query.severity = severity;

    const alerts = await SecurityAlert.find(query)
        .sort({ createdAt: -1 })
        .populate('createdBy', 'name email staffPosition')
        .populate('resolvedBy', 'name email');

    res.json(alerts);
});

// @desc    Create and publish security alert with explicit targeting
// @route   POST /api/security/alerts
const createAlert = asyncHandler(async (req, res) => {
    const { title, message, severity, category, affectedLocation, targetAudience, expiresAt } = req.body;

    if (!title || !message) {
        res.status(400);
        throw new Error('Please provide alert title and message');
    }

    const year = new Date().getFullYear();
    const count = await SecurityAlert.countDocuments();
    const alertCode = `ALT-${year}-${String(count + 1).padStart(3, '0')}`;

    const alert = await SecurityAlert.create({
        alertCode,
        title,
        message,
        severity: severity || 'Medium',
        category: category || 'General Security',
        affectedLocation: affectedLocation || 'Entire Campus',
        targetAudience: targetAudience || 'All Campus',
        status: 'Active',
        expiresAt: expiresAt ? new Date(expiresAt) : undefined,
        createdBy: req.user._id
    });

    // Targeted notification dispatch based on explicit audience setting
    if (targetAudience === 'All Campus') {
        await Notification.create({
            title: `🛡️ Security Alert: ${title}`,
            message: `[${severity.toUpperCase()}] ${message} (Affected Area: ${affectedLocation})`,
            targetRole: 'all',
            source: 'security',
            createdBy: req.user._id
        });
    } else if (targetAudience === 'Security Team') {
        await Notification.create({
            title: `🛡️ Security Team Advisory: ${title}`,
            message: `[${severity.toUpperCase()}] ${message} (Area: ${affectedLocation})`,
            targetRole: 'staff',
            targetPosition: 'Security Officer',
            source: 'security',
            createdBy: req.user._id
        });
    } else if (targetAudience === 'Hostel Residents') {
        await Notification.create({
            title: `🏠 Hostel Security Alert: ${title}`,
            message: `[${severity.toUpperCase()}] ${message} (Location: ${affectedLocation})`,
            targetRole: 'student',
            hostelOnly: true,
            source: 'security',
            createdBy: req.user._id
        });
    } else if (targetAudience === 'Staff Only') {
        await Notification.create({
            title: `🛡️ Staff Security Advisory: ${title}`,
            message: `[${severity.toUpperCase()}] ${message}`,
            targetRole: 'staff',
            source: 'security',
            createdBy: req.user._id
        });
    } else if (targetAudience === 'Students Only') {
        await Notification.create({
            title: `🛡️ Student Safety Alert: ${title}`,
            message: `[${severity.toUpperCase()}] ${message}`,
            targetRole: 'student',
            source: 'security',
            createdBy: req.user._id
        });
    }

    res.status(201).json(alert);
});

// @desc    Update / Resolve security alert
// @route   PATCH /api/security/alerts/:id
const updateAlert = asyncHandler(async (req, res) => {
    const alert = await SecurityAlert.findById(req.params.id);
    if (!alert) {
        res.status(404);
        throw new Error('Security alert not found');
    }

    const { status, resolutionNotes } = req.body;
    if (status) alert.status = status;
    if (resolutionNotes !== undefined) alert.resolutionNotes = resolutionNotes;
    if (status === 'Resolved') {
        alert.resolvedBy = req.user._id;
    }

    await alert.save();
    res.json(alert);
});

// =========================================================================
// 6. LOST & FOUND
// =========================================================================

// @desc    Get all lost and found items
// @route   GET /api/security/lost-found
const getLostFoundItems = asyncHandler(async (req, res) => {
    const { category, status, search } = req.query;
    const query = {};

    if (category && category !== 'ALL') query.category = category;
    if (status && status !== 'ALL') query.status = status;

    if (search) {
        query.$or = [
            { itemNumber: new RegExp(search, 'i') },
            { itemName: new RegExp(search, 'i') },
            { foundLocation: new RegExp(search, 'i') },
            { description: new RegExp(search, 'i') },
            { claimantName: new RegExp(search, 'i') }
        ];
    }

    const items = await LostFoundItem.find(query)
        .sort({ foundDate: -1, createdAt: -1 })
        .populate('loggedBy', 'name email');

    res.json(items);
});

// @desc    Register new lost/found item
// @route   POST /api/security/lost-found
const createLostFoundItem = asyncHandler(async (req, res) => {
    const {
        itemName,
        category,
        foundLocation,
        foundDate,
        foundTime,
        description,
        finderName,
        finderContact,
        status
    } = req.body;

    if (!itemName || !foundLocation || !description) {
        res.status(400);
        throw new Error('Please provide item name, location found, and description');
    }

    const year = new Date().getFullYear();
    const count = await LostFoundItem.countDocuments();
    const itemNumber = `LF-${year}-${String(count + 1).padStart(4, '0')}`;

    const item = await LostFoundItem.create({
        itemNumber,
        itemName,
        category: category || 'Other',
        foundLocation,
        foundDate: foundDate || new Date(),
        foundTime: foundTime || new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
        description,
        finderName,
        finderContact,
        status: status || 'Held in Security Office',
        loggedBy: req.user._id
    });

    res.status(201).json(item);
});

// @desc    Update item status / Mark claimed and handed over
// @route   PATCH /api/security/lost-found/:id
const updateLostFoundItem = asyncHandler(async (req, res) => {
    const item = await LostFoundItem.findById(req.params.id);
    if (!item) {
        res.status(404);
        throw new Error('Lost & Found item not found');
    }

    const { status, claimantName, claimantContact, claimantIdProof, handoverRemarks } = req.body;

    if (status) item.status = status;
    if (claimantName) item.claimantName = claimantName;
    if (claimantContact) item.claimantContact = claimantContact;
    if (claimantIdProof) item.claimantIdProof = claimantIdProof;
    if (handoverRemarks !== undefined) item.handoverRemarks = handoverRemarks;

    if (status === 'Claimed' || status === 'Returned') {
        item.claimDate = new Date();
        item.handedOverBy = req.user._id;
    }

    await item.save();
    res.json(item);
});

// =========================================================================
// 7. SAFETY REPORTS
// =========================================================================

// @desc    Get all safety & hazard reports
// @route   GET /api/security/safety-reports
const getSafetyReports = asyncHandler(async (req, res) => {
    const { hazardType, severity, status, search } = req.query;
    const query = {};

    if (hazardType && hazardType !== 'ALL') query.hazardType = hazardType;
    if (severity && severity !== 'ALL') query.severity = severity;
    if (status && status !== 'ALL') query.status = status;

    if (search) {
        query.$or = [
            { reportNumber: new RegExp(search, 'i') },
            { title: new RegExp(search, 'i') },
            { location: new RegExp(search, 'i') },
            { description: new RegExp(search, 'i') }
        ];
    }

    const reports = await SafetyReport.find(query)
        .sort({ createdAt: -1 })
        .populate('reportedBy', 'name email staffPosition')
        .populate('assignedTo', 'name email');

    res.json(reports);
});

// @desc    Create new safety/hazard report
// @route   POST /api/security/safety-reports
const createSafetyReport = asyncHandler(async (req, res) => {
    const { title, hazardType, location, locationDetails, severity, description, recommendedAction } = req.body;

    if (!title || !hazardType || !location || !description) {
        res.status(400);
        throw new Error('Please provide title, hazard type, location, and description');
    }

    const year = new Date().getFullYear();
    const count = await SafetyReport.countDocuments();
    const reportNumber = `SAF-${year}-${String(count + 1).padStart(4, '0')}`;

    const report = await SafetyReport.create({
        reportNumber,
        title,
        hazardType,
        location,
        locationDetails,
        severity: severity || 'Medium',
        description,
        recommendedAction,
        status: 'Reported',
        reportedBy: req.user._id
    });

    // Notify Security / Admin for High/Critical hazards
    if (['High', 'Critical'].includes(severity)) {
        await Notification.create({
            title: `⚠️ ${severity.toUpperCase()} Safety Hazard Logged`,
            message: `[${reportNumber}] ${title} at ${location}. Immediate inspection recommended.`,
            targetRole: 'staff',
            targetPosition: 'Security Officer',
            source: 'security',
            createdBy: req.user._id
        });
    }

    res.status(201).json(report);
});

// @desc    Update safety report
// @route   PATCH /api/security/safety-reports/:id
const updateSafetyReport = asyncHandler(async (req, res) => {
    const report = await SafetyReport.findById(req.params.id);
    if (!report) {
        res.status(404);
        throw new Error('Safety report not found');
    }

    const { status, severity, correctiveActionTaken, recommendedAction, inspectionDate } = req.body;

    if (status) report.status = status;
    if (severity) report.severity = severity;
    if (correctiveActionTaken !== undefined) report.correctiveActionTaken = correctiveActionTaken;
    if (recommendedAction !== undefined) report.recommendedAction = recommendedAction;
    if (inspectionDate) report.inspectionDate = new Date(inspectionDate);

    if (status === 'Resolved') {
        report.resolvedAt = new Date();
    }

    await report.save();
    res.json(report);
});

module.exports = {
    getSecurityStats,
    getIncidents,
    createIncident,
    updateIncident,
    getVisitors,
    checkInVisitor,
    checkOutVisitor,
    getGateLogs,
    createGateLog,
    getAlerts,
    createAlert,
    updateAlert,
    getLostFoundItems,
    createLostFoundItem,
    updateLostFoundItem,
    getSafetyReports,
    createSafetyReport,
    updateSafetyReport
};
