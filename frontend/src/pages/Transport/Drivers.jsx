import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import { FaPlus, FaSpinner, FaSearch, FaEdit, FaEye, FaBan, FaCheckCircle, FaIdCard } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, StatusPill, formatDate, toDateInput, useAuthConfig, inputCls, labelCls, btnPrimary, btnGhost, modalBackdrop, modalPanel
} from './TransportShared';

const emptyForm = { name: '', phone: '', licenseNumber: '', licenseExpiry: '', status: 'Active', userId: '', notes: '' };

const Drivers = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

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
            const res = await axios.get(`${TRANSPORT_API}/drivers`, { ...config, params });
            setDrivers(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load drivers');
        } finally {
            setLoading(false);
        }
    }, [config, search, statusFilter]);

    useEffect(() => { load(); }, [load]);

    const openCreate = () => { setForm(emptyForm); setModal({ mode: 'create' }); };

    const openEdit = (d) => {
        setForm({
            name: d.name || '',
            phone: d.phone || '',
            licenseNumber: d.licenseNumber || '',
            licenseExpiry: toDateInput(d.licenseExpiry),
            status: d.status || 'Active',
            userId: '',
            notes: d.notes || ''
        });
        setModal({ mode: 'edit', item: d });
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.name.trim()) { toast.error('Driver name is required'); return; }
        setSaving(true);
        try {
            const payload = { ...form, licenseExpiry: form.licenseExpiry || undefined, userId: form.userId || undefined };
            if (modal?.mode === 'edit') {
                delete payload.userId;
                await axios.patch(`${TRANSPORT_API}/drivers/${modal.item._id}`, payload, config);
                toast.success('Driver updated');
            } else {
                await axios.post(`${TRANSPORT_API}/drivers`, payload, config);
                toast.success('Driver added');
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
        if (!window.confirm(`${status === 'Active' ? 'Reactivate' : 'Deactivate'} driver ${d.name}?`)) return;
        try {
            await axios.post(`${TRANSPORT_API}/drivers/${d._id}/${status === 'Active' ? 'activate' : 'deactivate'}`, { status }, config);
            toast.success(status === 'Active' ? 'Driver activated' : 'Driver deactivated');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
    };

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Drivers Management</h1>
                    <p className="text-sm text-gray-500">Bus driver records, licences and route assignments ({user?.name || ''})</p>
                </div>
                <button onClick={openCreate} className={btnPrimary}><FaPlus /> Add Driver</button>
            </div>

            <div className="bg-white border rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div>
                    <label className={labelCls}>Search</label>
                    <div className="relative mt-1">
                        <FaSearch className="absolute left-3 top-3 text-gray-400 text-xs" />
                        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, phone, licence no" className={`${inputCls} pl-8`} />
                    </div>
                </div>
                <div>
                    <label className={labelCls}>Status</label>
                    <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={inputCls}>
                        <option value="">All Statuses</option>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                    </select>
                </div>
                <div className="flex justify-end"><button onClick={load} className={btnGhost}>Refresh</button></div>
            </div>

            <div className="bg-white border rounded-xl overflow-x-auto">
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">Drivers ({drivers.length})</div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-gray-400">Loading drivers…</div>
                ) : drivers.length === 0 ? (
                    <div className="px-4 py-10 text-center text-gray-400">
                        <div className="text-3xl mb-2"><FaIdCard className="mx-auto opacity-40" /></div>
                        No drivers found. Add a driver to get started.
                    </div>
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                <th className="px-4 py-3">Driver</th>
                                <th className="px-4 py-3">Phone</th>
                                <th className="px-4 py-3">Licence</th>
                                <th className="px-4 py-3">Licence Expiry</th>
                                <th className="px-4 py-3">Assigned Routes</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {drivers.map(d => (
                                <tr key={d._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3 font-semibold text-gray-800">{d.name}</td>
                                    <td className="px-4 py-3">{d.phone || '—'}</td>
                                    <td className="px-4 py-3">{d.licenseNumber || '—'}</td>
                                    <td className="px-4 py-3">{formatDate(d.licenseExpiry)}</td>
                                    <td className="px-4 py-3">
                                        {(d.assignedRoutes || []).length > 0
                                            ? d.assignedRoutes.map(r => r.routeNumber).join(', ')
                                            : '—'}
                                    </td>
                                    <td className="px-4 py-3"><StatusPill status={d.status} /></td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <button title="View" onClick={() => setDetail(d)} className="p-2 text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md"><FaEye /></button>
                                            <button title="Edit" onClick={() => openEdit(d)} className="p-2 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md"><FaEdit /></button>
                                            {d.status === 'Active' ? (
                                                <button title="Deactivate" onClick={() => setStatus(d, 'Inactive')} className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"><FaBan /></button>
                                            ) : (
                                                <button title="Activate" onClick={() => setStatus(d, 'Active')} className="p-2 text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md"><FaCheckCircle /></button>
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
                            <h2 className="text-lg font-bold text-gray-800">{modal.mode === 'edit' ? 'Edit Driver' : 'Add Driver'}</h2>
                            <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <form onSubmit={handleSave} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className={labelCls}>Full Name *</label>
                                    <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Driver name" className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Phone</label>
                                    <input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="Contact number" className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Licence Number</label>
                                    <input value={form.licenseNumber} onChange={e => setForm({ ...form, licenseNumber: e.target.value })} placeholder="e.g. DL-04-2020-123456" className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Licence Expiry</label>
                                    <input type="date" value={form.licenseExpiry} onChange={e => setForm({ ...form, licenseExpiry: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Status</label>
                                    <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className={inputCls}>
                                        <option value="Active">Active</option>
                                        <option value="Inactive">Inactive</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className={labelCls}>Notes</label>
                                <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows="2" className={inputCls} />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin" />} {modal.mode === 'edit' ? 'Save Changes' : 'Add Driver'}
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
                            <h2 className="text-lg font-bold text-gray-800">{detail.name}</h2>
                            <button onClick={() => setDetail(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <div className="space-y-3 text-sm">
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Phone</span><span className="font-semibold">{detail.phone || '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Licence Number</span><span className="font-semibold">{detail.licenseNumber || '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Licence Expiry</span><span className="font-semibold">{formatDate(detail.licenseExpiry)}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Status</span><span><StatusPill status={detail.status} /></span></div>
                            <div className="text-gray-500">Assigned Routes</div>
                            {(detail.assignedRoutes || []).length === 0 ? (
                                <p className="text-gray-400">Not assigned to any route.</p>
                            ) : (
                                detail.assignedRoutes.map(r => (
                                    <div key={r._id} className="flex justify-between border-b pb-1">
                                        <span className="text-gray-700">{r.routeNumber} · {r.routeName || r.origin + ' → ' + r.destination}</span>
                                        <span className="text-xs text-gray-400">{r.assignedVehicle?.registrationNumber || ''}</span>
                                    </div>
                                ))
                            )}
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

export default Drivers;