import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaSearch, FaSpinner, FaClipboardCheck, FaUserGraduate, FaBuilding, FaBalanceScale
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    PLACEMENT_API, CRITERIA_MODES, StatusPill, useAuthConfig,
    StatCard, inputCls, labelCls, btnPrimary, btnGhost, EmptyState
} from './PlacementShared';

const Eligibility = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [students, setStudents] = useState([]);
    const [postings, setPostings] = useState([]);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [criteria, setCriteria] = useState({ minCGPA: 0, minPercentage: 0, maxBacklogs: 99, mode: 'all' });
    const [results, setResults] = useState(null);

    const loadPostings = useCallback(async () => {
        try {
            const [rec, int] = await Promise.all([
                axios.get(`${PLACEMENT_API}/recruitments`, config),
                axios.get(`${PLACEMENT_API}/internships`, config)
            ]);
            setPostings([
                ...(Array.isArray(rec.data) ? rec.data.map(r => ({ _id: r._id, label: `${r.company?.name || ''} — ${r.roleTitle} (Recruitment)`, criteria: r.eligibilityCriteria })) : []),
                ...(Array.isArray(int.data) ? int.data.map(i => ({ _id: i._id, label: `${i.company?.name || ''} — ${i.internTitle} (Internship)`, criteria: i.eligibilityCriteria })) : [])
            ]);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load postings');
        }
    }, [config]);

    useEffect(() => { loadPostings(); }, [loadPostings]);

    const runSearch = async () => {
        setLoading(true);
        setResults(null);
        try {
            const res = await axios.get(`${PLACEMENT_API}/eligibility/students`, { ...config, params: { search: search } });
            const list = Array.isArray(res.data) ? res.data : [];
            setStudents(list);
            if (list.length > 0) {
                const evalRes = await axios.post(`${PLACEMENT_API}/eligibility/evaluate`, { studentIds: list.map(s => s._id), criteria }, config);
                setResults(evalRes.data);
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to evaluate eligibility');
        } finally {
            setLoading(false);
        }
    };

    const reEvaluate = async () => {
        if (students.length === 0) {
            toast.error('Search for students first');
            return;
        }
        setLoading(true);
        try {
            const evalRes = await axios.post(`${PLACEMENT_API}/eligibility/evaluate`, { studentIds: students.map(s => s._id), criteria }, config);
            setResults(evalRes.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to evaluate eligibility');
        } finally {
            setLoading(false);
        }
    };

    const loadPostingCriteria = (id) => {
        const posting = postings.find(p => p._id === id);
        if (!posting || !posting.criteria) return;
        setCriteria({
            minCGPA: posting.criteria.minCGPA ?? 0,
            minPercentage: posting.criteria.minPercentage ?? 0,
            maxBacklogs: posting.criteria.maxBacklogs ?? 99,
            mode: posting.criteria.mode || 'all'
        });
        toast.info(`Criteria loaded from ${posting.label}`);
    };

    const eligibleCount = results ? results.filter(r => r.eligibility?.eligible).length : 0;

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Eligibility Checker</h1>
                    <p className="text-sm text-gray-500">Evaluate student eligibility against placement criteria ({user?.name || ''})</p>
                </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Students Checked" value={students.length} icon={<FaUserGraduate />} />
                <StatCard label="Eligible" value={eligibleCount} icon={<FaClipboardCheck />} tone="bg-emerald-50 text-emerald-600" />
                <StatCard label="Not Eligible" value={results ? results.length - eligibleCount : 0} icon={<FaBalanceScale />} tone="bg-rose-50 text-rose-600" />
                <StatCard label="Criteria" value={criteria.mode} icon={<FaBuilding />} tone="bg-amber-50 text-amber-600" />
            </div>

            <div className="bg-white border rounded-xl p-4 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                    <div>
                        <label className={labelCls}>Search students (name / enrollment no / roll / department)</label>
                        <div className="relative mt-1">
                            <FaSearch className="absolute left-3 top-3 text-gray-400 text-xs" />
                            <input value={search} onChange={e => setSearch(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && runSearch()}
                                placeholder="e.g. Arjun, 20261050010, CSE..." className={`${inputCls} pl-8`} />
                        </div>
                    </div>
                    <div>
                        <label className={labelCls}>Load criteria from a posting</label>
                        <select onChange={e => e.target.value && loadPostingCriteria(e.target.value)} className={inputCls}>
                            <option value="">Select recruitment / internship...</option>
                            {postings.map(p => <option key={p._id} value={p._id}>{p.label}</option>)}
                        </select>
                    </div>
                </div>

                <div className="bg-gray-50 rounded-lg p-4 border">
                    <div className="text-xs font-bold text-gray-500 uppercase mb-3">Eligibility Criteria</div>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                        <div><label className={labelCls}>Min CGPA</label><input type="number" step="0.1" min="0" max="10" value={criteria.minCGPA} onChange={e => setCriteria({ ...criteria, minCGPA: e.target.value })} className={inputCls} /></div>
                        <div><label className={labelCls}>Min Percentage</label><input type="number" step="0.1" min="0" max="100" value={criteria.minPercentage} onChange={e => setCriteria({ ...criteria, minPercentage: e.target.value })} className={inputCls} /></div>
                        <div><label className={labelCls}>Max Backlogs</label><input type="number" min="0" value={criteria.maxBacklogs} onChange={e => setCriteria({ ...criteria, maxBacklogs: e.target.value })} className={inputCls} /></div>
                        <div>
                            <label className={labelCls}>Mode</label>
                            <select value={criteria.mode} onChange={e => setCriteria({ ...criteria, mode: e.target.value })} className={inputCls}>
                                {CRITERIA_MODES.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                            </select>
                        </div>
                    </div>
                </div>

                <div className="flex justify-end gap-3">
                    <button onClick={runSearch} className={btnGhost}>Search</button>
                    <button onClick={reEvaluate} disabled={loading} className={btnPrimary}>
                        {loading && <FaSpinner className="animate-spin" />} Evaluate Eligibility
                    </button>
                </div>
            </div>

            <div className="bg-white border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">
                    Results ({results ? `${eligibleCount} eligible of ${results.length}` : 'no evaluation yet'})
                </div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-gray-400">Evaluating students…</div>
                ) : !results ? (
                    <EmptyState icon={FaClipboardCheck} title="No evaluation yet" sub="Search for students and run an eligibility evaluation." />
                ) : results.length === 0 ? (
                    <EmptyState icon={FaUserGraduate} title="No students matched" sub="Try a different search term." />
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                <th className="px-4 py-3">Student</th>
                                <th className="px-4 py-3">Department</th>
                                <th className="px-4 py-3">CGPA</th>
                                <th className="px-4 py-3">%</th>
                                <th className="px-4 py-3">Backlogs</th>
                                <th className="px-4 py-3">Verdict</th>
                                <th className="px-4 py-3">Reasons</th>
                            </tr>
                        </thead>
                        <tbody>
                            {results.map(r => (
                                <tr key={r._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-gray-800">{r.name}</div>
                                        <div className="text-xs text-gray-400">{r.enrollmentNo || r.rollNumber || ''}</div>
                                    </td>
                                    <td className="px-4 py-3">{r.department || '—'}</td>
                                    <td className="px-4 py-3">{r.performance?.cgpa ?? '—'}</td>
                                    <td className="px-4 py-3">{r.performance?.percentage != null ? `${r.performance.percentage}%` : '—'}</td>
                                    <td className="px-4 py-3">{r.performance?.backlogs ?? '—'}</td>
                                    <td className="px-4 py-3"><StatusPill status={r.eligibility?.eligible ? 'Eligible' : 'Rejected'} /></td>
                                    <td className="px-4 py-3">
                                        <ul className="text-xs text-gray-600 list-disc list-inside">
                                            {(r.eligibility?.reasons || []).map((msg, i) => <li key={i}>{msg}</li>)}
                                        </ul>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
};

export default Eligibility;