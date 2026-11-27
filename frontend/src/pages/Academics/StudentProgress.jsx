import { useState, useEffect, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaChartLine, FaSearch, FaTimes, FaEye, FaFilePdf, FaFileExcel,
    FaUserGraduate, FaBookOpen, FaCalendarCheck, FaClipboardList, FaFlask,
    FaEnvelope, FaPhone, FaMapMarkerAlt, FaGraduationCap, FaIdCard, FaUniversity,
    FaUser, FaClock, FaStar, FaTrophy, FaExclamationTriangle, FaPercentage
} from 'react-icons/fa';

const API = `${API_BASE_URL}/api/academic`;

const statusConfig = {
    'Excellent':         { bg: 'bg-emerald-50',   text: 'text-emerald-700',  dot: 'bg-emerald-500',  border: 'border-emerald-200' },
    'Good':              { bg: 'bg-blue-50',       text: 'text-blue-700',     dot: 'bg-blue-500',     border: 'border-blue-200' },
    'Average':           { bg: 'bg-amber-50',      text: 'text-amber-700',    dot: 'bg-amber-500',    border: 'border-amber-200' },
    'Needs Improvement': { bg: 'bg-rose-50',       text: 'text-rose-700',     dot: 'bg-rose-500',     border: 'border-rose-200' },
};

const attendanceColor = (pct) => {
    if (pct >= 85) return 'text-emerald-600';
    if (pct >= 75) return 'text-blue-600';
    if (pct >= 65) return 'text-amber-600';
    return 'text-rose-600';
};

const attendanceBg = (pct) => {
    if (pct >= 85) return 'bg-emerald-500';
    if (pct >= 75) return 'bg-blue-500';
    if (pct >= 65) return 'bg-amber-500';
    return 'bg-rose-500';
};

