import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaPlus, FaSpinner, FaSearch, FaEdit, FaEye, FaBan, FaCheckCircle,
    FaBus, FaTools, FaTrashRestore
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, VEHICLE_TYPES, VEHICLE_STATUSES, StatusPill, formatDate, toDateInput,
    StatCard, useAuthConfig, inputCls, labelCls, btnPrimary, btnGhost, modalBackdrop, modalPanel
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
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [modal, setModal] = useState(null);
    const [detail, setDetail] = useState(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState(emptyForm);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (search) params.search = search;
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
            toast.error(err.response?.data?.message || 'Failed to load vehicles');
        } finally {
            setLoading(false);
        }
    }, [config, search, statusFilter, typeFilter]);

    useEffect(() => { load(); }, [load]);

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

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.registrationNumber.trim() || !form.type) {
            toast.error('Registration number and vehicle type are required');
            return;
        }
        setSaving(true);
        try {
            const payload = { ...form };
            ['assignedRoute', 'assignedDriver'].forEach(k => { if (!payload[k]) payload[k] = undefined; });
            ['purchaseDate', 'insuranceExpiry', 'fitnessExpiry', 'permitExpiry'].forEach(k => { if (!payload[k]) payload[k] = undefined; });
            if (payload.seatingCapacity === '') payload.seatingCapacity = undefined;

            if (modal?.mode === 'edit') {
                await axios.patch(`${TRANSPORT_API}/vehicles/${modal.item._id}`, payload, config);
                toast.success('Vehicle updated');
            } else {
                await axios.post(`${TRANSPORT_API}/vehicles`, payload, config);
                toast.success('Vehicle added');
            }
            setModal(null);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save vehicle');
        } finally {
            setSaving(false);
        }
    };

    const setVehicleStatus = async (v, status) => {
        const verb = status === 'Retired' || status === 'Inactive'
            ? 'deactivate (this will remove the vehicle from new schedules)'
            : status === 'In Maintenance' ? 'mark as In Maintenance' : 'activate';
        if (!window.confirm(`Mark vehicle ${v.registrationNumber} as ${status}?`)) return;
        try {
            if (status === 'Active') {
                await axios.patch(`${TRANSPORT_API}/vehicles/${v._id}`, { status }, config);
            } else {
                await axios.post(`${TRANSPORT_API}/vehicles/${v._id}/deactivate`, { status }, config);
            }
            toast.success(`Vehicle marked ${status}`);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
    };

    const viewDetail = async (v) => {
        try {
            const res = await axios.get(`${TRANSPORT_API}/vehicles/${v._id}`, config);
            setDetail(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load vehicle details');
        }
    };

    const filtered = vehicles;

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Vehicle &amp; Fleet Management</h1>
                    <p className="text-sm text-gray-500">University transport fleet ({user?.name || ''})</p>
                </div>
                <button onClick={openCreate} className={btnPrimary}><FaPlus /> Add Vehicle</button>
            </div>

            {/* Summary cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Total Vehicles" value={summary?.vehicles?.total} icon={<FaBus />} />
                <StatCard label="Active" value={summary?.vehicles?.active} icon={<FaCheckCircle />} tone="bg-emerald-50 text-emerald-600" />
                <StatCard label="In Maintenance" value={summary?.vehicles?.inMaintenance} icon={<FaTools />} tone="bg-amber-50 text-amber-600" />
                <StatCard label="Retired" value={summary?.vehicles?.retired} icon={<FaTrashRestore />} tone="bg-rose-50 text-rose-600" />
            </div>

            {/* Filters */}
            <div className="bg-white border rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <div>
                    <label className={labelCls}>Search</label>
                    <div className="relative mt-1">
                        <FaSearch className="absolute left-3 top-3 text-gray-400 text-xs" />
                        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Reg no, ID, model..."
                            className={`${inputCls} pl-8`} />
                    </div>
                </div>
                <div>
                    <label className={labelCls}>Status</label>
                    <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={inputCls}>
                        <option value="">All Statuses</option>
                        {VEHICLE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                </div>
                <div>
                    <label className={labelCls}>Type</label>
                    <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className={inputCls}>
                        <option value="">All Types</option>
                        {VEHICLE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                </div>
                <div className="flex justify-end">
                    <button onClick={load} className={btnGhost}>Refresh</button>
                </div>
            </div>

            {/* Table */}
            <div className="bg-white border rounded-xl overflow-x-auto">
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">Fleet ({filtered.length})</div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-gray-400">Loading vehicles…</div>
                ) : filtered.length === 0 ? (
                    <div className="px-4 py-10 text-center text-gray-400">
                        <div className="text-3xl mb-2"><FaBus className="mx-auto opacity-40" /></div>
                        No vehicles found. Add a vehicle to get started.
                    </div>
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                <th className="px-4 py-3">Vehicle</th>
                                <th className="px-4 py-3">Type</th>
                                <th className="px-4 py-3">Seats</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Route</th>
                                <th className="px-4 py-3">Driver</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map(v => (
                                <tr key={v._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-gray-800">{v.registrationNumber}</div>
                                        <div className="text-xs text-gray-400">{v.vehicleId}{v.modelName ? ' · ' + v.modelName : ''}</div>
                                    </td>
                                    <td className="px-4 py-3">{v.type || '—'}</td>
                                    <td className="px-4 py-3">{v.seatingCapacity ?? '—'}</td>
                                    <td className="px-4 py-3"><StatusPill status={v.status} /></td>
                                    <td className="px-4 py-3">{v.assignedRoute?.routeNumber ? `${v.assignedRoute.routeNumber} · ${v.assignedRoute.routeName || v.assignedRoute.destination}` : '—'}</td>
                                    <td className="px-4 py-3">{v.assignedDriver?.name || '—'}</td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <button title="View" onClick={() => viewDetail(v)} className="p-2 text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md"><FaEye /></button>
                                            <button title="Edit" onClick={() => openEdit(v)} className="p-2 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md"><FaEdit /></button>
                                            {v.status !== 'Retired' ? (
                                                <button title="Deactivate / Retire" onClick={() => setVehicleStatus(v, 'Retired')} className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"><FaBan /></button>
                                            ) : (
                                                <button title="Reactivate" onClick={() => setVehicleStatus(v, 'Active')} className="p-2 text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md"><FaCheckCircle /></button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Create/Edit modal */}
            {modal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold text-gray-800">{modal.mode === 'edit' ? 'Edit Vehicle' : 'Add Vehicle'}</h2>
                            <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <form onSubmit={handleSave} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className={labelCls}>Registration Number *</label>
                                    <input required value={form.registrationNumber} onChange={e => setForm({ ...form, registrationNumber: e.target.value })} placeholder="e.g. GJ-01-AB-1234" className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Type *</label>
                                    <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} className={inputCls}>
                                        {VEHICLE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Model / Name</label>
                                    <input value={form.modelName} onChange={e => setForm({ ...form, modelName: e.target.value })} placeholder="e.g. Tata Marcopolo 12M" className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Seating Capacity</label>
                                    <input type="number" min="1" value={form.seatingCapacity} onChange={e => setForm({ ...form, seatingCapacity: e.target.value })} placeholder="e.g. 52" className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Status</label>
                                    <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className={inputCls}>
                                        {VEHICLE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Assigned Route</label>
                                    <select value={form.assignedRoute} onChange={e => setForm({ ...form, assignedRoute: e.target.value })} className={inputCls}>
                                        <option value="">Not assigned</option>
                                        {(routes || []).map(r => <option key={r._id} value={r._id}>{r.routeNumber} · {r.routeName || r.origin + ' → ' + r.destination}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Assigned Driver</label>
                                    <select value={form.assignedDriver} onChange={e => setForm({ ...form, assignedDriver: e.target.value })} className={inputCls}>
                                        <option value="">Not assigned</option>
                                        {(drivers || []).map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <div className="text-xs font-bold text-gray-500 uppercase mb-2">Purchase &amp; Registration Info</div>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    <div><label className={labelCls}>Purchase Date</label><input type="date" value={form.purchaseDate} onChange={e => setForm({ ...form, purchaseDate: e.target.value })} className={inputCls} /></div>
                                    <div><label className={labelCls}>Insurance Expiry</label><input type="date" value={form.insuranceExpiry} onChange={e => setForm({ ...form, insuranceExpiry: e.target.value })} className={inputCls} /></div>
                                    <div><label className={labelCls}>Fitness Expiry</label><input type="date" value={form.fitnessExpiry} onChange={e => setForm({ ...form, fitnessExpiry: e.target.value })} className={inputCls} /></div>
                                    <div><label className={labelCls}>Permit Expiry</label><input type="date" value={form.permitExpiry} onChange={e => setForm({ ...form, permitExpiry: e.target.value })} className={inputCls} /></div>
                                </div>
                            </div>
                            <div>
                                <label className={labelCls}>Notes</label>
                                <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows="2" className={inputCls} />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin" />} {modal.mode === 'edit' ? 'Save Changes' : 'Add Vehicle'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Detail modal */}
            {detail && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold text-gray-800">{detail.registrationNumber || 'Vehicle'} <span className="text-gray-400 font-normal text-sm">{detail.vehicleId}</span></h2>
                            <button onClick={() => setDetail(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <div className="space-y-3 text-sm">
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Type</span><span className="font-semibold">{detail.type || '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Model</span><span className="font-semibold">{detail.modelName || '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Seating Capacity</span><span className="font-semibold">{detail.seatingCapacity ?? '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Status</span><span><StatusPill status={detail.status} /></span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Assigned Route</span><span className="font-semibold text-right">{detail.assignedRoute ? `${detail.assignedRoute.routeNumber} · ${detail.assignedRoute.routeName || detail.assignedRoute.origin + ' → ' + detail.assignedRoute.destination}` : '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Assigned Driver</span><span className="font-semibold">{detail.assignedDriver?.name || '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Purchase Date</span><span className="font-semibold">{formatDate(detail.purchaseDate)}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Insurance Expiry</span><span className="font-semibold">{formatDate(detail.insuranceExpiry)}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Fitness Expiry</span><span className="font-semibold">{formatDate(detail.fitnessExpiry)}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Permit Expiry</span><span className="font-semibold">{formatDate(detail.permitExpiry)}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Open Maintenance</span><span className="font-semibold">{Array.isArray(detail.openMaintenance) && detail.openMaintenance.length > 0 ? detail.openMaintenance.map(m => `${m.type} (${m.status})`).join(', ') : 'None'}</span></div>
                            <div className="text-gray-500">Notes</div>
                            <p className="text-gray-700 whitespace-pre-wrap">{detail.notes || '—'}</p>
                        </div>
                        <div className="flex justify-end mt-5"><button onClick={() => setDetail(null)} className={btnPrimary}>Close</button></div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Vehicles;