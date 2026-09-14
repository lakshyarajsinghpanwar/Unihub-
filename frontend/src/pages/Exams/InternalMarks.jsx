import React, { useEffect, useMemo, useState, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSearch,
    FaSync,
    FaEye,
    FaTimes,
    FaExclamationTriangle,
    FaCheckCircle,
    FaClipboardCheck,
    FaUsers,
    FaCheck,
    FaClock,
    FaChartBar
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import { RESULTS_API, EXAMS_API } from './ExamShared';

const InternalMarks = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [data, setData] = useState({ records: [], stats: { total: 0, marked: 0, average: 0 } });
    const [loading, setLoading] = useState(true);

    // Filters
    const [search, setSearch] = useState('');
    const [academicYear, setAcademicYear] = useState('2026-2027');
    const [department, setDepartment] = useState('');
    const [semester, setSemester] = useState('');
    const [division, setDivision] = useState('');
    const [subject, setSubject] = useState('');
    const [marksStatus, setMarksStatus] = useState('');

    // Student detail modal
    const [selectedStudent, setSelectedStudent] = useState(null);

    // Correction request modal
    const [correctionFor, setCorrectionFor] = useState(null);
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [verifyingId, setVerifyingId] = useState(null);

    // Subject codes cache
    const [subjectCodeMap, setSubjectCodeMap] = useState({});

    // Dropdown options extracted from records
    const departments = useMemo(() => [...new Set(data.records.map(r => r.department).filter(Boolean))].sort(), [data.records]);
    const divisions = useMemo(() => [...new Set(data.records.map(r => r.division).filter(Boolean))].sort(), [data.records]);
    const subjects = useMemo(() => [...new Set(data.records.map(r => r.subject).filter(Boolean))].sort(), [data.records]);

    // Load subject codes
    useEffect(() => {
        const fetchSubjectCodes = async () => {
            try {
                const res = await axios.get(`${EXAMS_API}/dropdowns/subjects`, config);
                if (Array.isArray(res.data)) {
                    const map = {};
                    res.data.forEach(item => {
                        if (item.subject && item.subjectCode) {
                            map[item.subject] = item.subjectCode;
                        }
                    });
                    setSubjectCodeMap(map);
                }
            } catch {
                /* non-fatal */
            }
        };
        fetchSubjectCodes();
    }, [config]);

    const load = useCallback(async () => {
        setLoading(true);
        const params = {};
        if (department) params.department = department;
        if (semester) params.semester = semester;
        if (division) params.division = division;
        if (subject) params.subject = subject;
        try {
            const res = await axios.get(`${RESULTS_API}/internal-marks`, { ...config, params });
            setData(res.data);
        } catch {
            toast.error('Failed to load internal marks');
        } finally {
            setLoading(false);
        }
    }, [config, department, semester, division, subject]);

    useEffect(() => {
        load();
    }, [load]);

    // Group records by student so there is ONE ROW PER STUDENT without mixing semesters
    const studentGroups = useMemo(() => {
        const map = new Map();
        (data.records || []).forEach(record => {
            const s = record.student;
            if (!s) return;
            const studentId = String(s._id);
            const sem = record.semester != null ? record.semester : (s.semester != null ? s.semester : '');
            const div = record.division || s.division || '';
            const groupKey = `${studentId}_${sem}_${div}`;

            if (!map.has(groupKey)) {
                map.set(groupKey, {
                    _id: s._id,
                    groupKey,
                    name: s.name || '—',
                    rollNumber: s.rollNumber != null ? String(s.rollNumber) : (s.enrollmentNumber != null ? String(s.enrollmentNumber) : '—'),
                    enrollmentNumber: s.enrollmentNumber != null ? String(s.enrollmentNumber) : '—',
                    department: record.department || s.department || '—',
                    division: div || '—',
                    semester: sem || '—',
                    records: [],
                });
            }
            map.get(groupKey).records.push(record);
        });

        const list = Array.from(map.values()).map(st => {
            const total = st.records.length;
            const marked = st.records.filter(r => r.midSemMarks != null).length;
            const pending = total - marked;
            const marksSum = st.records.filter(r => r.midSemMarks != null).reduce((sum, r) => sum + Number(r.midSemMarks || 0), 0);
            const avg = marked > 0 ? Math.round((marksSum / marked) * 100) / 100 : 0;
            return {
                ...st,
                totalSubjects: total,
                markedCount: marked,
                pendingCount: pending,
                average: avg,
            };
        });

        // Type-safe sort by department, division, roll number / name
        return list.sort((a, b) => {
            if (a.department !== b.department) {
                return String(a.department || '').localeCompare(String(b.department || ''));
            }
            if (a.division !== b.division) {
                return String(a.division || '').localeCompare(String(b.division || ''));
            }
            return String(a.rollNumber ?? '').localeCompare(String(b.rollNumber ?? ''), undefined, { numeric: true });
        });
    }, [data.records]);

    // Filter students by search term and marks status
    const filteredStudents = useMemo(() => {
        const term = search.trim().toLowerCase();
        return studentGroups.filter(st => {
            if (term) {
                const matchName = st.name.toLowerCase().includes(term);
                const matchRoll = String(st.rollNumber).toLowerCase().includes(term);
                const matchEnroll = String(st.enrollmentNumber).toLowerCase().includes(term);
                if (!matchName && !matchRoll && !matchEnroll) return false;
            }

            if (marksStatus === 'complete' && (st.pendingCount > 0 || st.markedCount === 0)) return false;
            if (marksStatus === 'pending' && st.pendingCount === 0) return false;
            if (marksStatus === 'unmarked' && st.markedCount > 0) return false;

            return true;
        });
    }, [studentGroups, search, marksStatus]);

    // Calculate dynamic metrics from loaded filtered students
    const metrics = useMemo(() => {
        const totalStudents = filteredStudents.length;
        const complete = filteredStudents.filter(s => s.pendingCount === 0 && s.markedCount > 0).length;
        const pending = filteredStudents.filter(s => s.pendingCount > 0).length;

        // Class average across all marked subjects of filtered students
        let totalMarks = 0;
        let totalMarkedSubjects = 0;
        filteredStudents.forEach(s => {
            s.records.forEach(r => {
                if (r.midSemMarks != null) {
                    totalMarks += Number(r.midSemMarks);
                    totalMarkedSubjects++;
                }
            });
        });
        const classAverage = totalMarkedSubjects > 0
            ? Math.round((totalMarks / totalMarkedSubjects) * 100) / 100
            : '—';

        return { totalStudents, complete, pending, classAverage };
    }, [filteredStudents]);

    // Keep selectedStudent in sync if records change
    useEffect(() => {
        if (selectedStudent) {
            const updated = studentGroups.find(s => (s.groupKey && s.groupKey === selectedStudent.groupKey) || String(s._id) === String(selectedStudent._id));
            if (updated) setSelectedStudent(updated);
        }
    }, [studentGroups, selectedStudent]);

    // Correction request submission
    const submitCorrection = async () => {
        if (!reason.trim()) {
            toast.error('Please enter a correction reason');
            return;
        }
        setSubmitting(true);
        try {
            await axios.post(`${RESULTS_API}/internal-marks/${correctionFor._id}/correction-request`, { reason }, config);
            toast.success('Correction request submitted and notified to faculty/department');
            setCorrectionFor(null);
            setReason('');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to raise correction request');
        } finally {
            setSubmitting(false);
        }
    };

    // Verify and adopt resubmitted marks
    const verifyCorrection = async (id) => {
        setVerifyingId(id);
        try {
            const res = await axios.post(`${RESULTS_API}/internal-marks/${id}/correction-verify`, {}, config);
            toast.success(res.data.message || 'Correction verified and applied');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Verification failed');
        } finally {
            setVerifyingId(null);
        }
    };

    const resetFilters = () => {
        setSearch('');
        setAcademicYear('2026-2027');
        setDepartment('');
        setSemester('');
        setDivision('');
        setSubject('');
        setMarksStatus('');
    };

    const formatDate = (d) => {
        if (!d) return '—';
        try {
            return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        } catch {
            return '—';
        }
    };

    return (
        <div className="p-4 sm:p-6 space-y-5 max-w-7xl mx-auto bg-slate-50/50 min-h-screen">
            {/* Standard ERP Header */}
            <AdminPageHeader
                category="EXAMINATION OFFICER"
                title="Internal Marks"
                description="Monitor faculty-entered internal (mid-semester) marks, track class completion, and manage mark corrections."
                actions={
                    <button
                        type="button"
                        onClick={load}
                        disabled={loading}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50"
                    >
                        <FaSync className={loading ? 'animate-spin' : ''} />
                        <span>Refresh</span>
                    </button>
                }
            />

            {/* Compact Metric Strip (ERP style) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Students</span>
                        <span className="p-1.5 rounded-lg bg-slate-100 text-slate-600"><FaUsers className="w-3.5 h-3.5" /></span>
                    </div>
                    <div className="mt-2 text-2xl font-bold text-slate-800">{metrics.totalStudents}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Enrolled examinees in scope</div>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-emerald-600 uppercase tracking-wide">Complete Marks</span>
                        <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600"><FaCheck className="w-3.5 h-3.5" /></span>
                    </div>
                    <div className="mt-2 text-2xl font-bold text-emerald-700">{metrics.complete}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">All subjects marked</div>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-amber-600 uppercase tracking-wide">Pending Marks</span>
                        <span className="p-1.5 rounded-lg bg-amber-50 text-amber-600"><FaClock className="w-3.5 h-3.5" /></span>
                    </div>
                    <div className="mt-2 text-2xl font-bold text-amber-700">{metrics.pending}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Awaiting faculty entry</div>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-blue-600 uppercase tracking-wide">Class Average</span>
                        <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600"><FaChartBar className="w-3.5 h-3.5" /></span>
                    </div>
                    <div className="mt-2 text-2xl font-bold text-blue-700">{metrics.classAverage}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Average mid-sem score</div>
                </div>
            </div>

            {/* Compact Filter Toolbar */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-8 gap-2.5">
                    {/* Search */}
                    <div className="relative lg:col-span-2">
                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                        <input
                            type="text"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search student / roll / enrollment..."
                            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-700 placeholder-slate-400"
                        />
                    </div>

                    {/* Academic Year */}
                    <div>
                        <select
                            value={academicYear}
                            onChange={e => setAcademicYear(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-700"
                        >
                            <option value="2026-2027">2026-2027</option>
                            <option value="2025-2026">2025-2026</option>
                        </select>
                    </div>

                    {/* Semester */}
                    <div>
                        <select
                            value={semester}
                            onChange={e => setSemester(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-700"
                        >
                            <option value="">All Semesters</option>
                            {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                                <option key={s} value={s}>Sem {s}</option>
                            ))}
                        </select>
                    </div>

                    {/* Department */}
                    <div>
                        <select
                            value={department}
                            onChange={e => setDepartment(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-700 truncate"
                        >
                            <option value="">All Departments</option>
                            {departments.map(d => (
                                <option key={d} value={d}>{d}</option>
                            ))}
                        </select>
                    </div>

                    {/* Division */}
                    <div>
                        <select
                            value={division}
                            onChange={e => setDivision(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-700"
                        >
                            <option value="">All Divisions</option>
                            {divisions.map(div => (
                                <option key={div} value={div}>{div}</option>
                            ))}
                        </select>
                    </div>

                    {/* Subject */}
                    <div>
                        <select
                            value={subject}
                            onChange={e => setSubject(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-700 truncate"
                        >
                            <option value="">All Subjects</option>
                            {subjects.map(sub => (
                                <option key={sub} value={sub}>{sub}</option>
                            ))}
                        </select>
                    </div>

                    {/* Marks Status */}
                    <div>
                        <select
                            value={marksStatus}
                            onChange={e => setMarksStatus(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-700"
                        >
                            <option value="">Marks Status</option>
                            <option value="complete">Fully Marked</option>
                            <option value="pending">Pending Marks</option>
                            <option value="unmarked">Unmarked</option>
                        </select>
                    </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs text-slate-500">
                    <span>
                        Showing <span className="font-semibold text-slate-700">{filteredStudents.length}</span> students ({studentGroups.length} total enrolled)
                    </span>
                    <button
                        type="button"
                        onClick={resetFilters}
                        className="px-2.5 py-1 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                    >
                        Reset Filters
                    </button>
                </div>
            </div>

            {/* Main Table: ONE ROW PER STUDENT */}
            <div className="bg-white border border-slate-200/80 rounded-xl shadow-sm overflow-hidden">
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                        <FaSync className="w-5 h-5 animate-spin mb-2" />
                        <span className="text-xs">Loading internal mark records...</span>
                    </div>
                ) : filteredStudents.length === 0 ? (
                    <div className="py-14 text-center text-slate-500 text-xs">
                        No student internal mark records found matching the current criteria.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                                    <th className="px-4 py-3">Student</th>
                                    <th className="px-3 py-3">Roll No</th>
                                    <th className="px-3 py-3">Enrollment No</th>
                                    <th className="px-3 py-3">Department</th>
                                    <th className="px-3 py-3">Division</th>
                                    <th className="px-3 py-3">Semester</th>
                                    <th className="px-3 py-3 text-center">Subjects</th>
                                    <th className="px-3 py-3 text-center">Marked</th>
                                    <th className="px-3 py-3 text-center">Pending</th>
                                    <th className="px-4 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredStudents.map(st => {
                                    const allMarked = st.pendingCount === 0 && st.markedCount > 0;
                                    return (
                                        <tr key={st._id} className="hover:bg-slate-50/60 transition-colors">
                                            <td className="px-4 py-2.5 font-medium text-slate-800">
                                                {st.name}
                                            </td>
                                            <td className="px-3 py-2.5 font-mono text-slate-600">
                                                {st.rollNumber}
                                            </td>
                                            <td className="px-3 py-2.5 font-mono text-slate-500">
                                                {st.enrollmentNumber}
                                            </td>
                                            <td className="px-3 py-2.5 text-slate-600">
                                                {st.department}
                                            </td>
                                            <td className="px-3 py-2.5 text-slate-600 font-medium">
                                                {st.division}
                                            </td>
                                            <td className="px-3 py-2.5 text-slate-600">
                                                Sem {st.semester}
                                            </td>
                                            <td className="px-3 py-2.5 text-center">
                                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                                                    {st.totalSubjects} subjects
                                                </span>
                                            </td>
                                            <td className="px-3 py-2.5 text-center">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${allMarked ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-700'}`}>
                                                    {st.markedCount} marked
                                                </span>
                                            </td>
                                            <td className="px-3 py-2.5 text-center">
                                                {st.pendingCount > 0 ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                                        {st.pendingCount} pending
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-400 font-mono text-[11px]">0</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-2.5 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedStudent(st)}
                                                    className="inline-flex items-center justify-center p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors border border-transparent hover:border-blue-100"
                                                    title="View student internal marks"
                                                >
                                                    <FaEye className="w-3.5 h-3.5" />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Student Details Modal (Eye action) */}
            {selectedStudent && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                        {/* Modal Header */}
                        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
                                    <FaClipboardCheck className="text-blue-600" />
                                    <span>Student Internal Marks</span>
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Subject-wise internal evaluation, exam marks, and correction status for current academic context.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedStudent(null)}
                                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                            >
                                <FaTimes className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Student Info Card */}
                        <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200/80 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                            <div>
                                <span className="text-[11px] font-medium text-slate-400 block uppercase">Student Name</span>
                                <span className="font-bold text-slate-800">{selectedStudent.name}</span>
                            </div>
                            <div>
                                <span className="text-[11px] font-medium text-slate-400 block uppercase">Roll / Enrollment</span>
                                <span className="font-mono text-slate-700">{selectedStudent.rollNumber} / {selectedStudent.enrollmentNumber}</span>
                            </div>
                            <div>
                                <span className="text-[11px] font-medium text-slate-400 block uppercase">Department & Division</span>
                                <span className="text-slate-700">{selectedStudent.department} · {selectedStudent.division}</span>
                            </div>
                            <div>
                                <span className="text-[11px] font-medium text-slate-400 block uppercase">Semester & Year</span>
                                <span className="text-slate-700">Sem {selectedStudent.semester} · {academicYear}</span>
                            </div>
                        </div>

                        {/* Modal Body Table */}
                        <div className="p-5 overflow-y-auto flex-1">
                            <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase">
                                        <th className="px-3.5 py-2.5">Subject</th>
                                        <th className="px-2.5 py-2.5">Code</th>
                                        <th className="px-2.5 py-2.5">Internal / Mid-Sem</th>
                                        <th className="px-2.5 py-2.5">Max</th>
                                        <th className="px-2.5 py-2.5">Status</th>
                                        <th className="px-2.5 py-2.5">Exam Marks</th>
                                        <th className="px-2.5 py-2.5">Lab Manual</th>
                                        <th className="px-2.5 py-2.5">Correction</th>
                                        <th className="px-2.5 py-2.5">Last Updated</th>
                                        <th className="px-3.5 py-2.5 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {selectedStudent.records.map(rec => {
                                        const isMarked = rec.midSemMarks != null;
                                        const subCode = subjectCodeMap[rec.subject] || '—';
                                        const corrStatus = rec.correctionStatus || 'none';

                                        const corrBadge = {
                                            none: <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">No Correction</span>,
                                            requested: <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200">Requested</span>,
                                            resubmitted: <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200">Resubmitted</span>,
                                            resolved: <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">Verified</span>,
                                        }[corrStatus] || null;

                                        return (
                                            <tr key={rec._id} className="hover:bg-slate-50/70">
                                                <td className="px-3.5 py-2.5 font-medium text-slate-800">
                                                    {rec.subject}
                                                </td>
                                                <td className="px-2.5 py-2.5 font-mono text-slate-500 text-[11px]">
                                                    {subCode}
                                                </td>
                                                <td className="px-2.5 py-2.5">
                                                    {isMarked ? (
                                                        <span className="font-bold text-emerald-700">
                                                            {rec.midSemMarks}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400 italic">Not Entered</span>
                                                    )}
                                                </td>
                                                <td className="px-2.5 py-2.5 font-mono text-slate-600">
                                                    {rec.midSemMaxMarks || 25}
                                                </td>
                                                <td className="px-2.5 py-2.5">
                                                    {isMarked ? (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            Marked
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                                            Pending
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-2.5 py-2.5 font-mono">
                                                    {rec.examMarks != null ? (
                                                        <span className="font-semibold text-slate-700">
                                                            {rec.examMarks} / {rec.examMaxMarks || 100}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400 italic">Not Entered</span>
                                                    )}
                                                </td>
                                                <td className="px-2.5 py-2.5">
                                                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${rec.labManualStatus === 'Checked' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600'}`}>
                                                        {rec.labManualStatus || 'Unchecked'}
                                                    </span>
                                                </td>
                                                <td className="px-2.5 py-2.5">
                                                    {corrBadge}
                                                </td>
                                                <td className="px-2.5 py-2.5 text-slate-500 font-mono text-[11px]">
                                                    {formatDate(rec.updatedAt)}
                                                </td>
                                                <td className="px-3.5 py-2.5 text-right">
                                                    {corrStatus === 'resubmitted' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => verifyCorrection(rec._id)}
                                                            disabled={verifyingId === rec._id}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors disabled:opacity-50"
                                                        >
                                                            <FaCheckCircle />
                                                            <span>{verifyingId === rec._id ? 'Verifying...' : 'Verify'}</span>
                                                        </button>
                                                    )}
                                                    {corrStatus === 'requested' && (
                                                        <span className="text-[11px] font-semibold text-amber-600">
                                                            Pending Faculty
                                                        </span>
                                                    )}
                                                    {!['requested', 'resubmitted'].includes(corrStatus) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setCorrectionFor(rec);
                                                                setReason('');
                                                            }}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md transition-colors"
                                                        >
                                                            <FaExclamationTriangle />
                                                            <span>Correction</span>
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Modal Footer */}
                        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/50 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setSelectedStudent(null)}
                                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors shadow-sm"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Raise Correction Request Modal */}
            {correctionFor && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-200 p-5 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                                <FaClipboardCheck className="text-amber-600" />
                                <span>Request Internal Marks Correction</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setCorrectionFor(null)}
                                className="text-slate-400 hover:text-slate-600 p-1"
                            >
                                <FaTimes className="w-3.5 h-3.5" />
                            </button>
                        </div>

                        <div className="bg-slate-50 rounded-lg p-3 text-xs text-slate-600 space-y-1 mb-4 border border-slate-200/80">
                            <div><b>Student:</b> {correctionFor.student?.name || selectedStudent?.name}</div>
                            <div><b>Subject:</b> {correctionFor.subject} ({correctionFor.division}, Sem {correctionFor.semester})</div>
                            <div><b>Current Mid-Sem:</b> {correctionFor.midSemMarks != null ? correctionFor.midSemMarks : 'Not entered'} / {correctionFor.midSemMaxMarks || 25}</div>
                        </div>

                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Reason for Correction Request
                            <textarea
                                value={reason}
                                onChange={e => setReason(e.target.value)}
                                rows={3}
                                placeholder="Describe the reason (e.g. clerical discrepancy, question remarking requested by student)..."
                                className="mt-1 w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-amber-500"
                            />
                        </label>

                        <div className="flex justify-end gap-2 mt-4 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => setCorrectionFor(null)}
                                className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={submitCorrection}
                                disabled={submitting}
                                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors disabled:opacity-50"
                            >
                                {submitting ? 'Submitting...' : 'Submit Request'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default InternalMarks;