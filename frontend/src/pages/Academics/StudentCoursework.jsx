import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import { 
    FaBookOpen, FaClipboardList, FaAward, 
    FaSearch, FaFilter, FaEye, FaDownload, FaClock, 
    FaInfoCircle, FaCheckCircle, FaExclamationCircle, FaUserTie, 
    FaGraduationCap, FaTimes, FaCalendarAlt
} from 'react-icons/fa';
import axios from 'axios';
import useAuth from '../../hooks/useAuth';
import { toast } from 'react-toastify';

const API = `${API_BASE_URL}/api/assignments`;

const StudentCoursework = () => {
    const { user } = useAuth();
    const [assignments, setAssignments] = useState([]);
    const [coursework, setCoursework] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterSubject, setFilterSubject] = useState('All');
    const [selectedAssignment, setSelectedAssignment] = useState(null);
    const [showDetailModal, setShowDetailModal] = useState(false);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [assignmentsRes, courseworkRes] = await Promise.all([
                    axios.get(`${API}/student`),
                    axios.get(`${API}/student/coursework`)
                ]);
                setAssignments(assignmentsRes.data || []);
                setCoursework(courseworkRes.data || []);
            } catch (error) {
                toast.error('Failed to fetch coursework data');
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, []);

    const filteredAssignments = assignments.filter(a => {
        const matchesSearch = a.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                             a.subject.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesFilter = filterSubject === 'All' || a.subject === filterSubject;
        return matchesSearch && matchesFilter;
    });

    const subjects = ['All', ...new Set(assignments.map(a => a.subject))];

    const stats = {
        total: assignments.length,
        submitted: assignments.filter(a => a.submissionStatus !== 'Pending').length,
        pending: assignments.filter(a => a.submissionStatus === 'Pending').length,
        midSemAvg: coursework.length > 0 
            ? (coursework.reduce((acc, curr) => acc + (curr.midSemMarks || 0), 0) / coursework.length).toFixed(1)
            : '0.0',
        labManuals: {
            total: coursework.filter(c => c.labManualStatus !== 'N/A').length,
            checked: coursework.filter(c => c.labManualStatus === 'Checked').length
        }
    };

    const getStatusBadge = (status) => {
        const s = (status || 'pending').toLowerCase();
        if (s === 'evaluated') {
            return <span className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">Evaluated</span>;
        }
        if (s === 'submitted') {
            return <span className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">Submitted</span>;
        }
        return <span className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200">Pending</span>;
    };

    const isDueSoon = (deadline) => {
        if (!deadline) return false;
        const diffDays = (new Date(deadline) - new Date()) / (1000 * 60 * 60 * 24);
        return diffDays >= 0 && diffDays <= 3;
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center py-24">
                <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                <p className="mt-4 text-xs font-bold text-gray-400 uppercase tracking-widest">Loading Coursework...</p>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                <div>
                    <h1 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
                        <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                            <FaClipboardList size={20} />
                        </div>
                        Assignments & Coursework
                    </h1>
                    <p className="text-gray-500 text-xs font-medium mt-1">
                        Track deadlines, evaluate marks, and monitor lab manual verifications.
                    </p>
                </div>
            </div>

            {/* Summary Metrics Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm border-l-4 border-l-blue-500 flex items-center justify-between">
                    <div>
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Submitted</span>
                        <div className="flex items-baseline gap-1.5">
                            <span className="text-2xl font-black text-gray-900">{stats.submitted}</span>
                            <span className="text-xs font-bold text-gray-400">/ {stats.total}</span>
                        </div>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                        <FaClipboardList size={16} />
                    </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm border-l-4 border-l-amber-500 flex items-center justify-between">
                    <div>
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Pending Tasks</span>
                        <div className="flex items-baseline gap-1.5">
                            <span className="text-2xl font-black text-amber-600">{stats.pending}</span>
                            <span className="text-xs font-bold text-gray-400">due</span>
                        </div>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                        <FaClock size={16} />
                    </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm border-l-4 border-l-purple-500 flex items-center justify-between">
                    <div>
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Mid-Sem Avg</span>
                        <div className="flex items-baseline gap-1.5">
                            <span className="text-2xl font-black text-purple-600">{stats.midSemAvg}</span>
                            <span className="text-xs font-bold text-gray-400">/ 25.0</span>
                        </div>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                        <FaGraduationCap size={16} />
                    </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm border-l-4 border-l-emerald-500 flex items-center justify-between">
                    <div>
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Lab Manuals</span>
                        <div className="flex items-baseline gap-1.5">
                            <span className="text-2xl font-black text-emerald-600">{stats.labManuals.checked}</span>
                            <span className="text-xs font-bold text-gray-400">/ {stats.labManuals.total} Verified</span>
                        </div>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <FaCheckCircle size={16} />
                    </div>
                </div>
            </div>

            {/* Active Pending Assignments Section */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                        <span>Active Tasks & Deadlines</span>
                        <span className="px-2 py-0.5 bg-amber-50 text-amber-700 rounded-md text-[10px] font-black border border-amber-200">
                            {assignments.filter(a => a.submissionStatus === 'Pending').length} Pending
                        </span>
                    </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {assignments.filter(a => a.submissionStatus === 'Pending').slice(0, 6).map((assignment) => {
                        const urgent = isDueSoon(assignment.deadline);
                        return (
                            <div 
                                key={assignment._id} 
                                className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:border-blue-300 hover:shadow-md transition-all duration-200 flex flex-col justify-between"
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-2">
                                        <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-[10px] font-black uppercase tracking-wider rounded-md border border-blue-100">
                                            {assignment.subject}
                                        </span>
                                        {urgent && (
                                            <span className="px-2 py-0.5 bg-rose-50 text-rose-600 text-[10px] font-extrabold uppercase tracking-wider rounded-md border border-rose-200 flex items-center gap-1">
                                                <FaExclamationCircle size={9} /> Due Soon
                                            </span>
                                        )}
                                    </div>

                                    <h3 className="text-sm font-bold text-gray-900 leading-snug mb-1 line-clamp-2">
                                        {assignment.title}
                                    </h3>
                                    
                                    <p className="text-gray-500 text-xs leading-relaxed line-clamp-2 mb-3">
                                        {assignment.description || 'Check instructions and requirements in the course document.'}
                                    </p>
                                </div>

                                <div className="pt-3 border-t border-gray-100 space-y-3">
                                    <div className="flex items-center justify-between text-[11px] text-gray-500">
                                        <div className="flex items-center gap-1.5 truncate max-w-[150px]">
                                            <FaUserTie className="text-blue-500 shrink-0" size={11} />
                                            <span className="truncate font-medium">Prof. {assignment.faculty?.name || 'Faculty'}</span>
                                        </div>
                                        <div className={`flex items-center gap-1 font-bold ${urgent ? 'text-rose-600' : 'text-gray-600'}`}>
                                            <FaCalendarAlt size={10} />
                                            <span>{new Date(assignment.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <button 
                                            type="button"
                                            onClick={() => { setSelectedAssignment(assignment); setShowDetailModal(true); }}
                                            className="flex-1 py-2 px-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-1.5 active:scale-95"
                                        >
                                            <FaEye size={11} />
                                            <span>View Details</span>
                                        </button>
                                        {assignment.fileUrl && (
                                            <a 
                                                href={`${API_BASE_URL}${assignment.fileUrl}`}
                                                download={assignment.originalFileName}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="p-2 bg-gray-50 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-xl border border-gray-200/70 transition-colors"
                                                title="Download Assignment File"
                                            >
                                                <FaDownload size={12} />
                                            </a>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}

                    {assignments.filter(a => a.submissionStatus === 'Pending').length === 0 && (
                        <div className="col-span-full bg-white border-2 border-dashed border-gray-200 rounded-2xl p-8 text-center">
                            <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center mx-auto mb-2">
                                <FaCheckCircle size={20} />
                            </div>
                            <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider">All Caught Up!</h3>
                            <p className="text-gray-400 text-xs mt-0.5">No pending assignments found in your course queue.</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Assignments Submissions Table */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <FaClipboardList className="text-blue-500" />
                        <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                            Coursework Submissions History
                        </h2>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        <div className="relative">
                            <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                            <input 
                                type="text"
                                placeholder="Search title or course..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 focus:bg-white focus:border-blue-500 outline-none w-44 sm:w-56 transition-all"
                            />
                        </div>
                        <div className="relative">
                            <FaFilter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                            <select 
                                value={filterSubject}
                                onChange={(e) => setFilterSubject(e.target.value)}
                                className="pl-8 pr-6 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 focus:bg-white focus:border-blue-500 outline-none appearance-none transition-all cursor-pointer"
                            >
                                {subjects.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead>
                            <tr className="bg-gray-50/70 border-b border-gray-100 text-[10px] font-black text-gray-400 uppercase tracking-wider">
                                <th className="px-5 py-3">Course & Faculty</th>
                                <th className="px-5 py-3">Assignment Title</th>
                                <th className="px-5 py-3">Deadline</th>
                                <th className="px-5 py-3">Status</th>
                                <th className="px-5 py-3 text-center">Marks</th>
                                <th className="px-5 py-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filteredAssignments.map((assignment) => (
                                <tr key={assignment._id} className="hover:bg-blue-50/30 transition-colors">
                                    <td className="px-5 py-3.5">
                                        <div className="font-bold text-gray-900">{assignment.subject}</div>
                                        <div className="text-gray-400 text-[11px] flex items-center gap-1 mt-0.5">
                                            <FaUserTie size={10} className="text-gray-400" />
                                            <span>Prof. {assignment.faculty?.name || 'Faculty'}</span>
                                        </div>
                                    </td>
                                    <td className="px-5 py-3.5 font-medium text-gray-800 max-w-xs truncate">
                                        {assignment.title}
                                    </td>
                                    <td className="px-5 py-3.5 text-gray-500 font-medium">
                                        {new Date(assignment.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                                    </td>
                                    <td className="px-5 py-3.5">
                                        {getStatusBadge(assignment.submissionStatus)}
                                    </td>
                                    <td className="px-5 py-3.5 text-center">
                                        {assignment.marks !== null && assignment.marks !== undefined ? (
                                            <span className="font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                                                {assignment.marks} <span className="text-gray-400 font-normal">/ {assignment.maxMarks}</span>
                                            </span>
                                        ) : (
                                            <span className="text-gray-400 font-medium text-[11px]">Pending</span>
                                        )}
                                    </td>
                                    <td className="px-5 py-3.5 text-right">
                                        <button 
                                            type="button"
                                            onClick={() => { setSelectedAssignment(assignment); setShowDetailModal(true); }}
                                            className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                                            title="View Details"
                                        >
                                            <FaEye size={14} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {filteredAssignments.length === 0 && (
                                <tr>
                                    <td colSpan="6" className="px-5 py-10 text-center text-gray-400 text-xs">
                                        No assignments match your search or filter criteria.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Bottom Row: Mid-Sem Marks & Lab Manual Status */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Mid-Semester Marks */}
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <FaAward className="text-purple-500" />
                            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                                Mid-Semester Exam Marks
                            </h2>
                        </div>
                        <span className="text-[11px] font-bold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-100">
                            Avg: {stats.midSemAvg} / 25
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-gray-50/70 border-b border-gray-100 text-[10px] font-black text-gray-400 uppercase tracking-wider">
                                <tr>
                                    <th className="px-4 py-2.5 text-center w-10">#</th>
                                    <th className="px-4 py-2.5">Subject</th>
                                    <th className="px-4 py-2.5 text-center">Max Marks</th>
                                    <th className="px-4 py-2.5 text-center">Obtained</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {coursework.map((record, idx) => (
                                    <tr key={record._id || idx} className="hover:bg-purple-50/20 transition-colors">
                                        <td className="px-4 py-3 text-center text-gray-400 font-bold">{idx + 1}</td>
                                        <td className="px-4 py-3 font-bold text-gray-800">{record.subject}</td>
                                        <td className="px-4 py-3 text-center text-gray-500">{record.midSemMaxMarks || 25}</td>
                                        <td className="px-4 py-3 text-center">
                                            {record.midSemMarks !== undefined && record.midSemMarks !== null ? (
                                                <span className="font-extrabold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                                                    {record.midSemMarks}
                                                </span>
                                            ) : (
                                                <span className="text-gray-400 text-[11px]">Pending</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                                {coursework.length === 0 && (
                                    <tr>
                                        <td colSpan="4" className="px-4 py-8 text-center text-gray-400 text-xs">
                                            No mid-semester examination records published yet.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Lab Manual Status */}
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <FaBookOpen className="text-emerald-500" />
                            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                                Lab Manual Verification
                            </h2>
                        </div>
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-100">
                            {stats.labManuals.checked}/{stats.labManuals.total} Verified
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-gray-50/70 border-b border-gray-100 text-[10px] font-black text-gray-400 uppercase tracking-wider">
                                <tr>
                                    <th className="px-4 py-2.5 text-center w-10">#</th>
                                    <th className="px-4 py-2.5">Lab Course</th>
                                    <th className="px-4 py-2.5 text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {coursework.filter(c => c.labManualStatus !== 'N/A').map((record, idx) => (
                                    <tr key={record._id || idx} className="hover:bg-emerald-50/20 transition-colors">
                                        <td className="px-4 py-3 text-center text-gray-400 font-bold">{idx + 1}</td>
                                        <td className="px-4 py-3 font-bold text-gray-800">{record.subject}</td>
                                        <td className="px-4 py-3 text-center">
                                            <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${
                                                record.labManualStatus === 'Checked'
                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                            }`}>
                                                {record.labManualStatus}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                                {coursework.filter(c => c.labManualStatus !== 'N/A').length === 0 && (
                                    <tr>
                                        <td colSpan="3" className="px-4 py-8 text-center text-gray-400 text-xs">
                                            No practical lab courses found in this semester.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Assignment Detail Modal */}
            {showDetailModal && selectedAssignment && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-gray-100 flex flex-col overflow-hidden">
                        {/* Header */}
                        <div className="px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex items-center justify-between">
                            <div>
                                <span className="px-2 py-0.5 bg-white/20 text-white text-[10px] font-black uppercase tracking-wider rounded-md">
                                    {selectedAssignment.subject}
                                </span>
                                <h2 className="text-base font-bold mt-1 leading-tight">{selectedAssignment.title}</h2>
                            </div>
                            <button 
                                type="button"
                                onClick={() => setShowDetailModal(false)}
                                className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
                            >
                                <FaTimes size={15} />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="p-6 space-y-4 text-xs">
                            <div>
                                <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">
                                    Description & Instructions
                                </h3>
                                <div className="p-3 bg-gray-50 rounded-xl text-gray-700 leading-relaxed border border-gray-100">
                                    {selectedAssignment.description || 'No additional instructions provided by faculty.'}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100 flex items-center justify-between">
                                    <div>
                                        <span className="text-[10px] font-bold text-blue-700 uppercase">Max Marks</span>
                                        <div className="text-base font-black text-blue-900">{selectedAssignment.maxMarks}</div>
                                    </div>
                                    <FaAward className="text-blue-400" size={22} />
                                </div>

                                <div className="p-3 bg-amber-50/50 rounded-xl border border-amber-100 flex items-center justify-between">
                                    <div>
                                        <span className="text-[10px] font-bold text-amber-700 uppercase">Deadline</span>
                                        <div className="text-xs font-black text-amber-900">
                                            {new Date(selectedAssignment.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                                        </div>
                                    </div>
                                    <FaClock className="text-amber-400" size={20} />
                                </div>
                            </div>

                            {selectedAssignment.fileUrl && (
                                <a 
                                    href={`${API_BASE_URL}${selectedAssignment.fileUrl}`}
                                    download={selectedAssignment.originalFileName}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-full py-2.5 px-4 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                                >
                                    <FaDownload size={12} />
                                    <span>Download Assignment Attachment</span>
                                </a>
                            )}

                            {selectedAssignment.remarks && (
                                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100 flex items-start gap-2">
                                    <FaInfoCircle className="text-emerald-600 mt-0.5 shrink-0" size={13} />
                                    <div>
                                        <span className="text-[10px] font-bold text-emerald-800 uppercase block">Faculty Evaluation Remarks</span>
                                        <p className="text-emerald-900 text-xs font-medium mt-0.5">{selectedAssignment.remarks}</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="px-6 py-3 bg-gray-50 border-t border-gray-100 flex justify-end">
                            <button 
                                type="button"
                                onClick={() => setShowDetailModal(false)}
                                className="px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl text-xs font-bold hover:bg-gray-100 transition-colors"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentCoursework;
