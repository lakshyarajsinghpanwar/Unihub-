import { useState, useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    FaHome, FaUserGraduate,
    FaCalendarAlt, FaExclamationCircle, FaBullhorn, FaUsers, FaClock, FaBookOpen,
    FaDatabase, FaCog, FaBuilding, FaUserPlus, FaBed, FaUtensils, FaFileAlt, FaChartBar,
    FaTasks, FaGraduationCap, FaClipboardCheck, FaCreditCard, FaReceipt, FaHistory, FaBus,
    FaMapMarkedAlt, FaIdCard, FaTools, FaHandshake, FaChartLine, FaMoneyBillWave, FaRobot,
    FaChevronRight, FaUserCheck, FaClipboardList, FaCommentDots
} from 'react-icons/fa';
import useAuth from '../hooks/useAuth';
import { getAuthorizedNavigation } from '../utils/moduleRegistry';
import { STAFF_FEATURES } from '../constants/staffPositionFeatures';
import { getFacultyFeatures } from '../constants/facultyPositionFeatures';

// ── Static path → group mapping for student & admin auto-expansion ─────────
// Defined outside the component so it never changes reference.
const NAV_GROUP_PATHS = {
    // Student groups
    academics: [
        '/student/academics',
        '/student/attendance',
        '/student/timetable',
        '/student/calendar',
        '/student/exams',
        '/student/results',
        '/student/coursework',
    ],
    campus: [
        '/student/map',
        '/student/campus-map',  // alias
        '/student/transport',
        '/student/hostel',
        '/student/library',
    ],
    finance: [
        '/student/fees',
    ],
    services: [
        '/student/placement',
        '/student/complaints',
        '/student/feedback',
    ],
    // Admin groups
    admin_administration: [
        '/admin/users',
        '/admin/users/new',
        '/admin/register',
        '/admin/register-user',
        '/admin/staff-verification',
        '/admin/document-requirements',
    ],
    admin_academics: [
        '/admin/timetable',
        '/admin/academic-calendar',
        '/admin/subject-master',
    ],
    admin_campus: [
        '/admin/map',
        '/admin/facilities',
    ],
    admin_system: [
        '/admin/system-configuration',
        '/admin/system-config',
        '/admin/ai-management',
        '/admin/database-management',
        '/admin/database',
    ],
    admin_operations: [
        '/admin/complaints',
        '/admin/notifications',
    ],
    // Faculty groups
    faculty_academics: [
        '/faculty/faculty-list',
        '/faculty/workload',
        '/faculty/allocation',
        '/faculty/timetable-management',
        '/faculty/dept-timetable',
        '/faculty/dean-approvals',
        '/faculty/reports',
        '/faculty/feedback-analytics',
        '/faculty/feedback',
        '/faculty/complaints',
        '/faculty/exam-schedule',
        '/faculty/exams',
        '/faculty/progress',
        '/faculty/my-timetable',
        '/faculty/classes',
        '/faculty/attendance',
        '/faculty/announcements',
        '/faculty/students',
        '/faculty/assignments',
        '/faculty/calendar',
    ],
    faculty_campus: [
        '/faculty/map',
        '/faculty/transport-request',
        '/faculty/library',
    ],
    // Staff groups
    staff_academic: [
        '/staff/students',
        '/staff/approvals',
        '/staff/document-verification',
        '/staff/calendar',
        '/staff/exam-schedule',
        '/staff/exam-timetable',
        '/staff/exam-halls',
        '/staff/internal-marks',
        '/staff/results',
        '/staff/publish',
    ],
    staff_campus: [
        '/staff/map',
        '/staff/transport-request',
        '/staff/facilities',
        '/staff/hostel-infrastructure',
        '/staff/hostel-allocation',
        '/staff/hostel-mess-admin',
        '/staff/staff-mgmt',
        '/staff/leave',
        '/staff/verification',
        '/staff/notices',
        '/staff/meetings',
    ],
    staff_reports: [
        '/staff/reports',
        '/staff/statistics',
        '/staff/admin-reports',
        '/staff/exam-reports',
        '/staff/finance-reports',
        '/staff/placement-stats',
    ],
    staff_placement: [
        '/staff/recruitment',
        '/staff/internships',
        '/staff/company-comms',
        '/staff/placement-schedule',
        '/staff/eligibility',
        '/staff/resumes',
        '/staff/placement-news',
    ],
    staff_finance: [
        '/staff/fees',
        '/staff/fee-structures',
        '/staff/fee-tracking',
        '/staff/payments',
        '/staff/receipts',
        '/staff/fee-alerts',
    ],
    staff_campus_nav: [
        '/staff/map',
        '/staff/transport-request',
    ],
};

