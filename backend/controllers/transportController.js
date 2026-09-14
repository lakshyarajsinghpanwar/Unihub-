const mongoose = require('mongoose');
const TransportVehicle = require('../models/TransportVehicle');
const TransportRoute = require('../models/TransportRoute');
const TransportDriver = require('../models/TransportDriver');
const TransportSchedule = require('../models/TransportSchedule');
const TransportRegistration = require('../models/TransportRegistration');
const TransportMaintenance = require('../models/TransportMaintenance');
const Notification = require('../models/Notification');
const User = require('../models/User');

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

// ---------------------------------------------------------------- shared ----

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const timeToMinutes = t => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
};
const overlaps = (aDep, aArr, bDep, bArr) => aDep < bArr && bDep < aArr;

const ensureVehicleExists = async (id, { forSchedule = false } = {}) => {
    if (!isObjectId(id)) return null;
    const v = await TransportVehicle.findById(id).lean();
    if (!v) return null;
    if (forSchedule && v.status !== 'Active') {
        const message = v.status === 'In Maintenance'
            ? 'Vehicle is currently In Maintenance and cannot be scheduled'
            : `Vehicle is ${v.status} and cannot be scheduled`;
        return { error: message };
    }
    return v;
};

const ensureDriverExists = async (id) => {
    if (!isObjectId(id)) return null;
    const d = await TransportDriver.findById(id).lean();
    if (!d) return null;
    if (d.status !== 'Active') {
        return { error: `Driver is ${d.status.toLowerCase()} and cannot be assigned` };
    }
    if (d.licenseExpiry && new Date(d.licenseExpiry) < new Date()) {
        const expStr = new Date(d.licenseExpiry).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        return { error: `Driver licence expired on ${expStr} and cannot be assigned` };
    }
    return d;
};

const ensureRouteExists = async (id) => {
    if (!isObjectId(id)) return null;
    const r = await TransportRoute.findById(id).lean();
    if (!r) return null;
    if (r.status !== 'Active') {
        return { error: 'Route is inactive and cannot be used' };
    }
    return r;
};

const findScheduleConflicts = async ({ day, date, vehicle, driver, departureTime, arrivalTime, excludeId }) => {
    const candidates = await TransportSchedule.find({
        status: 'Scheduled',
        $or: [{ day }, ...(date ? [{ date }] : [])]
    }).lean();

    for (const s of candidates) {
        if (excludeId && String(s._id) === String(excludeId)) continue;
        if (String(s.vehicle) === String(vehicle) && overlaps(timeToMinutes(s.departureTime), timeToMinutes(s.arrivalTime), timeToMinutes(departureTime), timeToMinutes(arrivalTime))) {
            return `Vehicle is already scheduled on ${s.day || s.date} ${s.departureTime}-${s.arrivalTime} (trip ${s.tripType})`;
        }
        if (String(s.driver) === String(driver) && overlaps(timeToMinutes(s.departureTime), timeToMinutes(s.arrivalTime), timeToMinutes(departureTime), timeToMinutes(arrivalTime))) {
            return `Driver is already scheduled on ${s.day || s.date} ${s.departureTime}-${s.arrivalTime} (trip ${s.tripType})`;
        }
    }
    return null;
};

const isDuplicateKeyError = err => err && err.code === 11000;

// --------------------------------------------------------------- summary ----

// @desc    Dashboard summary counts
// @route   GET /api/transport/summary
// @access  Private/Transport Manager
const getSummary = asyncHandler(async (req, res) => {
    const [
        vehicles,
        routes,
        drivers,
        scheduledTrips,
        pendingRegistrations,
        openMaintenance
    ] = await Promise.all([
        TransportVehicle.find().lean(),
        TransportRoute.find().lean(),
        TransportDriver.find().lean(),
        TransportSchedule.find({ status: 'Scheduled' }).lean(),
        TransportRegistration.find({ status: 'Pending' }).lean(),
        TransportMaintenance.find({ status: { $in: ['Scheduled', 'In Progress'] } }).lean()
    ]);

    res.json({
        vehicles: {
            total: vehicles.length,
            active: vehicles.filter(v => v.status === 'Active').length,
            inMaintenance: vehicles.filter(v => v.status === 'In Maintenance').length,
            retired: vehicles.filter(v => v.status === 'Retired').length
        },
        routes: {
            total: routes.length,
            active: routes.filter(r => r.status === 'Active').length
        },
        drivers: {
            total: drivers.length,
            active: drivers.filter(d => d.status === 'Active').length
        },
        scheduledTrips: scheduledTrips.length,
        pendingRegistrations: pendingRegistrations.length,
        openMaintenance: openMaintenance.length
    });
});

// ---------------------------------------------------------------- vehicles ----

// @desc    List / search / filter vehicles
// @route   GET /api/transport/vehicles
const getVehicles = asyncHandler(async (req, res) => {
    const { search, status, type } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (type) filter.type = type;
    if (search) {
        filter.$or = [
            { registrationNumber: { $regex: search, $options: 'i' } },
            { vehicleId: { $regex: search, $options: 'i' } },
            { modelName: { $regex: search, $options: 'i' } }
        ];
    }

    const vehicles = await TransportVehicle.find(filter)
        .populate('assignedRoute', 'routeNumber routeName origin destination')
        .populate('assignedDriver', 'name phone')
        .sort({ createdAt: -1 });

    res.json(vehicles);
});

// @desc    Get single vehicle
// @route   GET /api/transport/vehicles/:id
const getVehicleById = asyncHandler(async (req, res) => {
    const vehicle = await TransportVehicle.findById(req.params.id)
        .populate('assignedRoute', 'routeNumber routeName origin destination')
        .populate('assignedDriver', 'name phone licenseNumber');

    if (!vehicle) notFound(res, 'Vehicle not found');

    const openMaintenance = await TransportMaintenance.find({
        vehicle: vehicle._id,
        status: { $in: ['Scheduled', 'In Progress'] }
    }).lean();

    res.json({ ...vehicle.toObject(), openMaintenance });
});

