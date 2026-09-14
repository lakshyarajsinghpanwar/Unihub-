import { useEffect, useState, useCallback, useMemo } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaPlus, FaSearch, FaEdit, FaEye, FaBan, FaCheckCircle,
    FaClock, FaTimes, FaRedo, FaExclamationTriangle, FaRoute
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, DAYS, TRIP_TYPES, SCHEDULE_STATUSES, StatusPill, formatDate,
    TransportPageHeader, SummaryStrip, useAuthConfig, inputCls, labelCls, btnPrimary, btnGhost,
    btnActionEye, btnActionEdit, btnActionDanger, btnActionSuccess,
    modalBackdrop, modalPanel, EmptyState, LoadingState, ErrorState
} from './TransportShared';

const emptyForm = {
    route: '', vehicle: '', driver: '', day: 'Monday', date: '',
    departureTime: '', arrivalTime: '', tripType: 'Pickup', status: 'Scheduled'
};

const timeToMinutes = (timeStr) => {
    if (!timeStr || !timeStr.includes(':')) return 0;
    const [h, m] = timeStr.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
};

const timesOverlap = (depA, arrA, depB, arrB) => {
    const aStart = timeToMinutes(depA);
    const aEnd = timeToMinutes(arrA);
    const bStart = timeToMinutes(depB);
    const bEnd = timeToMinutes(arrB);
    return aStart < bEnd && bStart < aEnd;
};

