import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import { FaPlus, FaSpinner, FaSearch, FaEdit, FaEye, FaBan, FaCheckCircle, FaMapMarkedAlt, FaTrashAlt } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, ROUTE_STATUSES, StatusPill, useAuthConfig, inputCls, labelCls, btnPrimary, btnGhost, modalBackdrop, modalPanel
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
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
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

            const [routesRes, vehiclesRes, driversRes] = await Promise.all([
                axios.get(`${TRANSPORT_API}/routes`, { ...config, params }),
                axios.get(`${TRANSPORT_API}/vehicles`, { ...config, params: { status: 'Active' } }),
                axios.get(`${TRANSPORT_API}/drivers`, { ...config, params: { status: 'Active' } })
            ]);
            setRoutes(Array.isArray(routesRes.data) ? routesRes.data : []);
            setVehicles(Array.isArray(vehiclesRes.data) ? vehiclesRes.data : []);
            setDrivers(Array.isArray(driversRes.data) ? driversRes.data : []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load routes');
        } finally {
            setLoading(false);
        }
    }, [config, search, statusFilter]);

    useEffect(() => { load(); }, [load]);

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
            stops: (r.stops || []).map(s => ({ name: s.name || '', order: s.order ?? 0, departureTime: s.departureTime || '' })),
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
        setForm({ ...form, stops: (form.stops || []).filter((_, i) => i !== idx) });
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.routeNumber.trim() || !form.origin.trim() || !form.destination.trim()) {
            toast.error('Route number, origin and destination are required');
            return;
        }
        setSaving(true);
        try {
            const payload = {
                ...form,
                assignedVehicle: form.assignedVehicle || undefined,
                assignedDriver: form.assignedDriver || undefined,
                stops: (form.stops || []).filter(s => s.name.trim()).map((s, i) => ({ ...s, order: s.order ?? i, name: s.name.trim() }))
            };
            if (modal?.mode === 'edit') {
                await axios.patch(`${TRANSPORT_API}/routes/${modal.item._id}`, payload, config);
                toast.success('Route updated');
            } else {
                await axios.post(`${TRANSPORT_API}/routes`, payload, config);
                toast.success('Route created');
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
        if (!window.confirm(`${status === 'Active' ? 'Reactivate' : 'Deactivate'} route ${r.routeNumber}?`)) return;
        try {
            await axios.post(`${TRANSPORT_API}/routes/${r._id}/${status === 'Active' ? 'activate' : 'deactivate'}`, { status }, config);
            toast.success(status === 'Active' ? 'Route activated' : 'Route deactivated');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
    };

    const sorted = [...routes].sort((a, b) => (a.stops || []).length - (b.stops || []).length);

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Bus Routes</h1>
                    <p className="text-sm text-gray-500">Route definitions, ordered stops and assignments ({user?.name || ''})</p>
                </div>
                <button onClick={openCreate} className={btnPrimary}><FaPlus /> Create Route</button>
            </div>

            <div className="bg-white border rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div>
                    <label className={labelCls}>Search</label>
                    <div className="relative mt-1">
                        <FaSearch className="absolute left-3 top-3 text-gray-400 text-xs" />
                        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Route no, name, origin, destination" className={`${inputCls} pl-8`} />
                    </div>
                </div>
                <div>
                    <label className={labelCls}>Status</label>
                    <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={inputCls}>
                        <option value="">All Statuses</option>
                        {ROUTE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                </div>
                <div className="flex justify-end">
                    <button onClick={load} className={btnGhost}>Refresh</button>
                </div>
            </div>

            <div className="bg-white border rounded-xl overflow-x-auto">
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">Routes ({routes.length})</div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-gray-400">Loading routes…</div>
                ) : routes.length === 0 ? (
                    <div className="px-4 py-10 text-center text-gray-400">
                        <div className="text-3xl mb-2"><FaMapMarkedAlt className="mx-auto opacity-40" /></div>
                        No routes found. Create a route to get started.
                    </div>
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                <th className="px-4 py-3">Route</th>
                                <th className="px-4 py-3">Path</th>
                                <th className="px-4 py-3">Stops</th>
                                <th className="px-4 py-3">Vehicle</th>
                                <th className="px-4 py-3">Driver</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {sorted.map(r => (
                                <tr key={r._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-gray-800">{r.routeNumber}</div>
                                        <div className="text-xs text-gray-400">{r.routeName || '—'}</div>
                                    </td>
                                    <td className="px-4 py-3">{r.origin} <span className="text-gray-400">→</span> {r.destination}</td>
                                    <td className="px-4 py-3">{Array.isArray(r.stops) && r.stops.length > 0 ? r.stops.length + ' stops' : '—'}</td>
                                    <td className="px-4 py-3">{r.assignedVehicle?.registrationNumber || '—'}</td>
                                    <td className="px-4 py-3">{r.assignedDriver?.name || '—'}</td>
                                    <td className="px-4 py-3"><StatusPill status={r.status} /></td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <button title="View" onClick={() => setDetail(r)} className="p-2 text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md"><FaEye /></button>
                                            <button title="Edit" onClick={() => openEdit(r)} className="p-2 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md"><FaEdit /></button>
                                            {r.status === 'Active' ? (
                                                <button title="Deactivate" onClick={() => setStatus(r, 'Inactive')} className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"><FaBan /></button>
                                            ) : (
                                                <button title="Activate" onClick={() => setStatus(r, 'Active')} className="p-2 text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md"><FaCheckCircle /></button>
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
                    <div className={`${modalPanel} max-w-xl`}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold text-gray-800">{modal.mode === 'edit' ? 'Edit Route' : 'Create Route'}</h2>
                            <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <form onSubmit={handleSave} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className={labelCls}>Route Number *</label>
                                    <input required value={form.routeNumber} onChange={e => setForm({ ...form, routeNumber: e.target.value })} placeholder="e.g. R-01" className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Route Name</label>
                                    <input value={form.routeName} onChange={e => setForm({ ...form, routeName: e.target.value })} placeholder="e.g. Campus Ring" className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Origin *</label>
                                    <input required value={form.origin} onChange={e => setForm({ ...form, origin: e.target.value })} placeholder="e.g. Main Gate" className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Destination *</label>
                                    <input required value={form.destination} onChange={e => setForm({ ...form, destination: e.target.value })} placeholder="e.g. Block D" className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Assigned Vehicle</label>
                                    <select value={form.assignedVehicle} onChange={e => setForm({ ...form, assignedVehicle: e.target.value })} className={inputCls}>
                                        <option value="">Not assigned</option>
                                        {(vehicles || []).map(v => <option key={v._id} value={v._id}>{v.registrationNumber} {v.modelName ? '· ' + v.modelName : ''}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Assigned Driver</label>
                                    <select value={form.assignedDriver} onChange={e => setForm({ ...form, assignedDriver: e.target.value })} className={inputCls}>
                                        <option value="">Not assigned</option>
                                        {(drivers || []).map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Status</label>
                                    <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className={inputCls}>
                                        {ROUTE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-xs font-bold text-gray-500 uppercase">Ordered Stops</span>
                                    <button type="button" onClick={addStop} className="inline-flex items-center gap-1 text-xs text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md px-2.5 py-1">
                                        <FaPlus /> Add Stop
                                    </button>
                                </div>
                                {form.stops.length === 0 ? (
                                    <p className="text-sm text-gray-400 border rounded-lg p-3">No stops added yet. Origin and destination are tracked separately.</p>
                                ) : (
                                    <div className="space-y-2">
                                        {form.stops.map((s, idx) => (
                                            <div key={idx} className="flex items-center gap-2">
                                                <input type="number" min="0" className={`${inputCls} w-16`} value={s.order ?? idx}
                                                    onChange={e => updateStop(idx, { order: Number(e.target.value) })} />
                                                <input className={inputCls} value={s.name} placeholder={`Stop ${idx + 1} name`}
                                                    onChange={e => updateStop(idx, { name: e.target.value })} />
                                                <input className={`${inputCls} w-32`} type="time" value={s.departureTime || ''}
                                                    onChange={e => updateStop(idx, { departureTime: e.target.value })} />
                                                <button type="button" onClick={() => removeStop(idx)} className="p-2 text-rose-500 hover:bg-rose-50 rounded-md">
                                                    <FaTrashAlt />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin" />} {modal.mode === 'edit' ? 'Save Changes' : 'Create Route'}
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
                            <h2 className="text-lg font-bold text-gray-800">{detail.routeNumber} — {detail.routeName || 'Route'}</h2>
                            <button onClick={() => setDetail(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <div className="space-y-3 text-sm">
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Path</span><span className="font-semibold">{detail.origin} → {detail.destination}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Status</span><span><StatusPill status={detail.status} /></span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Vehicle</span><span className="font-semibold">{detail.assignedVehicle?.registrationNumber || '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Driver</span><span className="font-semibold">{detail.assignedDriver?.name || '—'}</span></div>
                            <div className="text-gray-500">Stops</div>
                            {(detail.stops || []).length === 0 ? (
                                <p className="text-gray-400">No stops defined.</p>
                            ) : (
                                <ol className="space-y-1">
                                    {[...(detail.stops || [])].sort((a, b) => (a.order || 0) - (b.order || 0)).map(s => (
                                        <li key={s._id} className="flex justify-between border-b pb-1">
                                            <span className="text-gray-700">{s.order + 1}. {s.name}</span>
                                            <span className="text-xs text-gray-400">{s.departureTime || ''}</span>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </div>
                        <div className="flex justify-end mt-5"><button onClick={() => setDetail(null)} className={btnPrimary}>Close</button></div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BusRoutes;