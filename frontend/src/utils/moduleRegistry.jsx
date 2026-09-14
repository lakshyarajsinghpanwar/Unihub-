import {
    FaHome, FaUserGraduate, FaUsers, FaBuilding, FaBook, FaCalendarAlt,
    FaClipboardCheck, FaChartBar, FaFileAlt, FaHandshake, FaBullhorn,
    FaMapMarkedAlt, FaTasks, FaClock, FaUniversity, FaBookOpen, FaUndo,
    FaSearch, FaDesktop, FaKey, FaChartLine, FaCog, FaDatabase, FaHistory,
    FaBed, FaSignInAlt, FaDoorOpen, FaUtensils, FaUserSecret, FaCreditCard,
    FaReceipt, FaGraduationCap, FaWallet, FaBus, FaIdCard, FaTools,
    FaShieldAlt, FaBoxOpen, FaExclamationCircle, FaMoneyBillWave,
    FaUserCheck, FaClipboardList, FaCommentDots, FaRobot, FaAward,
    FaChalkboardTeacher, FaUserTie, FaFlask, FaProjectDiagram,
    FaCalendarCheck, FaGavel, FaPoll, FaUserFriends
} from 'react-icons/fa';

import { FACULTY_MASTER_FEATURES, FACULTY_POSITION_MAP } from '../constants/facultyPositionFeatures';

/**
 * Central module and permission registry for UniHub.
 * Single source of truth for both Left Sidebar navigation and Dashboard cards.
 */
