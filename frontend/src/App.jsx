import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { NavigationProvider } from './context/NavigationContext';
import { NotificationProvider } from './context/NotificationContext';
import useAuth from './hooks/useAuth';
import Login from './pages/Login';
import Layout from './layouts/Layout';
import Sidebar from './components/Sidebar';
import ProtectedRoute from './components/ProtectedRoute';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Student Pages
import StudentDashboard from './pages/Dashboard/StudentDashboard';
import CampusMap from './pages/Map/CampusMap';
import ComplaintPortal from './pages/Complaints/ComplaintPortal';
import StudentAcademics from './pages/Academics/StudentAcademics';
import StudentAttendance from './pages/Academics/StudentAttendance';
import StudentFeedback from './pages/Academics/StudentFeedback';
import StudentCoursework from './pages/Academics/StudentCoursework';

// Faculty Pages
import FacultyDashboard from './pages/Dashboard/FacultyDashboard';
import FacultyClasses from './pages/Academics/FacultyClasses';
import FacultyAttendance from './pages/Academics/FacultyAttendance';
import FacultyAnnouncements from './pages/Dashboard/FacultyAnnouncements';
import FacultyModulePlaceholder from './pages/Dashboard/FacultyModulePlaceholder';
import DeptTimetable from './pages/Academics/DeptTimetable';
import TimetableGenerator from './pages/Academics/TimetableGenerator';
import DeanApproval from './pages/Academics/DeanApproval';
import FacultyTimetable from './pages/Academics/FacultyTimetable';
import FacultyFeedbackView from './pages/Academics/FacultyFeedbackView';
import FeedbackAnalytics from './pages/Academics/FeedbackAnalytics';
import StudentProgress from './pages/Academics/StudentProgress';
import AssignmentManagement from './pages/Academics/AssignmentManagement';
import FacultyList from './pages/Academics/FacultyList';
import FacultyWorkload from './pages/Academics/FacultyWorkload';
import StudentList from './pages/Academics/StudentList';
import CourseAllocation from './pages/Academics/CourseAllocation';
import AcademicReports from './pages/Academics/AcademicReports';

// Student Pages (timetable)
import StudentTimetable from './pages/Academics/StudentTimetable';

// Exam Schedule Pages
import StudentExamSchedule from './pages/Exams/StudentExamSchedule';
import FacultyExamSchedule from './pages/Exams/FacultyExamSchedule';
import StaffExamSchedule from './pages/Exams/StaffExamSchedule';
import ExamTimetable from './pages/Exams/ExamTimetable';
import ExamHalls from './pages/Exams/ExamHalls';
import InternalMarks from './pages/Exams/InternalMarks';
import ResultsManagement from './pages/Exams/ResultsManagement';
import PublishResults from './pages/Exams/PublishResults';
import ExamReports from './pages/Exams/ExamReports';
import StudentResults from './pages/Exams/StudentResults';
import ExamNotices from './pages/Exams/ExamNotices';

// Staff Pages
import StaffDashboard from './pages/Dashboard/StaffDashboard';

// Finance Officer Modules
import StudentFees from './pages/Finance/StudentFees';
import FeeStructureManagement from './pages/Finance/FeeStructureManagement';
import FeeTracking from './pages/Finance/FeeTracking';
import PaymentManagement from './pages/Finance/PaymentManagement';
import GenerateReceipts from './pages/Finance/GenerateReceipts';
import FinancialReports from './pages/Finance/FinancialReports';
import FeeAlerts from './pages/Finance/FeeAlerts';
import StudentFeesView from './pages/Finance/StudentFeesView';

// Registrar Pages
import RegistrarStudentRecords from './pages/Registrar/RegistrarStudentRecords';
import RegistrarApprovals from './pages/Registrar/RegistrarApprovals';
import RegistrarReports from './pages/Registrar/RegistrarReports';
import RegistrarStatistics from './pages/Registrar/RegistrarStatistics';
import RegistrarDocumentVerification from './pages/Registrar/RegistrarDocumentVerification';

