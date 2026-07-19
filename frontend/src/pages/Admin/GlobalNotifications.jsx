import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaTrash, FaBell, FaUserEdit, FaHistory, FaCheckCircle, FaUserClock, FaComments } from 'react-icons/fa';

const GlobalNotifications = () => {
    const [activeTab, setActiveTab] = useState('announcements');
    const [notifications, setNotifications] = useState([]);
    const [profileRequests, setProfileRequests] = useState([]);
    const [formData, setFormData] = useState({
        title: '',
        message: '',
        targetRole: 'all'
    });
    const [loading, setLoading] = useState(false);
    const [fetchingRequests, setFetchingRequests] = useState(false);

    // Track status/comment changes per profile request item
    const [editStatuses, setEditStatuses] = useState({});
    const [editComments, setEditComments] = useState({});

    useEffect(() => {
        if (activeTab === 'announcements') {
            fetchNotifications();
        } else if (activeTab === 'requests') {
            fetchProfileRequests();
        }
    }, [activeTab]);

    const fetchNotifications = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/notifications');
            setNotifications(res.data);
        } catch (error) {
            toast.error('Failed to fetch notifications');
        }
    };

    const fetchProfileRequests = async () => {
        setFetchingRequests(true);
        try {
            const res = await axios.get('http://localhost:5001/api/profile-requests');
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
            await axios.post('http://localhost:5001/api/notifications', formData);
            toast.success('Notification sent successfully!');
            setFormData({ title: '', message: '', targetRole: 'all' });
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
                await axios.delete(`http://localhost:5001/api/notifications/${id}`);
                setNotifications(notifications.filter(n => n._id !== id));
                toast.success('Notification deleted');
            } catch (error) {
                toast.error('Failed to delete notification');
            }
        }
    };

    const handleDeleteAll = async () => {
        if (window.confirm('Are you sure you want to permanently delete all announcements? This action cannot be undone.')) {
            try {
                const res = await axios.delete('http://localhost:5001/api/notifications');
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
            const res = await axios.put(`http://localhost:5001/api/profile-requests/${id}`, {
                status,
                adminComment
            });
            toast.success('Request status updated successfully!');
            // Update local state
            setProfileRequests(profileRequests.map(req => req._id === id ? { ...req, status: res.data.status, adminComment: res.data.adminComment } : req));
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update request progress');
        }
    };

    return (
        <div className="space-y-8 pb-10">
            <div>
                <h1 className="text-3xl font-bold text-gray-800">Notifications & Requests</h1>
                <p className="text-gray-500">Send global announcements or manage user profile change requests</p>
            </div>

            {/* Tab navigation */}
            <div className="flex border-b border-gray-200">
                <button
                    onClick={() => setActiveTab('announcements')}
                    className={`flex items-center gap-2 py-4 px-6 border-b-2 font-bold text-sm transition-all ${
                        activeTab === 'announcements'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                >
                    <FaBell /> <span>Global Announcements</span>
                </button>
                <button
                    onClick={() => setActiveTab('requests')}
                    className={`flex items-center gap-2 py-4 px-6 border-b-2 font-bold text-sm transition-all ${
                        activeTab === 'requests'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                >
                    <FaUserEdit /> <span>Profile Update Requests</span>
                </button>
            </div>

            {activeTab === 'announcements' ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Create Notification Form */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2 text-gray-800">
                            <FaBell className="text-primary" />
                            Send New Announcement
                        </h2>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Title</label>
                                <input
                                    type="text"
                                    required
                                    className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                                    value={formData.title}
                                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Message</label>
                                <textarea
                                    required
                                    rows="4"
                                    className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                                    value={formData.message}
                                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Send To</label>
                                <select
                                    required
                                    className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary bg-white outline-none"
                                    value={formData.targetRole}
                                    onChange={(e) => setFormData({ ...formData, targetRole: e.target.value })}
                                >
                                    <option value="all">All Users</option>
                                    <option value="student">Students Only</option>
                                    <option value="faculty">Teaching Staff Only</option>
                                    <option value="staff">Non-Teaching Staff Only</option>
                                </select>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-3.5 bg-primary hover:bg-blue-700 text-white rounded-xl font-bold shadow-md transition-all active:scale-95 disabled:opacity-50"
                            >
                                {loading ? 'Sending...' : 'Send Notification'}
                            </button>
                        </form>
                    </div>

                    {/* Notification History */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-semibold text-gray-800">Announcement History</h2>
                            {notifications.length > 0 && (
                                <button
                                    onClick={handleDeleteAll}
                                    className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5"
                                >
                                    <FaTrash size={10} /> Delete All
                                </button>
                            )}
                        </div>
                        <div className="space-y-4 max-h-[450px] overflow-y-auto pr-2">
                            {notifications.length === 0 ? (
                                <p className="text-gray-500 text-center py-8">No notifications sent yet</p>
                            ) : (
                                notifications.map(notification => (
                                    <div key={notification._id} className="border border-gray-100 rounded-xl p-4 bg-gray-50/50 hover:bg-gray-50 transition-colors">
                                        <div className="flex justify-between items-start mb-2">
                                            <h3 className="font-bold text-gray-800">{notification.title}</h3>
                                            <button
                                                onClick={() => handleDelete(notification._id)}
                                                className="text-gray-400 hover:text-red-600 transition-colors"
                                            >
                                                <FaTrash size={14} />
                                            </button>
                                        </div>
                                        <p className="text-gray-600 text-sm mb-3 leading-relaxed">{notification.message}</p>
                                        <div className="flex justify-between items-center text-[10px] text-gray-400 font-bold border-t border-gray-100 pt-2">
                                            <span className={`px-2 py-0.5 rounded-full ${notification.targetRole === 'all' ? 'bg-purple-100 text-purple-700' :
                                                notification.targetRole === 'student' ? 'bg-blue-100 text-blue-700' :
                                                    notification.targetRole === 'faculty' ? 'bg-green-100 text-green-700' :
                                                        'bg-yellow-100 text-yellow-700'
                                                }`}>
                                                {notification.targetRole === 'all' ? 'All Users' :
                                                    notification.targetRole === 'student' ? 'Students' :
                                                        notification.targetRole === 'faculty' ? 'Teaching Staff' :
                                                            'Non-Teaching Staff'}
                                            </span>
                                            <span>{new Date(notification.createdAt).toLocaleDateString()}</span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            ) : (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-6">
                    <h2 className="text-xl font-semibold text-gray-800 flex items-center gap-2">
                        <FaUserEdit className="text-primary" />
                        Pending Update Requests
                    </h2>

                    {fetchingRequests ? (
                        <div className="flex justify-center items-center py-12">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                        </div>
                    ) : profileRequests.length === 0 ? (
                        <p className="text-gray-500 text-center py-12 italic">No profile update requests found</p>
                    ) : (
                        <div className="space-y-6">
                            {profileRequests.map((req) => (
                                <div key={req._id} className="bg-gray-50/50 hover:bg-gray-50 border border-gray-100 rounded-2xl p-6 space-y-4 transition-all">
                                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b border-gray-100 pb-4">
                                        <div>
                                            <h3 className="font-bold text-lg text-gray-800">{req.user?.name || 'Unknown User'}</h3>
                                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-xs font-semibold">
                                                <span className={`px-2 py-0.5 rounded-full uppercase tracking-wider text-[10px] ${
                                                    req.user?.role === 'admin' ? 'bg-purple-100 text-purple-700' :
                                                    req.user?.role === 'student' ? 'bg-blue-100 text-blue-700' :
                                                    req.user?.role === 'faculty' ? 'bg-green-100 text-green-700' :
                                                    'bg-yellow-100 text-yellow-700'
                                                }`}>
                                                    {req.user?.role === 'faculty' ? 'Teaching Staff' : req.user?.role === 'staff' ? 'Non-Teaching Staff' : req.user?.role}
                                                </span>
                                                <span className="text-gray-400">{req.user?.email}</span>
                                                {req.user?.department && (
                                                    <span className="text-gray-400">| {req.user.department}</span>
                                                )}
                                            </div>
                                        </div>
                                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                            req.status === 'Completed' ? 'bg-green-100 text-green-700' :
                                            req.status === 'In Progress' ? 'bg-blue-100 text-blue-700' :
                                            req.status === 'Rejected' ? 'bg-red-100 text-red-700' :
                                            'bg-yellow-100 text-yellow-700'
                                        }`}>
                                            {req.status}
                                        </span>
                                    </div>
                                    
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Requested Change</p>
                                        <p className="text-sm font-bold text-amber-900 bg-amber-50/50 p-4 rounded-xl border border-amber-100/50 leading-relaxed">{req.message}</p>
                                    </div>

                                    {/* Inline Actions */}
                                    <div className="bg-white p-4 rounded-xl border border-gray-100 space-y-3 shadow-sm">
                                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Update Progress</p>
                                        <div className="flex flex-col md:flex-row gap-3">
                                            <select
                                                className="p-3 border border-gray-200 rounded-xl text-sm bg-white font-bold text-gray-700 outline-none focus:ring-2 focus:ring-primary shrink-0"
                                                value={editStatuses[req._id] !== undefined ? editStatuses[req._id] : req.status}
                                                onChange={(e) => setEditStatuses({...editStatuses, [req._id]: e.target.value})}
                                            >
                                                <option value="Pending">Pending</option>
                                                <option value="In Progress">In Progress</option>
                                                <option value="Completed">Completed</option>
                                                <option value="Rejected">Rejected</option>
                                            </select>
                                            <input
                                                type="text"
                                                placeholder="Add administrator notes/comments..."
                                                className="flex-1 p-3 border border-gray-200 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-primary"
                                                value={editComments[req._id] !== undefined ? editComments[req._id] : req.adminComment || ''}
                                                onChange={(e) => setEditComments({...editComments, [req._id]: e.target.value})}
                                            />
                                            <button
                                                onClick={() => handleUpdateStatus(req._id)}
                                                className="px-6 py-3 bg-primary hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-md transition-all shrink-0 active:scale-[0.98]"
                                            >
                                                Update Progress
                                            </button>
                                        </div>
                                    </div>

                                    <div className="text-[10px] text-gray-400 font-bold flex justify-between items-center px-1">
                                        <span>Submitted on {new Date(req.createdAt).toLocaleString()}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default GlobalNotifications;
