import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaChartLine, FaSearch, FaTimes, FaEye, FaFilePdf, FaFileExcel,
    FaUserGraduate, FaBookOpen, FaCalendarCheck, FaClipboardList, FaFlask
} from 'react-icons/fa';

const API = 'http://localhost:5001/api/academic';

// ── Helpers ──────────────────────────────────────────────────────────────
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
        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${c.bg} ${c.text} ${c.border}`}>
            {label}
        </span>
    );
};

// ── Export helpers ────────────────────────────────────────────────────────
const exportToCSV = (rows) => {
    const headers = ['Roll No', 'Enrollment No', 'Name', 'Division', 'Semester', 'Subject', 'Attendance %', 'Attended/Total', 'Mid-Sem Marks', 'Assignment Status', 'Assignment Marks', 'Lab Manual', 'Overall Status'];
    const csvRows = [
        headers.join(','),
        ...rows.map(r => [
            r.rollNumber, r.enrollmentNo, `"${r.name}"`, r.division, r.semester, `"${r.subject}"`,
            r.attendancePct,
            `${r.attendedClasses}/${r.totalClasses}`,
            r.midSemMarks !== null ? `${r.midSemMarks}/${r.midSemMaxMarks}` : '—',
            r.assignmentStatus,
            r.assignmentMarks !== null ? `${r.assignmentMarks}/${r.assignmentMaxMarks}` : '—',
            r.labManualStatus,
            r.status
        ].join(','))
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'student_progress.csv'; a.click();
    URL.revokeObjectURL(url);
};

const exportToHTML = (rows) => {
    const tableRows = rows.map(r => `
        <tr>
            <td>${r.rollNumber}</td><td>${r.enrollmentNo}</td><td>${r.name}</td>
            <td>${r.division}</td><td>${r.semester}</td><td>${r.subject}</td>
            <td>${r.attendancePct}%</td>
            <td>${r.midSemMarks !== null ? `${r.midSemMarks}/${r.midSemMaxMarks}` : '—'}</td>
            <td>${r.assignmentStatus}${r.assignmentMarks !== null ? ` (${r.assignmentMarks}/${r.assignmentMaxMarks})` : ''}</td>
            <td>${r.labManualStatus}</td>
            <td>${r.status}</td>
        </tr>`).join('');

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

// ── Main Component ────────────────────────────────────────────────────────
const StudentProgress = () => {
    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const [rows, setRows] = useState([]);
    const [combos, setCombos] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [filterSubject, setFilterSubject] = useState('');
    const [filterDivision, setFilterDivision] = useState('');
    const [filterSemester, setFilterSemester] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [searchTerm, setSearchTerm] = useState('');

    // Detail modal
    const [selectedRow, setSelectedRow] = useState(null);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const res = await axios.get(`${API}/faculty/student-progress`, config);
                setRows(res.data.rows || []);
                setCombos(res.data.combos || []);
            } catch (err) {
                toast.error('Failed to load student progress');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    // ── Derived filter options ────────────────────────────────────────────
    const uniqueSubjects  = [...new Set(combos.map(c => c.subject))].sort();
    const uniqueDivisions = [...new Set(combos.map(c => c.division))].sort();
    const uniqueSemesters = [...new Set(combos.map(c => c.semester))].sort((a, b) => a - b);

    // ── Filtered rows ─────────────────────────────────────────────────────
    const filtered = rows.filter(r => {
        const term = searchTerm.toLowerCase();
        const matchSearch = !searchTerm ||
            r.name?.toLowerCase().includes(term) ||
            String(r.rollNumber || '').includes(term) ||
            (r.enrollmentNo || '').toLowerCase().includes(term);
        return (
            matchSearch &&
            (!filterSubject  || r.subject   === filterSubject) &&
            (!filterDivision || r.division  === filterDivision) &&
            (!filterSemester || String(r.semester) === filterSemester) &&
            (!filterStatus   || r.status    === filterStatus)
        );
    });

    // ── Summary stats ─────────────────────────────────────────────────────
    const stats = {
        total:           rows.length,
        excellent:       rows.filter(r => r.status === 'Excellent').length,
        needsHelp:       rows.filter(r => r.status === 'Needs Improvement').length,
        avgAttendance:   rows.length ? Math.round(rows.reduce((s, r) => s + r.attendancePct, 0) / rows.length) : 0,
    };

    // ── Loading ───────────────────────────────────────────────────────────
    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
            <div className="w-14 h-14 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-400 font-bold animate-pulse text-sm uppercase tracking-wider">Loading student progress...</p>
        </div>
    );

    return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen">

            {/* ── PAGE HEADER ── */}
            <div className="mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-black text-gray-900 flex items-center gap-3">
                        <span className="p-3 bg-emerald-600 rounded-2xl shadow-lg shadow-emerald-200">
                            <FaChartLine className="text-white" size={22} />
                        </span>
                        Student Progress
                    </h1>
                    <p className="text-gray-400 mt-2 ml-1 font-medium text-sm">
                        {rows.length === 0
                            ? 'No data — ensure the timetable is published with your assignments.'
                            : `${rows.length} records across ${uniqueSubjects.length} subject(s)`}
                    </p>
                </div>

                {/* Export buttons */}
                {filtered.length > 0 && (
                    <div className="flex gap-2">
                        <button
                            onClick={() => exportToCSV(filtered)}
                            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl font-black text-xs hover:bg-emerald-700 transition-all shadow-sm shadow-emerald-200"
                        >
                            <FaFileExcel size={13} /> Export CSV
                        </button>
                        <button
                            onClick={() => exportToHTML(filtered)}
                            className="flex items-center gap-2 px-4 py-2.5 bg-rose-600 text-white rounded-xl font-black text-xs hover:bg-rose-700 transition-all shadow-sm shadow-rose-200"
                        >
                            <FaFilePdf size={13} /> Export PDF
                        </button>
                    </div>
                )}
            </div>

            {/* ── SUMMARY STATS ── */}
            {rows.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                    {[
                        { label: 'Total Records', value: stats.total, color: 'text-gray-800',    icon: FaUserGraduate,    bg: 'bg-gray-50'     },
                        { label: 'Excellent',      value: stats.excellent,  color: 'text-emerald-700', icon: FaCalendarCheck,   bg: 'bg-emerald-50'  },
                        { label: 'Need Help',      value: stats.needsHelp,  color: 'text-rose-700',    icon: FaClipboardList,   bg: 'bg-rose-50'     },
                        { label: 'Avg Attendance', value: `${stats.avgAttendance}%`, color: attendanceColor(stats.avgAttendance), icon: FaBookOpen, bg: 'bg-blue-50' },
                    ].map(stat => {
                        const Icon = stat.icon;
                        return (
                            <div key={stat.label} className={`${stat.bg} rounded-[24px] p-5 border border-gray-100`}>
                                <div className="flex items-center justify-between mb-3">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">{stat.label}</p>
                                    <Icon className="text-gray-300" size={16} />
                                </div>
                                <p className={`text-3xl font-black ${stat.color}`}>{stat.value}</p>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* ── FILTERS + SEARCH ── */}
            <div className="bg-white rounded-[28px] p-5 shadow-sm border border-gray-100 mb-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    {/* Search */}
                    <div className="relative lg:col-span-2">
                        <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={13} />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            placeholder="Search name, roll no, enrollment..."
                            className="w-full pl-10 pr-4 py-3 bg-gray-50 rounded-2xl text-sm font-medium outline-none focus:ring-2 focus:ring-emerald-500 ring-1 ring-gray-100"
                        />
                    </div>

                    {/* Subject */}
                    <select
                        value={filterSubject}
                        onChange={e => setFilterSubject(e.target.value)}
                        className="p-3 bg-gray-50 rounded-2xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-emerald-500"
                    >
                        <option value="">All Subjects</option>
                        {uniqueSubjects.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>

                    {/* Division */}
                    <select
                        value={filterDivision}
                        onChange={e => setFilterDivision(e.target.value)}
                        className="p-3 bg-gray-50 rounded-2xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-emerald-500"
                    >
                        <option value="">All Divisions</option>
                        {uniqueDivisions.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>

                    {/* Status */}
                    <select
                        value={filterStatus}
                        onChange={e => setFilterStatus(e.target.value)}
                        className="p-3 bg-gray-50 rounded-2xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-emerald-500"
                    >
                        <option value="">All Statuses</option>
                        {['Excellent', 'Good', 'Average', 'Needs Improvement'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                </div>

                {/* Active filter chips */}
                {(filterSubject || filterDivision || filterStatus || searchTerm) && (
                    <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-gray-50">
                        <span className="text-[10px] text-gray-400 font-black uppercase self-center">Active:</span>
                        {[
                            { label: filterSubject,  clear: () => setFilterSubject('') },
                            { label: filterDivision, clear: () => setFilterDivision('') },
                            { label: filterStatus,   clear: () => setFilterStatus('') },
                            { label: searchTerm ? `"${searchTerm}"` : '', clear: () => setSearchTerm('') },
                        ].filter(f => f.label).map((f, i) => (
                            <button key={i} onClick={f.clear}
                                className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-xl text-[10px] font-black border border-emerald-100 hover:bg-emerald-100 transition-all">
                                {f.label} <FaTimes size={9} />
                            </button>
                        ))}
                        <button onClick={() => { setFilterSubject(''); setFilterDivision(''); setFilterStatus(''); setSearchTerm(''); }}
                            className="px-3 py-1 text-gray-400 rounded-xl text-[10px] font-black hover:text-rose-600 transition-all">
                            Clear all
                        </button>
                    </div>
                )}
            </div>

            {/* ── TABLE ── */}
            {rows.length === 0 ? (
                <div className="bg-white rounded-[32px] border border-gray-100 shadow-sm flex flex-col items-center justify-center py-24 gap-4">
                    <FaChartLine className="text-gray-200" size={56} />
                    <h3 className="text-xl font-black text-gray-400">No progress data</h3>
                    <p className="text-sm text-gray-300">Ensure the timetable is published with your subject assignments.</p>
                </div>
            ) : (
                <div className="bg-white rounded-[32px] shadow-sm border border-gray-100 overflow-hidden">
                    {/* Result count */}
                    <div className="px-6 py-4 border-b border-gray-50 flex justify-between items-center">
                        <p className="text-sm font-black text-gray-400">
                            Showing <span className="text-gray-800">{filtered.length}</span> of {rows.length} records
                        </p>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="bg-gray-50/50 border-b border-gray-100">
                                    {['Roll', 'Student', 'Div / Sem', 'Subject', 'Attendance', 'Mid-Sem', 'Assignment', 'Lab Manual', 'Status', ''].map(h => (
                                        <th key={h} className="px-5 py-4 text-[10px] font-black text-gray-400 uppercase tracking-wider text-left whitespace-nowrap">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filtered.length === 0 ? (
                                    <tr><td colSpan={10} className="text-center py-16 text-gray-300 font-bold text-sm">No records match the filters</td></tr>
                                ) : filtered.map((row, idx) => {
                                    const sCfg = statusConfig[row.status] || statusConfig['Needs Improvement'];
                                    return (
                                        <tr key={`${row.studentId}-${row.subject}-${idx}`} className="hover:bg-gray-50/30 transition-colors">
                                            {/* Roll */}
                                            <td className="px-5 py-4 font-bold text-gray-500 text-sm">{row.rollNumber ?? '—'}</td>
                                            {/* Student */}
                                            <td className="px-5 py-4 min-w-[160px]">
                                                <div className="font-black text-gray-900 text-sm leading-tight">{row.name}</div>
                                                <div className="text-[10px] text-gray-400 font-medium">{row.enrollmentNo}</div>
                                            </td>
                                            {/* Div/Sem */}
                                            <td className="px-5 py-4 text-xs font-bold text-gray-500 whitespace-nowrap">{row.division} · Sem {row.semester}</td>
                                            {/* Subject */}
                                            <td className="px-5 py-4 text-xs font-bold text-gray-700 min-w-[150px]">
                                                <div className="flex items-center gap-1.5">
                                                    {row.isLab && <FaFlask className="text-purple-400" size={10} title="Lab subject" />}
                                                    {row.subject}
                                                </div>
                                            </td>
                                            {/* Attendance */}
                                            <td className="px-5 py-4">
                                                <div className={`text-lg font-black ${attendanceColor(row.attendancePct)}`}>{row.attendancePct}%</div>
                                                <div className="text-[10px] text-gray-300 font-bold">{row.attendedClasses}/{row.totalClasses} classes</div>
                                                {/* Progress bar */}
                                                <div className="w-20 h-1.5 bg-gray-100 rounded-full mt-1 overflow-hidden">
                                                    <div
                                                        className={`h-full rounded-full transition-all ${row.attendancePct >= 85 ? 'bg-emerald-500' : row.attendancePct >= 75 ? 'bg-blue-500' : row.attendancePct >= 65 ? 'bg-amber-500' : 'bg-rose-500'}`}
                                                        style={{ width: `${row.attendancePct}%` }}
                                                    />
                                                </div>
                                            </td>
                                            {/* Mid-Sem */}
                                            <td className="px-5 py-4 text-sm font-black text-gray-700 whitespace-nowrap">
                                                {row.isLab
                                                    ? <span className="text-[10px] text-gray-300 font-bold">—</span>
                                                    : row.midSemMarks !== null
                                                        ? <span className="text-emerald-600">{row.midSemMarks}<span className="text-gray-300 font-bold">/{row.midSemMaxMarks}</span></span>
                                                        : <span className="text-gray-300 text-xs font-bold italic">Not entered</span>}
                                            </td>
                                            {/* Assignment */}
                                            <td className="px-5 py-4">
                                                {row.isLab ? (
                                                    <span className="text-[10px] text-gray-300 font-bold">—</span>
                                                ) : (
                                                    <>
                                                        <Pill label={row.assignmentStatus} config={assignmentStatusConfig} />
                                                        {row.assignmentMarks !== null && (
                                                            <div className="text-[10px] text-gray-400 font-bold mt-1">{row.assignmentMarks}/{row.assignmentMaxMarks}</div>
                                                        )}
                                                    </>
                                                )}
                                            </td>
                                            {/* Lab Manual */}
                                            <td className="px-5 py-4">
                                                {row.isLab
                                                    ? <Pill label={row.labManualStatus} config={labStatusConfig} />
                                                    : <span className="text-[10px] text-gray-300 font-bold">—</span>}
                                            </td>
                                            {/* Overall Status */}
                                            <td className="px-5 py-4">
                                                <span className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-black border w-fit ${sCfg.bg} ${sCfg.text} ${sCfg.border}`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full ${sCfg.dot}`} /> {row.status}
                                                </span>
                                            </td>
                                            {/* View */}
                                            <td className="px-5 py-4">
                                                <button
                                                    onClick={() => setSelectedRow(row)}
                                                    className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl hover:bg-emerald-600 hover:text-white transition-all"
                                                    title="View Details"
                                                >
                                                    <FaEye size={13} />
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

            {/* ── DETAIL MODAL ── */}
            {selectedRow && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white rounded-[32px] w-full max-w-lg shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
                        {/* Header */}
                        <div className="bg-emerald-600 p-6 text-white">
                            <div className="flex justify-between items-start">
                                <div>
                                    <h2 className="text-2xl font-black leading-tight">{selectedRow.name}</h2>
                                    <p className="text-emerald-100 text-sm font-bold mt-1">
                                        {selectedRow.division} · Semester {selectedRow.semester} · {selectedRow.department}
                                    </p>
                                </div>
                                <button onClick={() => setSelectedRow(null)} className="p-2 bg-white/10 rounded-xl hover:bg-white/20 transition-all">
                                    <FaTimes />
                                </button>
                            </div>
                            {/* Status badge in header */}
                            <div className="mt-4">
                                <span className={`px-4 py-1.5 rounded-xl text-xs font-black border ${statusConfig[selectedRow.status]?.bg} ${statusConfig[selectedRow.status]?.text} ${statusConfig[selectedRow.status]?.border}`}>
                                    {selectedRow.status}
                                </span>
                            </div>
                        </div>

                        <div className="p-6 space-y-5">
                            {/* Student Info */}
                            <div>
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Student Information</p>
                                <div className="grid grid-cols-2 gap-3">
                                    {[
                                        { label: 'Enrollment No', value: selectedRow.enrollmentNo },
                                        { label: 'Roll Number', value: selectedRow.rollNumber },
                                        { label: 'Division', value: selectedRow.division },
                                        { label: 'Semester', value: selectedRow.semester },
                                        { label: 'Department', value: selectedRow.department },
                                        { label: 'Subject', value: selectedRow.subject },
                                    ].map(f => (
                                        <div key={f.label} className="bg-gray-50 rounded-2xl p-3">
                                            <p className="text-[10px] font-black text-gray-400 uppercase">{f.label}</p>
                                            <p className="font-black text-gray-900 text-sm mt-0.5">{f.value ?? '—'}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Academic Details */}
                            <div>
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Academic Details</p>
                                <div className="space-y-3">
                                    {/* Attendance */}
                                    <div className="bg-gray-50 rounded-2xl p-4">
                                        <div className="flex justify-between items-center mb-2">
                                            <div className="flex items-center gap-2">
                                                <FaCalendarCheck className="text-emerald-500" size={13} />
                                                <span className="text-xs font-black text-gray-600 uppercase">Attendance</span>
                                            </div>
                                            <span className={`text-xl font-black ${attendanceColor(selectedRow.attendancePct)}`}>{selectedRow.attendancePct}%</span>
                                        </div>
                                        <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full rounded-full ${selectedRow.attendancePct >= 85 ? 'bg-emerald-500' : selectedRow.attendancePct >= 75 ? 'bg-blue-500' : selectedRow.attendancePct >= 65 ? 'bg-amber-500' : 'bg-rose-500'}`}
                                                style={{ width: `${selectedRow.attendancePct}%` }}
                                            />
                                        </div>
                                        <p className="text-[10px] text-gray-400 font-bold mt-1">{selectedRow.attendedClasses} attended / {selectedRow.totalClasses} total classes</p>
                                    </div>

                                    {/* Mid-Sem */}
                                    <div className="bg-gray-50 rounded-2xl p-4 flex justify-between items-center">
                                        <div className="flex items-center gap-2">
                                            <FaBookOpen className="text-blue-500" size={13} />
                                            <span className="text-xs font-black text-gray-600 uppercase">Mid-Semester Marks</span>
                                        </div>
                                        <span className="text-xl font-black text-blue-600">
                                            {selectedRow.isLab
                                                ? <span className="text-gray-300">—</span>
                                                : selectedRow.midSemMarks !== null
                                                    ? <>{selectedRow.midSemMarks}<span className="text-gray-400 text-sm">/{selectedRow.midSemMaxMarks}</span></>
                                                    : <span className="text-gray-300 text-sm">Not entered</span>}
                                        </span>
                                    </div>

                                    {/* Assignment */}
                                    <div className="bg-gray-50 rounded-2xl p-4 flex justify-between items-center">
                                        <div className="flex items-center gap-2">
                                            <FaClipboardList className="text-amber-500" size={13} />
                                            <span className="text-xs font-black text-gray-600 uppercase">Assignment</span>
                                        </div>
                                        <div className="text-right">
                                            {selectedRow.isLab ? (
                                                <span className="text-xl font-black text-gray-300">—</span>
                                            ) : (
                                                <>
                                                    <Pill label={selectedRow.assignmentStatus} config={assignmentStatusConfig} />
                                                    {selectedRow.assignmentMarks !== null && (
                                                        <p className="text-xs font-black text-emerald-600 mt-1">{selectedRow.assignmentMarks}/{selectedRow.assignmentMaxMarks} marks</p>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {/* Lab Manual */}
                                    {selectedRow.isLab && (
                                        <div className="bg-gray-50 rounded-2xl p-4 flex justify-between items-center">
                                            <div className="flex items-center gap-2">
                                                <FaFlask className="text-purple-500" size={13} />
                                                <span className="text-xs font-black text-gray-600 uppercase">Lab Manual</span>
                                            </div>
                                            <Pill label={selectedRow.labManualStatus} config={labStatusConfig} />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentProgress;
