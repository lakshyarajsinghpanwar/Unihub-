import { useEffect, useState, useCallback, useMemo } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaPlus, FaSearch, FaEdit, FaEye, FaBan, FaCheckCircle,
    FaMapMarkedAlt, FaTrashAlt, FaTimes, FaRedo, FaArrowUp, FaArrowDown
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, ROUTE_STATUSES, StatusPill, useAuthConfig,
    TransportPageHeader, SummaryStrip, inputCls, labelCls, btnPrimary, btnGhost,
    btnActionEye, btnActionEdit, btnActionDanger, btnActionSuccess,
    modalBackdrop, modalPanel, EmptyState, LoadingState, ErrorState
} from './TransportShared';

const emptyForm = {
    routeNumber: '', routeName: '', origin: '', destination: '',
    stops: [], assignedVehicle: '', assignedDriver: '', status: 'Active'
};

const BusRoutes = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [routes, setRoutes] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [drivers, setDrivers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [modal, setModal] = useState(null);
    const [detail, setDetail] = useState(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState(emptyForm);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const params = {};
            if (search.trim()) params.search = search.trim();
            if (statusFilter) params.status = statusFilter;

            const [routesRes, vehiclesRes, driversRes] = await Promise.all([
                axios.get(`${TRANSPORT_API}/routes`, { ...config, params }),
                axios.get(`${TRANSPORT_API}/vehicles`, { ...config, params: { status: 'Active' } }),
                axios.get(`${TRANSPORT_API}/drivers`, { ...config, params: { status: 'Active' } })
            ]);
            setRoutes(Array.isArray(routesRes.data) ? routesRes.data : []);
            setVehicles(Array.isArray(vehiclesRes.data) ? vehiclesRes.data : []);
            setDrivers(Array.isArray(driversRes.data) ? driversRes.data : []);
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to load routes';
            setError(msg);
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    }, [config, search, statusFilter]);

    useEffect(() => {
        const timer = setTimeout(() => load(), 200);
        return () => clearTimeout(timer);
    }, [load]);

    const openCreate = () => {
        setForm(emptyForm);
        setModal({ mode: 'create' });
    };

    const openEdit = (r) => {
        setForm({
            routeNumber: r.routeNumber || '',
            routeName: r.routeName || '',
            origin: r.origin || '',
            destination: r.destination || '',
            stops: (r.stops || []).map((s, i) => ({
                name: s.name || '',
                order: s.order ?? i,
                departureTime: s.departureTime || ''
            })),
            assignedVehicle: r.assignedVehicle?._id || r.assignedVehicle || '',
            assignedDriver: r.assignedDriver?._id || r.assignedDriver || '',
            status: r.status || 'Active'
        });
        setModal({ mode: 'edit', item: r });
    };

    const addStop = () => {
        const next = [...(form.stops || [])];
        next.push({ name: '', order: next.length, departureTime: '' });
        setForm({ ...form, stops: next });
    };

    const updateStop = (idx, patch) => {
        const next = [...(form.stops || [])];
        next[idx] = { ...next[idx], ...patch };
        setForm({ ...form, stops: next });
    };

    const removeStop = (idx) => {
        const next = (form.stops || [])
            .filter((_, i) => i !== idx)
            .map((s, i) => ({ ...s, order: i }));
        setForm({ ...form, stops: next });
    };

    const moveStop = (idx, direction) => {
        const targetIdx = idx + direction;
        if (targetIdx < 0 || targetIdx >= form.stops.length) return;
        const next = [...form.stops];
        const temp = next[idx];
        next[idx] = next[targetIdx];
        next[targetIdx] = temp;
        const reordered = next.map((s, i) => ({ ...s, order: i }));
        setForm({ ...form, stops: reordered });
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.routeNumber.trim() || !form.origin.trim() || !form.destination.trim()) {
            toast.error('Route number, origin and destination are required');
            return;
        }

        // Validate stops
        const validStops = [];
        for (let i = 0; i < (form.stops || []).length; i++) {
            const s = form.stops[i];
            const name = (s.name || '').trim();
            if (!name) continue; // skip blank stops or flag
            validStops.push({
                name,
                order: i,
                departureTime: s.departureTime || undefined
            });
        }

        setSaving(true);
        try {
            const payload = {
                routeNumber: form.routeNumber.trim(),
                routeName: form.routeName.trim(),
                origin: form.origin.trim(),
                destination: form.destination.trim(),
                status: form.status,
                assignedVehicle: form.assignedVehicle || undefined,
                assignedDriver: form.assignedDriver || undefined,
                stops: validStops
            };

            if (modal?.mode === 'edit') {
                await axios.patch(`${TRANSPORT_API}/routes/${modal.item._id}`, payload, config);
                toast.success('Route updated successfully');
            } else {
                await axios.post(`${TRANSPORT_API}/routes`, payload, config);
                toast.success('Route created successfully');
            }
            setModal(null);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save route');
        } finally {
            setSaving(false);
        }
    };

    const setStatus = async (r, status) => {
        const verb = status === 'Active' ? 'Activate' : 'Deactivate';
        if (!window.confirm(`${verb} route ${r.routeNumber} (${r.routeName || r.origin})?`)) return;
        try {
            await axios.post(`${TRANSPORT_API}/routes/${r._id}/${status === 'Active' ? 'activate' : 'deactivate'}`, { status }, config);
            toast.success(`Route ${r.routeNumber} ${status.toLowerCase()}`);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
    };

    const sortedRoutes = useMemo(() => {
        return [...routes].sort((a, b) => (a.routeNumber || '').localeCompare(b.routeNumber || '', undefined, { numeric: true }));
    }, [routes]);

    const summaryItems = useMemo(() => {
        const total = routes.length;
        const active = routes.filter(r => r.status === 'Active').length;
        const inactive = routes.filter(r => r.status === 'Inactive').length;
        const totalStops = routes.reduce((acc, r) => acc + (r.stops?.length || 0), 0);
        const assignedVehicles = routes.filter(r => r.assignedVehicle).length;
        return [
            { label: 'Total Routes', value: total },
            { label: 'Active Routes', value: active, color: 'text-emerald-700' },
            { label: 'Inactive Routes', value: inactive, color: inactive > 0 ? 'text-amber-700' : 'text-slate-600' },
            { label: 'Total Stops', value: totalStops, color: 'text-indigo-700' },
            { label: 'Buses Assigned', value: assignedVehicles, color: 'text-blue-700' }
        ];
    }, [routes]);

    return (
        <div className="space-y-4">
            <TransportPageHeader
                title="Bus Routes"
                subtitle="Manage transport routes, ordered stops, vehicle and driver assignments."
                action={
                    <button onClick={openCreate} className={btnPrimary}>
                        <FaPlus className="text-xs" /> Create Route
                    </button>
                }
            />

            {/* Compact Summary Strip */}
            <SummaryStrip items={summaryItems} />

            {/* Compact Filter Toolbar */}
            <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <div className="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="relative flex-1 max-w-sm">
                        <FaSearch className="absolute left-3 top-2.5 text-slate-400 text-xs" />
                        <input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search route no, origin, destination..."
                            className={`${inputCls} pl-8 py-1.5 text-xs`}
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 sm:w-36"
                    >
                        <option value="">All Statuses</option>
                        {ROUTE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                </div>
                <div className="flex items-center justify-end gap-2 shrink-0">
                    <button onClick={load} className={btnGhost} title="Refresh routes" aria-label="Refresh routes">
                        <FaRedo className={`text-[11px] ${loading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                </div>
            </div>

            {/* Routes Table */}
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Configured Routes ({sortedRoutes.length})
                    </span>
                </div>

                {loading ? (
                    <LoadingState message="Loading routes from database…" />
                ) : error ? (
                    <ErrorState message={error} onRetry={load} />
                ) : sortedRoutes.length === 0 ? (
                    <EmptyState
                        icon={FaMapMarkedAlt}
                        title="No bus routes found"
                        sub="Create a new transit route to configure stops, vehicles, and scheduled runs."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                            <thead className="text-[11px] text-slate-500 uppercase bg-slate-50/80 border-b border-slate-200 font-bold">
                                <tr>
                                    <th className="px-4 py-3">Route</th>
                                    <th className="px-4 py-3">Transit Path</th>
                                    <th className="px-4 py-3">Stops</th>
                                    <th className="px-4 py-3">Assigned Vehicle</th>
                                    <th className="px-4 py-3">Assigned Driver</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {sortedRoutes.map(r => (
                                    <tr key={r._id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="px-4 py-3">
                                            <div className="font-bold text-slate-900">{r.routeNumber}</div>
                                            <div className="text-[11px] text-slate-500">{r.routeName || '—'}</div>
                                        </td>
                                        <td className="px-4 py-3 font-medium text-slate-800">
                                            <span>{r.origin}</span>
                                            <span className="text-slate-400 mx-1.5">→</span>
                                            <span>{r.destination}</span>
                                        </td>
                                        <td className="px-4 py-3 text-slate-600">
                                            {Array.isArray(r.stops) && r.stops.length > 0 ? (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                                                    {r.stops.length} stop{r.stops.length !== 1 ? 's' : ''}
                                                </span>
                                            ) : (
                                                <span className="text-slate-400">Direct non-stop</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-slate-700">
                                            {r.assignedVehicle ? (
                                                <div>
                                                    <div className="font-semibold text-slate-800">{r.assignedVehicle.registrationNumber}</div>
                                                    <div className="text-[11px] text-slate-500">{r.assignedVehicle.modelName || r.assignedVehicle.type}</div>
                                                </div>
                                            ) : (
                                                <span className="text-slate-400 italic">Unassigned</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-slate-700">
                                            {r.assignedDriver ? (
                                                <div>
                                                    <div className="font-semibold text-slate-800">{r.assignedDriver.name}</div>
                                                    <div className="text-[11px] text-slate-500">{r.assignedDriver.phone || 'No phone'}</div>
                                                </div>
                                            ) : (
                                                <span className="text-slate-400 italic">Unassigned</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <StatusPill status={r.status} />
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                    onClick={() => setDetail(r)}
                                                    className={btnActionEye}
                                                    title="View route details"
                                                    aria-label="View route details"
                                                >
                                                    <FaEye className="text-xs" />
                                                </button>
                                                <button
                                                    onClick={() => openEdit(r)}
                                                    className={btnActionEdit}
                                                    title="Edit route"
                                                    aria-label="Edit route"
                                                >
                                                    <FaEdit className="text-xs" />
                                                </button>
                                                {r.status === 'Active' ? (
                                                    <button
                                                        onClick={() => setStatus(r, 'Inactive')}
                                                        className={btnActionDanger}
                                                        title="Deactivate route"
                                                        aria-label="Deactivate route"
                                                    >
                                                        <FaBan className="text-xs" />
                                                    </button>
                                                ) : (
                                                    <button
                                                        onClick={() => setStatus(r, 'Active')}
                                                        className={btnActionSuccess}
                                                        title="Activate route"
                                                        aria-label="Activate route"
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

            {/* Read-Only Route Detail Modal (Eye Action) */}
            {detail && (
                <div className={modalBackdrop}>
                    <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    Route {detail.routeNumber} — {detail.routeName || 'Details'}
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {detail.origin} → {detail.destination}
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
                            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Route Status</span>
                                    <div className="mt-0.5"><StatusPill status={detail.status} /></div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Total Stops</span>
                                    <div className="font-semibold text-slate-800 text-sm mt-0.5">
                                        {(detail.stops || []).length} designated stop{(detail.stops || []).length !== 1 ? 's' : ''}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Assigned Vehicle</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">
                                        {detail.assignedVehicle ? `${detail.assignedVehicle.registrationNumber} (${detail.assignedVehicle.modelName || detail.assignedVehicle.type})` : 'None'}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Assigned Driver</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">
                                        {detail.assignedDriver ? `${detail.assignedDriver.name} (${detail.assignedDriver.phone || 'No phone'})` : 'None'}
                                    </div>
                                </div>
                            </div>

                            <div>
                                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                                    Ordered Stop Sequence
                                </h3>
                                {(detail.stops || []).length === 0 ? (
                                    <p className="text-slate-400 italic">No intermediate stops configured for this route.</p>
                                ) : (
                                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                                        <table className="w-full text-xs">
                                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold text-[10px] uppercase">
                                                <tr>
                                                    <th className="px-3 py-2 text-center w-12">Seq</th>
                                                    <th className="px-3 py-2">Stop Name</th>
                                                    <th className="px-3 py-2 text-right">Scheduled Time</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {(detail.stops || []).map((s, i) => (
                                                    <tr key={i} className="hover:bg-slate-50/50">
                                                        <td className="px-3 py-2 text-center font-bold text-slate-500">
                                                            {s.order !== undefined ? s.order + 1 : i + 1}
                                                        </td>
                                                        <td className="px-3 py-2 font-medium text-slate-800">{s.name}</td>
                                                        <td className="px-3 py-2 text-right font-mono text-slate-600">
                                                            {s.departureTime || '—'}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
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

            {/* Create / Edit Route Modal */}
            {modal && (
                <div className={modalBackdrop}>
                    <div className={`${modalPanel} max-w-2xl`}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    {modal.mode === 'edit' ? `Edit Route: ${modal.item?.routeNumber}` : 'Create Bus Route'}
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Configure path, assigned transport resources, and ordered pick-up points.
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
                            <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
                                {/* Section 1: Route Basics */}
                                <div>
                                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2">
                                        1. Route Information
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className={labelCls}>Route Number *</label>
                                            <input
                                                required
                                                value={form.routeNumber}
                                                onChange={e => setForm({ ...form, routeNumber: e.target.value })}
                                                placeholder="e.g. R-01"
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Route Name</label>
                                            <input
                                                value={form.routeName}
                                                onChange={e => setForm({ ...form, routeName: e.target.value })}
                                                placeholder="e.g. Campus Ring Expressway"
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Origin / Start *</label>
                                            <input
                                                required
                                                value={form.origin}
                                                onChange={e => setForm({ ...form, origin: e.target.value })}
                                                placeholder="e.g. Main Gate Terminal"
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Destination / End *</label>
                                            <input
                                                required
                                                value={form.destination}
                                                onChange={e => setForm({ ...form, destination: e.target.value })}
                                                placeholder="e.g. South Campus Complex"
                                                className={inputCls}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Section 2: Resource Assignment */}
                                <div>
                                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2">
                                        2. Resource Assignments &amp; Status
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div>
                                            <label className={labelCls}>Assigned Vehicle</label>
                                            <select
                                                value={form.assignedVehicle}
                                                onChange={e => setForm({ ...form, assignedVehicle: e.target.value })}
                                                className={inputCls}
                                            >
                                                <option value="">Unassigned</option>
                                                {(vehicles || []).map(v => (
                                                    <option key={v._id} value={v._id}>
                                                        {v.registrationNumber} ({v.modelName || v.type})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className={labelCls}>Assigned Driver</label>
                                            <select
                                                value={form.assignedDriver}
                                                onChange={e => setForm({ ...form, assignedDriver: e.target.value })}
                                                className={inputCls}
                                            >
                                                <option value="">Unassigned</option>
                                                {(drivers || []).map(d => (
                                                    <option key={d._id} value={d._id}>{d.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className={labelCls}>Route Status</label>
                                            <select
                                                value={form.status}
                                                onChange={e => setForm({ ...form, status: e.target.value })}
                                                className={inputCls}
                                            >
                                                {ROUTE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                {/* Section 3: Ordered Stops */}
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                                            3. Ordered Stops (Sequence &amp; Scheduled Timings)
                                        </div>
                                        <button
                                            type="button"
                                            onClick={addStop}
                                            className="text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2 py-1 rounded transition-colors inline-flex items-center gap-1"
                                        >
                                            <FaPlus className="text-[10px]" /> Add Stop
                                        </button>
                                    </div>

                                    {(form.stops || []).length === 0 ? (
                                        <div className="p-4 bg-slate-50 rounded-lg border border-dashed border-slate-200 text-center text-slate-400">
                                            No intermediate stops added. Click &quot;Add Stop&quot; to configure pick-up points along this route.
                                        </div>
                                    ) : (
                                        <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                                            {form.stops.map((s, i) => (
                                                <div
                                                    key={i}
                                                    className="flex items-center gap-2 p-2 bg-slate-50/70 border border-slate-200 rounded-lg"
                                                >
                                                    <span className="w-6 text-center font-bold text-slate-500 text-xs shrink-0">
                                                        {i + 1}
                                                    </span>
                                                    <div className="flex-1">
                                                        <input
                                                            value={s.name}
                                                            onChange={e => updateStop(i, { name: e.target.value })}
                                                            placeholder="Stop name (e.g. Science Block / Hostel 2)"
                                                            className={`${inputCls} py-1.5 text-xs mt-0`}
                                                            required
                                                        />
                                                    </div>
                                                    <div className="w-28 shrink-0">
                                                        <input
                                                            type="time"
                                                            value={s.departureTime || ''}
                                                            onChange={e => updateStop(i, { departureTime: e.target.value })}
                                                            className={`${inputCls} py-1.5 text-xs mt-0 font-mono`}
                                                        />
                                                    </div>
                                                    <div className="flex items-center gap-1 shrink-0">
                                                        <button
                                                            type="button"
                                                            disabled={i === 0}
                                                            onClick={() => moveStop(i, -1)}
                                                            className="p-1.5 text-slate-500 hover:text-slate-800 disabled:opacity-30 rounded hover:bg-slate-200"
                                                            title="Move stop up"
                                                        >
                                                            <FaArrowUp className="text-[10px]" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={i === form.stops.length - 1}
                                                            onClick={() => moveStop(i, 1)}
                                                            className="p-1.5 text-slate-500 hover:text-slate-800 disabled:opacity-30 rounded hover:bg-slate-200"
                                                            title="Move stop down"
                                                        >
                                                            <FaArrowDown className="text-[10px]" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => removeStop(i)}
                                                            className="p-1.5 text-rose-600 hover:text-rose-800 rounded hover:bg-rose-50"
                                                            title="Remove stop"
                                                        >
                                                            <FaTrashAlt className="text-[10px]" />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>
                                    Cancel
                                </button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving ? 'Saving Route…' : modal.mode === 'edit' ? 'Update Route' : 'Create Route'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BusRoutes;