import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import { FaPlus, FaSpinner, FaSearch, FaEye, FaWrench, FaPlay, FaCheckCircle, FaBan, FaEdit } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, MAINT_TYPES, MAINT_STATUSES, StatusPill, formatDate, toDateInput, useAuthConfig,
    inputCls, labelCls, btnPrimary, btnGhost, modalBackdrop, modalPanel
} from './TransportShared';

const emptyForm = { vehicle: '', type: 'Routine Service', date: '', description: '', cost: '', status: 'Scheduled' };

const BusMaintenance = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [records, setRecords] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('');
    const [vehicleFilter, setVehicleFilter] = useState('');
    const [search, setSearch] = useState('');
    const [modal, setModal] = useState(null);
    const [detail, setDetail] = useState(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState(emptyForm);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (statusFilter) params.status = statusFilter;
            if (vehicleFilter) params.vehicle = vehicleFilter;
            if (search) params.search = search;

            const [recordsRes, vehiclesRes] = await Promise.all([
                axios.get(`${TRANSPORT_API}/maintenance`, { ...config, params }),
                axios.get(`${TRANSPORT_API}/vehicles`, { ...config })
            ]);
            setRecords(Array.isArray(recordsRes.data) ? recordsRes.data : []);
            setVehicles(Array.isArray(vehiclesRes.data) ? vehiclesRes.data : []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load maintenance records');
        } finally {
            setLoading(false);
        }
    }, [config, statusFilter, vehicleFilter, search]);

    useEffect(() => { load(); }, [load]);

    const openCreate = () => { setForm({ ...emptyForm, date: new Date().toISOString().slice(0, 10) }); setModal({ mode: 'create' }); };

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

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.vehicle || !form.type || !form.date) {
            toast.error('Vehicle, maintenance type and date are required');
            return;
        }
        setSaving(true);
        try {
            const payload = { ...form, cost: form.cost === '' ? undefined : Number(form.cost) };
            if (modal?.mode === 'edit') {
                delete payload.vehicle;
                await axios.patch(`${TRANSPORT_API}/maintenance/${modal.item._id}`, payload, config);
                toast.success('Maintenance record updated');
            } else {
                await axios.post(`${TRANSPORT_API}/maintenance`, payload, config);
                toast.success('Maintenance record created');
            }
            setModal(null);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save maintenance record');
        } finally {
            setSaving(false);
        }
    };

    const setStatus = async (r, status) => {
        if (!window.confirm(`Mark this record ${status.toLowerCase()}?`)) return;
        try {
            await axios.post(`${TRANSPORT_API}/maintenance/${r._id}/status`, { status }, config);
            toast.success(`Maintenance marked ${status.toLowerCase()}`);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
    };

    const statusButtons = (r) => {
        if (r.status === 'Scheduled') {
            return (
                <button title="Start (In Progress)" onClick={() => setStatus(r, 'In Progress')} className="p-2 text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md"><FaPlay /></button>
            );
        }
        if (r.status === 'In Progress') {
            return (
                <>
                    <button title="Complete" onClick={() => setStatus(r, 'Completed')} className="p-2 text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md"><FaCheckCircle /></button>
                    <button title="Cancel" onClick={() => setStatus(r, 'Cancelled')} className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"><FaBan /></button>
                </>
            );
        }
        if (r.status === 'Cancelled') {
            return <button title="Re-open (Scheduled)" onClick={() => setStatus(r, 'Scheduled')} className="p-2 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md"><FaPlay /></button>;
        }
        return null;
    };

    const vehicleName = (id) => {
        const v = (vehicles || []).find(x => x._id === id);
        return v ? `${v.registrationNumber}${v.modelName ? ' · ' + v.modelName : ''}` : '—';
    };

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Maintenance</h1>
                    <p className="text-sm text-gray-500">Vehicle service records — work orders auto-update vehicle status ({user?.name || ''})</p>
                </div>
                <button onClick={openCreate} className={btnPrimary}><FaPlus /> New Record</button>
            </div>

            <div className="bg-white border rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div>
                    <label className={labelCls}>Status</label>
                    <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={inputCls}>
                        <option value="">All Statuses</option>
                        {MAINT_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                </div>
                <div>
                    <label className={labelCls}>Vehicle</label>
                    <select value={vehicleFilter} onChange={e => setVehicleFilter(e.target.value)} className={inputCls}>
                        <option value="">All Vehicles</option>
                        {(vehicles || []).map(v => <option key={v._id} value={v._id}>{v.registrationNumber}</option>)}
                    </select>
                </div>
                <div>
                    <label className={labelCls}>Search</label>
                    <div className="relative mt-1">
                        <FaSearch className="absolute left-3 top-3 text-gray-400 text-xs" />
                        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Registration no, model" className={`${inputCls} pl-8`} />
                    </div>
                </div>
            </div>

            <div className="bg-white border rounded-xl overflow-x-auto">
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">Maintenance Records ({records.length})</div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-gray-400">Loading maintenance records…</div>
                ) : records.length === 0 ? (
                    <div className="px-4 py-10 text-center text-gray-400">
                        <div className="text-3xl mb-2"><FaWrench className="mx-auto opacity-40" /></div>
                        No maintenance records found.
                    </div>
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                <th className="px-4 py-3">Vehicle</th>
                                <th className="px-4 py-3">Type</th>
                                <th className="px-4 py-3">Date</th>
                                <th className="px-4 py-3">Cost</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {records.map(r => (
                                <tr key={r._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-gray-800">{r.vehicle?.registrationNumber || '—'}</div>
                                        <div className="text-xs text-gray-400">{r.vehicle?.modelName || ''}</div>
                                    </td>
                                    <td className="px-4 py-3">{r.type}</td>
                                    <td className="px-4 py-3">{formatDate(r.date)}</td>
                                    <td className="px-4 py-3 font-semibold">{r.cost != null ? '₹' + Number(r.cost).toLocaleString('en-IN') : '—'}</td>
                                    <td className="px-4 py-3"><StatusPill status={r.status} /></td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <button title="View" onClick={() => setDetail(r)} className="p-2 text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md"><FaEye /></button>
                                            <button title="Edit" onClick={() => openEdit(r)} className="p-2 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md"><FaEdit /></button>
                                            {statusButtons(r)}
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
                            <h2 className="text-lg font-bold text-gray-800">{modal.mode === 'edit' ? 'Edit Record' : 'New Maintenance Record'}</h2>
                            <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <form onSubmit={handleSave} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {modal.mode === 'create' && (
                                    <div className="md:col-span-2">
                                        <label className={labelCls}>Vehicle *</label>
                                        <select required value={form.vehicle} onChange={e => setForm({ ...form, vehicle: e.target.value })} className={inputCls}>
                                            <option value="">Select vehicle</option>
                                            {(vehicles || []).filter(v => v.status !== 'Retired').map(v => (
                                                <option key={v._id} value={v._id}>{v.registrationNumber}{v.modelName ? ' · ' + v.modelName : ''}{v.status !== 'Active' ? ' (' + v.status + ')' : ''}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                                {modal.mode === 'edit' && (
                                    <div className="md:col-span-2">
                                        <label className={labelCls}>Vehicle</label>
                                        <input disabled value={vehicleName(form.vehicle)} className={`${inputCls} bg-gray-50 text-gray-500`} />
                                    </div>
                                )}
                                <div>
                                    <label className={labelCls}>Type *</label>
                                    <select required value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} className={inputCls}>
                                        {MAINT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Date *</label>
                                    <input required type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Cost (₹)</label>
                                    <input type="number" min="0" value={form.cost} onChange={e => setForm({ ...form, cost: e.target.value })} placeholder="e.g. 4500" className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Status</label>
                                    <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className={inputCls}>
                                        {MAINT_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className={labelCls}>Description</label>
                                <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows="2" placeholder="What needs service?" className={inputCls} />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin" />} {modal.mode === 'edit' ? 'Save Changes' : 'Create Record'}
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
                            <h2 className="text-lg font-bold text-gray-800">Maintenance Details</h2>
                            <button onClick={() => setDetail(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <div className="space-y-3 text-sm">
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Vehicle</span><span className="font-semibold">{detail.vehicle?.registrationNumber || '—'} · {detail.vehicle?.modelName || ''}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Vehicle Status</span><span><StatusPill status={detail.vehicle?.status} /></span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Type</span><span className="font-semibold">{detail.type}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Date</span><span className="font-semibold">{formatDate(detail.date)}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Cost</span><span className="font-semibold">{detail.cost != null ? '₹' + Number(detail.cost).toLocaleString('en-IN') : '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Status</span><span><StatusPill status={detail.status} /></span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Completed On</span><span className="font-semibold">{formatDate(detail.completedAt)}</span></div>
                            <div className="text-gray-500">Description</div>
                            <p className="text-gray-700 whitespace-pre-wrap">{detail.description || '—'}</p>
                        </div>
                        <div className="flex justify-end mt-5"><button onClick={() => setDetail(null)} className={btnPrimary}>Close</button></div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BusMaintenance;