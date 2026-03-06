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

// Faculty Pages
import FacultyDashboard from './pages/Dashboard/FacultyDashboard';
import FacultyClasses from './pages/Academics/FacultyClasses';
import FacultyAttendance from './pages/Academics/FacultyAttendance';
import FacultyAnnouncements from './pages/Dashboard/FacultyAnnouncements';
import FacultyModulePlaceholder from './pages/Dashboard/FacultyModulePlaceholder';

// Staff Pages
import StaffDashboard from './pages/Dashboard/StaffDashboard';

// Admin Pages
import AdminDashboard from './pages/Dashboard/AdminDashboard';
import UserManagement from './pages/Admin/UserManagement';
import UserRegistration from './pages/Admin/UserRegistration';
import GlobalNotifications from './pages/Admin/GlobalNotifications';
import ComplaintManagement from './pages/Admin/ComplaintManagement';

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
          </Route>

          {/* Faculty Routes */}
          <Route element={<ProtectedRoute allowedRoles={['faculty']} />}>
            <Route path="/faculty" element={<Layout role="faculty"><FacultyDashboard /></Layout>} />
            <Route path="/faculty/classes" element={<Layout role="faculty"><FacultyClasses /></Layout>} />
            <Route path="/faculty/attendance" element={<Layout role="faculty"><FacultyAttendance /></Layout>} />

            {/* Position specific routes */}
            <Route element={<ProtectedRoute allowedPositions={['Assistant Professor', 'Associate Professor', 'Professor', 'HOD', 'Dean']} />}>
              <Route path="/faculty/progress" element={<Layout role="faculty"><FacultyDashboard /></Layout>} />
            </Route>

            <Route element={<ProtectedRoute allowedPositions={['Associate Professor', 'Professor', 'HOD', 'Dean']} />}>
              <Route path="/faculty/reports" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            </Route>

            <Route element={<ProtectedRoute allowedPositions={['Lab Instructor', 'Lecturer', 'Assistant Professor', 'Associate Professor', 'Professor', 'HOD', 'Dean']} />}>
              <Route path="/faculty/announcements" element={<Layout role="faculty"><FacultyAnnouncements /></Layout>} />
            </Route>

            {/* Placeholder routes for new features */}
            <Route path="/faculty/students" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/timetable" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/exams" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/lab-schedule" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/assignments" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/research" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/mentorship" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/faculty-list" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/dept-timetable" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/workload" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/allocation" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/calendar" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/dept-reports" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/uni-stats" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/faculty-performance" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
            <Route path="/faculty/approvals" element={<Layout role="faculty"><FacultyModulePlaceholder /></Layout>} />
          </Route>

          {/* Staff Routes */}
          <Route element={<ProtectedRoute allowedRoles={['staff']} />}>
            <Route path="/staff" element={<Layout role="staff"><StaffDashboard /></Layout>} />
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
