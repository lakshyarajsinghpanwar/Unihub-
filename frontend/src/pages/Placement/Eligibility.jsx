import { useEffect, useState, useCallback, useMemo } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaSearch, FaSpinner, FaClipboardCheck, FaUserGraduate, FaBuilding, FaBalanceScale,
    FaCheckCircle, FaTimesCircle, FaInfoCircle, FaEdit, FaRedo
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    PLACEMENT_API, CRITERIA_MODES, StatusPill, useAuthConfig,
    StatCard, inputCls, labelCls, btnPrimary, btnGhost, EmptyState
} from './PlacementShared';

const defaultCriteria = { minCGPA: 0, minPercentage: 0, maxBacklogs: 99, mode: 'all' };

const Eligibility = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [students, setStudents] = useState([]);
    const [postings, setPostings] = useState([]);
    const [selectedPostingId, setSelectedPostingId] = useState('');
    const [postingSourceLabel, setPostingSourceLabel] = useState('');
    const [isCustomEditing, setIsCustomEditing] = useState(false);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [criteria, setCriteria] = useState(defaultCriteria);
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

    const runSearchAndEvaluate = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${PLACEMENT_API}/eligibility/students`, { ...config, params: { search } });
            const list = Array.isArray(res.data) ? res.data : [];
            setStudents(list);
            if (list.length > 0) {
                const evalRes = await axios.post(`${PLACEMENT_API}/eligibility/evaluate`, {
                    studentIds: list.map(s => s._id),
                    criteria: {
                        minCGPA: Number(criteria.minCGPA) || 0,
                        minPercentage: Number(criteria.minPercentage) || 0,
                        maxBacklogs: criteria.maxBacklogs === '' ? 99 : Number(criteria.maxBacklogs),
                        mode: criteria.mode || 'all'
                    }
                }, config);
                setResults(evalRes.data);
            } else {
                setResults([]);
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to evaluate student eligibility');
        } finally {
            setLoading(false);
        }
    };

    const reEvaluate = async () => {
        if (students.length === 0) {
            toast.info('Search for students or enter search term to evaluate');
            runSearchAndEvaluate();
            return;
        }
        setLoading(true);
        try {
            const evalRes = await axios.post(`${PLACEMENT_API}/eligibility/evaluate`, {
                studentIds: students.map(s => s._id),
                criteria: {
                    minCGPA: Number(criteria.minCGPA) || 0,
                    minPercentage: Number(criteria.minPercentage) || 0,
                    maxBacklogs: criteria.maxBacklogs === '' ? 99 : Number(criteria.maxBacklogs),
                    mode: criteria.mode || 'all'
                }
            }, config);
            setResults(evalRes.data);
            toast.success('Eligibility re-evaluated');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to evaluate eligibility');
        } finally {
            setLoading(false);
        }
    };

    const loadPostingCriteria = (id) => {
        setSelectedPostingId(id);
        if (!id) {
            setPostingSourceLabel('');
            setIsCustomEditing(true);
            return;
        }
        const posting = postings.find(p => p._id === id);
        if (!posting || !posting.criteria) return;
        setCriteria({
            minCGPA: posting.criteria.minCGPA ?? 0,
            minPercentage: posting.criteria.minPercentage ?? 0,
            maxBacklogs: posting.criteria.maxBacklogs ?? 99,
            mode: posting.criteria.mode || 'all'
        });
        setPostingSourceLabel(posting.label);
        setIsCustomEditing(false);
        toast.info(`Eligibility criteria loaded from ${posting.label}`);
    };

    const clearPostingInheritance = () => {
        setSelectedPostingId('');
        setPostingSourceLabel('');
        setIsCustomEditing(true);
    };

    const eligibleCount = useMemo(() => {
        return results ? results.filter(r => r.eligibility?.eligible).length : 0;
    }, [results]);

    const criteriaSummary = useMemo(() => {
        const parts = [];
        if (Number(criteria.minCGPA) > 0) parts.push(`CGPA ≥ ${criteria.minCGPA}`);
        if (Number(criteria.minPercentage) > 0) parts.push(`% ≥ ${criteria.minPercentage}%`);
        if (Number(criteria.maxBacklogs) < 99) parts.push(`Backlogs ≤ ${criteria.maxBacklogs}`);
        const modeLabel = criteria.mode === 'all' ? 'All' : criteria.mode === 'any-one' ? 'Any 1' : 'Any 2';
        parts.push(modeLabel);
        return parts.join(' · ');
    }, [criteria]);

    return (
        <div className="p-6 space-y-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Eligibility Checker</h1>
                    <p className="text-xs text-slate-500 mt-0.5">Evaluate student eligibility against real academic records ({user?.name || 'Placement Officer'})</p>
                </div>
            </div>

            {/* Metric Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Students Checked" value={students.length} icon={<FaUserGraduate />} />
                <StatCard label="Eligible" value={eligibleCount} icon={<FaClipboardCheck />} tone="bg-emerald-50 text-emerald-700 border-emerald-200" />
                <StatCard label="Not Eligible" value={results ? results.length - eligibleCount : 0} icon={<FaBalanceScale />} tone="bg-rose-50 text-rose-700 border-rose-200" />
                <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-2xs flex flex-col justify-between min-h-[88px]">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Criteria</span>
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center text-sm border bg-amber-50 text-amber-700 border-amber-200">
                            <FaBuilding />
                        </div>
                    </div>
                    <div className="text-xs font-bold text-slate-800 tracking-tight mt-1 truncate" title={criteriaSummary}>
                        {criteriaSummary}
                    </div>
                </div>
            </div>

            {/* Evaluation Setup Toolbar */}
            <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-2xs space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                    <div className="md:col-span-6">
                        <label className={labelCls}>Search students (Name / Enrollment No. / Department)</label>
                        <div className="relative mt-1">
                            <FaSearch className="absolute left-3 top-2.5 text-slate-400 text-xs" />
                            <input
                                type="text"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && runSearchAndEvaluate()}
                                placeholder="Search by name, enrollment no, e.g. 20261050001, CSE..."
                                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                        </div>
                    </div>
                    <div className="md:col-span-6">
                        <label className={labelCls}>Load criteria from corporate posting</label>
                        <select
                            value={selectedPostingId}
                            onChange={e => loadPostingCriteria(e.target.value)}
                            className="mt-1 w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-700"
                        >
                            <option value="">Select recruitment or internship drive...</option>
                            {postings.map(p => <option key={p._id} value={p._id}>{p.label}</option>)}
                        </select>
                    </div>
                </div>

                {/* Criteria Configuration Panel */}
                <div className="bg-slate-50/80 border border-slate-200 rounded-lg p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">Evaluation Rules</span>
                            {postingSourceLabel ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                    <FaInfoCircle className="text-2xs" /> Inherited: {postingSourceLabel}
                                </span>
                            ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                    Custom Criteria
                                </span>
                            )}
                        </div>
                        {postingSourceLabel && !isCustomEditing && (
                            <button
                                type="button"
                                onClick={() => setIsCustomEditing(true)}
                                className="text-[11px] text-blue-700 hover:underline font-semibold flex items-center gap-1"
                            >
                                <FaEdit className="text-2xs" /> Customize values
                            </button>
                        )}
                        {postingSourceLabel && isCustomEditing && (
                            <button
                                type="button"
                                onClick={clearPostingInheritance}
                                className="text-[11px] text-slate-500 hover:underline font-semibold"
                            >
                                Clear inheritance
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                        <div>
                            <label className={labelCls}>Min CGPA (0 - 10)</label>
                            <input
                                type="number"
                                step="0.1"
                                min="0"
                                max="10"
                                disabled={Boolean(postingSourceLabel && !isCustomEditing)}
                                value={criteria.minCGPA}
                                onChange={e => setCriteria({ ...criteria, minCGPA: e.target.value })}
                                className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-500`}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Min Percentage (0 - 100)</label>
                            <input
                                type="number"
                                step="0.1"
                                min="0"
                                max="100"
                                disabled={Boolean(postingSourceLabel && !isCustomEditing)}
                                value={criteria.minPercentage}
                                onChange={e => setCriteria({ ...criteria, minPercentage: e.target.value })}
                                className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-500`}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Max Allowed Backlogs</label>
                            <input
                                type="number"
                                min="0"
                                max="99"
                                disabled={Boolean(postingSourceLabel && !isCustomEditing)}
                                value={criteria.maxBacklogs}
                                onChange={e => setCriteria({ ...criteria, maxBacklogs: e.target.value })}
                                className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-500`}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Criteria Combination</label>
                            <select
                                disabled={Boolean(postingSourceLabel && !isCustomEditing)}
                                value={criteria.mode}
                                onChange={e => setCriteria({ ...criteria, mode: e.target.value })}
                                className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-500`}
                            >
                                {CRITERIA_MODES.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                            </select>
                        </div>
                    </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="text-[11px] text-slate-400">
                        {results ? `${results.length} student(s) evaluated against active criteria` : 'Search students to evaluate their live academic performance'}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={runSearchAndEvaluate}
                            disabled={loading}
                            className={btnPrimary}
                        >
                            {loading ? <FaSpinner className="animate-spin text-xs" /> : <FaSearch className="text-xs" />}
                            Search &amp; Evaluate
                        </button>
                        {results && (
                            <button
                                type="button"
                                onClick={reEvaluate}
                                disabled={loading}
                                className={btnGhost}
                            >
                                <FaRedo className={`text-xs ${loading ? 'animate-spin' : ''}`} /> Re-evaluate
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Results Table */}
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
                    <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                        Evaluation Results {results ? `(${eligibleCount} Eligible · ${results.length - eligibleCount} Ineligible)` : ''}
                    </span>
                    <span className="text-[11px] text-slate-400 font-medium">Derived from university grading records</span>
                </div>

                {loading ? (
                    <div className="px-4 py-12 text-center text-slate-400 flex items-center justify-center gap-2">
                        <FaSpinner className="animate-spin text-sm" /> Computing candidate results…
                    </div>
                ) : !results ? (
                    <EmptyState
                        icon={FaClipboardCheck}
                        title="No candidate evaluation performed yet"
                        sub="Search for students above or click 'Search & Evaluate' to check academic records."
                    />
                ) : results.length === 0 ? (
                    <EmptyState
                        icon={FaUserGraduate}
                        title="No students matched the search query"
                        sub="Try adjusting your student search keywords or clearing the search box."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                            <thead className="text-[11px] text-slate-500 uppercase bg-slate-50/80 border-b border-slate-200 font-bold">
                                <tr>
                                    <th className="px-4 py-3">Student</th>
                                    <th className="px-4 py-3">Enrollment No.</th>
                                    <th className="px-4 py-3">Department</th>
                                    <th className="px-4 py-3 text-center">CGPA</th>
                                    <th className="px-4 py-3 text-center">Percentage</th>
                                    <th className="px-4 py-3 text-center">Backlogs</th>
                                    <th className="px-4 py-3 text-center">Verdict</th>
                                    <th className="px-4 py-3">Evaluation Remarks</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {results.map(r => {
                                    const isEligible = r.eligibility?.eligible;
                                    const reasons = r.eligibility?.reasons || [];
                                    return (
                                        <tr key={r._id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="px-4 py-3">
                                                <div className="font-semibold text-slate-800">{r.name}</div>
                                                <div className="text-[11px] text-slate-400">{r.course || 'Undergraduate'}</div>
                                            </td>
                                            <td className="px-4 py-3 font-mono text-slate-700">{r.enrollmentNo || r.rollNumber || '—'}</td>
                                            <td className="px-4 py-3 text-slate-600">{r.department || '—'}</td>
                                            <td className="px-4 py-3 text-center font-bold text-slate-800">
                                                {r.performance?.cgpa != null ? r.performance.cgpa : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-center text-slate-700">
                                                {r.performance?.percentage != null ? `${r.performance.percentage}%` : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                                    r.performance?.backlogs === 0
                                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                        : r.performance?.backlogs > 0
                                                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                                            : 'bg-slate-100 text-slate-600'
                                                }`}>
                                                    {r.performance?.backlogs != null ? r.performance.backlogs : '—'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                {isEligible ? (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                        <FaCheckCircle className="text-2xs" /> Eligible
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                                        <FaTimesCircle className="text-2xs" /> Not Eligible
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 max-w-sm">
                                                {reasons.length === 0 ? (
                                                    <span className="text-emerald-700 text-[11px] font-medium">Satisfies all requirements</span>
                                                ) : (
                                                    <ul className="text-[11px] text-slate-600 space-y-0.5 list-disc list-inside">
                                                        {reasons.map((msg, i) => (
                                                            <li key={i} className="text-rose-700">{msg}</li>
                                                        ))}
                                                    </ul>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Eligibility;