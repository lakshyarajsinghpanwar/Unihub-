import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaTrash, FaBell } from 'react-icons/fa';

const GlobalNotifications = () => {
    const [notifications, setNotifications] = useState([]);
    const [formData, setFormData] = useState({
        title: '',
        message: '',
        targetRole: 'all'
    });
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchNotifications();
    }, []);

    const fetchNotifications = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/notifications');
            setNotifications(res.data);
        } catch (error) {
            toast.error('Failed to fetch notifications');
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

    return (
        <div>
            <h1 className="text-3xl font-bold mb-8">Global Notifications</h1>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Create Notification Form */}
                <div className="bg-white rounded-xl shadow-md p-6">
                    <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                        <FaBell className="text-primary" />
                        Send New Notification
                    </h2>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Title</label>
                            <input
                                type="text"
                                required
                                className="mt-1 block w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                value={formData.title}
                                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700">Message</label>
                            <textarea
                                required
                                rows="4"
                                className="mt-1 block w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                value={formData.message}
                                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700">Send To</label>
                            <select
                                required
                                className="mt-1 block w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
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
                            className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-primary hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-50"
                        >
                            {loading ? 'Sending...' : 'Send Notification'}
                        </button>
                    </form>
                </div>

                {/* Notification History */}
                <div className="bg-white rounded-xl shadow-md p-6">
                    <h2 className="text-xl font-semibold mb-4">Notification History</h2>
                    <div className="space-y-4 max-h-96 overflow-y-auto">
                        {notifications.length === 0 ? (
                            <p className="text-gray-500 text-center py-8">No notifications sent yet</p>
                        ) : (
                            notifications.map(notification => (
                                <div key={notification._id} className="border border-gray-200 rounded-lg p-4">
                                    <div className="flex justify-between items-start mb-2">
                                        <h3 className="font-semibold text-gray-900">{notification.title}</h3>
                                        <button
                                            onClick={() => handleDelete(notification._id)}
                                            className="text-red-600 hover:text-red-900"
                                        >
                                            <FaTrash size={14} />
                                        </button>
                                    </div>
                                    <p className="text-gray-600 text-sm mb-2">{notification.message}</p>
                                    <div className="flex justify-between items-center text-xs text-gray-500">
                                        <span className={`px-2 py-1 rounded-full ${notification.targetRole === 'all' ? 'bg-purple-100 text-purple-800' :
                                            notification.targetRole === 'student' ? 'bg-blue-100 text-blue-800' :
                                                notification.targetRole === 'faculty' ? 'bg-green-100 text-green-800' :
                                                    'bg-yellow-100 text-yellow-800'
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
        </div>
    );
};

export default GlobalNotifications;
