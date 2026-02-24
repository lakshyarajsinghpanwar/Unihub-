import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FaBed, FaUtensils, FaTools, FaBell } from 'react-icons/fa';
import axios from 'axios';

const StaffDashboard = () => {
    const [notifications, setNotifications] = useState([]);

    useEffect(() => {
        fetchNotifications();
    }, []);

    const fetchNotifications = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/notifications/staff');
            setNotifications(res.data);
        } catch (error) {
            console.error('Failed to fetch notifications', error);
        }
    };

    return (
        <div>
            <h1 className="text-3xl font-bold mb-8">Staff Dashboard</h1>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Link to="/staff/hostel" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-orange-500">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-orange-100 rounded-full text-orange-600">
                            <FaBed size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Hostel Management</h3>
                            <p className="text-gray-500 text-sm">Room allocation & blocks</p>
                        </div>
                    </div>
                </Link>

                <Link to="/staff/mess" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-yellow-500">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-yellow-100 rounded-full text-yellow-600">
                            <FaUtensils size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Mess Menu</h3>
                            <p className="text-gray-500 text-sm">Update food schedule</p>
                        </div>
                    </div>
                </Link>

                <Link to="/staff/maintenance" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-gray-500">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-gray-100 rounded-full text-gray-600">
                            <FaTools size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Maintenance</h3>
                            <p className="text-gray-500 text-sm">Handle repair requests</p>
                        </div>
                    </div>
                </Link>
            </div>

            <div className="mt-8">
                <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                    <FaBell className="text-primary" />
                    Recent Notifications
                </h2>
                <div className="bg-white rounded-xl shadow-md overflow-hidden">
                    {notifications.length === 0 ? (
                        <div className="p-6">
                            <p className="text-gray-500">No new notifications.</p>
                        </div>
                    ) : (
                        <div className="divide-y divide-gray-200">
                            {notifications.slice(0, 5).map(notification => (
                                <div key={notification._id} className="p-6 hover:bg-gray-50 transition-colors">
                                    <div className="flex items-start justify-between">
                                        <div className="flex-1">
                                            <h3 className="font-semibold text-gray-900 mb-1">{notification.title}</h3>
                                            <p className="text-gray-600 text-sm mb-2">{notification.message}</p>
                                            <span className="text-xs text-gray-500">
                                                {new Date(notification.createdAt).toLocaleDateString()} at {new Date(notification.createdAt).toLocaleTimeString()}
                                            </span>
                                        </div>
                                        <span className={`ml-4 px-3 py-1 rounded-full text-xs font-semibold ${notification.targetRole === 'all' ? 'bg-purple-100 text-purple-800' : 'bg-yellow-100 text-yellow-800'
                                            }`}>
                                            {notification.targetRole === 'all' ? 'All' : 'Staff'}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default StaffDashboard;
