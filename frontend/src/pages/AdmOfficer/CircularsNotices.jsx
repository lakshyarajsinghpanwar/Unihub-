import { useState, useEffect, useCallback, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBullhorn, FaSync, FaPlus, FaEdit, FaTrash, FaPaperPlane,
    FaEye, FaSearch, FaPaperclip, FaUpload, FaDownload, FaCheckCircle,
    FaClock, FaCalendarAlt, FaBuilding, FaUsers, FaTag
} from 'react-icons/fa';

import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';
import AdminModal from '../../components/Admin/AdminModal';

const API = `${API_BASE_URL}`;

const CATEGORY_STYLES = {
    Circular: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    Notice: 'bg-sky-50 text-sky-700 border-sky-200/80',
    Announcement: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    Memo: 'bg-violet-50 text-violet-700 border-violet-200/80'
};

const PRIORITY_STYLES = {
    High: 'bg-rose-50 text-rose-700 border-rose-200/80',
    Medium: 'bg-amber-50 text-amber-700 border-amber-200/80',
    Low: 'bg-slate-50 text-slate-600 border-slate-200/80'
};

const STATUS_STYLES = {
    Published: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    Draft: 'bg-slate-100 text-slate-700 border-slate-200',
    Expired: 'bg-gray-100 text-gray-500 border-gray-200',
    Archived: 'bg-gray-100 text-gray-400 border-gray-200'
};

const SCOPE_LABELS = ['All', 'Students', 'Faculty', 'Staff', 'Administrative Staff', 'Teaching Staff'];

