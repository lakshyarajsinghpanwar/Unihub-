import React, { useEffect, useMemo, useState, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaChartBar, FaDownload, FaBuilding, FaClipboardCheck,
    FaGraduationCap, FaUserCheck, FaEye, FaSync, FaFilter,
    FaCalendarAlt, FaDoorOpen, FaUsers, FaCheckCircle, FaTimes
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';
import AdminModal from '../../components/Admin/AdminModal';
import {
    RESULTS_API, EXAMS_API, statusConfig, resultStatusConfig,
    StatusPill, ResultStatusBadge, formatDate, EXAM_TYPES
} from './ExamShared';

const ExamReports = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    // Filters
    const [academicYear, setAcademicYear] = useState('');
    const [semester, setSemester] = useState('');
    const [department, setDepartment] = useState('');
    const [division, setDivision] = useState('');
    const [examType, setExamType] = useState('');
    const [subject, setSubject] = useState('');

    // Dropdown options
    const [departments, setDepartments] = useState([]);
    const [divisions, setDivisions] = useState([]);
    const [academicYears, setAcademicYears] = useState([]);

    // Data
    const [overview, setOverview] = useState(null);
    const [performance, setPerformance] = useState(null);
    const [tab, setTab] = useState('overview');
    const [loading, setLoading] = useState(true);

    // Read-only Detail Modal
    const [detailRow, setDetailRow] = useState(null);
    const [detailType, setDetailType] = useState(null); // 'subject' | 'department' | 'division'

    // Load filter dropdowns
    const loadDropdowns = useCallback(async () => {
        try {
            const [deptRes, divRes, yrRes] = await Promise.all([
                axios.get(`${EXAMS_API}/dropdowns/departments`, config),
                axios.get(`${EXAMS_API}/dropdowns/divisions`, config),
                axios.get(`${API_BASE_URL}/api/calendar/years`, config),
            ]);
            setDepartments(deptRes.data || []);
            setDivisions(divRes.data || []);
            const years = yrRes.data?.data || yrRes.data || [];
            setAcademicYears(years);
        } catch (e) {
            console.error('Failed to load report dropdowns:', e);
        }
    }, [config]);

    // Load reports with filters
    const loadReports = useCallback(async () => {
        setLoading(true);
        const params = {};
        if (academicYear) params.academicYear = academicYear;
        if (semester) params.semester = semester;
        if (department) params.department = department;
        if (division) params.division = division;
        if (examType) params.examType = examType;
        if (subject) params.subject = subject;

        try {
            const [ovRes, perfRes] = await Promise.all([
                axios.get(`${RESULTS_API}/reports/overview`, { ...config, params }),
                axios.get(`${RESULTS_API}/reports/performance`, { ...config, params }),
            ]);
            setOverview(ovRes.data);
            setPerformance(perfRes.data);
        } catch (err) {
            toast.error('Failed to load exam reports');
        } finally {
            setLoading(false);
        }
    }, [config, academicYear, semester, department, division, examType, subject]);

    useEffect(() => {
        loadDropdowns();
    }, [loadDropdowns]);

    useEffect(() => {
        loadReports();
    }, [loadReports]);

    const handleClearFilters = () => {
        setAcademicYear('');
        setSemester('');
        setDepartment('');
        setDivision('');
        setExamType('');
        setSubject('');
    };

    // CSV Export
    const exportCsv = (rows, filename) => {
        if (!rows || rows.length === 0) {
            toast.error('No data available to export');
            return;
        }
        const headers = Object.keys(rows[0]).filter(k => k !== '_id');
        const csv = [
            headers.join(','),
            ...rows.map(r => headers.map(h => `"${(r[h] ?? '').toString().replace(/"/g, '""')}"`).join(','))
        ].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    };

    const hasActiveFilters = Boolean(academicYear || semester || department || division || examType || subject);

    // Aggregated KPI numbers from real overview & performance data
    const kpiMetrics = useMemo(() => {
        const examsTotal = overview?.examsTotal || 0;
        const hallsUsed = overview?.facilities?.rooms || 0;
        const studentsSeated = overview?.facilities?.studentsSeated || overview?.seating?.allocated || 0;
        const resultSheets = overview?.results?.total || 0;
        const overallPassRate = overview?.results?.overallPassRate || overview?.results?.passRate || 0;
        const totalExamined = overview?.results?.totalEntries || studentsSeated;

        return {
            examsTotal,
            totalExamined,
            hallsUsed,
            studentsSeated,
            resultSheets,
            passRate: Math.round(overallPassRate * 10) / 10
        };
    }, [overview]);

    return (
        <div className="p-4 sm:p-6 space-y-5 bg-slate-50 min-h-screen">
            {/* Page Header */}
            <AdminPageHeader
                section="EXAMINATION OFFICER"
                title="Exam Reports"
                description="Analyze examination, seating, marks and result data computed from live ERP records."
                actions={
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={loadReports}
                            disabled={loading}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 shadow-xs transition-colors"
                        >
                            <FaSync className={`text-[11px] ${loading ? 'animate-spin' : ''}`} />
                            <span>Refresh</span>
                        </button>
                    </div>
                }
            />

            {/* 1. Header + Compact Report Filter Toolbar */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 sm:p-4 shadow-xs">
                <div className="flex flex-col lg:flex-row items-stretch lg:items-end gap-3">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 flex-1 min-w-0">
                        {/* Academic Year */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Academic Year
                            </label>
                            <select
                                value={academicYear}
                                onChange={e => setAcademicYear(e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            >
                                <option value="">All Academic Years</option>
                                {academicYears.map(y => (
                                    <option key={y.label || y} value={y.label || y}>{y.label || y}</option>
                                ))}
                            </select>
                        </div>

                        {/* Semester */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Semester
                            </label>
                            <select
                                value={semester}
                                onChange={e => setSemester(e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            >
                                <option value="">All Semesters</option>
                                {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                                    <option key={s} value={s}>Semester {s}</option>
                                ))}
                            </select>
                        </div>

                        {/* Department */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Department
                            </label>
                            <select
                                value={department}
                                onChange={e => setDepartment(e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 truncate"
                            >
                                <option value="">All Departments</option>
                                {departments.map(d => (
                                    <option key={d} value={d}>{d}</option>
                                ))}
                            </select>
                        </div>

                        {/* Division */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Division
                            </label>
                            <select
                                value={division}
                                onChange={e => setDivision(e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            >
                                <option value="">All Divisions</option>
                                {divisions.map(d => (
                                    <option key={d} value={d}>Division {d}</option>
                                ))}
                            </select>
                        </div>

                        {/* Exam Type */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Exam Type
                            </label>
                            <select
                                value={examType}
                                onChange={e => setExamType(e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 truncate"
                            >
                                <option value="">All Types</option>
                                {EXAM_TYPES.map(t => (
                                    <option key={t} value={t}>{t}</option>
                                ))}
                            </select>
                        </div>

                        {/* Subject */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Subject
                            </label>
                            <input
                                type="text"
                                value={subject}
                                onChange={e => setSubject(e.target.value)}
                                placeholder="Filter by subject..."
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                        </div>
                    </div>

                    {/* Clear Filters Button */}
                    {hasActiveFilters && (
                        <div className="shrink-0">
                            <button
                                type="button"
                                onClick={handleClearFilters}
                                className="w-full lg:w-auto inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg transition-colors whitespace-nowrap"
                            >
                                <FaTimes className="text-[10px]" />
                                <span>Clear Filters</span>
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* 2. Compact Key Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <AdminMetricCard
                    label="Exam Entries"
                    value={kpiMetrics.examsTotal}
                    icon={FaChartBar}
                    color="blue"
                />
                <AdminMetricCard
                    label="Students Examined"
                    value={kpiMetrics.totalExamined}
                    icon={FaUsers}
                    color="indigo"
                />
                <AdminMetricCard
                    label="Halls Used"
                    value={kpiMetrics.hallsUsed}
                    icon={FaBuilding}
                    color="sky"
                />
                <AdminMetricCard
                    label="Seat Allocations"
                    value={kpiMetrics.studentsSeated}
                    icon={FaUserCheck}
                    color="teal"
                />
                <AdminMetricCard
                    label="Result Sheets"
                    value={kpiMetrics.resultSheets}
                    icon={FaGraduationCap}
                    color="purple"
                />
                <AdminMetricCard
                    label="Pass Rate"
                    value={`${kpiMetrics.passRate}%`}
                    icon={FaCheckCircle}
                    color="emerald"
                />
            </div>

            {/* 3. Report Navigation Tabs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-b border-slate-200 pb-2">
                <div className="inline-flex items-center gap-1.5 p-1 bg-slate-200/60 rounded-xl">
                    {[
                        { id: 'overview', label: 'Overview' },
                        { id: 'subject', label: 'Subject-Wise' },
                        { id: 'department', label: 'Department-Wise' },
                        { id: 'division', label: 'Division-Wise' },
                    ].map(t => {
                        const isActive = tab === t.id;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => setTab(t.id)}
                                className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
                                    isActive
                                        ? 'bg-white text-blue-700 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                                }`}
                            >
                                {t.label}
                            </button>
                        );
                    })}
                </div>

                {/* CSV Export for Active Tab */}
                {tab !== 'overview' && (
                    <button
                        type="button"
                        onClick={() => {
                            if (tab === 'subject') exportCsv(performance?.subjectWise, 'subject-performance-report.csv');
                            if (tab === 'department') exportCsv(performance?.deptWise, 'department-performance-report.csv');
                            if (tab === 'division') exportCsv(performance?.divisionWise, 'division-performance-report.csv');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 shadow-xs transition-colors self-end sm:self-auto"
                    >
                        <FaDownload className="text-[11px]" />
                        <span>Export CSV</span>
                    </button>
                )}
            </div>

            {/* 4. Tab Content */}
            {loading ? (
                <div className="p-16 text-center text-slate-500 bg-white border border-slate-200 rounded-xl">
                    <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                    <p className="text-xs font-semibold">Computing examination analytics and report data...</p>
                </div>
            ) : (
                <>
                    {/* TAB A: OVERVIEW */}
                    {tab === 'overview' && overview && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {/* Section 1: Examination Status */}
                            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs space-y-3">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                                        <FaCalendarAlt className="text-blue-600" />
                                        <span>Examination Status ({overview.examsTotal})</span>
                                    </h3>
                                </div>
                                <div className="space-y-2">
                                    {Object.keys(statusConfig).map(st => {
                                        const count = overview.exams[st] || 0;
                                        const pct = overview.examsTotal ? Math.round((count / overview.examsTotal) * 100) : 0;
                                        return (
                                            <div key={st} className="flex items-center justify-between text-xs py-1 border-b border-slate-50 last:border-0">
                                                <StatusPill status={st} />
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[11px] text-slate-400 font-mono">{pct}%</span>
                                                    <span className="font-extrabold text-slate-800 w-8 text-right">{count}</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Section 2: Result Status & Performance */}
                            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs space-y-3">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                                        <FaGraduationCap className="text-purple-600" />
                                        <span>Result Status ({overview.results.total})</span>
                                    </h3>
                                </div>
                                <div className="space-y-2">
                                    {Object.keys(resultStatusConfig).map(st => {
                                        const count = overview.results.byStatus[st] || 0;
                                        const pct = overview.results.total ? Math.round((count / overview.results.total) * 100) : 0;
                                        return (
                                            <div key={st} className="flex items-center justify-between text-xs py-1 border-b border-slate-50 last:border-0">
                                                <ResultStatusBadge status={st} />
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[11px] text-slate-400 font-mono">{pct}%</span>
                                                    <span className="font-extrabold text-slate-800 w-8 text-right">{count}</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs">
                                    <div className="flex justify-between py-0.5 text-slate-600">
                                        <span>Total Entries Evaluated:</span>
                                        <span className="font-extrabold text-slate-800">{overview.results.totalEntries || 0}</span>
                                    </div>
                                    <div className="flex justify-between py-0.5 text-slate-600">
                                        <span>Overall Pass Rate:</span>
                                        <span className="font-extrabold text-emerald-600">{overview.results.overallPassRate || 0}%</span>
                                    </div>
                                    <div className="flex justify-between py-0.5 text-slate-600">
                                        <span>Average Marks Score:</span>
                                        <span className="font-extrabold text-slate-800">{overview.results.avgPct || 0}%</span>
                                    </div>
                                </div>
                            </div>

                            {/* Section 3: Facilities & Seating Summary */}
                            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs space-y-3">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                                        <FaDoorOpen className="text-teal-600" />
                                        <span>Facilities & Seating Summary</span>
                                    </h3>
                                </div>
                                <div className="space-y-2.5 text-xs">
                                    <div className="flex justify-between py-1 border-b border-slate-50">
                                        <span className="text-slate-600">Total Exam Halls (Active):</span>
                                        <span className="font-extrabold text-slate-800">{overview.facilities.rooms}</span>
                                    </div>
                                    <div className="flex justify-between py-1 border-b border-slate-50">
                                        <span className="text-slate-600">Total Hall Capacity:</span>
                                        <span className="font-extrabold text-slate-800">{overview.facilities.totalCapacity} seats</span>
                                    </div>
                                    <div className="flex justify-between py-1 border-b border-slate-50">
                                        <span className="text-slate-600">Used Hall Capacity:</span>
                                        <span className="font-extrabold text-blue-700">{overview.facilities.usedCapacity} seats</span>
                                    </div>
                                    <div className="flex justify-between py-1 border-b border-slate-50">
                                        <span className="text-slate-600">Available Hall Capacity:</span>
                                        <span className="font-extrabold text-emerald-600">{overview.facilities.availableCapacity} seats</span>
                                    </div>
                                    <div className="flex justify-between py-1 border-b border-slate-50">
                                        <span className="text-slate-600">Students Seated in Halls:</span>
                                        <span className="font-extrabold text-teal-700">{overview.facilities.studentsSeated}</span>
                                    </div>
                                    <div className="flex justify-between py-1">
                                        <span className="text-slate-600">Unseated Candidates:</span>
                                        <span className={`font-extrabold ${overview.facilities.unseatedCandidates > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                                            {overview.facilities.unseatedCandidates}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* TAB B: SUBJECT-WISE */}
                    {tab === 'subject' && (
                        <div className="bg-white border border-slate-200/80 rounded-xl shadow-sm overflow-hidden">
                            {(!performance?.subjectWise || performance.subjectWise.length === 0) ? (
                                <div className="p-12 text-center text-slate-500">
                                    <p className="text-sm font-semibold text-slate-700">No subject reports found</p>
                                    <p className="text-xs text-slate-400 mt-0.5">Adjust filter settings to view subject-wise data.</p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs border-collapse">
                                        <thead>
                                            <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                                <th className="py-3 px-4">Subject</th>
                                                <th className="py-3 px-3">Code</th>
                                                <th className="py-3 px-3">Department</th>
                                                <th className="py-3 px-3">Division</th>
                                                <th className="py-3 px-3">Exam Date</th>
                                                <th className="py-3 px-3 text-center">Students</th>
                                                <th className="py-3 px-3 text-center">Appeared</th>
                                                <th className="py-3 px-3 text-center">Passed</th>
                                                <th className="py-3 px-3 text-center">Failed</th>
                                                <th className="py-3 px-3 text-center">Pass Rate</th>
                                                <th className="py-3 px-3 text-center">Avg Marks</th>
                                                <th className="py-3 px-3">Status</th>
                                                <th className="py-3 px-4 text-right">View</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {performance.subjectWise.map((s, idx) => (
                                                <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                                                    <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">
                                                        {s.subject}
                                                    </td>
                                                    <td className="py-3 px-3 font-mono text-slate-600 whitespace-nowrap">
                                                        {s.subjectCode}
                                                    </td>
                                                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap truncate max-w-[140px]">
                                                        {s.department}
                                                    </td>
                                                    <td className="py-3 px-3 font-semibold text-slate-700 whitespace-nowrap">
                                                        {s.division}
                                                    </td>
                                                    <td className="py-3 px-3 text-slate-500 whitespace-nowrap text-[11px]">
                                                        {formatDate(s.examDate)}
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-bold text-slate-800 whitespace-nowrap">
                                                        {s.students}
                                                    </td>
                                                    <td className="py-3 px-3 text-center text-slate-700 whitespace-nowrap">
                                                        {s.appeared}
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-bold text-emerald-600 whitespace-nowrap">
                                                        {s.passed}
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-bold text-rose-600 whitespace-nowrap">
                                                        {s.failed}
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-bold text-blue-700 whitespace-nowrap">
                                                        {s.passRate}%
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-semibold text-slate-700 whitespace-nowrap">
                                                        {s.averageMarks}%
                                                    </td>
                                                    <td className="py-3 px-3 whitespace-nowrap">
                                                        <ResultStatusBadge status={s.resultStatus} />
                                                    </td>
                                                    <td className="py-3 px-4 whitespace-nowrap text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setDetailRow(s);
                                                                setDetailType('subject');
                                                            }}
                                                            title="View subject details"
                                                            aria-label="View subject details"
                                                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                                        >
                                                            <FaEye className="text-xs" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}

                    {/* TAB C: DEPARTMENT-WISE */}
                    {tab === 'department' && (
                        <div className="bg-white border border-slate-200/80 rounded-xl shadow-sm overflow-hidden">
                            {(!performance?.deptWise || performance.deptWise.length === 0) ? (
                                <div className="p-12 text-center text-slate-500">
                                    <p className="text-sm font-semibold text-slate-700">No department reports found</p>
                                    <p className="text-xs text-slate-400 mt-0.5">Adjust filter settings to view department comparison data.</p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs border-collapse">
                                        <thead>
                                            <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                                <th className="py-3 px-4">Department</th>
                                                <th className="py-3 px-3 text-center">Exam Entries</th>
                                                <th className="py-3 px-3 text-center">Students</th>
                                                <th className="py-3 px-3 text-center">Halls Used</th>
                                                <th className="py-3 px-3 text-center">Seat Allocations</th>
                                                <th className="py-3 px-3 text-center">Result Sheets</th>
                                                <th className="py-3 px-3 text-center">Passed</th>
                                                <th className="py-3 px-3 text-center">Failed</th>
                                                <th className="py-3 px-3 text-center">Pass Rate</th>
                                                <th className="py-3 px-4 text-right">View</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {performance.deptWise.map((d, idx) => (
                                                <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                                                    <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">
                                                        {d.department}
                                                    </td>
                                                    <td className="py-3 px-3 text-center text-slate-700 whitespace-nowrap font-semibold">
                                                        {d.examEntries}
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-bold text-slate-800 whitespace-nowrap">
                                                        {d.students}
                                                    </td>
                                                    <td className="py-3 px-3 text-center text-slate-700 whitespace-nowrap">
                                                        {d.hallsUsed}
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-semibold text-teal-700 whitespace-nowrap">
                                                        {d.seatAllocations}
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-semibold text-purple-700 whitespace-nowrap">
                                                        {d.resultSheets}
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-bold text-emerald-600 whitespace-nowrap">
                                                        {d.passed}
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-bold text-rose-600 whitespace-nowrap">
                                                        {d.failed}
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-bold text-blue-700 whitespace-nowrap">
                                                        {d.passRate}%
                                                    </td>
                                                    <td className="py-3 px-4 whitespace-nowrap text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setDetailRow(d);
                                                                setDetailType('department');
                                                            }}
                                                            title="View department details"
                                                            aria-label="View department details"
                                                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                                        >
                                                            <FaEye className="text-xs" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}

                    {/* TAB D: DIVISION-WISE */}
                    {tab === 'division' && (
                        <div className="bg-white border border-slate-200/80 rounded-xl shadow-sm overflow-hidden">
                            {(!performance?.divisionWise || performance.divisionWise.length === 0) ? (
                                <div className="p-12 text-center text-slate-500">
                                    <p className="text-sm font-semibold text-slate-700">No division reports found</p>
                                    <p className="text-xs text-slate-400 mt-0.5">Adjust filter settings to view division comparison data.</p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs border-collapse">
                                        <thead>
                                            <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                                <th className="py-3 px-4">Division</th>
                                                <th className="py-3 px-3">Department</th>
                                                <th className="py-3 px-3">Semester</th>
                                                <th className="py-3 px-3 text-center">Students</th>
                                                <th className="py-3 px-3 text-center">Exam Entries</th>
                                                <th className="py-3 px-3 text-center">Passed</th>
                                                <th className="py-3 px-3 text-center">Failed</th>
                                                <th className="py-3 px-3 text-center">Pass Rate</th>
                                                <th className="py-3 px-3 text-center">Average</th>
                                                <th className="py-3 px-4 text-right">View</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {performance.divisionWise.map((v, idx) => (
                                                <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                                                    <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">
                                                        {v.division}
                                                    </td>
                                                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap truncate max-w-[140px]">
                                                        {v.department}
                                                    </td>
                                                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                                                        Sem {v.semester}
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-bold text-slate-800 whitespace-nowrap">
                                                        {v.students}
                                                    </td>
                                                    <td className="py-3 px-3 text-center text-slate-700 whitespace-nowrap font-semibold">
                                                        {v.examEntries}
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-bold text-emerald-600 whitespace-nowrap">
                                                        {v.passed}
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-bold text-rose-600 whitespace-nowrap">
                                                        {v.failed}
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-bold text-blue-700 whitespace-nowrap">
                                                        {v.passRate}%
                                                    </td>
                                                    <td className="py-3 px-3 text-center font-semibold text-slate-700 whitespace-nowrap">
                                                        {v.average}%
                                                    </td>
                                                    <td className="py-3 px-4 whitespace-nowrap text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setDetailRow(v);
                                                                setDetailType('division');
                                                            }}
                                                            title="View division details"
                                                            aria-label="View division details"
                                                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                                        >
                                                            <FaEye className="text-xs" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}

            {/* Read-Only Detail Modal */}
            <AdminModal
                isOpen={!!detailRow}
                onClose={() => {
                    setDetailRow(null);
                    setDetailType(null);
                }}
                title={
                    detailType === 'subject'
                        ? detailRow?.subject
                        : detailType === 'department'
                            ? detailRow?.department
                            : `Division ${detailRow?.division}`
                }
                subtitle={
                    detailType === 'subject'
                        ? `${detailRow?.subjectCode} • ${detailRow?.department} • ${detailRow?.division}`
                        : detailType === 'department'
                            ? `Academic Department Performance Analysis`
                            : `${detailRow?.department} • Sem ${detailRow?.semester}`
                }
                icon={FaChartBar}
                maxWidth="max-w-xl"
                footer={
                    <div className="flex items-center justify-end w-full">
                        <button
                            type="button"
                            onClick={() => {
                                setDetailRow(null);
                                setDetailType(null);
                            }}
                            className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 shadow-xs"
                        >
                            Close
                        </button>
                    </div>
                }
            >
                {detailRow && (
                    <div className="space-y-4 text-xs">
                        {/* Summary Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Total Students</div>
                                <div className="text-base font-extrabold text-slate-800 mt-0.5">{detailRow.students || 0}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Passed</div>
                                <div className="text-base font-extrabold text-emerald-600 mt-0.5">{detailRow.passed || 0}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Failed</div>
                                <div className="text-base font-extrabold text-rose-600 mt-0.5">{detailRow.failed || 0}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Pass Rate</div>
                                <div className="text-base font-extrabold text-blue-700 mt-0.5">{detailRow.passRate || 0}%</div>
                            </div>
                        </div>

                        {/* Breakdown Details */}
                        <div className="space-y-2 border border-slate-200/80 rounded-xl p-3.5 bg-white">
                            <h4 className="font-bold text-slate-800 text-xs border-b border-slate-100 pb-1.5">
                                Academic Identity & Metrics
                            </h4>

                            <div className="grid grid-cols-2 gap-2 text-slate-600">
                                <div><span className="font-semibold text-slate-700">Department:</span> {detailRow.department}</div>
                                {detailRow.division && <div><span className="font-semibold text-slate-700">Division:</span> {detailRow.division}</div>}
                                {detailRow.semester && <div><span className="font-semibold text-slate-700">Semester:</span> Sem {detailRow.semester}</div>}
                                {detailRow.examType && <div><span className="font-semibold text-slate-700">Exam Type:</span> {detailRow.examType}</div>}
                                {detailRow.examDate && <div><span className="font-semibold text-slate-700">Exam Date:</span> {formatDate(detailRow.examDate)}</div>}
                                {detailRow.examEntries != null && <div><span className="font-semibold text-slate-700">Exam Entries:</span> {detailRow.examEntries}</div>}
                                {detailRow.hallsUsed != null && <div><span className="font-semibold text-slate-700">Halls Used:</span> {detailRow.hallsUsed}</div>}
                                {detailRow.seatAllocations != null && <div><span className="font-semibold text-slate-700">Seat Allocations:</span> {detailRow.seatAllocations}</div>}
                                {detailRow.resultSheets != null && <div><span className="font-semibold text-slate-700">Result Sheets:</span> {detailRow.resultSheets}</div>}
                                {detailRow.averageMarks != null && <div><span className="font-semibold text-slate-700">Average Marks:</span> {detailRow.averageMarks}%</div>}
                                {detailRow.average != null && <div><span className="font-semibold text-slate-700">Average Score:</span> {detailRow.average}%</div>}
                                {detailRow.resultStatus && (
                                    <div className="flex items-center gap-1.5">
                                        <span className="font-semibold text-slate-700">Result Status:</span>
                                        <ResultStatusBadge status={detailRow.resultStatus} />
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </AdminModal>
        </div>
    );
};

export default ExamReports;