// @desc    Create vehicle
// @route   POST /api/transport/vehicles
const createVehicle = asyncHandler(async (req, res) => {
    const {
        registrationNumber,
        type,
        modelName,
        seatingCapacity,
        status,
        assignedRoute,
        assignedDriver,
        purchaseDate,
        insuranceExpiry,
        fitnessExpiry,
        permitExpiry,
        notes
    } = req.body;

    if (!registrationNumber || !type) {
        badRequest(res, 'Registration number and vehicle type are required');
    }
    if (status && !['Active', 'In Maintenance', 'Inactive', 'Retired'].includes(status)) {
        badRequest(res, 'Invalid vehicle status');
    }

    if (assignedRoute) {
        const route = await ensureRouteExists(assignedRoute);
        if (route && route.error) badRequest(res, route.error);
        if (!route) badRequest(res, 'Assigned route does not exist');
    }
    if (assignedDriver) {
        const driver = await ensureDriverExists(assignedDriver);
        if (driver && driver.error) badRequest(res, driver.error);
        if (!driver) badRequest(res, 'Assigned driver does not exist');
    }

    const last = await TransportVehicle.findOne().sort({ vehicleId: -1 }).lean();
    let seq = 1;
    if (last && last.vehicleId) {
        const parsed = parseInt(String(last.vehicleId).split('-')[1], 10);
        if (!isNaN(parsed)) seq = parsed + 1;
    }
    const vehicleId = `VH-${String(seq).padStart(4, '0')}`;

    try {
        const vehicle = await TransportVehicle.create({
            vehicleId,
            registrationNumber,
            type,
            modelName,
            seatingCapacity,
            status: status || 'Active',
            assignedRoute: assignedRoute || undefined,
            assignedDriver: assignedDriver || undefined,
            purchaseDate: purchaseDate || undefined,
            insuranceExpiry: insuranceExpiry || undefined,
            fitnessExpiry: fitnessExpiry || undefined,
            permitExpiry: permitExpiry || undefined,
            notes
        });
        res.status(201).json(vehicle);
    } catch (err) {
        if (isDuplicateKeyError(err)) {
            badRequest(res, 'A vehicle with this registration number already exists');
        }
        throw err;
    }
});

// @desc    Update vehicle
// @route   PATCH /api/transport/vehicles/:id
const updateVehicle = asyncHandler(async (req, res) => {
    const vehicle = await TransportVehicle.findById(req.params.id);
    if (!vehicle) notFound(res, 'Vehicle not found');

    const updatable = [
        'registrationNumber', 'type', 'modelName', 'seatingCapacity', 'status',
        'assignedRoute', 'assignedDriver', 'purchaseDate', 'insuranceExpiry',
        'fitnessExpiry', 'permitExpiry', 'notes'
    ];
    updatable.forEach(k => {
        if (req.body[k] !== undefined) vehicle[k] = req.body[k];
    });

    if (req.body.assignedRoute !== undefined) {
        if (!req.body.assignedRoute) {
            vehicle.assignedRoute = undefined;
        } else {
            const route = await ensureRouteExists(req.body.assignedRoute);
            if (route && route.error) badRequest(res, route.error);
            if (!route) badRequest(res, 'Assigned route does not exist');
            vehicle.assignedRoute = req.body.assignedRoute;
        }
    }
    if (req.body.assignedDriver !== undefined) {
        if (!req.body.assignedDriver) {
            vehicle.assignedDriver = undefined;
        } else {
            const driver = await ensureDriverExists(req.body.assignedDriver);
            if (driver && driver.error) badRequest(res, driver.error);
            if (!driver) badRequest(res, 'Assigned driver does not exist');
            vehicle.assignedDriver = req.body.assignedDriver;
        }
    }
    if (req.body.seatingCapacity !== undefined && req.body.seatingCapacity !== '' && Number(req.body.seatingCapacity) < 1) {
        badRequest(res, 'Seating capacity must be at least 1');
    }

    try {
        await vehicle.save();
        const populated = await TransportVehicle.findById(vehicle._id)
            .populate('assignedRoute', 'routeNumber routeName origin destination')
            .populate('assignedDriver', 'name phone');
        res.json(populated);
    } catch (err) {
        if (isDuplicateKeyError(err)) {
            badRequest(res, 'A vehicle with this registration number already exists');
        }
        throw err;
    }
});

// @desc    Deactivate / retire a vehicle
// @route   POST /api/transport/vehicles/:id/deactivate
const deactivateVehicle = asyncHandler(async (req, res) => {
    const vehicle = await TransportVehicle.findById(req.params.id);
    if (!vehicle) notFound(res, 'Vehicle not found');

    const target = req.body.status || 'Retired';
    if (!['Retired', 'Inactive', 'In Maintenance'].includes(target)) {
        badRequest(res, 'Invalid target status for deactivation');
    }
    vehicle.status = target;
    await vehicle.save();
    res.json({ message: `Vehicle marked as ${target}`, vehicle });
});

// ------------------------------------------------------------------- routes ----

// @desc    List routes
// @route   GET /api/transport/routes
const getRoutes = asyncHandler(async (req, res) => {
    const { search, status } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (search) {
        filter.$or = [
            { routeNumber: { $regex: search, $options: 'i' } },
            { routeName: { $regex: search, $options: 'i' } },
            { origin: { $regex: search, $options: 'i' } },
            { destination: { $regex: search, $options: 'i' } }
        ];
    }

    const routes = await TransportRoute.find(filter)
        .populate('assignedVehicle', 'registrationNumber modelName status')
        .populate('assignedDriver', 'name phone')
        .sort({ createdAt: -1 });

    res.json(routes);
});

// @desc    Get single route
// @route   GET /api/transport/routes/:id
const getRouteById = asyncHandler(async (req, res) => {
    const route = await TransportRoute.findById(req.params.id)
        .populate('assignedVehicle', 'registrationNumber modelName status')
        .populate('assignedDriver', 'name phone');

    if (!route) notFound(res, 'Route not found');
    res.json(route);
});

