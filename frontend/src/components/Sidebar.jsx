import { Link, useLocation } from 'react-router-dom';
import { FaHome, FaBook, FaBullhorn, FaMapMarkedAlt, FaUserTie, FaUsers, FaExclamationCircle, FaUserCheck } from 'react-icons/fa';
import useAuth from '../hooks/useAuth';
import { STAFF_FEATURES } from '../constants/staffPositionFeatures';
import { FACULTY_FEATURES, getFacultyFeatures } from '../constants/facultyPositionFeatures';

const Sidebar = ({ role }) => {
    const location = useLocation();
    const { logout, user } = useAuth();

    const isActive = (path) => location.pathname === path ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100';

    const getStaffMenu = () => {
        const position = user?.facultyPosition || user?.staffPosition;
        return [
            { name: 'Dashboard', path: '/staff', icon: <FaHome /> },
            ...(STAFF_FEATURES[position] || [])
        ];
    };

    const getFacultyMenu = () => {
        const position = user?.facultyPosition || user?.staffPosition;
        return [
            { name: 'Dashboard', path: '/faculty', icon: <FaHome /> },
            ...getFacultyFeatures(position)
        ];
    };

    const menus = {
        student: [
            { name: 'Dashboard', path: '/student', icon: <FaHome /> },
            { name: 'My Attendance', path: '/student/attendance', icon: <FaUserCheck /> },
        ],
        faculty: getFacultyMenu(),
        staff: getStaffMenu(),
        admin: [
            { name: 'Dashboard', path: '/admin', icon: <FaHome /> },
            { name: 'Manage Users', path: '/admin/users', icon: <FaUsers /> },
            { name: 'Student Complaints', path: '/admin/complaints', icon: <FaExclamationCircle /> },
            { name: 'Notifications', path: '/admin/notifications', icon: <FaBullhorn /> },
        ]
    };

    const currentMenu = menus[role] || [];

    return (
        <div className="w-64 h-screen bg-white shadow-lg fixed left-0 top-0 flex flex-col">
            <div className="p-6 border-b flex items-center justify-center">
                <h1 className="text-2xl font-bold text-primary">UniHub</h1>
            </div>

            <nav className="flex-1 p-4 space-y-2">
                {currentMenu.map((item) => (
                    <Link
                        key={item.path}
                        to={item.path}
                        className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${isActive(item.path)}`}
                    >
                        <span className="text-xl">{item.icon}</span>
                        <span className="font-medium">{item.name}</span>
                    </Link>
                ))}
            </nav>

        </div>
    );
};

export default Sidebar;
