import { useState, useEffect } from 'react';
import { 
    FaBookOpen, FaUserCheck, FaClipboardList, FaAward, 
    FaSearch, FaFilter, FaEye, FaDownload, FaClock, 
    FaInfoCircle, FaCheckCircle, FaExclamationCircle, FaUserTie, FaGraduationCap
} from 'react-icons/fa';
import axios from 'axios';
import useAuth from '../../hooks/useAuth';
import { toast } from 'react-toastify';

const API = "http://localhost:5001/api/assignments";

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
                setAssignments(assignmentsRes.data);
                setCoursework(courseworkRes.data);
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
            : 0,
        labManuals: {
            total: coursework.filter(c => c.labManualStatus !== 'N/A').length,
            checked: coursework.filter(c => c.labManualStatus === 'Checked').length
        }
    };

    const getStatusColor = (status) => {
        switch (status.toLowerCase()) {
            case 'evaluated': return 'bg-green-100 text-green-700';
            case 'submitted': return 'bg-blue-100 text-blue-700';
            case 'pending': return 'bg-amber-100 text-amber-700';
            default: return 'bg-gray-100 text-gray-700';
        }
    };

    if (loading) return <div className="flex justify-center items-center h-full">Loading Coursework...</div>;

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-gray-900">Assignments & Coursework</h1>
                    <p className="text-gray-500 font-medium">Track your academic progress and submissions</p>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white p-6 rounded-[24px] border border-gray-100 shadow-sm border-l-4 border-blue-500">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Assignments</span>
                        <FaClipboardList className="text-blue-500" />
                    </div>
                    <div className="flex items-end gap-2">
                        <span className="text-2xl font-black text-gray-900">{stats.submitted}</span>
                        <span className="text-sm font-bold text-gray-400 mb-1">/ {stats.total} Submitted</span>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-[24px] border border-gray-100 shadow-sm border-l-4 border-amber-500">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Pending</span>
                        <FaClock className="text-amber-500" />
                    </div>
                    <div className="flex items-end gap-2">
                        <span className="text-2xl font-black text-gray-900">{stats.pending}</span>
                        <span className="text-sm font-bold text-gray-400 mb-1">Due Soon</span>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-[24px] border border-gray-100 shadow-sm border-l-4 border-purple-500">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Mid-Sem Avg</span>
                        <FaGraduationCap className="text-purple-500" />
                    </div>
                    <div className="flex items-end gap-2">
                        <span className="text-2xl font-black text-gray-900">{stats.midSemAvg}</span>
                        <span className="text-sm font-bold text-gray-400 mb-1">/ 25.0</span>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-[24px] border border-gray-100 shadow-sm border-l-4 border-green-500">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Lab Manuals</span>
                        <FaCheckCircle className="text-green-500" />
                    </div>
                    <div className="flex items-end gap-2">
                        <span className="text-2xl font-black text-gray-900">{stats.labManuals.checked}</span>
                        <span className="text-sm font-bold text-gray-400 mb-1">/ {stats.labManuals.total} Checked</span>
                    </div>
                </div>
            </div>

            {/* Dashboard summary cards etc above... */}
            
            {/* Active Assignments Card Section */}
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-black text-gray-900 flex items-center gap-3">
                        <div className="p-2 bg-blue-100 text-blue-600 rounded-xl">
                            <FaClipboardList size={20} />
                        </div>
                        Active Assignments from Faculty
                    </h2>
                    <span className="px-4 py-1.5 bg-gray-100 text-gray-500 rounded-full text-[10px] font-black uppercase tracking-widest">
                        {assignments.filter(a => a.submissionStatus === 'Pending').length} Pending Tasks
                    </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {assignments.filter(a => a.submissionStatus === 'Pending').slice(0, 6).map((assignment) => (
                        <div key={assignment._id} className="bg-white rounded-[32px] p-8 shadow-xl shadow-gray-200/50 border border-gray-100 hover:border-blue-400 transition-all group relative overflow-hidden flex flex-col h-full">
                            {/* Accent Background */}
                            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-50/50 rounded-bl-[100px] -mr-8 -mt-8 -z-0 group-hover:bg-blue-100 transition-colors" />
                            
                            <div className="relative z-10 flex flex-col h-full">
                                <div className="flex justify-between items-start mb-6">
                                    <span className="px-3 py-1 bg-blue-50 text-blue-600 text-[10px] font-black uppercase tracking-widest rounded-full border border-blue-100">
                                        {assignment.subject}
                                    </span>
                                    <div className="p-2 bg-gray-50 text-gray-400 rounded-xl group-hover:bg-blue-600 group-hover:text-white transition-all shadow-sm">
                                        <FaClock size={14} />
                                    </div>
                                </div>

                                <h3 className="text-xl font-black text-gray-900 leading-tight mb-2 group-hover:text-blue-600 transition-colors line-clamp-2 uppercase">
                                    {assignment.title}
                                </h3>
                                
                                <p className="text-gray-500 text-sm font-medium leading-relaxed line-clamp-2 mb-6 flex-1">
                                    {assignment.description || 'Review the attached file for instructions and requirements.'}
                                </p>

                                <div className="space-y-4 pt-6 border-t border-gray-50 mt-auto">
                                    <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest">
                                        <div className="flex items-center gap-2 text-gray-400">
                                            <FaUserTie className="text-blue-500" />
                                            Prof. {assignment.faculty?.name}
                                        </div>
                                        <div className="text-rose-500 flex items-center gap-1">
                                            Due: {new Date(assignment.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                                        </div>
                                    </div>

                                    <div className="flex gap-2">
                                        <button 
                                            onClick={() => { setSelectedAssignment(assignment); setShowDetailModal(true); }}
                                            className="flex-1 py-3 bg-gray-900 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-blue-600 transition-all shadow-lg shadow-gray-200 active:scale-[0.98]"
                                        >
                                            View Details
                                        </button>
                                        {assignment.fileUrl && (
                                            <a 
                                                href={`http://localhost:5001${assignment.fileUrl}`}
                                                download={assignment.originalFileName}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="p-3 bg-blue-50 text-blue-600 rounded-2xl hover:bg-blue-600 hover:text-white transition-all border border-blue-100 shadow-sm"
                                                title="Download Assignment"
                                            >
                                                <FaDownload size={14} />
                                            </a>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                    {assignments.filter(a => a.submissionStatus === 'Pending').length === 0 && (
                        <div className="col-span-full bg-gray-50/50 border-2 border-dashed border-gray-100 rounded-[32px] p-12 text-center">
                            <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center mx-auto mb-4 text-gray-200">
                                <FaCheckCircle size={32} />
                            </div>
                            <h3 className="text-lg font-bold text-gray-400">All Caught Up!</h3>
                            <p className="text-gray-400 text-sm mt-1">No pending assignments found in your dashboard.</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Assignments Table Section */}
            <div className="bg-white rounded-[32px] border border-gray-100 shadow-xl shadow-gray-200/50 overflow-hidden">
                <div className="p-8 border-b border-gray-50 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <h2 className="text-xl font-bold flex items-center gap-2">
                        <FaClipboardList className="text-blue-500" />
                        Assignment Submissions
                    </h2>
                    <div className="flex flex-col sm:flex-row items-center gap-4">
                        <div className="relative w-full sm:w-64">
                            <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input 
                                type="text"
                                placeholder="Search assignments..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-12 pr-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500/20 transition-all font-medium text-sm"
                            />
                        </div>
                        <div className="relative w-full sm:w-48">
                            <FaFilter className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                            <select 
                                value={filterSubject}
                                onChange={(e) => setFilterSubject(e.target.value)}
                                className="w-full pl-12 pr-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500/20 transition-all font-medium text-sm appearance-none"
                            >
                                {subjects.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                    </div>
                </div>
                
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-gray-50/50">
                                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Subject & Faculty</th>
                                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Assignment Title</th>
                                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Deadline</th>
                                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Status</th>
                                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">Marks</th>
                                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {filteredAssignments.map((assignment) => (
                                <tr key={assignment._id} className="hover:bg-gray-50/50 transition-colors group">
                                    <td className="px-8 py-6">
                                        <div className="flex flex-col">
                                            <span className="font-bold text-gray-900">{assignment.subject}</span>
                                            <span className="text-gray-400 text-xs flex items-center gap-1">
                                                <FaUserTie size={10} />
                                                {assignment.faculty?.name}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="px-8 py-6 font-medium text-gray-700">{assignment.title}</td>
                                    <td className="px-8 py-6 text-sm text-gray-500 font-medium">
                                        {new Date(assignment.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                                    </td>
                                    <td className="px-8 py-6">
                                        <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${getStatusColor(assignment.submissionStatus)}`}>
                                            {assignment.submissionStatus}
                                        </span>
                                    </td>
                                    <td className="px-8 py-6 text-center">
                                        {assignment.marks !== null ? (
                                            <span className="font-black text-blue-600 underline underline-offset-4 decoration-blue-200">
                                                {assignment.marks} <span className="text-[10px] text-gray-400">/ {assignment.maxMarks}</span>
                                            </span>
                                        ) : (
                                            <span className="text-gray-300">--</span>
                                        )}
                                    </td>
                                    <td className="px-8 py-6 text-right">
                                        <button 
                                            onClick={() => { setSelectedAssignment(assignment); setShowDetailModal(true); }}
                                            className="p-3 bg-gray-50 text-gray-400 rounded-xl hover:bg-blue-50 hover:text-blue-600 transition-all active:scale-95"
                                        >
                                            <FaEye size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {filteredAssignments.length === 0 && (
                                <tr>
                                    <td colSpan="6" className="px-8 py-20 text-center text-gray-300 font-bold uppercase tracking-widest text-xs">
                                        No assignments found
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Bottom Sections: Mid-Sem and Lab Manual */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-12">
                <div className="bg-white rounded-[32px] border border-gray-100 shadow-xl shadow-gray-200/50 overflow-hidden">
                    <div className="p-8 border-b border-gray-50">
                        <h2 className="text-xl font-bold flex items-center gap-2">
                            <FaAward className="text-purple-500" />
                            Mid-Semester Marks
                        </h2>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-gray-50/50">
                                <tr>
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">#</th>
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Subject</th>
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">Max Marks</th>
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">Obtained</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {coursework.map((record, idx) => (
                                    <tr key={record._id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-8 py-5 text-center text-xs text-gray-400 font-bold">{idx + 1}</td>
                                        <td className="px-8 py-5 font-bold text-gray-800">{record.subject}</td>
                                        <td className="px-8 py-5 text-center text-sm font-medium text-gray-500">{record.midSemMaxMarks}</td>
                                        <td className="px-8 py-5 text-center font-black text-purple-600">{record.midSemMarks || '--'}</td>
                                    </tr>
                                ))}
                                {coursework.length === 0 && (
                                    <tr><td colSpan="4" className="p-10 text-center text-gray-300 font-bold uppercase tracking-widest text-xs">No records available</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="bg-white rounded-[32px] border border-gray-100 shadow-xl shadow-gray-200/50 overflow-hidden">
                    <div className="p-8 border-b border-gray-50">
                        <h2 className="text-xl font-bold flex items-center gap-2">
                            <FaBookOpen className="text-green-500" />
                            Lab Manual Status
                        </h2>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-gray-50/50">
                                <tr>
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">#</th>
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Subject</th>
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {coursework.filter(c => c.labManualStatus !== 'N/A').map((record, idx) => (
                                    <tr key={record._id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-8 py-5 text-center text-xs text-gray-400 font-bold">{idx + 1}</td>
                                        <td className="px-8 py-5 font-bold text-gray-800">{record.subject}</td>
                                        <td className="px-8 py-5 text-center">
                                            <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                                                record.labManualStatus === 'Checked' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                                            }`}>
                                                {record.labManualStatus}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                                {coursework.filter(c => c.labManualStatus !== 'N/A').length === 0 && (
                                    <tr><td colSpan="3" className="p-10 text-center text-gray-300 font-bold uppercase tracking-widest text-xs">No records available</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Detail Modal */}
            {showDetailModal && selectedAssignment && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 lg:p-10">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setShowDetailModal(false)}></div>
                    <div className="relative bg-white w-full max-w-2xl rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in duration-200">
                        <div className="p-8 border-b flex justify-between items-start">
                            <div className="flex flex-col">
                                <span className="px-3 py-1 bg-blue-50 text-blue-600 text-[10px] font-black uppercase tracking-widest rounded-full w-fit mb-2">
                                    {selectedAssignment.subject}
                                </span>
                                <h2 className="text-3xl font-black text-gray-900">{selectedAssignment.title}</h2>
                            </div>
                        </div>
                        <div className="p-8 space-y-6">
                            <div className="space-y-4">
                                <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 bg-blue-600 rounded-full" />
                                    Description & Instructions
                                </h3>
                                <div className="bg-gray-50 p-6 rounded-2xl text-gray-600 font-medium leading-relaxed">
                                    {selectedAssignment.description || 'No description provided by faculty.'}
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-white p-4 rounded-2xl border border-gray-100 flex items-center justify-between">
                                    <div>
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">Max Marks</p>
                                        <p className="text-gray-900 font-bold">{selectedAssignment.maxMarks}</p>
                                    </div>
                                    <FaAward className="text-purple-400 opacity-20" size={32} />
                                </div>
                                <div className="bg-white p-4 rounded-2xl border border-gray-100 flex items-center justify-between">
                                    <div>
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">Deadline</p>
                                        <p className="text-gray-900 font-bold">{new Date(selectedAssignment.deadline).toLocaleDateString()}</p>
                                    </div>
                                    <FaClock className="text-amber-400 opacity-20" size={32} />
                                </div>
                            </div>

                            {selectedAssignment.fileUrl && (
                                <a 
                                    href={`http://localhost:5001${selectedAssignment.fileUrl}`}
                                    download={selectedAssignment.originalFileName}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center justify-center gap-3 w-full py-4 bg-blue-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-blue-700 transition-all shadow-xl shadow-blue-600/20 active:scale-[0.98]"
                                >
                                    <FaDownload />
                                    Download Assignment File
                                </a>
                            )}

                            {selectedAssignment.remarks && (
                                <div className="bg-green-50/50 p-4 rounded-2xl border border-green-100/50 flex items-start gap-3">
                                    <FaInfoCircle className="text-green-600 mt-1" />
                                    <div>
                                        <p className="text-[10px] font-black text-green-700 uppercase tracking-widest mb-1">Faculty Remarks</p>
                                        <p className="text-green-800 text-xs font-bold">{selectedAssignment.remarks}</p>
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="p-8 bg-gray-50 border-t flex justify-end">
                            <button onClick={() => setShowDetailModal(false)} className="px-8 py-3 bg-white border border-gray-200 text-gray-900 rounded-xl font-bold hover:shadow-md transition-all">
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
