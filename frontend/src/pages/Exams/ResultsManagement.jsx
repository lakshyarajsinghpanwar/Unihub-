import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaGraduationCap, FaPlus, FaCheck, FaLock, FaUnlock, FaPaperPlane, FaTimes, FaPenAlt, FaSearch, FaArchive } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { RESULTS_API, EXAMS_API, resultStatusConfig, StatusPill, formatDate, gradeColor } from './ExamShared';

const emptyScope = { academicYear: '', semester: '', department: '', division: '', subject: '', subjectCode: '' };

const ResultsManagement = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [departments, setDepartments] = useState([]);
    const [divisions, setDivisions] = useState([]);
    const [academicYears, setAcademicYears] = useState([]);
    const [subjectsCache, setSubjectsCache] = useState([]);

    const [scope, setScope] = useState(emptyScope);
    const [preparing, setPreparing] = useState(false);
    const [prepareMsg, setPrepareMsg] = useState('');

    const [marksScope, setMarksScope] = useState(emptyScope);
    const [candidates, setCandidates] = useState([]);
    const [marksMap, setMarksMap] = useState({});
    const [marksExamMax, setMarksExamMax] = useState(100);
    const [loadingCandidates, setLoadingCandidates] = useState(false);
    const [savingMarks, setSavingMarks] = useState(false);

    const [sheets, setSheets] = useState([]);
    const [byStatus, setByStatus] = useState({});
    const [statusFilter, setStatusFilter] = useState('');
    const [selected, setSelected] = useState(null);
    const [detail, setDetail] = useState(null);
    const [loadingSheets, setLoadingSheets] = useState(true);
    const [loadingDetail, setLoadingDetail] = useState(false);

    const loadDropdowns = async () => {
        try {
            const [deptRes, divRes, yrRes] = await Promise.all([
                axios.get(`${EXAMS_API}/dropdowns/departments`, config),
                axios.get(`${EXAMS_API}/dropdowns/divisions`, config),
                axios.get('http://localhost:5001/api/calendar/years', config),
            ]);
            setDepartments(deptRes.data || []);
            setDivisions(divRes.data || []);
            const years = yrRes.data?.data || yrRes.data || [];
            setAcademicYears(years);
            const defYear = years.find(y => y.isActive)?.label || years[0]?.label || '2026-2027';
            setScope(s => ({ ...s, academicYear: defYear, department: (deptRes.data || [])[0] || 'Computer Science & Engineering' }));
            setMarksScope(s => ({ ...s, academicYear: defYear, department: (deptRes.data || [])[0] || 'Computer Science & Engineering' }));
        } catch (e) { /* optional */ }
    };

    const loadSheets = async () => {
        setLoadingSheets(true);
        const params = {};
        if (statusFilter) params.status = statusFilter;
        try {
            const res = await axios.get(`${RESULTS_API}`, { ...config, params });
            setSheets(res.data.results);
            setByStatus(res.data.byStatus);
        } catch (err) {
            toast.error('Failed to load result sheets');
        } finally {
            setLoadingSheets(false);
        }
    };

    useEffect(() => {
        loadDropdowns();
        loadSheets();
    }, []);

    useEffect(() => {
        loadSheets();
    }, [statusFilter]);

    const loadSubjects = async (dept, sem, div) => {
        if (!dept || !sem) return;
        try {
            const res = await axios.get(`${EXAMS_API}/dropdowns/subjects`, { ...config, params: { department: dept, semester: sem, division: div || undefined } });
            setSubjectsCache(Array.isArray(res.data) ? res.data : []);
        } catch (e) { /* optional */ }
    };

    const loadDivisionsFor = async (dept, sem, yr) => {
        try {
            const res = await axios.get(`${EXAMS_API}/dropdowns/divisions`, { ...config, params: { department: dept, semester: sem, academicYear: yr || undefined } });
            if (Array.isArray(res.data)) setDivisions(res.data);
        } catch (e) { /* optional */ }
    };

    const handleScopeChange = (name, value) => {
        setScope(s => {
            const next = { ...s, [name]: value };
            if (name === 'subject') {
                const match = subjectsCache.find(x => x.subject.toLowerCase() === value.toLowerCase());
                if (match) next.subjectCode = match.subjectCode || next.subjectCode;
            }
            if (name === 'semester') {
                loadSubjects(next.department, value);
                loadDivisionsFor(next.department, value, next.academicYear);
            }
            if (name === 'department') {
                loadSubjects(value, next.semester);
                loadDivisionsFor(value, next.semester, next.academicYear);
            }
            return next;
        });
    };

    const prepare = async () => {
        if (!scope.academicYear || !scope.semester || !scope.department || !scope.division || !scope.subject) {
            toast.error('Select academic year, semester, department, division and subject');
            return;
        }
        setPreparing(true);
        setPrepareMsg('');
        try {
            const res = await axios.post(RESULTS_API, scope, config);
            toast.success('Result sheet prepared');
            setPrepareMsg(`Prepared for ${res.data.entries.length} student(s).`);
            loadSheets();
            await openDetail(res.data._id);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to prepare result sheet');
        } finally {
            setPreparing(false);
        }
    };

    // ── Exam marks entry ──
    const loadCandidateMarks = async () => {
        if (!marksScope.department || !marksScope.division || !marksScope.semester) {
            toast.error('Select department, division and semester for exam marks entry');
            return;
        }
        setLoadingCandidates(true);
        try {
            const res = await axios.get(`${RESULTS_API}/candidates`, { ...config, params: { department: marksScope.department, division: marksScope.division, semester: marksScope.semester } });
            setCandidates(res.data);
            const map = {};
            res.data.forEach((s, i) => { map[s._id] = { marks: '', seat: i + 1 }; });
            setMarksMap(map);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load candidates');
        } finally {
            setLoadingCandidates(false);
        }
    };

    const saveExamMarks = async () => {
        if (!marksScope.department || !marksScope.division || !marksScope.semester || !marksScope.subject) {
            toast.error('Subject, department, division and semester are required for exam marks');
            return;
        }
        const entries = Object.entries(marksMap)
            .filter(([, v]) => v.marks !== '' && v.marks != null)
            .map(([studentId, v]) => ({ studentId, examMarks: Number(v.marks) }));
        if (entries.length === 0) { toast.error('Enter marks for at least one student'); return; }
        for (const e of entries) {
            if (Number(e.examMarks) < 0 || Number(e.examMarks) > Number(marksExamMax)) {
                toast.error('Marks must be between 0 and exam max marks'); return;
            }
        }
        setSavingMarks(true);
        try {
            const res = await axios.post(`${RESULTS_API}/exam-marks`, {
                ...marksScope, academicYear: marksScope.academicYear || '2026-2027', examMaxMarks: Number(marksExamMax), entries,
            }, config);
            toast.success(res.data.message);
            loadSheets();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save exam marks');
        } finally {
            setSavingMarks(false);
        }
    };

    // ── Result lifecycle actions ──
    const openDetail = async (id) => {
        setSelected(id);
        setLoadingDetail(true);
        try {
            const res = await axios.get(`${RESULTS_API}/${id}`, config);
            setDetail(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load result detail');
        } finally {
            setLoadingDetail(false);
        }
    };

    const lifecycleAction = async (id, action) => {
        const labels = { review: 'moved to review', finalize: 'finalized', publish: 'published', unfinalize: 'reopened', archive: 'archived' };
        try {
            const res = await axios.post(`${RESULTS_API}/${id}/${action}`, {}, config);
            toast.success(`Result ${labels[action]}`);
            await openDetail(id);
            loadSheets();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
    };

    const summaryCount = (status) => (byStatus[status] || 0);

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">Results Management</h1>
                <p className="text-sm text-gray-500">Prepare, review and finalise class result sheets from real internal & exam marks for {user?.name || ''}</p>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
                {/* Prepare sheet */}
                <div className="bg-white border rounded-xl p-5">
                    <h3 className="font-bold text-gray-800 text-sm mb-3 flex items-center gap-2"><FaGraduationCap className="text-indigo-600" /> Prepare Result Sheet</h3>
                    <div className="grid grid-cols-2 gap-3">
                        <label className="text-xs font-semibold text-gray-600">Academic Year
                            <select name="academicYear" value={scope.academicYear} onChange={e => handleScopeChange('academicYear', e.target.value)} className="mt-1 w-full border rounded-lg p-2 text-sm">
                                {AcademicYearOptions(academicYears)}
                            </select>
                        </label>
                        <label className="text-xs font-semibold text-gray-600">Semester
                            <select value={scope.semester} onChange={e => handleScopeChange('semester', e.target.value)} className="mt-1 w-full border rounded-lg p-2 text-sm">
                                <option value="">Semester</option>
                                {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>Sem {s}</option>)}
                            </select>
                        </label>
                        <label className="text-xs font-semibold text-gray-600">Department
                            <select value={scope.department} onChange={e => handleScopeChange('department', e.target.value)} className="mt-1 w-full border rounded-lg p-2 text-sm">
                                {departments.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                        </label>
                        <label className="text-xs font-semibold text-gray-600">Division
                            <select value={scope.division} onChange={e => handleScopeChange('division', e.target.value)} className="mt-1 w-full border rounded-lg p-2 text-sm">
                                <option value="">Division</option>
                                {divisions.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                        </label>
                        <label className="col-span-1 text-xs font-semibold text-gray-600">Subject
                            <input list="result-subjects" value={scope.subject} onChange={e => handleScopeChange('subject', e.target.value)} placeholder="Pick an allocated subject" className="mt-1 w-full border rounded-lg p-2 text-sm" />
                            <datalist id="result-subjects">
                                {subjectsCache.map(s => <option key={s.subjectCode || s.subject} value={s.subject}>{s.subjectCode} · {s.subjectType}</option>)}
                            </datalist>
                        </label>
                        <label className="col-span-1 text-xs font-semibold text-gray-600">Subject Code
                            <input value={scope.subjectCode} onChange={e => handleScopeChange('subjectCode', e.target.value)} placeholder="auto-filled" className="mt-1 w-full border rounded-lg p-2 text-sm" />
                        </label>
                    </div>
                    <button onClick={prepare} disabled={preparing} className="mt-4 flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-50">
                        <FaPlus /> {preparing ? 'Preparing…' : 'Prepare Sheet'}
                    </button>
                    {prepareMsg && <p className="mt-2 text-xs font-semibold text-emerald-600">{prepareMsg}</p>}
                    <p className="mt-3 text-[11px] text-gray-400">Prepares instantly from live AcademicRecords (internal mid-sem + exam marks). Re-prepare after marks change. Only non-published sheets can be re-prepared.</p>
                </div>

                {/* Exam marks entry */}
                <div className="bg-white border rounded-xl p-5">
                    <h3 className="font-bold text-gray-800 text-sm mb-3 flex items-center gap-2"><FaPenAlt className="text-sky-600" /> Enter / Edit Exam Marks</h3>
                    <p className="text-[11px] text-gray-400 mb-3">Record end-term exam marks for a class (Faculty or Examination Officer). Internal mid-sem marks come from faculty mid-sem entry.</p>
                    <div className="grid grid-cols-2 gap-3">
                        <label className="text-xs font-semibold text-gray-600">Department
                            <select value={marksScope.department} onChange={e => setMarksScope(s => ({ ...s, department: e.target.value }))} className="mt-1 w-full border rounded-lg p-2 text-sm">
                                {departments.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                        </label>
                        <label className="text-xs font-semibold text-gray-600">Semester
                            <select value={marksScope.semester} onChange={e => setMarksScope(s => ({ ...s, semester: e.target.value }))} className="mt-1 w-full border rounded-lg p-2 text-sm">
                                <option value="">Semester</option>
                                {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>Sem {s}</option>)}
                            </select>
                        </label>
                        <label className="text-xs font-semibold text-gray-600">Division
                            <select value={marksScope.division} onChange={e => setMarksScope(s => ({ ...s, division: e.target.value }))} className="mt-1 w-full border rounded-lg p-2 text-sm">
                                <option value="">Division</option>
                                {divisions.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                        </label>
                        <label className="text-xs font-semibold text-gray-600">Subject
                            <input value={marksScope.subject} onChange={e => setMarksScope(s => ({ ...s, subject: e.target.value }))} placeholder="Subject name" className="mt-1 w-full border rounded-lg p-2 text-sm" />
                        </label>
                        <label className="col-span-2 text-xs font-semibold text-gray-600">Exam Max Marks
                            <input type="number" value={marksExamMax} onChange={e => setMarksExamMax(e.target.value)} className="mt-1 w-40 border rounded-lg p-2 text-sm" />
                        </label>
                    </div>
                    <button onClick={loadCandidateMarks} disabled={loadingCandidates} className="mt-4 px-4 py-2 text-sm font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg disabled:opacity-50">
                        <FaSearch className="inline mr-1" /> {loadingCandidates ? 'Loading…' : 'Load Class Roster'}
                    </button>
                    {candidates.length > 0 && (
                        <>
                            <div className="mt-3 max-h-64 overflow-y-auto border rounded-lg divide-y">
                                {candidates.map(s => (
                                    <div key={s._id} className="flex items-center justify-between px-3 py-2 text-sm">
                                        <span className="text-gray-700">{s.name} <span className="text-xs text-gray-400">{s.rollNumber || s.enrollmentNumber}</span></span>
                                        <input type="number" min="0" max={marksExamMax} value={marksMap[s._id]?.marks ?? ''}
                                            onChange={e => setMarksMap(m => ({ ...m, [s._id]: { marks: e.target.value } }))}
                                            placeholder="—" className="w-24 border rounded-lg px-2 py-1 text-sm text-right" />
                                    </div>
                                ))}
                            </div>
                            <button onClick={saveExamMarks} disabled={savingMarks} className="mt-3 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg disabled:opacity-50">
                                {savingMarks ? 'Saving…' : `Save Exam Marks (${Object.values(marksMap).filter(v => v.marks !== '' && v.marks != null).length})`}
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Result sheets */}
            <div className="bg-white border rounded-xl overflow-hidden">
                <div className="flex flex-wrap items-center justify-between px-4 py-3 border-b bg-gray-50">
                    <h3 className="font-bold text-gray-800 text-sm">Result Sheets ({sheets.length})</h3>
                    <div className="flex flex-wrap gap-1.5">
                        {Object.entries(resultStatusConfig).map(([key, cfg]) => (
                            <button key={key} onClick={() => setStatusFilter(statusFilter === key ? '' : key)}
                                className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${statusFilter === key ? 'bg-indigo-600 text-white border-indigo-600' : cfg.bg}`}>
                                {cfg.label} {summaryCount(key) > 0 && <span className="ml-0.5">({summaryCount(key)})</span>}
                            </button>
                        ))}
                    </div>
                </div>
                {loadingSheets ? (
                    <div className="p-8 text-center text-sm text-gray-500">Loading result sheets…</div>
                ) : sheets.length === 0 ? (
                    <div className="p-8 text-center text-sm text-gray-500">No result sheets yet. Prepare a sheet above to start the results workflow.</div>
                ) : (
                    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3 p-4">
                        {sheets.map(s => (
                            <button key={s._id} onClick={() => openDetail(s._id)}
                                className={`text-left border rounded-xl p-4 transition ${selected === s._id ? 'bg-indigo-50 border-indigo-300' : 'bg-white hover:bg-gray-50 border-gray-200'}`}>
                                <div className="flex items-center justify-between">
                                    <StatusPill status={s.status} map={resultStatusConfig} />
                                    <span className="text-xs text-gray-400">{formatDate(s.updatedAt || s.preparedAt)}</span>
                                </div>
                                <p className="mt-2 font-bold text-gray-800">{s.subject} <span className="text-xs text-gray-400">({s.subjectCode})</span></p>
                                <p className="text-xs text-gray-500">{s.division} · Sem {s.semester} · {s.department} · {s.academicYear}</p>
                                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                                    <div><div className="text-lg font-bold text-gray-800">{s.totalStudents}</div><div className="text-[10px] text-gray-500 uppercase">Students</div></div>
                                    <div><div className="text-lg font-bold text-emerald-600">{s.pass}</div><div className="text-[10px] text-gray-500 uppercase">Pass</div></div>
                                    <div><div className="text-lg font-bold text-red-600">{s.fail}</div><div className="text-[10px] text-gray-500 uppercase">Fail</div></div>
                                </div>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* Detail */}
            {detail && (
                <div className="bg-white border rounded-xl overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between px-4 py-3 border-b bg-gray-50">
                        <div>
                            <h3 className="font-bold text-gray-800 text-sm">{detail.subject} <span className="text-xs text-gray-400">({detail.subjectCode})</span></h3>
                            <p className="text-xs text-gray-500">{detail.division} · Sem {detail.semester} · {detail.department} · {detail.academicYear} · {detail.totalStudents} students · Pass {detail.pass} · Fail {detail.fail} · Avg {detail.average}%</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <StatusPill status={detail.status} map={resultStatusConfig} />
                            {detail.status === 'prepared' && <button onClick={() => lifecycleAction(detail._id, 'review')} className="px-3 py-1.5 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg"><FaLock className="inline mr-1" />Move to Review</button>}
                            {detail.status === 'under_review' && <button onClick={() => lifecycleAction(detail._id, 'finalize')} className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg"><FaCheck className="inline mr-1" />Finalize</button>}
                            {detail.status === 'finalized' && <button onClick={() => lifecycleAction(detail._id, 'publish')} className="px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg"><FaPaperPlane className="inline mr-1" />Publish</button>}
                            {(detail.status === 'under_review' || detail.status === 'finalized') && <button onClick={() => lifecycleAction(detail._id, 'unfinalize')} className="px-3 py-1.5 text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg"><FaUnlock className="inline mr-1" />Reopen</button>}
                            {detail.status === 'published' && <button onClick={() => lifecycleAction(detail._id, 'unfinalize')} className="px-3 py-1.5 text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg"><FaUnlock className="inline mr-1" />Reopen (correction)</button>}
                            {detail.status !== 'archived' && <button onClick={() => lifecycleAction(detail._id, 'archive')} className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"><FaArchive className="inline mr-1" />Archive</button>}
                            <button onClick={() => { setDetail(null); setSelected(null); }} className="p-1.5 text-gray-400 hover:text-gray-600"><FaTimes /></button>
                        </div>
                    </div>
                    {loadingDetail ? (
                        <div className="p-8 text-center text-sm text-gray-500">Loading…</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b bg-gray-50 text-left text-xs font-bold uppercase tracking-wide text-gray-500">
                                        <th className="px-4 py-3">Student</th>
                                        <th className="px-4 py-3">Internal</th>
                                        <th className="px-4 py-3">Exam</th>
                                        <th className="px-4 py-3">Total</th>
                                        <th className="px-4 py-3">%</th>
                                        <th className="px-4 py-3">Grade</th>
                                        <th className="px-4 py-3">Result</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {detail.entries.map(e => (
                                        <tr key={e.student || e.studentName} className="border-b hover:bg-gray-50">
                                            <td className="px-4 py-3">
                                                <span className="font-semibold text-gray-800">{e.studentName}</span>
                                                <div className="text-xs text-gray-400">{e.rollNumber}</div>
                                            </td>
                                            <td className="px-4 py-3">{e.internalMarks}<span className="text-xs text-gray-400"> / {e.internalMax}</span></td>
                                            <td className="px-4 py-3">{e.examMarks}<span className="text-xs text-gray-400"> / {e.examMax}</span></td>
                                            <td className="px-4 py-3 font-bold">{e.total}<span className="text-xs text-gray-400"> / {e.outOf}</span></td>
                                            <td className="px-4 py-3">{e.percentage}%</td>
                                            <td className={`px-4 py-3 font-bold ${gradeColor(e.grade)}`}>{e.grade}</td>
                                            <td className="px-4 py-3">
                                                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${e.result === 'PASS' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{e.result}</span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    <p className="px-4 py-2 text-[11px] text-gray-400 border-t">{detail.gradingScale}</p>
                </div>
            )}
        </div>
    );
};

const AcademicYearOptions = (years) => {
    const list = years.length ? years.map(y => y.label) : ['2026-2027', '2025-2026'];
    return list.map(y => <option key={y} value={y}>{y}</option>);
};

export default ResultsManagement;