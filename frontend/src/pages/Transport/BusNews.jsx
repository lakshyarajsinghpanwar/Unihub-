import { useEffect, useState, useCallback, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaPlus, FaSearch, FaEye, FaBullhorn, FaTimes, FaRedo,
    FaUsers, FaRoute, FaUserCheck
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, formatDate, TransportPageHeader, SummaryStrip, useAuthConfig,
    inputCls, labelCls, btnPrimary, btnGhost, btnActionEye,
    modalBackdrop, modalPanel, EmptyState, LoadingState, ErrorState
} from './TransportShared';

const AUDIENCE_OPTIONS = [
    { key: 'transport-all', label: 'All Transport Commuters (Students & Staff)' },
    { key: 'students', label: 'All Transport Students' },
    { key: 'students-route', label: 'Students on Specific Route' },
    { key: 'staff', label: 'All Transport Staff' },
    { key: 'staff-route', label: 'Staff on Specific Route' }
];

const HEADERS_API = `${API_BASE_URL}/api`;

const BusNews = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [routes, setRoutes] = useState([]);
    const [published, setPublished] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [audienceFilter, setAudienceFilter] = useState('');
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [viewItem, setViewItem] = useState(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({
        title: '', message: '', audience: 'transport-all', targetRoute: ''
    });

    const loadRoutes = useCallback(async () => {
        try {
            const res = await axios.get(`${TRANSPORT_API}/routes`, config);
            setRoutes(Array.isArray(res.data) ? res.data : []);
        } catch {
            // ignore silent route load failure
        }
    }, [config]);

    const loadPublished = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await axios.get(`${TRANSPORT_API}/announcements`, config);
            const items = Array.isArray(res.data) ? res.data : [];
            setPublished(items);
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to load announcements';
            setError(msg);
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    }, [config]);

    useEffect(() => { loadRoutes(); }, [loadRoutes]);
    useEffect(() => {
        const timer = setTimeout(() => loadPublished(), 200);
        return () => clearTimeout(timer);
    }, [loadPublished]);

    const audienceLabel = (n) => {
        if (n.targetUser) {
            const u = n.targetUser;
            const name = u.name || 'Individual';
            const pos = u.staffPosition ? ` · ${u.staffPosition}` : u.role ? ` (${u.role.toUpperCase()})` : '';
            return `Direct: ${name}${pos}`;
        }
        if (n.targetRoute) {
            const rNum = n.targetRoute?.routeNumber || 'Route';
            return n.targetRole === 'staff' ? `Staff on Route ${rNum}` : `Students on Route ${rNum}`;
        }
        if (n.targetRole === 'all') return 'Transport Commuters';
        if (n.targetRole === 'student') return 'Transport Students';
        if (n.targetRole === 'staff') return 'Transport Staff';
        return 'Transit Audience';
    };

    const handlePublish = async (e) => {
        e.preventDefault();
        const title = form.title.trim();
        const message = form.message.trim();
        if (!title || !message) {
            toast.error('Announcement headline and message are required');
            return;
        }

        const isRouteScoped = form.audience === 'students-route' || form.audience === 'staff-route';
        if (isRouteScoped && !form.targetRoute) {
            toast.error('Please select a target route');
            return;
        }

        setSaving(true);
        try {
            const payload = { title, message };
            if (form.audience === 'transport-all') {
                payload.targetRole = 'all';
            } else if (form.audience === 'students') {
                payload.targetRole = 'student';
            } else if (form.audience === 'students-route') {
                payload.targetRole = 'student';
                payload.targetRoute = form.targetRoute;
            } else if (form.audience === 'staff') {
                payload.targetRole = 'staff';
            } else if (form.audience === 'staff-route') {
                payload.targetRole = 'staff';
                payload.targetRoute = form.targetRoute;
            }

            await axios.post(`${TRANSPORT_API}/announcements`, payload, config);
            toast.success('Announcement broadcasted successfully');
            setForm({ title: '', message: '', audience: 'transport-all', targetRoute: '' });
            setIsCreateOpen(false);
            loadPublished();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to publish announcement');
        } finally {
            setSaving(false);
        }
    };

    const filteredList = useMemo(() => {
        return published.filter(n => {
            if (search.trim()) {
                const q = search.toLowerCase();
                const matchTitle = (n.title || '').toLowerCase().includes(q);
                const matchMsg = (n.message || '').toLowerCase().includes(q);
                if (!matchTitle && !matchMsg) return false;
            }
            if (audienceFilter) {
                if (audienceFilter === 'direct' && !n.targetUser) return false;
                if (audienceFilter === 'all' && (n.targetRole !== 'all' || n.targetUser)) return false;
                if (audienceFilter === 'student' && (n.targetRole !== 'student' || n.targetUser)) return false;
                if (audienceFilter === 'staff' && (n.targetRole !== 'staff' || n.targetUser)) return false;
                if (audienceFilter === 'route' && !n.targetRoute) return false;
            }
            return true;
        });
    }, [published, search, audienceFilter]);

    const summaryItems = useMemo(() => {
        const total = published.length;
        const direct = published.filter(n => n.targetUser).length;
        const students = published.filter(n => n.targetRole === 'student' && !n.targetUser).length;
        const staff = published.filter(n => n.targetRole === 'staff' && !n.targetUser).length;
        const commuters = published.filter(n => n.targetRole === 'all' && !n.targetUser).length;
        return [
            { label: 'Broadcasts Sent', value: total },
            { label: 'Commuter Bulletins', value: commuters, color: 'text-blue-700' },
            { label: 'Student Notices', value: students, color: 'text-indigo-700' },
            { label: 'Staff Notices', value: staff, color: 'text-teal-700' },
            { label: 'Direct Approvals', value: direct, color: 'text-emerald-700' }
        ];
    }, [published]);

    return (
        <div className="space-y-4">
            <TransportPageHeader
                title="Transport Announcements"
                subtitle="Broadcast route updates, schedule changes, and transport notices."
                action={
                    <button onClick={() => setIsCreateOpen(true)} className={btnPrimary}>
                        <FaPlus className="text-xs" /> New Announcement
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
                            placeholder="Search title, message content..."
                            className={`${inputCls} pl-8 py-1.5 text-xs`}
                        />
                    </div>
                    <select
                        value={audienceFilter}
                        onChange={e => setAudienceFilter(e.target.value)}
                        className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 sm:w-44"
                    >
                        <option value="">All Audiences</option>
                        <option value="all">Commuter Bulletins</option>
                        <option value="student">Student Notices</option>
                        <option value="staff">Staff Notices</option>
                        <option value="route">Route-Scoped</option>
                        <option value="direct">Direct Approvals</option>
                    </select>
                </div>
                <div className="flex items-center justify-end gap-2 shrink-0">
                    <button onClick={loadPublished} className={btnGhost} title="Refresh bulletins" aria-label="Refresh bulletins">
                        <FaRedo className={`text-[11px] ${loading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                </div>
            </div>

            {/* Announcements List */}
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Published Transport Bulletins ({filteredList.length})
                    </span>
                </div>

                {loading ? (
                    <LoadingState message="Loading announcements from database…" />
                ) : error ? (
                    <ErrorState message={error} onRetry={loadPublished} />
                ) : filteredList.length === 0 ? (
                    <EmptyState
                        icon={FaBullhorn}
                        title="No announcements found"
                        sub="Publish a bulletin to inform students and staff about schedule changes, road maintenance, or extra bus runs."
                    />
                ) : (
                    <div className="divide-y divide-slate-100">
                        {filteredList.map(n => (
                            <div key={n._id} className="p-4 px-5 hover:bg-slate-50/60 transition-colors flex items-start justify-between gap-4 text-xs">
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h3 className="font-bold text-slate-900 text-sm">{n.title}</h3>
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                            {audienceLabel(n)}
                                        </span>
                                    </div>
                                    <p className="text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                                        {n.message}
                                    </p>
                                    <div className="text-[11px] text-slate-400 mt-2 flex items-center gap-3">
                                        <span>Published on {formatDate(n.createdAt)}</span>
                                        <span>•</span>
                                        <span>Source: {n.createdBy?.name ? `${n.createdBy.name} (${n.createdBy.staffPosition || 'Transport'})` : 'Transport Office'}</span>
                                    </div>
                                </div>
                                <div className="shrink-0 flex items-center gap-1.5 pt-0.5">
                                    <button
                                        onClick={() => setViewItem(n)}
                                        className={btnActionEye}
                                        title="View full announcement"
                                        aria-label="View full announcement"
                                    >
                                        <FaEye className="text-xs" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Read-Only Announcement View Modal (Eye Action) */}
            {viewItem && (
                <div className={modalBackdrop}>
                    <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    {viewItem.title}
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {formatDate(viewItem.createdAt)} · {audienceLabel(viewItem)}
                                </p>
                            </div>
                            <button
                                onClick={() => setViewItem(null)}
                                className="text-slate-400 hover:text-slate-700 p-1"
                                title="Close modal"
                                aria-label="Close modal"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 overflow-y-auto text-xs text-slate-700">
                            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Target Audience</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">{audienceLabel(viewItem)}</div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Broadcast Channel</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">Campus Notification Stream</div>
                                </div>
                                {viewItem.targetUser && (
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-slate-400">Direct Recipient</span>
                                        <div className="font-semibold text-slate-800 mt-0.5">
                                            {viewItem.targetUser.name} ({viewItem.targetUser.staffPosition || viewItem.targetUser.role?.toUpperCase()})
                                        </div>
                                    </div>
                                )}
                                {viewItem.targetRoute && (
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-slate-400">Targeted Transit Line</span>
                                        <div className="font-semibold text-slate-800 mt-0.5">
                                            Route {viewItem.targetRoute.routeNumber || viewItem.targetRoute}
                                        </div>
                                    </div>
                                )}
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Published Date</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">{formatDate(viewItem.createdAt)}</div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Author</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">
                                        {viewItem.createdBy?.name || 'Transport Manager'}
                                    </div>
                                </div>
                            </div>

                            <div>
                                <span className="text-[10px] font-bold uppercase text-slate-400">Message Content</span>
                                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-slate-800 mt-1 whitespace-pre-wrap leading-relaxed">
                                    {viewItem.message}
                                </div>
                            </div>
                        </div>

                        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
                            <button onClick={() => setViewItem(null)} className={btnGhost}>
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Create / Broadcast Announcement Modal */}
            {isCreateOpen && (
                <div className={modalBackdrop}>
                    <div className={`${modalPanel} max-w-lg`}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    Publish Transport Announcement
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Broadcast official notices to student and staff notification channels.
                                </p>
                            </div>
                            <button
                                onClick={() => setIsCreateOpen(false)}
                                className="text-slate-400 hover:text-slate-700 p-1"
                                title="Close modal"
                                aria-label="Close modal"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>

                        <form onSubmit={handlePublish} className="flex flex-col flex-1 overflow-hidden">
                            <div className="p-5 space-y-3.5 overflow-y-auto flex-1 text-xs">
                                <div>
                                    <label className={labelCls}>Announcement Title *</label>
                                    <input
                                        required
                                        value={form.title}
                                        onChange={e => setForm({ ...form, title: e.target.value })}
                                        placeholder="e.g. Schedule revisions for Route R-02 starting Monday"
                                        className={inputCls}
                                    />
                                </div>

                                <div>
                                    <label className={labelCls}>Target Audience *</label>
                                    <select
                                        value={form.audience}
                                        onChange={e => setForm({ ...form, audience: e.target.value })}
                                        className={inputCls}
                                    >
                                        {AUDIENCE_OPTIONS.map(o => (
                                            <option key={o.key} value={o.key}>{o.label}</option>
                                        ))}
                                    </select>
                                </div>

                                {(form.audience === 'students-route' || form.audience === 'staff-route') && (
                                    <div>
                                        <label className={labelCls}>Designated Transit Route *</label>
                                        <select
                                            required
                                            value={form.targetRoute}
                                            onChange={e => setForm({ ...form, targetRoute: e.target.value })}
                                            className={inputCls}
                                        >
                                            <option value="">Select bus route</option>
                                            {routes.map(r => (
                                                <option key={r._id} value={r._id}>
                                                    {r.routeNumber} — {r.origin} → {r.destination}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div>
                                    <label className={labelCls}>Announcement Message *</label>
                                    <textarea
                                        required
                                        rows="4"
                                        value={form.message}
                                        onChange={e => setForm({ ...form, message: e.target.value })}
                                        placeholder="Enter complete details, boarding instructions, route diversions, or temporary stop timings..."
                                        className={inputCls}
                                    />
                                </div>

                                <div className="p-2.5 bg-blue-50 rounded-lg border border-blue-100 text-blue-800 text-[11px] flex items-center gap-2">
                                    <FaUsers className="text-blue-600 shrink-0" />
                                    <span>Notifications will only be delivered to users belonging to the selected audience scope.</span>
                                </div>
                            </div>

                            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
                                <button type="button" onClick={() => setIsCreateOpen(false)} className={btnGhost}>
                                    Cancel
                                </button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving ? 'Publishing…' : 'Broadcast Announcement'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BusNews;