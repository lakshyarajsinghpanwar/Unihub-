import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
    FaChartLine, FaSyncAlt, FaUserGraduate, FaUserCheck, FaBuilding,
    FaChalkboardTeacher, FaUserTie, FaBook, FaCalendarAlt, FaHourglassHalf,
    FaExclamationTriangle
} from 'react-icons/fa';
import {
    BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend
} from 'recharts';

const API = 'http://localhost:5001';

const COLORS = ['#2563eb', '#10b981', '#8b5cf6', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899', '#84cc16'];

const RegistrarStatistics = () => {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [unauthorized, setUnauthorized] = useState(false);

    const [academicYear, setAcademicYear] = useState('');
    const [semester, setSemester] = useState('');
    const [department, setDepartment] = useState('');
    const [course, setCourse] = useState('');
    const [academicYears, setAcademicYears] = useState([]);
    const [departmentsList, setDepartmentsList] = useState([]);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    useEffect(() => {
        const loadMeta = async () => {
            try {
                const [deptRes, yRes] = await Promise.all([
                    axios.get(`${API}/api/academic-master/departments`, config),
                    axios.get(`${API}/api/calendar/years`, config).catch(() => null),
                ]);
                setDepartmentsList(deptRes.data || []);
                setAcademicYears((yRes?.data || []).map((y) => y.label).filter(Boolean));
            } catch (e) { /* best-effort */ }
        };
        loadMeta();
    }, []);

    const fetchStats = useCallback(async () => {
        setLoading(true);
        setError(null);
        setUnauthorized(false);
        try {
            const params = {};
            if (academicYear) params.academicYear = academicYear;
            if (semester) params.semester = semester;
            if (department) params.department = department;
            if (course) params.course = course;
            const res = await axios.get(`${API}/api/registrar/statistics`, { ...config, params });
            setStats(res.data);
        } catch (e) {
            if (e.response?.status === 403) setUnauthorized(true);
            setError(e.response?.data?.message || 'Failed to load statistics.');
        } finally {
            setLoading(false);
        }
    }, [academicYear, semester, department, course]);

    useEffect(() => {
        fetchStats();
    }, [fetchStats]);

    const kpis = stats?.kpis || {};
    const charts = stats?.charts || {};

    const kpiCards = [
        { label: 'Total Students', value: kpis.totalStudents, icon: <FaUserGraduate />, cls: 'text-blue-600 bg-blue-50' },
        { label: 'Active Students', value: kpis.activeStudents, icon: <FaUserCheck />, cls: 'text-green-600 bg-green-50' },
        { label: 'Total Departments', value: kpis.totalDepartments, icon: <FaBuilding />, cls: 'text-purple-600 bg-purple-50' },
        { label: 'Teaching Staff', value: kpis.totalTeachingStaff, icon: <FaChalkboardTeacher />, cls: 'text-indigo-600 bg-indigo-50' },
        { label: 'Non-Teaching Staff', value: kpis.totalNonTeachingStaff, icon: <FaUserTie />, cls: 'text-cyan-600 bg-cyan-50' },
        { label: 'Active Courses', value: kpis.activeCourses, icon: <FaBook />, cls: 'text-amber-600 bg-amber-50' },
        { label: 'Current Semester', value: kpis.currentSemester || kpis.currentAcademicYear || '—', icon: <FaCalendarAlt />, cls: 'text-rose-600 bg-rose-50' },
        { label: 'Pending Registrations', value: kpis.pendingRegistrations, icon: <FaHourglassHalf />, cls: 'text-yellow-600 bg-yellow-50' },
    ];

    const renderBar = (data, title) => (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-sm font-black text-gray-900 mb-4">{title}</h3>
            {data && data.length ? (
                <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="value" fill="#2563eb" radius={[6, 6, 0, 0]} />
                    </BarChart>
                </ResponsiveContainer>
            ) : <p className="text-xs text-gray-400 py-10 text-center">No data</p>}
        </div>
    );

    const renderPie = (data, title) => (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-sm font-black text-gray-900 mb-4">{title}</h3>
            {data && data.length ? (
                <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                        <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                            {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Pie>
                        <Tooltip />
                        <Legend />
                    </PieChart>
                </ResponsiveContainer>
            ) : <p className="text-xs text-gray-400 py-10 text-center">No data</p>}
        </div>
    );

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-blue-200">Registrar Office</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Uni Statistics</h1>
                        <p className="text-blue-100 text-sm mt-1">High-level visual analytics of the university, computed live from the database.</p>
                    </div>
                    <button onClick={fetchStats} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl text-sm font-bold transition-all">
                        <FaSyncAlt className={loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                </div>
            </div>

            {unauthorized ? (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-12 text-center">
                    <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                    <h3 className="text-xl font-bold text-red-800">Access Forbidden</h3>
                    <p className="text-sm text-red-600 mt-1">You are not authorized to view statistics (403).</p>
                </div>
            ) : (
                <>
                    {/* Filters */}
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Academic Year</label>
                                <select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                    <option value="">All</option>
                                    {academicYears.map((y) => <option key={y} value={y}>{y}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Semester</label>
                                <select value={semester} onChange={(e) => setSemester(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                    <option value="">All</option>
                                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Department</label>
                                <select value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                    <option value="">All</option>
                                    {departmentsList.map((d) => <option key={d._id || d.name} value={d.name}>{d.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Course</label>
                                <input value={course} onChange={(e) => setCourse(e.target.value)} placeholder="e.g. B.Tech" className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700" />
                            </div>
                        </div>
                    </div>

                    {loading ? (
                        <div className="p-16 flex flex-col items-center justify-center text-gray-400">
                            <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
                            <p className="text-sm font-bold">Loading Statistics...</p>
                        </div>
                    ) : error ? (
                        <div className="p-16 text-center">
                            <FaExclamationTriangle className="mx-auto text-4xl mb-3 text-red-300" />
                            <p className="text-base font-bold text-red-600">{error}</p>
                        </div>
                    ) : (
                        <>
                            {/* KPI cards */}
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                                {kpiCards.map((k, i) => (
                                    <div key={i} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex items-center gap-4">
                                        <div className={`p-3 rounded-full ${k.cls}`}>{k.icon}</div>
                                        <div>
                                            <p className="text-2xl font-black text-gray-900">{k.value ?? '—'}</p>
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mt-0.5">{k.label}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Charts */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                {renderBar(charts.studentsByDepartment, 'Students by Department')}
                                {renderPie(charts.studentsByProgram, 'Students by Program')}
                                {renderBar(charts.studentsByYear, 'Students by Year')}
                                {renderBar(charts.studentsBySemester, 'Students by Semester')}
                                {renderPie(charts.registrationStatusDist, 'Registration Status Distribution')}
                                {renderPie(charts.studentStatusDist, 'Student Status Distribution')}
                            </div>
                        </>
                    )}
                </>
            )}
        </div>
    );
};

export default RegistrarStatistics;
