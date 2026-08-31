import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaClipboardCheck, FaExclamationTriangle, FaSearch, FaTimes, FaCheckCircle } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { RESULTS_API } from './ExamShared';

const InternalMarks = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [data, setData] = useState({ records: [], stats: { total: 0, marked: 0, average: 0 } });
    const [loading, setLoading] = useState(true);

    const [department, setDepartment] = useState('');
    const [semester, setSemester] = useState('');
    const [division, setDivision] = useState('');
    const [subject, setSubject] = useState('');
    const [hasMarks, setHasMarks] = useState('');
    const [search, setSearch] = useState('');

    const [correctionFor, setCorrectionFor] = useState(null);
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [verifyingId, setVerifyingId] = useState(null);

    const departments = useMemo(() => [...new Set(data.records.map(r => r.department))].sort(), [data.records]);
    const divisions = useMemo(() => [...new Set(data.records.map(r => r.division))].sort(), [data.records]);
    const subjects = useMemo(() => [...new Set(data.records.map(r => r.subject))].sort(), [data.records]);

    const load = async () => {
        setLoading(true);
        const params = {};
        if (department) params.department = department;
        if (semester) params.semester = semester;
        if (division) params.division = division;
        if (subject) params.subject = subject;
        if (hasMarks) params.hasMarks = hasMarks;
        try {
            const res = await axios.get(`${RESULTS_API}/internal-marks`, { ...config, params });
            setData(res.data);
        } catch (err) {
            toast.error('Failed to load internal marks');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, [department, semester, division, subject, hasMarks]);

    const filtered = useMemo(() => {
        const term = search.toLowerCase();
        return (data.records || []).filter(r =>
            !term ||
            (r.student?.name || '').toString().toLowerCase().includes(term) ||
            (r.student?.rollNumber || '').toString().toLowerCase().includes(term) ||
            (r.subject || '').toLowerCase().includes(term)
        );
    }, [data.records, search]);

    const submitCorrection = async () => {
        if (!reason.trim()) { toast.error('Enter a correction reason'); return; }
        setSubmitting(true);
        try {
            await axios.post(`${RESULTS_API}/internal-marks/${correctionFor._id}/correction-request`, { reason }, config);
            toast.success('Correction request raised and notified to the department');
            setCorrectionFor(null);
            setReason('');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to raise correction request');
        } finally {
            setSubmitting(false);
        }
    };

    const verifyCorrection = async (id) => {
        setVerifyingId(id);
        try {
            const res = await axios.post(`${RESULTS_API}/internal-marks/${id}/correction-verify`, {}, config);
            toast.success(res.data.message);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Verification failed');
        } finally {
            setVerifyingId(null);
        }
    };

    const correctionPill = (r) => {
        const c = r.correctionStatus || 'none';
        const cfg = {
            none: { label: 'No correction', cls: 'bg-gray-100 text-gray-600' },
            requested: { label: 'Correction requested', cls: 'bg-amber-100 text-amber-700' },
            resubmitted: { label: 'Resubmitted for verify', cls: 'bg-blue-100 text-blue-700' },
            resolved: { label: 'Verified', cls: 'bg-emerald-100 text-emerald-700' },
        };
        const x = cfg[c] || cfg.none;
        return <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${x.cls}`}>{x.label}</span>;
    };

    const resetFilters = () => {
        setDepartment(''); setSemester(''); setDivision(''); setSubject(''); setHasMarks(''); setSearch('');
    };

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">Internal Marks & Mid-Sem Records</h1>
                <p className="text-sm text-gray-500">Monitor faculty-entered internal (mid-semester) marks. Examinees: {user?.name || ''}</p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                    { label: 'Total Records', value: data.stats.total, color: 'text-slate-700 bg-slate-50 border-slate-200' },
                    { label: 'Marked', value: data.stats.marked, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
                    { label: 'Pending Entry', value: data.stats.total - data.stats.marked, color: 'text-amber-700 bg-amber-50 border-amber-200' },
                    { label: 'Class Average', value: data.stats.average || '—', color: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
                ].map(card => (
                    <div key={card.label} className={`border rounded-xl p-4 ${card.color}`}>
                        <div className="text-xs font-semibold uppercase tracking-wide opacity-70">{card.label}</div>
                        <div className="text-3xl font-bold mt-1">{card.value}</div>
                    </div>
                ))}
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3 bg-white border rounded-xl p-4">
                <div className="flex items-center gap-2 border rounded-lg px-3 py-2 text-sm flex-1 min-w-[220px] bg-white">
                    <FaSearch className="text-gray-400" />
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search student / roll / subject" className="outline-none w-full" />
                </div>
                <select value={department} onChange={e => setDepartment(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
                    <option value="">All Departments</option>
                    {departments.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
                <select value={semester} onChange={e => setSemester(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
                    <option value="">All Semesters</option>
                    {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>Sem {s}</option>)}
                </select>
                <select value={division} onChange={e => setDivision(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
                    <option value="">All Divisions</option>
                    {divisions.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
                <select value={subject} onChange={e => setSubject(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
                    <option value="">All Subjects</option>
                    {subjects.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <select value={hasMarks} onChange={e => setHasMarks(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
                    <option value="">Marks Status</option>
                    <option value="true">Only marked</option>
                    <option value="false">Only unmarked</option>
                </select>
                <button onClick={resetFilters} className="px-3 py-2 text-sm font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg">Reset</button>
            </div>

            {/* Table */}
            {loading ? (
                <div className="flex justify-center py-16"><p className="text-sm text-gray-500">Loading internal marks…</p></div>
            ) : filtered.length === 0 ? (
                <div className="bg-white border rounded-xl p-10 text-center text-gray-500 text-sm">
                    No internal (mid-semester) mark records match the filters. Faculty enter internal marks through their module.
                </div>
            ) : (
                <div className="bg-white border rounded-xl overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b bg-gray-50 text-left text-xs font-bold uppercase tracking-wide text-gray-500">
                                <th className="px-4 py-3">Student</th>
                                <th className="px-4 py-3">Subject</th>
                                <th className="px-4 py-3">Class</th>
                                <th className="px-4 py-3">Internal (Mid-Sem)</th>
                                <th className="px-4 py-3">Exam Marks</th>
                                <th className="px-4 py-3">Lab Manual</th>
                                <th className="px-4 py-3">Correction</th>
                                <th className="px-4 py-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map(r => (
                                <tr key={r._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <span className="font-semibold text-gray-800">{r.student?.name || '—'}</span>
                                        <div className="text-xs text-gray-400">{r.student?.rollNumber || r.student?.enrollmentNumber || r.student?._id}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className="font-semibold text-gray-800">{r.subject}</span>
                                        <div className="text-xs text-gray-400">{r.department}</div>
                                    </td>
                                    <td className="px-4 py-3">{r.division} · Sem {r.semester}</td>
                                    <td className="px-4 py-3">
                                        {r.midSemMarks != null
                                            ? <span className={`font-bold ${r.midSemMarks >= 0 ? 'text-emerald-600' : ''}`}>{r.midSemMarks}<span className="text-xs text-gray-400"> / {r.midSemMaxMarks}</span></span>
                                            : <span className="text-xs text-gray-400">Not entered</span>}
                                    </td>
                                    <td className="px-4 py-3">
                                        {r.examMarks != null
                                            ? <span className="font-bold text-indigo-600">{r.examMarks}<span className="text-xs text-gray-400"> / {r.examMaxMarks}</span></span>
                                            : <span className="text-xs text-gray-400">Not entered</span>}
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${r.labManualStatus === 'Checked' ? 'bg-emerald-100 text-emerald-700' : r.labManualStatus === 'N/A' ? 'bg-gray-100 text-gray-600' : 'bg-amber-100 text-amber-700'}`}>
                                            {r.labManualStatus}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex flex-col items-start gap-1">
                                            {correctionPill(r)}
                                            {r.correctionReason && <span className="text-[10px] text-gray-400 max-w-[140px] truncate" title={r.correctionReason}>{r.correctionReason}</span>}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        {(r.correctionStatus || 'none') === 'resubmitted' && (
                                            <button onClick={() => verifyCorrection(r._id)} disabled={verifyingId === r._id} className="flex items-center gap-1 ml-auto text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg px-2.5 py-1.5 disabled:opacity-50">
                                                <FaCheckCircle /> {verifyingId === r._id ? 'Verifying…' : 'Verify & Adopt'}
                                            </button>
                                        )}
                                        {(r.correctionStatus || 'none') === 'requested' && (
                                            <span className="text-[10px] text-amber-700 font-semibold">Awaiting faculty resubmit</span>
                                        )}
                                        {!['requested', 'resubmitted'].includes(r.correctionStatus || 'none') && (
                                            <button onClick={() => { setCorrectionFor(r); setReason(''); }} className="flex items-center gap-1 ml-auto text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg px-2.5 py-1.5">
                                                <FaExclamationTriangle /> Correction Request
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Correction modal */}
            {correctionFor && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
                    <div className="bg-white rounded-xl shadow-2xl w-[440px] p-6">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="text-base font-bold text-gray-800 flex items-center gap-2"><FaClipboardCheck className="text-amber-600" /> Internal Marks Correction</h3>
                            <button onClick={() => setCorrectionFor(null)} className="text-gray-400 hover:text-gray-600"><FaTimes /></button>
                        </div>
                        <p className="text-sm text-gray-600 mb-4">
                            <b>{correctionFor.student?.name || 'Student'}</b> — {correctionFor.subject} ({correctionFor.division}, Sem {correctionFor.semester}).
                            Current internal mark: <b>{correctionFor.midSemMarks ?? 'Not entered'}</b> / {correctionFor.midSemMaxMarks}.
                            This request is notified to the department (faculty, HOD / Dean) for verification.
                        </p>
                        <label className="text-xs font-semibold text-gray-600">Reason for correction
                            <textarea value={reason} onChange={e => setReason(e.target.value)} rows="3" placeholder="e.g. Marks were mis-entered for Q4…" className="mt-1 w-full border rounded-lg p-2 text-sm" />
                        </label>
                        <div className="flex justify-end gap-2 mt-4">
                            <button onClick={() => setCorrectionFor(null)} className="px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg">Cancel</button>
                            <button onClick={submitCorrection} disabled={submitting} className="px-4 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg disabled:opacity-50">
                                {submitting ? 'Raising…' : 'Raise Correction Request'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default InternalMarks;