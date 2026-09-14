import { useEffect, useState, useCallback, useMemo } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaPlus, FaSearch, FaEdit, FaEye, FaBan, FaCheckCircle,
    FaIdCard, FaTimes, FaRedo, FaExclamationTriangle
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, StatusPill, formatDate, toDateInput,
    TransportPageHeader, SummaryStrip, useAuthConfig, inputCls, labelCls, btnPrimary, btnGhost,
    btnActionEye, btnActionEdit, btnActionDanger, btnActionSuccess,
    modalBackdrop, modalPanel, EmptyState, LoadingState, ErrorState
} from './TransportShared';

const emptyForm = {
    name: '', phone: '', licenseNumber: '', licenseExpiry: '',
    status: 'Active', notes: ''
};

const Drivers = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [drivers, setDrivers] = useState([]);
    const [routes, setRoutes] = useState([]);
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

            const [driversRes, routesRes] = await Promise.all([
                axios.get(`${TRANSPORT_API}/drivers`, { ...config, params }),
                axios.get(`${TRANSPORT_API}/routes`, config)
            ]);
            setDrivers(Array.isArray(driversRes.data) ? driversRes.data : []);
            setRoutes(Array.isArray(routesRes.data) ? routesRes.data : []);
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to load drivers';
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

    const openEdit = (d) => {
        setForm({
            name: d.name || '',
            phone: d.phone || '',
            licenseNumber: d.licenseNumber || '',
            licenseExpiry: toDateInput(d.licenseExpiry),
            status: d.status || 'Active',
            notes: d.notes || ''
        });
        setModal({ mode: 'edit', item: d });
    };

    const getAssignedRoutes = (driverId) => {
        return routes.filter(r => {
            const assigned = r.assignedDriver?._id || r.assignedDriver;
            return String(assigned) === String(driverId);
        });
    };

    const isExpired = (dateVal) => {
        if (!dateVal) return false;
        const d = new Date(dateVal);
        return !isNaN(d) && d < new Date();
    };

    const isExpiringSoon = (dateVal) => {
        if (!dateVal) return false;
        const d = new Date(dateVal);
        const now = new Date();
        const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        return !isNaN(d) && d >= now && d <= in30;
    };

    const handleSave = async (e) => {
        e.preventDefault();
        const name = form.name.trim();
        if (!name) {
            toast.error('Driver full name is required');
            return;
        }

        setSaving(true);
        try {
            const payload = {
                name,
                phone: form.phone.trim() || undefined,
                licenseNumber: form.licenseNumber.trim() || undefined,
                licenseExpiry: form.licenseExpiry || undefined,
                status: form.status,
                notes: form.notes.trim() || undefined
            };

            if (modal?.mode === 'edit') {
                await axios.patch(`${TRANSPORT_API}/drivers/${modal.item._id}`, payload, config);
                toast.success('Driver record updated');
            } else {
                await axios.post(`${TRANSPORT_API}/drivers`, payload, config);
                toast.success('Driver added successfully');
            }
            setModal(null);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save driver');
        } finally {
            setSaving(false);
        }
    };

    const setStatus = async (d, status) => {
        const verb = status === 'Active' ? 'Reactivate' : 'Deactivate';
        if (!window.confirm(`${verb} driver ${d.name}?`)) return;
        try {
            await axios.post(`${TRANSPORT_API}/drivers/${d._id}/${status === 'Active' ? 'activate' : 'deactivate'}`, { status }, config);
            toast.success(`Driver ${d.name} ${status.toLowerCase()}`);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
    };

    const summaryItems = useMemo(() => {
        const total = drivers.length;
        const active = drivers.filter(d => d.status === 'Active').length;
        const inactive = drivers.filter(d => d.status === 'Inactive').length;
        const expired = drivers.filter(d => isExpired(d.licenseExpiry)).length;
        return [
            { label: 'Total Drivers', value: total },
            { label: 'Active', value: active, color: 'text-emerald-700' },
            { label: 'Inactive', value: inactive, color: 'text-slate-600' },
            { label: 'Expired Licences', value: expired, color: expired > 0 ? 'text-rose-700' : 'text-slate-700' }
        ];
    }, [drivers]);

    return (
        <div className="space-y-4">
            <TransportPageHeader
                title="Drivers Management"
                subtitle="Manage drivers, licence compliance, and route assignments."
                action={
                    <button onClick={openCreate} className={btnPrimary}>
                        <FaPlus className="text-xs" /> Add Driver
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
                            placeholder="Search driver name, phone, licence no..."
                            className={`${inputCls} pl-8 py-1.5 text-xs`}
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 sm:w-36"
                    >
                        <option value="">All Statuses</option>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                    </select>
                </div>
                <div className="flex items-center justify-end gap-2 shrink-0">
                    <button onClick={load} className={btnGhost} title="Refresh drivers" aria-label="Refresh drivers">
                        <FaRedo className={`text-[11px] ${loading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                </div>
            </div>

            {/* Drivers Table */}
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Registered Drivers ({drivers.length})
                    </span>
                </div>

                {loading ? (
                    <LoadingState message="Loading drivers from database…" />
                ) : error ? (
                    <ErrorState message={error} onRetry={load} />
                ) : drivers.length === 0 ? (
                    <EmptyState
                        icon={FaIdCard}
                        title="No driver records found"
                        sub="Register drivers with verified licences to assign them to transit routes and schedules."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                            <thead className="text-[11px] text-slate-500 uppercase bg-slate-50/80 border-b border-slate-200 font-bold">
                                <tr>
                                    <th className="px-4 py-3">Driver</th>
                                    <th className="px-4 py-3">Phone</th>
                                    <th className="px-4 py-3">Licence</th>
                                    <th className="px-4 py-3">Licence Expiry</th>
                                    <th className="px-4 py-3">Assigned Routes</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {drivers.map(d => {
                                    const assigned = getAssignedRoutes(d._id);
                                    const expired = isExpired(d.licenseExpiry);
                                    const soon = isExpiringSoon(d.licenseExpiry);

                                    return (
                                        <tr key={d._id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="px-4 py-3 font-semibold text-slate-900">
                                                {d.name}
                                            </td>
                                            <td className="px-4 py-3 text-slate-600 font-mono">
                                                {d.phone || '—'}
                                            </td>
                                            <td className="px-4 py-3 text-slate-700 font-mono">
                                                {d.licenseNumber || '—'}
                                            </td>
                                            <td className="px-4 py-3">
                                                {d.licenseExpiry ? (
                                                    <div className="flex items-center gap-1.5">
                                                        <span className={`font-medium ${expired ? 'text-rose-700 font-bold' : soon ? 'text-amber-700 font-semibold' : 'text-slate-700'}`}>
                                                            {formatDate(d.licenseExpiry)}
                                                        </span>
                                                        {expired && (
                                                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1">
                                                                <FaExclamationTriangle className="text-[9px]" /> Expired
                                                            </span>
                                                        )}
                                                        {soon && (
                                                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                                                Expiring Soon
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-400">Not recorded</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-slate-700">
                                                {assigned.length > 0 ? (
                                                    <div className="flex flex-wrap gap-1">
                                                        {assigned.map(r => (
                                                            <span key={r._id} className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200" title={`${r.origin} → ${r.destination}`}>
                                                                {r.routeNumber}
                                                            </span>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-400 italic">No assigned route</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <StatusPill status={d.status} />
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <button
                                                        onClick={() => setDetail(d)}
                                                        className={btnActionEye}
                                                        title="View driver details"
                                                        aria-label="View driver details"
                                                    >
                                                        <FaEye className="text-xs" />
                                                    </button>
                                                    <button
                                                        onClick={() => openEdit(d)}
                                                        className={btnActionEdit}
                                                        title="Edit driver"
                                                        aria-label="Edit driver"
                                                    >
                                                        <FaEdit className="text-xs" />
                                                    </button>
                                                    {d.status === 'Active' ? (
                                                        <button
                                                            onClick={() => setStatus(d, 'Inactive')}
                                                            className={btnActionDanger}
                                                            title="Deactivate driver"
                                                            aria-label="Deactivate driver"
                                                        >
                                                            <FaBan className="text-xs" />
                                                        </button>
                                                    ) : (
                                                        <button
                                                            onClick={() => setStatus(d, 'Active')}
                                                            className={btnActionSuccess}
                                                            title="Reactivate driver"
                                                            aria-label="Reactivate driver"
                                                        >
                                                            <FaCheckCircle className="text-xs" />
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

            {/* Read-Only Driver Details Modal (Eye Action) */}
            {detail && (
                <div className={modalBackdrop}>
                    <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    {detail.name}
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Driver Record · Status: {detail.status}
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
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Phone Contact</span>
                                    <div className="font-semibold text-slate-800 mt-0.5 font-mono">{detail.phone || 'None'}</div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Operational Status</span>
                                    <div className="mt-0.5"><StatusPill status={detail.status} /></div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Licence Number</span>
                                    <div className="font-semibold text-slate-800 mt-0.5 font-mono">{detail.licenseNumber || 'None'}</div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Licence Expiry</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">
                                        {formatDate(detail.licenseExpiry)}
                                        {isExpired(detail.licenseExpiry) && (
                                            <span className="text-rose-600 font-bold ml-1.5">(EXPIRED)</span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div>
                                <span className="text-[10px] font-bold uppercase text-slate-400">Assigned Transit Routes</span>
                                <div className="mt-1.5">
                                    {getAssignedRoutes(detail._id).length === 0 ? (
                                        <p className="text-slate-400 italic">No routes currently assigned.</p>
                                    ) : (
                                        <div className="space-y-1.5">
                                            {getAssignedRoutes(detail._id).map(r => (
                                                <div key={r._id} className="p-2 bg-slate-50 border border-slate-200 rounded flex justify-between items-center">
                                                    <span className="font-bold text-slate-800">{r.routeNumber} — {r.routeName || 'Line'}</span>
                                                    <span className="text-slate-500">{r.origin} → {r.destination}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {detail.notes && (
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Internal Driver Notes</span>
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

            {/* Add / Edit Driver Modal */}
            {modal && (
                <div className={modalBackdrop}>
                    <div className={`${modalPanel} max-w-lg`}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    {modal.mode === 'edit' ? `Edit Driver: ${modal.item?.name}` : 'Add New Driver'}
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Record personal contact, statutory driving licence, and active status.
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
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div className="sm:col-span-2">
                                        <label className={labelCls}>Full Name *</label>
                                        <input
                                            required
                                            value={form.name}
                                            onChange={e => setForm({ ...form, name: e.target.value })}
                                            placeholder="e.g. Ramesh Kumar Patel"
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Phone Contact</label>
                                        <input
                                            value={form.phone}
                                            onChange={e => setForm({ ...form, phone: e.target.value })}
                                            placeholder="e.g. +91 98765 43210"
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
                                            <option value="Active">Active</option>
                                            <option value="Inactive">Inactive</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className={labelCls}>Driving Licence Number</label>
                                        <input
                                            value={form.licenseNumber}
                                            onChange={e => setForm({ ...form, licenseNumber: e.target.value.toUpperCase() })}
                                            placeholder="e.g. GJ-01-2018-00987"
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Licence Expiry Date</label>
                                        <input
                                            type="date"
                                            value={form.licenseExpiry}
                                            onChange={e => setForm({ ...form, licenseExpiry: e.target.value })}
                                            className={inputCls}
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={labelCls}>Driver Remarks / Notes</label>
                                        <textarea
                                            rows="2"
                                            value={form.notes}
                                            onChange={e => setForm({ ...form, notes: e.target.value })}
                                            placeholder="Emergency contact, badge number, special endorsements..."
                                            className={inputCls}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>
                                    Cancel
                                </button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving ? 'Saving Driver…' : modal.mode === 'edit' ? 'Update Driver' : 'Add Driver'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Drivers;