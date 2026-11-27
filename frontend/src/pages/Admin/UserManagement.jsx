import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import {
    FaTrash, FaEdit, FaEye, FaPlus, FaUsers,
    FaUserGraduate, FaChalkboardTeacher, FaUserTie,
    FaUserShield, FaSearch, FaTimes, FaPhone,
    FaEnvelope, FaMapMarkerAlt, FaCalendarAlt, FaIdCard,
    FaCheckCircle, FaShieldAlt, FaGraduationCap, FaBriefcase
} from 'react-icons/fa';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { subjectsByDepartment, generateDivisions } from '../../constants/academicData';
import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';
import AdminModal from '../../components/Admin/AdminModal';
import UserProfileModal from '../../components/Admin/UserProfileModal';
import UserEditModal from '../../components/Admin/UserEditModal';

const API = `${API_BASE_URL}/api`;

// Authoritative values from the backend User model — do not add positions that
// do not exist in the database.
const FACULTY_POSITIONS = ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'HOD', 'Dean', 'Teaching Assistant', 'Lab Instructor'];
const ADMIN_ROLES = ['Super Admin', 'System Admin', 'Academic Admin', 'Department Admin'];
const ADMIN_EMPLOYMENT_LEVELS = ['Permanent', 'Temporary', 'Contract'];
const ADMIN_WORK_STATUSES = ['Active', 'On Leave', 'Suspended'];
const ADMIN_SHIFT_TIMINGS = ['7:30 AM – 2:30 PM', '9:30 AM – 4:20 PM', 'Full Time'];
const FACULTY_WORK_STATUSES = ['Active', 'On Leave', 'Retired'];
const STUDENT_STATUSES = ['Active', 'Inactive', 'Graduated', 'Suspended', 'Withdrawn'];
const ADMISSION_TYPES = ['Regular', 'Lateral Entry', 'Diploma Entry', 'Transfer', 'International'];
const COURSES = ['B.Tech', 'M.Tech', 'BCA', 'MCA', 'B.Sc', 'M.Sc', 'Diploma'];
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const STAFF_TYPES = ['Administrative', 'Technical', 'Support', 'Maintenance', 'Security', 'Other'];

const ROLE_OPTIONS = [
    { value: 'all', label: 'All Users' },
    { value: 'student', label: 'Student' },
    { value: 'faculty', label: 'Teaching Staff' },
    { value: 'staff', label: 'Non-Teaching Staff' },
    { value: 'admin', label: 'Admin' }
];

const ROLE_LABELS = {
    admin: 'Admin',
    student: 'Student',
    faculty: 'Teaching Staff',
    staff: 'Non-Teaching Staff'
};

const uniqueSorted = (values) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));

const getPositionOptions = (users, role) => {
    if (role === 'student') return [];
    if (role === 'faculty') return uniqueSorted(users.filter(u => u.role === 'faculty').map(u => u.facultyPosition));
    if (role === 'staff') return uniqueSorted(users.filter(u => u.role === 'staff').map(u => u.staffPosition));
    if (role === 'admin') return uniqueSorted(users.filter(u => u.role === 'admin').map(u => u.adminRole));
    return uniqueSorted(users.flatMap(u => [u.facultyPosition, u.staffPosition, u.adminRole]));
};

const getDepartmentOptions = (users, role) => {
    if (role === 'all') return uniqueSorted(users.flatMap(u => [u.department, u.staffDepartment, u.adminDepartment]));
    if (role === 'staff') return uniqueSorted(users.filter(u => u.role === 'staff').map(u => u.staffDepartment));
    if (role === 'admin') return uniqueSorted(users.filter(u => u.role === 'admin').map(u => u.adminDepartment));
    return uniqueSorted(users.filter(u => u.role === role).map(u => u.department));
};

