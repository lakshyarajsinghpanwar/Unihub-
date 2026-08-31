import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaPlus, FaSpinner, FaSearch, FaEdit, FaTrash, FaBriefcase, FaUsers, FaBuilding
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    PLACEMENT_API, POSTING_STATUSES, CRITERIA_MODES, StatusPill, formatDate, toDateInput,
    useAuthConfig, StatCard, inputCls, labelCls, btnPrimary, btnGhost, modalBackdrop, modalPanel, EmptyState
} from './PlacementShared';

const emptyForm = {
    company: '', roleTitle: '', category: 'Placement', jobLocation: '', positions: 1,
    packageLPA: 0, eligibilityCriteria: { minCGPA: 0, minPercentage: 0, maxBacklogs: 99, mode: 'all', allowedDept: [] },
    description: '', applicationDeadline: '', driveDate: '', status: 'Open'
};

const Recruitment = () => {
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
                axios.get(`${PLACEMENT_API}/recruitments`, config),
                axios.get(`${PLACEMENT_API}/companies`, config),
                axios.get(`${PLACEMENT_API}/applications`, { ...config, params: { postingType: 'recruitment' } })
            ]);
            setPostings(Array.isArray(postsRes.data) ? postsRes.data : []);
            setCompanies(Array.isArray(coRes.data) ? coRes.data.filter(c => c.status === 'Active') : []);
            const counts = {};
            (Array.isArray(appsRes.data) ? appsRes.data : []).forEach(a => {
                const key = a.recruitment?._id || a.recruitment;
                if (key) counts[key] = (counts[key] || 0) + 1;
            });
            setApplicationCounts(counts);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load recruitments');
        } finally {
            setLoading(false);
        }
    }, [config]);

    useEffect(() => { load(); }, [load]);

    const filtered = postings.filter(p => {
        const q = search.toLowerCase();
        const matchesSearch = !q || (p.roleTitle || '').toLowerCase().includes(q) || (p.company?.name || '').toLowerCase().includes(q);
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
            roleTitle: p.roleTitle || '',
            category: p.category || 'Placement',
            jobLocation: p.jobLocation || '',
            positions: p.positions ?? 1,
            packageLPA: p.packageLPA ?? 0,
            eligibilityCriteria: {
                minCGPA: p.eligibilityCriteria?.minCGPA ?? 0,
                minPercentage: p.eligibilityCriteria?.minPercentage ?? 0,
                maxBacklogs: p.eligibilityCriteria?.maxBacklogs ?? 99,
                mode: p.eligibilityCriteria?.mode || 'all',
                allowedDept: p.eligibilityCriteria?.allowedDept || []
            },
            description: p.description || '',
            applicationDeadline: toDateInput(p.applicationDeadline),
            driveDate: toDateInput(p.driveDate),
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
        if (!form.company || !form.roleTitle.trim()) {
            toast.error('Company and role title are required');
            return;
        }
        setSaving(true);
        try {
            const payload = {
                ...form,
                positions: Number(form.positions) || 1,
                packageLPA: Number(form.packageLPA) || 0,
                applicationDeadline: form.applicationDeadline || undefined,
                driveDate: form.driveDate || undefined,
                eligibilityCriteria: {
                    ...form.eligibilityCriteria,
                    minCGPA: Number(form.eligibilityCriteria.minCGPA) || 0,
                    minPercentage: Number(form.eligibilityCriteria.minPercentage) || 0,
                    maxBacklogs: form.eligibilityCriteria.maxBacklogs === '' || form.eligibilityCriteria.maxBacklogs === null ? 99 : Number(form.eligibilityCriteria.maxBacklogs)
                }
            };
            if (modal?.mode === 'edit') {
                await axios.patch(`${PLACEMENT_API}/recruitments/${modal.item._id}`, payload, config);
                toast.success('Recruitment updated');
            } else {
                await axios.post(`${PLACEMENT_API}/recruitments`, payload, config);
                toast.success('Recruitment added');
            }
            setModal(null);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save recruitment');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (p) => {
        if (!window.confirm(`Delete recruitment "${p.roleTitle}"?`)) return;
        try {
            await axios.delete(`${PLACEMENT_API}/recruitments/${p._id}`, config);
            toast.success('Recruitment removed');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        }
    };

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Recruitment Portal</h1>
                    <p className="text-sm text-gray-500">Placement staffing requirements ({user?.name || ''})</p>
                </div>
                <button onClick={openCreate} className={btnPrimary}><FaPlus /> Post Recruitment</button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Total Postings" value={postings.length} icon={<FaBriefcase />} />
                <StatCard label="Open" value={postings.filter(p => p.status === 'Open').length} icon={<FaUsers />} tone="bg-emerald-50 text-emerald-600" />
                <StatCard label="Applications" value={Object.values(applicationCounts).reduce((a, b) => a + b, 0)} icon={<FaUsers />} tone="bg-sky-50 text-sky-600" />
                <StatCard label="Companies" value={companies.length} icon={<FaBuilding />} tone="bg-amber-50 text-amber-600" />
            </div>

            <div className="bg-white border rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div>
                    <label className={labelCls}>Search</label>
                    <div className="relative mt-1">
                        <FaSearch className="absolute left-3 top-3 text-gray-400 text-xs" />
                        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Role or company..."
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
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">Recruitments ({filtered.length})</div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-gray-400">Loading recruitments…</div>
                ) : filtered.length === 0 ? (
                    <EmptyState icon={FaBriefcase} title="No recruitments found" sub="Post a staffing requirement to begin." />
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                <th className="px-4 py-3">Company</th>
                                <th className="px-4 py-3">Role</th>
                                <th className="px-4 py-3">Positions</th>
                                <th className="px-4 py-3">Package</th>
                                <th className="px-4 py-3">App Deadline</th>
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
                                        <div className="text-xs text-gray-400">{p.company?.location || p.jobLocation || ''}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-gray-800">{p.roleTitle}</div>
                                        <div className="text-xs text-gray-400">{p.category}{p.jobLocation ? ' · ' + p.jobLocation : ''}</div>
                                    </td>
                                    <td className="px-4 py-3">{p.positions ?? '—'}</td>
                                    <td className="px-4 py-3">{p.packageLPA ? `₹${p.packageLPA} LPA` : '—'}</td>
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
                            <h2 className="text-lg font-bold text-gray-800">{modal.mode === 'edit' ? 'Edit Recruitment' : 'Post Recruitment'}</h2>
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
                                    <label className={labelCls}>Role Title *</label>
                                    <input required value={form.roleTitle} onChange={e => setForm({ ...form, roleTitle: e.target.value })} placeholder="e.g. Software Engineer" className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Category</label>
                                    <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className={inputCls}>
                                        <option value="Placement">Placement</option>
                                        <option value="Internship">Internship</option>
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Job Location</label>
                                    <input value={form.jobLocation} onChange={e => setForm({ ...form, jobLocation: e.target.value })} placeholder="e.g. Ahmedabad" className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Positions</label>
                                    <input type="number" min="1" value={form.positions} onChange={e => setForm({ ...form, positions: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Package (LPA)</label>
                                    <input type="number" step="0.1" min="0" value={form.packageLPA} onChange={e => setForm({ ...form, packageLPA: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Application Deadline</label>
                                    <input type="date" value={form.applicationDeadline} onChange={e => setForm({ ...form, applicationDeadline: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Drive Date</label>
                                    <input type="date" value={form.driveDate} onChange={e => setForm({ ...form, driveDate: e.target.value })} className={inputCls} />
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
                                    {saving && <FaSpinner className="animate-spin" />} {modal.mode === 'edit' ? 'Save Changes' : 'Post Recruitment'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Recruitment;