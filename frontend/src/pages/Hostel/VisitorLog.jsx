import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSync, FaPlus, FaTimes, FaUserSecret, FaSignOutAlt, FaSearch, FaExclamationTriangle, FaPhone
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const VisitorLog = () => {
    const [visitors, setVisitors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [unauthorized, setUnauthorized] = useState(false);
    const [search, setSearch] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [form, setForm] = useState({ visitorName: '', phone: '', purpose: '', vehicleNo: '', relation: '', note: '' });
    const [saving, setSaving] = useState(false);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchVisitors = useCallback(async () => {
        setLoading(true);
        setError(null);
        setUnauthorized(false);
        try {
            const res = await axios.get(`${API}/api/hostel/visitors`, config);
            setVisitors(res.data);
        } catch (e) {
            if (e.response?.status === 403) { setUnauthorized(true); setError('Not authorized'); }
            else setError(e.response?.data?.message || 'Failed to load visitors.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchVisitors(); }, [fetchVisitors]);

    const submit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await axios.post(`${API}/api/hostel/visitors`, form, config);
            toast.success('Visitor checked in');
            setFormOpen(false);
            setForm({ visitorName: '', phone: '', purpose: '', vehicleNo: '', relation: '', note: '' });
            fetchVisitors();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to add visitor');
        } finally {
            setSaving(false);
        }
    };

    const checkOut = async (v) => {
        try {
            await axios.put(`${API}/api/hostel/visitors/${v._id}/checkout`, {}, config);
            toast.success('Visitor checked out');
            fetchVisitors();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Checkout failed');
        }
    };

    const filtered = visitors.filter(v => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return v.visitorName?.toLowerCase().includes(q) ||
            v.phone?.includes(q) ||
            v.purpose?.toLowerCase().includes(q) ||
            v.student?.name?.toLowerCase().includes(q);
    });

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-blue-200">Hostel Warden</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Visitor Log</h1>
                        <p className="text-blue-100 text-sm mt-1">Track guests visiting hostel residents.</p>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={fetchVisitors} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm font-bold transition-all">
                            <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                        </button>
                        <button onClick={() => setFormOpen(true)} className="flex items-center gap-2 px-5 py-3 bg-white text-blue-700 hover:bg-blue-50 rounded-2xl text-sm font-bold transition-all shadow">
                            <FaPlus /> Check-in Visitor
                        </button>
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-4 mt-6 pt-6 border-t border-white/10">
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">Checked In</p>
                        <p className="text-2xl font-black mt-1">{visitors.filter(v => v.status === 'Checked In').length}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-green-200 uppercase tracking-wider">Total Visits</p>
                        <p className="text-2xl font-black mt-1">{visitors.length}</p>
                    </div>
                </div>
            </div>

            {unauthorized ? (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-12 text-center">
                    <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                    <h3 className="text-xl font-bold text-red-800">Access Forbidden</h3>
                </div>
            ) : (
                <>
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                        <div className="relative">
                            <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search visitor, phone, purpose, or resident..."
                                className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all" />
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-5 border-b border-gray-100">
                            <h2 className="text-base font-black text-gray-900">Visitors ({filtered.length})</h2>
                        </div>
                        {loading ? (
                            <div className="p-16 text-center text-gray-400">
                                <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                                <p className="text-sm font-bold">Loading...</p>
                            </div>
                        ) : error ? (
                            <div className="p-16 text-center text-red-500 font-bold">{error}</div>
                        ) : filtered.length === 0 ? (
                            <div className="p-16 text-center text-gray-400">
                                <FaUserSecret className="mx-auto text-4xl mb-3 text-gray-300" />
                                <p className="text-base font-bold text-gray-700">No Visitors</p>
                                <p className="text-xs text-gray-400 mt-1">Check in a visitor to begin the log.</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-100">
                                {filtered.map((v) => (
                                    <div key={v._id} className="p-5 flex items-center justify-between gap-4 hover:bg-blue-50/40 transition-all">
                                        <div className="flex items-start gap-3">
                                            <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${v.status === 'Checked In' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                                                <FaUserSecret />
                                            </span>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-black text-gray-900">{v.visitorName}</span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${v.status === 'Checked In' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>{v.status}</span>
                                                </div>
                                                <div className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-1"><FaPhone className="text-gray-400" /> {v.phone}</div>
                                                <div className="text-[11px] text-gray-500">Purpose: {v.purpose}</div>
                                                {v.student && <div className="text-[11px] font-bold text-blue-600 mt-1">Visiting: {v.student.name} · Room {v.student.roomNumber}</div>}
                                                {v.vehicleNo && <div className="text-[11px] text-gray-400">Vehicle: {v.vehicleNo}</div>}
                                                <div className="text-[10px] text-gray-400 mt-1">
                                                    In: {new Date(v.checkInTime).toLocaleString()}
                                                    {v.checkOutTime && <> · Out: {new Date(v.checkOutTime).toLocaleString()}</>}
                                                </div>
                                            </div>
                                        </div>
                                        {v.status === 'Checked In' && (
                                            <button onClick={() => checkOut(v)} className="inline-flex items-center gap-1 px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[11px] font-bold transition-all">
                                                <FaSignOutAlt /> Check-out
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </>
            )}

            {formOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden">
                        <div className="p-5 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex justify-between items-center">
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-blue-100">Visitor Check-in</span>
                                <h3 className="text-lg font-black mt-0.5">New Visitor</h3>
                            </div>
                            <button onClick={() => setFormOpen(false)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-all"><FaTimes size={16} /></button>
                        </div>
                        <form onSubmit={submit} className="p-6 bg-gray-50/50 space-y-4 max-h-[70vh] overflow-y-auto">
                            <div className="grid grid-cols-2 gap-3">
                                <div className="col-span-2">
                                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Visitor Name *</label>
                                    <input value={form.visitorName} onChange={(e) => setForm({ ...form, visitorName: e.target.value })} required
                                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700" />
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Phone *</label>
                                    <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required
                                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700" />
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Purpose *</label>
                                    <input value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} required
                                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700" />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Vehicle No.</label>
                                    <input value={form.vehicleNo} onChange={(e) => setForm({ ...form, vehicleNo: e.target.value })}
                                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700" />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Relation</label>
                                    <input value={form.relation} onChange={(e) => setForm({ ...form, relation: e.target.value })} placeholder="e.g. Father"
                                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700" />
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Note</label>
                                    <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })}
                                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700" />
                                </div>
                            </div>
                            <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl">
                                <p className="text-[11px] text-amber-700">Ensure the visitor's identity and purpose are verified before allowing entry.</p>
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold transition-all">Cancel</button>
                                <button type="submit" disabled={saving} className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all">
                                    <FaPlus size={12} /> {saving ? 'Checking in...' : 'Check-in Visitor'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default VisitorLog;
