import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaUserTie, FaSearch, FaTimes, FaEye, FaFilePdf, FaFileExcel,
    FaChalkboardTeacher, FaUniversity, FaCalendarCheck, FaBookOpen, FaUsers
} from 'react-icons/fa';

const API = 'http://localhost:5001/api/academic';

// ── Helpers ──────────────────────────────────────────────────────────────
const positionColorConfig = {
    'Professor': { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-100' },
    'Associate Professor': { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-100' },
    'Assistant Professor': { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-100' },
    'Lecturer': { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-100' },
    'Lab Instructor': { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-100' },
    'Teaching Assistant': { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-100' }
};

const Pill = ({ label, config }) => {
    const c = config?.[label] || { bg: 'bg-gray-50', text: 'text-gray-600', border: 'border-gray-200' };
    return (
        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${c.bg} ${c.text} ${c.border}`}>
            {label}
        </span>
    );
};

// ── Export helpers ────────────────────────────────────────────────────────
const exportToCSV = (rows) => {
    const headers = ['Staff ID', 'Name', 'Position', 'Department', 'Specialization', 'Subjects Assigned', 'Divisions Assigned', 'Total Weekly Classes', 'Email', 'Phone Number', 'Date of Joining'];
    const csvRows = [
        headers.join(','),
        ...rows.map(r => [
            r.staffId, `"${r.name}"`, r.position, `"${r.department}"`, `"${r.specialization}"`, 
            `"${r.workload.subjectsAssigned.join('; ')}"`, `"${r.workload.divisionsAssigned.join('; ')}"`, r.workload.totalWeeklyClasses,
            r.email, r.phoneNumber, new Date(r.joiningDate).toLocaleDateString('en-IN')
        ].join(','))
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'faculty_list_report.csv'; a.click();
    URL.revokeObjectURL(url);
};

const exportToHTML = (rows) => {
    const tableRows = rows.map(r => `
        <tr>
            <td>${r.staffId}</td><td>${r.name}</td><td>${r.position}</td>
            <td>${r.department}</td><td>${r.specialization}</td>
            <td>${r.workload.subjectsAssigned.join(', ') || 'None'}</td>
            <td>${r.workload.divisionsAssigned.join(', ') || 'None'}</td>
            <td>${r.workload.totalWeeklyClasses}</td>
            <td>${r.email}</td><td>${r.phoneNumber}</td>
            <td>${new Date(r.joiningDate).toLocaleDateString('en-IN')}</td>
        </tr>`).join('');

    const html = `<html><head><title>Faculty List Report</title><style>
        body{font-family:Arial,sans-serif;padding:20px}
        h1{color:#1e3a8a}table{width:100%;border-collapse:collapse;font-size:12px}
        th,td{border:1px solid #e5e7eb;padding:8px 12px;text-align:left}
        th{background:#f9fafb;font-weight:700}tr:nth-child(even){background:#f9fafb}
    </style></head><body>
    <h1>Faculty List Report</h1>
    <p>Generated: ${new Date().toLocaleString('en-IN')}</p>
    <table><thead><tr>
        <th>Staff ID</th><th>Name</th><th>Position</th><th>Department</th><th>Specialization</th>
        <th>Subjects</th><th>Divisions</th><th>Classes/Week</th><th>Email</th><th>Phone Number</th><th>Joining Date</th>
    </tr></thead><tbody>${tableRows}</tbody></table></body></html>`;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'faculty_list_report.html'; a.click();
    URL.revokeObjectURL(url);
};

// ── Main Component ────────────────────────────────────────────────────────
const FacultyList = () => {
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
                const res = await axios.get(`${API}/faculty/list`, config);
                setRows(res.data || []);
            } catch (err) {
                toast.error('Failed to load faculty list');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    // ── Derived filter options ────────────────────────────────────────────
    const uniquePositions = ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Lab Instructor', 'Teaching Assistant'];
    
    // Aggregate unique subjects and divisions from all rows
    const uniqueSubjects = [...new Set(rows.flatMap(r => r.workload.subjectsAssigned))].sort();
    const uniqueDivisions = [...new Set(rows.flatMap(r => r.workload.divisionsAssigned))].sort();

    // ── Filtered rows ─────────────────────────────────────────────────────
    const filtered = rows.filter(r => {
        const term = searchTerm.toLowerCase();
        const matchSearch = !searchTerm ||
            r.name.toLowerCase().includes(term) ||
            r.staffId.toLowerCase().includes(term) ||
            r.workload.subjectsAssigned.some(sub => sub.toLowerCase().includes(term));
            
        return (
            matchSearch &&
            (!filterPosition || r.position  === filterPosition) &&
            (!filterSubject  || r.workload.subjectsAssigned.includes(filterSubject)) &&
            (!filterDivision || r.workload.divisionsAssigned.includes(filterDivision))
        );
    });

    // ── Loading ───────────────────────────────────────────────────────────
    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
            <div className="w-14 h-14 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-400 font-bold animate-pulse text-sm uppercase tracking-wider">Loading departmental faculty...</p>
        </div>
    );

    return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen">

            {/* ── PAGE HEADER ── */}
            <div className="mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-black text-gray-900 flex items-center gap-3">
                        <span className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-200">
                            <FaUserTie className="text-white" size={22} />
                        </span>
                        Faculty List
                    </h1>
                    <p className="text-gray-400 mt-2 ml-1 font-medium text-sm">
                        {rows.length === 0
                            ? 'No faculty members found in your department.'
                            : `${rows.length} faculty member(s) found in your department`}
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
                            <FaFilePdf size={13} /> Export Excel View
                        </button>
                    </div>
                )}
            </div>

            {/* ── FILTERS & SEARCH ── */}
            {rows.length > 0 && (
                <div className="bg-white p-5 rounded-[24px] shadow-sm border border-gray-100 mb-6 flex flex-col lg:flex-row gap-4">
                    {/* Search Component */}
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
                        {searchTerm && (
                            <button
                                onClick={() => setSearchTerm('')}
                                className="absolute inset-y-0 right-4 flex items-center text-gray-400 hover:text-gray-600"
                            >
                                <FaTimes />
                            </button>
                        )}
                    </div>

                    <div className="flex flex-wrap gap-3">
                        {/* Position Filter */}
                        <select
                            value={filterPosition}
                            onChange={(e) => setFilterPosition(e.target.value)}
                            className="bg-gray-50 border-none text-gray-600 text-sm rounded-xl px-4 py-3 font-bold focus:ring-2 focus:ring-indigo-500/20 outline-none appearance-none min-w-[160px] cursor-pointer"
                        >
                            <option value="">All Positions</option>
                            {uniquePositions.map(pos => <option key={pos} value={pos}>{pos}</option>)}
                        </select>

                        {/* Subject Filter */}
                        <select
                            value={filterSubject}
                            onChange={(e) => setFilterSubject(e.target.value)}
                            className="bg-gray-50 border-none text-gray-600 text-sm rounded-xl px-4 py-3 font-bold focus:ring-2 focus:ring-indigo-500/20 outline-none appearance-none min-w-[160px] cursor-pointer"
                        >
                            <option value="">All Subjects</option>
                            {uniqueSubjects.map(sub => <option key={sub} value={sub}>{sub}</option>)}
                        </select>

                        {/* Division Filter */}
                        <select
                            value={filterDivision}
                            onChange={(e) => setFilterDivision(e.target.value)}
                            className="bg-gray-50 border-none text-gray-600 text-sm rounded-xl px-4 py-3 font-bold focus:ring-2 focus:ring-indigo-500/20 outline-none appearance-none min-w-[160px] cursor-pointer"
                        >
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
                                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Staff ID</th>
                                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Faculty Name</th>
                                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Position</th>
                                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Subjects Assigned</th>
                                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Weekly Classes</th>
                                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center whitespace-nowrap">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50 text-sm">
                            {filtered.length > 0 ? filtered.map((row) => (
                                <tr key={row._id} className="hover:bg-indigo-50/30 transition-colors group">
                                    <td className="px-8 py-5 text-gray-500 font-bold whitespace-nowrap">{row.staffId}</td>
                                    <td className="px-8 py-5">
                                        <div className="flex flex-col">
                                            <span className="font-black text-gray-900">{row.name}</span>
                                            <span className="text-xs text-gray-400 font-medium">{row.email}</span>
                                        </div>
                                    </td>
                                    <td className="px-8 py-5 whitespace-nowrap">
                                        <Pill label={row.position} config={positionColorConfig} />
                                    </td>
                                    <td className="px-8 py-5">
                                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                                            {row.workload.subjectsAssigned.length > 0 ? (
                                                row.workload.subjectsAssigned.map((sub, i) => (
                                                    <span key={i} className="text-xs font-bold text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md truncate max-w-[150px]">
                                                        {sub}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="text-xs text-gray-400 italic">None</span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-8 py-5">
                                        <div className="flex items-center gap-2">
                                            <span className="font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-lg">
                                                {row.workload.totalWeeklyClasses}
                                            </span>
                                            <span className="text-xs text-gray-400 font-bold">Slots</span>
                                        </div>
                                    </td>
                                    <td className="px-8 py-5 text-center">
                                        <button
                                            onClick={() => setSelectedRow(row)}
                                            className="inline-flex items-center gap-2 px-4 py-2 bg-white border-2 border-gray-100 rounded-xl text-xs font-black text-indigo-600 uppercase tracking-wider hover:border-indigo-100 hover:bg-indigo-50 transition-all focus:ring-4 focus:ring-indigo-50"
                                        >
                                            <FaEye /> View
                                        </button>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan="6" className="px-8 py-16 text-center">
                                        <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4 text-gray-300">
                                            <FaUsers size={24} />
                                        </div>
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
                    <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-2xl overflow-hidden relative z-10 animate-in fade-in zoom-in-95 duration-200">
                        
                        {/* Header */}
                        <div className="px-8 py-6 bg-indigo-600 flex justify-between items-start">
                            <div>
                                <h3 className="text-2xl font-black text-white">{selectedRow.name}</h3>
                                <div className="flex items-center gap-3 mt-2">
                                    <span className="px-2.5 py-1 bg-white/20 rounded-md text-[10px] font-black text-white uppercase tracking-wider">
                                        {selectedRow.position}
                                    </span>
                                    <span className="text-indigo-100 text-sm font-medium">{selectedRow.staffId}</span>
                                </div>
                            </div>
                            <button onClick={() => setSelectedRow(null)} className="w-8 h-8 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors">
                                <FaTimes />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="p-8">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {/* Left Col */}
                                <div className="space-y-6">
                                    <div>
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Department</p>
                                        <p className="text-sm font-bold text-gray-900 flex items-center gap-2">
                                            <FaUniversity className="text-gray-400" /> {selectedRow.department}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Specialization</p>
                                        <p className="text-sm font-bold text-gray-900 flex items-center gap-2">
                                            <FaBookOpen className="text-gray-400" /> {selectedRow.specialization}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Contact Info</p>
                                        <div className="space-y-1 mt-2 bg-gray-50 rounded-xl p-3 border border-gray-100">
                                            <p className="text-sm font-bold text-gray-700 truncate">{selectedRow.email}</p>
                                            <p className="text-sm font-bold text-gray-700">{selectedRow.phoneNumber}</p>
                                        </div>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Date of Joining</p>
                                        <p className="text-sm font-bold text-gray-900 block">
                                            {new Date(selectedRow.joiningDate).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}
                                        </p>
                                    </div>
                                </div>

                                {/* Right Col: Workload */}
                                <div>
                                    <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-6 h-full">
                                        <h4 className="flex items-center gap-2 text-indigo-800 font-black mb-6">
                                            <FaCalendarCheck /> Workload Summary
                                        </h4>
                                        <div className="space-y-5">
                                            <div>
                                                <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest flex justify-between">
                                                    Subjects Assigned
                                                    <span className="bg-indigo-200 text-indigo-800 px-1.5 py-0.5 rounded text-[9px]">{selectedRow.workload.subjectsAssigned.length}</span>
                                                </p>
                                                <div className="mt-2 flex flex-wrap gap-1.5">
                                                    {selectedRow.workload.subjectsAssigned.length > 0 ? (
                                                        selectedRow.workload.subjectsAssigned.map((sub, i) => (
                                                            <span key={i} className="text-xs font-bold bg-white text-indigo-700 border border-indigo-100 px-2 py-1 rounded-md">
                                                                {sub}
                                                            </span>
                                                        ))
                                                    ) : <span className="text-xs text-indigo-300 italic">No assigned subjects</span>}
                                                </div>
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest flex justify-between">
                                                    Divisions Assigned
                                                    <span className="bg-indigo-200 text-indigo-800 px-1.5 py-0.5 rounded text-[9px]">{selectedRow.workload.divisionsAssigned.length}</span>
                                                </p>
                                                <div className="mt-2 flex flex-wrap gap-1.5">
                                                    {selectedRow.workload.divisionsAssigned.length > 0 ? (
                                                        selectedRow.workload.divisionsAssigned.map((div, i) => (
                                                            <span key={i} className="text-xs font-bold bg-white text-indigo-700 border border-indigo-100 px-2 py-1 rounded-md">
                                                                {div}
                                                            </span>
                                                        ))
                                                    ) : <span className="text-xs text-indigo-300 italic">No assigned divisions</span>}
                                                </div>
                                            </div>
                                            <div className="pt-4 border-t border-indigo-200/60 flex items-center justify-between">
                                                <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">Total Weekly Classes</p>
                                                <p className="text-2xl font-black text-indigo-700">{selectedRow.workload.totalWeeklyClasses}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                    </div>
                </div>
            )}
        </div>
    );
};

export default FacultyList;
