import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaBullhorn, FaPlus, FaSpinner, FaTrash, FaPaperPlane, FaUserTie, FaUsers, FaFilter
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    PLACEMENT_API, AUDIENCES, formatDate, useAuthConfig,
    StatCard, inputCls, labelCls, btnPrimary, btnGhost, modalBackdrop, modalPanel, EmptyState
} from './PlacementShared';

const inferAudience = (n) => {
    if (n.targetDepartment) return { value: 'department', label: `Department · ${n.targetDepartment}` };
    if (n.targetDivision) return { value: 'division', label: `Division · ${n.targetDivision}` };
    if (n.targetUser) return { value: 'targeted', label: 'Targeted students' };
    return { value: 'all', label: 'All students' };
};

const AUDIENCE_TYPE_HINTS = {
    department: 'Computer Engineering, Information Technology...',
    division: 'e.g. CSE-2025-A',
    eligible: 'Students with zero backlogs',
    participating: 'Students who applied for opportunities',
    applicants: 'Students who applied',
    selected: 'Students selected or offered'
};

const emptyForm = { title: '', message: '', audience: 'all', audienceValue: '' };

const PlacementAnnouncements = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [announcements, setAnnouncements] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modal, setModal] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(null);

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
        if (!form.title || !form.message) {
            toast.error('Title and message are required');
            return;
        }
        setSaving(true);
        try {
            const res = await axios.post(`${PLACEMENT_API}/announcements`, form, config);
            const count = res.data.count || 1;
            toast.success(`Announcement published to ${count} student${count === 1 ? '' : 's'}`);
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
        if (!window.confirm('Delete this announcement?')) return;
        setDeleting(n._id);
        try {
            await axios.delete(`${PLACEMENT_API}/announcements/${n._id}`, config);
            toast.success('Announcement removed');
            setAnnouncements(prev => prev.filter(x => x._id !== n._id));
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        } finally {
            setDeleting(null);
        }
    };

    const showAudienceValue = ['department', 'division'].includes(form.audience);

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Placement Announcements</h1>
                    <p className="text-sm text-gray-500">Broadcast drives, visits and deadlines to students ({user?.name || ''})</p>
                </div>
                <button onClick={() => setModal(true)} className={btnPrimary}><FaPlus /> New Announcement</button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Sent" value={announcements.length} icon={<FaPaperPlane />} />
                <StatCard label="All-Student" value={announcements.filter(a => inferAudience(a).value === 'all').length} icon={<FaUsers />} tone="bg-emerald-50 text-emerald-600" />
                <StatCard label="Targeted" value={announcements.filter(a => inferAudience(a).value !== 'all').length} icon={<FaFilter />} tone="bg-sky-50 text-sky-600" />
                <StatCard label="Published By" value={user?.name || '—'} icon={<FaUserTie />} tone="bg-amber-50 text-amber-600" />
            </div>

            <div className="bg-white border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">Announcement Feed</div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-gray-400">Loading announcements…</div>
                ) : announcements.length === 0 ? (
                    <EmptyState icon={FaBullhorn} title="No announcements yet" sub="Publish a drive, visit or eligibility update for students." />
                ) : (
                    <div className="divide-y">
                        {announcements.map(n => {
                            const aud = inferAudience(n);
                            return (
                                <div key={n._id} className="px-4 py-4 flex items-start justify-between gap-4 hover:bg-gray-50">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-bold text-gray-800">{n.title}</span>
                                            <span className="text-xs bg-indigo-50 text-indigo-600 border border-indigo-200 rounded-full px-2 py-0.5">
                                                {aud.value === 'targeted' ? <span className="inline-flex items-center gap-1"><FaUsers className="text-xs" /> {aud.label}</span> : aud.label}
                                            </span>
                                        </div>
                                        <p className="text-sm text-gray-600 mt-1">{n.message}</p>
                                        <div className="text-xs text-gray-400 mt-2">
                                            {n.createdBy?.name || 'Placement cell'} · {formatDate(n.createdAt)}
                                        </div>
                                    </div>
                                    <button onClick={() => remove(n)} disabled={deleting === n._id} className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md shrink-0 disabled:opacity-50" title="Delete">
                                        {deleting === n._id ? <FaSpinner className="animate-spin" /> : <FaTrash />}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {modal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold text-gray-800">New Announcement</h2>
                            <button onClick={() => setModal(false)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <form onSubmit={submit} className="space-y-4">
                            <div>
                                <label className={labelCls}>Title *</label>
                                <input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Placement Drive —" className={inputCls} />
                            </div>
                            <div>
                                <label className={labelCls}>Message *</label>
                                <textarea required rows="4" value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} placeholder="Details of the drive, deadlines and instructions..." className={inputCls} />
                            </div>
                            <div>
                                <label className={labelCls}>Audience *</label>
                                <select value={form.audience} onChange={e => setForm({ ...form, audience: e.target.value, audienceValue: '' })} className={inputCls}>
                                    {AUDIENCES.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                                </select>
                                <div className="text-xs text-gray-400 mt-1">{AUDIENCE_TYPE_HINTS[form.audience]}</div>
                            </div>
                            {showAudienceValue && (
                                <div>
                                    <label className={labelCls}>Target {form.audience} *</label>
                                    <input required value={form.audienceValue} onChange={e => setForm({ ...form, audienceValue: e.target.value })} placeholder={AUDIENCE_TYPE_HINTS[form.audience]} className={inputCls} />
                                </div>
                            )}
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setModal(false)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin" />} <FaPaperPlane /> Publish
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