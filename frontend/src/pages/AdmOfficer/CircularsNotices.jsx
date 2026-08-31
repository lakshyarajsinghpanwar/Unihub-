import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBullhorn, FaSync, FaPlus, FaEdit, FaTrash, FaPaperPlane, FaTimes,
    FaPaperclip, FaUpload, FaDownload
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const CATEGORY_STYLES = {
    Circular: 'bg-rose-50 text-rose-700 border-rose-200',
    Notice: 'bg-sky-50 text-sky-700 border-sky-200',
    Announcement: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Memo: 'bg-violet-50 text-violet-700 border-violet-200'
};

const SCOPE_LABELS = ['All', 'Students', 'Faculty', 'Staff', 'Administrative Staff', 'Teaching Staff'];

const CircularsNotices = () => {
    const [circulars, setCirculars] = useState([]);
    const [loading, setLoading] = useState(true);
    const [category, setCategory] = useState('');
    const [published, setPublished] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({ title: '', content: '', category: 'Circular', audienceScope: 'All', priority: 'Medium', department: '', expiryDate: '' });
    const [file, setFile] = useState(null);
    const [saving, setSaving] = useState(false);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchCirculars = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (category) params.set('category', category);
            if (published) params.set('published', published);
            const res = await axios.get(`${API}/api/admin-officer/circulars?${params.toString()}`, config);
            setCirculars(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to load circulars');
            setCirculars([]);
        } finally {
            setLoading(false);
        }
    }, [category, published]);

    useEffect(() => { fetchCirculars(); }, [fetchCirculars]);

    const openCreate = () => {
        setEditing(null);
        setForm({ title: '', content: '', category: 'Circular', audienceScope: 'All', priority: 'Medium', department: '', expiryDate: '' });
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
            Object.entries(form).forEach(([k, v]) => { if (v !== '' && v !== null) fd.append(k, v); });
            if (file) fd.append('file', file);
            if (editing) {
                await axios.put(`${API}/api/admin-officer/circulars/${editing._id}`, fd, config);
                toast.success('Circular updated');
            } else {
                await axios.post(`${API}/api/admin-officer/circulars`, fd, config);
                toast.success('Circular created');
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
        try {
            await axios.patch(`${API}/api/admin-officer/circulars/${c._id}/publish`, { isPublished: !c.isPublished }, config);
            toast.success(c.isPublished ? 'Circular unpublished' : 'Circular published & notified');
            fetchCirculars();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Publish action failed');
        }
    };

    const remove = async (c) => {
        if (!window.confirm(`Delete "${c.title}"?`)) return;
        try {
            await axios.delete(`${API}/api/admin-officer/circulars/${c._id}`, config);
            toast.success('Circular deleted');
            fetchCirculars();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        }
    };

    return (
        <div className="p-6 space-y-6">
            <div className="bg-gradient-to-r from-orange-600 via-red-600 to-rose-700 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-orange-200">Administrative Officer</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Circulars &amp; Notices</h1>
                        <p className="text-orange-100 text-sm mt-1">Draft, publish, and manage institutional circulars, notices, announcements, and memos.</p>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={fetchCirculars} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl text-sm font-bold transition-all">
                            <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                        </button>
                        <button onClick={openCreate} className="flex items-center gap-2 px-5 py-3 bg-white text-rose-700 hover:bg-rose-50 rounded-2xl text-sm font-bold transition-all shadow">
                            <FaPlus /> New Circular
                        </button>
                    </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <Stat label="Total Circulars" value={circulars.length} />
                    <Stat label="Published" value={circulars.filter(c => c.isPublished).length} />
                    <Stat label="Drafts" value={circulars.filter(c => !c.isPublished).length} />
                    <Stat label="High Priority" value={circulars.filter(c => c.priority === 'High').length} />
                </div>
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex flex-col lg:flex-row gap-3">
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                    <option value="">All Categories</option>
                    <option>Circular</option><option>Notice</option><option>Announcement</option><option>Memo</option>
                </select>
                <select value={published} onChange={(e) => setPublished(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                    <option value="">Published & Drafts</option>
                    <option value="true">Published Only</option>
                    <option value="false">Drafts Only</option>
                </select>
            </div>

            {loading ? (
                <div className="flex justify-center items-center py-20">
                    <div className="animate-spin rounded-full h-10 w-10 border-4 border-rose-600 border-t-transparent"></div>
                </div>
            ) : circulars.length === 0 ? (
                <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm">
                    <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4"><FaBullhorn size={28} /></div>
                    <h3 className="text-lg font-black text-gray-800">No Circulars Yet</h3>
                    <p className="text-gray-500 text-sm mt-1">Create your first circular to announce it across the campus.</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {circulars.map(c => (
                        <div key={c._id} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-all">
                            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                                <div className="flex items-start gap-4">
                                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-orange-600 to-rose-500 text-white flex items-center justify-center shrink-0">
                                        <FaBullhorn />
                                    </div>
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="font-black text-gray-900">{c.title}</h3>
                                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${CATEGORY_STYLES[c.category] || CATEGORY_STYLES.Circular}`}>{c.category}</span>
                                            {c.priority === 'High' && <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black border border-red-200 bg-red-50 text-red-700">HIGH</span>}
                                        </div>
                                        <p className="text-xs font-semibold text-gray-400 mt-1">
                                            Audience: {c.audienceScope} {c.department ? `• ${c.department}` : ''} • By {c.createdByName || 'AO'} on {new Date(c.createdAt).toLocaleDateString('en-IN')}
                                        </p>
                                        <p className="text-sm text-gray-700 mt-2 line-clamp-3 leading-relaxed">{c.content}</p>
                                        <div className="flex flex-wrap items-center gap-3 mt-2">
                                            <span className={`px-2.5 py-1 rounded-full text-xs font-black ${c.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>
                                                {c.isPublished ? `Published ${c.publishedAt ? new Date(c.publishedAt).toLocaleDateString('en-IN') : ''}` : 'Draft'}
                                            </span>
                                            {c.attachmentUrl && (
                                                <a href={`${API}${c.attachmentUrl}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-xs font-bold text-rose-700 hover:underline">
                                                    <FaDownload size={11} /> Attachment
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 md:flex-col md:items-end">
                                    <button onClick={() => togglePublish(c)} className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black transition-all ${c.isPublished ? 'bg-gray-100 hover:bg-gray-200 text-gray-700' : 'bg-emerald-600 hover:bg-emerald-700 text-white'}`}>
                                        <FaPaperPlane size={11} /> {c.isPublished ? 'Unpublish' : 'Publish'}
                                    </button>
                                    <div className="flex gap-2">
                                        <button onClick={() => openEdit(c)} className="p-2 bg-gray-50 hover:bg-orange-50 text-gray-600 hover:text-orange-700 rounded-lg transition-all"><FaEdit size={12} /></button>
                                        <button onClick={() => remove(c)} className="p-2 bg-gray-50 hover:bg-rose-50 text-gray-500 hover:text-rose-600 rounded-lg transition-all"><FaTrash size={12} /></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {formOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="p-6 bg-gradient-to-r from-orange-600 to-rose-700 text-white flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-white/10 rounded-2xl"><FaBullhorn className="text-xl" /></div>
                                <div>
                                    <h3 className="text-lg font-black">{editing ? 'Edit Circular' : 'New Circular'}</h3>
                                    <p className="text-xs text-orange-100">Drafts stay private until published</p>
                                </div>
                            </div>
                            <button onClick={() => setFormOpen(false)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl"><FaTimes size={16} /></button>
                        </div>
                        <form onSubmit={submit} className="p-6 overflow-y-auto space-y-4">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Title *</label>
                                <input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-rose-400 outline-none" placeholder="e.g. Republic Day Celebration Notice" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Content *</label>
                                <textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} rows={5} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-rose-400 outline-none" placeholder="Write the full content of the circular..." />
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Category</label>
                                    <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                                        <option>Circular</option><option>Notice</option><option>Announcement</option><option>Memo</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Audience</label>
                                    <select value={form.audienceScope} onChange={(e) => setForm({ ...form, audienceScope: e.target.value })} className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                                        {SCOPE_LABELS.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Priority</label>
                                    <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                                        <option>Low</option><option>Medium</option><option>High</option>
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Department (optional)</label>
                                    <input type="text" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-rose-400 outline-none" placeholder="e.g. Administration" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Expiry Date (optional)</label>
                                    <input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-rose-400 outline-none" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Attachment (optional)</label>
                                <label className="flex items-center gap-3 px-4 py-3 bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-rose-300 transition-all">
                                    <FaUpload className="text-rose-600" />
                                    <span className="text-xs font-bold text-gray-600">{file ? file.name : 'Click to upload file'}</span>
                                    <FaPaperclip className="ml-auto text-gray-400" />
                                    <input type="file" className="hidden" onChange={(e) => setFile(e.target.files[0] || null)} />
                                </label>
                            </div>
                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button type="button" onClick={() => setFormOpen(false)} className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold">Cancel</button>
                                <button type="submit" disabled={saving} className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black shadow-md">
                                    {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Circular'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

const Stat = ({ label, value }) => (
    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-orange-100">{label}</p>
        <p className="text-2xl font-black mt-0.5">{value}</p>
    </div>
);

export default CircularsNotices;