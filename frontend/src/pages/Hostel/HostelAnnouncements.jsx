import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSync, FaBullhorn, FaTimes, FaPlus, FaTrash, FaExclamationTriangle, FaClock
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const HostelAnnouncements = () => {
    const [announcements, setAnnouncements] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [unauthorized, setUnauthorized] = useState(false);
    const [formOpen, setFormOpen] = useState(false);
    const [form, setForm] = useState({ title: '', message: '' });
    const [saving, setSaving] = useState(false);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchAnnouncements = useCallback(async () => {
        setLoading(true);
        setError(null);
        setUnauthorized(false);
        try {
            const res = await axios.get(`${API}/api/hostel/announcements`, config);
            setAnnouncements(res.data);
        } catch (e) {
            if (e.response?.status === 403) { setUnauthorized(true); setError('Not authorized'); }
            else setError(e.response?.data?.message || 'Failed to load announcements.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchAnnouncements(); }, [fetchAnnouncements]);

    const submit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await axios.post(`${API}/api/hostel/announcements`, form, config);
            toast.success('Announcement published');
            setFormOpen(false);
            setForm({ title: '', message: '' });
            fetchAnnouncements();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to publish announcement');
        } finally {
            setSaving(false);
        }
    };

    const remove = async (a) => {
        if (!window.confirm('Delete this announcement?')) return;
        try {
            await axios.delete(`${API}/api/hostel/announcements/${a._id}`, config);
            toast.success('Announcement deleted');
            fetchAnnouncements();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Delete failed');
        }
    };

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-blue-200">Hostel Warden</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Announcements</h1>
                        <p className="text-blue-100 text-sm mt-1">Publish notices to all hostel residents.</p>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={fetchAnnouncements} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm font-bold transition-all">
                            <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                        </button>
                        <button onClick={() => setFormOpen(true)} className="flex items-center gap-2 px-5 py-3 bg-white text-blue-700 hover:bg-blue-50 rounded-2xl text-sm font-bold transition-all shadow">
                            <FaPlus /> New Announcement
                        </button>
                    </div>
                </div>
            </div>

            {unauthorized ? (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-12 text-center">
                    <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                    <h3 className="text-xl font-bold text-red-800">Access Forbidden</h3>
                </div>
            ) : error && loading === false ? (
                <div className="bg-white rounded-2xl p-12 text-center text-red-500 font-bold">{error}</div>
            ) : (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-5 border-b border-gray-100">
                        <h2 className="text-base font-black text-gray-900">Published ({announcements.length})</h2>
                    </div>
                    {loading ? (
                        <div className="p-16 text-center text-gray-400">
                            <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                            <p className="text-sm font-bold">Loading...</p>
                        </div>
                    ) : announcements.length === 0 ? (
                        <div className="p-16 text-center text-gray-400">
                            <FaBullhorn className="mx-auto text-4xl mb-3 text-gray-300" />
                            <p className="text-base font-bold text-gray-700">No Announcements</p>
                            <p className="text-xs text-gray-400 mt-1">Publish your first notice.</p>
                        </div>
                    ) : (
                        <div className="divide-y divide-gray-100">
                            {announcements.map((a) => (
                                <div key={a._id} className="p-5 flex items-start justify-between gap-4 hover:bg-blue-50/40 transition-all">
                                    <div className="flex items-start gap-3">
                                        <span className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0"><FaBullhorn /></span>
                                        <div>
                                            <div className="font-black text-gray-900">{a.title}</div>
                                            <p className="text-sm text-gray-600 mt-0.5">{a.message}</p>
                                            <div className="text-[11px] text-gray-400 mt-2 flex items-center gap-1"><FaClock /> {new Date(a.createdAt).toLocaleString()}</div>
                                        </div>
                                    </div>
                                    <button onClick={() => remove(a)} className="p-2 text-red-400 hover:bg-red-50 hover:text-red-600 rounded-lg transition-all" title="Delete">
                                        <FaTrash size={15} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {formOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden">
                        <div className="p-5 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex justify-between items-center">
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-blue-100">Hostel Announcement</span>
                                <h3 className="text-lg font-black mt-0.5">Publish New Notice</h3>
                            </div>
                            <button onClick={() => setFormOpen(false)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-all"><FaTimes size={16} /></button>
                        </div>
                        <form onSubmit={submit} className="p-6 bg-gray-50/50 space-y-4">
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Title *</label>
                                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required placeholder="e.g. Mess timing change"
                                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700" />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Message *</label>
                                <textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required rows={4} placeholder="Enter announcement details..."
                                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700" />
                            </div>
                            <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl">
                                <p className="text-[11px] text-blue-700">This notice is scoped to the floors assigned to you and publishes to those residents only.</p>
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold transition-all">Cancel</button>
                                <button type="submit" disabled={saving} className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all">
                                    <FaBullhorn size={12} /> {saving ? 'Publishing...' : 'Publish'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default HostelAnnouncements;
