import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    FaBed, FaUtensils, FaTools, FaBell, FaExclamationCircle,
    FaShieldAlt, FaUserFriends, FaExchangeAlt, FaBroadcastTower,
    FaHardHat, FaBoxOpen
} from 'react-icons/fa';
import axios from 'axios';
import useAuth from '../../hooks/useAuth';
import { STAFF_FEATURES } from '../../constants/staffPositionFeatures';

const StaffDashboard = () => {
    const { user } = useAuth();
    const [notifications, setNotifications] = useState([]);
    const [securityStats, setSecurityStats] = useState(null);

    const positionFeatures = STAFF_FEATURES[user?.staffPosition] || [];
    const isSecurityOfficer = user?.staffPosition === 'Security Officer';

    useEffect(() => {
        const token = localStorage.getItem('token');
        const config = { headers: { Authorization: `Bearer ${token}` } };

        const fetchNotifications = async () => {
            try {
                const res = await axios.get('http://localhost:5001/api/notifications/staff', config);
                setNotifications(res.data);
            } catch (error) {
                console.error('Failed to fetch notifications', error);
            }
        };

        const fetchSecurityStats = async () => {
            if (!isSecurityOfficer) return;
            try {
                const res = await axios.get('http://localhost:5001/api/security/stats', config);
                setSecurityStats(res.data);
            } catch (error) {
                console.error('Failed to fetch security stats', error);
            }
        };

        fetchNotifications();
        fetchSecurityStats();
    }, [isSecurityOfficer]);

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-3xl font-bold text-gray-900">{user?.staffPosition || 'Staff'} Dashboard</h1>
                <p className="text-gray-500 text-sm mt-1">Welcome back, {user?.name || 'Staff Member'}. Here is your operational overview.</p>
            </div>

            {/* Security Officer Operational KPI Cards */}
            {isSecurityOfficer && securityStats && (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                    <Link to="/staff/incidents" className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-all">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-gray-500 uppercase">Open Incidents</span>
                            <span className="p-2 bg-red-50 text-red-600 rounded-lg text-sm"><FaShieldAlt /></span>
                        </div>
                        <div className="text-2xl font-bold text-gray-900 mt-2">{securityStats.openIncidents || 0}</div>
                        <div className="text-[10px] text-red-600 font-medium mt-1">Require action</div>
                    </Link>

                    <Link to="/staff/visitor-mgmt" className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-all">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-gray-500 uppercase">Active Visitors</span>
                            <span className="p-2 bg-blue-50 text-blue-600 rounded-lg text-sm"><FaUserFriends /></span>
                        </div>
                        <div className="text-2xl font-bold text-gray-900 mt-2">{securityStats.activeVisitors || 0}</div>
                        <div className="text-[10px] text-blue-600 font-medium mt-1">On campus now</div>
                    </Link>

                    <Link to="/staff/gate-logs" className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-all">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-gray-500 uppercase">Today's Gate Traffic</span>
                            <span className="p-2 bg-indigo-50 text-indigo-600 rounded-lg text-sm"><FaExchangeAlt /></span>
                        </div>
                        <div className="text-2xl font-bold text-gray-900 mt-2">{securityStats.todayGateActivity || 0}</div>
                        <div className="text-[10px] text-indigo-600 font-medium mt-1">{securityStats.todayGateEntries || 0} In / {securityStats.todayGateExits || 0} Out</div>
                    </Link>

                    <Link to="/staff/alerts" className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-all">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-gray-500 uppercase">Active Alerts</span>
                            <span className="p-2 bg-amber-50 text-amber-600 rounded-lg text-sm"><FaBroadcastTower /></span>
                        </div>
                        <div className="text-2xl font-bold text-gray-900 mt-2">{securityStats.activeAlerts || 0}</div>
                        <div className="text-[10px] text-amber-600 font-medium mt-1">Broadcasted</div>
                    </Link>

                    <Link to="/staff/safety-reports" className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-all">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-gray-500 uppercase">Open Hazards</span>
                            <span className="p-2 bg-yellow-50 text-yellow-600 rounded-lg text-sm"><FaHardHat /></span>
                        </div>
                        <div className="text-2xl font-bold text-gray-900 mt-2">{securityStats.openSafetyReports || 0}</div>
                        <div className="text-[10px] text-yellow-600 font-medium mt-1">Pending inspection</div>
                    </Link>

                    <Link to="/staff/lost-found" className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-all">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-gray-500 uppercase">Held In Custody</span>
                            <span className="p-2 bg-teal-50 text-teal-600 rounded-lg text-sm"><FaBoxOpen /></span>
                        </div>
                        <div className="text-2xl font-bold text-gray-900 mt-2">{securityStats.pendingLostFound || 0}</div>
                        <div className="text-[10px] text-teal-600 font-medium mt-1">Lost & Found items</div>
                    </Link>
                </div>
            )}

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
