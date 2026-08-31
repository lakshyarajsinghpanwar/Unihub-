import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaPlus, FaSpinner, FaSearch, FaEdit, FaTrash, FaUserGraduate, FaUsers, FaBuilding
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    PLACEMENT_API, POSTING_STATUSES, CRITERIA_MODES, StatusPill, formatDate, toDateInput,
    useAuthConfig, StatCard, inputCls, labelCls, btnPrimary, btnGhost, modalBackdrop, modalPanel, EmptyState
} from './PlacementShared';

const emptyForm = {
    company: '', internTitle: '', department: '', durationMonths: 3, stipend: 0, positions: 1,
    skills: '', description: '',
    eligibilityCriteria: { minCGPA: 0, minPercentage: 0, maxBacklogs: 99, mode: 'all', allowedDept: [] },
    applicationDeadline: '', startDate: '', status: 'Open'
};

const Internships = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [postings, setPostings] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [applicationCounts, setApplicationCounts] = useState({});
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [modal, setModal] = useState(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState(emptyForm);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [postsRes, coRes, appsRes] = await Promise.all([
                axios.get(`${PLACEMENT_API}/internships`, config),
                axios.get(`${PLACEMENT_API}/companies`, config),
                axios.get(`${PLACEMENT_API}/applications`, { ...config, params: { postingType: 'internship' } })
            ]);
            setPostings(Array.isArray(postsRes.data) ? postsRes.data : []);
            setCompanies(Array.isArray(coRes.data) ? coRes.data.filter(c => c.status === 'Active') : []);
            const counts = {};
            (Array.isArray(appsRes.data) ? appsRes.data : []).forEach(a => {
                const key = a.internship?._id || a.internship;
                if (key) counts[key] = (counts[key] || 0) + 1;
            });
            setApplicationCounts(counts);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load internships');
        } finally {
            setLoading(false);
        }
    }, [config]);

    useEffect(() => { load(); }, [load]);

    const filtered = postings.filter(p => {
        const q = search.toLowerCase();
        const matchesSearch = !q || (p.internTitle || '').toLowerCase().includes(q) || (p.company?.name || '').toLowerCase().includes(q);
        const matchesStatus = !statusFilter || p.status === statusFilter;
        return matchesSearch && matchesStatus;
    });

    const openCreate = () => {
        setForm(emptyForm);
        setModal({ mode: 'create' });
    };

    const openEdit = (p) => {
        setForm({
            company: p.company?._id || p.company || '',
            internTitle: p.internTitle || '',
            department: p.department || '',
            durationMonths: p.durationMonths ?? 3,
            stipend: p.stipend ?? 0,
            positions: p.positions ?? 1,
            skills: (p.skills || []).join(', '),
            description: p.description || '',
            eligibilityCriteria: {
                minCGPA: p.eligibilityCriteria?.minCGPA ?? 0,
                minPercentage: p.eligibilityCriteria?.minPercentage ?? 0,
                maxBacklogs: p.eligibilityCriteria?.maxBacklogs ?? 99,
                mode: p.eligibilityCriteria?.mode || 'all',
                allowedDept: p.eligibilityCriteria?.allowedDept || []
            },
            applicationDeadline: toDateInput(p.applicationDeadline),
            startDate: toDateInput(p.startDate),
            status: p.status || 'Open'
        });
        setModal({ mode: 'edit', item: p });
    };

    const setCriteria = (key, value) => setForm({
        ...form,
        eligibilityCriteria: { ...form.eligibilityCriteria, [key]: value }
    });

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.company || !form.internTitle.trim()) {
            toast.error('Company and internship title are required');
            return;
        }
        setSaving(true);
        try {
            const payload = {
                ...form,
                positions: Number(form.positions) || 1,
                stipend: Number(form.stipend) || 0,
                durationMonths: Number(form.durationMonths) || 3,
                skills: form.skills.split(',').map(s => s.trim()).filter(Boolean),
                applicationDeadline: form.applicationDeadline || undefined,
                startDate: form.startDate || undefined,
                eligibilityCriteria: {
                    ...form.eligibilityCriteria,
                    minCGPA: Number(form.eligibilityCriteria.minCGPA) || 0,
                    minPercentage: Number(form.eligibilityCriteria.minPercentage) || 0,
                    maxBacklogs: form.eligibilityCriteria.maxBacklogs === '' || form.eligibilityCriteria.maxBacklogs === null ? 99 : Number(form.eligibilityCriteria.maxBacklogs)
                }
            };
            if (modal?.mode === 'edit') {
                await axios.patch(`${PLACEMENT_API}/internships/${modal.item._id}`, payload, config);
                toast.success('Internship updated');
            } else {
                await axios.post(`${PLACEMENT_API}/internships`, payload, config);
                toast.success('Internship added');
            }
            setModal(null);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save internship');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (p) => {
        if (!window.confirm(`Delete internship "${p.internTitle}"?`)) return;
        try {
            await axios.delete(`${PLACEMENT_API}/internships/${p._id}`, config);
            toast.success('Internship removed');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        }
    };

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Internships</h1>
                    <p className="text-sm text-gray-500">Student internship opportunities ({user?.name || ''})</p>
                </div>
                <button onClick={openCreate} className={btnPrimary}><FaPlus /> Post Internship</button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Total Internships" value={postings.length} icon={<FaUserGraduate />} />
                <StatCard label="Open" value={postings.filter(p => p.status === 'Open').length} icon={<FaUsers />} tone="bg-emerald-50 text-emerald-600" />
                <StatCard label="Applications" value={Object.values(applicationCounts).reduce((a, b) => a + b, 0)} icon={<FaUsers />} tone="bg-sky-50 text-sky-600" />
                <StatCard label="Companies" value={companies.length} icon={<FaBuilding />} tone="bg-amber-50 text-amber-600" />
            </div>

            <div className="bg-white border rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div>
                    <label className={labelCls}>Search</label>
                    <div className="relative mt-1">
                        <FaSearch className="absolute left-3 top-3 text-gray-400 text-xs" />
                        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Title or company..."
                            className={`${inputCls} pl-8`} />
                    </div>
                </div>
                <div>
                    <label className={labelCls}>Status</label>
                    <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={inputCls}>
                        <option value="">All Statuses</option>
                        {POSTING_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                </div>
                <div className="flex justify-end">
                    <button onClick={load} className={btnGhost}>Refresh</button>
                </div>
            </div>

            <div className="bg-white border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">Internships ({filtered.length})</div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-gray-400">Loading internships…</div>
                ) : filtered.length === 0 ? (
                    <EmptyState icon={FaUserGraduate} title="No internships found" sub="Post an internship to begin." />
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                <th className="px-4 py-3">Company</th>
                                <th className="px-4 py-3">Internship</th>
                                <th className="px-4 py-3">Duration</th>
                                <th className="px-4 py-3">Stipend</th>
                                <th className="px-4 py-3">Positions</th>
                                <th className="px-4 py-3">Deadline</th>
                                <th className="px-4 py-3">Applicants</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map(p => (
                                <tr key={p._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-gray-800">{p.company?.name || '—'}</div>
                                        <div className="text-xs text-gray-400">{p.company?.location || ''}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-gray-800">{p.internTitle}</div>
                                        {p.department && <div className="text-xs text-gray-400">{p.department}</div>}
                                    </td>
                                    <td className="px-4 py-3">{p.durationMonths ? `${p.durationMonths} mo` : '—'}</td>
                                    <td className="px-4 py-3">{p.stipend ? `₹${p.stipend}/mo` : '—'}</td>
                                    <td className="px-4 py-3">{p.positions ?? '—'}</td>
                                    <td className="px-4 py-3">{p.applicationDeadline ? formatDate(p.applicationDeadline) : '—'}</td>
                                    <td className="px-4 py-3">{applicationCounts[p._id] || 0}</td>
                                    <td className="px-4 py-3"><StatusPill status={p.status} /></td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <button title="Edit" onClick={() => openEdit(p)} className="p-2 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md"><FaEdit /></button>
                                            <button title="Delete" onClick={() => handleDelete(p)} className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"><FaTrash /></button>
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
                            <h2 className="text-lg font-bold text-gray-800">{modal.mode === 'edit' ? 'Edit Internship' : 'Post Internship'}</h2>
                            <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <form onSubmit={handleSave} className="space-y-4">
                            <div>
                                <label className={labelCls}>Company *</label>
                                <select required value={form.company} onChange={e => setForm({ ...form, company: e.target.value })} className={inputCls}>
                                    <option value="">Select company</option>
                                    {(companies || []).map(c => <option key={c._id} value={c._id}>{c.name}{c.location ? ' — ' + c.location : ''}</option>)}
                                </select>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className={labelCls}>Internship Title *</label>
                                    <input required value={form.internTitle} onChange={e => setForm({ ...form, internTitle: e.target.value })} placeholder="e.g. Summer Analyst" className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Department</label>
                                    <input value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Duration (months)</label>
                                    <input type="number" min="1" value={form.durationMonths} onChange={e => setForm({ ...form, durationMonths: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Stipend (₹/month)</label>
                                    <input type="number" min="0" value={form.stipend} onChange={e => setForm({ ...form, stipend: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Positions</label>
                                    <input type="number" min="1" value={form.positions} onChange={e => setForm({ ...form, positions: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Skills (comma separated)</label>
                                    <input value={form.skills} onChange={e => setForm({ ...form, skills: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Application Deadline</label>
                                    <input type="date" value={form.applicationDeadline} onChange={e => setForm({ ...form, applicationDeadline: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Start Date</label>
                                    <input type="date" value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Status</label>
                                    <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className={inputCls}>
                                        {POSTING_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="bg-gray-50 rounded-lg p-4 border space-y-3">
                                <div className="text-xs font-bold text-gray-500 uppercase">Eligibility Criteria</div>
                                <div className="grid grid-cols-3 gap-3">
                                    <div><label className={labelCls}>Min CGPA</label><input type="number" step="0.1" min="0" max="10" value={form.eligibilityCriteria.minCGPA} onChange={e => setCriteria('minCGPA', e.target.value)} className={inputCls} /></div>
                                    <div><label className={labelCls}>Min %</label><input type="number" step="0.1" min="0" max="100" value={form.eligibilityCriteria.minPercentage} onChange={e => setCriteria('minPercentage', e.target.value)} className={inputCls} /></div>
                                    <div><label className={labelCls}>Max Backlogs</label><input type="number" min="0" value={form.eligibilityCriteria.maxBacklogs} onChange={e => setCriteria('maxBacklogs', e.target.value)} className={inputCls} /></div>
                                </div>
                                <div>
                                    <label className={labelCls}>Mode</label>
                                    <select value={form.eligibilityCriteria.mode} onChange={e => setCriteria('mode', e.target.value)} className={inputCls}>
                                        {CRITERIA_MODES.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className={labelCls}>Description</label>
                                <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows="3" className={inputCls} />
                            </div>

                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin" />} {modal.mode === 'edit' ? 'Save Changes' : 'Post Internship'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Internships;