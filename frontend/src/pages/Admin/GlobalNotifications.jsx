import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
    FaTrash, FaBell, FaUserEdit, FaHistory, FaCheckCircle, 
    FaUserClock, FaComments, FaBullhorn, FaUsers, FaPaperPlane,
    FaFilter, FaSearch, FaExclamationCircle
} from 'react-icons/fa';
import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';

const STAFF_POSITIONS = [
    'Administrative Officer', 'Hostel Warden', 'Security Officer', 
    'Finance Officer', 'Transport Manager', 'Librarian', 
    'Examination Officer', 'Registrar', 'IT Administrator'
];

const FACULTY_POSITIONS = [
    'Dean', 'HOD', 'Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer'
];

const GlobalNotifications = () => {
    const [searchParams] = useSearchParams();
    const tabParam = searchParams.get('tab');
    const requestIdParam = searchParams.get('requestId');

    const [activeTab, setActiveTab] = useState(tabParam === 'requests' ? 'requests' : 'announcements');
    const [notifications, setNotifications] = useState([]);
    const [profileRequests, setProfileRequests] = useState([]);
    const [departmentsList, setDepartmentsList] = useState([]);
    const [formData, setFormData] = useState({
        title: '',
        message: '',
        targetRole: 'all',
        targetPosition: '',
        targetDepartment: '',
        targetDivision: ''
    });
    const [loading, setLoading] = useState(false);
    const [fetchingRequests, setFetchingRequests] = useState(false);

    // Track status/comment changes per profile request item
    const [editStatuses, setEditStatuses] = useState({});
    const [editComments, setEditComments] = useState({});

    useEffect(() => {
        fetchDepartments();
    }, []);

    useEffect(() => {
        if (activeTab === 'announcements') {
            fetchNotifications();
        } else if (activeTab === 'requests') {
            fetchProfileRequests();
        }
    }, [activeTab]);

    useEffect(() => {
        if (tabParam === 'requests') {
            setActiveTab('requests');
        }
    }, [tabParam]);

    useEffect(() => {
        if (requestIdParam && profileRequests.length > 0) {
            setTimeout(() => {
                const el = document.getElementById(`pcr-${requestIdParam}`);
                if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            }, 300);
        }
    }, [requestIdParam, profileRequests]);

    const fetchDepartments = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API_BASE_URL}/api/academic-master/departments`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setDepartmentsList(res.data || []);
        } catch {
            // fallback gracefully
        }
    };

    const fetchNotifications = async () => {
        try {
            const res = await axios.get(`${API_BASE_URL}/api/notifications`);
            setNotifications(res.data);
        } catch (error) {
            toast.error('Failed to fetch notifications');
        }
    };

    const fetchProfileRequests = async () => {
        setFetchingRequests(true);
        try {
            const res = await axios.get(`${API_BASE_URL}/api/profile-requests`);
            setProfileRequests(res.data);
        } catch (error) {
            toast.error('Failed to fetch profile requests');
        } finally {
            setFetchingRequests(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const payload = {
                title: formData.title,
                message: formData.message,
                targetRole: formData.targetRole,
                ...(formData.targetPosition ? { targetPosition: formData.targetPosition } : {}),
                ...(formData.targetDepartment ? { targetDepartment: formData.targetDepartment } : {}),
                ...(formData.targetDivision ? { targetDivision: formData.targetDivision } : {})
            };

            await axios.post(`${API_BASE_URL}/api/notifications`, payload);
            toast.success(
                formData.targetRole === 'all' 
                    ? 'Global announcement dispatched successfully!' 
                    : 'Targeted communication dispatched to designated audience.'
            );
            setFormData({ 
                title: '', 
                message: '', 
                targetRole: 'all',
                targetPosition: '',
                targetDepartment: '',
                targetDivision: ''
            });
            fetchNotifications();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to send notification');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm('Are you sure you want to delete this notification?')) {
            try {
                await axios.delete(`${API_BASE_URL}/api/notifications/${id}`);
                setNotifications(notifications.filter(n => n._id !== id));
                toast.success('Notification removed');
            } catch (error) {
                toast.error('Failed to delete notification');
            }
        }
    };

    const handleDeleteAll = async () => {
        if (window.confirm('Are you sure you want to permanently delete all announcements? This action cannot be undone.')) {
            try {
                const res = await axios.delete(`${API_BASE_URL}/api/notifications`);
                setNotifications([]);
                toast.success(res.data.message || 'All announcements deleted successfully');
            } catch (error) {
                toast.error('Failed to delete all announcements');
            }
        }
    };

    const handleUpdateStatus = async (id) => {
        const status = editStatuses[id];
        const adminComment = editComments[id];

        try {
            const res = await axios.put(`${API_BASE_URL}/api/profile-requests/${id}`, {
                status,
                adminComment
            });
            toast.success('Request status updated successfully!');
            setProfileRequests(profileRequests.map(req => req._id === id ? { ...req, status: res.data.status, adminComment: res.data.adminComment } : req));
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update request progress');
        }
    };

    const getAudienceBadge = (n) => {
        if (n.targetRole === 'all') {
            return <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-purple-50 text-purple-700 border border-purple-200">Global University</span>;
        }
        if (n.targetRole === 'student') {
            return (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-blue-50 text-blue-700 border border-blue-200">
                    Students {n.targetDepartment ? `• ${n.targetDepartment}` : ''} {n.targetDivision ? `• Div ${n.targetDivision}` : ''}
                </span>
            );
        }
        if (n.targetRole === 'faculty') {
            return (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Faculty {n.targetPosition ? `• ${n.targetPosition}` : ''} {n.targetDepartment ? `• ${n.targetDepartment}` : ''}
                </span>
            );
        }
        return (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-amber-50 text-amber-700 border border-amber-200">
                Staff {n.targetPosition ? `• ${n.targetPosition}` : ''}
            </span>
        );
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <AdminPageHeader
                category="Targeted Communications & Requests"
                icon={<FaBullhorn />}
                title="Notifications & Requests"
                subtitle="Manage institutional announcements, position-aware targeted communications and profile change requests."
            />

            {/* Segmented Tab Navigation */}
            <div className="flex items-center gap-2 border-b border-gray-200/80 pb-3">
                <button
                    type="button"
                    onClick={() => setActiveTab('announcements')}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
                        activeTab === 'announcements'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-gray-600 bg-white border border-gray-200 hover:bg-gray-50'
                    }`}
                >
                    <FaBell size={12} className={activeTab === 'announcements' ? 'text-white' : 'text-gray-400'} />
                    <span>Announcements & Broadcasts</span>
                    <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono font-bold ${
                        activeTab === 'announcements' ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-700'
                    }`}>
                        {notifications.length}
                    </span>
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('requests')}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
                        activeTab === 'requests'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-gray-600 bg-white border border-gray-200 hover:bg-gray-50'
                    }`}
                >
                    <FaUserEdit size={12} className={activeTab === 'requests' ? 'text-white' : 'text-gray-400'} />
                    <span>Profile Update Requests</span>
                    <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono font-bold ${
                        activeTab === 'requests' ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-700'
                    }`}>
                        {profileRequests.length}
                    </span>
                </button>
            </div>

            {activeTab === 'announcements' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Send Announcement Form */}
                    <div className="lg:col-span-5 bg-white rounded-2xl border border-gray-200/80 shadow-xs p-5 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2 pb-2 border-b border-gray-100">
                            <FaPaperPlane className="text-blue-600" size={14} />
                            <h3 className="text-base font-black text-gray-900">Dispatch Announcement</h3>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-3.5">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                                    Announcement Title <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Semester Registration Open, Campus Closure Alert"
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                                    value={formData.title}
                                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                                    Message Body <span className="text-rose-500">*</span>
                                </label>
                                <textarea
                                    required
                                    rows="4"
                                    placeholder="Enter full notice or communication details..."
                                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none resize-none transition"
                                    value={formData.message}
                                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                                    Target Audience Scope <span className="text-rose-500">*</span>
                                </label>
                                <select
                                    required
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:bg-white focus:border-blue-500 outline-none"
                                    value={formData.targetRole}
                                    onChange={(e) => setFormData({ ...formData, targetRole: e.target.value, targetPosition: '', targetDepartment: '', targetDivision: '' })}
                                >
                                    <option value="all">🌐 All Users (Global University Broadcast)</option>
                                    <option value="student">🎓 Students Only (Targeted)</option>
                                    <option value="faculty">👨‍🏫 Teaching Faculty (Position/Dept Scoped)</option>
                                    <option value="staff">💼 Non-Teaching Staff (Position Scoped)</option>
                                </select>
                            </div>

                            {/* Conditional Scope Filters */}
                            {formData.targetRole === 'student' && (
                                <div className="grid grid-cols-2 gap-3 p-3 bg-blue-50/50 rounded-xl border border-blue-100">
                                    <div>
                                        <label className="block text-[11px] font-bold uppercase text-gray-600 mb-1">Department</label>
                                        <select
                                            value={formData.targetDepartment}
                                            onChange={(e) => setFormData({ ...formData, targetDepartment: e.target.value })}
                                            className="w-full p-2 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-800"
                                        >
                                            <option value="">All Departments</option>
                                            {departmentsList.map(d => (
                                                <option key={d._id || d.name} value={d.name}>{d.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold uppercase text-gray-600 mb-1">Division</label>
                                        <input
                                            type="text"
                                            placeholder="e.g. A, B"
                                            value={formData.targetDivision}
                                            onChange={(e) => setFormData({ ...formData, targetDivision: e.target.value })}
                                            className="w-full p-2 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-800"
                                        />
                                    </div>
                                </div>
                            )}

                            {formData.targetRole === 'faculty' && (
                                <div className="grid grid-cols-2 gap-3 p-3 bg-emerald-50/50 rounded-xl border border-emerald-100">
                                    <div>
                                        <label className="block text-[11px] font-bold uppercase text-gray-600 mb-1">Position</label>
                                        <select
                                            value={formData.targetPosition}
                                            onChange={(e) => setFormData({ ...formData, targetPosition: e.target.value })}
                                            className="w-full p-2 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-800"
                                        >
                                            <option value="">All Faculty</option>
                                            {FACULTY_POSITIONS.map(pos => (
                                                <option key={pos} value={pos}>{pos}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold uppercase text-gray-600 mb-1">Department</label>
                                        <select
                                            value={formData.targetDepartment}
                                            onChange={(e) => setFormData({ ...formData, targetDepartment: e.target.value })}
                                            className="w-full p-2 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-800"
                                        >
                                            <option value="">All Departments</option>
                                            {departmentsList.map(d => (
                                                <option key={d._id || d.name} value={d.name}>{d.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            )}

                            {formData.targetRole === 'staff' && (
                                <div className="p-3 bg-amber-50/50 rounded-xl border border-amber-100">
                                    <label className="block text-[11px] font-bold uppercase text-gray-600 mb-1">Specific Position Scope</label>
                                    <select
                                        value={formData.targetPosition}
                                        onChange={(e) => setFormData({ ...formData, targetPosition: e.target.value })}
                                        className="w-full p-2 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-800"
                                    >
                                        <option value="">All Non-Teaching Staff Circles</option>
                                        {STAFF_POSITIONS.map(pos => (
                                            <option key={pos} value={pos}>{pos}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black transition shadow-sm disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                <FaPaperPlane size={11} className={loading ? 'animate-spin' : ''} />
                                <span>{loading ? 'Dispatching...' : 'Dispatch Announcement'}</span>
                            </button>
                        </form>
                    </div>

                    {/* Announcement History */}
                    <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-200/80 shadow-xs p-5 sm:p-6 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                            <div className="flex items-center gap-2">
                                <FaHistory className="text-gray-500" size={13} />
                                <h3 className="text-base font-black text-gray-900">Announcement Log</h3>
                            </div>
                            {notifications.length > 0 && (
                                <button
                                    type="button"
                                    onClick={handleDeleteAll}
                                    className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg text-[11px] font-bold transition flex items-center gap-1.5"
                                >
                                    <FaTrash size={9} /> Clear All
                                </button>
                            )}
                        </div>

                        <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                            {notifications.length === 0 ? (
                                <div className="text-center py-12 text-gray-400 text-xs">
                                    <FaBullhorn size={28} className="mx-auto mb-2 text-gray-300" />
                                    <p className="font-bold">No announcements dispatched yet</p>
                                    <p className="text-gray-400">Use the form to send global or targeted notices.</p>
                                </div>
                            ) : (
                                notifications.map(notification => (
                                    <div 
                                        key={notification._id} 
                                        className="p-3.5 bg-gray-50/70 hover:bg-gray-50 border border-gray-200/80 rounded-xl space-y-2 transition"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <h4 className="font-bold text-gray-900 text-xs">{notification.title}</h4>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(notification._id)}
                                                className="text-gray-400 hover:text-rose-600 p-1 transition"
                                                title="Delete Notification"
                                            >
                                                <FaTrash size={12} />
                                            </button>
                                        </div>
                                        <p className="text-gray-600 text-xs leading-relaxed line-clamp-3">
                                            {notification.message}
                                        </p>
                                        <div className="flex items-center justify-between text-[10px] text-gray-400 font-medium pt-1 border-t border-gray-100">
                                            <div>{getAudienceBadge(notification)}</div>
                                            <span>{new Date(notification.createdAt).toLocaleDateString()}</span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            ) : (
                /* Profile Update Requests */
                <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-5 sm:p-6 space-y-4">
                    <div className="flex items-center gap-2 pb-2 border-b border-gray-100">
                        <FaUserEdit className="text-blue-600" size={14} />
                        <h3 className="text-base font-black text-gray-900">Submitted Profile Change Requests</h3>
                    </div>

                    {fetchingRequests ? (
                        <div className="flex justify-center items-center py-16 text-gray-400">
                            <div className="animate-spin rounded-full h-6 w-6 border-2 border-blue-600 border-t-transparent" />
                        </div>
                    ) : profileRequests.length === 0 ? (
                        <div className="text-center py-16 text-gray-400 text-xs">
                            <FaCheckCircle size={32} className="mx-auto mb-2 text-emerald-400" />
                            <p className="font-bold text-gray-700 text-sm">No Pending Profile Requests</p>
                            <p className="text-gray-400 mt-0.5">All student and faculty change requests have been processed.</p>
                        </div>
                    ) : (
                        <div className="space-y-3.5">
                            {profileRequests.map((req) => {
                                const isTargeted = requestIdParam && (req.requestId === requestIdParam || req._id === requestIdParam);
                                return (
                                <div 
                                    key={req._id} 
                                    id={`pcr-${req.requestId || req._id}`}
                                    className={`p-4 rounded-xl space-y-3 transition ${
                                        isTargeted 
                                            ? 'bg-blue-50/80 border-2 border-blue-500 shadow-md ring-4 ring-blue-100' 
                                            : 'bg-gray-50/70 border border-gray-200/80'
                                    }`}
                                >
                                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b border-gray-200/60 pb-2.5">
                                        <div>
                                            <h4 className="font-bold text-sm text-gray-900">{req.user?.name || 'Unknown User'}</h4>
                                            <div className="flex items-center gap-2 text-xs text-gray-500 font-medium mt-0.5">
                                                <span className="font-mono">{req.user?.email}</span>
                                                {req.user?.department && <span>• {req.user.department}</span>}
                                            </div>
                                        </div>
                                        <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                                            req.status === 'Completed' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                            req.status === 'In Progress' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                                            req.status === 'Rejected' ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                                            'bg-amber-50 text-amber-700 border border-amber-200'
                                        }`}>
                                            {req.status}
                                        </span>
                                    </div>

                                    {/* Fields Changed */}
                                    <div className="bg-white p-3 rounded-lg border border-gray-200 text-xs space-y-1.5">
                                        <p className="font-bold text-gray-700 uppercase text-[10px] tracking-wider">Requested Modifications:</p>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                            {Object.entries(req.changes || {}).map(([key, value]) => (
                                                <div key={key} className="bg-gray-50 p-2 rounded border border-gray-100">
                                                    <span className="text-[10px] font-bold text-gray-400 uppercase block">{key}</span>
                                                    <span className="font-medium text-gray-800 truncate block">{String(value)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Action Bar */}
                                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                        <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                                            <select
                                                defaultValue={req.status}
                                                onChange={(e) => setEditStatuses({ ...editStatuses, [req._id]: e.target.value })}
                                                className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-bold text-gray-800"
                                            >
                                                <option value="Pending">Pending Review</option>
                                                <option value="In Progress">In Progress</option>
                                                <option value="Completed">Approve & Complete</option>
                                                <option value="Rejected">Reject</option>
                                            </select>
                                            <input
                                                type="text"
                                                placeholder="Optional admin comment..."
                                                defaultValue={req.adminComment || ''}
                                                onChange={(e) => setEditComments({ ...editComments, [req._id]: e.target.value })}
                                                className="flex-1 px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-800"
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleUpdateStatus(req._id)}
                                            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition shadow-xs"
                                        >
                                            Update Request
                                        </button>
                                    </div>
                                </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default GlobalNotifications;
