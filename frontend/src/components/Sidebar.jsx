import { Link, useLocation } from 'react-router-dom';
import {
    FaHome, FaUserGraduate, FaChalkboardTeacher, FaUserTie,
    FaCalendarAlt, FaExclamationCircle, FaBullhorn, FaUsers, FaClock, FaBookOpen,
    FaDatabase, FaCog, FaBuilding, FaUserPlus, FaBed, FaUtensils, FaFileAlt, FaChartBar,
    FaTasks, FaGraduationCap, FaClipboardCheck, FaCreditCard, FaReceipt, FaHistory, FaBus,
    FaMapMarkedAlt, FaIdCard, FaTools, FaHandshake, FaChartLine, FaMoneyBillWave, FaRobot
} from 'react-icons/fa';
import useAuth from '../hooks/useAuth';
import { STAFF_FEATURES } from '../constants/staffPositionFeatures';

const Sidebar = ({ role }) => {
    const location = useLocation();
    const { user } = useAuth();

    const isActive = (path) => location.pathname === path ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100';

    const getStaffMenu = () => {
        const isPlacementOfficer = user?.staffPosition === 'Placement Officer';

        const menu = [
            { name: 'Dashboard', path: '/staff', icon: <FaHome /> },
            { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt /> },
            { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt /> },
        ];

        // Standalone transport request is hidden for the Placement Officer:
        // transport requests for company visits are raised from the Company
        // Visit Scheduling module and forwarded to the Transport Manager.
        // It is also hidden for the Librarian, whose menu is library-focused.
        const isLibrarian = user?.staffPosition === 'Librarian';
        if (!isPlacementOfficer && !isLibrarian) {
            menu.push({ name: 'Request Transport', path: '/staff/transport-request', icon: <FaBus /> });
        }

        if (isPlacementOfficer) {
            menu.push({ name: 'Recruitment', path: '/staff/recruitment', icon: <FaBuilding /> });
            menu.push({ name: 'Internships', path: '/staff/internships', icon: <FaUserGraduate /> });
            menu.push({ name: 'Company Visit Scheduling', path: '/staff/company-comms', icon: <FaHandshake /> });
            menu.push({ name: 'Placement Drive Schedule', path: '/staff/placement-schedule', icon: <FaCalendarAlt /> });
            menu.push({ name: 'Eligibility', path: '/staff/eligibility', icon: <FaClipboardCheck /> });
            menu.push({ name: 'Resume Database', path: '/staff/resumes', icon: <FaDatabase /> });
            menu.push({ name: 'Statistics', path: '/staff/placement-stats', icon: <FaChartLine /> });
            menu.push({ name: 'Announcements', path: '/staff/placement-news', icon: <FaBullhorn /> });
        }

        if (user?.staffPosition === 'Administrative Officer') {
            menu.push({ name: 'Campus Facilities', path: '/staff/facilities', icon: <FaBuilding /> });
            menu.push({ name: 'Hostel Infrastructure', path: '/staff/hostel-infrastructure', icon: <FaBuilding /> });
            menu.push({ name: 'Hostel Allocation', path: '/staff/hostel-allocation', icon: <FaBed /> });
            menu.push({ name: 'Hostel Mess Menu', path: '/staff/hostel-mess-admin', icon: <FaUtensils /> });
            menu.push({ name: 'Staff Management', path: '/staff/staff-mgmt', icon: <FaUsers /> });
            menu.push({ name: 'Leave Management', path: '/staff/leave', icon: <FaClock /> });
            menu.push({ name: 'Doc Verification', path: '/staff/verification', icon: <FaFileAlt /> });
            menu.push({ name: 'Circulars & Notices', path: '/staff/notices', icon: <FaBullhorn /> });
            menu.push({ name: 'Meeting Schedule', path: '/staff/meetings', icon: <FaCalendarAlt /> });
            menu.push({ name: 'Admin Reports', path: '/staff/admin-reports', icon: <FaChartBar /> });
        }

        if (user?.staffPosition === 'Registrar') {
            menu.push({ name: 'Document Verification', path: '/staff/document-verification', icon: <FaFileAlt /> });
            menu.push({ name: 'Student Records', path: '/staff/students', icon: <FaUserGraduate /> });
            menu.push({ name: 'Approve Registrations', path: '/staff/approvals', icon: <FaClipboardCheck /> });
            menu.push({ name: 'University Reports', path: '/staff/reports', icon: <FaChartBar /> });
            menu.push({ name: 'Uni Statistics', path: '/staff/statistics', icon: <FaChartLine /> });
        }

        if (user?.staffPosition === 'Examination Officer') {
            menu.push({ name: 'Exam Schedule', path: '/staff/exam-schedule', icon: <FaTasks /> });
            menu.push({ name: 'Exam Timetable', path: '/staff/exam-timetable', icon: <FaCalendarAlt /> });
            menu.push({ name: 'Exam Halls', path: '/staff/exam-halls', icon: <FaBuilding /> });
            menu.push({ name: 'Internal Marks', path: '/staff/internal-marks', icon: <FaClipboardCheck /> });
            menu.push({ name: 'Results Mgmt', path: '/staff/results', icon: <FaGraduationCap /> });
            menu.push({ name: 'Publish Results', path: '/staff/publish', icon: <FaBullhorn /> });
            menu.push({ name: 'Exam Reports', path: '/staff/exam-reports', icon: <FaChartBar /> });
        }

        if (user?.staffPosition === 'Finance Officer') {
            menu.push({ name: 'Student Fees', path: '/staff/fees', icon: <FaCreditCard /> });
            menu.push({ name: 'Fee Structure', path: '/staff/fee-structures', icon: <FaCog /> });
            menu.push({ name: 'Fee Tracking', path: '/staff/fee-tracking', icon: <FaHistory /> });
            menu.push({ name: 'Payment Management', path: '/staff/payments', icon: <FaMoneyBillWave /> });
            menu.push({ name: 'Generate Receipts', path: '/staff/receipts', icon: <FaReceipt /> });
            menu.push({ name: 'Financial Reports', path: '/staff/finance-reports', icon: <FaChartBar /> });
            menu.push({ name: 'Fee Alerts', path: '/staff/fee-alerts', icon: <FaBullhorn /> });
        }

        if (user?.staffPosition === 'Transport Manager') {
            menu.push({ name: 'Vehicle Fleet', path: '/staff/vehicles', icon: <FaBus /> });
            menu.push({ name: 'Bus Routes', path: '/staff/bus-routes', icon: <FaMapMarkedAlt /> });
            menu.push({ name: 'Drivers Mgmt', path: '/staff/drivers', icon: <FaIdCard /> });
            menu.push({ name: 'Bus Schedule', path: '/staff/bus-schedule', icon: <FaClock /> });
            menu.push({ name: 'Registration', path: '/staff/bus-reg', icon: <FaClipboardCheck /> });
            menu.push({ name: 'Maintenance', path: '/staff/bus-maintenance', icon: <FaTools /> });
            menu.push({ name: 'Announcements', path: '/staff/bus-news', icon: <FaBullhorn /> });
            menu.push({ name: 'Company Transport', path: '/staff/company-transport', icon: <FaBus /> });
        }

        if (user?.staffPosition === 'Security Officer') {
            const existing = new Set(menu.map(m => m.path));
            STAFF_FEATURES['Security Officer'].forEach(f => {
                if (!existing.has(f.path)) menu.push({ name: f.name, path: f.path, icon: f.icon });
            });
        }

        if (user?.staffPosition === 'Hostel Warden') {
            const existing = new Set(menu.map(m => m.path));
            STAFF_FEATURES['Hostel Warden'].forEach(f => {
                if (!existing.has(f.path)) menu.push({ name: f.name, path: f.path, icon: f.icon });
            });
        }

        if (user?.staffPosition === 'Librarian') {
            // Mirror the librarian feature cards exactly, but skip entries that
            // are already part of the base staff menu (Academic Calendar) so no
            // duplicate links appear.
            const existing = new Set(menu.map(m => m.path));
            STAFF_FEATURES['Librarian'].forEach(f => {
                if (!existing.has(f.path)) menu.push({ name: f.name, path: f.path, icon: f.icon });
            });
        }

        return menu;
    };

    const getFacultyMenu = () => {
        return [
            { name: 'Dashboard', path: '/faculty', icon: <FaHome /> },
            { name: 'Campus Map', path: '/faculty/map', icon: <FaMapMarkedAlt /> },
            { name: 'Academic Calendar', path: '/faculty/calendar', icon: <FaCalendarAlt /> },
            { name: 'Request Transport', path: '/faculty/transport-request', icon: <FaBus /> },
            { name: 'Library', path: '/faculty/library', icon: <FaBookOpen /> }
        ];
    };

    // Build Academic Admin menu based on their permissions
    const getAcademicAdminMenu = () => {
        const perms = user?.permissions || [];
        const menu = [{ name: 'Dashboard', path: '/admin', icon: <FaHome /> }];

        if (perms.includes('Student Records Management')) {
            menu.push({ name: 'Student Records', path: '/admin/student-records', icon: <FaUsers /> });
        }
        if (perms.includes('Timetable Management')) {
            menu.push({ name: 'Timetable Management', path: '/admin/timetable', icon: <FaClock /> });
        }
        if (perms.includes('Academic Calendar Management')) {
            menu.push({ name: 'Academic Calendar', path: '/admin/academic-calendar', icon: <FaCalendarAlt /> });
        }
        if (perms.includes('Subject Master Management')) {
            menu.push({ name: 'Subject Master', path: '/admin/subject-master', icon: <FaBookOpen /> });
        }

        return menu;
    };

    const getAdminMenu = () => {
        // Academic Admin gets a restricted, permission-based menu
        if (user?.adminRole === 'Academic Admin') {
            return getAcademicAdminMenu();
        }

        if (user?.adminRole === 'Department Admin') {
            return [
                { name: 'Dashboard', path: '/admin', icon: <FaHome /> },
                { name: 'Campus Map', path: '/admin/map', icon: <FaMapMarkedAlt /> },
                { name: 'Student Records', path: '/admin/student-records', icon: <FaUsers /> },
                { name: 'Teaching Staff', path: '/admin/teaching-staff', icon: <FaChalkboardTeacher /> },
                { name: 'Non-Teaching Staff', path: '/admin/non-teaching-staff', icon: <FaUserTie /> }
            ];
        }

        if (user?.adminRole === 'System Admin') {
            return [
                { name: 'Dashboard', path: '/admin', icon: <FaHome /> },
                { name: 'Campus Map', path: '/admin/map', icon: <FaMapMarkedAlt /> },
                { name: 'User Management', path: '/admin/users', icon: <FaUsers /> },
                { name: 'System Configuration', path: '/admin/system-configuration', icon: <FaCog /> },
                { name: 'Database Management', path: '/admin/database-management', icon: <FaDatabase /> }
            ];
        }

        // Super Admin / Standard Admin gets the full institutional admin menu
        return [
            { name: 'Dashboard', path: '/admin', icon: <FaHome /> },
            { name: 'Campus Map', path: '/admin/map', icon: <FaMapMarkedAlt /> },
            { name: 'User Management', path: '/admin/users', icon: <FaUsers /> },
            { name: 'Student Records', path: '/admin/student-records', icon: <FaUserGraduate /> },
            { name: 'Staff Verification', path: '/admin/staff-verification', icon: <FaClipboardCheck /> },
            { name: 'Doc Requirements', path: '/admin/document-requirements', icon: <FaFileAlt /> },
            { name: 'Teaching Staff', path: '/admin/teaching-staff', icon: <FaChalkboardTeacher /> },
            { name: 'Non-Teaching Staff', path: '/admin/non-teaching-staff', icon: <FaUserTie /> },
            { name: 'Timetable', path: '/admin/timetable', icon: <FaClock /> },
            { name: 'Academic Calendar', path: '/admin/academic-calendar', icon: <FaCalendarAlt /> },
            { name: 'Subject Master', path: '/admin/subject-master', icon: <FaBookOpen /> },
            { name: 'Campus Facilities', path: '/admin/facilities', icon: <FaBuilding /> },
            { name: 'System Config', path: '/admin/system-configuration', icon: <FaCog /> },
            { name: 'AI Management', path: '/admin/ai-management', icon: <FaRobot /> },
            { name: 'Database Mgmt', path: '/admin/database-management', icon: <FaDatabase /> },
            { name: 'Student Complaints', path: '/admin/complaints', icon: <FaExclamationCircle /> },
            { name: 'Notifications', path: '/admin/notifications', icon: <FaBullhorn /> },
        ];
    };

    const menus = {
        student: [
            { name: 'Dashboard', path: '/student', icon: <FaHome /> },
            { name: 'Doc Verification', path: '/student/documents', icon: <FaFileAlt /> },
            { name: 'Campus Map', path: '/student/map', icon: <FaMapMarkedAlt /> },
            { name: 'Academic Calendar', path: '/student/calendar', icon: <FaCalendarAlt /> },
            { name: 'My Fees', path: '/student/fees', icon: <FaCreditCard /> },
            { name: 'Transport', path: '/student/transport', icon: <FaBus /> },
            { name: 'Placement', path: '/student/placement', icon: <FaGraduationCap /> },
            { name: 'Library', path: '/student/library', icon: <FaBookOpen /> },
            ...(user?.isHostelite ? [{ name: 'Hostel', path: '/student/hostel', icon: <FaBed /> }] : [])
        ],
        faculty: getFacultyMenu(),
        staff: getStaffMenu(),
        admin: getAdminMenu()
    };

    const currentMenu = menus[role] || [];

    return (
        <div className="w-64 h-screen bg-white shadow-lg fixed left-0 top-0 flex flex-col z-30">
            <div className="p-6 border-b flex items-center justify-center shrink-0">
                <h1 className="text-2xl font-bold text-primary">UniHub</h1>
            </div>

            <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
                {currentMenu.map((item) => (
                    <Link
                        key={item.path}
                        to={item.path}
                        className={`flex items-center space-x-3 px-3.5 py-2.5 rounded-xl transition-colors text-sm font-medium ${isActive(item.path)}`}
                    >
                        <span className="text-lg shrink-0">{item.icon}</span>
                        <span className="truncate">{item.name}</span>
                    </Link>
                ))}
            </nav>
        </div>
    );
};

export default Sidebar;