// @desc    Create route
// @route   POST /api/transport/routes
const createRoute = asyncHandler(async (req, res) => {
    const { routeNumber, routeName, origin, destination, stops, assignedVehicle, assignedDriver, status } = req.body;

    if (!routeNumber || !origin || !destination) {
        badRequest(res, 'Route number, origin and destination are required');
    }
    if (stops && !Array.isArray(stops)) {
        badRequest(res, 'Stops must be an ordered list');
    }
    const orderedStops = stops || [];
    const orders = orderedStops.map(s => s.order).filter(n => n !== undefined && n !== null);
    if (new Set(orders).size !== orders.length) {
        badRequest(res, 'Stop orders must be unique');
    }

    if (assignedVehicle) {
        const vehicle = await ensureVehicleExists(assignedVehicle, { forSchedule: true });
        if (vehicle && vehicle.error) badRequest(res, vehicle.error);
        if (!vehicle) badRequest(res, 'Assigned vehicle does not exist');
    }
    if (assignedDriver) {
        const driver = await ensureDriverExists(assignedDriver);
        if (driver && driver.error) badRequest(res, driver.error);
        if (!driver) badRequest(res, 'Assigned driver does not exist');
    }

    const duplicate = await TransportRoute.findOne({
        origin: { $regex: `^${origin.trim()}$`, $options: 'i' },
        destination: { $regex: `^${destination.trim()}$`, $options: 'i' }
    }).collation({ locale: 'en', strength: 1 }).lean();
    if (duplicate && routeName && duplicate.routeName && String(duplicate.routeName).toLowerCase() === String(routeName).toLowerCase()) {
        badRequest(res, `A route from ${origin} to ${destination} already exists (${duplicate.routeNumber})`);
    }

    try {
        const route = await TransportRoute.create({
            routeNumber,
            routeName,
            origin,
            destination,
            stops: orderedStops,
            assignedVehicle: assignedVehicle || undefined,
            assignedDriver: assignedDriver || undefined,
            status: status || 'Active'
        });
        res.status(201).json(route);
    } catch (err) {
        if (isDuplicateKeyError(err)) {
            badRequest(res, 'A route with this route number already exists');
        }
        throw err;
    }
});

// @desc    Update route
// @route   PATCH /api/transport/routes/:id
const updateRoute = asyncHandler(async (req, res) => {
    const route = await TransportRoute.findById(req.params.id);
    if (!route) notFound(res, 'Route not found');

    const updatable = ['routeNumber', 'routeName', 'origin', 'destination', 'stops', 'status'];
    updatable.forEach(k => {
        if (req.body[k] !== undefined) route[k] = req.body[k];
    });

    if (req.body.assignedVehicle !== undefined) {
        if (!req.body.assignedVehicle) {
            route.assignedVehicle = undefined;
        } else {
            const vehicle = await ensureVehicleExists(req.body.assignedVehicle, { forSchedule: true });
            if (vehicle && vehicle.error) badRequest(res, vehicle.error);
            if (!vehicle) badRequest(res, 'Assigned vehicle does not exist');
            route.assignedVehicle = req.body.assignedVehicle;
        }
    }
    if (req.body.assignedDriver !== undefined) {
        if (!req.body.assignedDriver) {
            route.assignedDriver = undefined;
        } else {
            const driver = await ensureDriverExists(req.body.assignedDriver);
            if (driver && driver.error) badRequest(res, driver.error);
            if (!driver) badRequest(res, 'Assigned driver does not exist');
            route.assignedDriver = req.body.assignedDriver;
        }
    }
    if (route.stops && Array.isArray(route.stops)) {
        const orders = route.stops.map(s => s.order).filter(n => n !== undefined && n !== null);
        if (new Set(orders).size !== orders.length) badRequest(res, 'Stop orders must be unique');
    }

    try {
        await route.save();
        const populated = await TransportRoute.findById(route._id)
            .populate('assignedVehicle', 'registrationNumber modelName status')
            .populate('assignedDriver', 'name phone');
        res.json(populated);
    } catch (err) {
        if (isDuplicateKeyError(err)) {
            badRequest(res, 'A route with this route number already exists');
        }
        throw err;
    }
});

// @desc    Deactivate / activate a route
// @route   POST /api/transport/routes/:id/deactivate | /activate
const setRouteStatus = asyncHandler(async (req, res) => {
    const route = await TransportRoute.findById(req.params.id);
    if (!route) notFound(res, 'Route not found');

    const status = req.body.status || (req.path.endsWith('/activate') ? 'Active' : 'Inactive');
    if (!['Active', 'Inactive'].includes(status)) badRequest(res, 'Invalid route status');
    route.status = status;
    await route.save();
    res.json({ message: route.status === 'Active' ? 'Route activated' : 'Route deactivated', route });
});

// ------------------------------------------------------------------ drivers ----

// @desc    List drivers
// @route   GET /api/transport/drivers
const getDrivers = asyncHandler(async (req, res) => {
    const { search, status } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (search) {
        filter.$or = [
            { name: { $regex: search, $options: 'i' } },
            { phone: { $regex: search, $options: 'i' } },
            { licenseNumber: { $regex: search, $options: 'i' } }
        ];
    }

    const drivers = await TransportDriver.find(filter).sort({ createdAt: -1 }).lean();
    const driverIds = drivers.map(d => d._id);
    const routeAssignments = await TransportRoute.find({ assignedDriver: { $in: driverIds } })
        .select('routeNumber routeName origin destination assignedVehicle status')
        .populate('assignedVehicle', 'registrationNumber')
        .lean();

    const enriched = drivers.map(d => ({
        ...d,
        assignedRoutes: routeAssignments.filter(r => String(r.assignedDriver) === String(d._id))
    }));
    res.json(enriched);
});

// @desc    Get single driver
// @route   GET /api/transport/drivers/:id
const getDriverById = asyncHandler(async (req, res) => {
    const driver = await TransportDriver.findById(req.params.id).lean();
    if (!driver) notFound(res, 'Driver not found');

    const assignedRoutes = await TransportRoute.find({ assignedDriver: driver._id, status: 'Active' })
        .select('routeNumber routeName origin destination assignedVehicle status')
        .populate('assignedVehicle', 'registrationNumber')
        .lean();

    res.json({ ...driver, assignedRoutes });
});

