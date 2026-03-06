import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FaBed, FaUtensils, FaTools, FaBell, FaExclamationCircle } from 'react-icons/fa';
import axios from 'axios';
import useAuth from '../../hooks/useAuth';
import { STAFF_FEATURES } from '../../constants/staffPositionFeatures';

const StaffDashboard = () => {
    const { user } = useAuth();
    const [notifications, setNotifications] = useState([]);

    const positionFeatures = STAFF_FEATURES[user?.staffPosition] || [];

    useEffect(() => {
        const fetchNotifications = async () => {
            try {
                const res = await axios.get('http://localhost:5001/api/notifications/staff');
                setNotifications(res.data);
            } catch (error) {
                console.error('Failed to fetch notifications', error);
            }
        };

        fetchNotifications();
    }, []);

    return (
        <div>
            <h1 className="text-3xl font-bold mb-8">{user?.staffPosition || 'Staff'} Dashboard</h1>

            {positionFeatures.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {positionFeatures.map((feature, index) => (
                        <Link key={index} to={feature.path} className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-all hover:-translate-y-1 border-l-4 border-primary">
                            <div className="flex items-center space-x-4">
                                <div className="p-3 bg-blue-50 rounded-full text-primary">
                                    {feature.icon}
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900 leading-tight">{feature.name}</h3>
                                    <p className="text-gray-500 text-[10px] uppercase tracking-widest font-bold mt-1">MODULE</p>
                                </div>
                            </div>
                        </Link>
                    ))}
                </div>
            ) : (
                <div className="bg-white p-12 rounded-xl shadow-md border-l-4 border-yellow-500 text-center">
                    <h3 className="text-xl font-bold text-gray-900 mb-2">No assigned modules found</h3>
                    <p className="text-gray-500">Please contact the administrator to assign features for your position: <span className="font-bold">{user?.staffPosition || 'None'}</span></p>
                </div>
            )}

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
