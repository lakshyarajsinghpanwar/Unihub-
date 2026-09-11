const CampusLocation = require('../models/CampusLocation');
const LocationReport = require('../models/LocationReport');
const Timetable = require('../models/Timetable');
const Notification = require('../models/Notification');
const {
    PARUL_MAIN_CAMPUS_CENTER,
    validateCoordinates,
    calculateCampusRoute,
    analyzeLocationPhoto,
    checkDuplicateLocation
} = require('../services/campusNavigationService');

// @desc    Get all verified campus locations (or all if admin requests pending)
// @route   GET /api/locations
// @access  Private (All Authenticated Users)
const getLocations = async (req, res) => {
    try {
        const { category, status, search } = req.query;
        const query = {};

        // Normal users only see Approved (official) locations
        if (status && req.user.role === 'admin') {
            query.verificationStatus = status;
        } else {
            query.verificationStatus = 'Approved';
        }

        // Public Campus Map markers + From/To destinations come ONLY from the NEW
        // location system (Super Admin "Add Location" => source ADMIN; approved
        // user suggestions => source "User Contribution"). Legacy seeded pins
        // (source "Official") are retired as public map destinations — their DB
        // records remain intact for timetable/exam/AI/next-class lookup.
        query.source = { $in: ['ADMIN', 'User Contribution'] };

        // Archived locations are hidden from normal navigation
        if (req.user.role !== 'admin') {
            query.isArchived = { $ne: true };
        }

        if (category && category !== 'All') {
            query.category = category;
        }

        if (search) {
            const regex = new RegExp(escapeRegex(search.trim()), 'i');
            query.$or = [
                { name: regex },
                { code: regex },
                { roomNumbers: regex },
                { aliases: regex },
                { description: regex }
            ];
        }

        const locations = await CampusLocation.find(query).sort({ category: 1, name: 1 });
        res.json(locations);
    } catch (error) {
        console.error('[Get Locations Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get single campus location by ID
// @route   GET /api/locations/:id
// @access  Private
const getLocationById = async (req, res) => {
    try {
        const location = await CampusLocation.findById(req.params.id);
        if (!location) {
            return res.status(404).json({ message: 'Location not found in verified Parul University campus map' });
        }
        res.json(location);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// @desc    Search verified campus locations
// @route   GET /api/locations/search
// @access  Private
const searchLocations = async (req, res) => {
    try {
        const { q } = req.query;
        if (!q || !q.trim()) {
            return res.json([]);
        }

        const regex = new RegExp(escapeRegex(q.trim()), 'i');
        const matches = await CampusLocation.find({
            verificationStatus: 'Approved',
            isArchived: { $ne: true },
            source: { $in: ['ADMIN', 'User Contribution'] },
            $or: [
                { name: regex },
                { code: regex },
                { roomNumbers: regex },
                { aliases: regex },
                { category: regex },
                { description: regex }
            ]
        }).limit(15);

        res.json(matches);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Calculate walking route between two campus coordinates
// @route   POST /api/locations/route
// @access  Private
const getRoute = async (req, res) => {
    try {
        const { origin, destination, mode } = req.body;
        console.log('[CampusNav][6] Backend received route request:', JSON.stringify({ origin, destination, mode: mode || 'walking' }));

        if (!origin || !destination) {
            return res.status(400).json({ message: 'Origin and destination coordinates are required' });
        }

        const mongoose = require('mongoose');

        let resolvedOrigin = null;
        let resolvedDestination = null;

        // 1. Resolve Origin: Dynamic GPS (Current Location) vs Official Campus Location
        const isOriginGps = 
            origin.type === 'current_location' ||
            /^(my\s+(?:current\s+)?location|current\s+location)/i.test((origin.name || '').trim()) ||
            (!origin.id && !origin._id && origin.latitude !== undefined && origin.longitude !== undefined);

        if (isOriginGps) {
            // Dynamic GPS Origin: Must NOT require database lookup or campus IDs
            const oLat = parseFloat(origin.latitude);
            const oLng = parseFloat(origin.longitude);

            if (isNaN(oLat) || isNaN(oLng) || oLat < -90 || oLat > 90 || oLng < -180 || oLng > 180) {
                return res.status(400).json({ message: 'Invalid GPS coordinates provided for current location origin.' });
            }

            resolvedOrigin = {
                type: 'current_location',
                name: origin.name || 'Current Location',
                latitude: oLat,
                longitude: oLng,
                accuracy: origin.accuracy !== undefined ? parseFloat(origin.accuracy) : null
            };
        } else {
            // Official Campus Location Origin
            const originId = origin._id || origin.id;
            if (originId && mongoose.Types.ObjectId.isValid(originId)) {
                const dbOrigin = await CampusLocation.findOne({
                    _id: originId,
                    verificationStatus: 'Approved',
                    isArchived: { $ne: true }
                }).lean();
                if (dbOrigin) {
                    resolvedOrigin = {
                        type: 'campus_location',
                        id: dbOrigin._id,
                        name: dbOrigin.name,
                        code: dbOrigin.code,
                        latitude: dbOrigin.latitude,
                        longitude: dbOrigin.longitude,
                        category: dbOrigin.category
                    };
                }
            }
            if (!resolvedOrigin && origin.name) {
                const dbOrigin = await CampusLocation.findOne({
                    name: origin.name,
                    verificationStatus: 'Approved',
                    isArchived: { $ne: true }
                }).lean();
                if (dbOrigin) {
                    resolvedOrigin = {
                        type: 'campus_location',
                        id: dbOrigin._id,
                        name: dbOrigin.name,
                        code: dbOrigin.code,
                        latitude: dbOrigin.latitude,
                        longitude: dbOrigin.longitude,
                        category: dbOrigin.category
                    };
                }
            }
            if (!resolvedOrigin && origin.latitude !== undefined && origin.longitude !== undefined) {
                resolvedOrigin = {
                    type: 'campus_location',
                    name: origin.name || 'Starting Point',
                    latitude: parseFloat(origin.latitude),
                    longitude: parseFloat(origin.longitude)
                };
            }
        }

        if (!resolvedOrigin) {
            return res.status(400).json({ message: 'Unable to resolve origin coordinates.' });
        }

        // 2. Resolve Destination: Official Campus Location
        const destId = destination._id || destination.id;
        if (destId && mongoose.Types.ObjectId.isValid(destId)) {
            const dbDest = await CampusLocation.findOne({
                _id: destId,
                verificationStatus: 'Approved',
                isArchived: { $ne: true }
            }).lean();
            if (dbDest) {
                resolvedDestination = {
                    type: 'campus_location',
                    id: dbDest._id,
                    name: dbDest.name,
                    code: dbDest.code,
                    latitude: dbDest.latitude,
                    longitude: dbDest.longitude,
                    category: dbDest.category
                };
            }
        }
        if (!resolvedDestination && destination.name) {
            const dbDest = await CampusLocation.findOne({
                name: destination.name,
                verificationStatus: 'Approved',
                isArchived: { $ne: true }
            }).lean();
            if (dbDest) {
                resolvedDestination = {
                    type: 'campus_location',
                    id: dbDest._id,
                    name: dbDest.name,
                    code: dbDest.code,
                    latitude: dbDest.latitude,
                    longitude: dbDest.longitude,
                    category: dbDest.category
                };
            }
        }
        if (!resolvedDestination && destination.latitude !== undefined && destination.longitude !== undefined) {
            resolvedDestination = {
                type: 'campus_location',
                name: destination.name || 'Destination',
                latitude: parseFloat(destination.latitude),
                longitude: parseFloat(destination.longitude)
            };
        }

        if (!resolvedDestination) {
            return res.status(404).json({ message: 'Destination is not an approved campus facility.' });
        }

        // 3. Calculate authoritative walking route
        const route = await calculateCampusRoute(resolvedOrigin, resolvedDestination);
        console.log(`[CampusNav][9] Final route response: distance = ${route.distanceText}, duration = ${route.walkingTimeText}, geometry points = ${route.pathCoordinates?.length}`);
        res.json(route);
    } catch (error) {
        console.error('[Route Calculation Error]:', error);
        res.status(400).json({ message: error.message });
    }
};

// @desc    Get user's next class and resolve its verified campus location
// @route   GET /api/locations/next-class
// @access  Private (Student & Faculty)
const getNextClassLocation = async (req, res) => {
    try {
        const user = req.user;
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const currentDay = days[new Date().getDay()];

        // If weekend, default to Monday
        const targetDay = (currentDay === 'Sunday') ? 'Monday' : currentDay;

        let targetRoomNumber = null;
        let subjectName = null;
        let slotTime = null;
        let foundSlot = false;

        if (user.role === 'student') {
            const tt = await Timetable.findOne({
                department: user.department,
                semester: user.semester,
                status: 'published'
            }).lean();

            if (tt) {
                const divSched = (tt.publishedSchedule || []).find(d => d.division === user.division);
                if (divSched) {
                    const daySched = (divSched.schedule || []).find(s => s.day === targetDay);
                    if (daySched) {
                        const nextSlot = (daySched.slots || []).find(slot => !slot.isEmpty && slot.subject);
                        if (nextSlot) {
                            foundSlot = true;
                            subjectName = nextSlot.subject;
                            slotTime = nextSlot.time || 'Next Slot';
                            targetRoomNumber = nextSlot.roomName ? nextSlot.roomName.trim() : null;
                        }
                    }
                }
            }
        } else if (user.role === 'faculty') {
            const timetables = await Timetable.find({
                department: user.department,
                status: 'published'
            }).lean();

            for (const tt of timetables) {
                for (const divSched of (tt.publishedSchedule || [])) {
                    const daySched = (divSched.schedule || []).find(s => s.day === targetDay);
                    if (daySched) {
                        const slot = (daySched.slots || []).find(s => !s.isEmpty && s.subject && s.teachingStaff?.toString() === user._id.toString());
                        if (slot) {
                            foundSlot = true;
                            subjectName = slot.subject;
                            slotTime = slot.time;
                            targetRoomNumber = slot.roomName ? slot.roomName.trim() : null;
                            break;
                        }
                    }
                }
                if (foundSlot) break;
            }
        }

        // Case D: No upcoming scheduled class
        if (!foundSlot || !subjectName) {
            return res.json({
                status: 'NO_UPCOMING_CLASS',
                hasClass: false,
                message: 'No upcoming scheduled class found on your timetable for today.'
            });
        }

        // Case C: Class exists in timetable, but no classroom or building has been assigned yet
        if (!targetRoomNumber) {
            return res.json({
                status: 'ROOM_NOT_ASSIGNED',
                hasClass: true,
                hasRoom: false,
                subject: subjectName,
                slotTime,
                message: `Your next class is ${subjectName}, but no classroom or building has been assigned yet.`
            });
        }

        // Resolve room through approved/verified CampusLocation
        const cleanRoom = targetRoomNumber.replace(/\s*\([^)]*\)\s*$/, '').trim();
        const matchedLocation = await CampusLocation.findOne({
            verificationStatus: { $in: ['Approved', 'Verified'] },
            $or: [
                { roomNumbers: new RegExp(`^${cleanRoom}$`, 'i') },
                { aliases: new RegExp(`^${cleanRoom}$`, 'i') },
                { code: new RegExp(`^${cleanRoom}$`, 'i') }
            ]
        });

        // Case B: Room is on timetable, but not yet mapped on the campus navigation system
        if (!matchedLocation) {
            return res.json({
                status: 'ROOM_NOT_MAPPED',
                hasClass: true,
                hasRoom: true,
                isVerifiedOnMap: false,
                subject: subjectName,
                roomNumber: cleanRoom,
                slotTime,
                message: `Your next class is ${subjectName} in Room ${cleanRoom}, but this classroom has not yet been mapped on the campus navigation system.`
            });
        }

        // Case A: Class + Room + Approved map location exists
        res.json({
            status: 'MAPPED',
            hasClass: true,
            hasRoom: true,
            isVerifiedOnMap: true,
            subject: subjectName,
            roomNumber: cleanRoom,
            slotTime,
            location: matchedLocation,
            message: `Your next class is ${subjectName} in Room ${cleanRoom} (${matchedLocation.buildingName || matchedLocation.name}).`
        });
    } catch (error) {
        console.error('[Next Class Location Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Suggest a location (User Contribution with AI Photo Analysis)
// @route   POST /api/locations/suggest
// @access  Private (All Authenticated Users)
const suggestLocation = async (req, res) => {
    try {
        const { name, category, latitude, longitude, description, images, roomNumber } = req.body;

        if (!name || !latitude || !longitude) {
            return res.status(400).json({ message: 'Name and approximate coordinates are required' });
        }

        // 1. Duplicate check
        const dupCheck = await checkDuplicateLocation(name, latitude, longitude, roomNumber);
        if (dupCheck.isDuplicate) {
            return res.status(409).json({
                message: `Duplicate location detected: ${dupCheck.reason}`,
                matchedLocation: dupCheck.matchedLocation
            });
        }

        // 2. AI Photo / Signage Analysis
        const aiAnalysis = analyzeLocationPhoto(name, category, description, images?.[0] || '');

        // 3. Create Pending Location Record
        const location = await CampusLocation.create({
            name,
            category: category || aiAnalysis.detectedCategory || 'Other',
            latitude,
            longitude,
            description: description || 'User contributed campus facility',
            roomNumbers: roomNumber ? [roomNumber] : [],
            aliases: [name],
            images: images || [],
            verificationStatus: 'Pending',
            source: 'User Contribution',
            contributedBy: req.user._id,
            aiAnalysis,
            lastVerifiedDate: new Date()
        });

        // 4. Notify Super Admin / Location Reviewers
        await Notification.create({
            title: 'New Campus Location Suggested',
            message: `User ${req.user.name} submitted "${name}" (${location.category}) for map verification.`,
            targetRole: 'admin',
            targetPosition: 'System Admin'
        });

        res.status(201).json({
            message: 'Location contribution submitted successfully! It is now pending human verification by campus administrators.',
            location
        });
    } catch (error) {
        console.error('[Suggest Location Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Report incorrect location information
// @route   POST /api/locations/report-incorrect
// @access  Private (All Authenticated Users)
const reportIncorrectLocation = async (req, res) => {
    try {
        const { locationId, reportType, details, suggestedCorrection } = req.body;

        const loc = await CampusLocation.findById(locationId);
        if (!loc) {
            return res.status(404).json({ message: 'Location not found' });
        }

        const report = await LocationReport.create({
            location: loc._id,
            locationName: loc.name,
            reportedBy: req.user._id,
            reportType,
            details,
            suggestedCorrection
        });

        // Notify Admin
        await Notification.create({
            title: `Location Issue Reported: ${loc.name}`,
            message: `Report filed by ${req.user.name}: ${details.slice(0, 100)}...`,
            targetRole: 'admin'
        });

        res.status(201).json({
            message: 'Thank you for your feedback. The report has been submitted to campus administrators for review.',
            report
        });
    } catch (error) {
        console.error('[Report Location Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Verify/Approve/Reject location contribution
// @route   PUT /api/locations/:id/verify
// @access  Private (Admin / Super Admin Only)
const verifyLocationContribution = async (req, res) => {
    try {
        const { action, reviewNotes, updatedName, updatedCategory } = req.body;
        const location = await CampusLocation.findById(req.params.id);

        if (!location) {
            return res.status(404).json({ message: 'Location not found' });
        }

        if (action === 'APPROVE') {
            // A user must never approve their own submission.
            if (location.contributedBy && location.contributedBy.toString() === req.user._id.toString()) {
                return res.status(403).json({ message: 'You cannot approve your own location submission.' });
            }
            location.verificationStatus = 'Approved';
            if (updatedName) location.name = updatedName;
            if (updatedCategory) location.category = updatedCategory;
            location.reviewNotes = reviewNotes || 'Approved by campus administrator.';
            location.reviewedBy = req.user._id;
            location.verifiedAt = new Date();
            location.lastVerifiedDate = new Date();
            location.history.push({
                action: 'Status Changed',
                field: 'verificationStatus',
                oldValue: 'Pending',
                newValue: 'Approved',
                changedBy: req.user._id,
                timestamp: new Date()
            });
            await location.save();

            // Notify contributor
            if (location.contributedBy) {
                await Notification.create({
                    title: 'Your Campus Location Suggestion was Approved!',
                    message: `"${location.name}" has been verified and is now live on the Parul University campus map.`,
                    targetUser: location.contributedBy
                });
            }

            return res.json({ message: 'Location verified and published to official campus map', location });
        } else if (action === 'REJECT') {
            location.verificationStatus = 'Rejected';
            location.reviewNotes = reviewNotes || 'Rejected during verification review.';
            location.reviewedBy = req.user._id;
            location.history.push({
                action: 'Status Changed',
                field: 'verificationStatus',
                oldValue: location.verificationStatus,
                newValue: 'Rejected',
                changedBy: req.user._id,
                timestamp: new Date()
            });
            await location.save();

            if (location.contributedBy) {
                await Notification.create({
                    title: 'Location Contribution Update',
                    message: `Your suggestion for "${location.name}" could not be approved at this time: ${reviewNotes || 'Verification criteria not met.'}`,
                    targetUser: location.contributedBy
                });
            }

            return res.json({ message: 'Location suggestion marked as rejected', location });
        } else {
            return res.status(400).json({ message: 'Invalid verification action. Use APPROVE or REJECT.' });
        }
    } catch (error) {
        console.error('[Verify Location Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get admin contributions and review queue
// @route   GET /api/locations/admin/queue
// @access  Private (Admin Only)
const getAdminContributionsQueue = async (req, res) => {    try {
        const pendingLocations = await CampusLocation.find({ verificationStatus: { $in: ['Pending', 'Under Review'] } })
            .populate('contributedBy', 'name email role department')
            .sort({ createdAt: -1 });

        const reports = await LocationReport.find({ status: 'Pending' })
            .populate('reportedBy', 'name email role')
            .populate('location', 'name category')
            .sort({ createdAt: -1 });

        res.json({
            pendingCount: pendingLocations.length,
            reportsCount: reports.length,
            pendingLocations,
            reports
        });
    } catch (error) {
        console.error('[Admin Queue Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Admin directly creates AND verifies a precise campus location
// @route   POST /api/locations/admin/add
// @access  Private (Admin / Super Admin Only)
const adminAddLocation = async (req, res) => {
    try {
        const { name, code, category, latitude, longitude, buildingName, floor, roomNumbers, aliases, description, images } = req.body;

        if (!name || !latitude || !longitude) {
            return res.status(400).json({ message: 'Name and precise coordinates are required' });
        }

        if (!validateCoordinates(latitude, longitude)) {
            return res.status(400).json({ message: 'Invalid coordinates provided. Ensure latitude and longitude are within valid ranges.' });
        }

        // Duplicate prevention before creating an official record
        const dupCheck = await checkDuplicateLocation(name, latitude, longitude, (roomNumbers && roomNumbers[0]) || '');
        if (dupCheck.isDuplicate) {
            return res.status(409).json({
                message: `Duplicate location detected: ${dupCheck.reason}`,
                matchedLocation: dupCheck.matchedLocation
            });
        }

        const location = await CampusLocation.create({
            name,
            code,
            category: category || 'Other',
            latitude,
            longitude,
            buildingName: buildingName || '',
            floor: floor || 'Ground Floor',
            roomNumbers: roomNumbers && roomNumbers.length ? roomNumbers : [],
            aliases: Array.isArray(aliases) ? aliases : (name ? [name] : []),
            description: description || '',
            images: images || [],
            verificationStatus: 'Approved', // Admin-authorized location is official immediately
            source: 'ADMIN',
            reviewedBy: req.user._id,
            verifiedAt: new Date(),
            lastVerifiedDate: new Date(),
            history: [{
                action: 'Created',
                field: 'location',
                newValue: name,
                newCoordinates: { latitude, longitude },
                changedBy: req.user._id,
                timestamp: new Date()
            }]
        });

        res.status(201).json({
            message: 'Campus location added successfully.',
            location
        });
    } catch (error) {
        console.error('[Admin Add Location Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    List valid location categories (single source of truth for the UI)
// @route   GET /api/locations/categories
// @access  Private
const getLocationCategories = async (req, res) => {
    try {
        const schemaCategories = CampusLocation.schema.path('category').enumValues || [];
        const dbCategories = await CampusLocation.distinct('category');
        const categorySet = new Set([...schemaCategories, ...(dbCategories || [])]);
        const categories = Array.from(categorySet).filter(Boolean).sort();
        res.json(categories);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Admin view ALL campus locations with status/archived filters
// @route   GET /api/locations/admin/all?status=&category=&search=&archived=
// @access  Private (Admin Only)
const getAdminAllLocations = async (req, res) => {
    try {
        const { status, category, search, archived } = req.query;
        const query = {};

        if (status && status !== 'All') {
            query.verificationStatus = status;
        }
        if (category && category !== 'All') {
            query.category = category;
        }
        // archived: true => only archived; false/'All'/undefined => non-archived (default)
        if (archived === 'true') {
            query.isArchived = true;
        } else if (!archived || archived === 'false' || archived === 'All') {
            query.isArchived = { $ne: true };
        }

        if (search && search.trim()) {
            const regex = new RegExp(escapeRegex(search.trim()), 'i');
            query.$or = [
                { name: regex },
                { code: regex },
                { roomNumbers: regex },
                { aliases: regex },
                { description: regex }
            ];
        }

        const locations = await CampusLocation.find(query)
            .populate('contributedBy', 'name email')
            .populate('reviewedBy', 'name email')
            .sort({ verificationStatus: 1, category: 1, name: 1 });

        res.json({
            total: locations.length,
            locations
        });
    } catch (error) {
        console.error('[Admin All Locations Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Admin dashboard stats for Campus Location Management
// @route   GET /api/locations/admin/stats
// @access  Private (Admin Only)
const getAdminLocationStats = async (req, res) => {
    try {
        const counts = {};
        for (const status of ['Approved', 'Pending', 'Under Review', 'Rejected', 'Outdated']) {
            counts[status] = await CampusLocation.countDocuments({ verificationStatus: status, isArchived: { $ne: true } });
        }
        counts['Archived'] = await CampusLocation.countDocuments({ isArchived: true });
        counts['Total'] = await CampusLocation.countDocuments({});
        counts['PendingCorrections'] = await LocationReport.countDocuments({ status: 'Pending' });
        res.json(counts);
    } catch (error) {
        console.error('[Admin Location Stats Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Super Admin edits an existing location (rename, category, building, floor, rooms, aliases, description, images, coordinates)
// @route   PUT /api/locations/:id
// @access  Private (Super Admin Only)
const adminEditLocation = async (req, res) => {
    try {
        const {
            name, code, category, buildingName, floor, roomNumbers,
            aliases, description, images, latitude, longitude
        } = req.body;

        const location = await CampusLocation.findById(req.params.id);
        if (!location) {
            return res.status(404).json({ message: 'Location not found' });
        }

        const history = [];
        const record = field => (oldV, newV) => {
            if (JSON.stringify(oldV) !== JSON.stringify(newV)) {
                history.push({ action: 'Edited', field, oldValue: oldV, newValue: newV, changedBy: req.user._id, timestamp: new Date() });
            }
        };

        const recName = record('name');
        const recCat = record('category');
        const recCode = record('code');
        const recBuild = record('buildingName');
        const recFloor = record('floor');
        const recRooms = record('roomNumbers');
        const recAliases = record('aliases');
        const recDesc = record('description');
        const recImg = record('images');

        if (name !== undefined) { recName(location.name, name); location.name = name; }
        if (code !== undefined) { recCode(location.code, code); location.code = code; }
        if (category !== undefined) { recCat(location.category, category); location.category = category; }
        if (buildingName !== undefined) { recBuild(location.buildingName, buildingName); location.buildingName = buildingName; }
        if (floor !== undefined) { recFloor(location.floor, floor); location.floor = floor; }
        if (roomNumbers !== undefined) { recRooms(location.roomNumbers, roomNumbers); location.roomNumbers = roomNumbers; }
        if (aliases !== undefined) { recAliases(location.aliases, aliases); location.aliases = aliases; }
        if (description !== undefined) { recDesc(location.description, description); location.description = description; }
        if (images !== undefined) { recImg(location.images, images); location.images = images; }

        if (latitude !== undefined && longitude !== undefined) {
            if (!validateCoordinates(latitude, longitude)) {
                return res.status(400).json({ message: 'Invalid coordinates provided.' });
            }
            if (location.latitude !== latitude || location.longitude !== longitude) {
                history.push({
                    action: 'Moved',
                    field: 'coordinates',
                    oldCoordinates: { latitude: location.latitude, longitude: location.longitude },
                    newCoordinates: { latitude, longitude },
                    changedBy: req.user._id,
                    timestamp: new Date()
                });
                location.latitude = latitude;
                location.longitude = longitude;
            }
        }

        if (history.length) {
            location.history.push(...history);
            location.lastVerifiedDate = new Date();
        }

        await location.save();
        res.json({ message: 'Campus location updated successfully.', location });
    } catch (error) {
        console.error('[Admin Edit Location Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Super Admin deletes an official campus location
// @route   DELETE /api/locations/:id
// @access  Private (Super Admin Only)
const adminDeleteLocation = async (req, res) => {
    try {
        const location = await CampusLocation.findById(req.params.id);
        if (!location) {
            return res.status(404).json({ message: 'Campus location not found.' });
        }

        const locationName = location.name;
        const deletedLocationId = location._id.toString();

        // Delete the exact record by ID as well as any legacy duplicate records with the exact same name and coordinates
        await CampusLocation.deleteMany({
            $or: [
                { _id: location._id },
                { name: location.name, latitude: location.latitude, longitude: location.longitude }
            ]
        });

        res.json({
            success: true,
            message: 'Campus location deleted successfully.',
            deletedLocationId,
            deletedId: deletedLocationId,
            name: locationName
        });
    } catch (error) {
        console.error('[Admin Delete Location Error]:', error);
        res.status(500).json({ message: 'Unable to delete campus location. Please try again.' });
    }
};



// @desc    Admin repositions (moves the pin) of an existing location — stores REAL clicked coordinates
// @route   PUT /api/locations/:id/reposition
// @access  Private (Admin Only)
const adminRepositionLocation = async (req, res) => {
    try {
        const { latitude, longitude } = req.body;

        if (!latitude || !longitude) {
            return res.status(400).json({ message: 'New coordinates are required.' });
        }
        if (!validateCoordinates(latitude, longitude)) {
            return res.status(400).json({ message: 'Invalid coordinates provided.' });
        }

        const location = await CampusLocation.findById(req.params.id);
        if (!location) {
            return res.status(404).json({ message: 'Location not found' });
        }

        // Store the EXACT clicked position (no snapping).
        location.history.push({
            action: 'Moved',
            field: 'coordinates',
            oldCoordinates: { latitude: location.latitude, longitude: location.longitude },
            newCoordinates: { latitude, longitude },
            changedBy: req.user._id,
            timestamp: new Date()
        });

        location.latitude = latitude;
        location.longitude = longitude;
        location.lastVerifiedDate = new Date();
        await location.save();

        res.json({ message: 'Location pin repositioned with the exact clicked coordinates.', location });
    } catch (error) {
        console.error('[Admin Reposition Location Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Admin sets location status (approve/reject/outdated/pending) and archive/restore
// @route   PUT /api/locations/:id/status
// @access  Private (Admin Only)
const adminSetLocationStatus = async (req, res) => {
    try {
        const { status, archive, reviewNotes } = req.body;
        const location = await CampusLocation.findById(req.params.id);
        if (!location) {
            return res.status(404).json({ message: 'Location not found' });
        }

        const validStatuses = ['Approved', 'Pending', 'Under Review', 'Rejected', 'Outdated'];
        if (status) {
            if (!validStatuses.includes(status)) {
                return res.status(400).json({ message: 'Invalid status.' });
            }
            // A user must never approve their own submission.
            if (status === 'Approved' &&
                location.contributedBy &&
                location.contributedBy.toString() === req.user._id.toString()) {
                return res.status(403).json({ message: 'You cannot approve your own location submission.' });
            }
            location.history.push({
                action: 'Status Changed',
                field: 'verificationStatus',
                oldValue: location.verificationStatus,
                newValue: status,
                changedBy: req.user._id,
                timestamp: new Date()
            });
            location.verificationStatus = status;
            if (status === 'Approved') {
                location.reviewedBy = req.user._id;
                location.verifiedAt = new Date();
                location.lastVerifiedDate = new Date();
            }
        }

        if (archive === true || archive === false) {
            if (archive !== location.isArchived) {
                location.history.push({
                    action: archive ? 'Archived' : 'Restored',
                    field: 'isArchived',
                    oldValue: location.isArchived,
                    newValue: archive,
                    changedBy: req.user._id,
                    timestamp: new Date()
                });
                location.isArchived = archive;
                location.archivedAt = archive ? new Date() : null;
            }
        }

        if (reviewNotes !== undefined) location.reviewNotes = reviewNotes;

        await location.save();

        // Notify contributor if status changed by admin
        if (status && location.contributedBy) {
            try {
                if (status === 'Approved') {
                    await Notification.create({
                        title: 'Campus Location Approved!',
                        message: `Your suggestion for "${location.name}" has been approved and is now live on the Parul University campus map.`,
                        targetUser: location.contributedBy,
                        targetRole: 'student'
                    });
                } else if (status === 'Rejected') {
                    await Notification.create({
                        title: 'Campus Location Suggestion Rejected',
                        message: `Your suggestion for "${location.name}" was rejected${reviewNotes ? `: ${reviewNotes}` : '.'}`,
                        targetUser: location.contributedBy,
                        targetRole: 'student'
                    });
                }
            } catch (err) {
                console.error('[Notification Trigger Error]:', err);
            }
        }

        res.json({ message: 'Location status updated.', location });
    } catch (error) {
        console.error('[Admin Set Location Status Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get current user's submitted location suggestions
// @route   GET /api/locations/my-suggestions
// @access  Private (All Authenticated Users)
const getMyLocationSuggestions = async (req, res) => {
    try {
        const suggestions = await CampusLocation.find({
            contributedBy: req.user._id
        }).sort({ createdAt: -1 });

        res.json({
            count: suggestions.length,
            suggestions
        });
    } catch (error) {
        console.error('[My Suggestions Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get a location's full history / audit trail
// @route   GET /api/locations/:id/history
// @access  Private (Admin Only)
const getLocationHistory = async (req, res) => {
    try {
        const location = await CampusLocation.findById(req.params.id)
            .populate('history.changedBy', 'name email');
        if (!location) {
            return res.status(404).json({ message: 'Location not found' });
        }
        res.json({
            name: location.name,
            latitude: location.latitude,
            longitude: location.longitude,
            verificationStatus: location.verificationStatus,
            isArchived: location.isArchived,
            history: location.history || []
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get the full campus location review/history ledger for Review Contributions
// @route   GET /api/locations/admin/review-history
// @access  Private (Admin Only)
const getReviewHistory = async (req, res) => {
    try {
        const locations = await CampusLocation.find({})
            .populate('contributedBy', 'name email role')
            .populate('reviewedBy', 'name email role')
            .sort({ updatedAt: -1 });

        const ledger = locations.map(loc => {
            const history = (loc.history || []).slice();
            // Original (as first recorded) vs final (current) values
            let originalCoordinates = { latitude: loc.latitude, longitude: loc.longitude };
            let originalName = loc.name;
            const moved = history.find(h => h.field === 'coordinates' && h.oldCoordinates);
            if (moved) originalCoordinates = moved.oldCoordinates;
            const created = history.find(h => h.action === 'Created' && h.newValue);
            if (created) originalName = String(created.newValue);

            return {
                _id: loc._id,
                name: loc.name,
                originalName,
                code: loc.code,
                category: loc.category,
                source: loc.source,
                verificationStatus: loc.verificationStatus,
                isArchived: loc.isArchived,
                buildingName: loc.buildingName,
                floor: loc.floor,
                roomNumbers: loc.roomNumbers,
                description: loc.description,
                images: loc.images,
                contributedBy: loc.contributedBy,
                reviewedBy: loc.reviewedBy,
                reviewNotes: loc.reviewNotes,
                createdAt: loc.createdAt,
                updatedAt: loc.updatedAt,
                verifiedAt: loc.verifiedAt || loc.lastVerifiedDate,
                finalCoordinates: { latitude: loc.latitude, longitude: loc.longitude },
                originalCoordinates,
                history: history.reverse()
            };
        });

        res.json({ total: ledger.length, ledger });
    } catch (error) {
        console.error('[Review History Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    getLocations,
    getLocationById,
    searchLocations,
    getRoute,
    getNextClassLocation,
    suggestLocation,
    reportIncorrectLocation,
    verifyLocationContribution,
    getAdminContributionsQueue,
    adminAddLocation,
    getLocationCategories,
    getAdminAllLocations,
    getAdminLocationStats,
    adminEditLocation,
    adminDeleteLocation,
    adminRepositionLocation,
    adminSetLocationStatus,
    getLocationHistory,
    getReviewHistory,
    getMyLocationSuggestions
};

