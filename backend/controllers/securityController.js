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
// DYNAMIC RECONCILIATION HELPER
// Resolves historical / orphaned security officer references to active Security Officer
// without mutating historical MongoDB records.
// =========================================================================
async function getReconciledSecurityOfficer() {
    const officer = await User.findOne({ staffPosition: 'Security Officer' })
        .select('name email staffPosition role')
        .lean();
    if (officer) {
        return {
            _id: officer._id,
            name: officer.name,
            email: officer.email,
            staffPosition: officer.staffPosition || 'Security Officer',
            role: officer.role || 'staff'
        };
    }
    return {
        name: 'Vikram Singh',
        email: '20041090001@university.edu',
        staffPosition: 'Security Officer',
        role: 'staff',
        isMissing: true
    };
}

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
        rawRecentIncidents,
        rawRecentVisitors
    ] = await Promise.all([
        SecurityIncident.countDocuments({ status: { $in: ['Reported', 'Under Investigation', 'Escalated'] } }),
        VisitorLog.countDocuments({ status: 'Checked In' }),
        GateLog.countDocuments({ entryType: 'Entry', timestamp: { $gte: todayStart } }),
        GateLog.countDocuments({ entryType: 'Exit', timestamp: { $gte: todayStart } }),
        SecurityAlert.countDocuments({ status: 'Active' }),
        SafetyReport.countDocuments({ status: { $in: ['Reported', 'Inspection In Progress', 'Action Ordered'] } }),
        LostFoundItem.countDocuments({ status: { $in: ['Found', 'Held in Security Office', 'Claim Pending'] } }),
        SecurityIncident.find().sort({ createdAt: -1 }).limit(5).populate('reportedBy', 'name email staffPosition'),
        VisitorLog.find({ status: 'Checked In' }).sort({ checkInTime: -1 }).limit(5)
    ]);

    const defaultOfficer = await getReconciledSecurityOfficer();
    const recentIncidents = rawRecentIncidents.map(doc => {
        const item = doc.toObject();
        if (!item.reportedBy) item.reportedBy = defaultOfficer;
        return item;
    });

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
        recentVisitors: rawRecentVisitors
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

    const rawIncidents = await SecurityIncident.find(query)
        .sort({ incidentDate: -1, createdAt: -1 })
        .populate('reportedBy', 'name email staffPosition')
        .populate('assignedOfficer', 'name email');

    const defaultOfficer = await getReconciledSecurityOfficer();
    const incidents = rawIncidents.map(doc => {
        const item = doc.toObject();
        if (!item.reportedBy) item.reportedBy = defaultOfficer;
        return item;
    });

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

    if (!title || !title.trim()) {
        res.status(400);
        throw new Error('Please provide an incident title (minimum 4 characters)');
    }
    if (!incidentType) {
        res.status(400);
        throw new Error('Please select an incident type');
    }
    if (!location || !location.trim()) {
        res.status(400);
        throw new Error('Please specify the campus location');
    }
    if (!description || description.trim().length < 10) {
        res.status(400);
        throw new Error('Please provide a detailed description (minimum 10 characters)');
    }

    // Duplicate submission guard (prevents rapid double-clicks within 30 seconds)
    const thirtySecAgo = new Date(Date.now() - 30 * 1000);
    const recentDuplicate = await SecurityIncident.findOne({
        title: title.trim(),
        location: location.trim(),
        createdAt: { $gte: thirtySecAgo }
    });
    if (recentDuplicate) {
        res.status(409);
        throw new Error(`Incident "${recentDuplicate.incidentNumber}" was just created. Please wait before submitting another report.`);
    }

    const year = new Date().getFullYear();
    const count = await SecurityIncident.countDocuments();
    const incidentNumber = `INC-${year}-${String(count + 1).padStart(4, '0')}`;

    const incident = await SecurityIncident.create({
        incidentNumber,
        title: title.trim(),
        incidentType,
        incidentDate: incidentDate || new Date(),
        incidentTime: incidentTime || new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
        location: location.trim(),
        locationDetails: locationDetails ? locationDetails.trim() : '',
        severity: severity || 'Medium',
        description: description.trim(),
        peopleInvolved: peopleInvolved ? peopleInvolved.trim() : '',
        witnesses: witnesses ? witnesses.trim() : '',
        immediateActionTaken: immediateActionTaken ? immediateActionTaken.trim() : '',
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

    // Validate status workflow and enforce resolution notes
    if (status && status !== incident.status) {
        if (['Resolved', 'Closed'].includes(status)) {
            if (!resolutionNotes || resolutionNotes.trim().length < 5) {
                res.status(400);
                throw new Error(`Resolution notes (minimum 5 characters) are required to mark an incident as ${status}`);
            }
        }

        incident.timeline.push({
            action: `Status changed from ${incident.status} to ${status}${resolutionNotes ? ': ' + resolutionNotes.trim() : ''}`,
            time: new Date(),
            officer: req.user.name
        });
        incident.status = status;
    }

    if (severity) incident.severity = severity;
    if (resolutionNotes !== undefined) incident.resolutionNotes = resolutionNotes.trim();
    if (immediateActionTaken !== undefined) incident.immediateActionTaken = immediateActionTaken.trim();
    if (description) incident.description = description.trim();
    if (location) incident.location = location.trim();
    if (locationDetails !== undefined) incident.locationDetails = locationDetails.trim();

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

    const rawVisitors = await VisitorLog.find(query)
        .sort({ checkInTime: -1 })
        .populate('loggedBy', 'name email staffPosition');

    const defaultOfficer = await getReconciledSecurityOfficer();
    const visitors = rawVisitors.map(doc => {
        const item = doc.toObject();
        if (!item.loggedBy) item.loggedBy = defaultOfficer;
        return item;
    });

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

    if (!visitorName || !visitorName.trim()) {
        res.status(400);
        throw new Error('Please provide the visitor full name');
    }
    if (!phoneNumber || !phoneNumber.trim()) {
        res.status(400);
        throw new Error('Please provide the contact number');
    }

    // Phone format validation (Indian 10-digit mobile)
    const cleanPhone = phoneNumber.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
        res.status(400);
        throw new Error('Please provide a valid 10-digit mobile number');
    }

    if (!idProofNumber || !idProofNumber.trim()) {
        res.status(400);
        throw new Error('Please provide ID proof number');
    }
    if (!personToVisit || !personToVisit.trim()) {
        res.status(400);
        throw new Error('Please specify the host or department to visit');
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
        throw new Error(`Visitor "${activeVisitor.visitorName}" (Pass #${activeVisitor.passNumber}) is already checked in at ${activeVisitor.gateNumber}. Please check them out before creating a new pass.`);
    }

    // Prevent assigning an active badge currently in use by another checked-in guest
    if (badgeNumber && badgeNumber.trim()) {
        const activeBadge = await VisitorLog.findOne({
            badgeNumber: badgeNumber.trim(),
            status: 'Checked In'
        });
        if (activeBadge) {
            res.status(400);
            throw new Error(`Badge #${badgeNumber} is currently assigned to active visitor "${activeBadge.visitorName}" (Pass #${activeBadge.passNumber}). Please assign another badge or check them out first.`);
        }
    }

    const year = new Date().getFullYear();
    const count = await VisitorLog.countDocuments();
    const passNumber = `VP-${year}-${String(count + 1).padStart(4, '0')}`;

    const visitor = await VisitorLog.create({
        passNumber,
        visitorName: visitorName.trim(),
        phoneNumber: phoneNumber.trim(),
        idProofType: idProofType || 'Government ID',
        idProofNumber: idProofNumber.trim(),
        personToVisit: personToVisit.trim(),
        hostDepartment: hostDepartment ? hostDepartment.trim() : '',
        purpose: purpose || 'Official Meeting',
        gateNumber: gateNumber || 'Gate 1 (Main Gate)',
        badgeNumber: badgeNumber ? badgeNumber.trim() : '',
        vehicleNumber: vehicleNumber ? vehicleNumber.trim().toUpperCase() : '',
        checkInTime: new Date(),
        status: 'Checked In',
        notes: notes ? notes.trim() : '',
        loggedBy: req.user._id
    });

    // Auto-log corresponding Gate Entry event
    await GateLog.create({
        gate: gateNumber || 'Gate 1 (Main Gate)',
        entryType: 'Entry',
        personCategory: 'Visitor',
        personName: visitorName.trim(),
        personId: passNumber,
        vehicleType: vehicleNumber ? 'Four Wheeler' : 'Pedestrian / None',
        vehicleNumber: vehicleNumber ? vehicleNumber.trim().toUpperCase() : '',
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
        visitor.notes = visitor.notes ? `${visitor.notes} | ${req.body.notes.trim()}` : req.body.notes.trim();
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

    const rawLogs = await GateLog.find(query)
        .sort({ timestamp: -1 })
        .limit(200)
        .populate('loggedBy', 'name email staffPosition')
        .populate('user', 'name email role');

    const defaultOfficer = await getReconciledSecurityOfficer();
    const logs = rawLogs.map(doc => {
        const item = doc.toObject();
        if (!item.loggedBy) item.loggedBy = defaultOfficer;
        return item;
    });

    res.json(logs);
});

// @desc    Create new gate entry/exit log
// @route   POST /api/security/gate-logs
const createGateLog = asyncHandler(async (req, res) => {
    const { gate, entryType, personCategory, personName, personId, vehicleType, vehicleNumber, purpose, remarks } = req.body;

    if (!gate || !entryType || !personName || !personName.trim()) {
        res.status(400);
        throw new Error('Please specify gate, movement type (Entry/Exit), and person name');
    }

    // Conditional vehicle number validation
    let cleanVehicleNumber = '';
    if (vehicleType && vehicleType !== 'Pedestrian / None') {
        if (!vehicleNumber || !vehicleNumber.trim()) {
            res.status(400);
            throw new Error(`Vehicle number is required when vehicle type is "${vehicleType}"`);
        }
        cleanVehicleNumber = vehicleNumber.trim().toUpperCase();
    }

    // Attempt authoritative user linking by enrollmentNo or employeeId if provided
    let linkedUserId = null;
    if (personId && personId.trim()) {
        const pid = personId.trim();
        const matchedUser = await User.findOne({
            $or: [
                { enrollmentNo: pid },
                { employeeId: pid },
                { email: new RegExp(`^${pid}@`, 'i') }
            ]
        }).select('_id name');
        if (matchedUser) {
            linkedUserId = matchedUser._id;
        }
    }

    const log = await GateLog.create({
        gate: gate || 'Gate 1 (Main Gate)',
        entryType: entryType || 'Entry',
        personCategory: personCategory || 'Student',
        personName: personName.trim(),
        personId: personId ? personId.trim() : '',
        user: linkedUserId,
        vehicleType: vehicleType || 'Pedestrian / None',
        vehicleNumber: cleanVehicleNumber,
        purpose: purpose ? purpose.trim() : '',
        remarks: remarks ? remarks.trim() : '',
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

    const rawAlerts = await SecurityAlert.find(query)
        .sort({ createdAt: -1 })
        .populate('createdBy', 'name email staffPosition')
        .populate('resolvedBy', 'name email staffPosition');

    const defaultOfficer = await getReconciledSecurityOfficer();
    const alerts = rawAlerts.map(doc => {
        const item = doc.toObject();
        if (!item.createdBy) item.createdBy = defaultOfficer;
        return item;
    });

    res.json(alerts);
});

// @desc    Create and publish security alert with explicit targeting
// @route   POST /api/security/alerts
const createAlert = asyncHandler(async (req, res) => {
    const { title, message, severity, category, affectedLocation, targetAudience, expiresAt } = req.body;

    if (!title || !title.trim()) {
        res.status(400);
        throw new Error('Please provide an alert headline');
    }
    if (!message || !message.trim()) {
        res.status(400);
        throw new Error('Please provide alert message details');
    }

    // Target audience authorization: All Campus broadcast restricted to admin role or Critical emergencies
    const isAdmin = req.user && req.user.role === 'admin';
    const isCritical = severity === 'Critical';
    let finalAudience = targetAudience || 'All Campus';

    if (finalAudience === 'All Campus' && !isAdmin && !isCritical) {
        finalAudience = 'Security Team';
    }

    const year = new Date().getFullYear();
    const count = await SecurityAlert.countDocuments();
    const alertCode = `ALT-${year}-${String(count + 1).padStart(3, '0')}`;

    const alert = await SecurityAlert.create({
        alertCode,
        title: title.trim(),
        message: message.trim(),
        severity: severity || 'Medium',
        category: category || 'General Security',
        affectedLocation: affectedLocation || 'Entire Campus',
        targetAudience: finalAudience,
        status: 'Active',
        expiresAt: expiresAt ? new Date(expiresAt) : undefined,
        createdBy: req.user._id
    });

    // Targeted notification dispatch based on explicit audience setting
    if (finalAudience === 'All Campus') {
        await Notification.create({
            title: `🛡️ Security Alert: ${title}`,
            message: `[${(severity || 'Medium').toUpperCase()}] ${message} (Area: ${affectedLocation || 'Campus'})`,
            targetRole: 'all',
            source: 'security',
            createdBy: req.user._id
        });
    } else if (finalAudience === 'Security Team') {
        await Notification.create({
            title: `🛡️ Security Advisory: ${title}`,
            message: `[${(severity || 'Medium').toUpperCase()}] ${message}`,
            targetRole: 'staff',
            targetPosition: 'Security Officer',
            source: 'security',
            createdBy: req.user._id
        });
    } else if (finalAudience === 'Hostel Residents') {
        await Notification.create({
            title: `🏠 Hostel Security Alert: ${title}`,
            message: `[${(severity || 'Medium').toUpperCase()}] ${message}`,
            targetRole: 'student',
            hostelOnly: true,
            source: 'security',
            createdBy: req.user._id
        });
    } else if (finalAudience === 'Staff Only') {
        await Notification.create({
            title: `🛡️ Staff Security Advisory: ${title}`,
            message: `[${(severity || 'Medium').toUpperCase()}] ${message}`,
            targetRole: 'staff',
            source: 'security',
            createdBy: req.user._id
        });
    } else if (finalAudience === 'Students Only') {
        await Notification.create({
            title: `🛡️ Student Safety Alert: ${title}`,
            message: `[${(severity || 'Medium').toUpperCase()}] ${message}`,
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
    if (status) {
        if (status === 'Resolved' && (!resolutionNotes || resolutionNotes.trim().length < 3)) {
            res.status(400);
            throw new Error('Please provide resolution notes before marking alert as resolved');
        }
        alert.status = status;
    }
    if (resolutionNotes !== undefined) alert.resolutionNotes = resolutionNotes.trim();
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

    const rawItems = await LostFoundItem.find(query)
        .sort({ foundDate: -1, createdAt: -1 })
        .populate('loggedBy', 'name email staffPosition')
        .populate('handedOverBy', 'name email staffPosition');

    const defaultOfficer = await getReconciledSecurityOfficer();
    const items = rawItems.map(doc => {
        const item = doc.toObject();
        if (!item.loggedBy) item.loggedBy = defaultOfficer;
        if ((item.status === 'Claimed' || item.status === 'Returned') && !item.handedOverBy) {
            item.handedOverBy = defaultOfficer;
        }
        return item;
    });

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

    if (!itemName || !itemName.trim()) {
        res.status(400);
        throw new Error('Please provide the recovered article name');
    }
    if (!foundLocation || !foundLocation.trim()) {
        res.status(400);
        throw new Error('Please specify where the item was found');
    }
    if (!description || !description.trim()) {
        res.status(400);
        throw new Error('Please provide a description of the item');
    }

    const year = new Date().getFullYear();
    const count = await LostFoundItem.countDocuments();
    const itemNumber = `LF-${year}-${String(count + 1).padStart(4, '0')}`;

    const item = await LostFoundItem.create({
        itemNumber,
        itemName: itemName.trim(),
        category: category || 'Other',
        foundLocation: foundLocation.trim(),
        foundDate: foundDate || new Date(),
        foundTime: foundTime || new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
        description: description.trim(),
        finderName: finderName ? finderName.trim() : '',
        finderContact: finderContact ? finderContact.trim() : '',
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

    if (status === 'Claimed' || status === 'Returned') {
        if (!claimantName || !claimantName.trim()) {
            res.status(400);
            throw new Error('Claimant full name is required for custody handover');
        }
        if (!claimantContact || !claimantContact.trim()) {
            res.status(400);
            throw new Error('Claimant contact phone number is required for custody handover');
        }
        item.claimDate = new Date();
        item.handedOverBy = req.user._id;
    }

    if (status) item.status = status;
    if (claimantName) item.claimantName = claimantName.trim();
    if (claimantContact) item.claimantContact = claimantContact.trim();
    if (claimantIdProof) item.claimantIdProof = claimantIdProof.trim();
    if (handoverRemarks !== undefined) item.handoverRemarks = handoverRemarks.trim();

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

    const rawReports = await SafetyReport.find(query)
        .sort({ createdAt: -1 })
        .populate('reportedBy', 'name email staffPosition')
        .populate('assignedTo', 'name email staffPosition');

    const defaultOfficer = await getReconciledSecurityOfficer();
    const reports = rawReports.map(doc => {
        const item = doc.toObject();
        if (!item.reportedBy) item.reportedBy = defaultOfficer;
        return item;
    });

    res.json(reports);
});

// @desc    Create new safety/hazard report
// @route   POST /api/security/safety-reports
const createSafetyReport = asyncHandler(async (req, res) => {
    const { title, hazardType, location, locationDetails, severity, description, recommendedAction } = req.body;

    if (!title || !title.trim()) {
        res.status(400);
        throw new Error('Please provide report title');
    }
    if (!hazardType) {
        res.status(400);
        throw new Error('Please select hazard type');
    }
    if (!location || !location.trim()) {
        res.status(400);
        throw new Error('Please specify hazard location');
    }
    if (!description || description.trim().length < 5) {
        res.status(400);
        throw new Error('Please describe the safety hazard condition (minimum 5 characters)');
    }

    const year = new Date().getFullYear();
    const count = await SafetyReport.countDocuments();
    const reportNumber = `SAF-${year}-${String(count + 1).padStart(4, '0')}`;

    const report = await SafetyReport.create({
        reportNumber,
        title: title.trim(),
        hazardType,
        location: location.trim(),
        locationDetails: locationDetails ? locationDetails.trim() : '',
        severity: severity || 'Medium',
        description: description.trim(),
        recommendedAction: recommendedAction ? recommendedAction.trim() : '',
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

    if (status) {
        if (status === 'Resolved' && (!correctiveActionTaken || correctiveActionTaken.trim().length < 5)) {
            res.status(400);
            throw new Error('Corrective action details (minimum 5 characters) are required to mark safety report as resolved');
        }
        report.status = status;
    }
    if (severity) report.severity = severity;
    if (correctiveActionTaken !== undefined) report.correctiveActionTaken = correctiveActionTaken.trim();
    if (recommendedAction !== undefined) report.recommendedAction = recommendedAction.trim();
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
