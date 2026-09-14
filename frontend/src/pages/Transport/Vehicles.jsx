import { useEffect, useState, useCallback, useMemo } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaPlus, FaSearch, FaEdit, FaEye, FaBan, FaCheckCircle,
    FaBus, FaTools, FaTrashRestore, FaTimes, FaRedo
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, VEHICLE_TYPES, VEHICLE_STATUSES, StatusPill, formatDate, toDateInput,
    TransportPageHeader, SummaryStrip, useAuthConfig, inputCls, labelCls, btnPrimary, btnGhost,
    btnActionEye, btnActionEdit, btnActionDanger, btnActionSuccess,
    modalBackdrop, modalPanel, EmptyState, LoadingState, ErrorState
} from './TransportShared';

const emptyForm = {
    registrationNumber: '', type: 'Bus', modelName: '', seatingCapacity: '',
    status: 'Active', assignedRoute: '', assignedDriver: '',
    purchaseDate: '', insuranceExpiry: '', fitnessExpiry: '', permitExpiry: '', notes: ''
};

const Vehicles = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [vehicles, setVehicles] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [drivers, setDrivers] = useState([]);
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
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
            if (typeFilter) params.type = typeFilter;

            const [vehiclesRes, routesRes, driversRes, summaryRes] = await Promise.all([
                axios.get(`${TRANSPORT_API}/vehicles`, { ...config, params }),
                axios.get(`${TRANSPORT_API}/routes`, { ...config, params: { status: 'Active' } }),
                axios.get(`${TRANSPORT_API}/drivers`, { ...config, params: { status: 'Active' } }),
                axios.get(`${TRANSPORT_API}/summary`, config)
            ]);
            setVehicles(Array.isArray(vehiclesRes.data) ? vehiclesRes.data : []);
            setRoutes(Array.isArray(routesRes.data) ? routesRes.data : []);
            setDrivers(Array.isArray(driversRes.data) ? driversRes.data : []);
            setSummary(summaryRes.data || null);
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to load vehicles';
            setError(msg);
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    }, [config, search, statusFilter, typeFilter]);

    useEffect(() => {
        const timer = setTimeout(() => load(), 200);
        return () => clearTimeout(timer);
    }, [load]);

    const openCreate = () => {
        setForm(emptyForm);
        setModal({ mode: 'create' });
    };

    const openEdit = (v) => {
        setForm({
            registrationNumber: v.registrationNumber || '',
            type: v.type || 'Bus',
            modelName: v.modelName || '',
            seatingCapacity: v.seatingCapacity ?? '',
            status: v.status || 'Active',
            assignedRoute: v.assignedRoute?._id || v.assignedRoute || '',
            assignedDriver: v.assignedDriver?._id || v.assignedDriver || '',
            purchaseDate: toDateInput(v.purchaseDate),
            insuranceExpiry: toDateInput(v.insuranceExpiry),
            fitnessExpiry: toDateInput(v.fitnessExpiry),
            permitExpiry: toDateInput(v.permitExpiry),
            notes: v.notes || ''
        });
        setModal({ mode: 'edit', item: v });
    };

    const openDetail = async (v) => {
        try {
            const res = await axios.get(`${TRANSPORT_API}/vehicles/${v._id}`, config);
            setDetail(res.data);
        } catch {
            setDetail(v);
        }
    };

    const handleSave = async (e) => {
        e.preventDefault();
        const regNo = form.registrationNumber.trim();
        if (!regNo || !form.type) {
            toast.error('Registration number and vehicle type are required');
            return;
        }

        if (form.seatingCapacity !== '' && Number(form.seatingCapacity) <= 0) {
            toast.error('Seating capacity must be a positive number');
            return;
        }

        setSaving(true);
        try {
            const payload = {
                ...form,
                registrationNumber: regNo,
                modelName: form.modelName.trim(),
                seatingCapacity: form.seatingCapacity === '' ? undefined : Number(form.seatingCapacity),
                assignedRoute: form.assignedRoute || undefined,
                assignedDriver: form.assignedDriver || undefined,
                purchaseDate: form.purchaseDate || undefined,
                insuranceExpiry: form.insuranceExpiry || undefined,
                fitnessExpiry: form.fitnessExpiry || undefined,
                permitExpiry: form.permitExpiry || undefined
            };

            if (modal?.mode === 'edit') {
                await axios.patch(`${TRANSPORT_API}/vehicles/${modal.item._id}`, payload, config);
                toast.success('Vehicle updated successfully');
            } else {
                await axios.post(`${TRANSPORT_API}/vehicles`, payload, config);
                toast.success('Vehicle added to fleet');
            }
            setModal(null);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save vehicle');
        } finally {
            setSaving(false);
        }
    };

    const setStatus = async (v, status) => {
        const verb = status === 'Retired' ? 'Retire' : 'Reactivate';
        if (!window.confirm(`${verb} vehicle ${v.registrationNumber}?`)) return;
        try {
            if (status === 'Retired') {
                await axios.post(`${TRANSPORT_API}/vehicles/${v._id}/deactivate`, {}, config);
                toast.success(`Vehicle ${v.registrationNumber} retired`);
            } else {
                await axios.patch(`${TRANSPORT_API}/vehicles/${v._id}`, { status: 'Active' }, config);
                toast.success(`Vehicle ${v.registrationNumber} reactivated`);
            }
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
    };

    const summaryItems = useMemo(() => [
        { label: 'Total Vehicles', value: summary?.vehicles?.total ?? vehicles.length },
        { label: 'Active', value: summary?.vehicles?.active ?? vehicles.filter(v => v.status === 'Active').length, color: 'text-emerald-700' },
        { label: 'Maintenance', value: summary?.vehicles?.inMaintenance ?? vehicles.filter(v => v.status === 'In Maintenance').length, color: 'text-amber-700' },
        { label: 'Retired', value: summary?.vehicles?.retired ?? vehicles.filter(v => v.status === 'Retired').length, color: 'text-rose-700' }
    ], [summary, vehicles]);

    return (
        <div className="space-y-4">
            <TransportPageHeader
                title="Vehicle Fleet"
                subtitle="Manage university transport vehicles, capacities, assignments and compliance."
                action={
                    <button onClick={openCreate} className={btnPrimary}>
                        <FaPlus className="text-xs" /> Add Vehicle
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
                            placeholder="Search reg no, model, type..."
                            className={`${inputCls} pl-8 py-1.5 text-xs`}
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 sm:w-36"
                    >
                        <option value="">All Statuses</option>
                        {VEHICLE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select
                        value={typeFilter}
                        onChange={e => setTypeFilter(e.target.value)}
                        className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 sm:w-36"
                    >
                        <option value="">All Types</option>
                        {VEHICLE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                </div>
                <div className="flex items-center justify-end gap-2 shrink-0">
                    <button onClick={load} className={btnGhost} title="Refresh fleet" aria-label="Refresh fleet">
                        <FaRedo className={`text-[11px] ${loading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                </div>
            </div>

            {/* Fleet Table */}
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Fleet Inventory ({vehicles.length})
                    </span>
                </div>

                {loading ? (
                    <LoadingState message="Loading vehicles from database…" />
                ) : error ? (
                    <ErrorState message={error} onRetry={load} />
                ) : vehicles.length === 0 ? (
                    <EmptyState
                        icon={FaBus}
                        title="No vehicles found"
                        sub="Register a campus bus, mini bus, or van to begin scheduling trips and routes."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                            <thead className="text-[11px] text-slate-500 uppercase bg-slate-50/80 border-b border-slate-200 font-bold">
                                <tr>
                                    <th className="px-4 py-3">Vehicle</th>
                                    <th className="px-4 py-3">Type</th>
                                    <th className="px-4 py-3">Capacity</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3">Assigned Route</th>
                                    <th className="px-4 py-3">Assigned Driver</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {vehicles.map(v => (
                                    <tr key={v._id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="px-4 py-3">
                                            <div className="font-bold text-slate-900 tracking-tight">{v.registrationNumber}</div>
                                            <div className="text-[11px] text-slate-500">{v.modelName || v.vehicleId || '—'}</div>
                                        </td>
                                        <td className="px-4 py-3 text-slate-700 font-medium">
                                            {v.type}
                                        </td>
                                        <td className="px-4 py-3 text-slate-700">
                                            {v.seatingCapacity ? `${v.seatingCapacity} seats` : '—'}
                                        </td>
                                        <td className="px-4 py-3">
                                            <StatusPill status={v.status} />
                                        </td>
                                        <td className="px-4 py-3 text-slate-700">
                                            {v.assignedRoute ? (
                                                <div>
                                                    <div className="font-semibold text-slate-800">{v.assignedRoute.routeNumber}</div>
                                                    <div className="text-[11px] text-slate-500 truncate max-w-xs">{v.assignedRoute.origin} → {v.assignedRoute.destination}</div>
                                                </div>
                                            ) : (
                                                <span className="text-slate-400 italic">Unassigned</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-slate-700">
                                            {v.assignedDriver ? (
                                                <div>
                                                    <div className="font-semibold text-slate-800">{v.assignedDriver.name}</div>
                                                    <div className="text-[11px] text-slate-500">{v.assignedDriver.phone || 'No phone'}</div>
                                                </div>
                                            ) : (
                                                <span className="text-slate-400 italic">Unassigned</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                    onClick={() => openDetail(v)}
                                                    className={btnActionEye}
                                                    title="View vehicle details"
                                                    aria-label="View vehicle details"
                                                >
                                                    <FaEye className="text-xs" />
                                                </button>
                                                <button
                                                    onClick={() => openEdit(v)}
                                                    className={btnActionEdit}
                                                    title="Edit vehicle"
                                                    aria-label="Edit vehicle"
                                                >
                                                    <FaEdit className="text-xs" />
                                                </button>
                                                {v.status !== 'Retired' ? (
                                                    <button
                                                        onClick={() => setStatus(v, 'Retired')}
                                                        className={btnActionDanger}
                                                        title="Retire vehicle"
                                                        aria-label="Retire vehicle"
                                                    >
                                                        <FaBan className="text-xs" />
                                                    </button>
                                                ) : (
                                                    <button
                                                        onClick={() => setStatus(v, 'Active')}
                                                        className={btnActionSuccess}
                                                        title="Reactivate vehicle"
                                                        aria-label="Reactivate vehicle"
                                                    >
                                                        <FaTrashRestore className="text-xs" />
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

            {/* Read-Only Vehicle Details Modal (Eye Action) */}
            {detail && (
                <div className={modalBackdrop}>
                    <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    {detail.registrationNumber}
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {detail.type} {detail.modelName ? `· ${detail.modelName}` : ''}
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
                            {/* Section: Overview */}
                            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Current Status</span>
                                    <div className="mt-0.5"><StatusPill status={detail.status} /></div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Seating Capacity</span>
                                    <div className="font-semibold text-slate-800 text-sm mt-0.5">
                                        {detail.seatingCapacity ? `${detail.seatingCapacity} Passengers` : 'Not specified'}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Assigned Route</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">
                                        {detail.assignedRoute ? `${detail.assignedRoute.routeNumber} (${detail.assignedRoute.origin} → ${detail.assignedRoute.destination})` : 'None'}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Assigned Driver</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">
                                        {detail.assignedDriver ? `${detail.assignedDriver.name} (${detail.assignedDriver.phone || 'No phone'})` : 'None'}
                                    </div>
                                </div>
                            </div>

                            {/* Section: Compliance & Expiries */}
                            <div>
                                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                                    Statutory Compliance &amp; Expiries
                                </h3>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                    <div className="border border-slate-200 rounded-lg p-2.5 bg-white">
                                        <div className="text-[10px] font-bold text-slate-400 uppercase">Purchase Date</div>
                                        <div className="font-semibold text-slate-800 mt-0.5">{formatDate(detail.purchaseDate)}</div>
                                    </div>
                                    <div className="border border-slate-200 rounded-lg p-2.5 bg-white">
                                        <div className="text-[10px] font-bold text-slate-400 uppercase">Insurance Expiry</div>
                                        <div className="font-semibold text-slate-800 mt-0.5">{formatDate(detail.insuranceExpiry)}</div>
                                    </div>
                                    <div className="border border-slate-200 rounded-lg p-2.5 bg-white">
                                        <div className="text-[10px] font-bold text-slate-400 uppercase">Fitness Expiry</div>
                                        <div className="font-semibold text-slate-800 mt-0.5">{formatDate(detail.fitnessExpiry)}</div>
                                    </div>
                                    <div className="border border-slate-200 rounded-lg p-2.5 bg-white">
                                        <div className="text-[10px] font-bold text-slate-400 uppercase">Permit Expiry</div>
                                        <div className="font-semibold text-slate-800 mt-0.5">{formatDate(detail.permitExpiry)}</div>
                                    </div>
                                </div>
                            </div>

                            {/* Section: Open Maintenance */}
                            {Array.isArray(detail.openMaintenance) && detail.openMaintenance.length > 0 && (
                                <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
                                    <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                                        <FaTools className="text-amber-600" /> Active Maintenance Records ({detail.openMaintenance.length})
                                    </div>
                                    <div className="mt-1.5 space-y-1 text-xs text-amber-800">
                                        {detail.openMaintenance.map(m => (
                                            <div key={m._id} className="flex justify-between">
                                                <span>{m.type} ({m.status})</span>
                                                <span>{formatDate(m.date)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Section: Notes */}
                            {detail.notes && (
                                <div>
                                    <div className="text-[10px] font-bold uppercase text-slate-400">Internal Operational Notes</div>
                                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-slate-700 mt-1 whitespace-pre-wrap">
                                        {detail.notes}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
                            <button onClick={() => setDetail(null)} className={btnGhost}>
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add / Edit Vehicle Modal */}
            {modal && (
                <div className={modalBackdrop}>
                    <div className={`${modalPanel} max-w-2xl`}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    {modal.mode === 'edit' ? `Edit Vehicle: ${modal.item?.registrationNumber}` : 'Add Vehicle to Fleet'}
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Register vehicle details, capacity, assigned line, and statutory documents.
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
                                {/* Section 1: Vehicle Information */}
                                <div>
                                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2">
                                        1. Vehicle Information
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className={labelCls}>Registration Number *</label>
                                            <input
                                                required
                                                value={form.registrationNumber}
                                                onChange={e => setForm({ ...form, registrationNumber: e.target.value.toUpperCase() })}
                                                placeholder="e.g. MH-01-AB-1234"
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Vehicle Type *</label>
                                            <select
                                                required
                                                value={form.type}
                                                onChange={e => setForm({ ...form, type: e.target.value })}
                                                className={inputCls}
                                            >
                                                {VEHICLE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className={labelCls}>Model / Make Name</label>
                                            <input
                                                value={form.modelName}
                                                onChange={e => setForm({ ...form, modelName: e.target.value })}
                                                placeholder="e.g. Tata Starbus Ultra / Ashok Leyland"
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Seating Capacity</label>
                                            <input
                                                type="number"
                                                min="1"
                                                value={form.seatingCapacity}
                                                onChange={e => setForm({ ...form, seatingCapacity: e.target.value })}
                                                placeholder="e.g. 45"
                                                className={inputCls}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Section 2: Assignment */}
                                <div>
                                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2">
                                        2. Status &amp; Assignment
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div>
                                            <label className={labelCls}>Operational Status</label>
                                            <select
                                                value={form.status}
                                                onChange={e => setForm({ ...form, status: e.target.value })}
                                                className={inputCls}
                                            >
                                                {VEHICLE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className={labelCls}>Assigned Route</label>
                                            <select
                                                value={form.assignedRoute}
                                                onChange={e => setForm({ ...form, assignedRoute: e.target.value })}
                                                className={inputCls}
                                            >
                                                <option value="">Unassigned</option>
                                                {(routes || []).map(r => (
                                                    <option key={r._id} value={r._id}>
                                                        {r.routeNumber} — {r.origin} → {r.destination}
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
                                    </div>
                                </div>

                                {/* Section 3: Statutory Compliance */}
                                <div>
                                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2">
                                        3. Compliance Dates &amp; Expiries
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className={labelCls}>Purchase / Induction Date</label>
                                            <input
                                                type="date"
                                                value={form.purchaseDate}
                                                onChange={e => setForm({ ...form, purchaseDate: e.target.value })}
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Insurance Expiry</label>
                                            <input
                                                type="date"
                                                value={form.insuranceExpiry}
                                                onChange={e => setForm({ ...form, insuranceExpiry: e.target.value })}
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Fitness Certificate Expiry</label>
                                            <input
                                                type="date"
                                                value={form.fitnessExpiry}
                                                onChange={e => setForm({ ...form, fitnessExpiry: e.target.value })}
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Permit Expiry</label>
                                            <input
                                                type="date"
                                                value={form.permitExpiry}
                                                onChange={e => setForm({ ...form, permitExpiry: e.target.value })}
                                                className={inputCls}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Section 4: Notes */}
                                <div>
                                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1">
                                        4. Operational Notes
                                    </div>
                                    <textarea
                                        rows="2"
                                        value={form.notes}
                                        onChange={e => setForm({ ...form, notes: e.target.value })}
                                        placeholder="Special vehicle notes, chassis remarks, service dealer contacts..."
                                        className={inputCls}
                                    />
                                </div>
                            </div>

                            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>
                                    Cancel
                                </button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving ? 'Saving Vehicle…' : modal.mode === 'edit' ? 'Update Vehicle' : 'Add Vehicle'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Vehicles;