import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import { FaPlus, FaSpinner, FaSearch, FaEdit, FaEye, FaBan, FaCheckCircle, FaCalendarCheck } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, DAYS, TRIP_TYPES, SCHEDULE_STATUSES, StatusPill, formatDate, useAuthConfig,
    inputCls, labelCls, btnPrimary, btnGhost, modalBackdrop, modalPanel
} from './TransportShared';

const emptyForm = { route: '', vehicle: '', driver: '', day: 'Monday', date: '', departureTime: '', arrivalTime: '', tripType: 'Pickup', status: 'Scheduled' };

const BusSchedule = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [schedules, setSchedules] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [drivers, setDrivers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [dayFilter, setDayFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [routeFilter, setRouteFilter] = useState('');
    const [modal, setModal] = useState(null);
    const [detail, setDetail] = useState(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState(emptyForm);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (dayFilter) params.day = dayFilter;
            if (statusFilter) params.status = statusFilter;
            if (routeFilter) params.route = routeFilter;

            const [schedulesRes, routesRes, vehiclesRes, driversRes] = await Promise.all([
                axios.get(`${TRANSPORT_API}/schedules`, { ...config, params }),
                axios.get(`${TRANSPORT_API}/routes`, { ...config, params: { status: 'Active' } }),
                axios.get(`${TRANSPORT_API}/vehicles`, { ...config, params: { status: 'Active' } }),
                axios.get(`${TRANSPORT_API}/drivers`, { ...config, params: { status: 'Active' } })
            ]);
            setSchedules(Array.isArray(schedulesRes.data) ? schedulesRes.data : []);
            setRoutes(Array.isArray(routesRes.data) ? routesRes.data : []);
            setVehicles(Array.isArray(vehiclesRes.data) ? vehiclesRes.data : []);
            setDrivers(Array.isArray(driversRes.data) ? driversRes.data : []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load schedules');
        } finally {
            setLoading(false);
        }
    }, [config, dayFilter, statusFilter, routeFilter]);

    useEffect(() => { load(); }, [load]);

    const openCreate = () => { setForm(emptyForm); setModal({ mode: 'create' }); };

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

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.route || !form.vehicle || !form.driver || !form.departureTime || !form.arrivalTime) {
            toast.error('Route, vehicle, driver, departure and arrival times are required');
            return;
        }
        setSaving(true);
        try {
            const payload = { ...form, date: form.date || undefined };
            if (modal?.mode === 'edit') {
                await axios.patch(`${TRANSPORT_API}/schedules/${modal.item._id}`, payload, config);
                toast.success('Schedule updated');
            } else {
                await axios.post(`${TRANSPORT_API}/schedules`, payload, config);
                toast.success('Schedule created (driver and vehicle conflict checks applied)');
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
        if (!window.confirm(`${status === 'Scheduled' ? 'Reactivate' : 'Cancel'} this trip?`)) return;
        try {
            await axios.post(`${TRANSPORT_API}/schedules/${s._id}/${status === 'Scheduled' ? 'activate' : 'cancel'}`, { status }, config);
            toast.success(status === 'Scheduled' ? 'Schedule reactivated' : 'Schedule cancelled');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
    };

    const sorted = [...schedules].sort((a, b) => {
        const da = DAYS.indexOf(a.day || ''), db = DAYS.indexOf(b.day || '');
        if (da !== db) return da - db;
        return (a.departureTime || '').localeCompare(b.departureTime || '');
    });

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Bus Schedule</h1>
                    <p className="text-sm text-gray-500">Weekly and one-off trips, vehicle/driver conflicts are auto-checked ({user?.name || ''})</p>
                </div>
                <button onClick={openCreate} className={btnPrimary}><FaPlus /> Schedule Trip</button>
            </div>

            <div className="bg-white border rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3 items-end">
                <div>
                    <label className={labelCls}>Day</label>
                    <select value={dayFilter} onChange={e => setDayFilter(e.target.value)} className={inputCls}>
                        <option value="">All Days</option>
                        {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                </div>
                <div>
                    <label className={labelCls}>Route</label>
                    <select value={routeFilter} onChange={e => setRouteFilter(e.target.value)} className={inputCls}>
                        <option value="">All Routes</option>
                        {(routes || []).map(r => <option key={r._id} value={r._id}>{r.routeNumber}</option>)}
                    </select>
                </div>
                <div>
                    <label className={labelCls}>Status</label>
                    <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={inputCls}>
                        <option value="">All Statuses</option>
                        {SCHEDULE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                </div>
                <div className="flex justify-end"><button onClick={load} className={btnGhost}><FaSearch className="mr-1" /> Refresh</button></div>
            </div>

            <div className="bg-white border rounded-xl overflow-x-auto">
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">Scheduled Trips ({schedules.length})</div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-gray-400">Loading schedules…</div>
                ) : schedules.length === 0 ? (
                    <div className="px-4 py-10 text-center text-gray-400">
                        <div className="text-3xl mb-2"><FaCalendarCheck className="mx-auto opacity-40" /></div>
                        No schedules found. Schedule a trip to get started.
                    </div>
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                <th className="px-4 py-3">When</th>
                                <th className="px-4 py-3">Times</th>
                                <th className="px-4 py-3">Route</th>
                                <th className="px-4 py-3">Vehicle</th>
                                <th className="px-4 py-3">Driver</th>
                                <th className="px-4 py-3">Trip</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {sorted.map(s => (
                                <tr key={s._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <div className="font-bold text-gray-800">{s.day || '—'}</div>
                                        <div className="text-xs text-gray-400">{s.date ? formatDate(s.date) : '(weekly)'}</div>
                                    </td>
                                    <td className="px-4 py-3 font-semibold">{s.departureTime} – {s.arrivalTime}</td>
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-gray-800">{s.route?.routeNumber || '—'}</div>
                                        <div className="text-xs text-gray-400">{s.route?.origin || ''} → {s.route?.destination || ''}</div>
                                    </td>
                                    <td className="px-4 py-3">{s.vehicle?.registrationNumber || '—'}</td>
                                    <td className="px-4 py-3">{s.driver?.name || '—'}</td>
                                    <td className="px-4 py-3"><StatusPill status={s.tripType} /></td>
                                    <td className="px-4 py-3"><StatusPill status={s.status} /></td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <button title="View" onClick={() => setDetail(s)} className="p-2 text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md"><FaEye /></button>
                                            <button title="Edit" onClick={() => openEdit(s)} className="p-2 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md"><FaEdit /></button>
                                            {s.status === 'Scheduled' ? (
                                                <button title="Cancel trip" onClick={() => setStatus(s, 'Cancelled')} className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"><FaBan /></button>
                                            ) : (
                                                <button title="Reactivate" onClick={() => setStatus(s, 'Scheduled')} className="p-2 text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md"><FaCheckCircle /></button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {modal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold text-gray-800">{modal.mode === 'edit' ? 'Edit Trip' : 'Schedule Trip'}</h2>
                            <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <form onSubmit={handleSave} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className={labelCls}>Route *</label>
                                    <select required value={form.route} onChange={e => setForm({ ...form, route: e.target.value })} className={inputCls}>
                                        <option value="">Select route</option>
                                        {(routes || []).map(r => <option key={r._id} value={r._id}>{r.routeNumber} — {r.origin} → {r.destination}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Vehicle *</label>
                                    <select required value={form.vehicle} onChange={e => setForm({ ...form, vehicle: e.target.value })} className={inputCls}>
                                        <option value="">Select vehicle</option>
                                        {(vehicles || []).map(v => <option key={v._id} value={v._id}>{v.registrationNumber}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Driver *</label>
                                    <select required value={form.driver} onChange={e => setForm({ ...form, driver: e.target.value })} className={inputCls}>
                                        <option value="">Select driver</option>
                                        {(drivers || []).map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Day *</label>
                                    <select required value={form.day} onChange={e => setForm({ ...form, day: e.target.value })} className={inputCls}>
                                        {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Date (one-off trip, optional)</label>
                                    <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Trip Type</label>
                                    <select value={form.tripType} onChange={e => setForm({ ...form, tripType: e.target.value })} className={inputCls}>
                                        {TRIP_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Departure *</label>
                                    <input required type="time" value={form.departureTime} onChange={e => setForm({ ...form, departureTime: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Arrival *</label>
                                    <input required type="time" value={form.arrivalTime} onChange={e => setForm({ ...form, arrivalTime: e.target.value })} className={inputCls} />
                                </div>
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin" />} {modal.mode === 'edit' ? 'Save Changes' : 'Schedule Trip'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {detail && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold text-gray-800">Trip {detail.day} {detail.departureTime}</h2>
                            <button onClick={() => setDetail(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <div className="space-y-3 text-sm">
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">When</span><span className="font-semibold">{detail.day}{detail.date ? ' · ' + formatDate(detail.date) : ' · weekly'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Times</span><span className="font-semibold">{detail.departureTime} – {detail.arrivalTime}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Route</span><span className="font-semibold">{detail.route?.routeNumber || '—'} · {detail.route?.origin || ''} → {detail.route?.destination || ''}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Vehicle</span><span className="font-semibold">{detail.vehicle?.registrationNumber || '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Driver</span><span className="font-semibold">{detail.driver?.name || '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Trip Type</span><span><StatusPill status={detail.tripType} /></span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Status</span><span><StatusPill status={detail.status} /></span></div>
                        </div>
                        <div className="flex justify-end mt-5"><button onClick={() => setDetail(null)} className={btnPrimary}>Close</button></div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BusSchedule;