import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaUserTie, FaSearch, FaTimes, FaEye, FaFilePdf, FaFileExcel,
    FaCalendarAlt, FaChartBar, FaChartPie, FaUsers, FaClock, FaBookOpen
} from 'react-icons/fa';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
    PieChart, Pie, Cell, Label
} from 'recharts';

const API = 'http://localhost:5001/api/academic';

// ── Helpers ──────────────────────────────────────────────────────────────
const getStatusColor = (status) => {
    switch(status) {
        case 'Light Load': return 'bg-emerald-50 text-emerald-700 border-emerald-100';
        case 'Normal Load': return 'bg-blue-50 text-blue-700 border-blue-100';
        case 'Heavy Load': return 'bg-rose-50 text-rose-700 border-rose-100';
        default: return 'bg-gray-50 text-gray-700 border-gray-100';
    }
};

const PIE_COLORS = {
    'Light Load': '#10b981', // emerald-500
    'Normal Load': '#3b82f6', // blue-500
    'Heavy Load': '#f43f5e'  // rose-500
};

// ── Export helpers ────────────────────────────────────────────────────────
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

// ── Main Component ────────────────────────────────────────────────────────
const FacultyWorkload = () => {
    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [filterPosition, setFilterPosition] = useState('');
    const [filterSubject, setFilterSubject] = useState('');
    const [filterDivision, setFilterDivision] = useState('');
    const [searchTerm, setSearchTerm] = useState('');

    // Detail modal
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

    // ── Derived filter options ────────────────────────────────────────────
    const uniquePositions = [...new Set(rows.map(r => r.position))].sort();
    const uniqueSubjects = [...new Set(rows.flatMap(r => r.metrics.subjectsAssigned))].sort();
    const uniqueDivisions = [...new Set(rows.flatMap(r => r.metrics.divisionsAssigned))].sort();

    // ── Filtered rows ─────────────────────────────────────────────────────
    const filtered = rows.filter(r => {
        const term = searchTerm.toLowerCase();
        const matchSearch = !searchTerm ||
            r.name.toLowerCase().includes(term) ||
            r.staffId.toLowerCase().includes(term) ||
            r.metrics.subjectsAssigned.some(sub => sub.toLowerCase().includes(term));
            
        return (
            matchSearch &&
            (!filterPosition || r.position  === filterPosition) &&
            (!filterSubject  || r.metrics.subjectsAssigned.includes(filterSubject)) &&
            (!filterDivision || r.metrics.divisionsAssigned.includes(filterDivision))
        );
    });

    // ── Analytics Data Preparation ─────────────────────────────────────────
    const loadStatusCount = { 'Light Load': 0, 'Normal Load': 0, 'Heavy Load': 0 };
    filtered.forEach(r => { if(loadStatusCount[r.metrics.loadStatus] !== undefined) loadStatusCount[r.metrics.loadStatus]++; });
    
    const pieData = Object.keys(loadStatusCount).map(key => ({
        name: key,
        value: loadStatusCount[key]
    })).filter(d => d.value > 0);

    const barData = filtered.map(r => ({
        name: r.name.split(' ')[0] + (r.name.split(' ')[1] ? ' ' + r.name.split(' ')[1][0] + '.' : ''), // Short name
        Theory: r.metrics.theoryClasses,
        Labs: r.metrics.labSessions * 2 // Multiply by 2 for visual weight of hours
    })).sort((a,b) => (b.Theory + b.Labs) - (a.Theory + a.Labs)).slice(0, 15); // Top 15

    const totalHoursAggregated = filtered.reduce((acc, curr) => acc + curr.metrics.totalWeeklyHours, 0);
    const avgHours = filtered.length ? (totalHoursAggregated / filtered.length).toFixed(1) : 0;

    // ── Loading ───────────────────────────────────────────────────────────
    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
            <div className="w-14 h-14 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-400 font-bold animate-pulse text-sm uppercase tracking-wider">Loading workload analytics...</p>
        </div>
    );

    return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen">
            {/* ── PAGE HEADER ── */}
            <div className="mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-black text-gray-900 flex items-center gap-3">
                        <span className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-200">
                            <FaChartBar className="text-white" size={22} />
                        </span>
                        Faculty Workload
                    </h1>
                    <p className="text-gray-400 mt-2 ml-1 font-medium text-sm">
                        Monitor teaching loads and schedule distribution across your department.
                    </p>
                </div>
                {filtered.length > 0 && (
                    <div className="flex gap-2">
                        <button onClick={() => exportToCSV(filtered)} className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl font-black text-xs hover:bg-emerald-700 transition-all shadow-sm shadow-emerald-200">
                            <FaFileExcel size={13} /> Export CSV
                        </button>
                        <button onClick={() => exportToHTML(filtered)} className="flex items-center gap-2 px-4 py-2.5 bg-rose-600 text-white rounded-xl font-black text-xs hover:bg-rose-700 transition-all shadow-sm shadow-rose-200">
                            <FaFilePdf size={13} /> Export Excel View
                        </button>
                    </div>
                )}
            </div>

            {/* ── ANALYTICS CARDS (Top) ── */}
            {rows.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
                    {/* Stat Card */}
                    <div className="bg-white rounded-[24px] shadow-sm border border-gray-100 p-6 flex flex-col justify-center">
                        <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-4">Department Summary</h3>
                        <div className="space-y-4">
                            <div className="flex justify-between items-end border-b border-gray-50 pb-4">
                                <span className="text-sm font-bold text-gray-600">Total Faculty</span>
                                <span className="text-3xl font-black text-gray-900">{filtered.length}</span>
                            </div>
                            <div className="flex justify-between items-end border-b border-gray-50 pb-4">
                                <span className="text-sm font-bold text-gray-600">Total Weekly Hours</span>
                                <span className="text-3xl font-black text-indigo-600">{totalHoursAggregated}</span>
                            </div>
                            <div className="flex justify-between items-end">
                                <span className="text-sm font-bold text-gray-600">Average Load</span>
                                <span className="text-2xl font-black text-emerald-600">{avgHours} <span className="text-sm">hrs/wk</span></span>
                            </div>
                        </div>
                    </div>

                    {/* Workload Distribution Pie */}
                    <div className="bg-white rounded-[24px] shadow-sm border border-gray-100 p-6 h-[250px] flex flex-col">
                        <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                            <FaChartPie /> Workload Distribution
                        </h3>
                        <div className="flex-1 min-h-0">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie 
                                        data={pieData} 
                                        cx="50%" 
                                        cy="50%" 
                                        innerRadius={60} 
                                        outerRadius={80} 
                                        paddingAngle={5} 
                                        dataKey="value" 
                                        stroke="none"
                                    >
                                        {pieData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={PIE_COLORS[entry.name]} />
                                        ))}
                                        {/* Center Label */}
                                        <Label 
                                            value={pieData.length === 1 ? pieData[0].name : "Workload"} 
                                            position="center" 
                                            fill="#64748b" 
                                            style={{ fontSize: '12px', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '0.05em' }} 
                                        />
                                    </Pie>
                                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Classes per faculty Bar (Top 15) */}
                    <div className="bg-white rounded-[24px] shadow-sm border border-gray-100 p-6 h-[250px] flex flex-col">
                        <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                            <FaChartBar /> Teaching Load (Hours)
                        </h3>
                        <div className="flex-1 min-h-0 -ml-4">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={barData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="name" tick={{fontSize: 9}} tickLine={false} axisLine={false} />
                                    <YAxis tick={{fontSize: 10}} tickLine={false} axisLine={false} />
                                    <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                                    <Bar dataKey="Theory" stackId="a" fill="#3b82f6" radius={[0,0,4,4]} />
                                    <Bar dataKey="Labs" stackId="a" fill="#8b5cf6" radius={[4,4,0,0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            )}

            {/* ── FILTERS & SEARCH ── */}
            {rows.length > 0 && (
                <div className="bg-white p-5 rounded-[24px] shadow-sm border border-gray-100 mb-6 flex flex-col lg:flex-row gap-4">
                    <div className="relative flex-1 group">
                        <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-indigo-500 transition-colors">
                            <FaSearch />
                        </div>
                        <input
                            type="text"
                            placeholder="Search by Faculty Name, Staff ID, or Subject..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-12 pr-10 py-3.5 bg-gray-50 border-none rounded-2xl text-sm font-bold text-gray-700 focus:ring-2 focus:ring-indigo-500/20 focus:bg-white transition-all placeholder:font-medium"
                        />
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <select value={filterPosition} onChange={(e) => setFilterPosition(e.target.value)} className="bg-gray-50 border-none text-gray-600 text-sm rounded-xl px-4 py-3 font-bold focus:ring-2 focus:ring-indigo-500/20 outline-none appearance-none min-w-[160px] cursor-pointer">
                            <option value="">All Positions</option>
                            {uniquePositions.map(pos => <option key={pos} value={pos}>{pos}</option>)}
                        </select>
                        <select value={filterSubject} onChange={(e) => setFilterSubject(e.target.value)} className="bg-gray-50 border-none text-gray-600 text-sm rounded-xl px-4 py-3 font-bold focus:ring-2 focus:ring-indigo-500/20 outline-none appearance-none min-w-[160px] cursor-pointer">
                            <option value="">All Subjects</option>
                            {uniqueSubjects.map(sub => <option key={sub} value={sub}>{sub}</option>)}
                        </select>
                        <select value={filterDivision} onChange={(e) => setFilterDivision(e.target.value)} className="bg-gray-50 border-none text-gray-600 text-sm rounded-xl px-4 py-3 font-bold focus:ring-2 focus:ring-indigo-500/20 outline-none appearance-none min-w-[160px] cursor-pointer">
                            <option value="">All Divisions</option>
                            {uniqueDivisions.map(div => <option key={div} value={div}>{div}</option>)}
                        </select>
                    </div>
                </div>
            )}

            {/* ── MAIN DATA TABLE ── */}
            <div className="bg-white rounded-[32px] shadow-sm border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50/50">
                                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Staff ID</th>
                                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Faculty Profile</th>
                                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Load Summary</th>
                                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center whitespace-nowrap">Theory</th>
                                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center whitespace-nowrap">Labs</th>
                                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center whitespace-nowrap">Weekly Hrs</th>
                                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center whitespace-nowrap">Status</th>
                                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center whitespace-nowrap">Schedule</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50 text-sm">
                            {filtered.length > 0 ? filtered.map((row) => (
                                <tr key={row._id} className="hover:bg-indigo-50/30 transition-colors group">
                                    <td className="px-6 py-5 text-gray-500 font-bold whitespace-nowrap">{row.staffId}</td>
                                    <td className="px-6 py-5">
                                        <div className="flex flex-col">
                                            <span className="font-black text-gray-900">{row.name}</span>
                                            <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">{row.position}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-5">
                                        <div className="flex flex-col gap-1">
                                            <div className="flex items-center gap-1.5 min-w-max">
                                                <span className="w-4 text-center font-black text-indigo-400">{row.metrics.subjectsAssigned.length}</span>
                                                <span className="text-xs text-gray-500">Subjects</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 min-w-max">
                                                <span className="w-4 text-center font-black text-emerald-400">{row.metrics.divisionsAssigned.length}</span>
                                                <span className="text-xs text-gray-500">Divisions</span>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-5 text-center">
                                        <span className="text-lg font-black text-gray-700">{row.metrics.theoryClasses}</span>
                                    </td>
                                    <td className="px-6 py-5 text-center">
                                        <span className="text-lg font-black text-gray-700">{row.metrics.labSessions}</span>
                                    </td>
                                    <td className="px-6 py-5 text-center">
                                        <span className="text-xl font-black text-indigo-700">{row.metrics.totalWeeklyHours}</span>
                                    </td>
                                    <td className="px-6 py-5 text-center">
                                        <span className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border ${getStatusColor(row.metrics.loadStatus)} whitespace-nowrap`}>
                                            {row.metrics.loadStatus}
                                        </span>
                                    </td>
                                    <td className="px-6 py-5 text-center">
                                        <button
                                            onClick={() => setSelectedRow(row)}
                                            className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl text-xs font-black uppercase hover:bg-indigo-600 hover:text-white transition-colors"
                                        >
                                            Details
                                        </button>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan="8" className="px-8 py-16 text-center">
                                        <div className="text-gray-400 font-bold text-sm">No faculty matching your filters</div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ── DETAIL MODAL ── */}
            {selectedRow && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm" onClick={() => setSelectedRow(null)} />
                    <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col relative z-10 animate-in fade-in zoom-in-95 duration-200">
                        
                        {/* Header */}
                        <div className="px-8 py-6 bg-indigo-600 flex justify-between items-start shrink-0">
                            <div>
                                <h3 className="text-2xl font-black text-white">{selectedRow.name}</h3>
                                <p className="text-indigo-200 text-sm font-bold mt-1">
                                    {selectedRow.position} • {selectedRow.department}
                                </p>
                            </div>
                            <button onClick={() => setSelectedRow(null)} className="w-8 h-8 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors">
                                <FaTimes />
                            </button>
                        </div>

                        {/* Body (Scrollable) */}
                        <div className="p-8 overflow-y-auto">
                            
                            {/* Summary Cards */}
                            <div className="grid grid-cols-3 gap-4 mb-8">
                                <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 flex items-center gap-4">
                                    <div className="w-12 h-12 bg-white rounded-xl shadow-sm text-indigo-500 flex justify-center items-center text-xl">
                                        <FaBookOpen />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Theory Classes</p>
                                        <p className="text-2xl font-black text-gray-900">{selectedRow.metrics.theoryClasses}</p>
                                    </div>
                                </div>
                                <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 flex items-center gap-4">
                                    <div className="w-12 h-12 bg-white rounded-xl shadow-sm text-purple-500 flex justify-center items-center text-xl">
                                        <FaClock />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Lab Sessions</p>
                                        <p className="text-2xl font-black text-gray-900">{selectedRow.metrics.labSessions}</p>
                                    </div>
                                </div>
                                <div className={`rounded-2xl p-4 border flex items-center gap-4 ${getStatusColor(selectedRow.metrics.loadStatus)}`}>
                                    <div>
                                        <p className="text-[10px] font-black uppercase tracking-widest opacity-70">Total Time / Load Map</p>
                                        <p className="text-2xl font-black mt-1">{selectedRow.metrics.totalWeeklyHours} <span className="text-sm font-bold opacity-80">hrs</span></p>
                                        <p className="text-xs font-black uppercase mt-1">{selectedRow.metrics.loadStatus}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Complete Weekly Schedule Breakdown */}
                            <h4 className="text-lg font-black text-gray-900 mb-4 flex items-center gap-2">
                                <FaCalendarAlt className="text-indigo-600" /> Weekly Timetable Details
                            </h4>
                            
                            <div className="space-y-4">
                                {Object.keys(selectedRow.weeklySchedule).map(day => {
                                    const slots = selectedRow.weeklySchedule[day];
                                    if (slots.length === 0) return null;
                                    
                                    return (
                                        <div key={day} className="border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
                                            <div className="bg-gray-50 px-5 py-3 border-b border-gray-100 font-black text-gray-700 uppercase tracking-wider text-xs">
                                                {day}
                                            </div>
                                            <div className="divide-y divide-gray-50">
                                                {slots.map((slot, idx) => (
                                                    <div key={idx} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-gray-50/50 transition-colors">
                                                        <div className="flex items-center gap-4 min-w-[140px]">
                                                            <div className="bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-bold text-gray-600 font-mono shadow-sm">
                                                                {slot.startTime} - {slot.endTime}
                                                            </div>
                                                        </div>
                                                        <div className="flex-1">
                                                            <p className="font-bold text-gray-900 text-sm">{slot.subject}</p>
                                                            <p className="text-xs text-gray-500 font-medium">Div: <span className="text-indigo-600 font-bold">{slot.division}</span></p>
                                                        </div>
                                                        <div>
                                                            <span className={`px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-wider ${
                                                                slot.type === 'Lab' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
                                                            }`}>
                                                                {slot.type}
                                                            </span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })}
                                {/* If completely empty */}
                                {Object.values(selectedRow.weeklySchedule).every(arr => arr.length === 0) && (
                                    <div className="text-center p-8 bg-gray-50 rounded-2xl border border-gray-100">
                                        <p className="text-gray-400 font-bold">No timetable slots assigned yet.</p>
                                    </div>
                                )}
                            </div>

                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FacultyWorkload;