const assignmentStatusConfig = {
    'Evaluated':      { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
    'Submitted':      { bg: 'bg-blue-50',    text: 'text-blue-700',    border: 'border-blue-200'    },
    'Pending':        { bg: 'bg-rose-50',    text: 'text-rose-700',    border: 'border-rose-200'    },
    'No Assignment':  { bg: 'bg-gray-50',    text: 'text-gray-400',    border: 'border-gray-200'    },
};

const labStatusConfig = {
    'Checked':   { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
    'Unchecked': { bg: 'bg-amber-50',   text: 'text-amber-700',   border: 'border-amber-200'   },
    'N/A':       { bg: 'bg-gray-50',    text: 'text-gray-400',    border: 'border-gray-200'    },
};

const StatusBadge = ({ status }) => {
    const c = statusConfig[status] || statusConfig['Needs Improvement'];
    return (
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${c.bg} ${c.text} ${c.border}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />
            {status}
        </span>
    );
};

const Avatar = ({ name, size = 'md' }) => {
    const initials = (name || '?').split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
    const sizes = { sm: 'w-8 h-8 text-xs', md: 'w-9 h-9 text-xs', lg: 'w-12 h-12 text-base' };
    const sizeClass = sizes[size] || sizes.md;
    return (
        <div className={`${sizeClass} rounded-full bg-gradient-to-br from-indigo-600 to-blue-700 flex items-center justify-center text-white font-bold shadow-xs shrink-0`}>
            {initials}
        </div>
    );
};

const exportToCSV = (rows) => {
    const headers = ['Roll No', 'Enrollment No', 'Name', 'Division', 'Semester', 'Subject', 'Attendance %', 'Attended/Total', 'Mid-Sem Marks', 'Assignment Status', 'Assignment Marks', 'Lab Manual', 'Overall Status'];
    const csvRows = [
        headers.join(','),
        ...rows.flatMap(g => g._details.map(r => [
            r.rollNumber, r.enrollmentNo, `"${r.name}"`, r.division, r.semester, `"${r.subject}"`,
            r.attendancePct,
            `${r.attendedClasses}/${r.totalClasses}`,
            r.midSemMarks !== null ? `${r.midSemMarks}/${r.midSemMaxMarks}` : '—',
            r.assignmentStatus,
            r.assignmentMarks !== null ? `${r.assignmentMarks}/${r.assignmentMaxMarks}` : '—',
            r.labManualStatus,
            r.status
        ].join(',')))
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'student_progress.csv'; a.click();
    URL.revokeObjectURL(url);
};

const exportToHTML = (rows) => {
    const tableRows = rows.flatMap(g => g._details.map(r => `
        <tr>
            <td>${r.rollNumber}</td><td>${r.enrollmentNo}</td><td>${r.name}</td>
            <td>${r.division}</td><td>${r.semester}</td><td>${r.subject}</td>
            <td>${r.attendancePct}%</td>
            <td>${r.midSemMarks !== null ? `${r.midSemMarks}/${r.midSemMaxMarks}` : '—'}</td>
            <td>${r.assignmentStatus}${r.assignmentMarks !== null ? ` (${r.assignmentMarks}/${r.assignmentMaxMarks})` : ''}</td>
            <td>${r.labManualStatus}</td>
            <td>${r.status}</td>
        </tr>`)).join('');

    const html = `<html><head><title>Student Progress</title><style>
        body{font-family:Arial,sans-serif;padding:20px}
        h1{color:#4f46e5}table{width:100%;border-collapse:collapse;font-size:12px}
        th,td{border:1px solid #e5e7eb;padding:8px 12px;text-align:left}
        th{background:#f9fafb;font-weight:700}tr:nth-child(even){background:#f9fafb}
    </style></head><body>
    <h1>Student Academic Progress Report</h1>
    <p>Generated: ${new Date().toLocaleString('en-IN')}</p>
    <table><thead><tr>
        <th>Roll</th><th>Enrollment</th><th>Name</th><th>Division</th><th>Sem</th>
        <th>Subject</th><th>Attendance</th><th>Mid-Sem</th><th>Assignment</th>
        <th>Lab Manual</th><th>Status</th>
    </tr></thead><tbody>${tableRows}</tbody></table></body></html>`;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'student_progress.html'; a.click();
    URL.revokeObjectURL(url);
};

const TABS = [
    { key: 'overview', label: 'Overview', icon: FaStar },
    { key: 'academic', label: 'Academic Records', icon: FaBookOpen },
    { key: 'assignments', label: 'Assignments', icon: FaClipboardList },
    { key: 'attendance', label: 'Attendance', icon: FaCalendarCheck },
    { key: 'personal', label: 'Personal Information', icon: FaUser },
];

const StudentProgress = () => {
    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const [rows, setRows] = useState([]);
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);

    const [searchTerm, setSearchTerm] = useState('');
    const [filterDivision, setFilterDivision] = useState('');
    const [filterSemester, setFilterSemester] = useState('');
    const [filterSubject, setFilterSubject] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterAttendanceMin, setFilterAttendanceMin] = useState('');
    const [filterAssignmentStatus, setFilterAssignmentStatus] = useState('');

    const [selectedRow, setSelectedRow] = useState(null);
    const [activeTab, setActiveTab] = useState('overview');

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const [progressRes, studentsRes] = await Promise.all([
                    axios.get(`${API}/faculty/student-progress`, config),
                    axios.get(`${API}/faculty/students`, config)
                ]);
                setRows(progressRes.data.rows || []);
                setStudents(studentsRes.data.students || []);
            } catch (err) {
                toast.error('Failed to load student progress data');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    const studentMap = useMemo(() => {
        const map = {};
        students.forEach(s => { map[s._id] = s; });
        return map;
    }, [students]);

    const groupedRows = useMemo(() => {
        const map = {};
        rows.forEach(r => {
            if (!map[r.studentId]) {
                map[r.studentId] = {
                    studentId: r.studentId,
                    rollNumber: r.rollNumber,
                    enrollmentNo: r.enrollmentNo,
                    name: r.name,
                    division: r.division,
                    semester: r.semester,
                    department: r.department,
                    subjects: [],
                    totalAttended: 0,
                    totalClasses: 0,
                    statusRank: 0,
                    _details: []
                };
            }
            const g = map[r.studentId];
            g.subjects.push(r.subject);
            g.totalAttended += (r.attendedClasses || 0);
            g.totalClasses += (r.totalClasses || 0);
            const rankOrder = { 'Needs Improvement': 3, 'Average': 2, 'Good': 1, 'Excellent': 0 };
            g.statusRank = Math.max(g.statusRank, (rankOrder[r.status] || 0));
            g._details.push(r);
        });
        const rankLabel = ['Excellent', 'Good', 'Average', 'Needs Improvement'];
        return Object.values(map).map(g => ({
            ...g,
            attendancePct: g.totalClasses > 0 ? Math.round(g.totalAttended / g.totalClasses * 100) : 0,
            attendedClasses: g.totalAttended,
            status: rankLabel[g.statusRank],
            subjectList: g.subjects.join(', ')
        }));
    }, [rows]);

    const enrichedRows = useMemo(() => {
        return groupedRows.map(g => ({
            ...g,
            ...(studentMap[g.studentId] || {}),
        }));
    }, [groupedRows, studentMap]);

    const uniqueSubjects  = [...new Set(enrichedRows.flatMap(g => g.subjects))].sort();
    const uniqueDivisions = [...new Set(enrichedRows.map(g => g.division))].sort();
    const uniqueSemesters = [...new Set(enrichedRows.map(g => g.semester))].sort((a, b) => a - b);

    const filtered = enrichedRows.filter(g => {
        const term = searchTerm.toLowerCase();
        const matchSearch = !searchTerm ||
            g.name?.toLowerCase().includes(term) ||
            String(g.rollNumber || '').includes(term) ||
            (g.enrollmentNo || '').toLowerCase().includes(term);

        const matchAttendanceMin = !filterAttendanceMin || g.attendancePct >= Number(filterAttendanceMin);

        const worstAssignment = g._details
            .filter(d => !d.isLab)
            .reduce((worst, d) => {
                const rank = { 'Evaluated': 0, 'Submitted': 1, 'Pending': 2, 'No Assignment': 3 };
                return (!worst || rank[d.assignmentStatus] > rank[worst]) ? d.assignmentStatus : worst;
            }, null);
        const matchAssignment = !filterAssignmentStatus || worstAssignment === filterAssignmentStatus;

        return (
            matchSearch && matchAttendanceMin && matchAssignment &&
            (!filterSubject  || g.subjects.includes(filterSubject)) &&
            (!filterDivision || g.division  === filterDivision) &&
            (!filterSemester || String(g.semester) === filterSemester) &&
            (!filterStatus   || g.status    === filterStatus)
        );
    });

    const stats = useMemo(() => {
        const total = enrichedRows.length;
        const excellent = enrichedRows.filter(g => g.status === 'Excellent').length;
        const good = enrichedRows.filter(g => g.status === 'Good').length;
        const needsHelp = enrichedRows.filter(g => g.status === 'Needs Improvement').length;
        const avgAttendance = total
            ? Math.round(enrichedRows.reduce((s, g) => s + g.attendancePct, 0) / total)
            : 0;
        const avgAssignmentCompletion = total
            ? Math.round(enrichedRows.reduce((s, g) => {
                const nonLab = g._details.filter(d => !d.isLab);
                const completed = nonLab.filter(d => d.assignmentStatus === 'Evaluated' || d.assignmentStatus === 'Submitted').length;
                return s + (nonLab.length > 0 ? (completed / nonLab.length) * 100 : 0);
            }, 0) / total)
            : 0;
        return { total, excellent, good, needsHelp, avgAttendance, avgAssignmentCompletion };
    }, [enrichedRows]);

    const clearFilters = () => {
        setSearchTerm(''); setFilterDivision(''); setFilterSemester('');
        setFilterSubject(''); setFilterStatus('');
        setFilterAttendanceMin(''); setFilterAssignmentStatus('');
    };

    const hasActiveFilters = searchTerm || filterDivision || filterSemester || filterSubject || filterStatus || filterAttendanceMin || filterAssignmentStatus;

    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
            <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-400 font-bold text-xs uppercase tracking-wider animate-pulse">Loading Student Performance Data...</p>
        </div>
    );

    return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl shadow-xs">
                        <FaChartLine />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-gray-900">Student Academic Progress</h1>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">
                            Monitor student attendance compliance, coursework evaluation, and overall academic status
                        </p>
                    </div>
                </div>

                {enrichedRows.length > 0 && (
                    <div className="flex items-center gap-2.5 self-end sm:self-auto">
                        <button
                            onClick={() => exportToCSV(filtered)}
                            className="inline-flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition-colors shadow-xs"
                        >
                            <FaFileExcel size={13} /> Export CSV
                        </button>
                        <button
                            onClick={() => exportToHTML(filtered)}
                            className="inline-flex items-center gap-2 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs transition-colors shadow-xs"
                        >
                            <FaFilePdf size={13} /> Export Report
                        </button>
                    </div>
                )}
            </div>

            {/* KPI Summary Cards */}
            {enrichedRows.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">Total Students</span>
                        <span className="text-xl font-black text-gray-900 mt-1 block">{stats.total}</span>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 block">Excellent Standing</span>
                        <span className="text-xl font-black text-emerald-600 mt-1 block">{stats.excellent}</span>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 block">Good Standing</span>
                        <span className="text-xl font-black text-blue-600 mt-1 block">{stats.good}</span>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 block">Needs Attention</span>
                        <span className="text-xl font-black text-rose-600 mt-1 block">{stats.needsHelp}</span>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 block">Avg Attendance</span>
                        <span className={`text-xl font-black mt-1 block ${attendanceColor(stats.avgAttendance)}`}>
                            {stats.avgAttendance}%
                        </span>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 block">Assignments Done</span>
                        <span className="text-xl font-black text-gray-900 mt-1 block">{stats.avgAssignmentCompletion}%</span>
                    </div>
                </div>
            )}

            {/* Filter Bar */}
            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                    <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        placeholder="Search student name, roll number, or enrollment..."
                        className="w-full pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 placeholder:text-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    {searchTerm && (
                        <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                            <FaTimes size={12} />
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <select
                        value={filterDivision}
                        onChange={e => setFilterDivision(e.target.value)}
                        className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                    >
                        <option value="">Division</option>
                        {uniqueDivisions.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>

                    <select
                        value={filterSemester}
                        onChange={e => setFilterSemester(e.target.value)}
                        className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                    >
                        <option value="">Semester</option>
                        {uniqueSemesters.map(s => <option key={s} value={s}>Sem {s}</option>)}
                    </select>

                    <select
                        value={filterSubject}
                        onChange={e => setFilterSubject(e.target.value)}
                        className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                    >
                        <option value="">Subject</option>
                        {uniqueSubjects.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>

                    <select
                        value={filterStatus}
                        onChange={e => setFilterStatus(e.target.value)}
                        className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                    >
                        <option value="">Standing</option>
                        {['Excellent', 'Good', 'Average', 'Needs Improvement'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>

                    <select
                        value={filterAttendanceMin}
                        onChange={e => setFilterAttendanceMin(e.target.value)}
                        className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                    >
                        <option value="">Attendance &ge;</option>
                        {[50, 65, 75, 85].map(v => <option key={v} value={v}>{v}%</option>)}
                    </select>

                    {hasActiveFilters && (
                        <button
                            onClick={clearFilters}
                            className="px-3 py-2 bg-gray-100 hover:bg-rose-50 hover:text-rose-600 text-gray-600 rounded-xl text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                        >
                            <FaTimes size={10} /> Reset
                        </button>
                    )}
                </div>
            </div>

            {/* Students Performance Table */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="w-full overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="bg-gray-50/80 border-b border-gray-100 text-gray-400 uppercase text-[10px] font-bold tracking-wider">
                                <th className="px-5 py-3.5 w-32">Identifier</th>
                                <th className="px-5 py-3.5 min-w-[200px]">Student Name</th>
                                <th className="px-5 py-3.5 w-36">Division</th>
                                <th className="px-5 py-3.5 w-44">Attendance Compliance</th>
                                <th className="px-5 py-3.5 w-36">Assignments</th>
                                <th className="px-5 py-3.5 w-36">Overall Standing</th>
                                <th className="px-5 py-3.5 w-28 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 font-medium">
                            {filtered.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="px-6 py-16 text-center text-gray-400">
                                        <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-2 text-gray-300">
                                            <FaUserGraduate size={20} />
                                        </div>
                                        <p className="font-bold text-gray-500 text-xs">No students match your filter criteria</p>
                                    </td>
                                </tr>
                            ) : (
                                filtered.map((g) => {
                                    const worstAssignment = g._details
                                        .filter(d => !d.isLab)
                                        .reduce((worst, d) => {
                                            const rank = { 'Evaluated': 0, 'Submitted': 1, 'Pending': 2, 'No Assignment': 3 };
                                            return (!worst || rank[d.assignmentStatus] > rank[worst]) ? d.assignmentStatus : worst;
                                        }, null) || 'N/A';

                                    return (
                                        <tr key={g.studentId} className="hover:bg-indigo-50/20 transition-colors">
                                            <td className="px-5 py-3.5">
                                                <div className="font-mono font-bold text-gray-900 text-xs">
                                                    Roll {g.rollNumber || '—'}
                                                </div>
                                                <div className="text-[11px] text-gray-400 font-mono mt-0.5 truncate max-w-[120px]">
                                                    {g.enrollmentNo || '—'}
                                                </div>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <div>
                                                    <span className="font-bold text-gray-900 text-xs block">{g.name}</span>
                                                    <span className="text-[11px] text-gray-400 font-normal truncate block max-w-[180px]">
                                                        {g.email || g.department || 'Enrolled'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded font-bold text-[10px] inline-block whitespace-nowrap">
                                                    {g.division}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="w-20 bg-gray-100 rounded-full h-2 overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full ${attendanceBg(g.attendancePct)}`}
                                                            style={{ width: `${Math.min(g.attendancePct, 100)}%` }}
                                                        />
                                                    </div>
                                                    <span className={`font-bold font-mono text-xs ${attendanceColor(g.attendancePct)}`}>
                                                        {g.attendancePct}%
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                                    (assignmentStatusConfig[worstAssignment] || assignmentStatusConfig['No Assignment']).bg
                                                } ${
                                                    (assignmentStatusConfig[worstAssignment] || assignmentStatusConfig['No Assignment']).text
                                                } ${
                                                    (assignmentStatusConfig[worstAssignment] || assignmentStatusConfig['No Assignment']).border
                                                }`}>
                                                    {worstAssignment}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <StatusBadge status={g.status} />
                                            </td>
                                            <td className="px-5 py-3.5 text-right">
                                                <button
                                                    onClick={() => { setSelectedRow(g); setActiveTab('overview'); }}
                                                    className="p-2 bg-gray-50 hover:bg-blue-50 hover:text-blue-600 text-gray-700 rounded-xl transition-colors border border-gray-200 cursor-pointer"
                                                    aria-label="View student progress dossier"
                                                    title="View student progress dossier"
                                                >
                                                    <FaEye size={13} />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Student Details Modal - Light Professional University Dossier */}
            {selectedRow && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                        {/* Light Professional Header */}
                        <div className="px-6 py-4 bg-white border-b border-gray-100 flex items-center justify-between shrink-0">
                            <div className="flex items-center gap-3.5">
                                <Avatar name={selectedRow.name} size="lg" />
                                <div>
                                    <h3 className="text-base font-black text-gray-900">{selectedRow.name}</h3>
                                    <p className="text-xs text-gray-500 font-medium mt-0.5 flex items-center gap-2 flex-wrap">
                                        <span className="font-bold text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded text-[10px]">
                                            Division {selectedRow.division}
                                        </span>
                                        <span className="text-gray-300">•</span>
                                        <span className="font-semibold text-gray-700">Semester {selectedRow.semester}</span>
                                        <span className="text-gray-300">•</span>
                                        <span className="font-mono text-gray-400">Roll: {selectedRow.rollNumber || 'N/A'}</span>
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setSelectedRow(null)}
                                className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                                aria-label="Close modal"
                            >
                                <FaTimes size={15} />
                            </button>
                        </div>

                        {/* Segmented Tab Navigation */}
                        <div className="px-6 pt-3 pb-2 border-b border-gray-100 flex gap-1 overflow-x-auto shrink-0 bg-gray-50/50">
                            {TABS.map(tab => (
                                <button
                                    key={tab.key}
                                    onClick={() => setActiveTab(tab.key)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                                        activeTab === tab.key
                                            ? 'bg-white text-indigo-600 shadow-2xs'
                                            : 'text-gray-500 hover:text-gray-800'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        {/* Tab Content */}
                        <div className="p-6 overflow-y-auto space-y-4 flex-1 text-xs">
                            {activeTab === 'overview' && (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-3 gap-3">
                                        <div className="bg-gray-50/80 p-3.5 rounded-xl border border-gray-200/70">
                                            <span className="text-[10px] font-bold uppercase text-gray-400 block">Attendance</span>
                                            <span className={`text-xl font-black ${attendanceColor(selectedRow.attendancePct)} block mt-1`}>
                                                {selectedRow.attendancePct}%
                                            </span>
                                            <span className="text-[11px] text-gray-400">
                                                {selectedRow.attendedClasses} / {selectedRow.totalClasses} classes attended
                                            </span>
                                        </div>
                                        <div className="bg-gray-50/80 p-3.5 rounded-xl border border-gray-200/70">
                                            <span className="text-[10px] font-bold uppercase text-gray-400 block">Active Subjects</span>
                                            <span className="text-xl font-black text-gray-900 block mt-1">
                                                {selectedRow.subjects.length} Courses
                                            </span>
                                            <span className="text-[11px] text-gray-400">In current semester</span>
                                        </div>
                                        <div className="bg-gray-50/80 p-3.5 rounded-xl border border-gray-200/70">
                                            <span className="text-[10px] font-bold uppercase text-gray-400 block">Academic Standing</span>
                                            <div className="mt-1">
                                                <StatusBadge status={selectedRow.status} />
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100">
                                            <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider text-gray-400">Course</h4>
                                            <span className="font-bold text-gray-900 text-xs uppercase tracking-wider text-gray-400">Attendance</span>
                                        </div>
                                        <div className="space-y-2">
                                            {selectedRow._details.map((d, i) => (
                                                <div key={i} className="p-3 bg-gray-50/80 rounded-xl border border-gray-200/70 flex items-center justify-between gap-4">
                                                    <div className="min-w-0 flex-1">
                                                        <span className="font-bold text-gray-900 text-xs block leading-tight">{d.subject}</span>
                                                        <span className="text-[11px] text-gray-500 mt-0.5 block">
                                                            {d.attendedClasses}/{d.totalClasses} sessions • {d.assignmentStatus === 'No Assignment' ? 'No assignment' : `Assignment: ${d.assignmentStatus}`}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-3 shrink-0">
                                                        <div className="w-20 bg-gray-200/80 rounded-full h-1.5 overflow-hidden hidden sm:block">
                                                            <div
                                                                className={`h-full rounded-full ${attendanceBg(d.attendancePct)}`}
                                                                style={{ width: `${Math.min(d.attendancePct, 100)}%` }}
                                                            />
                                                        </div>
                                                        <span className={`font-mono font-bold text-xs min-w-[38px] text-right ${attendanceColor(d.attendancePct)}`}>
                                                            {d.attendancePct}%
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'academic' && (
                                <div className="space-y-3">
                                    <h4 className="font-bold text-gray-900 uppercase tracking-wider text-gray-400 text-xs">Course Assessment Breakdown</h4>
                                    <div className="space-y-2">
                                        {selectedRow._details.map((d, i) => (
                                            <div key={i} className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between">
                                                <div>
                                                    <span className="font-bold text-gray-900 text-xs block">{d.subject}</span>
                                                    <span className="text-[11px] text-gray-400">
                                                        Mid-Sem Marks: {d.midSemMarks !== null ? `${d.midSemMarks}/${d.midSemMaxMarks || 50}` : 'Pending'}
                                                    </span>
                                                </div>
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                                    (labStatusConfig[d.labManualStatus] || labStatusConfig['N/A']).bg
                                                }`}>
                                                    Lab: {d.labManualStatus}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {activeTab === 'assignments' && (
                                <div className="space-y-3">
                                    <h4 className="font-bold text-gray-900 uppercase tracking-wider text-gray-400 text-xs">Assignment Submissions</h4>
                                    <div className="space-y-2">
                                        {selectedRow._details.filter(d => !d.isLab).map((d, i) => (
                                            <div key={i} className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between">
                                                <div>
                                                    <span className="font-bold text-gray-900 text-xs block">{d.subject}</span>
                                                    <span className="text-[11px] text-gray-400">
                                                        Status: {d.assignmentStatus}
                                                    </span>
                                                </div>
                                                <span className="font-mono font-bold text-indigo-600">
                                                    {d.assignmentMarks !== null ? `${d.assignmentMarks}/${d.assignmentMaxMarks}` : '—'}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {activeTab === 'attendance' && (
                                <div className="space-y-3">
                                    <h4 className="font-bold text-gray-900 uppercase tracking-wider text-gray-400 text-xs">Attendance Compliance Roster</h4>
                                    <div className="space-y-2">
                                        {selectedRow._details.map((d, i) => (
                                            <div key={i} className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between">
                                                <div>
                                                    <span className="font-bold text-gray-900 text-xs block">{d.subject}</span>
                                                    <span className="text-[11px] text-gray-400">Attended {d.attendedClasses} of {d.totalClasses} total lectures</span>
                                                </div>
                                                <span className={`font-mono font-bold text-xs ${attendanceColor(d.attendancePct)}`}>
                                                    {d.attendancePct}%
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {activeTab === 'personal' && (
                                <div className="space-y-3">
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                                            <span className="text-[10px] font-bold text-gray-400 uppercase block">University Email</span>
                                            <span className="font-semibold text-gray-800 text-xs mt-0.5 block">{selectedRow.email || 'Not registered'}</span>
                                        </div>
                                        <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                                            <span className="text-[10px] font-bold text-gray-400 uppercase block">Phone Number</span>
                                            <span className="font-semibold text-gray-800 text-xs mt-0.5 block">{selectedRow.phoneNumber || 'Not provided'}</span>
                                        </div>
                                        <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                                            <span className="text-[10px] font-bold text-gray-400 uppercase block">Enrollment Number</span>
                                            <span className="font-mono font-semibold text-gray-800 text-xs mt-0.5 block">{selectedRow.enrollmentNo || 'N/A'}</span>
                                        </div>
                                        <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                                            <span className="text-[10px] font-bold text-gray-400 uppercase block">Accommodation</span>
                                            <span className="font-semibold text-gray-800 text-xs mt-0.5 block">{selectedRow.hostelStatus || 'Day Scholar'}</span>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-100 flex justify-end shrink-0">
                            <button
                                onClick={() => setSelectedRow(null)}
                                className="px-5 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-100 cursor-pointer"
                            >
                                Close Details
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentProgress;
