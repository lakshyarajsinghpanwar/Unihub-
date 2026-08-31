import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import { FaSpinner, FaPaperPlane, FaBullhorn } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, formatDate, useAuthConfig, inputCls, labelCls, btnPrimary, btnGhost
} from './TransportShared';

const AUDIENCE_OPTIONS = [
    { key: 'all', label: 'All Users' },
    { key: 'students', label: 'All Students' },
    { key: 'students-route', label: 'Students on a Route' },
    { key: 'staff', label: 'All Staff' },
    { key: 'staff-transport', label: 'Transport Manager Staff' },
    { key: 'staff-route', label: 'Staff on a Route' },
    { key: 'user', label: 'A Specific User' }
];

const HEADERS_API = 'http://localhost:5001/api';

const BusNews = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [routes, setRoutes] = useState([]);
    const [published, setPublished] = useState([]);
    const [loadingList, setLoadingList] = useState(true);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({ title: '', message: '', audience: 'all', targetRoute: '', targetUser: '' });

    const loadSidecars = useCallback(async () => {
        try {
            const res = await axios.get(`${TRANSPORT_API}/routes`, { ...config });
            setRoutes(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load routes');
        }
    }, [config]);

    const loadPublished = useCallback(async () => {
        setLoadingList(true);
        try {
            const res = await axios.get(`${HEADERS_API}/notifications/sent`, { ...config });
            const items = Array.isArray(res.data) ? res.data : [];
            setPublished(items.filter(n => n.source === 'transport').slice(0, 50));
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load published announcements');
        } finally {
            setLoadingList(false);
        }
    }, [config]);

    useEffect(() => { loadSidecars(); }, [loadSidecars]);
    useEffect(() => { loadPublished(); }, [loadPublished]);

    const audienceLabel = (aud) => {
        if (aud === 'students-route') return 'Students on a Route';
        if (aud === 'staff-route') return 'Staff on a Route';
        if (aud === 'staff-transport') return 'Transport Manager Staff';
        if (aud === 'user') return 'A Specific User';
        return aud === 'all' ? 'All Users' : aud === 'students' ? 'All Students' : 'All Staff';
    };

    const handlePublish = async (e) => {
        e.preventDefault();
        if (!form.title.trim() || !form.message.trim()) {
            toast.error('Title and message are required');
            return;
        }
        if ((form.audience === 'students-route' || form.audience === 'staff-route') && !form.targetRoute) {
            toast.error('Please select a target route');
            return;
        }
        if (form.audience === 'user' && !form.targetUser.trim()) {
            toast.error('Please enter the target user ID');
            return;
        }
        setSaving(true);
        try {
            const payload = { title: form.title, message: form.message };
            if (form.audience === 'all') payload.targetRole = 'all';
            else if (form.audience === 'students') payload.targetRole = 'student';
            else if (form.audience === 'students-route') { payload.targetRole = 'student'; payload.targetRoute = form.targetRoute; }
            else if (form.audience === 'staff') payload.targetRole = 'staff';
            else if (form.audience === 'staff-transport') { payload.targetRole = 'staff'; payload.targetPosition = 'Transport Manager'; }
            else if (form.audience === 'staff-route') { payload.targetRole = 'staff'; payload.targetRoute = form.targetRoute; }
            else if (form.audience === 'user') { payload.targetRole = 'staff'; payload.targetUser = form.targetUser.trim(); }

            await axios.post(`${TRANSPORT_API}/announcements`, payload, config);
            toast.success('Announcement published');
            setForm({ title: '', message: '', audience: 'all', targetRoute: '', targetUser: '' });
            loadPublished();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to publish announcement');
        } finally {
            setSaving(false);
        }
    };

    const showRouteSelect = form.audience === 'students-route' || form.audience === 'staff-route';

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Transport Announcements</h1>
                    <p className="text-sm text-gray-500">Publish bus announcements via the existing notification system ({user?.name || ''})</p>
                </div>
                <button onClick={loadPublished} className={btnGhost}><FaBullhorn className="mr-1" /> Refresh</button>
            </div>

            <div className="bg-white border rounded-xl p-5 max-w-2xl">
                <h2 className="font-bold text-gray-800 mb-1">New Announcement</h2>
                <p className="text-xs text-gray-400 mb-4">Recipients are scoped automatically — no unrelated users are notified.</p>
                <form onSubmit={handlePublish} className="space-y-4">
                    <div>
                        <label className={labelCls}>Title *</label>
                        <input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Bus timing change from Monday" className={inputCls} />
                    </div>
                    <div>
                        <label className={labelCls}>Message *</label>
                        <textarea required value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} rows="3" placeholder="Write the announcement…" className={inputCls} />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className={labelCls}>Audience</label>
                            <select value={form.audience} onChange={e => setForm({ ...form, audience: e.target.value })} className={inputCls}>
                                {AUDIENCE_OPTIONS.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
                            </select>
                        </div>
                        {showRouteSelect && (
                            <div>
                                <label className={labelCls}>Route *</label>
                                <select required value={form.targetRoute} onChange={e => setForm({ ...form, targetRoute: e.target.value })} className={inputCls}>
                                    <option value="">Select route</option>
                                    {(routes || []).map(r => <option key={r._id} value={r._id}>{r.routeNumber} — {r.origin} → {r.destination}</option>)}
                                </select>
                            </div>
                        )}
                        {form.audience === 'user' && (
                            <div className={showRouteSelect ? 'md:col-span-2' : ''}>
                                <label className={labelCls}>Target User ID *</label>
                                <input required value={form.targetUser} onChange={e => setForm({ ...form, targetUser: e.target.value })} placeholder="MongoDB user _id" className={inputCls} />
                            </div>
                        )}
                    </div>
                    <div className="flex justify-end">
                        <button type="submit" disabled={saving} className={btnPrimary}>
                            {saving ? <FaSpinner className="animate-spin" /> : <FaPaperPlane />} Publish Announcement
                        </button>
                    </div>
                </form>
            </div>

            <div className="bg-white border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">Published Announcements ({published.length})</div>
                {loadingList ? (
                    <div className="px-4 py-10 text-center text-gray-400">Loading…</div>
                ) : published.length === 0 ? (
                    <div className="px-4 py-10 text-center text-gray-400">
                        <div className="text-3xl mb-2"><FaBullhorn className="mx-auto opacity-40" /></div>
                        No announcements published yet.
                    </div>
                ) : (
                    <div className="divide-y divide-gray-100 max-h-[420px] overflow-y-auto">
                        {published.map(n => (
                            <div key={n._id} className="p-4 px-5 hover:bg-gray-50">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex-1">
                                        <h3 className="font-semibold text-gray-900">{n.title}</h3>
                                        <p className="text-sm text-gray-600 mt-0.5">{n.message}</p>
                                        <div className="text-xs text-gray-400 mt-1.5">
                                            {formatDate(n.createdAt)} · {audienceLabel(
                                                n.targetPosition === 'Transport Manager' ? 'staff-transport'
                                                    : n.targetUser ? 'user'
                                                        : n.targetRoute ? (n.targetRole === 'staff' ? 'staff-route' : 'students-route')
                                                            : n.targetRole
                                            )}
                                        </div>
                                    </div>
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-100 text-purple-800 shrink-0">Transport</span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default BusNews;