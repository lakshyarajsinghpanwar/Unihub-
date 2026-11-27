import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
    FaExclamationCircle, FaTimes, FaTrash, FaEye, 
    FaSearch, FaFilter, FaDownload, FaUserCircle, FaBuilding,
    FaArrowRight, FaClock, FaCheckCircle, FaSpinner, FaRobot,
    FaShieldAlt, FaExclamationTriangle, FaEdit, FaHistory
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';
import AdminModal from '../../components/Admin/AdminModal';

const API = `${API_BASE_URL}/api/complaints`;

const CATEGORIES = [
    'Infrastructure Issues', 'Hostel Issues', 'Transport Issues', 'Library Issues', 
    'IT / Technical Issues', 'Campus Cleanliness Issues', 'Security Issues', 'Other',
    'Academic Issues', 'Faculty Teaching Issues', 'Subject Related Issues', 
    'Lab Equipment Issues', 'Course Content Issues', 'Internal Marks Issues', 
    'Assignment Issues', 'Department Administration Issues'
];

const ComplaintManagement = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };
    const [complaints, setComplaints] = useState([]);
    const [departmentsList, setDepartmentsList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [filters, setFilters] = useState({
        status: 'All',
        priority: 'All',
        category: 'All',
        department: user?.role === 'faculty' && user?.facultyPosition === 'HOD' ? user?.department : 'All'
    });
    
    // Response / Triage Modal State
    const [showModal, setShowModal] = useState(false);
    const [selectedComplaint, setSelectedComplaint] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [responseData, setResponseData] = useState({
        status: '',
        adminResponse: '',
        priority: '',
        category: '',
        recipient: '',
        overrideReason: ''
    });

    const [stats, setStats] = useState({
        total: 0,
        pending: 0,
        inProgress: 0,
        resolved: 0
    });

    useEffect(() => {
        fetchDepartments();
    }, []);

    useEffect(() => {
        fetchComplaints();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filters, searchQuery]);

    const fetchDepartments = async () => {
        try {
            const res = await axios.get(`${API_BASE_URL}/api/academic-master/departments`, authConfig);
            setDepartmentsList(res.data || []);
        } catch {
            // fallback gracefully
        }
    };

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
            toast.error(error.response?.data?.message || 'Failed to fetch complaints');
        } finally {
            setLoading(false);
        }
    };

    const handleOpenModal = (c) => {
        setSelectedComplaint(c);
        setResponseData({
            status: c.status,
            adminResponse: c.adminResponse || '',
            priority: c.priority || 'Low',
            category: c.category,
            recipient: c.recipient,
            overrideReason: ''
        });
        setShowModal(true);
    };

    const handleUpdateStatus = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const payload = {
                status: responseData.status,
                adminResponse: responseData.adminResponse,
                priority: responseData.priority,
                category: responseData.category,
                recipient: responseData.recipient,
                overrideReason: responseData.overrideReason
            };

            await axios.put(`${API}/${selectedComplaint._id}`, payload, authConfig);
            toast.success('Complaint and triage updated successfully');
            fetchComplaints();
            setShowModal(false);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update complaint');
        } finally {
            setSubmitting(false);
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

    const getStatusBadge = (status) => {
        switch (status) {
            case 'Pending':
                return <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">Pending</span>;
            case 'In Review':
                return <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">In Review</span>;
            case 'In Progress':
                return <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200">In Progress</span>;
            case 'Resolved':
                return <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">Resolved</span>;
            case 'Rejected':
                return <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">Rejected</span>;
            default:
                return <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-gray-50 text-gray-700 border border-gray-200">{status}</span>;
        }
    };

    const getPriorityBadge = (priority) => {
        switch (priority) {
            case 'Critical':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-black bg-rose-600 text-white shadow-xs">
                        <FaExclamationTriangle size={10} /> Critical
                    </span>
                );
            case 'High':
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                        High
                    </span>
                );
            case 'Medium':
                return (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        Medium
                    </span>
                );
            default:
                return (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200">
                        Low
                    </span>
                );
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <AdminPageHeader
                category="Student Welfare & Governance"
                icon={<FaExclamationCircle />}
                title={user?.role === 'admin' ? 'Administrative Grievance Board' : `${user?.department || 'Department'} Grievance Board`}
                subtitle="Review, triage, assign and resolve student grievances, campus inquiries and institutional concerns with AI-assisted prioritization."
            />

            {/* Compact Metric Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <AdminMetricCard
                    label="Total Grievances"
                    value={stats.total}
                    icon={<FaExclamationCircle size={18} />}
                    subtext="All logged institutional tickets"
                />
                <AdminMetricCard
                    label="Pending Review"
                    value={stats.pending}
                    icon={<FaClock size={18} />}
                    iconColorClass="bg-amber-50 text-amber-600"
                    subtext="Awaiting initial administrative triage"
                />
                <AdminMetricCard
                    label="In Progress"
                    value={stats.inProgress}
                    icon={<FaSpinner size={18} />}
                    iconColorClass="bg-purple-50 text-purple-600"
                    subtext="Under active departmental investigation"
                />
                <AdminMetricCard
                    label="Resolved"
                    value={stats.resolved}
                    icon={<FaCheckCircle size={18} />}
                    iconColorClass="bg-emerald-50 text-emerald-600"
                    subtext="Successfully addressed and closed"
                />
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200/80 shadow-xs space-y-3">
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
                    <div className="flex-1 relative">
                        <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                        <input 
                            type="text"
                            placeholder="Search by ticket ID, student name, enrollment no, or subject..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all outline-none"
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <select 
                            value={filters.status}
                            onChange={(e) => setFilters({...filters, status: e.target.value})}
                            className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-bold text-xs text-gray-700 focus:bg-white focus:border-blue-500 outline-none"
                        >
                            <option value="All">All Statuses</option>
                            {['Pending', 'In Review', 'In Progress', 'Resolved', 'Rejected'].map(s => (
                                <option key={s} value={s}>{s}</option>
                            ))}
                        </select>

                        <select 
                            value={filters.priority}
                            onChange={(e) => setFilters({...filters, priority: e.target.value})}
                            className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-bold text-xs text-gray-700 focus:bg-white focus:border-blue-500 outline-none"
                        >
                            <option value="All">All Priorities</option>
                            {['Critical', 'High', 'Medium', 'Low'].map(p => (
                                <option key={p} value={p}>{p} Priority</option>
                            ))}
                        </select>

                        <select 
                            value={filters.category}
                            onChange={(e) => setFilters({...filters, category: e.target.value})}
                            className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-bold text-xs text-gray-700 focus:bg-white focus:border-blue-500 outline-none max-w-[180px] truncate"
                        >
                            <option value="All">All Categories</option>
                            {CATEGORIES.map(c => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>

                        {user?.role === 'admin' && departmentsList.length > 0 && (
                            <select 
                                value={filters.department}
                                onChange={(e) => setFilters({...filters, department: e.target.value})}
                                className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-bold text-xs text-gray-700 focus:bg-white focus:border-blue-500 outline-none max-w-[160px] truncate"
                            >
                                <option value="All">All Departments</option>
                                {departmentsList.map(d => (
                                    <option key={d._id || d.name} value={d.name}>{d.name}</option>
                                ))}
                            </select>
                        )}
                    </div>
                </div>
            </div>

            {/* Complaints Data Table */}
            <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50/75 border-b border-gray-200/80">
                                <th className="px-4 py-3.5 text-[11px] font-bold text-gray-500 uppercase tracking-wider">Student</th>
                                <th className="px-4 py-3.5 text-[11px] font-bold text-gray-500 uppercase tracking-wider">Subject & Category</th>
                                <th className="px-4 py-3.5 text-[11px] font-bold text-gray-500 uppercase tracking-wider text-center">AI Priority</th>
                                <th className="px-4 py-3.5 text-[11px] font-bold text-gray-500 uppercase tracking-wider text-center">Status</th>
                                <th className="px-4 py-3.5 text-[11px] font-bold text-gray-500 uppercase tracking-wider">Recipient</th>
                                <th className="px-4 py-3.5 text-[11px] font-bold text-gray-500 uppercase tracking-wider text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-xs">
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="px-6 py-16 text-center text-gray-400 font-medium">
                                        <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-blue-600 border-t-transparent mb-2" />
                                        <p>Loading grievances...</p>
                                    </td>
                                </tr>
                            ) : complaints.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="px-6 py-16 text-center">
                                        <div className="flex flex-col items-center justify-center gap-2 text-gray-400">
                                            <FaExclamationCircle size={32} className="text-gray-300" />
                                            <p className="font-bold text-gray-700 text-sm">No complaints found</p>
                                            <p className="text-xs text-gray-500">Try changing your filters or search criteria.</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                complaints.map((c) => (
                                    <tr key={c._id} className="hover:bg-gray-50/60 transition-colors">
                                        <td className="px-4 py-3.5">
                                            <p className="font-bold text-gray-900">{c.studentName || c.student?.name}</p>
                                            <p className="text-[11px] font-mono text-gray-500">{c.enrollmentNo || c.student?.enrollmentNo} • {c.department}</p>
                                        </td>
                                        <td className="px-4 py-3.5 max-w-sm">
                                            <p className="font-bold text-gray-900 truncate" title={c.subject}>{c.subject}</p>
                                            <p className="text-[11px] font-semibold text-blue-600 truncate">{c.category}</p>
                                        </td>
                                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                            <div className="flex flex-col items-center gap-1">
                                                {getPriorityBadge(c.priority)}
                                                {c.aiClassification?.suggestedPriority && (
                                                    <span className="text-[10px] text-gray-400 font-mono flex items-center gap-0.5" title={`AI Suggested: ${c.aiClassification.suggestedPriority}`}>
                                                        <FaRobot size={10} className="text-blue-500" />
                                                        {c.aiClassification.suggestedPriority}
                                                        {c.aiClassification.wasOverridden && (
                                                            <span className="text-amber-600 font-bold ml-0.5" title="Overridden by Admin or User">*</span>
                                                        )}
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                            {getStatusBadge(c.status)}
                                        </td>
                                        <td className="px-4 py-3.5 whitespace-nowrap text-gray-600 font-medium">
                                            <span className="inline-flex items-center px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-[11px] font-semibold">
                                                {c.recipient}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button 
                                                    onClick={() => handleOpenModal(c)}
                                                    className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg transition-all"
                                                    title="Review AI Triage & Respond"
                                                    aria-label="Review AI Triage and respond"
                                                >
                                                    <FaEye size={13} />
                                                </button>
                                                {(user?.role === 'admin' || user?.facultyPosition === 'HOD') && (
                                                    <button 
                                                        onClick={() => handleDelete(c._id)}
                                                        className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                                        title="Delete Ticket"
                                                    >
                                                        <FaTrash size={13} />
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

            {/* Interaction / AI Triage Modal */}
            {selectedComplaint && (
                <AdminModal
                    isOpen={showModal}
                    onClose={() => setShowModal(false)}
                    title="Complaint Triage & Resolution"
                    subtitle={`Ticket #${selectedComplaint._id?.substring(18)?.toUpperCase() || ''} • Filed by ${selectedComplaint.studentName || selectedComplaint.student?.name}`}
                    category="Grievance Management"
                    icon={<FaExclamationCircle />}
                    size="2xl"
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-xl text-xs font-bold transition"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleUpdateStatus}
                                disabled={submitting}
                                className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black transition shadow-sm disabled:opacity-50"
                            >
                                {submitting ? 'Saving Updates...' : 'Save Triage & Response'}
                            </button>
                        </>
                    }
                >
                    <form onSubmit={handleUpdateStatus} className="space-y-5">
                        {/* Student Info Strip */}
                        <div className="bg-gray-50/80 p-4 rounded-xl border border-gray-200/80 text-xs grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div>
                                <span className="text-[10px] font-bold uppercase text-gray-400 block">Student</span>
                                <span className="font-bold text-gray-900">{selectedComplaint.studentName || selectedComplaint.student?.name}</span>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold uppercase text-gray-400 block">Enrollment</span>
                                <span className="font-mono font-bold text-gray-800">{selectedComplaint.enrollmentNo || selectedComplaint.student?.enrollmentNo}</span>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold uppercase text-gray-400 block">Department</span>
                                <span className="font-bold text-gray-800">{selectedComplaint.department}</span>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold uppercase text-gray-400 block">Division</span>
                                <span className="font-bold text-gray-800">Div {selectedComplaint.division || '—'}</span>
                            </div>
                        </div>

                        {/* Subject & Description */}
                        <div className="p-4 bg-white rounded-xl border border-gray-200/80 space-y-2 text-xs">
                            <div className="flex items-center justify-between gap-2">
                                <h4 className="font-black text-gray-900 text-sm">{selectedComplaint.subject}</h4>
                                <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded font-bold text-[11px]">
                                    {selectedComplaint.category}
                                </span>
                            </div>
                            <p className="text-gray-700 font-medium leading-relaxed bg-gray-50 p-3 rounded-lg border border-gray-100">
                                "{selectedComplaint.description}"
                            </p>
                            {selectedComplaint.attachmentUrl && (
                                <div className="pt-1">
                                    <a 
                                        href={`${API_BASE_URL}${selectedComplaint.attachmentUrl}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg font-bold text-xs transition"
                                    >
                                        <FaDownload size={11} /> Attachment: {selectedComplaint.attachmentName || 'View Document'}
                                    </a>
                                </div>
                            )}
                        </div>

                        {/* AI Triage Assessment Card */}
                        {selectedComplaint.aiClassification && (
                            <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100 space-y-3 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-100/80 pb-2">
                                    <div className="flex items-center gap-2">
                                        <div className="p-1.5 bg-blue-600 text-white rounded-lg">
                                            <FaRobot size={13} />
                                        </div>
                                        <div>
                                            <p className="font-black text-blue-950 text-xs">UniHub AI Triage Analysis</p>
                                            <p className="text-[10px] text-blue-700 font-medium">Deterministic classification & grounded urgency assessment</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="px-2 py-0.5 bg-white text-blue-900 rounded font-mono font-bold text-[11px] border border-blue-200">
                                            Confidence {selectedComplaint.aiClassification.confidenceScore || 85}%
                                        </span>
                                        {selectedComplaint.aiClassification.wasOverridden && (
                                            <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-bold text-[10px]">
                                                Priority Overridden
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
                                    <div className="bg-white p-2.5 rounded-lg border border-blue-100">
                                        <span className="text-gray-400 font-bold uppercase block text-[9px]">AI Priority</span>
                                        <span className="font-black text-gray-900">{selectedComplaint.aiClassification.suggestedPriority || 'Medium'}</span>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-lg border border-blue-100">
                                        <span className="text-gray-400 font-bold uppercase block text-[9px]">Urgency</span>
                                        <span className="font-black text-indigo-700">{selectedComplaint.aiClassification.urgency || 'Normal'}</span>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-lg border border-blue-100">
                                        <span className="text-gray-400 font-bold uppercase block text-[9px]">Suggested Recipient</span>
                                        <span className="font-bold text-gray-800 truncate block">{selectedComplaint.aiClassification.recommendedRecipient || selectedComplaint.aiClassification.suggestedRecipient}</span>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-lg border border-blue-100">
                                        <span className="text-gray-400 font-bold uppercase block text-[9px]">AI Category</span>
                                        <span className="font-bold text-gray-800 truncate block">{selectedComplaint.aiClassification.suggestedCategory}</span>
                                    </div>
                                </div>

                                {selectedComplaint.aiClassification.aiReason && (
                                    <div className="bg-white p-3 rounded-lg border border-blue-100 text-[11px] text-gray-700 leading-relaxed font-medium">
                                        <span className="font-bold text-blue-900">AI Reasoning: </span>
                                        {selectedComplaint.aiClassification.aiReason}
                                    </div>
                                )}

                                {selectedComplaint.aiClassification.wasOverridden && selectedComplaint.aiClassification.overrideReason && (
                                    <div className="p-2.5 bg-amber-50 rounded-lg border border-amber-200 text-[11px] text-amber-900 font-medium">
                                        <span className="font-bold">Human Override Note: </span>
                                        {selectedComplaint.aiClassification.overrideReason}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Admin Override Controls */}
                        <div className="p-4 bg-gray-50/80 rounded-xl border border-gray-200/80 space-y-3">
                            <h4 className="font-bold text-gray-900 text-xs flex items-center gap-1.5 uppercase tracking-wider">
                                <FaEdit className="text-blue-600" /> Admin Triage & Classification Override
                            </h4>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                        Set Final Priority
                                    </label>
                                    <select
                                        value={responseData.priority}
                                        onChange={(e) => setResponseData({...responseData, priority: e.target.value})}
                                        className="w-full p-2.5 bg-white border border-gray-300 rounded-xl text-xs font-bold text-gray-800 focus:ring-2 focus:ring-blue-500 outline-none"
                                    >
                                        <option value="Critical">Critical (Immediate Hazard / Theft / Threat)</option>
                                        <option value="High">High (Urgent Escalation)</option>
                                        <option value="Medium">Medium (Standard Investigation)</option>
                                        <option value="Low">Low (Routine Inquiry)</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                        Category Correction
                                    </label>
                                    <select
                                        value={responseData.category}
                                        onChange={(e) => setResponseData({...responseData, category: e.target.value})}
                                        className="w-full p-2.5 bg-white border border-gray-300 rounded-xl text-xs font-bold text-gray-800 focus:ring-2 focus:ring-blue-500 outline-none"
                                    >
                                        {CATEGORIES.map(c => (
                                            <option key={c} value={c}>{c}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                        Assign Recipient
                                    </label>
                                    <select
                                        value={responseData.recipient}
                                        onChange={(e) => setResponseData({...responseData, recipient: e.target.value})}
                                        className="w-full p-2.5 bg-white border border-gray-300 rounded-xl text-xs font-bold text-gray-800 focus:ring-2 focus:ring-blue-500 outline-none"
                                    >
                                        <option value="Admin">Admin (General / Facilities / IT)</option>
                                        <option value="HOD">HOD (Department & Academic)</option>
                                        <option value="Hostel Warden">Hostel Warden (Hostel & Mess)</option>
                                    </select>
                                </div>
                            </div>

                            {responseData.priority !== selectedComplaint.priority && (
                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-800 mb-1">
                                        Audit Reason for Priority Override *
                                    </label>
                                    <input
                                        type="text"
                                        value={responseData.overrideReason}
                                        onChange={(e) => setResponseData({...responseData, overrideReason: e.target.value})}
                                        placeholder="e.g., Escalated due to classroom safety risk, or Downgraded after physical inspection"
                                        className="w-full px-3 py-2 bg-white border border-amber-300 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-amber-500 outline-none"
                                    />
                                </div>
                            )}
                        </div>

                        {/* Status & Response */}
                        <div className="space-y-3">
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700">
                                Ticket Resolution Status
                            </label>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {['In Review', 'In Progress', 'Resolved', 'Rejected'].map(s => (
                                    <button
                                        key={s}
                                        type="button"
                                        onClick={() => setResponseData({...responseData, status: s})}
                                        className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border ${
                                            responseData.status === s 
                                                ? 'bg-blue-600 text-white border-blue-600 shadow-xs' 
                                                : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                                        }`}
                                    >
                                        {s}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700 mb-1">
                                Official Administrative Response / Status Update
                            </label>
                            <textarea
                                rows="3"
                                value={responseData.adminResponse}
                                onChange={(e) => setResponseData({...responseData, adminResponse: e.target.value})}
                                placeholder="Enter official communication sent directly to the student's portal..."
                                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all outline-none resize-none"
                            />
                        </div>

                        {/* Timeline */}
                        {selectedComplaint.timeline && selectedComplaint.timeline.length > 0 && (
                            <div className="space-y-2 pt-2 border-t border-gray-100">
                                <h5 className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                                    <FaHistory /> Audit & Resolution Timeline
                                </h5>
                                <div className="space-y-2 max-h-36 overflow-y-auto bg-gray-50 p-3 rounded-xl border border-gray-100 text-[11px]">
                                    {selectedComplaint.timeline.map((event, idx) => (
                                        <div key={idx} className="flex items-start gap-2 text-gray-700">
                                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                                            <div className="flex-1">
                                                <span className="font-semibold text-gray-900">{event.action}</span>
                                                <span className="text-gray-400 text-[10px] ml-2">
                                                    {new Date(event.time).toLocaleString()} {event.user ? `• ${event.user}` : ''}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </form>
                </AdminModal>
            )}
        </div>
    );
};

export default ComplaintManagement;
