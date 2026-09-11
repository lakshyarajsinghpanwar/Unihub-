import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
    FaUsers, FaClock, FaCalendarAlt, FaBookOpen,
    FaCog, FaBuilding, FaExclamationCircle, FaBullhorn,
    FaCrown, FaShieldAlt, FaClipboardCheck, FaArrowRight,
    FaCheckCircle, FaExclamationTriangle, FaBell, FaSync,
    FaUniversity, FaUserCheck
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';
import AdminStatusBadge from '../../components/Admin/AdminStatusBadge';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

const AdminDashboard = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const authHeaders = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [counts, setCounts] = useState({
        total: 0,
        students: 0,
        teachingStaff: 0,
        nonTeachingStaff: 0,
        admins: 0
    });
    const [staffQueue, setStaffQueue] = useState([]);
    const [complaints, setComplaints] = useState([]);
    const [systemConfig, setSystemConfig] = useState(null);
    const [recentNotifications, setRecentNotifications] = useState([]);
    const [loading, setLoading] = useState(true);

    const isAcademicAdmin = user?.adminRole === 'Academic Admin';
    const isDeptAdmin = user?.adminRole === 'Department Admin';
    const isSystemAdmin = user?.adminRole === 'System Admin';
    const isSuperAdmin = !user?.adminRole || user?.adminRole === 'Super Admin';

    const loadDashboardData = async () => {
        setLoading(true);
        try {
            // Load real database metrics in parallel
            const [countsRes, queueRes, complaintsRes, configRes, notifsRes] = await Promise.all([
                axios.get(`${API}/users/counts`, authHeaders).catch(() => ({ data: null })),
                axios.get(`${API}/documents/staff/queue`, authHeaders).catch(() => ({ data: [] })),
                axios.get(`${API}/complaints`, authHeaders).catch(() => ({ data: [] })),
                axios.get(`${API}/system-admin/config`, authHeaders).catch(() => ({ data: null })),
                axios.get(`${API}/notifications`, authHeaders).catch(() => ({ data: [] }))
            ]);

            if (countsRes?.data) {
                setCounts(countsRes.data);
            }
            if (Array.isArray(queueRes?.data)) {
                setStaffQueue(queueRes.data);
            }
            if (Array.isArray(complaintsRes?.data)) {
                setComplaints(complaintsRes.data);
            }
            if (configRes?.data?.config || configRes?.data) {
                setSystemConfig(configRes.data.config || configRes.data);
            }
            if (Array.isArray(notifsRes?.data)) {
                setRecentNotifications(notifsRes.data.slice(0, 5));
            }
        } catch (error) {
            console.error('Error loading Admin dashboard metrics:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (token) {
            loadDashboardData();
        }
    }, [token]);

    // Role display information
    const roleTitle = useMemo(() => {
        if (isAcademicAdmin) return 'Academic Administrator · Curriculum & Schedules';
        if (isDeptAdmin) return `${user?.adminDepartment || 'Department'} Administrator · Department Operations`;
        if (isSystemAdmin) return 'System Administrator · Infrastructure & Security';
        return 'Super Administrator · Full University Authority';
    }, [isAcademicAdmin, isDeptAdmin, isSystemAdmin, user]);

    // Pending counts
    const pendingStaffDocs = useMemo(() => {
        return staffQueue.filter(d => d.status === 'Pending' || d.status === 'PENDING_UPLOAD' || d.status === 'PENDING_REVIEW').length;
    }, [staffQueue]);

    const pendingComplaints = useMemo(() => {
        return complaints.filter(c => c.status === 'Pending' || c.status === 'In Progress').length;
    }, [complaints]);

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-12">
            {/* ── Page Header (Matching Student UI Header Benchmark) ── */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-2xl border border-gray-200/80 shadow-xs">
                <div>
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-blue-50 text-blue-700 text-xs font-black rounded-lg border border-blue-100 mb-2">
                        {isSuperAdmin ? <FaCrown className="text-amber-500" /> : <FaShieldAlt className="text-blue-600" />}
                        <span>{roleTitle}</span>
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                        Welcome back, {user?.name?.split(' ')[0] || 'Administrator'}
                    </h1>
                    <p className="text-xs text-gray-500 font-medium mt-1 flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-gray-800">{user?.email}</span>
                        <span>•</span>
                        <span>{user?.adminDepartment || 'Central Administration'}</span>
                        <span>•</span>
                        <span className="text-emerald-700 font-semibold flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                            System Operational
                        </span>
                    </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-center">
                    <button
                        onClick={loadDashboardData}
                        disabled={loading}
                        className="flex items-center gap-2 px-3.5 py-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-700 rounded-xl text-xs font-bold transition shadow-xs"
                    >
                        <FaSync className={loading ? 'animate-spin' : ''} />
                        <span>Refresh</span>
                    </button>
                    <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 bg-gray-50 px-3.5 py-2 rounded-xl border border-gray-100">
                        <FaCalendarAlt className="text-blue-600" />
                        <span>{new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    </div>
                </div>
            </div>

            {/* ── SECTION 1: University Overview (Real Data Metrics) ── */}
            <div>
                <div className="flex items-center justify-between gap-2 mb-3 px-1">
                    <h2 className="text-xs font-black uppercase tracking-wider text-gray-500 flex items-center gap-2">
                        <FaUniversity className="text-blue-600" />
                        <span>University Overview</span>
                    </h2>
                    <span className="text-[11px] font-bold text-gray-400">
                        Real-time Database Registry
                    </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                    <AdminMetricCard
                        label="Students"
                        value={loading ? '...' : (counts.students || 0).toLocaleString()}
                        icon={<FaUsers size={16} />}
                        iconColorClass="bg-blue-50 text-blue-700"
                        subtext="Active Learners"
                    />
                    <AdminMetricCard
                        label="Teaching Staff"
                        value={loading ? '...' : (counts.teachingStaff || 0).toLocaleString()}
                        icon={<FaUsers size={16} />}
                        iconColorClass="bg-emerald-50 text-emerald-700"
                        subtext="Faculty Members"
                    />
                    <AdminMetricCard
                        label="Non-Teaching"
                        value={loading ? '...' : (counts.nonTeachingStaff || 0).toLocaleString()}
                        icon={<FaUsers size={16} />}
                        iconColorClass="bg-amber-50 text-amber-700"
                        subtext="Officers & Staff"
                    />
                    <AdminMetricCard
                        label="Administrators"
                        value={loading ? '...' : (counts.admins || 0).toLocaleString()}
                        icon={<FaShieldAlt size={16} />}
                        iconColorClass="bg-purple-50 text-purple-700"
                        subtext="System & Academic"
                    />
                    <AdminMetricCard
                        label="Total Users"
                        value={loading ? '...' : (counts.total || 0).toLocaleString()}
                        icon={<FaUserCheck size={16} />}
                        iconColorClass="bg-indigo-50 text-indigo-700"
                        subtext="System Accounts"
                    />
                    <AdminMetricCard
                        label="Verifications"
                        value={loading ? '...' : (pendingStaffDocs || 0).toLocaleString()}
                        icon={<FaClipboardCheck size={16} />}
                        iconColorClass="bg-rose-50 text-rose-700"
                        subtext="Staff Queue"
                    />
                </div>
            </div>

            {/* ── SECTION 2: Quick Access Modules ── */}
            <div>
                <div className="flex items-center justify-between gap-2 mb-3 px-1">
                    <h2 className="text-xs font-black uppercase tracking-wider text-gray-500">
                        Quick Access & Core Modules
                    </h2>
                    <span className="text-[11px] font-bold text-gray-400">
                        Institutional Workspaces
                    </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    {/* User Management */}
                    <Link
                        to="/admin/users"
                        className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs hover:border-blue-400 hover:shadow-sm transition-all group flex flex-col justify-between"
                    >
                        <div>
                            <div className="flex items-center justify-between mb-2.5">
                                <div className="p-2.5 bg-blue-50 text-blue-700 rounded-xl group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                    <FaUsers size={18} />
                                </div>
                                <span className="text-[11px] font-bold text-gray-400 group-hover:text-blue-600 transition-colors">
                                    {(counts.total || 0).toLocaleString()} Accounts
                                </span>
                            </div>
                            <h3 className="text-sm font-black text-gray-900 group-hover:text-blue-700 transition-colors">
                                User Management
                            </h3>
                            <p className="text-xs text-gray-500 font-medium mt-1 line-clamp-2">
                                University member registry, roles, student cohorts, and staff profiles.
                            </p>
                        </div>
                        <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs font-bold text-blue-600">
                            <span>Open Directory</span>
                            <FaArrowRight size={10} className="group-hover:translate-x-1 transition-transform" />
                        </div>
                    </Link>

                    {/* Staff Verification */}
                    {(isSuperAdmin || isSystemAdmin) && (
                        <Link
                            to="/admin/staff-verification"
                            className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs hover:border-blue-400 hover:shadow-sm transition-all group flex flex-col justify-between"
                        >
                            <div>
                                <div className="flex items-center justify-between mb-2.5">
                                    <div className="p-2.5 bg-rose-50 text-rose-700 rounded-xl group-hover:bg-rose-600 group-hover:text-white transition-colors">
                                        <FaClipboardCheck size={18} />
                                    </div>
                                    <AdminStatusBadge status={pendingStaffDocs > 0 ? `${pendingStaffDocs} Queue` : 'Clear'} />
                                </div>
                                <h3 className="text-sm font-black text-gray-900 group-hover:text-rose-700 transition-colors">
                                    Staff Verification
                                </h3>
                                <p className="text-xs text-gray-500 font-medium mt-1 line-clamp-2">
                                    Review and certify teaching and non-teaching credential submissions.
                                </p>
                            </div>
                            <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs font-bold text-rose-600">
                                <span>Review Queue</span>
                                <FaArrowRight size={10} className="group-hover:translate-x-1 transition-transform" />
                            </div>
                        </Link>
                    )}

                    {/* Timetable */}
                    {(isSuperAdmin || isAcademicAdmin) && (
                        <Link
                            to="/admin/timetable"
                            className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs hover:border-blue-400 hover:shadow-sm transition-all group flex flex-col justify-between"
                        >
                            <div>
                                <div className="flex items-center justify-between mb-2.5">
                                    <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                                        <FaClock size={18} />
                                    </div>
                                    <span className="text-[11px] font-bold text-gray-400">Institutional</span>
                                </div>
                                <h3 className="text-sm font-black text-gray-900 group-hover:text-emerald-700 transition-colors">
                                    Timetable Management
                                </h3>
                                <p className="text-xs text-gray-500 font-medium mt-1 line-clamp-2">
                                    Department schedules, division slot allocations, and timetable audit.
                                </p>
                            </div>
                            <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs font-bold text-emerald-600">
                                <span>View Timetables</span>
                                <FaArrowRight size={10} className="group-hover:translate-x-1 transition-transform" />
                            </div>
                        </Link>
                    )}

                    {/* Academic Calendar */}
                    {(isSuperAdmin || isAcademicAdmin) && (
                        <Link
                            to="/admin/academic-calendar"
                            className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs hover:border-blue-400 hover:shadow-sm transition-all group flex flex-col justify-between"
                        >
                            <div>
                                <div className="flex items-center justify-between mb-2.5">
                                    <div className="p-2.5 bg-amber-50 text-amber-700 rounded-xl group-hover:bg-amber-600 group-hover:text-white transition-colors">
                                        <FaCalendarAlt size={18} />
                                    </div>
                                    <span className="text-[11px] font-bold text-gray-400">Official</span>
                                </div>
                                <h3 className="text-sm font-black text-gray-900 group-hover:text-amber-700 transition-colors">
                                    Academic Calendar
                                </h3>
                                <p className="text-xs text-gray-500 font-medium mt-1 line-clamp-2">
                                    University events, examination windows, and official holidays.
                                </p>
                            </div>
                            <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs font-bold text-amber-600">
                                <span>Manage Events</span>
                                <FaArrowRight size={10} className="group-hover:translate-x-1 transition-transform" />
                            </div>
                        </Link>
                    )}

                    {/* Subject Master */}
                    {(isSuperAdmin || isAcademicAdmin) && (
                        <Link
                            to="/admin/subject-master"
                            className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs hover:border-blue-400 hover:shadow-sm transition-all group flex flex-col justify-between"
                        >
                            <div>
                                <div className="flex items-center justify-between mb-2.5">
                                    <div className="p-2.5 bg-purple-50 text-purple-700 rounded-xl group-hover:bg-purple-600 group-hover:text-white transition-colors">
                                        <FaBookOpen size={18} />
                                    </div>
                                    <span className="text-[11px] font-bold text-gray-400">Curriculum</span>
                                </div>
                                <h3 className="text-sm font-black text-gray-900 group-hover:text-purple-700 transition-colors">
                                    Subject Master
                                </h3>
                                <p className="text-xs text-gray-500 font-medium mt-1 line-clamp-2">
                                    Program → Course → Department hierarchy and curriculum mapping.
                                </p>
                            </div>
                            <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs font-bold text-purple-600">
                                <span>Curriculum Master</span>
                                <FaArrowRight size={10} className="group-hover:translate-x-1 transition-transform" />
                            </div>
                        </Link>
                    )}

                    {/* Campus Facilities */}
                    {(isSuperAdmin || isDeptAdmin || isSystemAdmin) && (
                        <Link
                            to="/admin/facilities"
                            className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs hover:border-blue-400 hover:shadow-sm transition-all group flex flex-col justify-between"
                        >
                            <div>
                                <div className="flex items-center justify-between mb-2.5">
                                    <div className="p-2.5 bg-teal-50 text-teal-700 rounded-xl group-hover:bg-teal-600 group-hover:text-white transition-colors">
                                        <FaBuilding size={18} />
                                    </div>
                                    <span className="text-[11px] font-bold text-gray-400">Infrastructure</span>
                                </div>
                                <h3 className="text-sm font-black text-gray-900 group-hover:text-teal-700 transition-colors">
                                    Campus Facilities
                                </h3>
                                <p className="text-xs text-gray-500 font-medium mt-1 line-clamp-2">
                                    Building structures, floors, rooms, and seat availability inspector.
                                </p>
                            </div>
                            <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs font-bold text-teal-600">
                                <span>Facilities Map</span>
                                <FaArrowRight size={10} className="group-hover:translate-x-1 transition-transform" />
                            </div>
                        </Link>
                    )}

                    {/* Student Complaints */}
                    {isSuperAdmin && (
                        <Link
                            to="/admin/complaints"
                            className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs hover:border-blue-400 hover:shadow-sm transition-all group flex flex-col justify-between"
                        >
                            <div>
                                <div className="flex items-center justify-between mb-2.5">
                                    <div className="p-2.5 bg-rose-50 text-rose-700 rounded-xl group-hover:bg-rose-600 group-hover:text-white transition-colors">
                                        <FaExclamationCircle size={18} />
                                    </div>
                                    <AdminStatusBadge status={pendingComplaints > 0 ? `${pendingComplaints} Open` : 'Clean'} />
                                </div>
                                <h3 className="text-sm font-black text-gray-900 group-hover:text-rose-700 transition-colors">
                                    Student Complaints
                                </h3>
                                <p className="text-xs text-gray-500 font-medium mt-1 line-clamp-2">
                                    Monitor grievances, assign department actions, and record resolution.
                                </p>
                            </div>
                            <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs font-bold text-rose-600">
                                <span>Open Complaints</span>
                                <FaArrowRight size={10} className="group-hover:translate-x-1 transition-transform" />
                            </div>
                        </Link>
                    )}

                    {/* Global Notifications */}
                    {isSuperAdmin && (
                        <Link
                            to="/admin/notifications"
                            className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs hover:border-blue-400 hover:shadow-sm transition-all group flex flex-col justify-between"
                        >
                            <div>
                                <div className="flex items-center justify-between mb-2.5">
                                    <div className="p-2.5 bg-indigo-50 text-indigo-700 rounded-xl group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                                        <FaBullhorn size={18} />
                                    </div>
                                    <span className="text-[11px] font-bold text-gray-400">Broadcast</span>
                                </div>
                                <h3 className="text-sm font-black text-gray-900 group-hover:text-indigo-700 transition-colors">
                                    Global Notifications
                                </h3>
                                <p className="text-xs text-gray-500 font-medium mt-1 line-clamp-2">
                                    Publish administrative circulars, campus notices, and urgent alerts.
                                </p>
                            </div>
                            <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs font-bold text-indigo-600">
                                <span>Broadcast Notice</span>
                                <FaArrowRight size={10} className="group-hover:translate-x-1 transition-transform" />
                            </div>
                        </Link>
                    )}
                </div>
            </div>

            {/* ── SECTION 3: Operational Status & Recent Activity ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* 1. Pending Actions Requiring Review */}
                <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between gap-2 pb-3 border-b border-gray-100 mb-3">
                            <h3 className="text-xs font-black uppercase tracking-wider text-gray-700 flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                                <span>Pending Administrative Actions</span>
                            </h3>
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-50 text-amber-800 rounded-md border border-amber-100">
                                {pendingStaffDocs + pendingComplaints} Total
                            </span>
                        </div>

                        <div className="space-y-2.5">
                            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between text-xs">
                                <div>
                                    <p className="font-bold text-gray-900">Staff Credentials Verification</p>
                                    <p className="text-[11px] text-gray-500">{pendingStaffDocs} document(s) in verification queue</p>
                                </div>
                                <Link
                                    to="/admin/staff-verification"
                                    className="px-2.5 py-1 bg-white border border-gray-200 text-blue-700 font-bold rounded-lg text-[11px] hover:bg-blue-50 transition"
                                >
                                    Review
                                </Link>
                            </div>

                            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between text-xs">
                                <div>
                                    <p className="font-bold text-gray-900">Student Grievances</p>
                                    <p className="text-[11px] text-gray-500">{pendingComplaints} unresolved issue(s) reported</p>
                                </div>
                                <Link
                                    to="/admin/complaints"
                                    className="px-2.5 py-1 bg-white border border-gray-200 text-blue-700 font-bold rounded-lg text-[11px] hover:bg-blue-50 transition"
                                >
                                    Review
                                </Link>
                            </div>
                        </div>
                    </div>

                    <div className="pt-3 mt-3 border-t border-gray-100 text-[11px] text-gray-400 font-medium">
                        All pending operational requests require administrator authorization.
                    </div>
                </div>

                {/* 2. System Status & Security Profile */}
                <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between gap-2 pb-3 border-b border-gray-100 mb-3">
                            <h3 className="text-xs font-black uppercase tracking-wider text-gray-700 flex items-center gap-2">
                                <FaCog className="text-blue-600" />
                                <span>System & Security Health</span>
                            </h3>
                            <AdminStatusBadge status={systemConfig?.maintenanceMode ? 'Maintenance' : 'Active'} />
                        </div>

                        <div className="space-y-2 text-xs font-medium text-gray-600">
                            <div className="flex items-center justify-between py-1.5 border-b border-gray-50">
                                <span className="text-gray-500">Portal Instance</span>
                                <span className="font-bold text-gray-900">{systemConfig?.portalName || 'UniHub University Portal'}</span>
                            </div>
                            <div className="flex items-center justify-between py-1.5 border-b border-gray-50">
                                <span className="text-gray-500">Session Security</span>
                                <span className="font-bold text-gray-900">{systemConfig?.sessionTimeoutMinutes || 60} min timeout</span>
                            </div>
                            <div className="flex items-center justify-between py-1.5 border-b border-gray-50">
                                <span className="text-gray-500">Max Login Retries</span>
                                <span className="font-bold text-gray-900">{systemConfig?.maxLoginAttempts || 5} attempts</span>
                            </div>
                            <div className="flex items-center justify-between py-1.5">
                                <span className="text-gray-500">Maintenance Mode</span>
                                <span className={`font-bold ${systemConfig?.maintenanceMode ? 'text-amber-600' : 'text-emerald-700'}`}>
                                    {systemConfig?.maintenanceMode ? 'Enabled' : 'Disabled (Operational)'}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="pt-3 mt-3 border-t border-gray-100">
                        <Link
                            to="/admin/system-configuration"
                            className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center justify-between group"
                        >
                            <span>Open System Configuration</span>
                            <FaArrowRight size={10} className="group-hover:translate-x-0.5 transition-transform" />
                        </Link>
                    </div>
                </div>

                {/* 3. Recent Broadcasts & Notices */}
                <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between gap-2 pb-3 border-b border-gray-100 mb-3">
                            <h3 className="text-xs font-black uppercase tracking-wider text-gray-700 flex items-center gap-2">
                                <FaBell className="text-blue-600" />
                                <span>Recent Broadcasts</span>
                            </h3>
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-50 text-blue-700 rounded-md">
                                {recentNotifications.length} Recent
                            </span>
                        </div>

                        {recentNotifications.length === 0 ? (
                            <div className="py-6 text-center text-xs text-gray-400 font-medium">
                                No recent broadcasts published.
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {recentNotifications.slice(0, 3).map((n, i) => (
                                    <div key={n._id || i} className="p-2.5 bg-gray-50 rounded-xl border border-gray-100 text-xs">
                                        <div className="flex items-center justify-between text-[10px] font-bold text-gray-400 mb-0.5">
                                            <span className="text-blue-600">{n.targetPosition || n.source || 'Campus'}</span>
                                            <span>{n.createdAt ? new Date(n.createdAt).toLocaleDateString('en-GB') : 'Recent'}</span>
                                        </div>
                                        <h4 className="font-bold text-gray-900 truncate">{n.title || 'Broadcast Notification'}</h4>
                                        <p className="text-[11px] text-gray-500 truncate mt-0.5">{n.message}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="pt-3 mt-3 border-t border-gray-100">
                        <Link
                            to="/admin/notifications"
                            className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center justify-between group"
                        >
                            <span>View All Circulars</span>
                            <FaArrowRight size={10} className="group-hover:translate-x-0.5 transition-transform" />
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
