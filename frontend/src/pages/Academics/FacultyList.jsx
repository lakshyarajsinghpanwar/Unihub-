import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaUserTie, FaSearch, FaTimes, FaEye, FaFilePdf, FaFileExcel,
    FaUniversity, FaCalendarCheck, FaBookOpen, FaUsers, FaEnvelope, FaPhone
} from 'react-icons/fa';

const API = `${API_BASE_URL}/api/academic`;

const positionColorConfig = {
    'Professor': { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
    'Associate Professor': { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
    'Assistant Professor': { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
    'Lecturer': { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
    'Lab Instructor': { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
    'Teaching Assistant': { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' }
};

const Pill = ({ label, config }) => {
    const c = config?.[label] || { bg: 'bg-gray-50', text: 'text-gray-600', border: 'border-gray-200' };
    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${c.bg} ${c.text} ${c.border}`}>
            {label}
        </span>
    );
};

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

    const uniquePositions = ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Lab Instructor', 'Teaching Assistant'];
    const uniqueSubjects = [...new Set(rows.flatMap(r => r.workload.subjectsAssigned))].sort();
    const uniqueDivisions = [...new Set(rows.flatMap(r => r.workload.divisionsAssigned))].sort();

    const filtered = rows.filter(r => {
        const term = searchTerm.toLowerCase();
        const matchSearch = !searchTerm ||
            r.name.toLowerCase().includes(term) ||
            r.staffId.toLowerCase().includes(term) ||
            r.workload.subjectsAssigned.some(sub => sub.toLowerCase().includes(term));
            
        return (
            matchSearch &&
            (!filterPosition || r.position === filterPosition) &&
            (!filterSubject  || r.workload.subjectsAssigned.includes(filterSubject)) &&
            (!filterDivision || r.workload.divisionsAssigned.includes(filterDivision))
        );
    });

    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
            <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-400 font-bold text-xs uppercase tracking-wider animate-pulse">Loading Department Faculty...</p>
        </div>
    );

    return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                <div>
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl shadow-xs">
                            <FaUserTie />
                        </div>
                        <div>
                            <h1 className="text-2xl font-black text-gray-900">Faculty Roster</h1>
                            <p className="text-xs text-gray-500 font-medium mt-0.5">
                                {rows.length === 0
                                    ? 'No faculty members found in department.'
                                    : `${rows.length} faculty member${rows.length === 1 ? '' : 's'} registered in your department`}
                            </p>
                        </div>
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

            {/* Search & Filters */}
            {rows.length > 0 && (
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row gap-3">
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
                            <button
                                onClick={() => setSearchTerm('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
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

            {/* Faculty Table - Compact & No Horizontal Overflow */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="w-full overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="bg-gray-50/80 border-b border-gray-100 text-gray-400 uppercase text-[10px] font-bold tracking-wider">
                                <th className="px-5 py-3.5 w-28">Staff ID</th>
                                <th className="px-5 py-3.5 min-w-[200px]">Faculty Member</th>
                                <th className="px-5 py-3.5 w-44">Designation</th>
                                <th className="px-5 py-3.5 min-w-[240px]">Assigned Subjects</th>
                                <th className="px-5 py-3.5 w-28 text-center">Weekly Load</th>
                                <th className="px-5 py-3.5 w-24 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 font-medium">
                            {filtered.length > 0 ? filtered.map((row) => (
                                <tr key={row._id} className="hover:bg-indigo-50/20 transition-colors">
                                    <td className="px-5 py-3.5 font-mono font-bold text-gray-500">
                                        {row.staffId}
                                    </td>
                                    <td className="px-5 py-3.5">
                                        <div className="flex flex-col">
                                            <span className="font-bold text-gray-900 text-xs">{row.name}</span>
                                            <span className="text-[11px] text-gray-400 font-normal truncate max-w-[200px]">{row.email}</span>
                                        </div>
                                    </td>
                                    <td className="px-5 py-3.5">
                                        <Pill label={row.position} config={positionColorConfig} />
                                    </td>
                                    <td className="px-5 py-3.5">
                                        <div className="flex flex-wrap gap-1.5 max-w-[340px]">
                                            {row.workload.subjectsAssigned.length > 0 ? (
                                                row.workload.subjectsAssigned.map((sub, i) => (
                                                    <span key={i} className="text-[11px] font-medium text-gray-700 bg-gray-100 border border-gray-200/60 px-2 py-0.5 rounded-md whitespace-normal leading-tight">
                                                        {sub}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="text-[11px] text-gray-400 italic">No assigned subjects</span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-5 py-3.5 text-center">
                                        <span className="inline-flex items-center gap-1 font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg">
                                            {row.workload.totalWeeklyClasses} <span className="text-[10px] text-indigo-400 font-normal">slots</span>
                                        </span>
                                    </td>
                                    <td className="px-5 py-3.5 text-right">
                                        <button
                                            onClick={() => setSelectedRow(row)}
                                            className="p-2 bg-gray-50 hover:bg-indigo-50 hover:text-indigo-600 text-gray-600 rounded-xl transition-colors border border-gray-200 cursor-pointer"
                                            aria-label="View faculty profile and workload"
                                            title="View faculty profile and workload"
                                        >
                                            <FaEye size={13} />
                                        </button>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan="6" className="px-6 py-16 text-center text-gray-400">
                                        <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-2 text-gray-300">
                                            <FaUsers size={20} />
                                        </div>
                                        <p className="font-bold text-gray-500 text-xs">No faculty matching search filters</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Profile Dossier Modal — Light Professional University Styling */}
            {selectedRow && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-gray-900/40 backdrop-blur-xs" onClick={() => setSelectedRow(null)} />
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden relative z-10 animate-in fade-in zoom-in-95 duration-150 border border-gray-200">
                        {/* Compact Professional Modal Header */}
                        <div className="px-6 py-4 bg-white border-b border-gray-100 flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-3.5">
                                <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 font-black text-lg border border-blue-100 flex items-center justify-center shrink-0">
                                    {selectedRow.name.charAt(0)}
                                </div>
                                <div>
                                    <h3 className="text-base font-black text-gray-900">{selectedRow.name}</h3>
                                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                        <span className="text-xs font-bold text-gray-600">{selectedRow.position}</span>
                                        <span className="text-gray-300">•</span>
                                        <span className="text-xs font-mono text-gray-500">ID: {selectedRow.staffId}</span>
                                        <span className="text-gray-300">•</span>
                                        <span className="text-xs text-blue-600 font-semibold">{selectedRow.department}</span>
                                    </div>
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

                        {/* Modal Body — Clean Two-Column Layout */}
                        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Left Column: Professional Info & Contact */}
                                <div className="space-y-3">
                                    <div className="bg-gray-50/80 p-4 rounded-xl border border-gray-200/70 space-y-3">
                                        <h4 className="text-[11px] font-black uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                                            <FaUniversity className="text-blue-600" /> Professional Information
                                        </h4>
                                        <div className="space-y-2 text-xs">
                                            <div>
                                                <span className="text-gray-400 text-[10px] font-bold uppercase block">Department</span>
                                                <span className="font-semibold text-gray-800">{selectedRow.department}</span>
                                            </div>
                                            <div>
                                                <span className="text-gray-400 text-[10px] font-bold uppercase block">Specialization</span>
                                                <span className="font-semibold text-gray-800">{selectedRow.specialization || 'General Academic Focus'}</span>
                                            </div>
                                            <div>
                                                <span className="text-gray-400 text-[10px] font-bold uppercase block">Joining Date</span>
                                                <span className="font-semibold text-gray-800">
                                                    {new Date(selectedRow.joiningDate).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-gray-50/80 p-4 rounded-xl border border-gray-200/70 space-y-2.5">
                                        <h4 className="text-[11px] font-black uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                                            <FaEnvelope className="text-blue-600" /> Contact Details
                                        </h4>
                                        <div className="space-y-1.5 text-xs font-medium text-gray-700">
                                            <p className="flex items-center gap-2">
                                                <FaEnvelope className="text-gray-400 shrink-0" /> 
                                                <span className="break-all">{selectedRow.email}</span>
                                            </p>
                                            <p className="flex items-center gap-2">
                                                <FaPhone className="text-gray-400 shrink-0" /> 
                                                <span>{selectedRow.phoneNumber || 'Not provided'}</span>
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Right Column: Teaching Assignment */}
                                <div className="bg-gray-50/80 p-4 rounded-xl border border-gray-200/70 flex flex-col justify-between space-y-3">
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between pb-2.5 border-b border-gray-200/60">
                                            <h4 className="text-[11px] font-black uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                                                <FaCalendarCheck className="text-blue-600" /> Teaching Assignment
                                            </h4>
                                            <span className="text-xs font-black text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
                                                {selectedRow.workload.totalWeeklyClasses} Classes/Wk
                                            </span>
                                        </div>

                                        <div>
                                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1.5">
                                                Assigned Subjects
                                            </span>
                                            <div className="flex flex-wrap gap-1.5">
                                                {selectedRow.workload.subjectsAssigned.length > 0 ? (
                                                    selectedRow.workload.subjectsAssigned.map((s, i) => (
                                                        <span key={i} className="text-[11px] font-semibold bg-white text-gray-800 border border-gray-200/80 px-2 py-0.5 rounded-md whitespace-normal leading-tight shadow-2xs">
                                                            {s}
                                                        </span>
                                                    ))
                                                ) : (
                                                    <span className="text-xs text-gray-400 italic">No assigned subjects</span>
                                                )}
                                            </div>
                                        </div>

                                        <div>
                                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1.5">
                                                Assigned Divisions
                                            </span>
                                            <div className="flex flex-wrap gap-1.5">
                                                {selectedRow.workload.divisionsAssigned.length > 0 ? (
                                                    selectedRow.workload.divisionsAssigned.map((d, i) => (
                                                        <span key={i} className="text-[11px] font-bold bg-white text-blue-700 border border-blue-200 px-2 py-0.5 rounded-md shadow-2xs">
                                                            Division {d}
                                                        </span>
                                                    ))
                                                ) : (
                                                    <span className="text-xs text-gray-400 italic">No assigned divisions</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="pt-3 border-t border-gray-200/60 text-[11px] text-gray-500 flex items-center justify-between">
                                        <span>Status: <strong className="text-gray-700">Active Faculty</strong></span>
                                        <span className="font-mono text-gray-400">AY 2026-27</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-100 flex justify-end shrink-0">
                            <button
                                onClick={() => setSelectedRow(null)}
                                className="px-5 py-2 bg-white border border-gray-200 hover:bg-gray-100 rounded-xl text-xs font-bold text-gray-700 transition-colors cursor-pointer"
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

export default FacultyList;
