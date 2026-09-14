import { useEffect, useState, useCallback, useMemo } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaBullhorn, FaPlus, FaSpinner, FaTrash, FaPaperPlane, FaUserTie, FaUsers, FaFilter,
    FaEye, FaTimes, FaSearch, FaRedo, FaInfoCircle
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    PLACEMENT_API, AUDIENCES, formatDate, useAuthConfig,
    StatCard, inputCls, labelCls, btnPrimary, btnGhost, modalBackdrop, modalPanel, EmptyState
} from './PlacementShared';

const inferAudience = (n) => {
    if (n.targetDepartment) return { value: 'department', label: `Department · ${n.targetDepartment}` };
    if (n.targetDivision) return { value: 'division', label: `Division · ${n.targetDivision}` };
    if (n.targetUser) return { value: 'targeted', label: 'Targeted Student' };
    return { value: 'all', label: 'All Students' };
};

const AUDIENCE_OPTIONS = [
    { value: 'all', label: 'All Students (Campus Broadcast)' },
    { value: 'department', label: 'Specific Academic Department' },
    { value: 'division', label: 'Specific Division / Batch' },
    { value: 'eligible', label: 'Eligible Candidates (Zero Backlogs)' },
    { value: 'participating', label: 'Active Placement Participants' },
    { value: 'applicants', label: 'Registered Applicants' },
    { value: 'selected', label: 'Selected / Offered Students' }
];

const emptyForm = { title: '', message: '', audience: 'all', audienceValue: '' };