const getStatusOptions = (users, role) => {
    if (role === 'student') return uniqueSorted(users.filter(u => u.role === 'student').map(u => u.studentStatus));
    if (role === 'faculty') return uniqueSorted(users.filter(u => u.role === 'faculty').map(u => u.workStatus));
    if (role === 'admin' || role === 'staff') return uniqueSorted(users.filter(u => u.role === role).map(u => u.adminWorkStatus || u.workStatus));
    return uniqueSorted(users.flatMap(u => [u.studentStatus, u.workStatus, u.adminWorkStatus]));
};

const matchesPosition = (user, position) => {
    if (user.role === 'faculty') return user.facultyPosition === position;
    if (user.role === 'staff') return user.staffPosition === position;
    if (user.role === 'admin') return user.adminRole === position;
    return false;
};

const matchesDepartment = (user, department) => {
    const val = user.role === 'staff' ? user.staffDepartment : user.role === 'admin' ? user.adminDepartment : user.department;
    return val === department;
};

const matchesStatus = (user, status) => {
    const val = user.role === 'student' ? user.studentStatus
        : user.role === 'faculty' ? user.workStatus
            : user.adminWorkStatus || user.workStatus;
    return val === status;
};

const accountStatus = (user) => {
    if (user.role === 'student') return user.studentStatus;
    if (user.role === 'faculty') return user.workStatus;
    return user.adminWorkStatus || user.workStatus || 'Active';
};

const roleSubtitle = (user) => {
    if (user.role === 'admin') return user.adminRole || 'Admin';
    if (user.role === 'faculty') return user.facultyPosition || 'Teaching Staff';
    if (user.role === 'staff') return user.staffPosition || 'Non-Teaching Staff';
    return [user.course, user.department].filter(Boolean).join(' · ') || 'Student';
};