// @desc    Create driver
// @route   POST /api/transport/drivers
const createDriver = asyncHandler(async (req, res) => {
    const { name, phone, licenseNumber, licenseExpiry, status, userId, notes } = req.body;
    if (!name) badRequest(res, 'Driver name is required');

    if (userId) {
        if (!isObjectId(userId)) badRequest(res, 'Invalid linked user');
        const user = await User.findById(userId).lean();
        if (!user) badRequest(res, 'Linked user does not exist');
    }

    try {
        const driver = await TransportDriver.create({
            name,
            phone,
            licenseNumber,
            licenseExpiry: licenseExpiry || undefined,
            status: status || 'Active',
            userId: userId || undefined,
            notes
        });
        res.status(201).json(driver);
    } catch (err) {
        if (isDuplicateKeyError(err)) {
            badRequest(res, 'A driver with this licence number already exists');
        }
        throw err;
    }
});

// @desc    Update driver
// @route   PATCH /api/transport/drivers/:id
const updateDriver = asyncHandler(async (req, res) => {
    const driver = await TransportDriver.findById(req.params.id);
    if (!driver) notFound(res, 'Driver not found');

    const updatable = ['name', 'phone', 'licenseNumber', 'licenseExpiry', 'status', 'notes'];
    updatable.forEach(k => {
        if (req.body[k] !== undefined) driver[k] = req.body[k];
    });

    try {
        await driver.save();
        res.json(driver);
    } catch (err) {
        if (isDuplicateKeyError(err)) {
            badRequest(res, 'A driver with this licence number already exists');
        }
        throw err;
    }
});

// @desc    Deactivate / activate a driver
// @route   POST /api/transport/drivers/:id/deactivate | /activate
const setDriverStatus = asyncHandler(async (req, res) => {
    const driver = await TransportDriver.findById(req.params.id);
    if (!driver) notFound(res, 'Driver not found');

    const status = req.body.status || (req.path.endsWith('/activate') ? 'Active' : 'Inactive');
    if (!['Active', 'Inactive'].includes(status)) badRequest(res, 'Invalid driver status');
    driver.status = status;
    await driver.save();
    res.json({ message: driver.status === 'Active' ? 'Driver activated' : 'Driver deactivated', driver });
});

// ---------------------------------------------------------------- schedules ----

// @desc    List schedules
// @route   GET /api/transport/schedules
const getSchedules = asyncHandler(async (req, res) => {
    const { day, route, vehicle, driver, status, date } = req.query;
    const filter = {};
    if (day) filter.day = day;
    if (route) filter.route = route;
    if (vehicle) filter.vehicle = vehicle;
    if (driver) filter.driver = driver;
    if (status) filter.status = status;
    if (date) {
        const d = new Date(date);
        if (!isNaN(d)) {
            const start = new Date(d); start.setHours(0, 0, 0, 0);
            const end = new Date(d); end.setHours(23, 59, 59, 999);
            filter.date = { $gte: start, $lte: end };
        }
    }

    const schedules = await TransportSchedule.find(filter)
        .populate('route', 'routeNumber routeName origin destination')
        .populate('vehicle', 'registrationNumber modelName status')
        .populate('driver', 'name phone')
        .sort([['day', 1], ['departureTime', 1]]);

    res.json(schedules);
});

const validateTimes = (departureTime, arrivalTime) => {
    if (!TIME_RE.test(departureTime) || !TIME_RE.test(arrivalTime)) {
        return 'Times must be in HH:MM (24-hour) format';
    }
    if (timeToMinutes(arrivalTime) <= timeToMinutes(departureTime)) {
        return 'Arrival time must be after departure time';
    }
    return null;
};

// @desc    Create schedule
// @route   POST /api/transport/schedules
const createSchedule = asyncHandler(async (req, res) => {
    const { route, vehicle, driver, day, date, departureTime, arrivalTime, tripType, status } = req.body;

    if (!route || !vehicle || !driver || !day || !departureTime || !arrivalTime) {
        badRequest(res, 'Route, vehicle, driver, day, departure and arrival times are required');
    }
    const timeError = validateTimes(departureTime, arrivalTime);
    if (timeError) badRequest(res, timeError);

    const routeDoc = await ensureRouteExists(route);
    if (!routeDoc) badRequest(res, 'Route does not exist');
    if (routeDoc.error) badRequest(res, routeDoc.error);

    const vehicleDoc = await ensureVehicleExists(vehicle, { forSchedule: true });
    if (!vehicleDoc) badRequest(res, 'Assigned vehicle does not exist');
    if (vehicleDoc.error) badRequest(res, vehicleDoc.error);

    const driverDoc = await ensureDriverExists(driver);
    if (!driverDoc) badRequest(res, 'Assigned driver does not exist');
    if (driverDoc.error) badRequest(res, driverDoc.error);

    const conflict = await findScheduleConflicts({ day, date, vehicle, driver, departureTime, arrivalTime });
    if (conflict) badRequest(res, conflict);

    const schedule = await TransportSchedule.create({
        route,
        vehicle,
        driver,
        day,
        date: date || undefined,
        departureTime,
        arrivalTime,
        tripType: tripType || 'Pickup',
        status: status || 'Scheduled',
        createdBy: req.user._id
    });

    res.status(201).json(schedule);
});

// @desc    Update schedule
// @route   PATCH /api/transport/schedules/:id
const updateSchedule = asyncHandler(async (req, res) => {
    const schedule = await TransportSchedule.findById(req.params.id);
    if (!schedule) notFound(res, 'Schedule not found');

    const updatable = ['route', 'vehicle', 'driver', 'day', 'date', 'departureTime', 'arrivalTime', 'tripType', 'status'];
    updatable.forEach(k => {
        if (req.body[k] !== undefined) schedule[k] = req.body[k];
    });

    const timeError = validateTimes(schedule.departureTime, schedule.arrivalTime);
    if (timeError) badRequest(res, timeError);

    const routeDoc = await ensureRouteExists(schedule.route);
    if (!routeDoc) badRequest(res, 'Route does not exist');
    if (routeDoc.error) badRequest(res, routeDoc.error);

    const vehicleDoc = await ensureVehicleExists(schedule.vehicle, { forSchedule: true });
    if (!vehicleDoc) badRequest(res, 'Assigned vehicle does not exist');
    if (vehicleDoc.error) badRequest(res, vehicleDoc.error);

    const driverDoc = await ensureDriverExists(schedule.driver);
    if (!driverDoc) badRequest(res, 'Assigned driver does not exist');
    if (driverDoc.error) badRequest(res, driverDoc.error);

    const conflict = await findScheduleConflicts({
        day: schedule.day,
        date: schedule.date,
        vehicle: schedule.vehicle,
        driver: schedule.driver,
        departureTime: schedule.departureTime,
        arrivalTime: schedule.arrivalTime,
        excludeId: schedule._id
    });
    if (conflict) badRequest(res, conflict);

    try {
        await schedule.save();
        const populated = await TransportSchedule.findById(schedule._id)
            .populate('route', 'routeNumber routeName origin destination')
            .populate('vehicle', 'registrationNumber modelName status')
            .populate('driver', 'name phone');
        res.json(populated);
    } catch (err) {
        throw err;
    }
});