export const getAuthorizedNavigation = (user, role) => {
    // ══════════════════════════════════════════════════════════════════════════
    // 1. STAFF (NON-TEACHING)
    // ══════════════════════════════════════════════════════════════════════════
    if (role === 'staff') {
        const position = user?.staffPosition;
        const dashboardLink = { type: 'link', name: 'Dashboard', path: '/staff', icon: <FaHome />, description: 'Operational dashboard overview' };
        const standaloneLinks = [dashboardLink];
        const groups = [];

        if (position === 'Registrar') {
            groups.push({
                type: 'group',
                id: 'staff_academic',
                name: 'Academic & Student',
                icon: <FaUserGraduate />,
                children: [
                    {
                        name: 'Academic Calendar',
                        path: '/staff/calendar',
                        icon: <FaCalendarAlt />,
                        description: 'Plan and manage semester schedules'
                    },
                    {
                        name: 'Student Records',
                        path: '/staff/students',
                        icon: <FaUserGraduate />,
                        description: 'Student registry and official records'
                    },
                    {
                        name: 'Approve Registrations',
                        path: '/staff/approvals',
                        icon: <FaClipboardCheck />,
                        description: 'Review and approve student registrations'
                    },
                    {
                        name: 'Document Verification',
                        path: '/staff/document-verification',
                        icon: <FaFileAlt />,
                        description: 'Verify student academic documents'
                    },
                    {
                        name: 'Exam Schedule',
                        path: '/staff/exam-schedule',
                        icon: <FaTasks />,
                        description: 'Manage university examination schedules'
                    },
                ]
            });

            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    {
                        name: 'Campus Map',
                        path: '/staff/map',
                        icon: <FaMapMarkedAlt />,
                        description: 'Interactive campus navigation'
                    },
                    {
                        name: 'Request Transport',
                        path: '/staff/transport-request',
                        icon: <FaBus />,
                        description: 'Request university transportation'
                    },
                ]
            });

            groups.push({
                type: 'group',
                id: 'staff_reports',
                name: 'Reports & Analytics',
                icon: <FaChartBar />,
                children: [
                    {
                        name: 'University Reports',
                        path: '/staff/reports',
                        icon: <FaChartBar />,
                        description: 'Institution-level reports and exports'
                    },
                    {
                        name: 'Uni Statistics',
                        path: '/staff/statistics',
                        icon: <FaChartLine />,
                        description: 'High-level university analytics'
                    },
                ]
            });
        } else if (position === 'Administrative Officer') {
            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Campus & Facilities',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt />, description: 'Interactive campus layout and navigation' },
                    { name: 'Campus Facilities', path: '/staff/facilities', icon: <FaBuilding />, description: 'Manage physical campus facilities and rooms' },
                    { name: 'Hostel Infrastructure', path: '/staff/hostel-infrastructure', icon: <FaBuilding />, description: 'Hostel blocks, wings, and facility oversight' },
                    { name: 'Hostel Allocation', path: '/staff/hostel-allocation', icon: <FaBed />, description: 'Student hostel room and bed allocation' },
                    { name: 'Hostel Mess Menu', path: '/staff/hostel-mess-admin', icon: <FaUtensils />, description: 'Campus dining plans and mess schedules' },
                    { name: 'Request Transport', path: '/staff/transport-request', icon: <FaBus />, description: 'Request campus transportation services' },
                ]
            });

            groups.push({
                type: 'group',
                id: 'staff_academic',
                name: 'Staff & Administration',
                icon: <FaUsers />,
                children: [
                    { name: 'Staff Management', path: '/staff/staff-mgmt', icon: <FaUsers />, description: 'Staff directory and designation assignments' },
                    { name: 'Leave Management', path: '/staff/leave', icon: <FaClock />, description: 'Staff leave applications and approvals' },
                    { name: 'Doc Verification', path: '/staff/verification', icon: <FaFileAlt />, description: 'Verify non-teaching employee documentation' },
                    { name: 'Circulars & Notices', path: '/staff/notices', icon: <FaBullhorn />, description: 'Official institutional circulars and broadcasts' },
                    { name: 'Meeting Schedule', path: '/staff/meetings', icon: <FaCalendarAlt />, description: 'Institutional meetings and board conferences' },
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt />, description: 'University term schedules and holiday calendar' },
                ]
            });

            groups.push({
                type: 'group',
                id: 'staff_reports',
                name: 'Reports & Analytics',
                icon: <FaChartBar />,
                children: [
                    { name: 'Admin Reports', path: '/staff/admin-reports', icon: <FaChartBar />, description: 'Administrative staff analytics and logs' },
                ]
            });
        } else if (position === 'Examination Officer') {
            groups.push({
                type: 'group',
                id: 'staff_academic',
                name: 'Examination Management',
                icon: <FaTasks />,
                children: [
                    { name: 'Exam Schedule', path: '/staff/exam-schedule', icon: <FaTasks />, description: 'Schedule and manage semester examinations' },
                    { name: 'Exam Timetable', path: '/staff/exam-timetable', icon: <FaCalendarAlt />, description: 'Build and publish examination timetables' },
                    { name: 'Exam Halls', path: '/staff/exam-halls', icon: <FaBuilding />, description: 'Seating capacity and hall allocation' },
                    { name: 'Internal Marks', path: '/staff/internal-marks', icon: <FaClipboardCheck />, description: 'Continuous evaluation and internal assessment' },
                    { name: 'Results Mgmt', path: '/staff/results', icon: <FaGraduationCap />, description: 'Grade processing and GPA tabulation' },
                    { name: 'Publish Results', path: '/staff/publish', icon: <FaBullhorn />, description: 'Official transcript and score publication' },
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt />, description: 'Academic and examination term milestones' },
                ]
            });

            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt />, description: 'Campus layout and examination hall locations' },
                    { name: 'Request Transport', path: '/staff/transport-request', icon: <FaBus />, description: 'Request official examination transport' },
                ]
            });

            groups.push({
                type: 'group',
                id: 'staff_reports',
                name: 'Reports & Analytics',
                icon: <FaChartBar />,
                children: [
                    { name: 'Exam Reports', path: '/staff/exam-reports', icon: <FaChartBar />, description: 'Performance analysis and grade distribution' },
                ]
            });
        } else if (position === 'Finance Officer') {
            groups.push({
                type: 'group',
                id: 'staff_finance',
                name: 'Finance & Fee Management',
                icon: <FaCreditCard />,
                children: [
                    { name: 'Student Fees', path: '/staff/fees', icon: <FaCreditCard />, description: 'Student fee dues, balances, and records' },
                    { name: 'Fee Structure', path: '/staff/fee-structures', icon: <FaCog />, description: 'Tuition fee breakdown by program and semester' },
                    { name: 'Fee Tracking', path: '/staff/fee-tracking', icon: <FaHistory />, description: 'Fee collection tracking and reconciliation' },
                    { name: 'Payment Management', path: '/staff/payments', icon: <FaMoneyBillWave />, description: 'Online and offline payment records' },
                    { name: 'Generate Receipts', path: '/staff/receipts', icon: <FaReceipt />, description: 'Issue official fee payment receipts' },
                    { name: 'Fee Alerts', path: '/staff/fee-alerts', icon: <FaBullhorn />, description: 'Send automated overdue fee notifications' },
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt />, description: 'Fee deadlines and semester timeline' },
                ]
            });

            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt />, description: 'Campus navigation and office locations' },
                    { name: 'Request Transport', path: '/staff/transport-request', icon: <FaBus />, description: 'Request university transport' },
                ]
            });

            groups.push({
                type: 'group',
                id: 'staff_reports',
                name: 'Reports & Analytics',
                icon: <FaChartBar />,
                children: [
                    { name: 'Financial Reports', path: '/staff/finance-reports', icon: <FaChartBar />, description: 'Revenue summaries and collection analytics' },
                ]
            });
        } else if (position === 'Placement Officer') {
            groups.push({
                type: 'group',
                id: 'staff_placement',
                name: 'Placement & Recruitment',
                icon: <FaHandshake />,
                children: [
                    { name: 'Recruitment', path: '/staff/recruitment', icon: <FaBuilding />, description: 'Recruiting company profiles and openings' },
                    { name: 'Internships', path: '/staff/internships', icon: <FaUserGraduate />, description: 'Student summer internships and projects' },
                    { name: 'Company Visit Scheduling', path: '/staff/company-comms', icon: <FaHandshake />, description: 'Coordinate on-campus recruiter visits' },
                    { name: 'Placement Drive Schedule', path: '/staff/placement-schedule', icon: <FaCalendarAlt />, description: 'Assessment, GD, and interview slots' },
                    { name: 'Eligibility', path: '/staff/eligibility', icon: <FaClipboardCheck />, description: 'Verify candidate criteria and shortlists' },
                    { name: 'Resume Database', path: '/staff/resumes', icon: <FaDatabase />, description: 'Search and filter student resumes' },
                    { name: 'Announcements', path: '/staff/placement-news', icon: <FaBullhorn />, description: 'Hiring news and drive alerts' },
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt />, description: 'Placement season dates and holidays' },
                ]
            });

            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt />, description: 'Interview venues and campus halls' },
                ]
            });

            groups.push({
                type: 'group',
                id: 'staff_reports',
                name: 'Reports & Analytics',
                icon: <FaChartBar />,
                children: [
                    { name: 'Statistics', path: '/staff/placement-stats', icon: <FaChartLine />, description: 'Placement percentage, CTC packages, and stats' },
                ]
            });
        } else if (position === 'Transport Manager') {
            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Transport Operations',
                icon: <FaBus />,
                children: [
                    { name: 'Bus Routes', path: '/staff/bus-routes', icon: <FaMapMarkedAlt />, description: 'Transit routes, pickup points, and timings' },
                    { name: 'Vehicle Fleet', path: '/staff/vehicles', icon: <FaBus />, description: 'Fleet status, maintenance, and vehicle records' },
                    { name: 'Drivers Mgmt', path: '/staff/drivers', icon: <FaIdCard />, description: 'Driver duties, rosters, and licenses' },
                    { name: 'Bus Schedule', path: '/staff/bus-schedule', icon: <FaClock />, description: 'Daily transit timetable and departure slots' },
                    { name: 'Transport Registration', path: '/staff/bus-reg', icon: <FaClipboardCheck />, description: 'Student and faculty bus pass registration' },
                    { name: 'Maintenance', path: '/staff/bus-maintenance', icon: <FaTools />, description: 'Fleet workshop service and inspection records' },
                    { name: 'Announcements', path: '/staff/bus-news', icon: <FaBullhorn />, description: 'Transit delays and route notifications' },
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt />, description: 'University term dates and operational days' },
                ]
            });

            groups.push({
                type: 'group',
                id: 'staff_campus_nav',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt />, description: 'Campus bus stops, gates, and parking' },
                ]
            });
        } else if (position === 'Security Officer') {
            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Campus Security',
                icon: <FaShieldAlt />,
                children: [
                    { name: 'Incident Reports', path: '/staff/incidents', icon: <FaFileAlt />, description: 'Security incidents and emergency reports' },
                    { name: 'Visitors Mgmt', path: '/staff/visitor-mgmt', icon: <FaUserSecret />, description: 'Campus visitor check-in and visitor passes' },
                    { name: 'Gate Logs', path: '/staff/gate-logs', icon: <FaSignInAlt />, description: 'Vehicle and pedestrian entry-exit logs' },
                    { name: 'Security Alerts', path: '/staff/alerts', icon: <FaShieldAlt />, description: 'Issue safety notices and emergency broadcasts' },
                    { name: 'Lost & Found', path: '/staff/lost-found', icon: <FaBoxOpen />, description: 'Reported item inventory and claim custody' },
                    { name: 'Safety Reports', path: '/staff/safety-reports', icon: <FaChartBar />, description: 'Campus safety compliance and hazard audits' },
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt />, description: 'Term dates and event security planning' },
                ]
            });

            groups.push({
                type: 'group',
                id: 'staff_campus_nav',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt />, description: 'CCTV points and campus patrol zones' },
                    { name: 'Request Transport', path: '/staff/transport-request', icon: <FaBus />, description: 'Request patrol vehicles and official transit' },
                ]
            });
        } else if (position === 'Hostel Warden') {
            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Hostel Management',
                icon: <FaBed />,
                children: [
                    { name: 'Hostel Students', path: '/staff/hostel-students', icon: <FaUsers />, description: 'Hostel student directory and room allocations' },
                    { name: 'Check-in/out', path: '/staff/hostel-status', icon: <FaSignInAlt />, description: 'Daily attendance, roll-call, and curfew check' },
                    { name: 'Room Availability', path: '/staff/hostel-avail', icon: <FaDoorOpen />, description: 'Hostel vacancy and room readiness' },
                    { name: 'Complaints', path: '/staff/hostel-complaints', icon: <FaExclamationCircle />, description: 'Maintenance and room grievance tickets' },
                    { name: 'Announcements', path: '/staff/hostel-news', icon: <FaBullhorn />, description: 'Hostel notices, guidelines, and alerts' },
                    { name: 'Mess Menu', path: '/staff/mess-menu', icon: <FaUtensils />, description: 'Weekly dining menu and nutritional plan' },
                    { name: 'Visitor Log', path: '/staff/visitors', icon: <FaUserSecret />, description: 'Hostel guest and parent visits' },
                    { name: 'Hostel Leave', path: '/staff/hostel-leaves', icon: <FaClock />, description: 'Student night-out and vacation leaves' },
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt />, description: 'Hostel vacation and semester opening' },
                ]
            });

            groups.push({
                type: 'group',
                id: 'staff_campus_nav',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt />, description: 'Hostel blocks and campus facilities' },
                    { name: 'Request Transport', path: '/staff/transport-request', icon: <FaBus />, description: 'Request campus transportation' },
                ]
            });
        } else if (position === 'Librarian') {
            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Library Management',
                icon: <FaBookOpen />,
                children: [
                    { name: 'Book Inventory', path: '/staff/library-inventory', icon: <FaBookOpen />, description: 'Manage books, digital catalog, and accessions' },
                    { name: 'Issue Books', path: '/staff/library-issue', icon: <FaHandshake />, description: 'Circulation desk book issuance' },
                    { name: 'Book Returns', path: '/staff/library-returns', icon: <FaUndo />, description: 'Check-in book returns and restock' },
                    { name: 'Fine Management', path: '/staff/library-fines', icon: <FaWallet />, description: 'Overdue fines and fee records' },
                    { name: 'Search Catalog', path: '/staff/library-catalog', icon: <FaSearch />, description: 'OPAC search across library holdings' },
                    { name: 'Book Reservations', path: '/staff/library-reservations', icon: <FaClipboardCheck />, description: 'Hold queue and reserved book collection' },
                    { name: 'Library Members', path: '/staff/library-members', icon: <FaUsers />, description: 'Student and faculty library member cards' },
                    { name: 'Library Reports', path: '/staff/library-reports', icon: <FaChartBar />, description: 'Circulation statistics and reading trends' },
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt />, description: 'Library working hours and term dates' },
                ]
            });

            groups.push({
                type: 'group',
                id: 'staff_campus_nav',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt />, description: 'Library building and reading halls' },
                    { name: 'Request Transport', path: '/staff/transport-request', icon: <FaBus />, description: 'Request campus transport for approved university activities' },
                ]
            });
        } else if (position === 'IT Administrator') {
            groups.push({
                type: 'group',
                id: 'staff_academic',
                name: 'System & Infrastructure',
                icon: <FaCog />,
                children: [
                    { name: 'Manage Users', path: '/staff/manage-users', icon: <FaUsers />, description: 'User account creation and credentials' },
                    { name: 'Reset Passwords', path: '/staff/reset-passwords', icon: <FaKey />, description: 'Password reset and security recovery' },
                    { name: 'Monitor Activity', path: '/staff/monitor', icon: <FaDesktop />, description: 'Server monitoring and active sessions' },
                    { name: 'Platform Settings', path: '/staff/settings', icon: <FaCog />, description: 'Platform configurations and system flags' },
                    { name: 'Data Backup', path: '/staff/backup', icon: <FaDatabase />, description: 'Database backup archives and restoration' },
                    { name: 'System Logs', path: '/staff/logs', icon: <FaHistory />, description: 'System error logs and audit trails' },
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt />, description: 'Academic schedule and maintenance windows' },
                ]
            });

            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt />, description: 'Data centers and IT network infrastructure' },
                    { name: 'Request Transport', path: '/staff/transport-request', icon: <FaBus />, description: 'Request campus transport services' },
                ]
            });
        } else {
            // Generic staff fallback
            groups.push({
                type: 'group',
                id: 'staff_campus',
                name: 'General Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/staff/map', icon: <FaMapMarkedAlt />, description: 'Campus navigation and landmarks' },
                    { name: 'Academic Calendar', path: '/staff/calendar', icon: <FaCalendarAlt />, description: 'University calendar and milestones' },
                    { name: 'Request Transport', path: '/staff/transport-request', icon: <FaBus />, description: 'Request campus transit' },
                ]
            });
        }

        const allModules = groups.flatMap(g => g.children);
        return { dashboardLink, standaloneLinks, groups, allModules };
    }

    // ══════════════════════════════════════════════════════════════════════════
    // 2. FACULTY (TEACHING STAFF)
    // ══════════════════════════════════════════════════════════════════════════
    if (role === 'faculty') {
        const position = user?.facultyPosition || 'Faculty Member';
        const isLeadership = position === 'HOD' || position === 'Dean';
        const featureKeys = FACULTY_POSITION_MAP[position] || [];
        const rawFeatures = featureKeys.map(k => FACULTY_MASTER_FEATURES[k]).filter(Boolean);

        const dashboardLink = { type: 'link', name: 'Dashboard', path: '/faculty', icon: <FaHome />, description: 'Faculty teaching and departmental overview' };
        const standaloneLinks = [dashboardLink];

        const academicChildren = rawFeatures.map(f => ({
            name: f.name,
            path: f.path,
            icon: f.icon,
            description: f.description || `Access ${f.name.toLowerCase()}`
        }));

        if (!academicChildren.some(c => c.path === '/faculty/calendar')) {
            academicChildren.push({
                name: 'Academic Calendar',
                path: '/faculty/calendar',
                icon: <FaCalendarAlt />,
                description: 'Official university academic calendar and term schedule'
            });
        }

        const groups = [
            {
                type: 'group',
                id: 'faculty_academics',
                name: isLeadership ? 'Department Management' : 'Academics',
                icon: <FaBookOpen />,
                children: academicChildren
            },
            {
                type: 'group',
                id: 'faculty_campus',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/faculty/map', icon: <FaMapMarkedAlt />, description: 'Interactive campus map and building navigation' },
                    { name: 'Request Transport', path: '/faculty/transport-request', icon: <FaBus />, description: 'Request university transit services' },
                    { name: 'Library', path: '/faculty/library', icon: <FaBookOpen />, description: 'University library catalog and digital resources' },
                ]
            }
        ];

        const allModules = groups.flatMap(g => g.children);
        return { dashboardLink, standaloneLinks, groups, allModules };
    }

    // ══════════════════════════════════════════════════════════════════════════
    // 3. STUDENT
    // ══════════════════════════════════════════════════════════════════════════
    if (role === 'student') {
        const dashboardLink = { type: 'link', name: 'Dashboard', path: '/student', icon: <FaHome />, description: 'Student academic performance and schedule' };
        const docVerificationLink = { type: 'link', name: 'Document Verification', path: '/student/documents', icon: <FaFileAlt />, description: 'Upload and verify student certificates' };
        const standaloneLinks = [dashboardLink, docVerificationLink];

        const groups = [
            {
                type: 'group',
                id: 'academics',
                name: 'Academics',
                icon: <FaBookOpen />,
                children: [
                    { name: 'Academics', path: '/student/academics', icon: <FaBookOpen />, description: 'Course materials, syllabus, and study notes' },
                    { name: 'Attendance', path: '/student/attendance', icon: <FaUserCheck />, description: 'Track lecture and lab attendance records' },
                    { name: 'Timetable', path: '/student/timetable', icon: <FaClock />, description: 'Weekly class schedule and classroom slots' },
                    { name: 'Academic Calendar', path: '/student/calendar', icon: <FaCalendarAlt />, description: 'University term calendar and holidays' },
                    { name: 'Exams', path: '/student/exams', icon: <FaClipboardList />, description: 'Exam dates, seat allocation, and hall tickets' },
                    { name: 'Results', path: '/student/results', icon: <FaAward />, description: 'Semester grades, GPA, and official transcripts' },
                    { name: 'Assignments', path: '/student/coursework', icon: <FaTasks />, description: 'Submit and view graded coursework' },
                ]
            },
            {
                type: 'group',
                id: 'campus',
                name: 'Campus & Services',
                icon: <FaBuilding />,
                children: [
                    { name: 'Campus Map', path: '/student/map', icon: <FaMapMarkedAlt />, description: 'Interactive campus map and classroom navigation' },
                    { name: 'Transport', path: '/student/transport', icon: <FaBus />, description: 'Campus bus routes, passes, and timings' },
                    ...(user?.isHostelite ? [
                        { name: 'Hostel', path: '/student/hostel', icon: <FaBed />, description: 'Hostel room, mess meals, and outpass requests' }
                    ] : []),
                    { name: 'Library', path: '/student/library', icon: <FaBookOpen />, description: 'Search book catalog and check loan status' },
                ]
            },
            {
                type: 'group',
                id: 'finance',
                name: 'Finance',
                icon: <FaCreditCard />,
                children: [
                    { name: 'My Fees', path: '/student/fees', icon: <FaCreditCard />, description: 'Tuition dues, payment receipts, and fee breakdown' },
                ]
            },
            {
                type: 'group',
                id: 'services',
                name: 'Student Services',
                icon: <FaGraduationCap />,
                children: [
                    { name: 'Placement', path: '/student/placement', icon: <FaAward />, description: 'Placement drives, job postings, and internships' },
                    { name: 'Complaints', path: '/student/complaints', icon: <FaExclamationCircle />, description: 'Register and track campus grievances' },
                    { name: 'Feedback', path: '/student/feedback', icon: <FaCommentDots />, description: 'Submit feedback for faculty and academic courses' },
                ]
            }
        ];

        // Include Document Verification in allModules so it has a dashboard card too!
        const allModules = [...groups.flatMap(g => g.children), docVerificationLink];
        return { dashboardLink, standaloneLinks, groups, allModules };
    }

    // ══════════════════════════════════════════════════════════════════════════
    // 4. ADMIN & SUPER ADMIN
    // ══════════════════════════════════════════════════════════════════════════
    if (role === 'admin') {
        const adminRole = user?.adminRole;
        const perms = user?.permissions || [];
        const isSuperAdmin = !adminRole || adminRole === 'Super Admin';

        const dashboardLink = { type: 'link', name: 'Dashboard', path: '/admin', icon: <FaHome />, description: 'University governance and system administration' };
        const standaloneLinks = [dashboardLink];
        const groups = [];

        // Group 1: Administration
        const adminChildren = [];
        if (isSuperAdmin || adminRole === 'Department Admin' || adminRole === 'System Admin' || perms.includes('User Management Access') || perms.includes('Student Records Management')) {
            adminChildren.push({ name: 'User Management', path: '/admin/users', icon: <FaUsers />, description: 'Directory of university users and account settings' });
        }
        if (isSuperAdmin) {
            adminChildren.push({ name: 'Staff Verification', path: '/admin/staff-verification', icon: <FaClipboardCheck />, description: 'Certify and review staff credential submissions' });
            adminChildren.push({ name: 'Document Requirements', path: '/admin/document-requirements', icon: <FaFileAlt />, description: 'Configure student document verification criteria' });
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

        // Group 2: Academics
        const academicChildren = [];
        if (isSuperAdmin || perms.includes('Timetable Management')) {
            academicChildren.push({ name: 'Timetable', path: '/admin/timetable', icon: <FaClock />, description: 'Master timetable builder and period configuration' });
        }
        if (isSuperAdmin || perms.includes('Academic Calendar Management')) {
            academicChildren.push({ name: 'Academic Calendar', path: '/admin/academic-calendar', icon: <FaCalendarAlt />, description: 'University term schedules and milestone planning' });
        }
        if (isSuperAdmin || perms.includes('Subject Master Management')) {
            academicChildren.push({ name: 'Subject Master', path: '/admin/subject-master', icon: <FaBookOpen />, description: 'Curriculum course subjects and credit allocations' });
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

        // Group 3: Campus & Facilities
        const campusChildren = [];
        if (isSuperAdmin || adminRole === 'Department Admin' || adminRole === 'System Admin') {
            campusChildren.push({ name: 'Campus Map', path: '/admin/map', icon: <FaMapMarkedAlt />, description: 'Interactive campus map editor and building layout' });
        }
        if (isSuperAdmin) {
            campusChildren.push({ name: 'Campus Facilities', path: '/admin/facilities', icon: <FaBuilding />, description: 'Campus physical spaces and facility registers' });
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

        // Group 4: System
        const systemChildren = [];
        if (isSuperAdmin || adminRole === 'System Admin' || perms.includes('System Configuration Access')) {
            systemChildren.push({ name: 'System Configuration', path: '/admin/system-configuration', icon: <FaCog />, description: 'Global platform settings and institutional flags' });
        }
        if (isSuperAdmin || perms.includes('System Configuration Access')) {
            systemChildren.push({ name: 'AI Management', path: '/admin/ai-management', icon: <FaRobot />, description: 'AI assistants, prompt tuning, and LLM controls' });
        }
        if (isSuperAdmin || adminRole === 'System Admin' || perms.includes('Database Management Access')) {
            systemChildren.push({ name: 'Database Management', path: '/admin/database-management', icon: <FaDatabase />, description: 'Database health, backups, and data maintenance' });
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

        // Group 5: Operations
        const opsChildren = [];
        if (isSuperAdmin) {
            opsChildren.push({ name: 'Student Complaints', path: '/admin/complaints', icon: <FaExclamationCircle />, description: 'Escalated student grievance tickets and resolution' });
            opsChildren.push({ name: 'Notifications', path: '/admin/notifications', icon: <FaBullhorn />, description: 'Global institutional notification broadcasts' });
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

        const allModules = groups.flatMap(g => g.children);
        return { dashboardLink, standaloneLinks, groups, allModules };
    }

    // Default empty fallback
    return {
        dashboardLink: { type: 'link', name: 'Dashboard', path: '/', icon: <FaHome />, description: 'Dashboard' },
        standaloneLinks: [],
        groups: [],
        allModules: []
    };
};