const UserManagement = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const [users, setUsers] = useState([]);
    const [filteredUsers, setFilteredUsers] = useState([]);
    const [counts, setCounts] = useState(null);
    const [selectedRole, setSelectedRole] = useState('all');
    const [selectedPosition, setSelectedPosition] = useState('all');
    const [selectedDepartment, setSelectedDepartment] = useState('all');
    const [selectedStatus, setSelectedStatus] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);

    // Modals state
    const [viewingUser, setViewingUser] = useState(null);
    const [editingUser, setEditingUser] = useState(null);
    const [departmentsList, setDepartmentsList] = useState([]);
    const [hostelTree, setHostelTree] = useState([]);

    useEffect(() => {
        // Support deep links such as /admin/users?role=student (used by old
        // /admin/student-records, /admin/teaching-staff redirects).
        const roleParam = searchParams.get('role');
        if (['student', 'faculty', 'staff', 'admin'].includes(roleParam)) {
            setSelectedRole(roleParam);
        }
        fetchUsers();
        fetchCounts();

        // Fetch auxiliary master data for editing
        const fetchAuxiliaryData = async () => {
            try {
                const token = localStorage.getItem('token');
                const [deptRes, hostelRes] = await Promise.allSettled([
                    axios.get(`${API_BASE_URL}/api/academic-master/departments?all=true`, { headers: { Authorization: `Bearer ${token}` } }),
                    axios.get(`${API_BASE_URL}/api/hostel-admin/availability`, { headers: { Authorization: `Bearer ${token}` } })
                ]);
                if (deptRes.status === 'fulfilled') setDepartmentsList(deptRes.value.data || []);
                if (hostelRes.status === 'fulfilled') setHostelTree(hostelRes.value.data || []);
            } catch (e) {
                console.warn('Auxiliary data fetch error:', e);
            }
        };
        fetchAuxiliaryData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        let result = users;

        if (selectedRole !== 'all') {
            result = result.filter(user => user.role === selectedRole);
        }

        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            result = result.filter(user =>
                user.name?.toLowerCase().includes(query) ||
                user.email?.toLowerCase().includes(query) ||
                user.enrollmentNo?.toLowerCase().includes(query) ||
                user.staffId?.toLowerCase().includes(query) ||
                String(user.rollNumber || '').toLowerCase().includes(query) ||
                user.department?.toLowerCase().includes(query) ||
                user.staffDepartment?.toLowerCase().includes(query)
            );
        }

        if (selectedPosition !== 'all') {
            result = result.filter(user => matchesPosition(user, selectedPosition));
        }

        if (selectedDepartment !== 'all') {
            result = result.filter(user => matchesDepartment(user, selectedDepartment));
        }

        if (selectedStatus !== 'all') {
            result = result.filter(user => matchesStatus(user, selectedStatus));
        }

        setFilteredUsers(result);
    }, [selectedRole, searchQuery, selectedPosition, selectedDepartment, selectedStatus, users]);

    const fetchUsers = async () => {
        try {
            const res = await axios.get(`${API}/users?limit=500`);
            setUsers(res.data);
            setFilteredUsers(res.data);
        } catch {
            toast.error('Failed to fetch users');
        } finally {
            setLoading(false);
        }
    };

    const fetchCounts = async () => {
        try {
            const res = await axios.get(`${API}/users/counts`);
            setCounts(res.data);
        } catch {
            // Counts fall back to client-side derivation from the user list.
        }
    };

    const handleRoleSelect = (id) => {
        setSelectedRole(id);
        setSelectedPosition('all');
        setSelectedDepartment('all');
        setSelectedStatus('all');
        if (id === 'all') {
            setSearchParams({}, { replace: true });
        } else {
            setSearchParams({ role: id }, { replace: true });
        }
    };

    const handleDelete = async (user) => {
        if (!window.confirm(`Are you sure you want to delete ${user.name}? This action cannot be undone.`)) {
            return;
        }
        try {
            await axios.delete(`${API}/users/${user._id}`);
            toast.success('User removed successfully');
            setUsers(users.filter(u => u._id !== user._id));
            fetchCounts();
        } catch (error) {
            // 409 surfaces the backend dependency check (deactivate instead of delete).
            toast.error(error.response?.data?.message || 'Failed to delete user');
        }
    };

    const handleViewProfile = async (userSummary) => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API}/users/${userSummary._id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setViewingUser(res.data);
        } catch {
            setViewingUser(userSummary);
        }
    };

    const handleOpenEdit = async (userSummary) => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API}/users/${userSummary._id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setEditingUser(res.data);
        } catch {
            setEditingUser(userSummary);
        }
    };

    const handleUpdateSuccess = (updatedUser) => {
        setUsers(prev => prev.map(u => u._id === updatedUser._id ? { ...u, ...updatedUser } : u));
        setFilteredUsers(prev => prev.map(u => u._id === updatedUser._id ? { ...u, ...updatedUser } : u));
        if (viewingUser && viewingUser._id === updatedUser._id) {
            setViewingUser(updatedUser);
        }
        fetchCounts();
    };

    const getRoleIcon = (role) => {
        switch (role) {
            case 'admin': return <FaUserShield />;
            case 'student': return <FaUserGraduate />;
            case 'faculty': return <FaChalkboardTeacher />;
            case 'staff': return <FaUserTie />;
            default: return <FaUsers />;
        }
    };

    const roleColors = {
        admin: 'bg-purple-100 text-purple-700',
        student: 'bg-blue-100 text-blue-700',
        faculty: 'bg-green-100 text-green-700',
        staff: 'bg-yellow-100 text-yellow-700'
    };

    const cardCounts = {
        all: counts?.total ?? users.length,
        student: counts?.students ?? users.filter(u => u.role === 'student').length,
        faculty: counts?.teachingStaff ?? users.filter(u => u.role === 'faculty').length,
        staff: counts?.nonTeachingStaff ?? users.filter(u => u.role === 'staff').length,
        admin: counts?.admins ?? users.filter(u => u.role === 'admin').length
    };

    const positionOptions = getPositionOptions(users, selectedRole);
    const departmentOptions = getDepartmentOptions(users, selectedRole);
    const statusOptions = getStatusOptions(users, selectedRole);
    const editDepartmentOptions = uniqueSorted(users.flatMap(u => [u.department, u.staffDepartment, u.adminDepartment]));

    if (loading) return <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div></div>;

    return (
        <div className="pb-10">
            <ToastContainer />

            {/* Header */}
            <AdminPageHeader
                category="USER DIRECTORY & ACCESS"
                title="User Management"
                subtitle="Manage all university members, staff, faculty, students, and system credentials."
                actions={
                    <button
                        onClick={() => navigate('/admin/register')}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition"
                    >
                        <FaPlus size={11} />
                        <span>Add New Member</span>
                    </button>
                }
            />

            {/* Quick Stats & Role Filter */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 mb-6">
                {[
                    { id: 'all', label: 'All Members', icon: <FaUsers size={16} />, iconColorClass: 'bg-gray-100 text-gray-700' },
                    { id: 'student', label: 'Students', icon: <FaGraduationCap size={16} />, iconColorClass: 'bg-blue-50 text-blue-600' },
                    { id: 'faculty', label: 'Teaching Staff', icon: <FaChalkboardTeacher size={16} />, iconColorClass: 'bg-emerald-50 text-emerald-600' },
                    { id: 'staff', label: 'Non-Teaching', icon: <FaBriefcase size={16} />, iconColorClass: 'bg-amber-50 text-amber-600' },
                    { id: 'admin', label: 'Admins', icon: <FaShieldAlt size={16} />, iconColorClass: 'bg-purple-50 text-purple-600' }
                ].map((item) => (
                    <AdminMetricCard
                        key={item.id}
                        label={item.label}
                        value={cardCounts[item.id] ?? 0}
                        icon={item.icon}
                        iconColorClass={item.iconColorClass}
                        selected={selectedRole === item.id}
                        onClick={() => handleRoleSelect(item.id)}
                        badge={selectedRole === item.id ? <span className="text-[10px] font-bold text-primary">Active Filter</span> : null}
                    />
                ))}
            </div>

            {/* Search + Filters */}
            <div className="bg-white rounded-xl border border-gray-200/90 shadow-xs p-4 mb-6 space-y-3">
                <div className="relative">
                    <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
                    <input
                        type="text"
                        placeholder="Search by name, email, enrollment number, staff ID, department..."
                        className="w-full pl-9 pr-4 py-2 bg-gray-50/60 hover:bg-white focus:bg-white border border-gray-200/90 rounded-lg text-xs focus:ring-2 focus:ring-primary/20 focus:border-primary transition outline-none font-medium"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">User Type</label>
                        <select
                            className="w-full p-2 border border-gray-200 rounded-lg text-xs bg-white outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                            value={selectedRole}
                            onChange={(e) => handleRoleSelect(e.target.value)}
                        >
                            {ROLE_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Position</label>
                        <select
                            className="w-full p-2 border border-gray-200 rounded-lg text-xs bg-white outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:bg-gray-50 disabled:text-gray-400"
                            value={selectedPosition}
                            disabled={selectedRole === 'student' || positionOptions.length === 0}
                            onChange={(e) => setSelectedPosition(e.target.value)}
                        >
                            <option value="all">All Positions</option>
                            {positionOptions.map(p => <option key={p} value={p}>{p}</option>)}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Department</label>
                        <select
                            className="w-full p-2 border border-gray-200 rounded-lg text-xs bg-white outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                            value={selectedDepartment}
                            onChange={(e) => setSelectedDepartment(e.target.value)}
                        >
                            <option value="all">All Departments</option>
                            {departmentOptions.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Status</label>
                        <select
                            className="w-full p-2 border border-gray-200 rounded-lg text-xs bg-white outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                            value={selectedStatus}
                            onChange={(e) => setSelectedStatus(e.target.value)}
                        >
                            <option value="all">All Statuses</option>
                            {statusOptions.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>
                </div>
            </div>

            {/* User Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredUsers.length === 0 ? (
                    <div className="col-span-full py-16 text-center bg-white rounded-xl border border-gray-200/90">
                        <div className="text-gray-300 mb-3"><FaUsers size={40} className="mx-auto" /></div>
                        <p className="text-gray-600 font-semibold text-sm">No users found matching your criteria</p>
                        <p className="text-gray-400 text-xs mt-1">Try adjusting your search query or filters</p>
                    </div>
                ) : (
                    filteredUsers.map((user) => (
                        <div key={user._id} className="bg-white rounded-xl p-4 shadow-xs border border-gray-200/90 hover:border-blue-300 hover:shadow-sm transition flex flex-col justify-between">
                            <div>
                                <div className="flex justify-between items-start mb-3 gap-2">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-gray-700 font-bold text-sm shrink-0 overflow-hidden border border-gray-200/80">
                                            {user.profilePicture ? (
                                                <img src={user.profilePicture} alt={user.name} className="w-full h-full object-cover" />
                                            ) : (
                                                <span>{user.name.charAt(0)}</span>
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <h3 className="text-sm font-bold text-gray-900 truncate" title={user.name}>{user.name}</h3>
                                            <p className="text-[11px] text-gray-500 font-medium truncate">{user.email}</p>
                                        </div>
                                    </div>
                                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase shrink-0 ${roleColors[user.role]}`}>
                                        {ROLE_LABELS[user.role] || user.role}
                                    </span>
                                </div>

                                <div className="space-y-1.5 py-2.5 border-t border-b border-gray-100 text-xs text-gray-600">
                                    {user.role === 'student' && user.enrollmentNo && (
                                        <div className="flex items-center justify-between text-[11px]">
                                            <span className="text-gray-400 font-medium">Enrollment</span>
                                            <span className="font-mono font-semibold text-gray-800">{user.enrollmentNo}</span>
                                        </div>
                                    )}
                                    <div className="flex items-center justify-between text-[11px]">
                                        <span className="text-gray-400 font-medium">Department / Role</span>
                                        <span className="font-medium text-gray-800 truncate max-w-[180px] text-right" title={roleSubtitle(user)}>
                                            {roleSubtitle(user)}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-[11px]">
                                        <span className="text-gray-400 font-medium">Status</span>
                                        <span className={`font-semibold ${
                                            accountStatus(user) === 'Active' ? 'text-emerald-600' : 'text-amber-600'
                                        }`}>
                                            {accountStatus(user)}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 pt-3 mt-3">
                                <button
                                    onClick={() => handleViewProfile(user)}
                                    className="p-2 bg-blue-50 hover:bg-blue-100 text-primary rounded-lg transition"
                                    aria-label="View user profile"
                                    title="View user profile"
                                >
                                    <FaEye size={13} />
                                </button>
                                <button
                                    onClick={() => handleOpenEdit(user)}
                                    className="p-2 text-gray-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg border border-gray-200 transition"
                                    title="Edit Member"
                                >
                                    <FaEdit size={12} />
                                </button>
                                <button
                                    onClick={() => handleDelete(user)}
                                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg border border-gray-200 transition"
                                    title="Delete Member"
                                >
                                    <FaTrash size={11} />
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Complete View Profile Modal */}
            <UserProfileModal
                isOpen={Boolean(viewingUser)}
                onClose={() => setViewingUser(null)}
                user={viewingUser}
                onOpenEdit={(user) => {
                    setViewingUser(null);
                    setEditingUser(user);
                }}
            />

            {/* Complete Edit Profile Modal */}
            <UserEditModal
                isOpen={Boolean(editingUser)}
                onClose={() => setEditingUser(null)}
                user={editingUser}
                departmentsList={departmentsList}
                hostelTree={hostelTree}
                onUserUpdated={handleUpdateSuccess}
            />
        </div>
    );
};

export default UserManagement;