// @desc    Cancel / reactivate a schedule
// @route   POST /api/transport/schedules/:id/cancel | /activate
const setScheduleStatus = asyncHandler(async (req, res) => {
    const schedule = await TransportSchedule.findById(req.params.id);
    if (!schedule) notFound(res, 'Schedule not found');

    const status = req.body.status || (req.path.endsWith('/activate') ? 'Scheduled' : 'Cancelled');
    if (!['Scheduled', 'Cancelled'].includes(status)) badRequest(res, 'Invalid schedule status');
    schedule.status = status;

    if (status === 'Scheduled') {
        const conflict = await findScheduleConflicts({
            day: schedule.day,
            date: schedule.date,
            vehicle: schedule.vehicle,
            driver: schedule.driver,
            departureTime: schedule.departureTime,
            arrivalTime: schedule.arrivalTime,
            excludeId: schedule._id
        });
        if (conflict) badRequest(res, conflict);
    }

    await schedule.save();
    res.json({ message: schedule.status === 'Scheduled' ? 'Schedule reactivated' : 'Schedule cancelled', schedule });
});

// ------------------------------------------------------------- registrations ----

const REG_STATUSES = ['Pending', 'Approved', 'Rejected', 'Active', 'Cancelled'];

// @desc    List transport registrations
// @route   GET /api/transport/registrations
const getRegistrations = asyncHandler(async (req, res) => {
    const { status, route, search } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (route) filter.route = route;
    if (search) {
        const users = await User.find({
            $or: [
                { name: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } },
                { enrollmentNo: { $regex: search, $options: 'i' } }
            ]
        }).select('_id').lean();
        filter.user = { $in: users.map(u => u._id) };
    }

    const registrations = await TransportRegistration.find(filter)
        .populate('user', 'name email role enrollmentNo rollNumber department course semester studentStatus staffPosition')
        .populate('route', 'routeNumber routeName origin destination stop stops')
        .populate('vehicle', 'registrationNumber modelName seatingCapacity')
        .sort({ createdAt: -1 });

    const db = mongoose.connection.db;
    const resolved = await Promise.all(registrations.map(async (doc) => {
        const obj = doc.toObject();
        if (!obj.user) {
            const rawUserId = doc.requestedBy || obj.requestedBy;
            if (rawUserId) {
                // Reconcile historical unlinked user references via audit logs
                const audit = await db.collection('aiauditlogs').findOne({ userId: rawUserId });
                if (audit) {
                    const matchedUser = await User.findOne({
                        name: audit.userName,
                        staffPosition: audit.position
                    }).select('name email role enrollmentNo rollNumber department course semester studentStatus staffPosition').lean();

                    if (matchedUser) {
                        obj.user = matchedUser;
                        return obj;
                    }
                }
                // If still genuinely unresolvable in active directory, mark explicitly
                obj.user = {
                    _id: rawUserId,
                    isMissing: true,
                    rawId: String(rawUserId)
                };
            }
        }
        return obj;
    }));

    res.json(resolved);
});

// @desc    Create a transport registration request
// @route   POST /api/transport/registrations
// Requires protect + role (student/faculty/staff except Transport Manager).
const createRegistration = asyncHandler(async (req, res) => {
    const { userId, route, stop, vehicle, pickupTime, academicYear } = req.body;

    if (req.user?.staffPosition === 'Transport Manager') {
        return badRequest(res, 'Transport Managers manage transport operations and cannot submit personal transport requests through this endpoint.');
    }

    if (!route) badRequest(res, 'Please select a route');
    const routeDoc = await ensureRouteExists(route);
    if (!routeDoc) badRequest(res, 'Route does not exist');
    if (routeDoc.error) badRequest(res, routeDoc.error);

    const isManagerOrAdmin = req.user?.role === 'admin' || req.user?.staffPosition === 'Transport Manager';
    const targetUserId = (isManagerOrAdmin && userId) ? userId : req.user._id;
    if (!isObjectId(targetUserId)) badRequest(res, 'Invalid user');
    const user = await User.findById(targetUserId).lean();
    if (!user) badRequest(res, 'User does not exist');
    if (!['student', 'staff', 'faculty', 'admin'].includes(user.role)) badRequest(res, 'Invalid user role for transport');

    if (vehicle) {
        const vehicleDoc = await ensureVehicleExists(vehicle);
        if (!vehicleDoc) badRequest(res, 'Assigned vehicle does not exist');
        if (vehicleDoc.error) badRequest(res, vehicleDoc.error);
    }

    const existing = await TransportRegistration.findOne({
        user: targetUserId,
        route,
        status: { $in: ['Pending', 'Approved', 'Active'] }
    }).lean();
    if (existing) badRequest(res, 'User already has a transport registration on this route');

    try {
        const registration = await TransportRegistration.create({
            user: targetUserId,
            route,
            stop,
            vehicle: vehicle || undefined,
            pickupTime,
            academicYear,
            status: 'Pending',
            requestedBy: req.user._id
        });

        // Notify the Transport Manager about the new registration request
        const routeName = routeDoc.routeName || 'the requested route';
        const requesterInfo = `${user.name} (${user.role.toUpperCase()}${user.staffPosition ? ' · ' + user.staffPosition : ''})`;
        await Notification.create({
            title: 'New Transport Request',
            message: `${requesterInfo} has requested transport on route "${routeName}" at stop "${stop}".`,
            targetRole: 'staff',
            targetPosition: 'Transport Manager',
            source: 'transport',
            createdBy: req.user._id
        });

        res.status(201).json(registration);
    } catch (err) {
        if (isDuplicateKeyError(err)) {
            badRequest(res, 'User already has a transport registration on this route');
        }
        throw err;
    }
});

