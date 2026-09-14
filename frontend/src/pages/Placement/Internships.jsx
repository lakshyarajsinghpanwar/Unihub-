import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaPlus, FaSpinner, FaSearch, FaEdit, FaTrash, FaUserGraduate, FaUsers, FaBuilding, FaEye, FaSyncAlt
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
    const [viewItem, setViewItem] = useState(null);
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
        if (!form.company) {
            toast.error('Please select a company');
            return;
        }
        if (!form.internTitle.trim()) {
            toast.error('Internship title is required');
            return;
        }
        const numDuration = Number(form.durationMonths);
        if (isNaN(numDuration) || numDuration < 1) {
            toast.error('Duration must be at least 1 month');
            return;
        }
        const numStipend = Number(form.stipend);
        if (isNaN(numStipend) || numStipend < 0) {
            toast.error('Stipend must be a non-negative number');
            return;
        }
        const numPositions = Number(form.positions);
        if (isNaN(numPositions) || numPositions < 1) {
            toast.error('Positions must be at least 1');
            return;
        }
        const minCGPA = Number(form.eligibilityCriteria.minCGPA);
        if (minCGPA < 0 || minCGPA > 10) {
            toast.error('Minimum CGPA must be between 0 and 10');
            return;
        }
        const minPct = Number(form.eligibilityCriteria.minPercentage);
        if (minPct < 0 || minPct > 100) {
            toast.error('Minimum percentage must be between 0 and 100');
            return;
        }
        const maxBkl = Number(form.eligibilityCriteria.maxBacklogs);
        if (maxBkl < 0) {
            toast.error('Maximum backlogs must be non-negative');
            return;
        }
        if (form.applicationDeadline && form.startDate) {
            const appD = new Date(form.applicationDeadline);
            const startD = new Date(form.startDate);
            if (startD < appD) {
                toast.error('Internship start date cannot be before the application deadline');
                return;
            }
        }

        setSaving(true);
        try {
            const payload = {
                ...form,
                positions: numPositions,
                stipend: numStipend,
                durationMonths: numDuration,
                skills: form.skills.split(',').map(s => s.trim()).filter(Boolean),
                applicationDeadline: form.applicationDeadline || undefined,
                startDate: form.startDate || undefined,
                eligibilityCriteria: {
                    ...form.eligibilityCriteria,
                    minCGPA: minCGPA,
                    minPercentage: minPct,
                    maxBacklogs: isNaN(maxBkl) ? 99 : maxBkl
                }
            };
            if (modal?.mode === 'edit') {
                await axios.patch(`${PLACEMENT_API}/internships/${modal.item._id}`, payload, config);
                toast.success('Internship updated');
            } else {
                await axios.post(`${PLACEMENT_API}/internships`, payload, config);
                toast.success('Internship posted successfully');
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
        if (!window.confirm(`Delete internship "${p.internTitle}" at ${p.company?.name || 'this company'}?`)) return;
        try {
            await axios.delete(`${PLACEMENT_API}/internships/${p._id}`, config);
            toast.success('Internship removed');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed. Candidates may have active applications.');
        }
    };

    return (
        <div className="p-6 space-y-6">
            {/* Page Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Internships</h1>
                    <p className="text-sm text-slate-500">Student internship opportunities and industrial training postings ({user?.name || 'Placement Officer'})</p>
                </div>
                <button onClick={openCreate} className={btnPrimary}>
                    <FaPlus className="text-xs" /> Post Internship
                </button>
            </div>

            {/* Summary Metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Total Internships" value={postings.length} icon={<FaUserGraduate />} tone="bg-indigo-50 text-indigo-700 border-indigo-200" />
                <StatCard label="Open" value={postings.filter(p => p.status === 'Open').length} icon={<FaUsers />} tone="bg-emerald-50 text-emerald-700 border-emerald-200" />
                <StatCard label="Applications" value={Object.values(applicationCounts).reduce((a, b) => a + b, 0)} icon={<FaUsers />} tone="bg-sky-50 text-sky-700 border-sky-200" />
                <StatCard label="Companies" value={companies.length} icon={<FaBuilding />} tone="bg-amber-50 text-amber-700 border-amber-200" />
            </div>

            {/* Filters Toolbar */}
            <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end shadow-2xs">
                <div className="sm:col-span-6 md:col-span-7">
                    <label className={labelCls}>Search</label>
                    <div className="relative mt-1">
                        <FaSearch className="absolute left-3 top-2.5 text-slate-400 text-xs" />
                        <input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search by internship title or company…"
                            className={`${inputCls} !mt-0 pl-8`}
                        />
                    </div>
                </div>
                <div className="sm:col-span-4 md:col-span-3">
                    <label className={labelCls}>Status</label>
                    <select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        className={`${inputCls} !mt-1`}
                    >
                        <option value="">All Statuses</option>
                        {POSTING_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                </div>
                <div className="sm:col-span-2 flex justify-end">
                    <button onClick={load} className={`${btnGhost} w-full`} title="Refresh listings" aria-label="Refresh listings">
                        <FaSyncAlt className="text-xs text-slate-500" /> Refresh
                    </button>
                </div>
            </div>

            {/* Internship Table */}
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-50/70">
                    <h3 className="font-bold text-slate-800 text-sm">Internships ({filtered.length})</h3>
                    <span className="text-xs text-slate-500 font-medium">Active student internship postings</span>
                </div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-slate-400">Loading internships…</div>
                ) : filtered.length === 0 ? (
                    <EmptyState icon={FaUserGraduate} title="No internships found" sub="Post an internship to begin receiving student applications." />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b bg-slate-50/80 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                                    <th className="px-4 py-3">Company</th>
                                    <th className="px-4 py-3">Internship</th>
                                    <th className="px-4 py-3">Duration</th>
                                    <th className="px-4 py-3">Stipend</th>
                                    <th className="px-4 py-3 text-center">Positions</th>
                                    <th className="px-4 py-3">Deadline</th>
                                    <th className="px-4 py-3 text-center">Applicants</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map(p => (
                                    <tr key={p._id} className="border-b hover:bg-slate-50/60 transition-colors">
                                        <td className="px-4 py-3">
                                            <div className="font-semibold text-slate-800">{p.company?.name || '—'}</div>
                                            <div className="text-xs text-slate-400 mt-0.5">{p.company?.location || ''}</div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="font-semibold text-slate-800">{p.internTitle}</div>
                                            {p.department && <div className="text-xs text-slate-500 mt-0.5">{p.department}</div>}
                                        </td>
                                        <td className="px-4 py-3 text-slate-700 font-medium">{p.durationMonths ? `${p.durationMonths} mo` : '—'}</td>
                                        <td className="px-4 py-3 font-bold text-slate-800">{p.stipend ? `₹${p.stipend.toLocaleString('en-IN')}/mo` : 'Unpaid'}</td>
                                        <td className="px-4 py-3 text-center font-semibold text-slate-700">{p.positions ?? '—'}</td>
                                        <td className="px-4 py-3 text-xs text-slate-600 font-medium">{p.applicationDeadline ? formatDate(p.applicationDeadline) : '—'}</td>
                                        <td className="px-4 py-3 text-center">
                                            <span className="inline-flex items-center justify-center min-w-[24px] px-1.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                                                {applicationCounts[p._id] || 0}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3"><StatusPill status={p.status} /></td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                    title="View internship details"
                                                    aria-label="View internship details"
                                                    onClick={() => setViewItem(p)}
                                                    className="p-1.5 text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors shadow-2xs"
                                                >
                                                    <FaEye className="text-xs" />
                                                </button>
                                                <button
                                                    title="Edit internship"
                                                    aria-label="Edit internship"
                                                    onClick={() => openEdit(p)}
                                                    className="p-1.5 text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors shadow-2xs"
                                                >
                                                    <FaEdit className="text-xs" />
                                                </button>
                                                <button
                                                    title="Delete internship"
                                                    aria-label="Delete internship"
                                                    onClick={() => handleDelete(p)}
                                                    className="p-1.5 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors shadow-2xs"
                                                >
                                                    <FaTrash className="text-xs" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Read-only View Details Modal */}
            {viewItem && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between px-6 py-4 border-b bg-slate-50/70">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">{viewItem.internTitle}</h2>
                                <p className="text-xs text-slate-500">{viewItem.company?.name || 'Company'} · {viewItem.department || 'All Departments'}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <StatusPill status={viewItem.status} />
                                <button
                                    onClick={() => setViewItem(null)}
                                    className="text-slate-400 hover:text-slate-700 text-lg p-1"
                                    aria-label="Close"
                                >
                                    ×
                                </button>
                            </div>
                        </div>
                        <div className="p-6 space-y-4 overflow-y-auto max-h-[calc(90vh-130px)]">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                                    <span className="text-[11px] font-bold text-slate-500 uppercase">Stipend</span>
                                    <div className="text-sm font-bold text-slate-800 mt-0.5">{viewItem.stipend ? `₹${viewItem.stipend.toLocaleString('en-IN')}/mo` : 'Unpaid'}</div>
                                </div>
                                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                                    <span className="text-[11px] font-bold text-slate-500 uppercase">Duration</span>
                                    <div className="text-sm font-bold text-slate-800 mt-0.5">{viewItem.durationMonths ? `${viewItem.durationMonths} months` : '—'}</div>
                                </div>
                                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                                    <span className="text-[11px] font-bold text-slate-500 uppercase">Positions</span>
                                    <div className="text-sm font-semibold text-slate-800 mt-0.5">{viewItem.positions ?? '—'}</div>
                                </div>
                                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                                    <span className="text-[11px] font-bold text-slate-500 uppercase">Applicants</span>
                                    <div className="text-sm font-bold text-slate-800 mt-0.5">{applicationCounts[viewItem._id] || 0}</div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                <div className="border border-slate-200/80 rounded-lg p-3 space-y-1.5">
                                    <div className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">Timeline</div>
                                    <div className="text-slate-600"><span className="font-medium text-slate-500">Application Deadline:</span> {viewItem.applicationDeadline ? formatDate(viewItem.applicationDeadline) : 'None'}</div>
                                    <div className="text-slate-600"><span className="font-medium text-slate-500">Start Date:</span> {viewItem.startDate ? formatDate(viewItem.startDate) : 'Not specified'}</div>
                                </div>
                                <div className="border border-slate-200/80 rounded-lg p-3 space-y-1.5">
                                    <div className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">Eligibility Criteria</div>
                                    <div className="text-slate-600"><span className="font-medium text-slate-500">Min CGPA:</span> {viewItem.eligibilityCriteria?.minCGPA || 0}</div>
                                    <div className="text-slate-600"><span className="font-medium text-slate-500">Min Percentage:</span> {viewItem.eligibilityCriteria?.minPercentage ? `${viewItem.eligibilityCriteria.minPercentage}%` : '0%'}</div>
                                    <div className="text-slate-600"><span className="font-medium text-slate-500">Max Backlogs:</span> {viewItem.eligibilityCriteria?.maxBacklogs ?? 99}</div>
                                    <div className="text-slate-600"><span className="font-medium text-slate-500">Criteria Mode:</span> {CRITERIA_MODES.find(m => m.value === viewItem.eligibilityCriteria?.mode)?.label || viewItem.eligibilityCriteria?.mode || 'all'}</div>
                                </div>
                            </div>

                            {viewItem.skills && viewItem.skills.length > 0 && (
                                <div className="border border-slate-200/80 rounded-lg p-3 space-y-1.5 text-xs">
                                    <div className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">Required Skills</div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {viewItem.skills.map((s, idx) => (
                                            <span key={idx} className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium">
                                                {s}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {viewItem.description && (
                                <div className="border border-slate-200/80 rounded-lg p-3 space-y-1 text-xs">
                                    <div className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">Description &amp; Project Scope</div>
                                    <p className="text-slate-600 whitespace-pre-wrap">{viewItem.description}</p>
                                </div>
                            )}
                        </div>
                        <div className="flex justify-end px-6 py-3 border-t bg-slate-50/70">
                            <button onClick={() => setViewItem(null)} className={btnGhost}>Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Post / Edit Modal */}
            {modal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between px-6 py-4 border-b bg-slate-50/70">
                            <h2 className="text-base font-bold text-slate-800">
                                {modal.mode === 'edit' ? 'Edit Internship' : 'Post Internship'}
                            </h2>
                            <button onClick={() => setModal(null)} className="text-slate-400 hover:text-slate-700 text-lg p-1" aria-label="Close">×</button>
                        </div>

                        <form onSubmit={handleSave} className="flex-1 flex flex-col overflow-hidden">
                            <div className="p-6 space-y-4 overflow-y-auto max-h-[calc(90vh-130px)]">
                                {/* SECTION 1 — Internship Details */}
                                <div className="space-y-3">
                                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200/80 pb-1.5">
                                        1. Internship Details
                                    </h4>
                                    <div>
                                        <label className={labelCls}>Company *</label>
                                        <select
                                            required
                                            value={form.company}
                                            onChange={e => setForm({ ...form, company: e.target.value })}
                                            className={inputCls}
                                        >
                                            <option value="">Select company</option>
                                            {(companies || []).map(c => (
                                                <option key={c._id} value={c._id}>{c.name}{c.location ? ' — ' + c.location : ''}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className={labelCls}>Internship Title *</label>
                                            <input
                                                required
                                                value={form.internTitle}
                                                onChange={e => setForm({ ...form, internTitle: e.target.value })}
                                                placeholder="e.g. Summer Research Intern"
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Department</label>
                                            <input
                                                value={form.department}
                                                onChange={e => setForm({ ...form, department: e.target.value })}
                                                placeholder="e.g. Computer Science & Engineering"
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Duration (months) *</label>
                                            <input
                                                type="number"
                                                min="1"
                                                required
                                                value={form.durationMonths}
                                                onChange={e => setForm({ ...form, durationMonths: e.target.value })}
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Stipend (₹/month)</label>
                                            <input
                                                type="number"
                                                min="0"
                                                value={form.stipend}
                                                onChange={e => setForm({ ...form, stipend: e.target.value })}
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Positions *</label>
                                            <input
                                                type="number"
                                                min="1"
                                                required
                                                value={form.positions}
                                                onChange={e => setForm({ ...form, positions: e.target.value })}
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Skills (comma separated)</label>
                                            <input
                                                value={form.skills}
                                                onChange={e => setForm({ ...form, skills: e.target.value })}
                                                placeholder="e.g. Python, SQL, React"
                                                className={inputCls}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* SECTION 2 — Dates & Status */}
                                <div className="space-y-3 pt-1">
                                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200/80 pb-1.5">
                                        2. Timeline &amp; Status
                                    </h4>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div>
                                            <label className={labelCls}>Application Deadline</label>
                                            <input
                                                type="date"
                                                value={form.applicationDeadline}
                                                onChange={e => setForm({ ...form, applicationDeadline: e.target.value })}
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Start Date</label>
                                            <input
                                                type="date"
                                                value={form.startDate}
                                                onChange={e => setForm({ ...form, startDate: e.target.value })}
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Status</label>
                                            <select
                                                value={form.status}
                                                onChange={e => setForm({ ...form, status: e.target.value })}
                                                className={inputCls}
                                            >
                                                {POSTING_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                {/* SECTION 3 — Eligibility Criteria */}
                                <div className="space-y-3 pt-1">
                                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200/80 pb-1.5">
                                        3. Eligibility Criteria
                                    </h4>
                                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3">
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            <div>
                                                <label className={labelCls}>Min CGPA (0-10)</label>
                                                <input
                                                    type="number"
                                                    step="0.1"
                                                    min="0"
                                                    max="10"
                                                    value={form.eligibilityCriteria.minCGPA}
                                                    onChange={e => setCriteria('minCGPA', e.target.value)}
                                                    className={inputCls}
                                                />
                                            </div>
                                            <div>
                                                <label className={labelCls}>Min % (0-100)</label>
                                                <input
                                                    type="number"
                                                    step="0.1"
                                                    min="0"
                                                    max="100"
                                                    value={form.eligibilityCriteria.minPercentage}
                                                    onChange={e => setCriteria('minPercentage', e.target.value)}
                                                    className={inputCls}
                                                />
                                            </div>
                                            <div>
                                                <label className={labelCls}>Max Backlogs</label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={form.eligibilityCriteria.maxBacklogs}
                                                    onChange={e => setCriteria('maxBacklogs', e.target.value)}
                                                    className={inputCls}
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className={labelCls}>Eligibility Mode</label>
                                            <select
                                                value={form.eligibilityCriteria.mode}
                                                onChange={e => setCriteria('mode', e.target.value)}
                                                className={inputCls}
                                            >
                                                {CRITERIA_MODES.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                {/* SECTION 4 — Description */}
                                <div className="space-y-2 pt-1">
                                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200/80 pb-1.5">
                                        4. Description &amp; Scope
                                    </h4>
                                    <textarea
                                        value={form.description}
                                        onChange={e => setForm({ ...form, description: e.target.value })}
                                        rows="3"
                                        placeholder="Add details on project scope, learning outcomes, deliverables, and mentorship…"
                                        className={inputCls}
                                    />
                                </div>
                            </div>

                            {/* Sticky Footer */}
                            <div className="flex justify-end gap-2.5 px-6 py-3 border-t bg-slate-50/70">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>
                                    Cancel
                                </button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin text-xs" />}
                                    {modal.mode === 'edit' ? 'Save Changes' : 'Post Internship'}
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