// Student Registration & Documents
import StudentRegistration from './pages/Registrar/StudentRegistration';
import StudentDocumentVerification from './pages/Student/StudentDocumentVerification';
import StaffDocumentVerification from './pages/Admin/StaffDocumentVerification';
import DocumentRequirementsConfig from './pages/Admin/DocumentRequirementsConfig';

// Admin Pages
import AdminDashboard from './pages/Dashboard/AdminDashboard';
import UserManagement from './pages/Admin/UserManagement';
import UserRegistration from './pages/Admin/UserRegistration';
import GlobalNotifications from './pages/Admin/GlobalNotifications';
import ComplaintManagement from './pages/Admin/ComplaintManagement';

// Academic Admin Modules
import TimetableView from './pages/Admin/AcademicAdmin/TimetableView';
import AcademicCalendarAdmin from './pages/Admin/AcademicAdmin/AcademicCalendarAdmin';
import AcademicStructure from './pages/Admin/AcademicAdmin/AcademicStructure';

// System Admin Modules
import SystemConfiguration from './pages/Admin/SystemAdmin/SystemConfiguration';
import DatabaseManagement from './pages/Admin/SystemAdmin/DatabaseManagement';

// Campus Facilities / Location Master Module
import CampusFacilities from './pages/Facilities/CampusFacilities';
import AiManagement from './pages/Admin/AiManagement';

// Hostel Warden Modules
import HostelStudents from './pages/Hostel/HostelStudents';
import StudentDetails from './pages/Hostel/StudentDetails';
import CheckInOut from './pages/Hostel/CheckInOut';
import RoomAvailability from './pages/Hostel/RoomAvailability';
import HostelComplaints from './pages/Hostel/HostelComplaints';
import HostelAnnouncements from './pages/Hostel/HostelAnnouncements';
import MessMenu from './pages/Hostel/MessMenu';
import VisitorLog from './pages/Hostel/VisitorLog';
import HostelLeaves from './pages/Hostel/HostelLeaves';
import StudentHostel from './pages/Hostel/StudentHostel';

// Hostel Management (Administrative Officer)
import HostelInfrastructure from './pages/HostelAdmin/HostelInfrastructure';
import HostelAllocation from './pages/HostelAdmin/HostelAllocation';
import HostelMessMenu from './pages/HostelAdmin/HostelMessMenu';

// Administrative Officer Modules
import AOStaffManagement from './pages/AdmOfficer/StaffManagement';
import AOLeaveManagement from './pages/AdmOfficer/LeaveManagement';
import AODocumentVerification from './pages/AdmOfficer/DocumentVerification';
import AOCircularsNotices from './pages/AdmOfficer/CircularsNotices';
import AOMeetingSchedule from './pages/AdmOfficer/MeetingSchedule';
import AOAdminReports from './pages/AdmOfficer/AdminReports';

// Transport Module (Transport Manager + user self request)
import Vehicles from './pages/Transport/Vehicles';
import BusRoutes from './pages/Transport/BusRoutes';
import Drivers from './pages/Transport/Drivers';
import BusSchedule from './pages/Transport/BusSchedule';
import BusRegistration from './pages/Transport/BusRegistration';
import BusMaintenance from './pages/Transport/BusMaintenance';
import BusNews from './pages/Transport/BusNews';
import TransportRequest from './pages/Transport/TransportRequest';

// Placement Module (Placement Officer + student self-service + TM approval)
import PlacementRecruitment from './pages/Placement/Recruitment';
import PlacementInternships from './pages/Placement/Internships';
import CompanyVisitScheduling from './pages/Placement/CompanyVisitScheduling';
import PlacementDriveSchedule from './pages/Placement/PlacementDriveSchedule';
import PlacementEligibility from './pages/Placement/Eligibility';
import ResumeDatabase from './pages/Placement/ResumeDatabase';
import PlacementStatistics from './pages/Placement/PlacementStatistics';
import PlacementAnnouncements from './pages/Placement/PlacementAnnouncements';
import PlacementStudent from './pages/Placement/PlacementStudent';
import CompanyTransport from './pages/Placement/CompanyTransport';

