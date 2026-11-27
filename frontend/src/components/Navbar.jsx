import { useState, useEffect, useCallback, useRef } from 'react';
import API_BASE_URL from '../config/api.js';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
    FaUserCircle, FaShieldAlt, FaSignOutAlt, FaUser, FaBell
} from 'react-icons/fa';
import useAuth from '../hooks/useAuth';
import useNotifications from '../hooks/useNotifications';
import axios from 'axios';
import GlobalUserProfileModal from './Common/GlobalUserProfileModal';

const Navbar = () => {
    const { user, logout } = useAuth();
    const { unreadCount } = useNotifications();
    const navigate = useNavigate();
    const location = useLocation();
    const [showProfileModal, setShowProfileModal] = useState(false);
    const [profileData, setProfileData] = useState(null);
    const [financeData, setFinanceData] = useState(null);
    const [fetchingProfile, setFetchingProfile] = useState(false);
    const [showAccountMenu, setShowAccountMenu] = useState(false);

    const getDashboardRoute = useCallback((u) => {
        if (!u) return '/login';
        if (u.role === 'admin') return '/admin';
        if (u.role === 'faculty') return '/faculty';
        if (u.role === 'staff') return '/staff';
        return '/student';
    }, []);

    const handleBellClick = useCallback(() => {
        if (!user) return;
        const targetDashboard = getDashboardRoute(user);
        const notifSection = document.getElementById('notifications-section');

        if (location.pathname === targetDashboard) {
            if (notifSection) {
                notifSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            return;
        }

        // Navigate to authenticated role dashboard and focus notifications section
        navigate(`${targetDashboard}#notifications-section`, {
            state: { scrollToNotifications: true }
        });
    }, [user, location.pathname, getDashboardRoute, navigate]);

    // Fetch authoritative live profile data from database
    const handleOpenProfile = useCallback(async () => {
        setShowProfileModal(true);
        setShowAccountMenu(false);
        setFetchingProfile(true);

        try {
            const token = localStorage.getItem('token');
            const authHeader = { headers: { Authorization: `Bearer ${token}` } };

            const profileReq = axios.get(`${API_BASE_URL}/api/users/profile`, authHeader)
                .catch(() => axios.get(`${API_BASE_URL}/api/auth/me`, authHeader));

            const financeReq = (user?.role === 'student')
                ? axios.get(`${API_BASE_URL}/api/finance/me`, authHeader).catch(() => ({ data: [] }))
                : Promise.resolve({ data: [] });

            const [profileRes, financeRes] = await Promise.all([profileReq, financeReq]);

            if (profileRes?.data) {
                setProfileData(profileRes.data);
            }
            if (financeRes?.data) {
                setFinanceData(financeRes.data);
            }
        } catch (err) {
            console.warn('Failed to fetch latest profile state:', err);
            setProfileData(user);
        } finally {
            setFetchingProfile(false);
        }
    }, [user]);

    // Listen for global profile open requests (from notifications and deep links)
    useEffect(() => {
        const handleOpenProfileEvent = () => {
            handleOpenProfile();
        };
        window.addEventListener('unihub:open-profile', handleOpenProfileEvent);
        return () => window.removeEventListener('unihub:open-profile', handleOpenProfileEvent);
    }, [handleOpenProfile]);


    if (!user) return null;

    const userRoleDisplay = user.role === 'admin'
        ? (user.adminRole || 'Administrator')
        : user.role === 'faculty'
            ? (user.facultyPosition || 'Teaching Staff')
            : user.role === 'staff'
                ? (user.staffPosition || 'Non-Teaching Staff')
                : (user.course ? `${user.course} Student` : 'Student');

    return (
        <>
            <header className="h-20 bg-white/80 backdrop-blur-md border-b border-gray-100 flex items-center justify-between px-6 sm:px-8 sticky top-0 z-40">
                {/* Left: Portal Context Indicator */}
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                        <FaShieldAlt size={18} />
                    </div>
                    <span className="text-xs font-black text-gray-400 uppercase tracking-widest">
                        Portal Access / <span className="text-gray-900">{userRoleDisplay}</span>
                    </span>
                </div>

                {/* Right: Bell + User Profile */}
                <div className="flex items-center gap-2.5 sm:gap-3.5 relative">
                    {/* Notification Bell with unread badge */}
                    <div className="relative" title={unreadCount > 0 ? `${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}` : 'No unread notifications'}>
                        <button
                            type="button"
                            onClick={handleBellClick}
                            title={unreadCount > 0 ? `${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''} (Click to open notifications)` : 'View Notifications'}
                            aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : 'View Notifications'}
                            className="relative w-10 h-10 flex items-center justify-center rounded-xl border border-gray-200 bg-white hover:bg-gray-50 hover:border-blue-300 transition cursor-pointer"
                        >
                            <FaBell size={16} className={unreadCount > 0 ? 'text-blue-600' : 'text-gray-400'} />
                            {unreadCount > 0 && (
                                <span
                                    className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-0.5 flex items-center justify-center bg-red-600 text-white text-[9px] font-black rounded-full shadow-sm"
                                    aria-hidden="true"
                                >
                                    {unreadCount > 99 ? '99+' : unreadCount}
                                </span>
                            )}
                        </button>
                    </div>

                    {/* Profile Button */}
                    <button
                        type="button"
                        onClick={handleOpenProfile}
                        title="View Complete User Profile"
                        aria-label="Open User Profile"
                        className="flex items-center gap-3 pl-2 pr-4 py-2 bg-white border border-gray-200/90 rounded-2xl hover:border-blue-400 hover:shadow-md hover:shadow-blue-500/5 transition-all group cursor-pointer"
                    >
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 p-[2px] shadow-xs">
                            <div className="w-full h-full bg-white rounded-[10px] flex items-center justify-center overflow-hidden">
                                {user.profilePicture ? (
                                    <img src={user.profilePicture} alt="" className="w-full h-full object-cover" />
                                ) : (
                                    <span className="text-sm font-black text-blue-600">
                                        {user.name ? user.name.charAt(0).toUpperCase() : <FaUser />}
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className="text-left hidden sm:block">
                            <p className="text-xs font-black text-gray-900 group-hover:text-blue-600 transition-colors truncate max-w-[140px]">
                                {user.name}
                            </p>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider truncate max-w-[140px]">
                                {userRoleDisplay}
                            </p>
                        </div>
                    </button>
                </div>
            </header>

            {/* Global User Profile Modal */}
            <GlobalUserProfileModal
                isOpen={showProfileModal}
                onClose={() => setShowProfileModal(false)}
                user={profileData || user}
                financeData={financeData}
                onLogout={logout}
            />
        </>
    );
};

export default Navbar;