const BusSchedule = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [schedules, setSchedules] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [drivers, setDrivers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [dayFilter, setDayFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [routeFilter, setRouteFilter] = useState('');
    const [dateFilter, setDateFilter] = useState('');
    const [modal, setModal] = useState(null);
    const [detail, setDetail] = useState(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState(emptyForm);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const params = {};
            if (dayFilter) params.day = dayFilter;
            if (statusFilter) params.status = statusFilter;
            if (routeFilter) params.route = routeFilter;
            if (dateFilter) params.date = dateFilter;

            const [schedulesRes, routesRes, vehiclesRes, driversRes] = await Promise.all([
                axios.get(`${TRANSPORT_API}/schedules`, { ...config, params }),
                axios.get(`${TRANSPORT_API}/routes`, { ...config }),
                axios.get(`${TRANSPORT_API}/vehicles`, { ...config }),
                axios.get(`${TRANSPORT_API}/drivers`, { ...config })
            ]);
            setSchedules(Array.isArray(schedulesRes.data) ? schedulesRes.data : []);
            setRoutes(Array.isArray(routesRes.data) ? routesRes.data : []);
            setVehicles(Array.isArray(vehiclesRes.data) ? vehiclesRes.data : []);
            setDrivers(Array.isArray(driversRes.data) ? driversRes.data : []);
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to load schedules';
            setError(msg);
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    }, [config, dayFilter, statusFilter, routeFilter, dateFilter]);

    useEffect(() => {
        const timer = setTimeout(() => load(), 200);
        return () => clearTimeout(timer);
    }, [load]);

    const openCreate = () => {
        setForm(emptyForm);
        setModal({ mode: 'create' });
    };

    const openEdit = (s) => {
        setForm({
            route: s.route?._id || s.route || '',
            vehicle: s.vehicle?._id || s.vehicle || '',
            driver: s.driver?._id || s.driver || '',
            day: s.day || 'Monday',
            date: s.date ? String(s.date).slice(0, 10) : '',
            departureTime: s.departureTime || '',
            arrivalTime: s.arrivalTime || '',
            tripType: s.tripType || 'Pickup',
            status: s.status || 'Scheduled'
        });
        setModal({ mode: 'edit', item: s });
    };

    // When a route is selected in create mode, pre-populate default route vehicle/driver if available
    const handleRouteChange = (routeId) => {
        const selectedRoute = routes.find(r => r._id === routeId);
        setForm(prev => ({
            ...prev,
            route: routeId,
            vehicle: prev.vehicle || (selectedRoute?.assignedVehicle?._id || selectedRoute?.assignedVehicle || ''),
            driver: prev.driver || (selectedRoute?.assignedDriver?._id || selectedRoute?.assignedDriver || '')
        }));
    };

    // Real-Time Inline Conflict Detection
    const conflictWarning = useMemo(() => {
        if (!modal) return null;
        const { route, vehicle, driver, day, date, departureTime, arrivalTime } = form;
        if (!departureTime || !arrivalTime) return null;

        // 1. Time logic
        const depMin = timeToMinutes(departureTime);
        const arrMin = timeToMinutes(arrivalTime);
        if (arrMin <= depMin) {
            return {
                severity: 'danger',
                message: `Arrival time (${arrivalTime}) must be strictly after departure time (${departureTime}).`
            };
        }

        // 2. Vehicle status
        const selectedVehicle = vehicles.find(v => v._id === vehicle);
        if (selectedVehicle) {
            if (selectedVehicle.status === 'Retired') {
                return {
                    severity: 'danger',
                    message: `Vehicle ${selectedVehicle.registrationNumber} is retired and cannot be scheduled.`
                };
            }
            if (selectedVehicle.status === 'In Maintenance') {
                return {
                    severity: 'danger',
                    message: `Vehicle ${selectedVehicle.registrationNumber} is currently undergoing maintenance.`
                };
            }
        }

        // 3. Driver status & Licence
        const selectedDriver = drivers.find(d => d._id === driver);
        if (selectedDriver) {
            if (selectedDriver.status !== 'Active') {
                return {
                    severity: 'danger',
                    message: `Driver ${selectedDriver.name} is currently inactive.`
                };
            }
            if (selectedDriver.licenseExpiry && new Date(selectedDriver.licenseExpiry) < new Date()) {
                const expDate = new Date(selectedDriver.licenseExpiry).toLocaleDateString('en-IN');
                return {
                    severity: 'danger',
                    message: `Driver ${selectedDriver.name}'s licence expired on ${expDate}. Cannot assign expired licence.`
                };
            }
        }

        // 4. Overlapping schedules in database
        const excludeId = modal.mode === 'edit' ? modal.item?._id : null;
        for (const s of schedules) {
            if (s.status !== 'Scheduled') continue;
            if (excludeId && String(s._id) === String(excludeId)) continue;

            const isSameDayOrDate = date
                ? (s.date && String(s.date).slice(0, 10) === date) || s.day === day
                : s.day === day;

            if (isSameDayOrDate) {
                // Vehicle check
                const schedVehId = s.vehicle?._id || s.vehicle;
                if (vehicle && schedVehId && String(schedVehId) === String(vehicle)) {
                    if (timesOverlap(s.departureTime, s.arrivalTime, departureTime, arrivalTime)) {
                        const vName = selectedVehicle?.registrationNumber || 'Vehicle';
                        return {
                            severity: 'danger',
                            message: `Vehicle Conflict: ${vName} is already scheduled from ${s.departureTime}–${s.arrivalTime} on ${s.day || s.date} (${s.tripType} trip on ${s.route?.routeNumber || 'route'}).`
                        };
                    }
                }

                // Driver check
                const schedDrvId = s.driver?._id || s.driver;
                if (driver && schedDrvId && String(schedDrvId) === String(driver)) {
                    if (timesOverlap(s.departureTime, s.arrivalTime, departureTime, arrivalTime)) {
                        const dName = selectedDriver?.name || 'Driver';
                        return {
                            severity: 'danger',
                            message: `Driver Conflict: ${dName} is already assigned to run a trip from ${s.departureTime}–${s.arrivalTime} on ${s.day || s.date} (${s.tripType} trip).`
                        };
                    }
                }
            }
        }

        return null;
    }, [modal, form, vehicles, drivers, schedules]);

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.route || !form.vehicle || !form.driver || !form.departureTime || !form.arrivalTime) {
            toast.error('Route, vehicle, driver, departure and arrival times are required');
            return;
        }

        if (conflictWarning && conflictWarning.severity === 'danger') {
            toast.error(conflictWarning.message);
            return;
        }

        setSaving(true);
        try {
            const payload = {
                route: form.route,
                vehicle: form.vehicle,
                driver: form.driver,
                day: form.day,
                date: form.date ? form.date : undefined,
                departureTime: form.departureTime,
                arrivalTime: form.arrivalTime,
                tripType: form.tripType,
                status: form.status
            };

            if (modal?.mode === 'edit') {
                await axios.patch(`${TRANSPORT_API}/schedules/${modal.item._id}`, payload, config);
                toast.success('Schedule updated successfully');
            } else {
                await axios.post(`${TRANSPORT_API}/schedules`, payload, config);
                toast.success('Trip scheduled successfully (conflict checks verified)');
            }
            setModal(null);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save schedule');
        } finally {
            setSaving(false);
        }
    };

    const setStatus = async (s, status) => {
        const verb = status === 'Scheduled' ? 'Reactivate' : 'Cancel';
        if (!window.confirm(`${verb} scheduled trip for ${s.route?.routeNumber || 'route'} at ${s.departureTime}?`)) return;
        try {
            const endpoint = status === 'Scheduled' ? 'activate' : 'cancel';
            await axios.post(`${TRANSPORT_API}/schedules/${s._id}/${endpoint}`, {}, config);
            toast.success(`Trip ${status.toLowerCase()}`);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
    };

    const summaryItems = useMemo(() => {
        const total = schedules.length;
        const scheduled = schedules.filter(s => s.status === 'Scheduled').length;
        const cancelled = schedules.filter(s => s.status === 'Cancelled').length;
        const pickups = schedules.filter(s => s.tripType === 'Pickup').length;
        const drops = schedules.filter(s => s.tripType === 'Drop').length;
        return [
            { label: 'Total Scheduled', value: total },
            { label: 'Active Runs', value: scheduled, color: 'text-sky-700' },
            { label: 'Cancelled', value: cancelled, color: 'text-rose-700' },
            { label: 'Pickups', value: pickups, color: 'text-emerald-700' },
            { label: 'Drops', value: drops, color: 'text-indigo-700' }
        ];
    }, [schedules]);

    return (
        <div className="space-y-4">
            <TransportPageHeader
                title="Bus Schedule"
                subtitle="Schedule and monitor recurring and one-off campus transit trips."
                action={
                    <button onClick={openCreate} className={btnPrimary}>
                        <FaPlus className="text-xs" /> Schedule Trip
                    </button>
                }
            />

            {/* Compact Summary Strip */}
            <SummaryStrip items={summaryItems} />

            {/* Compact Filter Toolbar */}
            <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <div className="flex flex-1 flex-wrap items-center gap-2">
                    <select
                        value={dayFilter}
                        onChange={e => setDayFilter(e.target.value)}
                        className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 sm:w-32"
                    >
                        <option value="">All Days</option>
                        {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                    <select
                        value={routeFilter}
                        onChange={e => setRouteFilter(e.target.value)}
                        className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 sm:w-40"
                    >
                        <option value="">All Routes</option>
                        {routes.map(r => (
                            <option key={r._id} value={r._id}>{r.routeNumber} — {r.routeName || r.origin}</option>
                        ))}
                    </select>
                    <select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 sm:w-32"
                    >
                        <option value="">All Statuses</option>
                        {SCHEDULE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <input
                        type="date"
                        value={dateFilter}
                        onChange={e => setDateFilter(e.target.value)}
                        className="border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
                        title="Filter one-off trip date"
                    />
                    {dateFilter && (
                        <button
                            type="button"
                            onClick={() => setDateFilter('')}
                            className="text-[11px] text-slate-500 hover:text-slate-800 underline"
                        >
                            Clear Date
                        </button>
                    )}
                </div>
                <div className="flex items-center justify-end gap-2 shrink-0">
                    <button onClick={load} className={btnGhost} title="Refresh schedule" aria-label="Refresh schedule">
                        <FaRedo className={`text-[11px] ${loading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                </div>
            </div>

            {/* Schedules Table */}
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Transit Trips ({schedules.length})
                    </span>
                </div>

                {loading ? (
                    <LoadingState message="Loading transit schedules from database…" />
                ) : error ? (
                    <ErrorState message={error} onRetry={load} />
                ) : schedules.length === 0 ? (
                    <EmptyState
                        icon={FaClock}
                        title="No scheduled trips found"
                        sub="Create a new transit trip to configure frequency, route timings, bus, and driver."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                            <thead className="text-[11px] text-slate-500 uppercase bg-slate-50/80 border-b border-slate-200 font-bold">
                                <tr>
                                    <th className="px-4 py-3">When</th>
                                    <th className="px-4 py-3">Timing</th>
                                    <th className="px-4 py-3">Route</th>
                                    <th className="px-4 py-3">Vehicle</th>
                                    <th className="px-4 py-3">Driver</th>
                                    <th className="px-4 py-3">Trip Type</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {schedules.map(s => (
                                    <tr key={s._id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="px-4 py-3">
                                            <div className="font-bold text-slate-900">{s.day}</div>
                                            {s.date ? (
                                                <div className="text-[11px] text-indigo-600 font-medium">
                                                    One-off: {formatDate(s.date)}
                                                </div>
                                            ) : (
                                                <div className="text-[10px] text-slate-400">Weekly Recurring</div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 font-mono font-semibold text-slate-800">
                                            <span>{s.departureTime}</span>
                                            <span className="text-slate-400 mx-1">–</span>
                                            <span>{s.arrivalTime}</span>
                                        </td>
                                        <td className="px-4 py-3 text-slate-800">
                                            {s.route ? (
                                                <div>
                                                    <div className="font-bold">{s.route.routeNumber}</div>
                                                    <div className="text-[11px] text-slate-500 truncate max-w-xs">{s.route.origin} → {s.route.destination}</div>
                                                </div>
                                            ) : (
                                                <span className="text-slate-400">—</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-slate-700">
                                            {s.vehicle ? (
                                                <div>
                                                    <div className="font-semibold text-slate-800">{s.vehicle.registrationNumber}</div>
                                                    <div className="text-[11px] text-slate-500">{s.vehicle.modelName || s.vehicle.type}</div>
                                                </div>
                                            ) : (
                                                <span className="text-slate-400 italic">Unassigned</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-slate-700">
                                            {s.driver ? (
                                                <div>
                                                    <div className="font-semibold text-slate-800">{s.driver.name}</div>
                                                    <div className="text-[11px] text-slate-500">{s.driver.phone || 'No phone'}</div>
                                                </div>
                                            ) : (
                                                <span className="text-slate-400 italic">Unassigned</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                                s.tripType === 'Pickup'
                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                    : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                            }`}>
                                                {s.tripType}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <StatusPill status={s.status} />
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                    onClick={() => setDetail(s)}
                                                    className={btnActionEye}
                                                    title="View trip details"
                                                    aria-label="View trip details"
                                                >
                                                    <FaEye className="text-xs" />
                                                </button>
                                                <button
                                                    onClick={() => openEdit(s)}
                                                    className={btnActionEdit}
                                                    title="Edit trip"
                                                    aria-label="Edit trip"
                                                >
                                                    <FaEdit className="text-xs" />
                                                </button>
                                                {s.status === 'Scheduled' ? (
                                                    <button
                                                        onClick={() => setStatus(s, 'Cancelled')}
                                                        className={btnActionDanger}
                                                        title="Cancel trip run"
                                                        aria-label="Cancel trip run"
                                                    >
                                                        <FaBan className="text-xs" />
                                                    </button>
                                                ) : (
                                                    <button
                                                        onClick={() => setStatus(s, 'Scheduled')}
                                                        className={btnActionSuccess}
                                                        title="Reactivate trip"
                                                        aria-label="Reactivate trip"
                                                    >
                                                        <FaCheckCircle className="text-xs" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Read-Only Schedule Details Modal (Eye Action) */}
            {detail && (
                <div className={modalBackdrop}>
                    <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    Trip: {detail.route?.routeNumber || 'Transit Line'} ({detail.departureTime} – {detail.arrivalTime})
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {detail.day} {detail.date ? `· ${formatDate(detail.date)}` : '· Weekly recurring schedule'}
                                </p>
                            </div>
                            <button
                                onClick={() => setDetail(null)}
                                className="text-slate-400 hover:text-slate-700 p-1"
                                title="Close modal"
                                aria-label="Close modal"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 overflow-y-auto text-xs text-slate-700">
                            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Transit Route</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">
                                        {detail.route ? `${detail.route.routeNumber} — ${detail.route.origin} → ${detail.route.destination}` : 'Unassigned'}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Trip Type &amp; Status</span>
                                    <div className="mt-1 flex items-center gap-1.5">
                                        <span className="font-semibold text-slate-800">{detail.tripType}</span>
                                        <span>·</span>
                                        <StatusPill status={detail.status} />
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Assigned Vehicle</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">
                                        {detail.vehicle ? `${detail.vehicle.registrationNumber} (${detail.vehicle.modelName || detail.vehicle.type})` : 'Unassigned'}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Assigned Driver</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">
                                        {detail.driver ? `${detail.driver.name} (${detail.driver.phone || 'No phone'})` : 'Unassigned'}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Departure Time</span>
                                    <div className="font-mono font-bold text-slate-800 mt-0.5">{detail.departureTime}</div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Arrival Time</span>
                                    <div className="font-mono font-bold text-slate-800 mt-0.5">{detail.arrivalTime}</div>
                                </div>
                            </div>
                        </div>

                        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
                            <button onClick={() => setDetail(null)} className={btnGhost}>
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Create / Edit Schedule Modal with Dependent Selectors & Real Conflict Checking */}
            {modal && (
                <div className={modalBackdrop}>
                    <div className={`${modalPanel} max-w-xl`}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    {modal.mode === 'edit' ? 'Edit Scheduled Trip' : 'Schedule New Transit Run'}
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Configure transit line, day, timing, vehicle and driver assignments.
                                </p>
                            </div>
                            <button
                                onClick={() => setModal(null)}
                                className="text-slate-400 hover:text-slate-700 p-1"
                                title="Close modal"
                                aria-label="Close modal"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>

                        <form onSubmit={handleSave} className="flex flex-col flex-1 overflow-hidden">
                            <div className="p-5 space-y-3.5 overflow-y-auto flex-1 text-xs">
                                {/* Route Selection */}
                                <div>
                                    <label className={labelCls}>Select Transit Route *</label>
                                    <select
                                        required
                                        value={form.route}
                                        onChange={e => handleRouteChange(e.target.value)}
                                        className={inputCls}
                                    >
                                        <option value="">Select bus route</option>
                                        {routes.filter(r => r.status === 'Active' || r._id === form.route).map(r => (
                                            <option key={r._id} value={r._id}>
                                                {r.routeNumber} — {r.origin} → {r.destination} {r.routeName ? `(${r.routeName})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Vehicle & Driver Selection */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className={labelCls}>Assigned Vehicle *</label>
                                        <select
                                            required
                                            value={form.vehicle}
                                            onChange={e => setForm({ ...form, vehicle: e.target.value })}
                                            className={inputCls}
                                        >
                                            <option value="">Select vehicle</option>
                                            {vehicles.map(v => (
                                                <option
                                                    key={v._id}
                                                    value={v._id}
                                                    disabled={v.status === 'Retired' || v.status === 'In Maintenance'}
                                                >
                                                    {v.registrationNumber} ({v.type}) {v.status !== 'Active' ? `[${v.status}]` : ''}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className={labelCls}>Assigned Driver *</label>
                                        <select
                                            required
                                            value={form.driver}
                                            onChange={e => setForm({ ...form, driver: e.target.value })}
                                            className={inputCls}
                                        >
                                            <option value="">Select driver</option>
                                            {drivers.map(d => {
                                                const exp = d.licenseExpiry && new Date(d.licenseExpiry) < new Date();
                                                return (
                                                    <option
                                                        key={d._id}
                                                        value={d._id}
                                                        disabled={d.status !== 'Active' || exp}
                                                    >
                                                        {d.name} {exp ? '[Licence Expired]' : d.status !== 'Active' ? `[${d.status}]` : ''}
                                                    </option>
                                                );
                                            })}
                                        </select>
                                    </div>
                                </div>

                                {/* Day / Date & Trip Type */}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className={labelCls}>Weekly Day *</label>
                                        <select
                                            required
                                            value={form.day}
                                            onChange={e => setForm({ ...form, day: e.target.value })}
                                            className={inputCls}
                                        >
                                            {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className={labelCls}>Specific One-Off Date</label>
                                        <input
                                            type="date"
                                            value={form.date}
                                            onChange={e => setForm({ ...form, date: e.target.value })}
                                            className={inputCls}
                                            placeholder="Optional"
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Trip Type *</label>
                                        <select
                                            required
                                            value={form.tripType}
                                            onChange={e => setForm({ ...form, tripType: e.target.value })}
                                            className={inputCls}
                                        >
                                            {TRIP_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                        </select>
                                    </div>
                                </div>

                                {/* Timing */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className={labelCls}>Departure Time (24h) *</label>
                                        <input
                                            type="time"
                                            required
                                            value={form.departureTime}
                                            onChange={e => setForm({ ...form, departureTime: e.target.value })}
                                            className={`${inputCls} font-mono`}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Arrival Time (24h) *</label>
                                        <input
                                            type="time"
                                            required
                                            value={form.arrivalTime}
                                            onChange={e => setForm({ ...form, arrivalTime: e.target.value })}
                                            className={`${inputCls} font-mono`}
                                        />
                                    </div>
                                </div>

                                {/* Real-time Conflict Banner */}
                                {conflictWarning && (
                                    <div className={`p-3 rounded-lg border flex items-start gap-2.5 ${
                                        conflictWarning.severity === 'danger'
                                            ? 'bg-rose-50 border-rose-200 text-rose-800'
                                            : 'bg-amber-50 border-amber-200 text-amber-800'
                                    }`}>
                                        <FaExclamationTriangle className="text-sm shrink-0 mt-0.5 text-rose-600" />
                                        <div className="text-xs font-semibold leading-relaxed">
                                            {conflictWarning.message}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving || (conflictWarning && conflictWarning.severity === 'danger')}
                                    className={btnPrimary}
                                >
                                    {saving ? 'Saving Schedule…' : modal.mode === 'edit' ? 'Update Trip' : 'Schedule Trip'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BusSchedule;