// @desc    Review (approve/reject/cancel/activate/schedule) a registration
// @route   PATCH /api/transport/registrations/:id
const updateRegistration = asyncHandler(async (req, res) => {
    const registration = await TransportRegistration.findById(req.params.id);
    if (!registration) notFound(res, 'Registration not found');

    const { status, vehicle, stop, reviewNote, pickupTime } = req.body;

    if (status && !REG_STATUSES.includes(status)) badRequest(res, 'Invalid registration status');

    if (status === 'Approved' || status === 'Active') {
        if (registration.status !== 'Pending' && registration.status !== status) {
            badRequest(res, `Cannot approve a registration that is in "${registration.status}" status.`);
        }
        const routeDoc = await ensureRouteExists(registration.route);
        if (!routeDoc) badRequest(res, 'Route does not exist');
        if (routeDoc.error) badRequest(res, routeDoc.error);

        // Validate that confirmed stop belongs to route stops if configured
        const effectiveStop = stop !== undefined ? stop : registration.stop;
        if (effectiveStop && routeDoc.stops && routeDoc.stops.length > 0) {
            const stopMatch = routeDoc.stops.some(s => s.name.trim().toLowerCase() === effectiveStop.trim().toLowerCase());
            if (!stopMatch) {
                badRequest(res, `Stop "${effectiveStop}" is not a valid stop on route ${routeDoc.routeNumber}. Configured stops: ${routeDoc.stops.map(s => s.name).join(', ')}`);
            }
        }
    }

    if (vehicle !== undefined) {
        if (!vehicle) {
            registration.vehicle = undefined;
        } else {
            const vehicleDoc = await ensureVehicleExists(vehicle);
            if (!vehicleDoc) badRequest(res, 'Assigned vehicle does not exist');
            if (vehicleDoc.error) badRequest(res, vehicleDoc.error);
            if (vehicleDoc.status !== 'Active') {
                badRequest(res, `Cannot assign vehicle with status "${vehicleDoc.status}". Only Active vehicles can be assigned.`);
            }
            if (vehicleDoc.seatingCapacity) {
                const activeCount = await TransportRegistration.countDocuments({
                    vehicle,
                    status: { $in: ['Approved', 'Active'] },
                    _id: { $ne: registration._id }
                });
                if (activeCount >= vehicleDoc.seatingCapacity) {
                    badRequest(res, `Vehicle ${vehicleDoc.registrationNumber} has reached its seating capacity (${vehicleDoc.seatingCapacity} seats).`);
                }
            }
            registration.vehicle = vehicle;
        }
    }

    if (stop !== undefined) registration.stop = stop;
    if (pickupTime !== undefined) registration.pickupTime = pickupTime;
    if (status) registration.status = status;
    if (reviewNote !== undefined) registration.reviewNote = reviewNote;
    registration.reviewedBy = req.user._id;

    await registration.save();

    // Notify the registered user through the existing notification system with explicit route info
    if (status && ['Approved', 'Active', 'Rejected', 'Cancelled'].includes(status)) {
        const user = await User.findById(registration.user).lean();
        if (user) {
            const routeDoc = await TransportRoute.findById(registration.route).lean();
            const rInfo = routeDoc ? ` (${routeDoc.routeNumber})` : '';
            const title = status === 'Rejected'
                ? `Transport Registration Rejected${rInfo}`
                : status === 'Cancelled'
                    ? `Transport Registration Cancelled${rInfo}`
                    : `Transport Registration Approved${rInfo}`;
            const stopInfo = registration.stop ? ` at stop "${registration.stop}"` : '';
            const message = status === 'Rejected' || status === 'Cancelled'
                ? `Your transport registration request for route ${routeDoc?.routeNumber || ''}${stopInfo} has been marked as ${status.toLowerCase()}.${reviewNote ? ' Reason: ' + reviewNote : ''}`
                : `Your transport registration for route ${routeDoc?.routeNumber || ''}${stopInfo} has been approved. Please check your assigned route and timing under Request Transport.`;

            await Notification.create({
                title,
                message,
                targetRole: user.role,
                targetUser: user._id,
                targetRoute: registration.route ? String(registration.route) : undefined,
                source: 'transport',
                createdBy: req.user._id
            });
        }
    }

    const populated = await TransportRegistration.findById(registration._id)
        .populate('user', 'name email role enrollmentNo department')
        .populate('route', 'routeNumber routeName origin destination stops')
        .populate('vehicle', 'registrationNumber modelName seatingCapacity');
    res.json(populated);
});

// --------------------------------------------------------------- maintenance ----

const MAINT_STATUSES = ['Scheduled', 'In Progress', 'Completed', 'Cancelled'];

const VALID_MAINT_TRANSITIONS = {
    'Scheduled': ['In Progress', 'Cancelled', 'Scheduled'],
    'In Progress': ['Completed', 'Cancelled', 'Scheduled', 'In Progress'],
    'Completed': ['Completed'],
    'Cancelled': ['Cancelled']
};

// @desc    List maintenance records
// @route   GET /api/transport/maintenance
const getMaintenance = asyncHandler(async (req, res) => {
    const { status, vehicle, search } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (vehicle) filter.vehicle = vehicle;
    if (search) {
        const vehicles = await TransportVehicle.find({
            $or: [
                { registrationNumber: { $regex: search, $options: 'i' } },
                { modelName: { $regex: search, $options: 'i' } }
            ]
        }).select('_id').lean();
        filter.vehicle = { $in: vehicles.map(v => v._id) };
    }

    const records = await TransportMaintenance.find(filter)
        .populate('vehicle', 'registrationNumber modelName status type seatingCapacity')
        .sort({ date: -1 });

    res.json(records);
});

