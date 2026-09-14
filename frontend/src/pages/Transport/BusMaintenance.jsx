import { useEffect, useState, useCallback, useMemo } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaPlus, FaSearch, FaEye, FaTools, FaCheckCircle, FaBan,
    FaEdit, FaTimes, FaRedo, FaExclamationTriangle, FaPlay
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, MAINT_TYPES, MAINT_STATUSES, StatusPill, formatDate, toDateInput,
    TransportPageHeader, SummaryStrip, useAuthConfig, inputCls, labelCls, btnPrimary, btnGhost,
    btnActionEye, btnActionEdit, btnActionDanger, btnActionSuccess,
    modalBackdrop, modalPanel, EmptyState, LoadingState, ErrorState
} from './TransportShared';

const emptyForm = {
    vehicle: '', type: 'Routine Service', date: '',
    description: '', cost: '', status: 'Scheduled'
};

const BusMaintenance = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [records, setRecords] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [schedules, setSchedules] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [statusFilter, setStatusFilter] = useState('');
    const [vehicleFilter, setVehicleFilter] = useState('');
    const [search, setSearch] = useState('');
    const [modal, setModal] = useState(null);
    const [detail, setDetail] = useState(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState(emptyForm);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const params = {};
            if (statusFilter) params.status = statusFilter;
            if (vehicleFilter) params.vehicle = vehicleFilter;
            if (search.trim()) params.search = search.trim();

            const [recordsRes, vehiclesRes, schedulesRes] = await Promise.all([
                axios.get(`${TRANSPORT_API}/maintenance`, { ...config, params }),
                axios.get(`${TRANSPORT_API}/vehicles`, config),
                axios.get(`${TRANSPORT_API}/schedules`, { ...config, params: { status: 'Scheduled' } })
            ]);
            setRecords(Array.isArray(recordsRes.data) ? recordsRes.data : []);
            setVehicles(Array.isArray(vehiclesRes.data) ? vehiclesRes.data : []);
            setSchedules(Array.isArray(schedulesRes.data) ? schedulesRes.data : []);
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to load maintenance records';
            setError(msg);
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    }, [config, statusFilter, vehicleFilter, search]);

    useEffect(() => {
        const timer = setTimeout(() => load(), 200);
        return () => clearTimeout(timer);
    }, [load]);

    const openCreate = () => {
        setForm({
            ...emptyForm,
            date: new Date().toISOString().slice(0, 10)
        });
        setModal({ mode: 'create' });
    };

    const openEdit = (r) => {
        setForm({
            vehicle: r.vehicle?._id || r.vehicle || '',
            type: r.type || 'Routine Service',
            date: toDateInput(r.date),
            description: r.description || '',
            cost: r.cost ?? '',
            status: r.status || 'Scheduled'
        });
        setModal({ mode: 'edit', item: r });
    };

    // Find active scheduled trips that might be affected by vehicle maintenance
    const getAffectedTrips = (vehicleId) => {
        if (!vehicleId) return [];
        return schedules.filter(s => {
            const vId = s.vehicle?._id || s.vehicle;
            return String(vId) === String(vehicleId);
        });
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.vehicle || !form.type || !form.date) {
            toast.error('Vehicle, maintenance type, and date are required');
            return;
        }

        setSaving(true);
        try {
            const payload = {
                ...form,
                cost: form.cost === '' ? undefined : Number(form.cost),
                description: form.description.trim() || undefined
            };

            if (modal?.mode === 'edit') {
                delete payload.vehicle;
                await axios.patch(`${TRANSPORT_API}/maintenance/${modal.item._id}`, payload, config);
                toast.success('Maintenance record updated');
            } else {
                await axios.post(`${TRANSPORT_API}/maintenance`, payload, config);
                toast.success('Maintenance logged successfully');
            }
            setModal(null);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save maintenance record');
        } finally {
            setSaving(false);
        }
    };

    const [conflictConfirm, setConflictConfirm] = useState(null);

    const setStatus = async (r, status, acknowledge = false) => {
        const affected = getAffectedTrips(r.vehicle?._id || r.vehicle);
        if (status === 'In Progress' && affected.length > 0 && !acknowledge) {
            setConflictConfirm({ record: r, status: 'In Progress', affectedTrips: affected });
            return;
        }

        try {
            await axios.post(`${TRANSPORT_API}/maintenance/${r._id}/status`, {
                status,
                acknowledgeConflicts: acknowledge
            }, config);
            toast.success(`Maintenance marked as ${status.toLowerCase()}`);
            setConflictConfirm(null);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
    };

    const summaryItems = useMemo(() => {
        const total = records.length;
        const inProgress = records.filter(r => r.status === 'In Progress').length;
        const scheduled = records.filter(r => r.status === 'Scheduled').length;
        const completed = records.filter(r => r.status === 'Completed').length;
        const cancelled = records.filter(r => r.status === 'Cancelled').length;
        return [
            { label: 'Total Records', value: total },
            { label: 'In Progress (Offline)', value: inProgress, color: inProgress > 0 ? 'text-amber-700' : 'text-slate-700' },
            { label: 'Scheduled', value: scheduled, color: 'text-sky-700' },
            { label: 'Completed', value: completed, color: 'text-emerald-700' },
            { label: 'Cancelled', value: cancelled, color: 'text-slate-500' }
        ];
    }, [records]);

    return (
        <div className="space-y-4">
            <TransportPageHeader
                title="Vehicle Maintenance"
                subtitle="Track service schedules, repairs, vehicle downtime and maintenance costs."
                action={
                    <button onClick={openCreate} className={btnPrimary}>
                        <FaPlus className="text-xs" /> Log Maintenance
                    </button>
                }
            />

            {/* Compact Summary Strip */}
            <SummaryStrip items={summaryItems} />

            {/* Compact Filter Toolbar */}
            <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <div className="flex flex-1 flex-wrap items-center gap-2">
                    <div className="relative flex-1 max-w-sm">
                        <FaSearch className="absolute left-3 top-2.5 text-slate-400 text-xs" />
                        <input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search vehicle reg no or model..."
                            className={`${inputCls} pl-8 py-1.5 text-xs`}
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 sm:w-36"
                    >
                        <option value="">All Statuses</option>
                        {MAINT_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select
                        value={vehicleFilter}
                        onChange={e => setVehicleFilter(e.target.value)}
                        className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 sm:w-44"
                    >
                        <option value="">All Vehicles</option>
                        {vehicles.map(v => (
                            <option key={v._id} value={v._id}>{v.registrationNumber} ({v.type})</option>
                        ))}
                    </select>
                </div>
                <div className="flex items-center justify-end gap-2 shrink-0">
                    <button onClick={load} className={btnGhost} title="Refresh records" aria-label="Refresh records">
                        <FaRedo className={`text-[11px] ${loading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                </div>
            </div>

            {/* Maintenance Table */}
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Maintenance Work Orders ({records.length})
                    </span>
                </div>

                {loading ? (
                    <LoadingState message="Loading maintenance records from database…" />
                ) : error ? (
                    <ErrorState message={error} onRetry={load} />
                ) : records.length === 0 ? (
                    <EmptyState
                        icon={FaTools}
                        title="No maintenance records found"
                        sub="Log a routine inspection, repair, or service job to track vehicle health and downtime."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                            <thead className="text-[11px] text-slate-500 uppercase bg-slate-50/80 border-b border-slate-200 font-bold">
                                <tr>
                                    <th className="px-4 py-3">Vehicle</th>
                                    <th className="px-4 py-3">Service Type</th>
                                    <th className="px-4 py-3">Scheduled / Date</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3">Expense</th>
                                    <th className="px-4 py-3">Scope / Description</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {records.map(r => {
                                    const affected = getAffectedTrips(r.vehicle?._id || r.vehicle);
                                    const hasImpact = (r.status === 'In Progress' || r.status === 'Scheduled') && affected.length > 0;

                                    return (
                                        <tr key={r._id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="px-4 py-3">
                                                <div className="font-bold text-slate-900 tracking-tight">
                                                    {r.vehicle?.registrationNumber || '—'}
                                                </div>
                                                <div className="text-[11px] text-slate-500">
                                                    {r.vehicle?.modelName || r.vehicle?.type || ''}
                                                </div>
                                                {hasImpact && (
                                                    <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                                                        <FaExclamationTriangle className="text-[9px]" /> {affected.length} trip{affected.length !== 1 ? 's' : ''} affected
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 font-semibold text-slate-800">
                                                {r.type}
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">
                                                {formatDate(r.date)}
                                            </td>
                                            <td className="px-4 py-3">
                                                <StatusPill status={r.status} />
                                            </td>
                                            <td className="px-4 py-3 font-mono font-medium text-slate-800">
                                                {r.cost !== undefined && r.cost !== null ? `₹${Number(r.cost).toLocaleString('en-IN')}` : '—'}
                                            </td>
                                            <td className="px-4 py-3 max-w-xs truncate text-slate-600">
                                                {r.description || '—'}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <button
                                                        onClick={() => setDetail(r)}
                                                        className={btnActionEye}
                                                        title="View maintenance details"
                                                        aria-label="View maintenance details"
                                                    >
                                                        <FaEye className="text-xs" />
                                                    </button>
                                                    <button
                                                        onClick={() => openEdit(r)}
                                                        className={btnActionEdit}
                                                        title="Edit record"
                                                        aria-label="Edit record"
                                                    >
                                                        <FaEdit className="text-xs" />
                                                    </button>

                                                    {r.status === 'Scheduled' && (
                                                        <button
                                                            onClick={() => setStatus(r, 'In Progress')}
                                                            className={btnActionSuccess}
                                                            title="Mark In Progress (brings vehicle offline)"
                                                            aria-label="Mark In Progress"
                                                        >
                                                            <FaPlay className="text-xs" />
                                                        </button>
                                                    )}

                                                    {r.status === 'In Progress' && (
                                                        <button
                                                            onClick={() => setStatus(r, 'Completed')}
                                                            className={btnActionSuccess}
                                                            title="Complete maintenance (restores vehicle)"
                                                            aria-label="Complete maintenance"
                                                        >
                                                            <FaCheckCircle className="text-xs" />
                                                        </button>
                                                    )}

                                                    {(r.status === 'Scheduled' || r.status === 'In Progress') && (
                                                        <button
                                                            onClick={() => setStatus(r, 'Cancelled')}
                                                            className={btnActionDanger}
                                                            title="Cancel maintenance"
                                                            aria-label="Cancel maintenance"
                                                        >
                                                            <FaBan className="text-xs" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Read-Only Maintenance Details Modal (Eye Action) */}
            {detail && (
                <div className={modalBackdrop}>
                    <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    Maintenance: {detail.vehicle?.registrationNumber || 'Vehicle'}
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {detail.type} · Status: {detail.status}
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
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Target Vehicle</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">
                                        {detail.vehicle?.registrationNumber} ({detail.vehicle?.modelName || detail.vehicle?.type})
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Work Status</span>
                                    <div className="mt-0.5"><StatusPill status={detail.status} /></div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Service Category</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">{detail.type}</div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Recorded Date</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">{formatDate(detail.date)}</div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Incurred Cost</span>
                                    <div className="font-mono font-bold text-slate-800 mt-0.5">
                                        {detail.cost !== undefined && detail.cost !== null ? `₹${Number(detail.cost).toLocaleString('en-IN')}` : 'None recorded'}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Completion Timestamp</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">{formatDate(detail.completedAt)}</div>
                                </div>
                            </div>

                            {/* Impact warning on active trips */}
                            {(() => {
                                const affected = getAffectedTrips(detail.vehicle?._id || detail.vehicle);
                                if (affected.length === 0) return null;
                                return (
                                    <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
                                        <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                                            <FaExclamationTriangle className="text-amber-600" />
                                            Active Schedule Trips Assigned to this Vehicle ({affected.length})
                                        </div>
                                        <div className="mt-1.5 space-y-1 text-xs text-amber-800">
                                            {affected.map(s => (
                                                <div key={s._id} className="flex justify-between">
                                                    <span>{s.day} · {s.departureTime}–{s.arrivalTime} ({s.tripType})</span>
                                                    <span>Route: {s.route?.routeNumber || '—'}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })()}

                            {detail.description && (
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Job Scope / Technician Notes</span>
                                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-slate-700 mt-1 whitespace-pre-wrap">
                                        {detail.description}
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

            {/* Log / Edit Maintenance Modal */}
            {modal && (
                <div className={modalBackdrop}>
                    <div className={`${modalPanel} max-w-lg`}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    {modal.mode === 'edit' ? 'Edit Maintenance Work Order' : 'Log Vehicle Maintenance'}
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Track repair orders, preventive maintenance, downtime and costs.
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
                                <div>
                                    <label className={labelCls}>Target Vehicle *</label>
                                    <select
                                        required
                                        disabled={modal.mode === 'edit'}
                                        value={form.vehicle}
                                        onChange={e => setForm({ ...form, vehicle: e.target.value })}
                                        className={inputCls}
                                    >
                                        <option value="">Select vehicle</option>
                                        {vehicles.filter(v => v.status !== 'Retired').map(v => (
                                            <option key={v._id} value={v._id}>
                                                {v.registrationNumber} ({v.type}) {v.status === 'In Maintenance' ? '[Currently In Maintenance]' : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Affected Trips Warning inside Form */}
                                {(() => {
                                    const affected = getAffectedTrips(form.vehicle);
                                    if (affected.length === 0) return null;
                                    return (
                                        <div className="p-2.5 bg-amber-50 rounded-lg border border-amber-200 text-amber-800 text-[11px]">
                                            <span className="font-bold">⚠️ Notice:</span> This vehicle is scheduled for {affected.length} active trip run(s). Moving status to &quot;In Progress&quot; will place this vehicle in maintenance downtime.
                                        </div>
                                    );
                                })()}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className={labelCls}>Maintenance Category *</label>
                                        <select
                                            required
                                            value={form.type}
                                            onChange={e => setForm({ ...form, type: e.target.value })}
                                            className={inputCls}
                                        >
                                            {MAINT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className={labelCls}>Scheduled / Job Date *</label>
                                        <input
                                            type="date"
                                            required
                                            value={form.date}
                                            onChange={e => setForm({ ...form, date: e.target.value })}
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Operational Status</label>
                                        <select
                                            value={form.status}
                                            onChange={e => setForm({ ...form, status: e.target.value })}
                                            className={inputCls}
                                        >
                                            {MAINT_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className={labelCls}>Cost / Estimated Expense (₹)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={form.cost}
                                            onChange={e => setForm({ ...form, cost: e.target.value })}
                                            placeholder="e.g. 8500"
                                            className={`${inputCls} font-mono`}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className={labelCls}>Work Description / Parts Replaced</label>
                                    <textarea
                                        rows="3"
                                        value={form.description}
                                        onChange={e => setForm({ ...form, description: e.target.value })}
                                        placeholder="Specific service items: oil filter, brake shoe, clutch adjustment, authorized garage details..."
                                        className={inputCls}
                                    />
                                </div>
                            </div>

                            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>
                                    Cancel
                                </button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving ? 'Saving…' : modal.mode === 'edit' ? 'Update Record' : 'Log Maintenance'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Operational Downtime & Conflict Warning Modal */}
            {conflictConfirm && (
                <div className={modalBackdrop}>
                    <div className={`${modalPanel} max-w-lg`}>
                        <div className="px-5 py-3.5 border-b border-amber-200 bg-amber-50/70 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <FaExclamationTriangle className="text-amber-600 text-sm" />
                                <h2 className="text-sm font-bold text-amber-900">
                                    Operational Downtime &amp; Conflict Warning
                                </h2>
                            </div>
                            <button
                                onClick={() => setConflictConfirm(null)}
                                className="text-amber-500 hover:text-amber-800 p-1"
                                title="Close"
                                aria-label="Close"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>

                        <div className="p-5 space-y-3.5 text-xs text-slate-700">
                            <p className="text-slate-600">
                                Vehicle <strong className="text-slate-900">{conflictConfirm.record?.vehicle?.registrationNumber || 'selected'}</strong> is assigned to <strong className="text-amber-700">{conflictConfirm.affectedTrips.length} active scheduled trip(s)</strong>. Moving this vehicle into &quot;In Progress&quot; maintenance will place it offline and disrupt the following scheduled runs:
                            </p>

                            <div className="border border-slate-200 rounded-lg overflow-hidden max-h-48 overflow-y-auto">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600 text-[11px]">
                                        <tr>
                                            <th className="px-3 py-2">Route</th>
                                            <th className="px-3 py-2">Day</th>
                                            <th className="px-3 py-2">Time Window</th>
                                            <th className="px-3 py-2">Type</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 font-medium">
                                        {conflictConfirm.affectedTrips.map(s => (
                                            <tr key={s._id} className="hover:bg-slate-50">
                                                <td className="px-3 py-2 font-bold text-slate-900">
                                                    {s.route?.routeNumber || 'Route'}
                                                </td>
                                                <td className="px-3 py-2 text-slate-700">{s.day}</td>
                                                <td className="px-3 py-2 font-mono text-slate-600">{s.departureTime} – {s.arrivalTime}</td>
                                                <td className="px-3 py-2 text-sky-700">{s.tripType}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[11px]">
                                Please confirm you want to proceed with vehicle downtime. Alternative vehicle allocation should be scheduled to avoid route disruption.
                            </div>
                        </div>

                        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
                            <button type="button" onClick={() => setConflictConfirm(null)} className={btnGhost}>
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => setStatus(conflictConfirm.record, conflictConfirm.status, true)}
                                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold shadow-2xs"
                            >
                                Confirm Downtime &amp; Start Service
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BusMaintenance;