/** Returns the group ID that owns `pathname`, or null if none. */
const getGroupForPath = (pathname) => {
    for (const [groupId, paths] of Object.entries(NAV_GROUP_PATHS)) {
        if (paths.includes(pathname)) return groupId;
    }
    return null;
};

const Sidebar = ({ role }) => {
    const location = useLocation();
    const { user } = useAuth();

    // ── Active-state helper (used for non-grouped flat menus: faculty, staff) ─────────────
    const isActive = (path) => {
        if (location.pathname === path) return 'bg-primary text-white font-medium shadow-xs';
        if (path !== '/staff' && path !== '/faculty' && location.pathname.startsWith(path)) {
            return 'bg-primary text-white font-medium shadow-xs';
        }
        if (path === '/student/map' && (location.pathname === '/student/campus-map' || location.pathname === '/campus-map')) {
            return 'bg-primary text-white font-medium shadow-xs';
        }
        if (path === '/student/documents' && (location.pathname === '/student/document-verification' || location.pathname === '/student/doc-verification' || location.pathname === '/student/submit-documents')) {
            return 'bg-primary text-white font-medium shadow-xs';
        }
        return 'text-gray-600 hover:bg-gray-100 hover:text-gray-900';
    };

    // ── Grouped item active-state helper (student, admin & faculty) ─────────────────
    /** True if the given child path matches the current route (handles aliases). */
    const isChildActive = (path) => {
        if (location.pathname === path) return true;
        // Student Campus Map alias
        if (path === '/student/map' && location.pathname === '/student/campus-map') return true;
        // Student Document Verification aliases
        if (path === '/student/documents' && [
            '/student/document-verification',
            '/student/doc-verification',
            '/student/submit-documents',
        ].includes(location.pathname)) return true;
        // Faculty aliases
        if (path === '/faculty/exam-schedule' && location.pathname === '/faculty/exams') return true;
        if (path === '/faculty/my-timetable' && location.pathname === '/faculty/timetable') return true;
        // Admin aliases
        if (path === '/admin/users' && ['/admin/users/new', '/admin/register', '/admin/register-user'].includes(location.pathname)) return true;
        if (path === '/admin/system-configuration' && location.pathname === '/admin/system-config') return true;
        if (path === '/admin/database-management' && location.pathname === '/admin/database') return true;
        return false;
    };

    // ── Student grouped navigation structure ──────────────────────────────
    // Defined inside the component so it can access `user` for isHostelite check.
    const studentGroups = [
        // ── Standalone: Dashboard ──
        { type: 'link', name: 'Dashboard', path: '/student', icon: <FaHome /> },

        // ── Group 1: Academics ──
        {
            type: 'group',
            id: 'academics',
            name: 'Academics',
            icon: <FaBookOpen />,
            children: [
                { name: 'Academics',        path: '/student/academics',  icon: <FaBookOpen /> },
                { name: 'Attendance',       path: '/student/attendance', icon: <FaUserCheck /> },
                { name: 'Timetable',        path: '/student/timetable',  icon: <FaClock /> },
                { name: 'Academic Calendar',path: '/student/calendar',   icon: <FaCalendarAlt /> },
                { name: 'Exams',            path: '/student/exams',      icon: <FaClipboardList /> },
                { name: 'Results',          path: '/student/results',    icon: <FaChartBar /> },
                { name: 'Assignments',      path: '/student/coursework', icon: <FaTasks /> },
            ],
        },

        // ── Group 2: Campus & Services ──
        {
            type: 'group',
            id: 'campus',
            name: 'Campus & Services',
            icon: <FaBuilding />,
            children: [
                { name: 'Campus Map', path: '/student/map',       icon: <FaMapMarkedAlt /> },
                { name: 'Transport',  path: '/student/transport', icon: <FaBus /> },
                ...(user?.isHostelite
                    ? [{ name: 'Hostel', path: '/student/hostel', icon: <FaBed /> }]
                    : []),
                { name: 'Library',    path: '/student/library',   icon: <FaBookOpen /> },
            ],
        },

        // ── Group 3: Finance ──
        {
            type: 'group',
            id: 'finance',
            name: 'Finance',
            icon: <FaCreditCard />,
            children: [
                { name: 'My Fees', path: '/student/fees', icon: <FaCreditCard /> },
            ],
        },

        // ── Group 4: Student Services ──
        {
            type: 'group',
            id: 'services',
            name: 'Student Services',
            icon: <FaGraduationCap />,
            children: [
                { name: 'Placement',  path: '/student/placement',  icon: <FaGraduationCap /> },
                { name: 'Complaints', path: '/student/complaints',  icon: <FaExclamationCircle /> },
                { name: 'Feedback',   path: '/student/feedback',    icon: <FaCommentDots /> },
            ],
        },

        // ── Standalone: Document Verification ──
        { type: 'link', name: 'Document Verification', path: '/student/documents', icon: <FaFileAlt /> },
    ];

    // Expanded-groups state — lazily initialised with the active group on first render.
    const [expandedGroups, setExpandedGroups] = useState(() => {
        const activeId = getGroupForPath(location.pathname);
        const initial = activeId ? new Set([activeId]) : new Set();
        if (role === 'staff') {
            initial.add('staff_campus');
            initial.add('staff_campus_nav');
        }
        return initial;
    });

    // Auto-expand the group that owns the current route whenever the path changes.
    useEffect(() => {
        const activeId = getGroupForPath(location.pathname);
        if (activeId) {
            setExpandedGroups(prev => {
                if (prev.has(activeId)) return prev; // already open — no re-render
                const next = new Set(prev);
                next.add(activeId);
                return next;
            });
        }
    }, [location.pathname]);

    /** Toggle open / closed for a student nav group. */
    const toggleGroup = (id) => {
        setExpandedGroups(prev => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    // ── Non-student menus (completely unchanged) ──────────────────────────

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
        if (!isPlacementOfficer) {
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
            (STAFF_FEATURES['Security Officer'] || []).forEach(f => {
                if (!existing.has(f.path)) menu.push({ name: f.name, path: f.path, icon: f.icon });
            });
        }

        if (user?.staffPosition === 'Hostel Warden') {
            const existing = new Set(menu.map(m => m.path));
            (STAFF_FEATURES['Hostel Warden'] || []).forEach(f => {
                if (!existing.has(f.path)) menu.push({ name: f.name, path: f.path, icon: f.icon });
            });
        }

        if (user?.staffPosition === 'Librarian') {
            // Mirror the librarian feature cards exactly, but skip entries that
            // are already part of the base staff menu (Academic Calendar) so no
            // duplicate links appear.
            const existing = new Set(menu.map(m => m.path));
            (STAFF_FEATURES['Librarian'] || []).forEach(f => {
                if (!existing.has(f.path)) menu.push({ name: f.name, path: f.path, icon: f.icon });
            });
        }

        return menu;
    };

    const getStaffGroups = () => {
        const position = user?.staffPosition;
        const groups = [
            { type: 'link', name: 'Dashboard', path: '/staff', icon: <FaHome /> }
        ];

        if (position === 'Registrar') {
            groups.push({
                type: 'group',
                id: 'staff_academic',
                name: 'Academic & Student',
                icon: <FaUserGraduate />,
                children: [
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt /> },
                    { name: 'Student Records', path: '/staff/students', icon: <FaUserGraduate /> },
                    { name: 'Approve Registrations', path: '/staff/approvals', icon: <FaClipboardCheck /> },
                    { name: 'Document Verification', path: '/staff/document-verification', icon: <FaFileAlt /> },
                    { name: 'Exam Schedule', path: '/staff/exam-schedule', icon: <FaTasks /> },
                ]
            });
            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt /> },
                    { name: 'Request Transport', path: '/staff/transport-request', icon: <FaBus /> },
                ]
            });
            groups.push({
                type: 'group',
                id: 'staff_reports',
                name: 'Reports & Analytics',
                icon: <FaChartBar />,
                children: [
                    { name: 'University Reports', path: '/staff/reports', icon: <FaChartBar /> },
                    { name: 'Uni Statistics', path: '/staff/statistics', icon: <FaChartLine /> },
                ]
            });
            return groups;
        }

        if (position === 'Administrative Officer') {
            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Campus & Facilities',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt /> },
                    { name: 'Campus Facilities', path: '/staff/facilities', icon: <FaBuilding /> },
                    { name: 'Hostel Infrastructure', path: '/staff/hostel-infrastructure', icon: <FaBuilding /> },
                    { name: 'Hostel Allocation', path: '/staff/hostel-allocation', icon: <FaBed /> },
                    { name: 'Hostel Mess Menu', path: '/staff/hostel-mess-admin', icon: <FaUtensils /> },
                    { name: 'Request Transport', path: '/staff/transport-request', icon: <FaBus /> },
                ]
            });
            groups.push({
                type: 'group',
                id: 'staff_academic',
                name: 'Staff & Administration',
                icon: <FaUsers />,
                children: [
                    { name: 'Staff Management', path: '/staff/staff-mgmt', icon: <FaUsers /> },
                    { name: 'Leave Management', path: '/staff/leave', icon: <FaClock /> },
                    { name: 'Doc Verification', path: '/staff/verification', icon: <FaFileAlt /> },
                    { name: 'Circulars & Notices', path: '/staff/notices', icon: <FaBullhorn /> },
                    { name: 'Meeting Schedule', path: '/staff/meetings', icon: <FaCalendarAlt /> },
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt /> },
                ]
            });
            groups.push({
                type: 'group',
                id: 'staff_reports',
                name: 'Reports & Analytics',
                icon: <FaChartBar />,
                children: [
                    { name: 'Admin Reports', path: '/staff/admin-reports', icon: <FaChartBar /> },
                ]
            });
            return groups;
        }

        if (position === 'Examination Officer') {
            groups.push({
                type: 'group',
                id: 'staff_academic',
                name: 'Examination Management',
                icon: <FaTasks />,
                children: [
                    { name: 'Exam Schedule', path: '/staff/exam-schedule', icon: <FaTasks /> },
                    { name: 'Exam Timetable', path: '/staff/exam-timetable', icon: <FaCalendarAlt /> },
                    { name: 'Exam Halls', path: '/staff/exam-halls', icon: <FaBuilding /> },
                    { name: 'Internal Marks', path: '/staff/internal-marks', icon: <FaClipboardCheck /> },
                    { name: 'Results Mgmt', path: '/staff/results', icon: <FaGraduationCap /> },
                    { name: 'Publish Results', path: '/staff/publish', icon: <FaBullhorn /> },
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt /> },
                ]
            });
            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt /> },
                    { name: 'Request Transport', path: '/staff/transport-request', icon: <FaBus /> },
                ]
            });
            groups.push({
                type: 'group',
                id: 'staff_reports',
                name: 'Reports & Analytics',
                icon: <FaChartBar />,
                children: [
                    { name: 'Exam Reports', path: '/staff/exam-reports', icon: <FaChartBar /> },
                ]
            });
            return groups;
        }

        if (position === 'Finance Officer') {
            groups.push({
                type: 'group',
                id: 'staff_finance',
                name: 'Finance & Fee Management',
                icon: <FaCreditCard />,
                children: [
                    { name: 'Student Fees', path: '/staff/fees', icon: <FaCreditCard /> },
                    { name: 'Fee Structure', path: '/staff/fee-structures', icon: <FaCog /> },
                    { name: 'Fee Tracking', path: '/staff/fee-tracking', icon: <FaHistory /> },
                    { name: 'Payment Management', path: '/staff/payments', icon: <FaMoneyBillWave /> },
                    { name: 'Generate Receipts', path: '/staff/receipts', icon: <FaReceipt /> },
                    { name: 'Fee Alerts', path: '/staff/fee-alerts', icon: <FaBullhorn /> },
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt /> },
                ]
            });
            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt /> },
                    { name: 'Request Transport', path: '/staff/transport-request', icon: <FaBus /> },
                ]
            });
            groups.push({
                type: 'group',
                id: 'staff_reports',
                name: 'Reports & Analytics',
                icon: <FaChartBar />,
                children: [
                    { name: 'Financial Reports', path: '/staff/finance-reports', icon: <FaChartBar /> },
                ]
            });
            return groups;
        }

        if (position === 'Placement Officer') {
            groups.push({
                type: 'group',
                id: 'staff_placement',
                name: 'Placement & Recruitment',
                icon: <FaHandshake />,
                children: [
                    { name: 'Recruitment', path: '/staff/recruitment', icon: <FaBuilding /> },
                    { name: 'Internships', path: '/staff/internships', icon: <FaUserGraduate /> },
                    { name: 'Company Visit Scheduling', path: '/staff/company-comms', icon: <FaHandshake /> },
                    { name: 'Placement Drive Schedule', path: '/staff/placement-schedule', icon: <FaCalendarAlt /> },
                    { name: 'Eligibility', path: '/staff/eligibility', icon: <FaClipboardCheck /> },
                    { name: 'Resume Database', path: '/staff/resumes', icon: <FaDatabase /> },
                    { name: 'Announcements', path: '/staff/placement-news', icon: <FaBullhorn /> },
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt /> },
                ]
            });
            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt /> },
                ]
            });
            groups.push({
                type: 'group',
                id: 'staff_reports',
                name: 'Reports & Analytics',
                icon: <FaChartBar />,
                children: [
                    { name: 'Statistics', path: '/staff/placement-stats', icon: <FaChartLine /> },
                ]
            });
            return groups;
        }

        if (position === 'Transport Manager') {
            groups.push({
                type: 'group',
                id: 'staff_transport_ops',
                name: 'Transport Operations',
                icon: <FaBus />,
                children: [
                    { name: 'Bus Routes', path: '/staff/bus-routes', icon: <FaMapMarkedAlt /> },
                    { name: 'Vehicle Fleet', path: '/staff/vehicles', icon: <FaBus /> },
                    { name: 'Drivers Management', path: '/staff/drivers', icon: <FaIdCard /> },
                    { name: 'Bus Schedule', path: '/staff/bus-schedule', icon: <FaClock /> },
                    { name: 'Transport Registration', path: '/staff/bus-reg', icon: <FaClipboardCheck /> },
                    { name: 'Maintenance', path: '/staff/bus-maintenance', icon: <FaTools /> },
                    { name: 'Announcements', path: '/staff/bus-news', icon: <FaBullhorn /> },
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt /> },
                    { name: 'Company Transport', path: '/staff/company-transport', icon: <FaHandshake /> },
                ]
            });
            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt /> },
                    { name: 'Request Transport', path: '/staff/transport-request', icon: <FaBus /> },
                ]
            });
            return groups;
        }

        // For other staff positions (Security, Hostel Warden, Librarian, etc.)
        const flatItems = getStaffMenu();
        const nonDashboard = flatItems.filter(i => i.path !== '/staff');
        groups.push({
            type: 'group',
            id: 'staff_campus',
            name: `${position || 'Staff'} Services`,
            icon: <FaBuilding />,
            children: nonDashboard
        });
        return groups;
    };

    const getFacultyGroups = () => {
        const position = user?.facultyPosition || 'Faculty Member';
        const isLeadership = position === 'HOD' || position === 'Dean';
        const features = getFacultyFeatures(position);

        const groups = [
            // ── Standalone: Dashboard ──
            { type: 'link', name: 'Dashboard', path: '/faculty', icon: <FaHome /> }
        ];

        // ── Group 1: Academics / Department Management ──
        const academicChildren = features.map(f => ({
            name: f.name,
            path: f.path,
            icon: f.icon
        }));

        // Retain Academic Calendar (if not already included in features)
        if (!academicChildren.some(c => c.path === '/faculty/calendar')) {
            academicChildren.push({ name: 'Academic Calendar', path: '/faculty/calendar', icon: <FaCalendarAlt /> });
        }

        if (academicChildren.length > 0) {
            groups.push({
                type: 'group',
                id: 'faculty_academics',
                name: isLeadership ? 'Department Management' : 'Academics',
                icon: <FaBookOpen />,
                children: academicChildren
            });
        }

        // ── Group 2: Campus & Services ──
        // (Retaining all authorized campus/services items: Campus Map, Request Transport, Library)
        groups.push({
            type: 'group',
            id: 'faculty_campus',
            name: 'Campus & Services',
            icon: <FaBuilding />,
            children: [
                { name: 'Campus Map', path: '/faculty/map', icon: <FaMapMarkedAlt /> },
                { name: 'Request Transport', path: '/faculty/transport-request', icon: <FaBus /> },
                { name: 'Library', path: '/faculty/library', icon: <FaBookOpen /> }
            ]
        });

        return groups;
    };

    // Build Academic Admin menu based on their permissions
    const getAcademicAdminMenu = () => {
        const perms = user?.permissions || [];
        const menu = [{ name: 'Dashboard', path: '/admin', icon: <FaHome /> }];

        if (perms.includes('Student Records Management')) {
            menu.push({ name: 'User Management', path: '/admin/users', icon: <FaUsers /> });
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

    const getAdminGroups = () => {
        const adminRole = user?.adminRole;
        const perms = user?.permissions || [];
        const isSuperAdmin = !adminRole || adminRole === 'Super Admin';

        const groups = [
            // ── Standalone: Dashboard ──
            { type: 'link', name: 'Dashboard', path: '/admin', icon: <FaHome /> }
        ];

        // ── Group 1: Administration ──
        const adminChildren = [];
        if (isSuperAdmin || adminRole === 'Department Admin' || adminRole === 'System Admin' || perms.includes('User Management Access') || perms.includes('Student Records Management')) {
            adminChildren.push({ name: 'User Management', path: '/admin/users', icon: <FaUsers /> });
        }
        if (isSuperAdmin) {
            adminChildren.push({ name: 'Staff Verification', path: '/admin/staff-verification', icon: <FaClipboardCheck /> });
            adminChildren.push({ name: 'Document Requirements', path: '/admin/document-requirements', icon: <FaFileAlt /> });
        }
        if (adminChildren.length > 0) {
            groups.push({
                type: 'group',
                id: 'admin_administration',
                name: 'Administration',
                icon: <FaUsers />,
                children: adminChildren
            });
        }

        // ── Group 2: Academics ──
        const academicChildren = [];
        if (isSuperAdmin || perms.includes('Timetable Management')) {
            academicChildren.push({ name: 'Timetable', path: '/admin/timetable', icon: <FaClock /> });
        }
        if (isSuperAdmin || perms.includes('Academic Calendar Management')) {
            academicChildren.push({ name: 'Academic Calendar', path: '/admin/academic-calendar', icon: <FaCalendarAlt /> });
        }
        if (isSuperAdmin || perms.includes('Subject Master Management')) {
            academicChildren.push({ name: 'Subject Master', path: '/admin/subject-master', icon: <FaBookOpen /> });
        }
        if (academicChildren.length > 0) {
            groups.push({
                type: 'group',
                id: 'admin_academics',
                name: 'Academics',
                icon: <FaBookOpen />,
                children: academicChildren
            });
        }

        // ── Group 3: Campus & Facilities ──
        const campusChildren = [];
        if (isSuperAdmin || adminRole === 'Department Admin' || adminRole === 'System Admin') {
            campusChildren.push({ name: 'Campus Map', path: '/admin/map', icon: <FaMapMarkedAlt /> });
        }
        if (isSuperAdmin) {
            campusChildren.push({ name: 'Campus Facilities', path: '/admin/facilities', icon: <FaBuilding /> });
        }
        if (campusChildren.length > 0) {
            groups.push({
                type: 'group',
                id: 'admin_campus',
                name: 'Campus & Facilities',
                icon: <FaBuilding />,
                children: campusChildren
            });
        }

        // ── Group 4: System ──
        const systemChildren = [];
        if (isSuperAdmin || adminRole === 'System Admin' || perms.includes('System Configuration Access')) {
            systemChildren.push({ name: 'System Configuration', path: '/admin/system-configuration', icon: <FaCog /> });
        }
        if (isSuperAdmin || perms.includes('System Configuration Access')) {
            systemChildren.push({ name: 'AI Management', path: '/admin/ai-management', icon: <FaRobot /> });
        }
        if (isSuperAdmin || adminRole === 'System Admin' || perms.includes('Database Management Access')) {
            systemChildren.push({ name: 'Database Management', path: '/admin/database-management', icon: <FaDatabase /> });
        }
        if (systemChildren.length > 0) {
            groups.push({
                type: 'group',
                id: 'admin_system',
                name: 'System',
                icon: <FaCog />,
                children: systemChildren
            });
        }

        // ── Group 5: Operations ──
        const opsChildren = [];
        if (isSuperAdmin) {
            opsChildren.push({ name: 'Student Complaints', path: '/admin/complaints', icon: <FaExclamationCircle /> });
            opsChildren.push({ name: 'Notifications', path: '/admin/notifications', icon: <FaBullhorn /> });
        }
        if (opsChildren.length > 0) {
            groups.push({
                type: 'group',
                id: 'admin_operations',
                name: 'Operations',
                icon: <FaTasks />,
                children: opsChildren
            });
        }

        return groups;
    };

    const isGroupedRole = role === 'student' || role === 'admin' || role === 'faculty' || role === 'staff';
    const { standaloneLinks, groups } = useMemo(() => getAuthorizedNavigation(user, role), [user, role]);
    const groupedItems = [
        ...standaloneLinks.filter(l => l.path === '/student' || l.path === '/staff' || l.path === '/faculty' || l.path === '/admin'),
        ...groups,
        ...standaloneLinks.filter(l => l.path !== '/student' && l.path !== '/staff' && l.path !== '/faculty' && l.path !== '/admin')
    ];

    const currentMenu = useMemo(() => {
        if (isGroupedRole) return [];
        if (role === 'staff') return getStaffMenu();
        return [];
    }, [isGroupedRole, role, user]);

    // ── Render ────────────────────────────────────────────────────────────
    return (
        <div className="w-64 h-screen bg-white shadow-lg fixed left-0 top-0 flex flex-col z-30">
            {/* Logo */}
            <div className="p-6 border-b flex items-center justify-center shrink-0">
                <h1 className="text-2xl font-bold text-primary">UniHub</h1>
            </div>

            <nav className="flex-1 p-3 overflow-y-auto">
                {isGroupedRole ? (
                    // ── Grouped Navigation (Student & Admin) ───────────────────
                    <div className="space-y-0.5">
                        {groupedItems.map((item) => {
                            // ── Standalone link (Dashboard, Document Verification) ──
                            if (item.type === 'link' || (!item.type && !item.children)) {
                                const active = isChildActive(item.path);
                                return (
                                    <Link
                                        key={item.path}
                                        to={item.path}
                                        className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-colors text-sm font-medium ${
                                            active
                                                ? 'bg-primary text-white font-semibold shadow-xs'
                                                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                                        }`}
                                    >
                                        <span className="text-base shrink-0">{item.icon}</span>
                                        <span className="truncate">{item.name}</span>
                                    </Link>
                                );
                            }

                            // ── Collapsible group ───────────────────────────
                            if (item.type === 'group') {
                                const isExpanded = expandedGroups.has(item.id);
                                const groupHasActive = item.children.some(c => isChildActive(c.path));

                                return (
                                    <div key={item.id} className="pt-1">
                                        {/* Group header — accessible toggle */}
                                        <button
                                            type="button"
                                            title={item.name}
                                            aria-expanded={isExpanded}
                                            aria-controls={`nav-group-${item.id}`}
                                            onClick={() => toggleGroup(item.id)}
                                            className={`flex items-center justify-between w-full px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-colors cursor-pointer ${
                                                groupHasActive
                                                    ? 'text-blue-700 bg-blue-50/80 hover:bg-blue-100'
                                                    : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                                            }`}
                                        >
                                            <span className="flex items-center gap-2.5 min-w-0">
                                                <span className={`text-sm shrink-0 ${groupHasActive ? 'text-blue-600' : 'text-gray-400'}`}>
                                                    {item.icon}
                                                </span>
                                                <span className="truncate" title={item.name}>{item.name}</span>
                                            </span>
                                            <span
                                                className={`shrink-0 ml-1 transition-transform duration-200 text-gray-400 ${
                                                    isExpanded ? 'rotate-90 text-gray-600' : ''
                                                }`}
                                            >
                                                <FaChevronRight size={9} />
                                            </span>
                                        </button>

                                        {/* Children — shown when expanded */}
                                        {isExpanded && (
                                            <div
                                                id={`nav-group-${item.id}`}
                                                className="mt-0.5 mb-1 space-y-0.5"
                                            >
                                                {item.children.map((child) => {
                                                    const childActive = isChildActive(child.path);
                                                    return (
                                                        <Link
                                                            key={child.path}
                                                            to={child.path}
                                                            className={`flex items-center gap-2.5 pl-8 pr-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                                                                childActive
                                                                    ? 'bg-primary text-white font-semibold shadow-xs'
                                                                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                                                            }`}
                                                        >
                                                            <span className={`text-base shrink-0 ${childActive ? 'text-white' : 'text-gray-400'}`}>
                                                                {child.icon}
                                                            </span>
                                                            <span className="truncate">{child.name}</span>
                                                        </Link>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                );
                            }

                            return null;
                        })}
                    </div>
                ) : (
                    // ── Flat navigation for faculty / staff (compact ERP design) ──
                    <div className="space-y-0.5">
                        {currentMenu.map((item) => (
                            <Link
                                key={item.path}
                                to={item.path}
                                className={`flex items-center space-x-2.5 px-3 py-2 rounded-lg transition-colors text-sm font-medium ${isActive(item.path)}`}
                            >
                                <span className="text-base shrink-0">{item.icon}</span>
                                <span className="truncate">{item.name}</span>
                            </Link>
                        ))}
                    </div>
                )}
            </nav>
        </div>
    );
};

export default Sidebar;