const CircularsNotices = () => {
    const [circulars, setCirculars] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [searchQuery, setSearchQuery] = useState('');
    const [category, setCategory] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [priorityFilter, setPriorityFilter] = useState('');
    const [scopeFilter, setScopeFilter] = useState('');

    // Modals
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [viewing, setViewing] = useState(null);

    // Form state
    const [form, setForm] = useState({
        title: '',
        content: '',
        category: 'Circular',
        audienceScope: 'All',
        priority: 'Medium',
        department: '',
        expiryDate: ''
    });
    const [file, setFile] = useState(null);
    const [saving, setSaving] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);

    const getAuthConfig = useCallback(() => {
        const token = localStorage.getItem('token');
        return { headers: { Authorization: `Bearer ${token}` } };
    }, []);

    const fetchCirculars = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (category) params.set('category', category);
            if (statusFilter) params.set('status', statusFilter);
            if (scopeFilter) params.set('scope', scopeFilter);

            const res = await axios.get(`${API}/api/admin-officer/circulars?${params.toString()}`, getAuthConfig());
            setCirculars(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to load circulars');
            setCirculars([]);
        } finally {
            setLoading(false);
        }
    }, [category, statusFilter, scopeFilter, getAuthConfig]);

    useEffect(() => {
        fetchCirculars();
    }, [fetchCirculars]);

    const openCreate = () => {
        setEditing(null);
        setForm({
            title: '',
            content: '',
            category: 'Circular',
            audienceScope: 'All',
            priority: 'Medium',
            department: '',
            expiryDate: ''
        });
        setFile(null);
        setFormOpen(true);
    };

    const openEdit = (c) => {
        setEditing(c);
        setForm({
            title: c.title || '',
            content: c.content || '',
            category: c.category || 'Circular',
            audienceScope: c.audienceScope || 'All',
            priority: c.priority || 'Medium',
            department: c.department || '',
            expiryDate: c.expiryDate ? c.expiryDate.slice(0, 10) : ''
        });
        setFile(null);
        setFormOpen(true);
    };

    const submit = async (e) => {
        e.preventDefault();
        if (!form.title.trim() || !form.content.trim()) {
            toast.error('Title and content are required');
            return;
        }
        setSaving(true);
        try {
            const fd = new FormData();
            Object.entries(form).forEach(([k, v]) => {
                if (v !== '' && v !== null) fd.append(k, v);
            });
            if (file) fd.append('file', file);

            if (editing) {
                await axios.put(`${API}/api/admin-officer/circulars/${editing._id}`, fd, getAuthConfig());
                toast.success('Circular updated successfully');
            } else {
                await axios.post(`${API}/api/admin-officer/circulars`, fd, getAuthConfig());
                toast.success('Circular created as draft');
            }
            setFormOpen(false);
            fetchCirculars();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Save failed');
        } finally {
            setSaving(false);
        }
    };

    const togglePublish = async (c) => {
        setActionLoading(true);
        try {
            await axios.patch(`${API}/api/admin-officer/circulars/${c._id}/publish`, { isPublished: !c.isPublished }, getAuthConfig());
            toast.success(c.isPublished ? 'Circular moved to draft' : 'Circular published & notified to audience');
            fetchCirculars();
            if (viewing && viewing._id === c._id) {
                setViewing(prev => prev ? { ...prev, isPublished: !prev.isPublished, status: !prev.isPublished ? 'Published' : 'Draft' } : null);
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Publish action failed');
        } finally {
            setActionLoading(false);
        }
    };

    const remove = async (c) => {
        if (!window.confirm(`Delete "${c.title}"? This action cannot be undone.`)) return;
        try {
            await axios.delete(`${API}/api/admin-officer/circulars/${c._id}`, getAuthConfig());
            toast.success('Circular deleted');
            if (viewing && viewing._id === c._id) setViewing(null);
            fetchCirculars();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        }
    };

    // Client-side search and priority filtering
    const filteredCirculars = useMemo(() => {
        return circulars.filter(c => {
            if (priorityFilter && c.priority !== priorityFilter) return false;
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const matchTitle = (c.title || '').toLowerCase().includes(q);
                const matchContent = (c.content || '').toLowerCase().includes(q);
                const matchDept = (c.department || '').toLowerCase().includes(q);
                const matchAuthor = (c.createdByName || '').toLowerCase().includes(q);
                if (!matchTitle && !matchContent && !matchDept && !matchAuthor) return false;
            }
            return true;
        });
    }, [circulars, priorityFilter, searchQuery]);

    // Metrics
    const metrics = useMemo(() => {
        const total = circulars.length;
        const published = circulars.filter(c => c.isPublished || c.status === 'Published').length;
        const drafts = circulars.filter(c => !c.isPublished && c.status !== 'Expired').length;
        const highPriority = circulars.filter(c => c.priority === 'High').length;
        return { total, published, drafts, highPriority };
    }, [circulars]);

    return (
        <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto bg-slate-50/50 min-h-screen">
            {/* Standard ERP Header */}
            <AdminPageHeader
                category="ADMINISTRATIVE OFFICER"
                title="Circulars & Notices"
                description="Draft, publish, and broadcast institutional circulars, notices, announcements, and administrative memos."
                actions={
                    <>
                        <button
                            type="button"
                            onClick={fetchCirculars}
                            disabled={loading}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50"
                        >
                            <FaSync className={loading ? 'animate-spin' : ''} />
                            <span>Refresh</span>
                        </button>
                        <button
                            type="button"
                            onClick={openCreate}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors"
                        >
                            <FaPlus />
                            <span>New Circular</span>
                        </button>
                    </>
                }
            />

            {/* KPI Statistics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                <AdminMetricCard
                    title="Total Circulars"
                    value={metrics.total}
                    subtitle="All records"
                    icon={FaBullhorn}
                />
                <AdminMetricCard
                    title="Published"
                    value={metrics.published}
                    subtitle="Live across campus"
                    icon={FaCheckCircle}
                    accentColor="text-emerald-700"
                />
                <AdminMetricCard
                    title="Drafts"
                    value={metrics.drafts}
                    subtitle="Unpublished / internal"
                    icon={FaClock}
                    accentColor="text-slate-700"
                />
                <AdminMetricCard
                    title="High Priority"
                    value={metrics.highPriority}
                    subtitle="Urgent notices"
                    icon={FaTag}
                    accentColor="text-rose-700"
                />
            </div>

            {/* Compact Filter Toolbar */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                <div className="flex flex-1 flex-col sm:flex-row gap-2.5 items-center">
                    <div className="relative w-full sm:w-64">
                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                        <input
                            type="text"
                            placeholder="Search circulars..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all text-slate-800 placeholder-slate-400"
                        />
                    </div>

                    <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                        <select
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="">All Categories</option>
                            <option value="Circular">Circular</option>
                            <option value="Notice">Notice</option>
                            <option value="Announcement">Announcement</option>
                            <option value="Memo">Memo</option>
                        </select>

                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="">All Status</option>
                            <option value="Published">Published</option>
                            <option value="Draft">Draft</option>
                            <option value="Expired">Expired</option>
                        </select>

                        <select
                            value={priorityFilter}
                            onChange={(e) => setPriorityFilter(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="">All Priority</option>
                            <option value="High">High Priority</option>
                            <option value="Medium">Medium Priority</option>
                            <option value="Low">Low Priority</option>
                        </select>

                        <select
                            value={scopeFilter}
                            onChange={(e) => setScopeFilter(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="">All Audiences</option>
                            {SCOPE_LABELS.map(s => (
                                <option key={s} value={s}>{s}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="text-right text-[11px] text-slate-500 font-medium whitespace-nowrap self-end md:self-center">
                    Showing <span className="font-bold text-slate-800">{filteredCirculars.length}</span> of {circulars.length} notices
                </div>
            </div>

            {/* Primary Table View */}
            <div className="bg-white border border-slate-200/80 rounded-xl shadow-sm overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center text-slate-500">
                        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                        <p className="text-xs font-semibold">Loading circulars and notices...</p>
                    </div>
                ) : filteredCirculars.length === 0 ? (
                    <div className="p-12 text-center text-slate-500">
                        <FaBullhorn className="mx-auto text-3xl text-slate-300 mb-2" />
                        <p className="text-sm font-semibold text-slate-700">No circulars match your filters</p>
                        <p className="text-xs text-slate-400 mt-0.5">Try resetting search query or filter selections.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                    <th className="py-3 px-4">Title & Description</th>
                                    <th className="py-3 px-3">Category</th>
                                    <th className="py-3 px-3">Audience Scope</th>
                                    <th className="py-3 px-3">Priority</th>
                                    <th className="py-3 px-3">Status</th>
                                    <th className="py-3 px-3">Published / Date</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredCirculars.map(c => {
                                    const effStatus = c.status || (c.isPublished ? 'Published' : 'Draft');
                                    const pubDate = c.publishedAt
                                        ? new Date(c.publishedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                                        : new Date(c.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

                                    return (
                                        <tr key={c._id} className="hover:bg-slate-50/70 transition-colors">
                                            {/* Title & Preview */}
                                            <td className="py-3 px-4 max-w-sm">
                                                <div className="font-bold text-slate-800 text-sm leading-snug line-clamp-1">
                                                    {c.title}
                                                </div>
                                                <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5 leading-relaxed">
                                                    {c.content}
                                                </div>
                                                {c.attachmentUrl && (
                                                    <div className="mt-1">
                                                        <a
                                                            href={`${API}${c.attachmentUrl}`}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                                                        >
                                                            <FaDownload className="text-[10px]" /> Attachment
                                                        </a>
                                                    </div>
                                                )}
                                            </td>

                                            {/* Category */}
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${CATEGORY_STYLES[c.category] || CATEGORY_STYLES.Circular}`}>
                                                    {c.category}
                                                </span>
                                            </td>

                                            {/* Audience Scope */}
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                <div className="flex items-center gap-1 text-slate-700 font-medium">
                                                    <FaUsers className="text-slate-400 text-[11px]" />
                                                    <span>{c.audienceScope || 'All'}</span>
                                                </div>
                                                {c.department && (
                                                    <div className="text-[10px] text-slate-400 font-normal">
                                                        Dept: {c.department}
                                                    </div>
                                                )}
                                            </td>

                                            {/* Priority */}
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border uppercase tracking-wider ${PRIORITY_STYLES[c.priority] || PRIORITY_STYLES.Medium}`}>
                                                    {c.priority || 'Medium'}
                                                </span>
                                            </td>

                                            {/* Status */}
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${STATUS_STYLES[effStatus] || STATUS_STYLES.Draft}`}>
                                                    {effStatus}
                                                </span>
                                            </td>

                                            {/* Date */}
                                            <td className="py-3 px-3 whitespace-nowrap text-slate-600 text-[11px]">
                                                <div>{pubDate}</div>
                                                {c.expiryDate && (
                                                    <div className="text-[10px] text-slate-400">
                                                        Expires: {new Date(c.expiryDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                                                    </div>
                                                )}
                                            </td>

                                            {/* Actions */}
                                            <td className="py-3 px-4 whitespace-nowrap text-right">
                                                <div className="inline-flex items-center gap-1">
                                                    {/* View Details - Eye Icon Only */}
                                                    <button
                                                        type="button"
                                                        onClick={() => setViewing(c)}
                                                        title="View circular details"
                                                        aria-label="View circular details"
                                                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                                    >
                                                        <FaEye className="text-xs" />
                                                    </button>

                                                    {/* Publish / Unpublish Toggle */}
                                                    <button
                                                        type="button"
                                                        onClick={() => togglePublish(c)}
                                                        disabled={actionLoading}
                                                        title={c.isPublished ? 'Move to draft' : 'Publish and notify audience'}
                                                        aria-label={c.isPublished ? 'Unpublish' : 'Publish'}
                                                        className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md border transition-colors ${
                                                            c.isPublished
                                                                ? 'text-slate-700 bg-slate-50 border-slate-200 hover:bg-slate-100'
                                                                : 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                                                        }`}
                                                    >
                                                        <FaPaperPlane className="text-[10px]" />
                                                        <span>{c.isPublished ? 'Unpublish' : 'Publish'}</span>
                                                    </button>

                                                    {/* Edit */}
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(c)}
                                                        title="Edit circular"
                                                        aria-label="Edit circular"
                                                        className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-md transition-colors"
                                                    >
                                                        <FaEdit className="text-xs" />
                                                    </button>

                                                    {/* Delete */}
                                                    <button
                                                        type="button"
                                                        onClick={() => remove(c)}
                                                        title="Delete circular"
                                                        aria-label="Delete circular"
                                                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                                                    >
                                                        <FaTrash className="text-xs" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Read-Only Details Modal */}
            <AdminModal
                isOpen={!!viewing}
                onClose={() => setViewing(null)}
                title={viewing?.title || 'Circular Details'}
                subtitle={`${viewing?.category || 'Notice'} • Audience: ${viewing?.audienceScope || 'All'}`}
                icon={FaBullhorn}
                maxWidth="max-w-2xl"
                footer={
                    <div className="flex items-center justify-between w-full">
                        <div className="flex items-center gap-2">
                            {viewing && (
                                <button
                                    type="button"
                                    onClick={() => togglePublish(viewing)}
                                    disabled={actionLoading}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border shadow-sm transition-colors ${
                                        viewing.isPublished
                                            ? 'text-slate-700 bg-white border-slate-200 hover:bg-slate-50'
                                            : 'text-white bg-emerald-600 hover:bg-emerald-700 border-emerald-600'
                                    }`}
                                >
                                    <FaPaperPlane className="text-xs" />
                                    <span>{viewing.isPublished ? 'Unpublish to Draft' : 'Publish Now'}</span>
                                </button>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    const toEdit = viewing;
                                    setViewing(null);
                                    openEdit(toEdit);
                                }}
                                className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 shadow-sm"
                            >
                                Edit
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewing(null)}
                                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                }
            >
                {viewing && (
                    <div className="space-y-4">
                        {/* Meta Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200/80 text-xs">
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Category</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewing.category}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Audience Scope</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewing.audienceScope || 'All'}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Priority</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewing.priority || 'Medium'}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Status</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewing.status || (viewing.isPublished ? 'Published' : 'Draft')}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Author</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewing.createdByName || 'Administrative Officer'}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Department</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewing.department || 'All Departments'}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Created Date</div>
                                <div className="font-semibold text-slate-800 mt-0.5">
                                    {new Date(viewing.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                </div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Expiry Date</div>
                                <div className="font-semibold text-slate-800 mt-0.5">
                                    {viewing.expiryDate ? new Date(viewing.expiryDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'None'}
                                </div>
                            </div>
                        </div>

                        {/* Content Body */}
                        <div>
                            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block">Notice Content</label>
                            <div className="bg-white p-4 rounded-lg border border-slate-200 text-xs sm:text-sm text-slate-800 whitespace-pre-wrap leading-relaxed shadow-sm">
                                {viewing.content}
                            </div>
                        </div>

                        {/* Attachment */}
                        {viewing.attachmentUrl && (
                            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex items-center justify-between">
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                                    <FaPaperclip className="text-slate-400" />
                                    <span>Attached Document</span>
                                </div>
                                <a
                                    href={`${API}${viewing.attachmentUrl}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-600 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 shadow-sm transition-colors"
                                >
                                    <FaDownload className="text-xs" />
                                    <span>Download Attachment</span>
                                </a>
                            </div>
                        )}
                    </div>
                )}
            </AdminModal>

            {/* Create / Edit Modal */}
            <AdminModal
                isOpen={formOpen}
                onClose={() => setFormOpen(false)}
                title={editing ? 'Edit Circular / Notice' : 'Draft New Circular / Notice'}
                subtitle="Drafts remain private until explicitly published."
                icon={FaBullhorn}
                maxWidth="max-w-2xl"
                footer={
                    <div className="flex items-center justify-end gap-2 w-full">
                        <button
                            type="button"
                            onClick={() => setFormOpen(false)}
                            className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={submit}
                            disabled={saving}
                            className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors disabled:opacity-50"
                        >
                            {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Draft'}
                        </button>
                    </div>
                }
            >
                <form onSubmit={submit} className="space-y-3.5">
                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Title <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={form.title}
                            onChange={(e) => setForm({ ...form, title: e.target.value })}
                            placeholder="e.g. End Semester Exam Registration Notice"
                            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-800"
                        />
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Content <span className="text-rose-500">*</span>
                        </label>
                        <textarea
                            rows={4}
                            value={form.content}
                            onChange={(e) => setForm({ ...form, content: e.target.value })}
                            placeholder="Provide full notice details, instructions, deadlines, and contact information..."
                            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-800"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Category
                            </label>
                            <select
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            >
                                <option value="Circular">Circular</option>
                                <option value="Notice">Notice</option>
                                <option value="Announcement">Announcement</option>
                                <option value="Memo">Memo</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Audience Scope
                            </label>
                            <select
                                value={form.audienceScope}
                                onChange={(e) => setForm({ ...form, audienceScope: e.target.value })}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            >
                                {SCOPE_LABELS.map(s => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Priority
                            </label>
                            <select
                                value={form.priority}
                                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            >
                                <option value="Low">Low</option>
                                <option value="Medium">Medium</option>
                                <option value="High">High</option>
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Target Department (Optional)
                            </label>
                            <input
                                type="text"
                                value={form.department}
                                onChange={(e) => setForm({ ...form, department: e.target.value })}
                                placeholder="e.g. Computer Science, Administration"
                                className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-800"
                            />
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Expiry Date (Optional)
                            </label>
                            <input
                                type="date"
                                value={form.expiryDate}
                                onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                                className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-800"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Document Attachment (Optional)
                        </label>
                        <div className="flex items-center gap-3 p-2.5 bg-slate-50 border border-dashed border-slate-200 rounded-lg">
                            <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 shadow-sm transition-colors shrink-0">
                                <FaUpload className="text-slate-400" />
                                <span>Choose File</span>
                                <input
                                    type="file"
                                    className="hidden"
                                    onChange={(e) => setFile(e.target.files[0] || null)}
                                />
                            </label>
                            <span className="text-xs text-slate-500 truncate">
                                {file ? file.name : editing?.attachmentUrl ? 'Existing attachment kept (click Choose File to replace)' : 'No file selected'}
                            </span>
                            {file && (
                                <button
                                    type="button"
                                    onClick={() => setFile(null)}
                                    className="ml-auto text-xs text-rose-600 hover:text-rose-800 font-semibold"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>
                </form>
            </AdminModal>
        </div>
    );
};

export default CircularsNotices;