const PlacementAnnouncements = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [announcements, setAnnouncements] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modal, setModal] = useState(false);
    const [viewItem, setViewItem] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(null);

    // Filters
    const [search, setSearch] = useState('');
    const [audienceFilter, setAudienceFilter] = useState('ALL');

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${PLACEMENT_API}/announcements`, config);
            setAnnouncements(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load announcements');
        } finally {
            setLoading(false);
        }
    }, [config]);

    useEffect(() => { load(); }, [load]);

    const submit = async (e) => {
        e.preventDefault();
        if (!form.title.trim() || !form.message.trim()) {
            toast.error('Title and message are required');
            return;
        }

        if (['department', 'division'].includes(form.audience) && !form.audienceValue.trim()) {
            toast.error(`Please provide target ${form.audience}`);
            return;
        }

        setSaving(true);
        try {
            const res = await axios.post(`${PLACEMENT_API}/announcements`, form, config);
            const count = res.data.count || 1;
            toast.success(res.data.message || `Announcement published to ${count} student${count === 1 ? '' : 's'}`);
            setModal(false);
            setForm(emptyForm);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to publish announcement');
        } finally {
            setSaving(false);
        }
    };

    const remove = async (n) => {
        if (!window.confirm(`Delete announcement "${n.title}"?`)) return;
        setDeleting(n._id);
        try {
            await axios.delete(`${PLACEMENT_API}/announcements/${n._id}`, config);
            toast.success('Announcement removed successfully');
            setAnnouncements(prev => prev.filter(x => x._id !== n._id));
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        } finally {
            setDeleting(null);
        }
    };

    // Filtered announcements
    const filteredAnnouncements = useMemo(() => {
        return announcements.filter(n => {
            const matchSearch = !search.trim() ||
                (n.title || '').toLowerCase().includes(search.toLowerCase()) ||
                (n.message || '').toLowerCase().includes(search.toLowerCase()) ||
                (n.createdBy?.name || '').toLowerCase().includes(search.toLowerCase());
            const aud = inferAudience(n);
            const matchAudience = audienceFilter === 'ALL' ||
                (audienceFilter === 'all' && aud.value === 'all') ||
                (audienceFilter === 'targeted' && aud.value !== 'all');
            return matchSearch && matchAudience;
        });
    }, [announcements, search, audienceFilter]);

    const allStudentsCount = useMemo(() => announcements.filter(a => inferAudience(a).value === 'all').length, [announcements]);
    const targetedCount = useMemo(() => announcements.filter(a => inferAudience(a).value !== 'all').length, [announcements]);

    return (
        <div className="p-6 space-y-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Placement Announcements</h1>
                    <p className="text-xs text-slate-500 mt-0.5">Broadcast drives, company visits, and recruitment updates to students</p>
                </div>
                <button onClick={() => setModal(true)} className={btnPrimary}>
                    <FaPlus className="text-xs" /> New Announcement
                </button>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Total Sent" value={announcements.length} icon={<FaPaperPlane />} />
                <StatCard label="All-Student" value={allStudentsCount} icon={<FaUsers />} tone="bg-emerald-50 text-emerald-700 border-emerald-200" />
                <StatCard label="Targeted" value={targetedCount} icon={<FaFilter />} tone="bg-sky-50 text-sky-700 border-sky-200" />
                <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-2xs flex flex-col justify-between min-h-[88px]">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Publisher</span>
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center text-sm border bg-amber-50 text-amber-700 border-amber-200">
                            <FaUserTie />
                        </div>
                    </div>
                    <div className="text-xs font-bold text-slate-800 tracking-tight mt-1 truncate">
                        {user?.name || 'Placement Cell'}
                    </div>
                </div>
            </div>

            {/* Announcements Ledger with Toolbar */}
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3">
                    <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                        Published Bulletins ({filteredAnnouncements.length})
                    </span>
                    <div className="flex items-center gap-2">
                        <div className="relative">
                            <FaSearch className="absolute left-3 top-2.5 text-slate-400 text-xs" />
                            <input
                                type="text"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search bulletins..."
                                className="pl-8 pr-3 py-1 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 w-48 sm:w-60"
                            />
                        </div>
                        <select
                            value={audienceFilter}
                            onChange={e => setAudienceFilter(e.target.value)}
                            className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="ALL">All Audiences</option>
                            <option value="all">Campus Broadcasts</option>
                            <option value="targeted">Targeted Bulletins</option>
                        </select>
                        <button onClick={load} className={btnGhost} title="Refresh bulletins">
                            <FaRedo className={`text-xs ${loading ? 'animate-spin' : ''}`} />
                        </button>
                    </div>
                </div>

                {loading ? (
                    <div className="px-4 py-12 text-center text-slate-400 flex items-center justify-center gap-2">
                        <FaSpinner className="animate-spin text-sm" /> Loading announcements…
                    </div>
                ) : filteredAnnouncements.length === 0 ? (
                    <EmptyState
                        icon={FaBullhorn}
                        title="No announcements found"
                        sub="Publish an announcement above or adjust your search filters."
                    />
                ) : (
                    <div className="divide-y divide-slate-100">
                        {filteredAnnouncements.map(n => {
                            const aud = inferAudience(n);
                            return (
                                <div key={n._id} className="p-4 hover:bg-slate-50/70 transition-colors flex items-start justify-between gap-4">
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-semibold text-slate-800 text-sm">{n.title}</span>
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                                {aud.label}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                                            {n.message}
                                        </p>
                                        <div className="text-[11px] text-slate-400 flex items-center gap-3 pt-0.5">
                                            <span>By {n.createdBy?.name || 'Placement Cell'}</span>
                                            <span>•</span>
                                            <span>{formatDate(n.createdAt)}</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0 self-center">
                                        <button
                                            title="View full announcement"
                                            aria-label="View full announcement"
                                            onClick={() => setViewItem(n)}
                                            className="p-1.5 text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors shadow-2xs"
                                        >
                                            <FaEye className="text-xs" />
                                        </button>
                                        <button
                                            title="Delete announcement"
                                            aria-label="Delete announcement"
                                            onClick={() => remove(n)}
                                            disabled={deleting === n._id}
                                            className="p-1.5 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors shadow-2xs disabled:opacity-50"
                                        >
                                            {deleting === n._id ? <FaSpinner className="animate-spin text-xs" /> : <FaTrash className="text-xs" />}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Read-Only Announcement Modal (FaEye only) */}
            {viewItem && (
                <div className={modalBackdrop}>
                    <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">{viewItem.title}</h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Published by {viewItem.createdBy?.name || 'Placement Cell'} on {formatDate(viewItem.createdAt)}
                                </p>
                            </div>
                            <button onClick={() => setViewItem(null)} className="text-slate-400 hover:text-slate-700 p-1">
                                <FaTimes className="text-xs" />
                            </button>
                        </div>
                        <div className="p-5 space-y-4 overflow-y-auto text-xs text-slate-700">
                            <div>
                                <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Target Audience</div>
                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                    {inferAudience(viewItem).label}
                                </span>
                            </div>
                            <div className="border-t border-slate-200 pt-3">
                                <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Message Content</div>
                                <p className="text-slate-700 whitespace-pre-wrap leading-relaxed text-sm bg-slate-50/60 border border-slate-200/80 rounded-lg p-3.5">
                                    {viewItem.message}
                                </p>
                            </div>
                        </div>
                        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
                            <button onClick={() => setViewItem(null)} className={btnGhost}>Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* New Announcement Modal */}
            {modal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">Publish Placement Announcement</h2>
                                <p className="text-xs text-slate-500 mt-0.5">Broadcast an official notice to student notification feeds</p>
                            </div>
                            <button onClick={() => setModal(false)} className="text-slate-400 hover:text-slate-700">
                                <FaTimes className="text-xs" />
                            </button>
                        </div>

                        <form onSubmit={submit} className="p-6 space-y-4 overflow-y-auto text-xs">
                            <div>
                                <label className={labelCls}>Announcement Headline / Title *</label>
                                <input
                                    type="text"
                                    required
                                    value={form.title}
                                    onChange={e => setForm({ ...form, title: e.target.value })}
                                    placeholder="e.g. TCS Riff Drive — Reporting Venue & Schedule"
                                    className={inputCls}
                                />
                            </div>

                            <div>
                                <label className={labelCls}>Target Student Audience *</label>
                                <select
                                    value={form.audience}
                                    onChange={e => setForm({ ...form, audience: e.target.value, audienceValue: '' })}
                                    className={inputCls}
                                >
                                    {AUDIENCE_OPTIONS.map(a => (
                                        <option key={a.value} value={a.value}>{a.label}</option>
                                    ))}
                                </select>
                            </div>

                            {['department', 'division'].includes(form.audience) && (
                                <div>
                                    <label className={labelCls}>Target {form.audience === 'department' ? 'Department Name' : 'Division / Batch'} *</label>
                                    <input
                                        type="text"
                                        required
                                        value={form.audienceValue}
                                        onChange={e => setForm({ ...form, audienceValue: e.target.value })}
                                        placeholder={form.audience === 'department' ? 'e.g. Computer Science & Engineering' : 'e.g. CSE-2025-A'}
                                        className={inputCls}
                                    />
                                </div>
                            )}

                            <div>
                                <label className={labelCls}>Message Details *</label>
                                <textarea
                                    rows="5"
                                    required
                                    value={form.message}
                                    onChange={e => setForm({ ...form, message: e.target.value })}
                                    placeholder="Type complete details, reporting timings, required documentation or portal links..."
                                    className={inputCls}
                                />
                            </div>

                            <div className="bg-blue-50/70 border border-blue-200/70 rounded-lg p-3 text-slate-600 flex items-start gap-2 text-[11px]">
                                <FaInfoCircle className="text-blue-600 mt-0.5 shrink-0" />
                                <span>
                                    Targeting prevents sending irrelevant notifications. Eligible/participating audiences are calculated automatically from database status.
                                </span>
                            </div>

                            <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5 sticky bottom-0 bg-white">
                                <button type="button" onClick={() => setModal(false)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin text-xs" />} Publish Announcement
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PlacementAnnouncements;