// Smart Academic Calendar System
import StudentCalendar from './pages/Calendar/StudentCalendar';
import FacultyCalendarRouter from './pages/Calendar/FacultyCalendarRouter';
import StaffCalendarRouter from './pages/Calendar/StaffCalendarRouter';

// Library Module (Librarian + Student/Faculty self-service)
import BookInventory from './pages/Library/BookInventory';
import IssueBooks from './pages/Library/IssueBooks';
import BookReturns from './pages/Library/BookReturns';
import FineManagement from './pages/Library/FineManagement';
import SearchCatalog from './pages/Library/SearchCatalog';
import BookReservations from './pages/Library/BookReservations';
import LibraryMembers from './pages/Library/LibraryMembers';
import LibraryReports from './pages/Library/LibraryReports';
import SelfServiceLibrary from './pages/Library/SelfServiceLibrary';

// Security Officer Modules
import IncidentReports from './pages/Security/IncidentReports';
import VisitorManagement from './pages/Security/VisitorManagement';
import GateLogs from './pages/Security/GateLogs';
import SecurityAlerts from './pages/Security/SecurityAlerts';
import LostFound from './pages/Security/LostFound';
import SafetyReports from './pages/Security/SafetyReports';

// IT Administrator Modules
import ManageUsers from './pages/ITAdmin/ManageUsers';
import ResetPasswords from './pages/ITAdmin/ResetPasswords';
import MonitorActivity from './pages/ITAdmin/MonitorActivity';
import PlatformSettings from './pages/ITAdmin/PlatformSettings';
import DataBackup from './pages/ITAdmin/DataBackup';
import SystemLogs from './pages/ITAdmin/SystemLogs';

// Component to safely redirect authenticated users to their authorized dashboard
const AuthenticatedRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  if (user.role === 'faculty') return <Navigate to="/faculty" replace />;
  if (user.role === 'staff') return <Navigate to="/staff" replace />;
  return <Navigate to="/student" replace />;
};

