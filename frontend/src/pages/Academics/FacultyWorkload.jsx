import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaUserTie, FaSearch, FaTimes, FaEye, FaFilePdf, FaFileExcel,
    FaCalendarAlt, FaChartBar, FaChartPie, FaUsers, FaClock, FaBookOpen,
    FaUniversity, FaLayerGroup, FaDoorOpen
} from 'react-icons/fa';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell, Label
} from 'recharts';

const API = `${API_BASE_URL}/api/academic`;

const getStatusColor = (status) => {
    switch (status) {
        case 'Light Load': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
        case 'Normal Load': return 'bg-blue-50 text-blue-700 border-blue-200';
        case 'Heavy Load': return 'bg-rose-50 text-rose-700 border-rose-200';
        default: return 'bg-gray-50 text-gray-700 border-gray-200';
    }
};

const PIE_COLORS = {
    'Light Load': '#10b981',
    'Normal Load': '#3b82f6',
    'Heavy Load': '#f43f5e'
};

const exportToCSV = (rows) => {
    const headers = ['Staff ID', 'Name', 'Position', 'Subjects', 'Divisions', 'Theory Classes', 'Lab Sessions', 'Total Weekly Hours', 'Load Status'];
    const csvRows = [
        headers.join(','),
        ...rows.map(r => [
            r.staffId, `"${r.name}"`, r.position, 
            `"${r.metrics.subjectsAssigned.join('; ')}"`, `"${r.metrics.divisionsAssigned.join('; ')}"`, 
            r.metrics.theoryClasses, r.metrics.labSessions, r.metrics.totalWeeklyHours, r.metrics.loadStatus
        ].join(','))
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'faculty_workload_report.csv'; a.click();
    URL.revokeObjectURL(url);
};

const exportToHTML = (rows) => {
    const tableRows = rows.map(r => `
        <tr>
            <td>${r.staffId}</td><td>${r.name}</td><td>${r.position}</td>
            <td>${r.metrics.subjectsAssigned.join(', ') || 'None'}</td>
            <td>${r.metrics.divisionsAssigned.join(', ') || 'None'}</td>
            <td>${r.metrics.theoryClasses}</td>
            <td>${r.metrics.labSessions}</td>
            <td>${r.metrics.totalWeeklyHours}</td>
            <td><strong style="color: ${PIE_COLORS[r.metrics.loadStatus] || '#000'}">${r.metrics.loadStatus}</strong></td>
        </tr>`).join('');

    const html = `<html><head><title>Faculty Workload Report</title><style>
        body{font-family:Arial,sans-serif;padding:20px}
        h1{color:#1e3a8a}table{width:100%;border-collapse:collapse;font-size:12px}
        th,td{border:1px solid #e5e7eb;padding:8px 12px;text-align:left}
        th{background:#f9fafb;font-weight:700}tr:nth-child(even){background:#f9fafb}
    </style></head><body>
    <h1>Faculty Workload Report</h1>
    <p>Generated: ${new Date().toLocaleString('en-IN')}</p>
    <table><thead><tr>
        <th>Staff ID</th><th>Name</th><th>Position</th><th>Subjects</th><th>Divisions</th>
        <th>Theory Classes</th><th>Lab Sessions</th><th>Total Hours</th><th>Load Status</th>
    </tr></thead><tbody>${tableRows}</tbody></table></body></html>`;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'faculty_workload_report.html'; a.click();
    URL.revokeObjectURL(url);
};

const FacultyWorkload = () => {
    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);

    const [filterPosition, setFilterPosition] = useState('');
    const [filterSubject, setFilterSubject] = useState('');
    const [filterDivision, setFilterDivision] = useState('');
    const [searchTerm, setSearchTerm] = useState('');

    const [selectedRow, setSelectedRow] = useState(null);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const res = await axios.get(`${API}/faculty/workload`, config);
                setRows(res.data || []);
            } catch (err) {
                toast.error('Failed to load workload data');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    const uniquePositions = [...new Set(rows.map(r => r.position))].sort();
    const uniqueSubjects = [...new Set(rows.flatMap(r => r.metrics.subjectsAssigned))].sort();
    const uniqueDivisions = [...new Set(rows.flatMap(r => r.metrics.divisionsAssigned))].sort();

    const filtered = rows.filter(r => {
        const term = searchTerm.toLowerCase();
        const matchSearch = !searchTerm ||
            r.name.toLowerCase().includes(term) ||
            r.staffId.toLowerCase().includes(term) ||
            r.metrics.subjectsAssigned.some(sub => sub.toLowerCase().includes(term));
            
        return (
            matchSearch &&
            (!filterPosition || r.position === filterPosition) &&
            (!filterSubject  || r.metrics.subjectsAssigned.includes(filterSubject)) &&
            (!filterDivision || r.metrics.divisionsAssigned.includes(filterDivision))
        );
    });

    const totalFacultyCount = filtered.length;
    const assignedFacultyCount = filtered.filter(r => r.metrics.totalWeeklyHours > 0).length;
    const unassignedFacultyCount = filtered.filter(r => r.metrics.totalWeeklyHours === 0).length;
    const totalHoursAggregated = filtered.reduce((acc, curr) => acc + curr.metrics.totalWeeklyHours, 0);
    const avgHours = filtered.length ? (totalHoursAggregated / filtered.length).toFixed(1) : 0;

    const loadStatusCount = { 'Light Load': 0, 'Normal Load': 0, 'Heavy Load': 0 };
    filtered.forEach(r => { if (loadStatusCount[r.metrics.loadStatus] !== undefined) loadStatusCount[r.metrics.loadStatus]++; });
    
    const pieData = [
        { name: 'Light Load (<12 hrs)', key: 'Light Load', value: loadStatusCount['Light Load'], color: PIE_COLORS['Light Load'] },
        { name: 'Normal Load (12-18 hrs)', key: 'Normal Load', value: loadStatusCount['Normal Load'], color: PIE_COLORS['Normal Load'] },
        { name: 'Heavy Load (>18 hrs)', key: 'Heavy Load', value: loadStatusCount['Heavy Load'], color: PIE_COLORS['Heavy Load'] }
    ].filter(d => d.value > 0);

    // Horizontal Bar comparison data: names on Y-axis for maximum legibility
    const horizontalBarData = [...filtered]
        .sort((a, b) => b.metrics.totalWeeklyHours - a.metrics.totalWeeklyHours)
        .slice(0, 8)
        .map(r => ({
            name: r.name,
            Theory: r.metrics.theoryClasses,
            Labs: r.metrics.labSessions,
            total: r.metrics.totalWeeklyHours
        }));

    const highestFaculty = [...filtered].sort((a, b) => b.metrics.totalWeeklyHours - a.metrics.totalWeeklyHours)[0];

    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
            <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-400 font-bold text-xs uppercase tracking-wider animate-pulse">Analyzing Department Workload...</p>
        </div>
    );

    return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl shadow-xs">
                        <FaChartBar />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-gray-900">Faculty Workload Analytics</h1>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">
                            Monitor teaching loads, instructional hours, and schedule distribution across faculty
                        </p>
                    </div>
                </div>

                {filtered.length > 0 && (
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
                            <FaFilePdf size={13} /> Export PDF
                        </button>
                    </div>
                )}
            </div>

            {/* Department Workload Overview: 5 Authentic Data KPI Cards */}
            {rows.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                    <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs">
                        <div className="flex items-center justify-between text-gray-400 mb-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Active Faculty</span>
                            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-xs">
                                <FaUsers />
                            </div>
                        </div>
                        <p className="text-2xl font-black text-gray-900">{totalFacultyCount}</p>
                        <p className="text-[10px] text-gray-400 font-medium mt-1">Department roster</p>
                    </div>

                    <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs">
                        <div className="flex items-center justify-between text-gray-400 mb-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Teaching Active</span>
                            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center text-xs">
                                <FaBookOpen />
                            </div>
                        </div>
                        <p className="text-2xl font-black text-indigo-600">{assignedFacultyCount}</p>
                        <p className="text-[10px] text-indigo-500 font-semibold mt-1">
                            {totalFacultyCount ? Math.round((assignedFacultyCount / totalFacultyCount) * 100) : 0}% assigned
                        </p>
                    </div>

                    <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs">
                        <div className="flex items-center justify-between text-gray-400 mb-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Weekly Hours</span>
                            <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center text-xs">
                                <FaClock />
                            </div>
                        </div>
                        <p className="text-2xl font-black text-gray-900">{totalHoursAggregated} <span className="text-xs text-gray-400 font-normal">hrs</span></p>
                        <p className="text-[10px] text-gray-400 font-medium mt-1">Scheduled teaching</p>
                    </div>

                    <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs">
                        <div className="flex items-center justify-between text-gray-400 mb-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Average Load</span>
                            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center text-xs">
                                <FaChartBar />
                            </div>
                        </div>
                        <p className="text-2xl font-black text-emerald-600">{avgHours} <span className="text-xs text-gray-400 font-normal">hrs/wk</span></p>
                        <p className="text-[10px] text-gray-400 font-medium mt-1">Std: 12-18 hrs/wk</p>
                    </div>

                    <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs col-span-2 sm:col-span-1">
                        <div className="flex items-center justify-between text-gray-400 mb-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Unassigned</span>
                            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center text-xs">
                                <FaUserTie />
                            </div>
                        </div>
                        <p className="text-2xl font-black text-amber-600">{unassignedFacultyCount}</p>
                        <p className="text-[10px] text-amber-600 font-semibold mt-1">
                            {unassignedFacultyCount > 0 ? 'Action required' : 'Full allocation'}
                        </p>
                    </div>
                </div>
            )}

            {/* Visual Analytics: Workload Distribution Donut & Readable Horizontal Comparison */}
            {rows.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Workload Distribution with Real Percentages (4 cols) */}
                    <div className="lg:col-span-4 bg-white rounded-2xl border border-gray-200/80 shadow-xs p-5 flex flex-col justify-between">
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-black uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                                    <FaChartPie className="text-blue-600" /> Workload Categories
                                </span>
                                <span className="text-[10px] font-bold text-gray-400">AY 2026-27</span>
                            </div>
                            <p className="text-[11px] text-gray-400 font-medium mb-3">
                                Faculty segmented by weekly instructional thresholds
                            </p>

                            <div className="h-[180px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie 
                                            data={pieData} 
                                            cx="50%" 
                                            cy="50%" 
                                            innerRadius={50} 
                                            outerRadius={70} 
                                            paddingAngle={4} 
                                            dataKey="value" 
                                            stroke="none"
                                        >
                                            {pieData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.color} />
                                            ))}
                                            <Label 
                                                value={`${totalFacultyCount} Staff`} 
                                                position="center" 
                                                fill="#334155" 
                                                style={{ fontSize: '11px', fontWeight: '800' }} 
                                            />
                                        </Pie>
                                        <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '11px' }} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Clear Accessible Legend */}
                        <div className="pt-3 border-t border-gray-100 space-y-1.5 text-xs">
                            <div className="flex items-center justify-between text-gray-600">
                                <span className="flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                                    <span>Light Load (&lt;12 hrs)</span>
                                </span>
                                <span className="font-bold text-gray-900">
                                    {loadStatusCount['Light Load']} ({totalFacultyCount ? Math.round((loadStatusCount['Light Load'] / totalFacultyCount) * 100) : 0}%)
                                </span>
                            </div>
                            <div className="flex items-center justify-between text-gray-600">
                                <span className="flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                                    <span>Normal / Balanced (12-18 hrs)</span>
                                </span>
                                <span className="font-bold text-gray-900">
                                    {loadStatusCount['Normal Load']} ({totalFacultyCount ? Math.round((loadStatusCount['Normal Load'] / totalFacultyCount) * 100) : 0}%)
                                </span>
                            </div>
                            <div className="flex items-center justify-between text-gray-600">
                                <span className="flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                                    <span>Heavy Load (&gt;18 hrs)</span>
                                </span>
                                <span className="font-bold text-gray-900">
                                    {loadStatusCount['Heavy Load']} ({totalFacultyCount ? Math.round((loadStatusCount['Heavy Load'] / totalFacultyCount) * 100) : 0}%)
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Faculty Teaching Load Comparison: Horizontal Bars for Complete Readability (8 cols) */}
                    <div className="lg:col-span-8 bg-white rounded-2xl border border-gray-200/80 shadow-xs p-5 flex flex-col justify-between">
                        <div>
                            <div className="flex items-center justify-between mb-1">
                                <span className="text-xs font-black uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                                    <FaChartBar className="text-blue-600" /> Faculty Workload Comparison
                                </span>
                                <div className="flex items-center gap-3 text-xs">
                                    <span className="flex items-center gap-1.5 text-blue-600 font-bold">
                                        <span className="w-2.5 h-2.5 bg-blue-500 rounded-xs" /> Theory
                                    </span>
                                    <span className="flex items-center gap-1.5 text-purple-600 font-bold">
                                        <span className="w-2.5 h-2.5 bg-purple-500 rounded-xs" /> Labs
                                    </span>
                                </div>
                            </div>
                            <p className="text-[11px] text-gray-400 font-medium mb-3">
                                Weekly scheduled slots per faculty member sorted by total commitment
                            </p>

                            <div className="h-[210px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart 
                                        layout="vertical" 
                                        data={horizontalBarData} 
                                        margin={{ top: 5, right: 25, left: 10, bottom: 0 }}
                                    >
                                        <CartesianGrid strokeDasharray="2 2" horizontal={false} stroke="#f1f5f9" />
                                        <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                                        <YAxis 
                                            type="category" 
                                            dataKey="name" 
                                            width={115} 
                                            tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }} 
                                            axisLine={false} 
                                            tickLine={false} 
                                        />
                                        <Tooltip 
                                            contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '11px' }} 
                                            formatter={(val, name) => [`${val} slots`, name]}
                                        />
                                        <Bar dataKey="Theory" stackId="workload" fill="#3b82f6" radius={[0, 0, 0, 0]} />
                                        <Bar dataKey="Labs" stackId="workload" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Dynamically Generated Department Insights */}
                        <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600 flex-wrap gap-2">
                            <span className="font-semibold text-gray-800">
                                💡 Department Insights:
                            </span>
                            <span className="text-gray-600">
                                {assignedFacultyCount} of {totalFacultyCount} faculty members currently have teaching assignments.
                            </span>
                            {highestFaculty && highestFaculty.metrics.totalWeeklyHours > 0 && (
                                <span className="text-blue-700 font-semibold">
                                    Highest load: {highestFaculty.name} ({highestFaculty.metrics.totalWeeklyHours} hrs/wk).
                                </span>
                            )}
                            {unassignedFacultyCount > 0 && (
                                <span className="text-amber-700 font-semibold">
                                    {unassignedFacultyCount} faculty member{unassignedFacultyCount > 1 ? 's have' : ' has'} zero assigned hours.
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Filter Bar */}
            {rows.length > 0 && (
                <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs flex flex-col md:flex-row gap-3">
                    <div className="relative flex-1">
                        <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
                        <input
                            type="text"
                            placeholder="Search by faculty name, staff ID, or subject..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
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
                            value={filterPosition}
                            onChange={(e) => setFilterPosition(e.target.value)}
                            className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                        >
                            <option value="">All Positions</option>
                            {uniquePositions.map(pos => <option key={pos} value={pos}>{pos}</option>)}
                        </select>

                        <select
                            value={filterSubject}
                            onChange={(e) => setFilterSubject(e.target.value)}
                            className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                        >
                            <option value="">All Subjects</option>
                            {uniqueSubjects.map(sub => <option key={sub} value={sub}>{sub}</option>)}
                        </select>

                        <select
                            value={filterDivision}
                            onChange={(e) => setFilterDivision(e.target.value)}
                            className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                        >
                            <option value="">All Divisions</option>
                            {uniqueDivisions.map(div => <option key={div} value={div}>{div}</option>)}
                        </select>
                    </div>
                </div>
            )}

            {/* Workload Roster Table with Natural Subject Tag Wrapping & Subtle Internal Scrollbar */}
            <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
                <div className="w-full overflow-x-auto table-scrollbar">
                    <table className="w-full text-left text-xs border-collapse min-w-[960px]">
                        <thead>
                            <tr className="bg-gray-50/80 border-b border-gray-200/80 text-gray-400 uppercase text-[10px] font-bold tracking-wider">
                                <th className="px-5 py-3.5 w-24">Staff ID</th>
                                <th className="px-5 py-3.5 min-w-[170px]">Faculty Member</th>
                                <th className="px-5 py-3.5 w-32">Designation</th>
                                <th className="px-5 py-3.5 min-w-[220px]">Assigned Subjects</th>
                                <th className="px-4 py-3.5 w-16 text-center">Theory</th>
                                <th className="px-4 py-3.5 w-16 text-center">Labs</th>
                                <th className="px-4 py-3.5 w-24 text-center">Weekly Hours</th>
                                <th className="px-4 py-3.5 w-28 text-center">Status</th>
                                <th className="px-5 py-3.5 w-20 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 font-medium">
                            {filtered.length > 0 ? filtered.map((row) => (
                                <tr key={row._id} className="hover:bg-blue-50/20 transition-colors">
                                    <td className="px-5 py-3.5 font-mono font-bold text-gray-500">{row.staffId}</td>
                                    <td className="px-5 py-3.5 font-bold text-gray-900">{row.name}</td>
                                    <td className="px-5 py-3.5 text-gray-600 font-semibold">{row.position}</td>
                                    <td className="px-5 py-3.5">
                                        <div className="flex flex-wrap gap-1.5 max-w-[320px]">
                                            {row.metrics.subjectsAssigned.length > 0 ? (
                                                row.metrics.subjectsAssigned.map((sub, i) => (
                                                    <span key={i} className="text-[11px] font-medium text-gray-700 bg-gray-100 border border-gray-200/60 px-2 py-0.5 rounded-md whitespace-normal leading-tight">
                                                        {sub}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="text-[11px] text-gray-400 italic">No assigned subjects</span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3.5 text-center font-bold text-blue-700">{row.metrics.theoryClasses}</td>
                                    <td className="px-4 py-3.5 text-center font-bold text-purple-700">{row.metrics.labSessions}</td>
                                    <td className="px-4 py-3.5 text-center font-bold text-gray-900 font-mono">
                                        {row.metrics.totalWeeklyHours} <span className="text-[10px] text-gray-400 font-normal">hrs</span>
                                    </td>
                                    <td className="px-4 py-3.5 text-center">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusColor(row.metrics.loadStatus)}`}>
                                            {row.metrics.loadStatus}
                                        </span>
                                    </td>
                                    <td className="px-5 py-3.5 text-right">
                                        <button
                                            onClick={() => setSelectedRow(row)}
                                            className="p-2 bg-gray-50 hover:bg-blue-50 hover:text-blue-600 text-gray-600 rounded-xl transition-colors border border-gray-200 cursor-pointer"
                                            aria-label="View faculty workload details"
                                            title="View faculty workload details"
                                        >
                                            <FaEye size={13} />
                                        </button>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan="9" className="px-6 py-16 text-center text-gray-400">
                                        <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-2 text-gray-300">
                                            <FaUsers size={20} />
                                        </div>
                                        <p className="font-bold text-gray-500 text-xs">No faculty workload records match your criteria</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Redesigned Faculty Workload Details Modal — Light University Timetable Dossier */}
            {selectedRow && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-gray-900/40 backdrop-blur-xs" onClick={() => setSelectedRow(null)} />
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col relative z-10 animate-in fade-in zoom-in-95 duration-150 border border-gray-200">
                        {/* Compact Light Modal Header */}
                        <div className="px-6 py-4 bg-white border-b border-gray-100 flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-3.5">
                                <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 font-black text-lg border border-blue-100 flex items-center justify-center shrink-0">
                                    {selectedRow.name.charAt(0)}
                                </div>
                                <div>
                                    <h3 className="text-base font-black text-gray-900">{selectedRow.name}</h3>
                                    <p className="text-xs text-gray-500 font-medium mt-0.5 flex items-center gap-2 flex-wrap">
                                        <span className="font-bold text-gray-700">{selectedRow.position}</span>
                                        <span className="text-gray-300">•</span>
                                        <span className="text-blue-600 font-semibold">{selectedRow.department}</span>
                                        <span className="text-gray-300">•</span>
                                        <span className="font-mono text-gray-400">Staff ID: {selectedRow.staffId}</span>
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

                        {/* Scrollable Modal Body */}
                        <div className="p-6 overflow-y-auto space-y-6">
                            {/* Summary Metrics Row */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="bg-gray-50/80 p-3.5 rounded-xl border border-gray-200/70">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-0.5">Theory</span>
                                    <span className="text-lg font-black text-blue-700">{selectedRow.metrics.theoryClasses} slots/wk</span>
                                </div>

                                <div className="bg-gray-50/80 p-3.5 rounded-xl border border-gray-200/70">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-0.5">Labs</span>
                                    <span className="text-lg font-black text-purple-700">{selectedRow.metrics.labSessions} sessions/wk</span>
                                </div>

                                <div className="bg-gray-50/80 p-3.5 rounded-xl border border-gray-200/70">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-0.5">Total Teaching Load</span>
                                    <span className="text-lg font-black text-gray-900">{selectedRow.metrics.totalWeeklyHours} hrs/wk</span>
                                </div>

                                <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${getStatusColor(selectedRow.metrics.loadStatus)}`}>
                                    <span className="text-[10px] font-bold uppercase tracking-wider block opacity-70">Workload Status</span>
                                    <span className="text-xs font-black uppercase tracking-wider">
                                        {selectedRow.metrics.loadStatus}
                                    </span>
                                </div>
                            </div>

                            {/* Weekly Timetable Schedule Breakdown — Genuine University Timetable Layout */}
                            <div>
                                <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-100">
                                    <h4 className="text-xs font-black text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                                        <FaCalendarAlt className="text-blue-600" /> Instructional Weekly Schedule
                                    </h4>
                                    <span className="text-[11px] text-gray-400 font-medium">
                                        Published Departmental Timetable
                                    </span>
                                </div>

                                <div className="space-y-4">
                                    {Object.keys(selectedRow.weeklySchedule || {}).map(day => {
                                        const slots = selectedRow.weeklySchedule[day] || [];
                                        if (slots.length === 0) return null;

                                        return (
                                            <div key={day} className="rounded-xl border border-gray-200/80 overflow-hidden">
                                                <div className="px-4 py-2 bg-gray-50/90 border-b border-gray-200/80 flex items-center justify-between">
                                                    <span className="text-xs font-black text-gray-800 uppercase tracking-wider">{day}</span>
                                                    <span className="text-[11px] font-bold text-blue-600 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-md">
                                                        {slots.length} Class{slots.length === 1 ? '' : 'es'}
                                                    </span>
                                                </div>

                                                <table className="w-full text-xs text-left border-collapse">
                                                    <thead>
                                                        <tr className="bg-gray-50/40 text-[10px] uppercase font-bold text-gray-400 border-b border-gray-100">
                                                            <th className="px-4 py-2 w-36">Time</th>
                                                            <th className="px-4 py-2">Subject</th>
                                                            <th className="px-4 py-2 w-28">Division</th>
                                                            <th className="px-4 py-2 w-24">Type</th>
                                                            <th className="px-4 py-2 w-28">Room</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-gray-100 font-medium">
                                                        {slots.map((slot, sIdx) => (
                                                            <tr key={sIdx} className="hover:bg-blue-50/20 transition-colors">
                                                                <td className="px-4 py-2.5 font-mono text-gray-600 font-semibold text-[11px]">
                                                                    {slot.startTime} – {slot.endTime}
                                                                </td>
                                                                <td className="px-4 py-2.5 font-bold text-gray-900">
                                                                    {slot.subject}
                                                                </td>
                                                                <td className="px-4 py-2.5 text-gray-600 font-semibold">
                                                                    Division {slot.division}
                                                                </td>
                                                                <td className="px-4 py-2.5">
                                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${slot.type === 'Lab' ? 'bg-purple-50 text-purple-700 border border-purple-200' : 'bg-blue-50 text-blue-700 border border-blue-200'}`}>
                                                                        {slot.type}
                                                                    </span>
                                                                </td>
                                                                <td className="px-4 py-2.5 text-gray-600 font-mono text-xs">
                                                                    {slot.room || '—'}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        );
                                    })}

                                    {Object.values(selectedRow.weeklySchedule || {}).every(arr => !arr || arr.length === 0) && (
                                        <div className="text-center p-8 bg-gray-50 rounded-xl border border-gray-200 text-gray-400">
                                            <p className="font-medium text-xs">No active timetable slots allocated for this faculty member yet.</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-100 flex justify-end shrink-0">
                            <button
                                onClick={() => setSelectedRow(null)}
                                className="px-5 py-2 bg-white border border-gray-200 hover:bg-gray-100 rounded-xl text-xs font-bold text-gray-700 transition-colors cursor-pointer"
                            >
                                Close Schedule
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FacultyWorkload;
