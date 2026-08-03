import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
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

// Student Pages (timetable)
import StudentTimetable from './pages/Academics/StudentTimetable';

// Exam Schedule Pages
import StudentExamSchedule from './pages/Exams/StudentExamSchedule';
import FacultyExamSchedule from './pages/Exams/FacultyExamSchedule';
import StaffExamSchedule from './pages/Exams/StaffExamSchedule';

// Staff Pages
import StaffDashboard from './pages/Dashboard/StaffDashboard';

// Admin Pages
import AdminDashboard from './pages/Dashboard/AdminDashboard';
import UserManagement from './pages/Admin/UserManagement';
import UserRegistration from './pages/Admin/UserRegistration';
import GlobalNotifications from './pages/Admin/GlobalNotifications';
import ComplaintManagement from './pages/Admin/ComplaintManagement';

// Smart Academic Calendar System
import StudentCalendar from './pages/Calendar/StudentCalendar';
import FacultyCalendarRouter from './pages/Calendar/FacultyCalendarRouter';
import StaffCalendarRouter from './pages/Calendar/StaffCalendarRouter';

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <ToastContainer position="top-right" autoClose={3000} hideProgressBar={false} className="!z-[9999]" />
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route path="/" element={<Navigate to="/login" replace />} />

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
          </Route>

          {/* Faculty Routes */}
          <Route element={<ProtectedRoute allowedRoles={['faculty']} />}>
            <Route path="/faculty" element={<Layout role="faculty"><FacultyDashboard /></Layout>} />
            <Route path="/faculty/classes" element={<Layout role="faculty"><FacultyClasses /></Layout>} />
            <Route element={<ProtectedRoute allowedPositions={['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Lab Instructor', 'Teaching Assistant']} />}>
              <Route path="/faculty/attendance" element={<Layout role="faculty"><FacultyAttendance /></Layout>} />
            </Route>

            {/* Position specific routes */}
            <Route element={<ProtectedRoute allowedPositions={['Teaching Assistant', 'Lab Instructor', 'Lecturer', 'Assistant Professor', 'Associate Professor', 'Professor', 'HOD', 'Dean']} />}>
              <Route path="/faculty/progress" element={<Layout role="faculty"><StudentProgress /></Layout>} />
            </Route>

            <Route element={<ProtectedRoute allowedPositions={['Associate Professor', 'Professor', 'HOD', 'Dean']} />}>
              <Route path="/faculty/reports" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            </Route>

            <Route element={<ProtectedRoute allowedPositions={['Lab Instructor', 'Lecturer', 'Assistant Professor', 'Associate Professor', 'Professor', 'HOD', 'Dean']} />}>
              <Route path="/faculty/announcements" element={<Layout role="faculty"><FacultyAnnouncements /></Layout>} />
            </Route>

            {/* Placeholder routes for new features */}
            <Route path="/faculty/exams" element={<Layout role="faculty"><FacultyExamSchedule /></Layout>} />
            <Route path="/faculty/exam-schedule" element={<Layout role="faculty"><FacultyExamSchedule /></Layout>} />
            <Route path="/faculty/lab-schedule" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route element={<ProtectedRoute allowedPositions={['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Lab Instructor', 'Teaching Assistant']} />}>
              <Route path="/faculty/assignments" element={<Layout role="faculty"><AssignmentManagement /></Layout>} />
            </Route>
            <Route path="/faculty/research" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/mentorship" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            {/* HOD-only routes */}
            <Route element={<ProtectedRoute allowedPositions={['HOD']} />}>
              <Route path="/faculty/dept-timetable" element={<Layout role="faculty"><DeptTimetable /></Layout>} />
              <Route path="/faculty/timetable-management" element={<Layout role="faculty"><TimetableGenerator /></Layout>} />
              <Route path="/faculty/faculty-list" element={<Layout role="faculty"><FacultyList /></Layout>} />
              <Route path="/faculty/workload" element={<Layout role="faculty"><FacultyWorkload /></Layout>} />
              <Route path="/faculty/complaints" element={<Layout role="faculty"><ComplaintManagement /></Layout>} />
            </Route>
            {/* Dean-only routes */}
            <Route element={<ProtectedRoute allowedPositions={['Dean']} />}>
              <Route path="/faculty/dean-approvals" element={<Layout role="faculty"><DeanApproval /></Layout>} />
            </Route>
            {/* Faculty personal timetable */}
            <Route element={<ProtectedRoute allowedPositions={['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Teaching Assistant', 'Lab Instructor']} />}>
              <Route path="/faculty/my-timetable" element={<Layout role="faculty"><FacultyTimetable /></Layout>} />
            </Route>
            <Route path="/faculty/allocation" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/calendar" element={<Layout role="faculty"><FacultyCalendarRouter /></Layout>} />
            <Route path="/faculty/dept-reports" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/uni-stats" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/faculty-performance" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/approvals" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/feedback" element={<Layout role="faculty"><FacultyFeedbackView /></Layout>} />
            <Route path="/faculty/feedback-analytics" element={<Layout role="faculty"><FeedbackAnalytics /></Layout>} />
          </Route>

          {/* Staff Routes */}
          <Route element={<ProtectedRoute allowedRoles={['staff']} />}>
            <Route path="/staff" element={<Layout role="staff"><StaffDashboard /></Layout>} />
            <Route path="/staff/calendar" element={<Layout role="staff"><StaffCalendarRouter /></Layout>} />
            <Route path="/staff/exam-schedule" element={<Layout role="staff"><StaffExamSchedule /></Layout>} />
            <Route path="/staff/hostel" element={<Layout role="staff"><StaffDashboard /></Layout>} /> {/* Placeholder */}
            <Route path="/staff/mess" element={<Layout role="staff"><StaffDashboard /></Layout>} /> {/* Placeholder */}
            <Route path="/staff/maintenance" element={<Layout role="staff"><StaffDashboard /></Layout>} /> {/* Placeholder */}
          </Route>

          {/* Admin Routes */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="/admin" element={<Layout role="admin"><AdminDashboard /></Layout>} />
            <Route path="/admin/users" element={<Layout role="admin"><UserManagement /></Layout>} />
            <Route path="/admin/complaints" element={<Layout role="admin"><ComplaintManagement /></Layout>} />
            <Route path="/admin/register" element={<Layout role="admin"><UserRegistration /></Layout>} />
            <Route path="/admin/notifications" element={<Layout role="admin"><GlobalNotifications /></Layout>} />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