// Component to handle profile deep-links without losing context
const ProfileRedirect = () => {
  const { user, loading } = useAuth();
  useEffect(() => {
    if (user) {
      window.dispatchEvent(new CustomEvent('unihub:open-profile'));
    }
  }, [user]);
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/admin/notifications?tab=requests" replace />;
  if (user.role === 'faculty') return <Navigate to="/faculty" replace />;
  if (user.role === 'staff') return <Navigate to="/staff" replace />;
  return <Navigate to="/student" replace />;
};

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <NavigationProvider>
          <NotificationProvider>
            <ToastContainer position="top-right" autoClose={3000} hideProgressBar={false} className="!z-[9999]" />
            <Routes>
            <Route path="/login" element={<Login />} />

            <Route path="/" element={<AuthenticatedRedirect />} />
            <Route path="/profile" element={<ProfileRedirect />} />

          {/* Student Routes */}
          <Route element={<ProtectedRoute allowedRoles={['student']} />}>
            <Route path="/student" element={<Layout role="student"><StudentDashboard /></Layout>} />
            <Route path="/student/attendance" element={<Layout role="student"><StudentAttendance /></Layout>} />
            <Route path="/student/map" element={<Layout role="student"><CampusMap /></Layout>} />
            <Route path="/student/complaints" element={<Layout role="student"><ComplaintPortal /></Layout>} />
            <Route path="/student/academics" element={<Layout role="student"><StudentAcademics /></Layout>} />
            <Route path="/student/timetable" element={<Layout role="student"><StudentTimetable /></Layout>} />
            <Route path="/student/feedback" element={<Layout role="student"><StudentFeedback /></Layout>} />
            <Route path="/student/coursework" element={<Layout role="student"><StudentCoursework /></Layout>} />
            <Route path="/student/calendar" element={<Layout role="student"><StudentCalendar /></Layout>} />
            <Route path="/student/exams" element={<Layout role="student"><StudentExamSchedule /></Layout>} />
            <Route path="/student/results" element={<Layout role="student"><StudentResults /></Layout>} />
            <Route path="/student/registration" element={<Layout role="student"><StudentRegistration /></Layout>} />
            <Route path="/student/documents" element={<Layout role="student"><StudentDocumentVerification /></Layout>} />
            <Route path="/student/document-verification" element={<Layout role="student"><StudentDocumentVerification /></Layout>} />
            <Route path="/student/doc-verification" element={<Layout role="student"><StudentDocumentVerification /></Layout>} />
            <Route path="/student/submit-documents" element={<Layout role="student"><StudentDocumentVerification /></Layout>} />
            <Route path="/student/campus-map" element={<Layout role="student"><CampusMap /></Layout>} />
            <Route path="/student/fees" element={<Layout role="student"><StudentFeesView /></Layout>} />
            <Route path="/student/transport" element={<Layout role="student"><TransportRequest /></Layout>} />
            <Route path="/student/placement" element={<Layout role="student"><PlacementStudent /></Layout>} />
            <Route path="/student/library" element={<Layout role="student"><SelfServiceLibrary /></Layout>} />
            <Route path="/student/hostel" element={<Layout role="student"><StudentHostel /></Layout>} />
            <Route path="/student/profile" element={<ProfileRedirect />} />
          </Route>

          {/* Faculty Routes */}
          <Route element={<ProtectedRoute allowedRoles={['faculty']} />}>
            <Route path="/faculty" element={<Layout role="faculty"><FacultyDashboard /></Layout>} />
            
            {/* Upload Materials */}
            <Route element={<ProtectedRoute allowedPositions={['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'HOD', 'Dean', 'Teaching Assistant', 'Lab Instructor']} />}>
              <Route path="/faculty/classes" element={<Layout role="faculty"><FacultyClasses /></Layout>} />
            </Route>

            {/* Attendance Management */}
            <Route element={<ProtectedRoute allowedPositions={['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor']} />}>
              <Route path="/faculty/attendance" element={<Layout role="faculty"><FacultyAttendance /></Layout>} />
            </Route>

            {/* Student List */}
            <Route element={<ProtectedRoute allowedPositions={['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor']} />}>
              <Route path="/faculty/students" element={<Layout role="faculty"><StudentList /></Layout>} />
            </Route>

            {/* Assignment Management */}
            <Route element={<ProtectedRoute allowedPositions={['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor']} />}>
              <Route path="/faculty/assignments" element={<Layout role="faculty"><AssignmentManagement /></Layout>} />
            </Route>

            {/* Broadcast Notifications */}
            <Route element={<ProtectedRoute allowedPositions={['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor', 'HOD', 'Dean']} />}>
              <Route path="/faculty/announcements" element={<Layout role="faculty"><FacultyAnnouncements /></Layout>} />
            </Route>

            {/* Student Progress */}
            <Route element={<ProtectedRoute allowedPositions={['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor', 'HOD', 'Dean']} />}>
              <Route path="/faculty/progress" element={<Layout role="faculty"><StudentProgress /></Layout>} />
            </Route>

            {/* Personal Timetable */}
            <Route element={<ProtectedRoute allowedPositions={['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor', 'HOD']} />}>
              <Route path="/faculty/my-timetable" element={<Layout role="faculty"><FacultyTimetable /></Layout>} />
            </Route>

            {/* Exam Schedule */}
            <Route element={<ProtectedRoute allowedPositions={['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor', 'HOD', 'Dean']} />}>
              <Route path="/faculty/exams" element={<Layout role="faculty"><FacultyExamSchedule /></Layout>} />
              <Route path="/faculty/exam-schedule" element={<Layout role="faculty"><FacultyExamSchedule /></Layout>} />
            </Route>

            {/* Academic Calendar */}
            <Route path="/faculty/calendar" element={<Layout role="faculty"><FacultyCalendarRouter /></Layout>} />

            {/* Library self-service */}
            <Route path="/faculty/library" element={<Layout role="faculty"><SelfServiceLibrary /></Layout>} />

            {/* Faculty Feedback */}
            <Route element={<ProtectedRoute allowedPositions={['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'HOD', 'Dean']} />}>
              <Route path="/faculty/feedback" element={<Layout role="faculty"><FacultyFeedbackView /></Layout>} />
            </Route>

            {/* HOD & Dean Shared Management Routes */}
            <Route element={<ProtectedRoute allowedPositions={['HOD', 'Dean']} />}>
              <Route path="/faculty/faculty-list" element={<Layout role="faculty"><FacultyList /></Layout>} />
              <Route path="/faculty/workload" element={<Layout role="faculty"><FacultyWorkload /></Layout>} />
              <Route path="/faculty/allocation" element={<Layout role="faculty"><CourseAllocation /></Layout>} />
              <Route path="/faculty/reports" element={<Layout role="faculty"><AcademicReports /></Layout>} />
              <Route path="/faculty/feedback-analytics" element={<Layout role="faculty"><FeedbackAnalytics /></Layout>} />
              <Route path="/faculty/complaints" element={<Layout role="faculty"><ComplaintManagement /></Layout>} />
            </Route>

            {/* HOD-only Routes */}
            <Route element={<ProtectedRoute allowedPositions={['HOD']} />}>
              <Route path="/faculty/dept-timetable" element={<Layout role="faculty"><DeptTimetable /></Layout>} />
              <Route path="/faculty/timetable-management" element={<Layout role="faculty"><TimetableGenerator /></Layout>} />
            </Route>

            {/* Dean-only Routes */}
            <Route element={<ProtectedRoute allowedPositions={['Dean']} />}>
              <Route path="/faculty/dean-approvals" element={<Layout role="faculty"><DeanApproval /></Layout>} />
            </Route>

            {/* Remaining Placeholders */}
            <Route path="/faculty/transport-request" element={<Layout role="faculty"><TransportRequest /></Layout>} />
            <Route path="/faculty/map" element={<Layout role="faculty"><CampusMap /></Layout>} />
            <Route path="/faculty/lab-schedule" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/research" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/mentorship" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/dept-reports" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/uni-stats" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/faculty-performance" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/approvals" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/profile" element={<ProfileRedirect />} />
          </Route>

          {/* Staff Routes */}
          <Route element={<ProtectedRoute allowedRoles={['staff']} />}>
            <Route path="/staff" element={<Layout role="staff"><StaffDashboard /></Layout>} />
            <Route path="/staff/map" element={<Layout role="staff"><CampusMap /></Layout>} />
            <Route path="/staff/calendar" element={<Layout role="staff"><StaffCalendarRouter /></Layout>} />
            <Route path="/staff/exam-schedule" element={<Layout role="staff"><StaffExamSchedule /></Layout>} />
            <Route path="/staff/facilities" element={<Layout role="staff"><CampusFacilities /></Layout>} />
            <Route path="/staff/hostel" element={<Layout role="staff"><StaffDashboard /></Layout>} /> {/* Placeholder */}
            <Route path="/staff/mess" element={<Layout role="staff"><StaffDashboard /></Layout>} /> {/* Placeholder */}
            <Route path="/staff/maintenance" element={<Layout role="staff"><StaffDashboard /></Layout>} /> {/* Placeholder */}

            {/* Security Officer modules */}
            <Route element={<ProtectedRoute allowedPositions={['Security Officer']} />}>
              <Route path="/staff/incidents" element={<Layout role="staff"><IncidentReports /></Layout>} />
              <Route path="/staff/visitor-mgmt" element={<Layout role="staff"><VisitorManagement /></Layout>} />
              <Route path="/staff/gate-logs" element={<Layout role="staff"><GateLogs /></Layout>} />
              <Route path="/staff/alerts" element={<Layout role="staff"><SecurityAlerts /></Layout>} />
              <Route path="/staff/lost-found" element={<Layout role="staff"><LostFound /></Layout>} />
              <Route path="/staff/safety-reports" element={<Layout role="staff"><SafetyReports /></Layout>} />
            </Route>

            {/* IT Administrator modules */}
            <Route element={<ProtectedRoute allowedPositions={['IT Administrator']} />}>
              <Route path="/staff/manage-users" element={<Layout role="staff"><ManageUsers /></Layout>} />
              <Route path="/staff/reset-passwords" element={<Layout role="staff"><ResetPasswords /></Layout>} />
              <Route path="/staff/monitor" element={<Layout role="staff"><MonitorActivity /></Layout>} />
              <Route path="/staff/settings" element={<Layout role="staff"><PlatformSettings /></Layout>} />
              <Route path="/staff/backup" element={<Layout role="staff"><DataBackup /></Layout>} />
              <Route path="/staff/logs" element={<Layout role="staff"><SystemLogs /></Layout>} />
            </Route>

            {/* Hostel Warden modules */}
            <Route element={<ProtectedRoute allowedPositions={['Hostel Warden']} />}>
              <Route path="/staff/hostel-students" element={<Layout role="staff"><HostelStudents /></Layout>} />
              <Route path="/staff/hostel-students/:id" element={<Layout role="staff"><StudentDetails /></Layout>} />
              <Route path="/staff/hostel-status" element={<Layout role="staff"><CheckInOut /></Layout>} />
              <Route path="/staff/hostel-avail" element={<Layout role="staff"><RoomAvailability /></Layout>} />
              <Route path="/staff/hostel-complaints" element={<Layout role="staff"><HostelComplaints /></Layout>} />
              <Route path="/staff/hostel-news" element={<Layout role="staff"><HostelAnnouncements /></Layout>} />
              <Route path="/staff/mess-menu" element={<Layout role="staff"><MessMenu /></Layout>} />
              <Route path="/staff/visitors" element={<Layout role="staff"><VisitorLog /></Layout>} />
              <Route path="/staff/hostel-leaves" element={<Layout role="staff"><HostelLeaves /></Layout>} />
            </Route>

            {/* Hostel Management (Administrative Officer) */}
            <Route element={<ProtectedRoute allowedPositions={['Administrative Officer']} />}>
              <Route path="/staff/hostel-infrastructure" element={<Layout role="staff"><HostelInfrastructure /></Layout>} />
              <Route path="/staff/hostel-allocation" element={<Layout role="staff"><HostelAllocation /></Layout>} />
              <Route path="/staff/hostel-mess-admin" element={<Layout role="staff"><HostelMessMenu /></Layout>} />
              <Route path="/staff/staff-mgmt" element={<Layout role="staff"><AOStaffManagement /></Layout>} />
              <Route path="/staff/leave" element={<Layout role="staff"><AOLeaveManagement /></Layout>} />
              <Route path="/staff/verification" element={<Layout role="staff"><AODocumentVerification /></Layout>} />
              <Route path="/staff/notices" element={<Layout role="staff"><AOCircularsNotices /></Layout>} />
              <Route path="/staff/circulars" element={<Layout role="staff"><AOCircularsNotices /></Layout>} />
              <Route path="/staff/meetings" element={<Layout role="staff"><AOMeetingSchedule /></Layout>} />
              <Route path="/staff/admin-reports" element={<Layout role="staff"><AOAdminReports /></Layout>} />
            </Route>

            {/* Registrar-specific modules */}
            <Route element={<ProtectedRoute allowedPositions={['Registrar']} />}>
              <Route path="/staff/document-verification" element={<Layout role="staff"><RegistrarDocumentVerification /></Layout>} />
              <Route path="/staff/students" element={<Layout role="staff"><RegistrarStudentRecords /></Layout>} />
              <Route path="/staff/approvals" element={<Layout role="staff"><RegistrarApprovals /></Layout>} />
              <Route path="/staff/reports" element={<Layout role="staff"><RegistrarReports /></Layout>} />
              <Route path="/staff/statistics" element={<Layout role="staff"><RegistrarStatistics /></Layout>} />
            </Route>

            {/* Examination Officer modules */}
            <Route element={<ProtectedRoute allowedPositions={['Examination Officer']} />}>
              <Route path="/staff/exam-timetable" element={<Layout role="staff"><ExamTimetable /></Layout>} />
              <Route path="/staff/exam-halls" element={<Layout role="staff"><ExamHalls /></Layout>} />
              <Route path="/staff/internal-marks" element={<Layout role="staff"><InternalMarks /></Layout>} />
              <Route path="/staff/results" element={<Layout role="staff"><ResultsManagement /></Layout>} />
              <Route path="/staff/publish" element={<Layout role="staff"><PublishResults /></Layout>} />
              <Route path="/staff/exam-reports" element={<Layout role="staff"><ExamReports /></Layout>} />
              <Route path="/staff/exam-notices" element={<Layout role="staff"><ExamNotices /></Layout>} />
            </Route>

            {/* Finance Officer modules */}
            <Route element={<ProtectedRoute allowedPositions={['Finance Officer']} />}>
              <Route path="/staff/fees" element={<Layout role="staff"><StudentFees /></Layout>} />
              <Route path="/staff/fee-structures" element={<Layout role="staff"><FeeStructureManagement /></Layout>} />
              <Route path="/staff/fee-tracking" element={<Layout role="staff"><FeeTracking /></Layout>} />
              <Route path="/staff/payments" element={<Layout role="staff"><PaymentManagement /></Layout>} />
              <Route path="/staff/receipts" element={<Layout role="staff"><GenerateReceipts /></Layout>} />
              <Route path="/staff/finance-reports" element={<Layout role="staff"><FinancialReports /></Layout>} />
              <Route path="/staff/fee-alerts" element={<Layout role="staff"><FeeAlerts /></Layout>} />
            </Route>

            {/* Transport Manager modules */}
            <Route element={<ProtectedRoute allowedPositions={['Transport Manager']} />}>
              <Route path="/staff/vehicles" element={<Layout role="staff"><Vehicles /></Layout>} />
              <Route path="/staff/bus-routes" element={<Layout role="staff"><BusRoutes /></Layout>} />
              <Route path="/staff/drivers" element={<Layout role="staff"><Drivers /></Layout>} />
              <Route path="/staff/bus-schedule" element={<Layout role="staff"><BusSchedule /></Layout>} />
              <Route path="/staff/bus-reg" element={<Layout role="staff"><BusRegistration /></Layout>} />
              <Route path="/staff/bus-maintenance" element={<Layout role="staff"><BusMaintenance /></Layout>} />
              <Route path="/staff/bus-news" element={<Layout role="staff"><BusNews /></Layout>} />
              <Route path="/staff/company-transport" element={<Layout role="staff"><CompanyTransport /></Layout>} />
            </Route>

            {/* Placement Officer modules */}
            <Route element={<ProtectedRoute allowedPositions={['Placement Officer']} />}>
              <Route path="/staff/recruitment" element={<Layout role="staff"><PlacementRecruitment /></Layout>} />
              <Route path="/staff/internships" element={<Layout role="staff"><PlacementInternships /></Layout>} />
              <Route path="/staff/company-comms" element={<Layout role="staff"><CompanyVisitScheduling /></Layout>} />
              <Route path="/staff/placement-schedule" element={<Layout role="staff"><PlacementDriveSchedule /></Layout>} />
              <Route path="/staff/eligibility" element={<Layout role="staff"><PlacementEligibility /></Layout>} />
              <Route path="/staff/resumes" element={<Layout role="staff"><ResumeDatabase /></Layout>} />
              <Route path="/staff/placement-stats" element={<Layout role="staff"><PlacementStatistics /></Layout>} />
              <Route path="/staff/placement-news" element={<Layout role="staff"><PlacementAnnouncements /></Layout>} />
            </Route>

            {/* Transport self request — available to all staff */}
            <Route path="/staff/transport-request" element={<Layout role="staff"><TransportRequest /></Layout>} />

            {/* Librarian modules */}
            <Route element={<ProtectedRoute allowedPositions={['Librarian']} />}>
              <Route path="/staff/library-inventory" element={<Layout role="staff"><BookInventory /></Layout>} />
              <Route path="/staff/library-issue" element={<Layout role="staff"><IssueBooks /></Layout>} />
              <Route path="/staff/library-returns" element={<Layout role="staff"><BookReturns /></Layout>} />
              <Route path="/staff/library-fines" element={<Layout role="staff"><FineManagement /></Layout>} />
              <Route path="/staff/library-catalog" element={<Layout role="staff"><SearchCatalog /></Layout>} />
              <Route path="/staff/library-reservations" element={<Layout role="staff"><BookReservations /></Layout>} />
              <Route path="/staff/library-members" element={<Layout role="staff"><LibraryMembers /></Layout>} />
              <Route path="/staff/library-reports" element={<Layout role="staff"><LibraryReports /></Layout>} />
            </Route>
            <Route path="/staff/profile" element={<ProfileRedirect />} />
          </Route>

          {/* Admin Routes */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="/admin" element={<Layout role="admin"><AdminDashboard /></Layout>} />
            <Route path="/admin/map" element={<Layout role="admin"><CampusMap /></Layout>} />
            <Route path="/admin/complaints" element={<Layout role="admin"><ComplaintManagement /></Layout>} />
            <Route path="/admin/facilities" element={<Layout role="admin"><CampusFacilities /></Layout>} />
            <Route path="/admin/staff-verification" element={<Layout role="admin"><StaffDocumentVerification /></Layout>} />
            <Route path="/admin/document-requirements" element={<Layout role="admin"><DocumentRequirementsConfig /></Layout>} />

            {/* Academic Admin Dedicated Modules */}
            <Route element={<ProtectedRoute allowedRoles={['admin']} allowedPermissions={['Student Records Management']} />}>
              {/* Legacy people-directory route consolidated into User Management */}
              <Route path="/admin/student-records" element={<Navigate to="/admin/users?role=student" replace />} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['admin']} allowedPermissions={['Timetable Management']} />}>
              <Route path="/admin/timetable" element={<Layout role="admin"><TimetableView /></Layout>} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['admin']} allowedPermissions={['Academic Calendar Management']} />}>
              <Route path="/admin/academic-calendar" element={<Layout role="admin"><AcademicCalendarAdmin /></Layout>} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['admin']} allowedPermissions={['Subject Master Management']} />}>
              <Route path="/admin/subject-master" element={<Layout role="admin"><AcademicStructure /></Layout>} />
            </Route>

            {/* Legacy Department Admin people-directory routes consolidated into User Management */}
            <Route element={<ProtectedRoute allowedRoles={['admin']} allowedPermissions={['Teaching Staff Management']} />}>
              <Route path="/admin/teaching-staff" element={<Navigate to="/admin/users?role=faculty" replace />} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['admin']} allowedPermissions={['Non-Teaching Staff Management']} />}>
              <Route path="/admin/non-teaching-staff" element={<Navigate to="/admin/users?role=staff" replace />} />
            </Route>

            {/* System / User Management Modules */}
            <Route element={<ProtectedRoute allowedRoles={['admin']} allowedPermissions={['User Management Access', 'Student Records Management', 'Teaching Staff Management', 'Non-Teaching Staff Management']} />}>
              <Route path="/admin/users" element={<Layout role="admin"><UserManagement /></Layout>} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['admin']} allowedPermissions={['User Management Access', 'Student Records Management', 'Teaching Staff Management', 'Non-Teaching Staff Management']} />}>
              <Route path="/admin/register" element={<Layout role="admin"><UserRegistration /></Layout>} />
              <Route path="/admin/register-user" element={<Layout role="admin"><UserRegistration /></Layout>} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['admin']} allowedPermissions={['System Configuration Access']} />}>
              <Route path="/admin/notifications" element={<Layout role="admin"><GlobalNotifications /></Layout>} />
              <Route path="/admin/system-configuration" element={<Layout role="admin"><SystemConfiguration /></Layout>} />
              <Route path="/admin/ai-management" element={<Layout role="admin"><AiManagement /></Layout>} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['admin']} allowedPermissions={['Database Management Access']} />}>
              <Route path="/admin/database-management" element={<Layout role="admin"><DatabaseManagement /></Layout>} />
            </Route>

            {/* Admin Aliases for safe notification routing */}
            <Route path="/admin/calendar" element={<Navigate to="/admin/academic-calendar" replace />} />
            <Route path="/admin/profile" element={<Navigate to="/admin/notifications?tab=requests" replace />} />
          </Route>

          {/* Catch-all: gracefully forward authenticated users to their dashboard rather than dumping to login */}
          <Route path="*" element={<AuthenticatedRedirect />} />
        </Routes>
          </NotificationProvider>
        </NavigationProvider>
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
