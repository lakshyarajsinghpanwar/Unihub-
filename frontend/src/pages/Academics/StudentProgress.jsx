import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaChartLine, FaSearch, FaTimes, FaEye, FaFilePdf, FaFileExcel,
    FaUserGraduate, FaBookOpen, FaCalendarCheck, FaClipboardList, FaFlask,
    FaEnvelope, FaPhone, FaMapMarkerAlt, FaGraduationCap, FaIdCard, FaUniversity,
    FaUser, FaClock, FaStar, FaTrophy, FaExclamationTriangle, FaPercentage
} from 'react-icons/fa';

const API = 'http://localhost:5001/api/academic';

const statusConfig = {
    'Excellent':         { bg: 'bg-emerald-50',   text: 'text-emerald-700',  dot: 'bg-emerald-500',  border: 'border-emerald-100' },
    'Good':              { bg: 'bg-blue-50',       text: 'text-blue-700',     dot: 'bg-blue-500',     border: 'border-blue-100' },
    'Average':           { bg: 'bg-amber-50',      text: 'text-amber-700',    dot: 'bg-amber-500',    border: 'border-amber-100' },
    'Needs Improvement': { bg: 'bg-rose-50',       text: 'text-rose-700',     dot: 'bg-rose-500',     border: 'border-rose-100' },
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
    'Evaluated':      { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-100' },
    'Submitted':      { bg: 'bg-blue-50',    text: 'text-blue-700',    border: 'border-blue-100'    },
    'Pending':        { bg: 'bg-rose-50',    text: 'text-rose-700',    border: 'border-rose-100'    },
    'No Assignment':  { bg: 'bg-gray-50',    text: 'text-gray-400',    border: 'border-gray-100'    },
};

const labStatusConfig = {
    'Checked':   { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-100' },
    'Unchecked': { bg: 'bg-amber-50',   text: 'text-amber-700',   border: 'border-amber-100'   },
    'N/A':       { bg: 'bg-gray-50',    text: 'text-gray-400',    border: 'border-gray-100'    },
};

const Pill = ({ label, config }) => {
    const c = config?.[label] || { bg: 'bg-gray-50', text: 'text-gray-400', border: 'border-gray-100' };
    return (
        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${c.bg} ${c.text} ${c.border}`}>
            {label}
        </span>
    );
};

const StatusBadge = ({ status }) => {
    const c = statusConfig[status] || statusConfig['Needs Improvement'];
    return (
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold border ${c.bg} ${c.text} ${c.border}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />
            {status}
        </span>
    );
};

const Avatar = ({ name, size = 'md' }) => {
    const initials = (name || '?').split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
    const sizes = { sm: 'w-8 h-8 text-xs', md: 'w-10 h-10 text-sm', lg: 'w-16 h-16 text-xl' };
    const sizeClass = sizes[size] || sizes.md;
    return (
        <div className={`${sizeClass} rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center text-white font-bold shadow-sm flex-shrink-0`}>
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
        h1{color:#059669}table{width:100%;border-collapse:collapse;font-size:12px}
        th,td{border:1px solid #e5e7eb;padding:8px 12px;text-align:left}
        th{background:#f9fafb;font-weight:700}tr:nth-child(even){background:#f9fafb}
    </style></head><body>
    <h1>Student Progress Report</h1>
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
    { key: 'timeline', label: 'Activity Timeline', icon: FaClock },
];

const StudentProgress = () => {
    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const [rows, setRows] = useState([]);
    const [combos, setCombos] = useState([]);
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);

    const [searchTerm, setSearchTerm] = useState('');
    const [filterDivision, setFilterDivision] = useState('');
    const [filterSemester, setFilterSemester] = useState('');
    const [filterSubject, setFilterSubject] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterAttendanceMin, setFilterAttendanceMin] = useState('');
    const [filterAttendanceMax, setFilterAttendanceMax] = useState('');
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
                setCombos(progressRes.data.combos || []);
                setStudents(studentsRes.data.students || []);
            } catch (err) {
                toast.error('Failed to load student data');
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
        const matchAttendanceMax = !filterAttendanceMax || g.attendancePct <= Number(filterAttendanceMax);

        const worstAssignment = g._details
            .filter(d => !d.isLab)
            .reduce((worst, d) => {
                const rank = { 'Evaluated': 0, 'Submitted': 1, 'Pending': 2, 'No Assignment': 3 };
                return (!worst || rank[d.assignmentStatus] > rank[worst]) ? d.assignmentStatus : worst;
            }, null);
        const matchAssignment = !filterAssignmentStatus || worstAssignment === filterAssignmentStatus;

        return (
            matchSearch && matchAttendanceMin && matchAttendanceMax && matchAssignment &&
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
        setFilterAttendanceMin(''); setFilterAttendanceMax('');
        setFilterAssignmentStatus('');
    };

    const getWorstAssignment = (details) => {
        return details.filter(d => !d.isLab).reduce((worst, d) => {
            const rank = { 'Evaluated': 0, 'Submitted': 1, 'Pending': 2, 'No Assignment': 3 };
            return (!worst || rank[d.assignmentStatus] > rank[worst]) ? d.assignmentStatus : worst;
        }, null);
    };

    const hasActiveFilters = searchTerm || filterDivision || filterSemester || filterSubject || filterStatus || filterAttendanceMin || filterAttendanceMax || filterAssignmentStatus;

    if (loading) return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen">
            <div className="mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <div className="w-64 h-10 bg-gray-200 rounded-xl animate-pulse" />
                    <div className="w-80 h-4 bg-gray-100 rounded-lg mt-3 animate-pulse" />
                </div>
                <div className="flex gap-2">
                    <div className="w-28 h-10 bg-gray-200 rounded-xl animate-pulse" />
                    <div className="w-28 h-10 bg-gray-200 rounded-xl animate-pulse" />
                </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
                {[...Array(6)].map((_, i) => (
                    <div key={i} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
                        <div className="w-16 h-3 bg-gray-100 rounded animate-pulse mb-3" />
                        <div className="w-12 h-8 bg-gray-200 rounded animate-pulse mb-2" />
                        <div className="w-full h-1.5 bg-gray-100 rounded-full animate-pulse" />
                    </div>
                ))}
            </div>
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-50">
                    <div className="w-40 h-4 bg-gray-100 rounded animate-pulse" />
                </div>
                {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex items-center gap-4 px-6 py-5 border-b border-gray-50">
                        <div className="w-10 h-10 bg-gray-100 rounded-full animate-pulse flex-shrink-0" />
                        <div className="flex-1 space-y-2">
                            <div className="w-48 h-4 bg-gray-100 rounded animate-pulse" />
                            <div className="w-24 h-3 bg-gray-50 rounded animate-pulse" />
                        </div>
                        <div className="w-16 h-4 bg-gray-50 rounded animate-pulse" />
                        <div className="w-20 h-4 bg-gray-50 rounded animate-pulse" />
                        <div className="w-20 h-6 bg-gray-100 rounded-full animate-pulse" />
                        <div className="w-8 h-8 bg-gray-100 rounded-lg animate-pulse" />
                    </div>
                ))}
            </div>
        </div>
    );

    return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">

            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl md:text-4xl font-black text-gray-900 flex items-center gap-3">
                        <span className="p-3 bg-gradient-to-br from-emerald-600 to-emerald-500 rounded-2xl shadow-lg shadow-emerald-200">
                            <FaChartLine className="text-white" size={22} />
                        </span>
                        Student Progress
                    </h1>
                    <p className="text-gray-400 mt-2 ml-1 font-medium text-sm">
                        Monitor academic performance, attendance, assignments and student records.
                    </p>
                </div>
                {enrichedRows.length > 0 && (
                    <div className="flex gap-2">
                        <button onClick={() => exportToCSV(filtered)}
                            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-xs hover:bg-emerald-700 transition-all shadow-sm shadow-emerald-200 hover:shadow-md">
                            <FaFileExcel size={13} /> Export CSV
                        </button>
                        <button onClick={() => exportToHTML(filtered)}
                            className="flex items-center gap-2 px-4 py-2.5 bg-rose-600 text-white rounded-xl font-bold text-xs hover:bg-rose-700 transition-all shadow-sm shadow-rose-200 hover:shadow-md">
                            <FaFilePdf size={13} /> Export PDF
                        </button>
                    </div>
                )}
            </div>

            {enrichedRows.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                    {[
                        { label: 'Total Students', value: stats.total, icon: FaUserGraduate, color: 'text-gray-900', bg: 'bg-white', border: 'border-gray-100', barColor: 'bg-gray-400', barPct: 100 },
                        { label: 'Excellent', value: stats.excellent, icon: FaTrophy, color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-100', barColor: 'bg-emerald-500', barPct: stats.total ? (stats.excellent / stats.total) * 100 : 0 },
                        { label: 'Good', value: stats.good, icon: FaStar, color: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-100', barColor: 'bg-blue-500', barPct: stats.total ? (stats.good / stats.total) * 100 : 0 },
                        { label: 'Needs Improvement', value: stats.needsHelp, icon: FaExclamationTriangle, color: 'text-rose-700', bg: 'bg-rose-50', border: 'border-rose-100', barColor: 'bg-rose-500', barPct: stats.total ? (stats.needsHelp / stats.total) * 100 : 0 },
                        { label: 'Avg Attendance', value: `${stats.avgAttendance}%`, icon: FaPercentage, color: attendanceColor(stats.avgAttendance), bg: 'bg-blue-50', border: 'border-blue-100', barColor: attendanceBg(stats.avgAttendance), barPct: stats.avgAttendance },
                        { label: 'Assignment Completion', value: `${stats.avgAssignmentCompletion}%`, icon: FaClipboardList, color: stats.avgAssignmentCompletion >= 70 ? 'text-emerald-700' : stats.avgAssignmentCompletion >= 50 ? 'text-amber-700' : 'text-rose-700', bg: 'bg-amber-50', border: 'border-amber-100', barColor: stats.avgAssignmentCompletion >= 70 ? 'bg-emerald-500' : stats.avgAssignmentCompletion >= 50 ? 'bg-amber-500' : 'bg-rose-500', barPct: stats.avgAssignmentCompletion },
                    ].map(stat => {
                        const Icon = stat.icon;
                        return (
                            <div key={stat.label} className={`${stat.bg} rounded-2xl p-5 border ${stat.border} shadow-sm hover:shadow-md transition-shadow`}>
                                <div className="flex items-center justify-between mb-3">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{stat.label}</p>
                                    <Icon className="text-gray-300" size={16} />
                                </div>
                                <p className={`text-2xl font-black ${stat.color}`}>{stat.value}</p>
                                <div className="mt-3 w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                    <div className={`h-full rounded-full ${stat.barColor} transition-all duration-500`} style={{ width: `${Math.min(stat.barPct, 100)}%` }} />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-3">
                    <div className="relative xl:col-span-2">
                        <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-300" size={12} />
                        <input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                            placeholder="Search name, roll, enrollment..."
                            className="w-full pl-9 pr-3 py-2.5 bg-gray-50 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-emerald-500 ring-1 ring-gray-100 transition" />
                    </div>
                    <select value={filterDivision} onChange={e => setFilterDivision(e.target.value)}
                        className="px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-emerald-500 transition">
                        <option value="">Division</option>
                        {uniqueDivisions.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                    <select value={filterSemester} onChange={e => setFilterSemester(e.target.value)}
                        className="px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-emerald-500 transition">
                        <option value="">Semester</option>
                        {uniqueSemesters.map(s => <option key={s} value={s}>Sem {s}</option>)}
                    </select>
                    <select value={filterSubject} onChange={e => setFilterSubject(e.target.value)}
                        className="px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-emerald-500 transition">
                        <option value="">Subject</option>
                        {uniqueSubjects.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
                        className="px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-emerald-500 transition">
                        <option value="">Status</option>
                        {['Excellent', 'Good', 'Average', 'Needs Improvement'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select value={filterAttendanceMin} onChange={e => setFilterAttendanceMin(e.target.value)}
                        className="px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-emerald-500 transition">
                        <option value="">Attend &ge;</option>
                        {[0, 25, 50, 65, 75, 85].map(v => <option key={v} value={v}>{v}%</option>)}
                    </select>
                    <select value={filterAssignmentStatus} onChange={e => setFilterAssignmentStatus(e.target.value)}
                        className="px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-emerald-500 transition">
                        <option value="">Assignment</option>
                        {['Evaluated', 'Submitted', 'Pending', 'No Assignment'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    {hasActiveFilters && (
                        <button onClick={clearFilters}
                            className="px-3 py-2.5 bg-gray-100 text-gray-500 rounded-xl text-sm font-bold hover:bg-rose-50 hover:text-rose-600 transition-all flex items-center justify-center gap-1.5">
                            <FaTimes size={10} /> Reset
                        </button>
                    )}
                </div>
            </div>

            {enrichedRows.length === 0 ? (
                <div className="bg-white rounded-3xl border border-gray-100 shadow-sm flex flex-col items-center justify-center py-24 gap-4">
                    <FaChartLine className="text-gray-200" size={56} />
                    <h3 className="text-xl font-bold text-gray-400">No student data</h3>
                    <p className="text-sm text-gray-300">Ensure the timetable is published with your subject assignments.</p>
                </div>
            ) : (
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="px-6 py-4 border-b border-gray-50 flex justify-between items-center">
                        <p className="text-sm font-bold text-gray-400">
                            Showing <span className="text-gray-800">{filtered.length}</span> of {enrichedRows.length} students
                        </p>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="bg-gray-50/50 border-b border-gray-100">
                                    {['', 'Roll No', 'Enrollment', 'Student Name', 'Division', 'Sem', 'Subjects', 'Attendance', 'Assignment', 'Status', ''].map(h => (
                                        <th key={h} className="px-4 py-3.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider text-left whitespace-nowrap">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filtered.length === 0 ? (
                                    <tr><td colSpan={11} className="text-center py-16 text-gray-300 font-bold text-sm">No records match the filters</td></tr>
                                ) : filtered.map(g => {
                                    const nonLabCount = g._details.filter(d => !d.isLab).length;
                                    const worstAssignment = getWorstAssignment(g._details);
                                    return (
                                        <tr key={g.studentId} className="hover:bg-emerald-50/20 transition-colors group cursor-pointer" onClick={() => { setSelectedRow(g); setActiveTab('overview'); }}>
                                            <td className="px-4 py-3"><Avatar name={g.name} size="sm" /></td>
                                            <td className="px-4 py-3 font-bold text-gray-500 text-sm">{g.rollNumber ?? '—'}</td>
                                            <td className="px-4 py-3 text-xs font-medium text-gray-400">{g.enrollmentNo || '—'}</td>
                                            <td className="px-4 py-3 min-w-[180px]">
                                                <div className="font-bold text-gray-900 text-sm leading-tight">{g.name}</div>
                                                {g.email && <div className="text-[10px] text-gray-400 font-medium mt-0.5">{g.email}</div>}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-md text-[10px] font-bold">{g.division}</span>
                                            </td>
                                            <td className="px-4 py-3 text-xs font-bold text-gray-500">{g.semester}</td>
                                            <td className="px-4 py-3">
                                                <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold">{g.subjects.length}</span>
                                            </td>
                                            <td className="px-4 py-3 min-w-[100px]">
                                                <div className="flex items-center gap-2">
                                                    <span className={`text-sm font-bold ${attendanceColor(g.attendancePct)}`}>{g.attendancePct}%</span>
                                                    <div className="w-12 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                                        <div className={`h-full rounded-full ${attendanceBg(g.attendancePct)}`} style={{ width: `${g.attendancePct}%` }} />
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                {nonLabCount > 0 ? <Pill label={worstAssignment} config={assignmentStatusConfig} /> : <span className="text-[10px] text-gray-300 font-bold">—</span>}
                                            </td>
                                            <td className="px-4 py-3"><StatusBadge status={g.status} /></td>
                                            <td className="px-4 py-3">
                                                <button onClick={e => { e.stopPropagation(); setSelectedRow(g); setActiveTab('overview'); }}
                                                    className="p-2 bg-gray-50 text-gray-400 rounded-xl hover:bg-emerald-50 hover:text-emerald-600 transition-all opacity-0 group-hover:opacity-100" title="View Details">
                                                    <FaEye size={14} />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {selectedRow && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedRow(null)}>
                    <div className="bg-white rounded-3xl w-full max-w-5xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()} style={{ width: 'min(95vw, 1200px)' }}>
                        <div className="bg-gradient-to-br from-emerald-700 via-emerald-600 to-emerald-500 px-8 pt-8 pb-6 flex-shrink-0">
                            <div className="flex justify-between items-start">
                                <div className="flex items-center gap-5">
                                    <Avatar name={selectedRow.name} size="lg" />
                                    <div>
                                        <h2 className="text-2xl font-black text-white">{selectedRow.name}</h2>
                                        <p className="text-emerald-100 text-sm font-semibold mt-1">{selectedRow.enrollmentNo}</p>
                                        <div className="flex flex-wrap gap-2 mt-3">
                                            <span className="px-3 py-1 bg-white/15 text-white rounded-full text-[10px] font-bold backdrop-blur border border-white/10">{selectedRow.department}</span>
                                            <span className="px-3 py-1 bg-white/15 text-white rounded-full text-[10px] font-bold backdrop-blur border border-white/10">{selectedRow.division}</span>
                                            <span className="px-3 py-1 bg-white/15 text-white rounded-full text-[10px] font-bold backdrop-blur border border-white/10">Sem {selectedRow.semester}</span>
                                        </div>
                                    </div>
                                </div>
                                <button onClick={() => setSelectedRow(null)} className="p-2 bg-white/10 rounded-xl hover:bg-white/20 transition-all text-white"><FaTimes size={16} /></button>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 mt-4">
                                <StatusBadge status={selectedRow.status} />
                                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold border ${selectedRow.attendancePct >= 75 ? 'bg-emerald-500/20 text-emerald-100 border-emerald-400/30' : 'bg-amber-500/20 text-amber-100 border-amber-400/30'}`}>
                                    <FaCalendarCheck size={11} /> {selectedRow.attendancePct}% Attendance
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold bg-white/10 text-white border border-white/10">
                                    <FaBookOpen size={11} /> {selectedRow.subjects.length} Subject{selectedRow.subjects.length !== 1 ? 's' : ''}
                                </span>
                            </div>
                        </div>

                        <div className="flex border-b border-gray-100 bg-gray-50/50 px-8 flex-shrink-0 overflow-x-auto">
                            {TABS.map(tab => {
                                const Icon = tab.icon;
                                return (
                                    <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                                        className={`flex items-center gap-2 px-4 py-3 text-xs font-bold border-b-2 transition-all whitespace-nowrap ${activeTab === tab.key ? 'text-emerald-700 border-emerald-600 bg-emerald-50/50' : 'text-gray-400 border-transparent hover:text-gray-600 hover:border-gray-200'}`}>
                                        <Icon size={12} /> {tab.label}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="flex-1 overflow-y-auto p-8">
                            {activeTab === 'overview' && <OverviewTab student={selectedRow} />}
                            {activeTab === 'academic' && <AcademicTab student={selectedRow} />}
                            {activeTab === 'assignments' && <AssignmentsTab student={selectedRow} />}
                            {activeTab === 'attendance' && <AttendanceTab student={selectedRow} />}
                            {activeTab === 'personal' && <PersonalTab student={selectedRow} />}
                            {activeTab === 'timeline' && <TimelineTab student={selectedRow} />}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const OverviewTab = ({ student }) => {
    const nonLab = student._details.filter(d => !d.isLab);
    const lab = student._details.filter(d => d.isLab);
    const completedAssignments = nonLab.filter(d => d.assignmentStatus === 'Evaluated' || d.assignmentStatus === 'Submitted').length;
    const midSemEntered = nonLab.filter(d => d.midSemMarks !== null).length;

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-emerald-50 rounded-2xl p-5 border border-emerald-100">
                    <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-1">Attendance</p>
                    <p className={`text-3xl font-black ${attendanceColor(student.attendancePct)}`}>{student.attendancePct}%</p>
                    <p className="text-[11px] text-gray-400 font-medium mt-1">{student.attendedClasses}/{student.totalClasses} classes</p>
                </div>
                <div className="bg-blue-50 rounded-2xl p-5 border border-blue-100">
                    <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider mb-1">Subjects</p>
                    <p className="text-3xl font-black text-blue-700">{student.subjects.length}</p>
                    <p className="text-[11px] text-gray-400 font-medium mt-1">{nonLab.length} theory &middot; {lab.length} lab</p>
                </div>
                <div className="bg-amber-50 rounded-2xl p-5 border border-amber-100">
                    <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider mb-1">Assignments</p>
                    <p className="text-3xl font-black text-amber-700">{completedAssignments}/{nonLab.length}</p>
                    <p className="text-[11px] text-gray-400 font-medium mt-1">Completed</p>
                </div>
                <div className="bg-purple-50 rounded-2xl p-5 border border-purple-100">
                    <p className="text-[10px] font-bold text-purple-600 uppercase tracking-wider mb-1">Mid-Sem</p>
                    <p className="text-3xl font-black text-purple-700">{midSemEntered}/{nonLab.length}</p>
                    <p className="text-[11px] text-gray-400 font-medium mt-1">Subjects entered</p>
                </div>
            </div>

            <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Current Semester Subjects</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {student._details.map(d => (
                        <div key={d.subject} className="bg-gray-50 rounded-xl p-4 border border-gray-100 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                {d.isLab ? <FaFlask className="text-purple-400" size={12} /> : <FaBookOpen className="text-blue-400" size={12} />}
                                <div>
                                    <p className="text-sm font-bold text-gray-900">{d.subject}</p>
                                    <p className="text-[10px] text-gray-400 font-medium">{d.isLab ? 'Lab' : 'Theory'}</p>
                                </div>
                            </div>
                            <StatusBadge status={d.status} />
                        </div>
                    ))}
                </div>
            </div>

            <div className="bg-gradient-to-r from-emerald-50 to-emerald-50/30 rounded-2xl p-6 border border-emerald-100">
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Overall Performance</p>
                        <p className="text-2xl font-black text-gray-900 mt-1">{student.status}</p>
                        <p className="text-sm text-gray-500 mt-1">
                            {student.status === 'Excellent' ? 'Outstanding performance across all subjects' :
                             student.status === 'Good' ? 'Good performance with room for improvement' :
                             student.status === 'Average' ? 'Average performance, needs more attention' :
                             'Significant improvement needed across multiple areas'}
                        </p>
                    </div>
                    <span className={`p-4 rounded-2xl ${statusConfig[student.status]?.bg || 'bg-gray-50'}`}>
                        <FaTrophy className={`text-3xl ${statusConfig[student.status]?.text || 'text-gray-400'}`} />
                    </span>
                </div>
            </div>
        </div>
    );
};

const AcademicTab = ({ student }) => {
    return (
        <div className="space-y-4">
            {student._details.map(d => {
                const sCfg = statusConfig[d.status] || statusConfig['Needs Improvement'];
                return (
                    <div key={d.subject} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                        <div className={`px-6 py-3 flex items-center justify-between border-b ${sCfg.bg}`}>
                            <div className="flex items-center gap-2.5">
                                {d.isLab ? <FaFlask className="text-purple-500" size={14} /> : <FaBookOpen className="text-blue-500" size={14} />}
                                <span className="font-bold text-gray-900">{d.subject}</span>
                                {d.isLab && <span className="text-[10px] font-bold text-purple-600 bg-purple-100 px-2 py-0.5 rounded-full">Lab</span>}
                            </div>
                            <StatusBadge status={d.status} />
                        </div>
                        <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-gray-50 rounded-xl p-4">
                                <div className="flex items-center gap-1.5 mb-2">
                                    <FaCalendarCheck className="text-emerald-500" size={11} />
                                    <span className="text-[10px] font-bold text-gray-400 uppercase">Attendance</span>
                                </div>
                                <p className={`text-xl font-black ${attendanceColor(d.attendancePct)}`}>{d.attendancePct}%</p>
                                <p className="text-[11px] text-gray-400 font-medium">{d.attendedClasses}/{d.totalClasses} classes</p>
                                <div className="w-full h-1.5 bg-gray-200 rounded-full mt-2 overflow-hidden">
                                    <div className={`h-full rounded-full ${attendanceBg(d.attendancePct)}`} style={{ width: `${d.attendancePct}%` }} />
                                </div>
                            </div>
                            {!d.isLab && (
                                <div className="bg-gray-50 rounded-xl p-4">
                                    <div className="flex items-center gap-1.5 mb-2">
                                        <FaGraduationCap className="text-blue-500" size={11} />
                                        <span className="text-[10px] font-bold text-gray-400 uppercase">Mid-Sem Marks</span>
                                    </div>
                                    <p className={`text-xl font-black ${d.midSemMarks !== null ? 'text-blue-600' : 'text-gray-300'}`}>
                                        {d.midSemMarks !== null ? `${d.midSemMarks}/${d.midSemMaxMarks}` : '—'}
                                    </p>
                                    {d.midSemMarks !== null && (
                                        <p className="text-[11px] text-gray-400 font-medium mt-1">
                                            {Math.round((d.midSemMarks / d.midSemMaxMarks) * 100)}% score
                                        </p>
                                    )}
                                </div>
                            )}
                            {!d.isLab && (
                                <div className="bg-gray-50 rounded-xl p-4">
                                    <div className="flex items-center gap-1.5 mb-2">
                                        <FaClipboardList className="text-amber-500" size={11} />
                                        <span className="text-[10px] font-bold text-gray-400 uppercase">Assignment</span>
                                    </div>
                                    <div className="mb-1"><Pill label={d.assignmentStatus} config={assignmentStatusConfig} /></div>
                                    {d.assignmentMarks !== null && (
                                        <p className="text-xs font-bold text-emerald-600 mt-1">{d.assignmentMarks}/{d.assignmentMaxMarks} marks</p>
                                    )}
                                </div>
                            )}
                            {d.isLab && (
                                <div className="bg-gray-50 rounded-xl p-4">
                                    <div className="flex items-center gap-1.5 mb-2">
                                        <FaFlask className="text-purple-500" size={11} />
                                        <span className="text-[10px] font-bold text-gray-400 uppercase">Lab Manual</span>
                                    </div>
                                    <Pill label={d.labManualStatus} config={labStatusConfig} />
                                </div>
                            )}
                            <div className="bg-gray-50 rounded-xl p-4">
                                <div className="flex items-center gap-1.5 mb-2">
                                    <FaIdCard className="text-indigo-500" size={11} />
                                    <span className="text-[10px] font-bold text-gray-400 uppercase">Internal Marks</span>
                                </div>
                                <p className="text-xl font-black text-gray-300">—</p>
                                <p className="text-[11px] text-gray-300 font-medium mt-1">Faculty remarks</p>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

const AssignmentsTab = ({ student }) => {
    const nonLab = student._details.filter(d => !d.isLab);
    if (nonLab.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
                <FaClipboardList className="text-gray-200" size={48} />
                <p className="text-gray-400 font-bold">No theory subjects with assignments</p>
            </div>
        );
    }
    return (
        <div className="space-y-3">
            {nonLab.map(d => (
                <div key={d.subject} className="bg-gray-50 rounded-xl p-5 border border-gray-100">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                            <FaBookOpen className="text-blue-400" size={12} />
                            <span className="font-bold text-gray-900 text-sm">{d.subject}</span>
                        </div>
                        <Pill label={d.assignmentStatus} config={assignmentStatusConfig} />
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase">Status</p>
                            <p className="text-sm font-bold text-gray-700">{d.assignmentStatus}</p>
                        </div>
                        <div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase">Marks</p>
                            <p className="text-sm font-bold text-gray-700">{d.assignmentMarks !== null ? `${d.assignmentMarks}/${d.assignmentMaxMarks}` : '—'}</p>
                        </div>
                        <div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase">Deadline</p>
                            <p className="text-sm font-bold text-gray-300">—</p>
                        </div>
                        <div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase">Late Submission</p>
                            <p className="text-sm font-bold text-gray-300">—</p>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
};

const AttendanceTab = ({ student }) => {
    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-50 to-blue-50/30 rounded-2xl p-6 border border-blue-100">
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Overall Attendance</p>
                        <p className={`text-4xl font-black mt-1 ${attendanceColor(student.attendancePct)}`}>{student.attendancePct}%</p>
                        <p className="text-sm text-gray-500 mt-1">{student.attendedClasses} attended out of {student.totalClasses} total classes</p>
                    </div>
                    <span className="p-4 bg-white/50 rounded-2xl">
                        <FaCalendarCheck className={`text-4xl ${attendanceColor(student.attendancePct)}`} />
                    </span>
                </div>
                <div className="w-full h-2.5 bg-white/50 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${attendanceBg(student.attendancePct)} transition-all duration-500`} style={{ width: `${student.attendancePct}%` }} />
                </div>
            </div>

            <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Subject-wise Attendance</h4>
                <div className="space-y-3">
                    {student._details.map(d => (
                        <div key={d.subject} className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                    {d.isLab ? <FaFlask className="text-purple-400" size={11} /> : <FaBookOpen className="text-blue-400" size={11} />}
                                    <span className="text-sm font-bold text-gray-900">{d.subject}</span>
                                </div>
                                <span className={`text-sm font-bold ${attendanceColor(d.attendancePct)}`}>{d.attendancePct}%</span>
                            </div>
                            <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                <div className={`h-full rounded-full ${attendanceBg(d.attendancePct)}`} style={{ width: `${d.attendancePct}%` }} />
                            </div>
                            <p className="text-[10px] text-gray-400 font-medium mt-1">{d.attendedClasses}/{d.totalClasses} classes</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

const PersonalTab = ({ student }) => {
    const fields = [
        { label: 'Enrollment No', value: student.enrollmentNo, icon: FaIdCard },
        { label: 'Roll Number', value: student.rollNumber, icon: FaUser },
        { label: 'Department', value: student.department, icon: FaUniversity },
        { label: 'Course', value: student.course, icon: FaGraduationCap },
        { label: 'Program', value: student.programs, icon: FaBookOpen },
        { label: 'Semester', value: student.semester, icon: FaCalendarCheck },
        { label: 'Division', value: student.division, icon: FaClipboardList },
    ];

    return (
        <div className="space-y-6">
            <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Academic Information</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {fields.map(f => {
                        const Icon = f.icon;
                        return (
                            <div key={f.label} className="bg-gray-50 rounded-xl p-4 flex items-center gap-3 border border-gray-100">
                                <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center flex-shrink-0">
                                    <Icon className="text-emerald-600" size={14} />
                                </div>
                                <div>
                                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">{f.label}</p>
                                    <p className="text-sm font-bold text-gray-900 mt-0.5">{f.value || '—'}</p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Contact Information</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="bg-gray-50 rounded-xl p-4 flex items-center gap-3 border border-gray-100">
                        <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
                            <FaEnvelope className="text-blue-600" size={14} />
                        </div>
                        <div>
                            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">University Email</p>
                            <p className="text-sm font-bold text-gray-900 mt-0.5">{student.email || 'Not provided'}</p>
                        </div>
                    </div>
                    <div className="bg-gray-50 rounded-xl p-4 flex items-center gap-3 border border-gray-100">
                        <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center flex-shrink-0">
                            <FaPhone className="text-amber-600" size={14} />
                        </div>
                        <div>
                            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Phone Number</p>
                            <p className="text-sm font-bold text-gray-900 mt-0.5">{student.phoneNumber || 'Not provided'}</p>
                        </div>
                    </div>
                    <div className="bg-gray-50 rounded-xl p-4 flex items-center gap-3 border border-gray-100 md:col-span-2">
                        <div className="w-9 h-9 rounded-lg bg-rose-50 flex items-center justify-center flex-shrink-0">
                            <FaMapMarkerAlt className="text-rose-600" size={14} />
                        </div>
                        <div>
                            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Current Address</p>
                            <p className="text-sm font-bold text-gray-900 mt-0.5">{student.currentAddress || 'Not provided'}</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const TimelineTab = ({ student }) => {
    const items = [];
    student._details.forEach(d => {
        items.push({ type: 'enrolled', subject: d.subject, detail: `${d.isLab ? 'Lab' : 'Theory'} subject enrolled`, icon: FaBookOpen, color: 'blue' });
        if (d.attendedClasses > 0) items.push({ type: 'attendance', subject: d.subject, detail: `Attendance recorded: ${d.attendedClasses}/${d.totalClasses} classes`, icon: FaCalendarCheck, color: 'emerald' });
        if (d.midSemMarks !== null) items.push({ type: 'marks', subject: d.subject, detail: `Mid-sem marks updated: ${d.midSemMarks}/${d.midSemMaxMarks}`, icon: FaGraduationCap, color: 'purple' });
        if (d.assignmentStatus === 'Submitted' || d.assignmentStatus === 'Evaluated') items.push({ type: 'assignment', subject: d.subject, detail: `Assignment ${d.assignmentStatus.toLowerCase()}${d.assignmentMarks !== null ? `: ${d.assignmentMarks}/${d.assignmentMaxMarks} marks` : ''}`, icon: FaClipboardList, color: 'amber' });
        if (d.labManualStatus === 'Checked') items.push({ type: 'lab', subject: d.subject, detail: 'Lab manual checked', icon: FaFlask, color: 'purple' });
    });

    items.sort((a, b) => {
        const order = { marks: 0, assignment: 1, lab: 2, attendance: 3, enrolled: 4 };
        return (order[a.type] || 0) - (order[b.type] || 0);
    });

    if (items.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
                <FaClock className="text-gray-200" size={48} />
                <p className="text-gray-400 font-bold">No activity data available</p>
            </div>
        );
    }

    return (
        <div className="relative">
            <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-100" />
            <div className="space-y-0">
                {items.map((item, i) => {
                    const Icon = item.icon;
                    const colorMap = { blue: 'bg-blue-500', emerald: 'bg-emerald-500', purple: 'bg-purple-500', amber: 'bg-amber-500', rose: 'bg-rose-500' };
                    return (
                        <div key={i} className="relative flex items-start gap-4 pb-6 pl-0">
                            <div className={`relative z-10 w-8 h-8 rounded-full ${colorMap[item.color] || 'bg-gray-400'} flex items-center justify-center flex-shrink-0 shadow-sm`}>
                                <Icon className="text-white" size={12} />
                            </div>
                            <div className="flex-1 pt-1">
                                <p className="text-sm font-bold text-gray-900">{item.subject}</p>
                                <p className="text-xs text-gray-500">{item.detail}</p>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default StudentProgress;