// @desc    Create maintenance record
// @route   POST /api/transport/maintenance
const createMaintenance = asyncHandler(async (req, res) => {
    const { vehicle, type, date, description, cost, status, acknowledgeConflicts } = req.body;

    if (!vehicle || !type || !date) {
        badRequest(res, 'Vehicle, maintenance type and date are required');
    }
    const vehicleDoc = await TransportVehicle.findById(vehicle).lean();
    if (!vehicleDoc) badRequest(res, 'Vehicle does not exist');
    if (vehicleDoc.status === 'Retired') badRequest(res, 'Retired vehicles cannot be maintained');

    let finalStatus = status || 'Scheduled';
    if (!MAINT_STATUSES.includes(finalStatus)) badRequest(res, 'Invalid maintenance status');

    if (finalStatus === 'In Progress') {
        const activeTrips = await TransportSchedule.find({
            vehicle,
            status: 'Scheduled'
        }).populate('route', 'routeNumber routeName origin destination').lean();

        if (activeTrips.length > 0 && !acknowledgeConflicts) {
            return res.status(409).json({
                conflict: true,
                message: `Vehicle has ${activeTrips.length} active scheduled trip(s) assigned. Confirmation required before placing vehicle offline into maintenance downtime.`,
                affectedTrips: activeTrips
            });
        }
    }

    try {
        const record = await TransportMaintenance.create({
            vehicle,
            type,
            date,
            description,
            cost: cost !== undefined && cost !== '' ? Number(cost) : undefined,
            status: finalStatus,
            createdBy: req.user._id
        });

        // Bringing a vehicle out of service while a work order is in progress
        if (finalStatus === 'In Progress' && vehicleDoc.status !== 'Retired') {
            await TransportVehicle.updateOne({ _id: vehicle, status: { $ne: 'Retired' } }, { status: 'In Maintenance' });
        }

        res.status(201).json(record);
    } catch (err) {
        if (isDuplicateKeyError(err)) {
            badRequest(res, 'This vehicle already has an open maintenance record');
        }
        throw err;
    }
});

// @desc    Update maintenance record
// @route   PATCH /api/transport/maintenance/:id
const updateMaintenance = asyncHandler(async (req, res) => {
    const record = await TransportMaintenance.findById(req.params.id);
    if (!record) notFound(res, 'Maintenance record not found');

    const { status, acknowledgeConflicts } = req.body;
    if (status && status !== record.status) {
        const allowed = VALID_MAINT_TRANSITIONS[record.status] || [];
        if (!allowed.includes(status)) {
            return badRequest(res, `Cannot transition maintenance from "${record.status}" to "${status}". Allowed: ${allowed.join(', ')}`);
        }
    }

    if (status === 'In Progress' && record.status !== 'In Progress') {
        const activeTrips = await TransportSchedule.find({
            vehicle: record.vehicle,
            status: 'Scheduled'
        }).populate('route', 'routeNumber routeName origin destination').lean();

        if (activeTrips.length > 0 && !acknowledgeConflicts) {
            return res.status(409).json({
                conflict: true,
                message: `Vehicle has ${activeTrips.length} active scheduled trip(s) assigned. Confirmation required before placing vehicle offline into maintenance downtime.`,
                affectedTrips: activeTrips
            });
        }
    }

    const updatable = ['type', 'date', 'description', 'cost', 'status'];
    updatable.forEach(k => {
        if (req.body[k] !== undefined) record[k] = req.body[k];
    });
    if (req.body.cost !== undefined && req.body.cost !== '') record.cost = Number(req.body.cost);

    if (record.status === 'Completed' && !record.completedAt) {
        record.completedAt = new Date();
    }

    const vehicleDoc = await TransportVehicle.findById(record.vehicle).lean();
    if (!vehicleDoc) badRequest(res, 'Vehicle does not exist');

    await record.save();

    // Status sync: Completed returns vehicle to active, In Progress takes offline
    if (record.status === 'Completed' && vehicleDoc.status === 'In Maintenance') {
        await TransportVehicle.updateOne({ _id: record.vehicle, status: 'In Maintenance' }, { status: 'Active' });
    }
    if (record.status === 'In Progress' && vehicleDoc.status === 'Active') {
        await TransportVehicle.updateOne({ _id: record.vehicle, status: 'Active' }, { status: 'In Maintenance' });
    }

    const populated = await TransportMaintenance.findById(record._id)
        .populate('vehicle', 'registrationNumber modelName status type seatingCapacity');
    res.json(populated);
});

// @desc    Set maintenance status shortcut (complete/cancel/in-progress)
// @route   POST /api/transport/maintenance/:id/status
const setMaintenanceStatus = asyncHandler(async (req, res) => {
    const record = await TransportMaintenance.findById(req.params.id);
    if (!record) notFound(res, 'Maintenance record not found');

    const { status, acknowledgeConflicts } = req.body;
    if (!MAINT_STATUSES.includes(status)) badRequest(res, 'Invalid maintenance status');

    if (status !== record.status) {
        const allowed = VALID_MAINT_TRANSITIONS[record.status] || [];
        if (!allowed.includes(status)) {
            return badRequest(res, `Cannot transition maintenance from "${record.status}" to "${status}". Allowed: ${allowed.join(', ')}`);
        }
    }

    if (status === 'In Progress' && record.status !== 'In Progress') {
        const activeTrips = await TransportSchedule.find({
            vehicle: record.vehicle,
            status: 'Scheduled'
        }).populate('route', 'routeNumber routeName origin destination').lean();

        if (activeTrips.length > 0 && !acknowledgeConflicts) {
            return res.status(409).json({
                conflict: true,
                message: `Vehicle has ${activeTrips.length} active scheduled trip(s) assigned. Confirmation required before placing vehicle offline into maintenance downtime.`,
                affectedTrips: activeTrips
            });
        }
    }

    record.status = status;
    if (status === 'Completed') record.completedAt = new Date();
    if (status === 'Cancelled' || status === 'Scheduled') record.completedAt = undefined;
    await record.save();

    const vehicleDoc = await TransportVehicle.findById(record.vehicle).lean();
    if (vehicleDoc) {
        if (status === 'Completed' && vehicleDoc.status === 'In Maintenance') {
            await TransportVehicle.updateOne({ _id: record.vehicle, status: 'In Maintenance' }, { status: 'Active' });
        }
        if (status === 'In Progress' && vehicleDoc.status === 'Active') {
            await TransportVehicle.updateOne({ _id: record.vehicle, status: 'Active' }, { status: 'In Maintenance' });
        }
    }

    const populated = await TransportMaintenance.findById(record._id)
        .populate('vehicle', 'registrationNumber modelName status type seatingCapacity');
    res.json({ message: `Maintenance marked ${status.toLowerCase()}`, record: populated });
});

