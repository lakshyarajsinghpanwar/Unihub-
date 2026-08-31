import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
    FaExclamationCircle, FaTimes, FaTrash, FaEye, 
    FaSearch, FaFilter, FaDownload, FaUserCircle, FaBuilding,
    FaArrowRight
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const API = "http://localhost:5001/api/complaints";

const ComplaintManagement = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };
    const [complaints, setComplaints] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [filters, setFilters] = useState({
        status: 'All',
        priority: 'All',
        category: 'All',
        department: user?.role === 'faculty' && user?.facultyPosition === 'HOD' ? user?.department : 'All'
    });
    
    // Response Modal State
    const [showModal, setShowModal] = useState(false);
    const [selectedComplaint, setSelectedComplaint] = useState(null);
    const [responseData, setResponseData] = useState({
        status: '',
        adminResponse: ''
    });

    const [stats, setStats] = useState({
        total: 0,
        pending: 0,
        inProgress: 0,
        resolved: 0
    });

    useEffect(() => {
        fetchComplaints();
    }, [filters, searchQuery]);

    const calculateStats = (data) => {
        setStats({
            total: data.length,
            pending: data.filter(c => c.status === 'Pending').length,
            inProgress: data.filter(c => c.status === 'In Progress' || c.status === 'In Review').length,
            resolved: data.filter(c => c.status === 'Resolved').length
        });
    };

    const fetchComplaints = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (filters.status !== 'All') params.append('status', filters.status);
            if (filters.priority !== 'All') params.append('priority', filters.priority);
            if (filters.category !== 'All') params.append('category', filters.category);
            if (filters.department !== 'All') params.append('department', filters.department);
            if (searchQuery) params.append('search', searchQuery);

            const res = await axios.get(`${API}?${params.toString()}`, authConfig);
            setComplaints(res.data);
            calculateStats(res.data);
        } catch (error) {
            toast.error('Failed to fetch complaints');
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateStatus = async (e) => {
        e.preventDefault();
        try {
            await axios.put(`${API}/${selectedComplaint._id}`, responseData, authConfig);
            toast.success('Complaint updated successfully');
            fetchComplaints();
            setShowModal(false);
        } catch (error) {
            toast.error('Failed to update complaint');
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this complaint permanently?')) return;
        try {
            await axios.delete(`${API}/${id}`, authConfig);
            setComplaints(prev => {
                const next = prev.filter(c => c._id !== id);
                calculateStats(next);
                return next;
            });
            toast.success('Complaint deleted');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Deletion failed');
            fetchComplaints();
        }
    };



    const getStatusColor = (status) => {
        switch (status) {
            case 'Pending': return 'bg-amber-100 text-amber-700';
            case 'In Review': return 'bg-blue-100 text-blue-700';
            case 'In Progress': return 'bg-purple-100 text-purple-700';
            case 'Resolved': return 'bg-green-100 text-green-700';
            case 'Rejected': return 'bg-red-100 text-red-700';
            default: return 'bg-gray-100 text-gray-700';
        }
    };

    const getPriorityColor = (priority) => {
        switch (priority) {
            case 'High': return 'bg-red-50 text-red-600 border-red-100';
            case 'Medium': return 'bg-amber-50 text-amber-600 border-amber-100';
            default: return 'bg-blue-50 text-blue-600 border-blue-100';
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h1 className="text-3xl font-black text-gray-900 tracking-tight flex items-center gap-3">
                        <FaExclamationCircle className="text-red-500" />
                        {user?.role === 'admin' ? 'Administrative Grievance Board' : `${user?.department} Grievance Board`}
                    </h1>
                    <p className="text-gray-500 font-medium">{user?.role === 'admin' ? 'Review and resolve student complaints and issues' : `Managing complaints for the ${user?.department} department`}</p>
                </div>
                
                <div className="flex items-center gap-3">
                    <div className="relative">
                        <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input 
                            type="text"
                            placeholder="Student / Subject..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-12 pr-4 py-3 bg-white border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500/20 transition-all font-medium text-sm w-64 shadow-sm"
                        />
                    </div>
                </div>
            </header>

            {/* Analytics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {[
                    { label: 'Total Complaints', count: stats.total, color: 'blue' },
                    { label: 'Pending', count: stats.pending, color: 'amber' },
                    { label: 'In Progress', count: stats.inProgress, color: 'purple' },
                    { label: 'Resolved', count: stats.resolved, color: 'green' }
                ].map((s) => (
                    <div key={s.label} className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{s.label}</p>
                        <h2 className={`text-4xl font-black mt-2 ${
                            s.color === 'blue' ? 'text-blue-600' :
                            s.color === 'amber' ? 'text-amber-600' :
                            s.color === 'purple' ? 'text-purple-600' :
                            'text-green-600'
                        }`}>{s.count}</h2>
                    </div>
                ))}
            </div>

            {/* Advanced Filters */}
            <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm space-y-6">
                <div className="flex flex-wrap items-center gap-4">
                    <div className="flex-1 min-w-[200px] relative">
                        <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input 
                            type="text"
                            placeholder="Search ID, Student, or Subject..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-12 pr-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500/20 transition-all font-medium text-sm"
                        />
                    </div>

                    <select 
                        value={filters.status}
                        onChange={(e) => setFilters({...filters, status: e.target.value})}
                        className="px-6 py-3 bg-gray-50 border-none rounded-2xl font-bold text-xs uppercase tracking-widest text-gray-600 focus:ring-2 focus:ring-blue-500/20"
                    >
                        <option value="All">All Status</option>
                        {['Pending', 'In Review', 'In Progress', 'Resolved', 'Rejected'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>

                    <select 
                        value={filters.priority}
                        onChange={(e) => setFilters({...filters, priority: e.target.value})}
                        className="px-6 py-3 bg-gray-50 border-none rounded-2xl font-bold text-xs uppercase tracking-widest text-gray-600 focus:ring-2 focus:ring-blue-500/20"
                    >
                        <option value="All">All Priority</option>
                        {['High', 'Medium', 'Low'].map(p => <option key={p} value={p}>{p} Priority</option>)}
                    </select>

                </div>
            </div>

            {/* Complaints Table */}
            <div className="bg-white rounded-[32px] border border-gray-100 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50/50">
                                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Enrollment No</th>
                                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Student Name</th>
                                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Subject & Category</th>
                                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap text-center">Priority</th>
                                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap text-center">Status</th>
                                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {loading ? (
                                <tr>
                                    <td colSpan="8" className="px-6 py-20 text-center animate-pulse text-gray-400 font-bold uppercase tracking-widest">Loading Complaints...</td>
                                </tr>
                            ) : complaints.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="px-6 py-20 text-center">
                                        <div className="flex flex-col items-center justify-center gap-4">
                                            <div className="p-4 bg-gray-50 rounded-full text-gray-300">
                                                <FaExclamationCircle size={40} />
                                            </div>
                                            <p className="text-gray-400 font-bold uppercase tracking-widest text-sm">No complaints found</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                complaints.map((c) => (
                                    <tr key={c._id} className="group hover:bg-gray-50 transition-all">
                                        <td className="px-6 py-5">
                                            <span className="text-xs font-mono font-bold text-gray-900 uppercase">{c.enrollmentNo || c.student?.enrollmentNo}</span>
                                        </td>
                                        <td className="px-6 py-5">
                                            <p className="font-bold text-gray-900 text-sm">{c.studentName || c.student?.name}</p>
                                        </td>
                                        <td className="px-6 py-5">
                                            <p className="text-sm font-bold text-gray-900 line-clamp-1">{c.subject}</p>
                                            <p className="text-[10px] font-bold text-blue-600 uppercase">{c.category}</p>
                                        </td>
                                        <td className="px-6 py-5 text-center">
                                            <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                                                c.priority === 'High' ? 'bg-red-50 text-red-600 border-red-100' :
                                                c.priority === 'Medium' ? 'bg-orange-50 text-orange-600 border-orange-100' :
                                                'bg-green-50 text-green-600 border-green-100'
                                            }`}>
                                                {c.priority}
                                            </span>
                                        </td>
                                        <td className="px-6 py-5 text-center">
                                            <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${getStatusColor(c.status)}`}>
                                                {c.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-5 text-right">
                                            <div className="flex items-center justify-end gap-2 shrink-0">
                                                <button 
                                                    onClick={() => { setSelectedComplaint(c); setShowModal(true); setResponseData({ status: c.status, adminResponse: c.adminResponse || '' }); }}
                                                    className="p-2.5 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white transition-all shadow-sm"
                                                    title="View & Respond"
                                                >
                                                    <FaEye />
                                                </button>
                                                {(user?.role === 'admin' || user?.facultyPosition === 'HOD') && (
                                                <button 
                                                    onClick={() => handleDelete(c._id)}
                                                    className="p-2.5 bg-red-50 text-red-500 rounded-xl hover:bg-red-500 hover:text-white transition-all shadow-sm"
                                                    title="Delete"
                                                >
                                                    <FaTrash />
                                                </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Interaction Modal */}
            {showModal && selectedComplaint && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setShowModal(false)}></div>
                    <div className="relative bg-white w-full max-w-2xl rounded-[32px] shadow-2xl overflow-hidden animate-in zoom-in duration-200">
                        <div className="p-8 border-b border-gray-50 flex justify-between items-center">
                            <h2 className="text-2xl font-black text-gray-900">Take Action</h2>
                            <button onClick={() => setShowModal(false)} className="p-2 hover:bg-gray-100 rounded-xl transition-all">
                                <FaTimes size={20} className="text-gray-400" />
                            </button>
                        </div>

                        {['Resolved', 'Rejected'].includes(selectedComplaint.status) && (
                            <div className="mx-8 mt-6 p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center gap-3 text-amber-700">
                                <FaExclamationCircle className="shrink-0" />
                                <p className="text-xs font-bold uppercase tracking-wider">This complaint is closed and cannot be modified.</p>
                            </div>
                        )}

                        <form onSubmit={handleUpdateStatus} className="p-8 space-y-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
                            {/* Row 1: Student Information (Full Width) */}
                            <div className="space-y-4">
                                <h4 className="text-[10px] font-black text-blue-600 uppercase tracking-widest flex items-center gap-2">
                                    <FaUserCircle /> Student Information
                                </h4>
                                <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100 grid grid-cols-1 md:grid-cols-12 gap-8">
                                    <div className="md:col-span-3">
                                        <p className="text-[10px] font-black text-gray-400 uppercase mb-1.5 tracking-wider">Full Name</p>
                                        <p className="text-sm font-bold text-gray-900">{selectedComplaint.studentName || selectedComplaint.student?.name}</p>
                                    </div>
                                    <div className="md:col-span-3">
                                        <p className="text-[10px] font-black text-gray-400 uppercase mb-1.5 tracking-wider">Enrollment Number</p>
                                        <p className="text-sm font-bold text-gray-900">{selectedComplaint.enrollmentNo || selectedComplaint.student?.enrollmentNo}</p>
                                    </div>
                                    <div className="md:col-span-2">
                                        <p className="text-[10px] font-black text-gray-400 uppercase mb-1.5 tracking-wider">Division</p>
                                        <p className="text-sm font-bold text-gray-900">{selectedComplaint.division || selectedComplaint.student?.division}</p>
                                    </div>
                                    <div className="md:col-span-4">
                                        <p className="text-[10px] font-black text-gray-400 uppercase mb-1.5 tracking-wider">Department</p>
                                        <p className="text-sm font-bold text-gray-900">{selectedComplaint.department || selectedComplaint.student?.department}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Row 2: Complaint Information (Consolidated) */}
                            <div className="space-y-4">
                                <h4 className="text-[10px] font-black text-red-600 uppercase tracking-widest flex items-center gap-2">
                                    <FaExclamationCircle /> Complaint Information
                                </h4>
                                <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100 space-y-6">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        <div>
                                            <p className="text-[10px] font-black text-gray-400 uppercase mb-1.5 tracking-wider">Subject</p>
                                            <p className="text-sm font-bold text-gray-900 italic">"{selectedComplaint.subject}"</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-black text-gray-400 uppercase mb-1.5 tracking-wider">Category</p>
                                            <p className="text-sm font-black text-blue-600 uppercase tracking-widest">{selectedComplaint.category}</p>
                                        </div>
                                    </div>
                                    
                                    <div>
                                        <p className="text-[10px] font-black text-gray-400 uppercase mb-1.5 tracking-wider">Detailed Description</p>
                                        <p className="text-sm text-gray-600 leading-relaxed italic bg-white p-5 rounded-2xl border border-gray-100">
                                            "{selectedComplaint.description}"
                                        </p>
                                    </div>

                                    {selectedComplaint.aiClassification && (
                                        <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-2xl text-xs space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <span className="font-black text-blue-900 text-[11px] uppercase tracking-wider flex items-center gap-1">
                                                    🤖 AI Triage Assessment ({selectedComplaint.aiClassification.suggestedPriority} Priority)
                                                </span>
                                                {selectedComplaint.aiClassification.wasOverridden && (
                                                    <span className="text-[10px] text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full font-bold">
                                                        Overridden by Student
                                                    </span>
                                                )}
                                            </div>
                                            {selectedComplaint.aiClassification.aiReason && (
                                                <p className="text-blue-800 text-xs leading-relaxed font-medium">
                                                    {selectedComplaint.aiClassification.aiReason}
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    {selectedComplaint.attachmentUrl && (
                                        <div className="flex justify-start">
                                            <a 
                                                href={`http://localhost:5001${selectedComplaint.attachmentUrl}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-2 px-4 py-2 bg-white rounded-xl text-blue-600 font-bold text-xs border border-blue-50 shadow-sm hover:shadow-md transition-all"
                                            >
                                                <FaDownload /> View Attachment
                                            </a>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Row 3: Status & Timeline Split */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-gray-50 h-full">
                                <div className="space-y-4 flex flex-col">
                                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Modify Status</label>
                                    <div className="grid grid-cols-2 gap-2 flex-grow">
                                        {['In Review', 'In Progress', 'Resolved', 'Rejected'].map(s => (
                                            <button
                                                key={s}
                                                type="button"
                                                disabled={['Resolved', 'Rejected'].includes(selectedComplaint.status)}
                                                onClick={() => setResponseData({...responseData, status: s})}
                                                className={`py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all border-2 ${responseData.status === s ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-50 bg-gray-50 text-gray-400 hover:border-gray-200'} ${['Resolved', 'Rejected'].includes(selectedComplaint.status) ? 'opacity-50 cursor-not-allowed' : ''}`}
                                            >
                                                {s}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="space-y-4 flex flex-col">
                                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Resolution Timeline</label>
                                    <div className="bg-gray-50 p-5 rounded-2xl space-y-5 overflow-y-auto flex-grow border border-gray-100 min-h-[140px]">
                                        {selectedComplaint.timeline?.map((event, idx) => (
                                            <div key={idx} className="flex gap-4 relative">
                                                {idx !== selectedComplaint.timeline.length - 1 && (
                                                    <div className="absolute left-1.5 top-6 bottom-[-20px] w-0.5 bg-gray-200"></div>
                                                )}
                                                <div className="w-3.5 h-3.5 rounded-full bg-blue-500 border-2 border-white shadow-sm mt-1 z-10 shrink-0"></div>
                                                <div>
                                                    <p className="text-sm font-black text-gray-900 leading-none">{event.action}</p>
                                                    <p className="text-[10px] font-bold text-gray-400 mt-1.5 uppercase tracking-tight">
                                                        {new Date(event.time).toLocaleString('en-GB')} {event.user && `| ${event.user}`}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Row 4: Full Width Response */}
                            <div className="space-y-3 pt-4 border-t border-gray-50">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1">Add Response</label>
                                <textarea 
                                    rows="4"
                                    placeholder={['Resolved', 'Rejected'].includes(selectedComplaint.status) ? "This complaint is closed." : "Update student on progress..."}
                                    disabled={['Resolved', 'Rejected'].includes(selectedComplaint.status)}
                                    value={responseData.adminResponse}
                                    onChange={(e) => setResponseData({...responseData, adminResponse: e.target.value})}
                                    className={`w-full px-6 py-5 bg-white border-2 border-blue-500 rounded-3xl focus:ring-4 focus:ring-blue-500/10 transition-all font-medium text-sm text-gray-700 resize-none shadow-sm ${['Resolved', 'Rejected'].includes(selectedComplaint.status) ? 'border-gray-200 bg-gray-50 cursor-not-allowed opacity-60' : ''}`}
                                />
                            </div>

                            <div className="flex gap-4">
                                <button 
                                    type="submit"
                                    disabled={['Resolved', 'Rejected'].includes(selectedComplaint.status)}
                                    className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-blue-700 shadow-xl shadow-blue-600/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-gray-400 disabled:shadow-none"
                                >
                                    Confirm Update
                                </button>
                                <button 
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-8 py-4 bg-gray-100 text-gray-500 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-gray-200 transition-all"
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ComplaintManagement;
