import { Link } from 'react-router-dom';
import { 
    FaUserPlus, FaUsers, FaClock, FaCalendarAlt, FaBookOpen, 
    FaChalkboardTeacher, FaUserTie, FaCog, FaDatabase, FaShieldAlt,
    FaBuilding, FaExclamationCircle, FaBullhorn, FaCrown
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const AdminDashboard = () => {
    const { user } = useAuth();
    const isAcademicAdmin = user?.adminRole === 'Academic Admin';
    const isDeptAdmin = user?.adminRole === 'Department Admin';
    const isSystemAdmin = user?.adminRole === 'System Admin';

    if (isAcademicAdmin) {
        return (
            <div className="space-y-6">
                <div>
                    <h1 className="text-3xl font-black text-gray-900">Academic Admin Dashboard</h1>
                    <p className="text-sm text-gray-500 font-medium mt-1">
                        Welcome, {user?.name}. Manage curriculum structures, timetables, academic calendar, and student records.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Card 1: Student Records */}
                    <Link to="/admin/student-records" className="bg-white p-6 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-blue-200 border-l-4 border-l-blue-600 group">
                        <div className="flex items-center space-x-4">
                            <div className="p-4 bg-blue-50 rounded-2xl text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                <FaUsers size={28} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900 group-hover:text-blue-600 transition-colors">Student Records</h3>
                                <p className="text-gray-500 text-xs font-medium mt-0.5">View & inspect official student academic records, cohort divisions, and enrollments</p>
                            </div>
                        </div>
                    </Link>

                    {/* Card 2: Timetable Management */}
                    <Link to="/admin/timetable" className="bg-white p-6 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-emerald-200 border-l-4 border-l-emerald-600 group">
                        <div className="flex items-center space-x-4">
                            <div className="p-4 bg-emerald-50 rounded-2xl text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                                <FaClock size={28} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900 group-hover:text-emerald-600 transition-colors">Timetable Management</h3>
                                <p className="text-gray-500 text-xs font-medium mt-0.5">Administrative monitor for published departmental timetables and division slots</p>
                            </div>
                        </div>
                    </Link>

                    {/* Card 3: Academic Calendar */}
                    <Link to="/admin/academic-calendar" className="bg-white p-6 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-orange-200 border-l-4 border-l-orange-600 group">
                        <div className="flex items-center space-x-4">
                            <div className="p-4 bg-orange-50 rounded-2xl text-orange-600 group-hover:bg-orange-600 group-hover:text-white transition-colors">
                                <FaCalendarAlt size={28} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900 group-hover:text-orange-600 transition-colors">Academic Calendar</h3>
                                <p className="text-gray-500 text-xs font-medium mt-0.5">Institutional schedule, exams, semester milestones, and official holidays</p>
                            </div>
                        </div>
                    </Link>

                    {/* Card 4: Subject Master / Academic Structure */}
                    <Link to="/admin/subject-master" className="bg-white p-6 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-purple-200 border-l-4 border-l-purple-600 group">
                        <div className="flex items-center space-x-4">
                            <div className="p-4 bg-purple-50 rounded-2xl text-purple-600 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                                <FaBookOpen size={28} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900 group-hover:text-purple-600 transition-colors">Subject Master Management</h3>
                                <p className="text-gray-500 text-xs font-medium mt-0.5">Authoritative database academic hierarchy & curriculum mapping management</p>
                            </div>
                        </div>
                    </Link>
                </div>
            </div>
        );
    }

    if (isDeptAdmin) {
        return (
            <div className="space-y-6">
                <div>
                    <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-black rounded-full mb-2">
                        <span>{user?.adminDepartment || 'Department'} Administration</span>
                    </div>
                    <h1 className="text-3xl font-black text-gray-900">Department Admin Dashboard</h1>
                    <p className="text-sm text-gray-500 font-medium mt-1">
                        Welcome, {user?.name}. Manage departmental student records, teaching staff, and non-teaching staff.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Card 1: Student Records */}
                    <Link to="/admin/student-records" className="bg-white p-6 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-blue-200 border-l-4 border-l-blue-600 group">
                        <div className="flex items-center space-x-4">
                            <div className="p-4 bg-blue-50 rounded-2xl text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                <FaUsers size={28} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900 group-hover:text-blue-600 transition-colors">Student Records</h3>
                                <p className="text-gray-500 text-xs font-medium mt-0.5">View & inspect departmental enrolled student records and divisions</p>
                            </div>
                        </div>
                    </Link>

                    {/* Card 2: Teaching Staff */}
                    <Link to="/admin/teaching-staff" className="bg-white p-6 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-emerald-200 border-l-4 border-l-emerald-600 group">
                        <div className="flex items-center space-x-4">
                            <div className="p-4 bg-emerald-50 rounded-2xl text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                                <FaChalkboardTeacher size={28} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900 group-hover:text-emerald-600 transition-colors">Teaching Staff Management</h3>
                                <p className="text-gray-500 text-xs font-medium mt-0.5">Manage departmental faculty, qualifications, and teaching allocations</p>
                            </div>
                        </div>
                    </Link>

                    {/* Card 3: Non-Teaching Staff */}
                    <Link to="/admin/non-teaching-staff" className="bg-white p-6 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-amber-200 border-l-4 border-l-amber-600 group">
                        <div className="flex items-center space-x-4">
                            <div className="p-4 bg-amber-50 rounded-2xl text-amber-600 group-hover:bg-amber-600 group-hover:text-white transition-colors">
                                <FaUserTie size={28} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900 group-hover:text-amber-600 transition-colors">Non-Teaching Staff Management</h3>
                                <p className="text-gray-500 text-xs font-medium mt-0.5">Manage departmental administrative staff, shift schedules, and offices</p>
                            </div>
                        </div>
                    </Link>
                </div>
            </div>
        );
    }

    if (isSystemAdmin) {
        return (
            <div className="space-y-6">
                <div>
                    <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-black rounded-full mb-2">
                        <FaShieldAlt size={10} />
                        <span>System Administration</span>
                    </div>
                    <h1 className="text-3xl font-black text-gray-900">System Admin Dashboard</h1>
                    <p className="text-sm text-gray-500 font-medium mt-1">
                        Welcome, {user?.name}. Manage system users, application configuration, and database health.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Card 1: User Management */}
                    <Link to="/admin/users" className="bg-white p-6 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-indigo-200 border-l-4 border-l-indigo-600 group">
                        <div className="flex items-center space-x-4">
                            <div className="p-4 bg-indigo-50 rounded-2xl text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                                <FaUsers size={28} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900 group-hover:text-indigo-600 transition-colors">User Management</h3>
                                <p className="text-gray-500 text-xs font-medium mt-0.5">Search, view, edit, and manage system user accounts</p>
                            </div>
                        </div>
                    </Link>

                    {/* Card 2: System Configuration */}
                    <Link to="/admin/system-configuration" className="bg-white p-6 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-emerald-200 border-l-4 border-l-emerald-600 group">
                        <div className="flex items-center space-x-4">
                            <div className="p-4 bg-emerald-50 rounded-2xl text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                                <FaCog size={28} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900 group-hover:text-emerald-600 transition-colors">System Configuration</h3>
                                <p className="text-gray-500 text-xs font-medium mt-0.5">Portal name, security settings, notifications, and maintenance</p>
                            </div>
                        </div>
                    </Link>

                    {/* Card 3: Database Management */}
                    <Link to="/admin/database-management" className="bg-white p-6 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-purple-200 border-l-4 border-l-purple-600 group">
                        <div className="flex items-center space-x-4">
                            <div className="p-4 bg-purple-50 rounded-2xl text-purple-600 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                                <FaDatabase size={28} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900 group-hover:text-purple-600 transition-colors">Database Management</h3>
                                <p className="text-gray-500 text-xs font-medium mt-0.5">Database health, collection statistics, integrity checks, and exports</p>
                            </div>
                        </div>
                    </Link>
                </div>
            </div>
        );
    }

    // Super Admin / Full Administrator Dashboard
    return (
        <div className="space-y-6">
            <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-50 text-amber-700 text-xs font-black rounded-full mb-2">
                    <FaCrown size={12} />
                    <span>Super Administrator · Full University Authority</span>
                </div>
                <h1 className="text-3xl font-black text-gray-900">Super Admin Dashboard</h1>
                <p className="text-sm text-gray-500 font-medium mt-1">
                    Welcome, {user?.name}. Complete institutional authority across all nine permission modules and campus facilities.
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {/* 1. User Management */}
                <Link to="/admin/users" className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-indigo-200 border-l-4 border-l-indigo-600 group">
                    <div className="flex items-center space-x-4">
                        <div className="p-3.5 bg-indigo-50 rounded-2xl text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                            <FaUsers size={24} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-gray-900 group-hover:text-indigo-600 transition-colors">User Management</h3>
                            <p className="text-gray-500 text-xs font-medium mt-0.5">Search, edit, manage, and audit all system accounts</p>
                        </div>
                    </div>
                </Link>

                {/* 2. Register New User */}
                <Link to="/admin/register" className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-pink-200 border-l-4 border-l-pink-600 group">
                    <div className="flex items-center space-x-4">
                        <div className="p-3.5 bg-pink-50 rounded-2xl text-pink-600 group-hover:bg-pink-600 group-hover:text-white transition-colors">
                            <FaUserPlus size={24} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-gray-900 group-hover:text-pink-600 transition-colors">Register User</h3>
                            <p className="text-gray-500 text-xs font-medium mt-0.5">Register students, faculty, staff, and admin roles</p>
                        </div>
                    </div>
                </Link>

                {/* 3. Student Records */}
                <Link to="/admin/student-records" className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-blue-200 border-l-4 border-l-blue-600 group">
                    <div className="flex items-center space-x-4">
                        <div className="p-3.5 bg-blue-50 rounded-2xl text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                            <FaUsers size={24} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-gray-900 group-hover:text-blue-600 transition-colors">Student Records</h3>
                            <p className="text-gray-500 text-xs font-medium mt-0.5">University-wide student cohorts, records, and enrollments</p>
                        </div>
                    </div>
                </Link>

                {/* 4. Teaching Staff */}
                <Link to="/admin/teaching-staff" className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-emerald-200 border-l-4 border-l-emerald-600 group">
                    <div className="flex items-center space-x-4">
                        <div className="p-3.5 bg-emerald-50 rounded-2xl text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                            <FaChalkboardTeacher size={24} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-gray-900 group-hover:text-emerald-600 transition-colors">Teaching Staff</h3>
                            <p className="text-gray-500 text-xs font-medium mt-0.5">Faculty directory, qualifications, and teaching workload</p>
                        </div>
                    </div>
                </Link>

                {/* 5. Non-Teaching Staff */}
                <Link to="/admin/non-teaching-staff" className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-amber-200 border-l-4 border-l-amber-600 group">
                    <div className="flex items-center space-x-4">
                        <div className="p-3.5 bg-amber-50 rounded-2xl text-amber-600 group-hover:bg-amber-600 group-hover:text-white transition-colors">
                            <FaUserTie size={24} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-gray-900 group-hover:text-amber-600 transition-colors">Non-Teaching Staff</h3>
                            <p className="text-gray-500 text-xs font-medium mt-0.5">Administrative officers, positions, and shift schedules</p>
                        </div>
                    </div>
                </Link>

                {/* 6. Timetable Management */}
                <Link to="/admin/timetable" className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-cyan-200 border-l-4 border-l-cyan-600 group">
                    <div className="flex items-center space-x-4">
                        <div className="p-3.5 bg-cyan-50 rounded-2xl text-cyan-600 group-hover:bg-cyan-600 group-hover:text-white transition-colors">
                            <FaClock size={24} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-gray-900 group-hover:text-cyan-600 transition-colors">Timetable Management</h3>
                            <p className="text-gray-500 text-xs font-medium mt-0.5">Published department timetables and slot monitoring</p>
                        </div>
                    </div>
                </Link>

                {/* 7. Academic Calendar */}
                <Link to="/admin/academic-calendar" className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-orange-200 border-l-4 border-l-orange-600 group">
                    <div className="flex items-center space-x-4">
                        <div className="p-3.5 bg-orange-50 rounded-2xl text-orange-600 group-hover:bg-orange-600 group-hover:text-white transition-colors">
                            <FaCalendarAlt size={24} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-gray-900 group-hover:text-orange-600 transition-colors">Academic Calendar</h3>
                            <p className="text-gray-500 text-xs font-medium mt-0.5">Semester milestones, exams, and institutional events</p>
                        </div>
                    </div>
                </Link>

                {/* 8. Subject Master */}
                <Link to="/admin/subject-master" className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-purple-200 border-l-4 border-l-purple-600 group">
                    <div className="flex items-center space-x-4">
                        <div className="p-3.5 bg-purple-50 rounded-2xl text-purple-600 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                            <FaBookOpen size={24} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-gray-900 group-hover:text-purple-600 transition-colors">Subject Master</h3>
                            <p className="text-gray-500 text-xs font-medium mt-0.5">Academic hierarchy, programs, courses, and curriculum</p>
                        </div>
                    </div>
                </Link>

                {/* 9. Campus Facilities */}
                <Link to="/admin/facilities" className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-teal-200 border-l-4 border-l-teal-600 group">
                    <div className="flex items-center space-x-4">
                        <div className="p-3.5 bg-teal-50 rounded-2xl text-teal-600 group-hover:bg-teal-600 group-hover:text-white transition-colors">
                            <FaBuilding size={24} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-gray-900 group-hover:text-teal-600 transition-colors">Campus Facilities</h3>
                            <p className="text-gray-500 text-xs font-medium mt-0.5">Location master: Buildings, floors, rooms, and availability</p>
                        </div>
                    </div>
                </Link>

                {/* 10. System Configuration */}
                <Link to="/admin/system-configuration" className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-gray-300 border-l-4 border-l-gray-700 group">
                    <div className="flex items-center space-x-4">
                        <div className="p-3.5 bg-gray-100 rounded-2xl text-gray-700 group-hover:bg-gray-700 group-hover:text-white transition-colors">
                            <FaCog size={24} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-gray-900 group-hover:text-gray-700 transition-colors">System Configuration</h3>
                            <p className="text-gray-500 text-xs font-medium mt-0.5">Portal settings, session security, notifications, maintenance</p>
                        </div>
                    </div>
                </Link>

                {/* 11. Database Management */}
                <Link to="/admin/database-management" className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-red-200 border-l-4 border-l-red-600 group">
                    <div className="flex items-center space-x-4">
                        <div className="p-3.5 bg-red-50 rounded-2xl text-red-600 group-hover:bg-red-600 group-hover:text-white transition-colors">
                            <FaDatabase size={24} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-gray-900 group-hover:text-red-600 transition-colors">Database Management</h3>
                            <p className="text-gray-500 text-xs font-medium mt-0.5">Connection health, collections overview, integrity checks</p>
                        </div>
                    </div>
                </Link>

                {/* 12. Student Complaints */}
                <Link to="/admin/complaints" className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-rose-200 border-l-4 border-l-rose-600 group">
                    <div className="flex items-center space-x-4">
                        <div className="p-3.5 bg-rose-50 rounded-2xl text-rose-600 group-hover:bg-rose-600 group-hover:text-white transition-colors">
                            <FaExclamationCircle size={24} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-gray-900 group-hover:text-rose-600 transition-colors">Student Complaints</h3>
                            <p className="text-gray-500 text-xs font-medium mt-0.5">Review, assign, and resolve campus-wide complaints</p>
                        </div>
                    </div>
                </Link>

                {/* 13. Notifications */}
                <Link to="/admin/notifications" className="bg-white p-5 rounded-2xl shadow-sm hover:shadow-lg transition-all border border-gray-100 hover:border-yellow-200 border-l-4 border-l-yellow-600 group">
                    <div className="flex items-center space-x-4">
                        <div className="p-3.5 bg-yellow-50 rounded-2xl text-yellow-600 group-hover:bg-yellow-600 group-hover:text-white transition-colors">
                            <FaBullhorn size={24} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-gray-900 group-hover:text-yellow-600 transition-colors">Global Notifications</h3>
                            <p className="text-gray-500 text-xs font-medium mt-0.5">Broadcast university circulars, announcements, and alerts</p>
                        </div>
                    </div>
                </Link>
            </div>
        </div>
    );
};

export default AdminDashboard;