// ------------------------------------------------------------- announcements ----

// @desc    List transport announcements/bulletins
// @route   GET /api/transport/announcements
const getAnnouncements = asyncHandler(async (req, res) => {
    const { search, audience } = req.query;
    const filter = { source: 'transport' };

    if (search) {
        filter.$or = [
            { title: { $regex: search, $options: 'i' } },
            { message: { $regex: search, $options: 'i' } }
        ];
    }

    const notifications = await Notification.find(filter)
        .populate('createdBy', 'name email staffPosition')
        .populate('targetUser', 'name email role staffPosition department enrollmentNo')
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();

    // Populate targetRoute if present
    const routeIds = notifications
        .filter(n => n.targetRoute && isObjectId(n.targetRoute))
        .map(n => n.targetRoute);

    if (routeIds.length > 0) {
        const routes = await TransportRoute.find({ _id: { $in: routeIds } })
            .select('routeNumber routeName origin destination')
            .lean();
        const routeMap = new Map(routes.map(r => [String(r._id), r]));
        notifications.forEach(n => {
            if (n.targetRoute && routeMap.has(String(n.targetRoute))) {
                n.targetRoute = routeMap.get(String(n.targetRoute));
            }
        });
    }

    res.json(notifications);
});

// @desc    Public: list active routes for the "Request Transport" UI
// @route   GET /api/transport/public/routes
// @access  Private (student/staff/faculty/admin)
const getPublicRoutes = asyncHandler(async (req, res) => {
    const routes = await TransportRoute.find({ status: 'Active' })
        .populate('assignedVehicle', 'registrationNumber modelName')
        .populate('assignedDriver', 'name')
        .sort({ routeNumber: 1 })
        .lean();
    res.json(routes);
});

// @desc    Public: current user's own transport registrations
// @route   GET /api/transport/public/registrations
// @access  Private
const getMyRegistrations = asyncHandler(async (req, res) => {
    const registrations = await TransportRegistration.find({ user: req.user._id })
        .populate('user', 'name email role department staffPosition')
        .populate('route', 'routeNumber routeName origin destination stop stops')
        .populate('vehicle', 'registrationNumber modelName')
        .populate('reviewedBy', 'name email role staffPosition')
        .sort({ createdAt: -1 });
    res.json(registrations);
});

// @desc    Public: Cancel own pending transport registration
// @route   POST /api/transport/public/registrations/:id/cancel
// @access  Private (student/staff/faculty/admin)
const cancelMyRegistration = asyncHandler(async (req, res) => {
    const registration = await TransportRegistration.findById(req.params.id);
    if (!registration) notFound(res, 'Registration not found');

    if (registration.user.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'You can only cancel your own transport request' });
    }

    if (registration.status !== 'Pending') {
        return badRequest(res, `Cannot cancel request in "${registration.status}" status. Only pending requests can be cancelled.`);
    }

    registration.status = 'Cancelled';
    await registration.save();

    // Notify Transport Manager
    await Notification.create({
        title: 'Transport Request Cancelled',
        message: `${req.user.name} (${req.user.role.toUpperCase()}${req.user.staffPosition ? ' · ' + req.user.staffPosition : ''}) has cancelled their transport request.`,
        targetRole: 'staff',
        targetPosition: 'Transport Manager',
        source: 'transport',
        createdBy: req.user._id
    });

    res.json({ message: 'Transport request cancelled successfully', registration });
});

// @desc    Publish a transport announcement through the existing notification system
// @route   POST /api/transport/announcements
const createAnnouncement = asyncHandler(async (req, res) => {
    const { title, message, targetRole, targetPosition, targetRoute, targetUser } = req.body;

    if (!title || !message) {
        badRequest(res, 'Please provide title and message');
    }
    const role = targetRole || 'all';
    if (!['all', 'student', 'faculty', 'staff'].includes(role)) {
        badRequest(res, 'Invalid target role');
    }

    // Security: Restrict un-scoped campus-wide broadcast to administrators
    if (role === 'all' && !targetRoute && !targetUser && req.user?.role !== 'admin') {
        return badRequest(res, 'Campus-wide announcements require administrator privileges. Transport Managers may broadcast to transport users, route-specific riders, or staff/student commuters.');
    }

    if (targetRoute) {
        if (!isObjectId(targetRoute)) badRequest(res, 'Invalid target route');
        const route = await TransportRoute.findById(targetRoute).lean();
        if (!route) badRequest(res, 'Target route does not exist');
    }
    if (targetUser) {
        if (!isObjectId(targetUser)) badRequest(res, 'Invalid target user');
        const user = await User.findById(targetUser).lean();
        if (!user) badRequest(res, 'Target user does not exist');
    }

    const notification = await Notification.create({
        title,
        message,
        targetRole: role,
        targetPosition: targetPosition || undefined,
        targetRoute: targetRoute || undefined,
        targetUser: targetUser || undefined,
        source: 'transport',
        createdBy: req.user._id
    });

    res.status(201).json(notification);
});

module.exports = {
    getSummary,
    getVehicles,
    getVehicleById,
    createVehicle,
    updateVehicle,
    deactivateVehicle,
    getRoutes,
    getRouteById,
    createRoute,
    updateRoute,
    setRouteStatus,
    getDrivers,
    getDriverById,
    createDriver,
    updateDriver,
    setDriverStatus,
    getSchedules,
    createSchedule,
    updateSchedule,
    setScheduleStatus,
    getRegistrations,
    createRegistration,
    updateRegistration,
    getMaintenance,
    createMaintenance,
    updateMaintenance,
    setMaintenanceStatus,
    getPublicRoutes,
    getMyRegistrations,
    cancelMyRegistration,
    getAnnouncements,
    createAnnouncement
};