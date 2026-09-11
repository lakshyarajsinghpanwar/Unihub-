import { useState, useEffect } from 'react';
import { 
    FaUserCircle, FaShieldAlt, FaSignOutAlt, FaUser, FaAngleDown
} from 'react-icons/fa';
import useAuth from '../hooks/useAuth';
import axios from 'axios';
import GlobalUserProfileModal from './Common/GlobalUserProfileModal';

const Navbar = () => {
    const { user, logout } = useAuth();
    const [showProfileModal, setShowProfileModal] = useState(false);
    const [profileData, setProfileData] = useState(null);
    const [financeData, setFinanceData] = useState(null);
    const [fetchingProfile, setFetchingProfile] = useState(false);
    const [showAccountMenu, setShowAccountMenu] = useState(false);

    // Fetch authoritative live profile data from database
    const handleOpenProfile = async () => {
        setShowProfileModal(true);
        setShowAccountMenu(false);
        setFetchingProfile(true);

        try {
            const token = localStorage.getItem('token');
            const authHeader = { headers: { Authorization: `Bearer ${token}` } };

            const profileReq = axios.get('http://localhost:5001/api/users/profile', authHeader)
                .catch(() => axios.get('http://localhost:5001/api/auth/me', authHeader));

            const financeReq = (user?.role === 'student')
                ? axios.get('http://localhost:5001/api/finance/me', authHeader).catch(() => ({ data: [] }))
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
            // Fallback to existing session user
            setProfileData(user);
        } finally {
            setFetchingProfile(false);
        }
    };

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

                {/* Right: User Profile Trigger */}
                <div className="flex items-center gap-3 sm:gap-4 relative">
                    {/* Top-Right Profile Button */}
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
