import { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import {
    FaChartLine, FaSyncAlt, FaUserGraduate, FaUserCheck, FaBuilding,
    FaChalkboardTeacher, FaUserTie, FaBook, FaCalendarAlt, FaHourglassHalf,
    FaExclamationTriangle, FaUndo, FaSpinner
} from 'react-icons/fa';
import {
    BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from 'recharts';

const API = `${API_BASE_URL}`;

const PALETTE = ['#2563eb', '#3b82f6', '#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#64748b'];

const STATUS_COLORS = {
    // Student Status
    'Active': '#10b981',
    'Inactive': '#94a3b8',
    'Graduated': '#2563eb',
    'Suspended': '#f43f5e',
    'Withdrawn': '#64748b',
    // Registration Status
    'approved': '#10b981',
    'submitted': '#f59e0b',
    'rejected': '#ef4444',
};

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

    const resetFilters = () => {
        setAcademicYear('');
        setSemester('');
        setDepartment('');
        setCourse('');
    };

    const hasActiveFilters = Boolean(academicYear || semester || department || course);

    const kpis = stats?.kpis || {};
    const charts = stats?.charts || {};

    const kpiCards = [
        { label: 'Total Students', value: kpis.totalStudents, icon: <FaUserGraduate />, iconBg: 'bg-blue-50 text-blue-700' },
        { label: 'Active Students', value: kpis.activeStudents, icon: <FaUserCheck />, iconBg: 'bg-emerald-50 text-emerald-700' },
        { label: 'Departments', value: kpis.totalDepartments, icon: <FaBuilding />, iconBg: 'bg-indigo-50 text-indigo-700' },
        { label: 'Teaching Staff', value: kpis.totalTeachingStaff, icon: <FaChalkboardTeacher />, iconBg: 'bg-sky-50 text-sky-700' },
        { label: 'Non-Teaching Staff', value: kpis.totalNonTeachingStaff, icon: <FaUserTie />, iconBg: 'bg-teal-50 text-teal-700' },
        { label: 'Active Courses', value: kpis.activeCourses, icon: <FaBook />, iconBg: 'bg-amber-50 text-amber-700' },
        { label: 'Current Term', value: kpis.currentSemester ? `Sem ${kpis.currentSemester}` : (kpis.currentAcademicYear || '—'), icon: <FaCalendarAlt />, iconBg: 'bg-slate-100 text-slate-700' },
        { label: 'Pending Reg.', value: kpis.pendingRegistrations, icon: <FaHourglassHalf />, iconBg: 'bg-amber-50 text-amber-700' },
    ];

    const renderBarChart = (data, title, subtitle, barColor = '#2563eb') => {
        const total = (data || []).reduce((sum, item) => sum + (Number(item.value) || 0), 0);
        const hasData = data && data.length > 0 && total > 0;

        return (
            <div className="bg-white rounded-lg border border-gray-200 p-3.5 shadow-xs flex flex-col justify-between">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100">
                    <div>
                        <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide">{title}</h3>
                        <p className="text-[11px] text-gray-400 font-medium">{subtitle || `${total} total recorded`}</p>
                    </div>
                    {hasData && (
                        <span className="text-xs font-bold text-gray-700 bg-gray-50 border border-gray-200 px-2 py-0.5 rounded">
                            Total: {total}
                        </span>
                    )}
                </div>

                {hasData ? (
                    <div className="h-[210px] w-full pt-1">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={data} margin={{ top: 10, right: 15, left: -15, bottom: 20 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                <XAxis
                                    dataKey="name"
                                    tick={{ fontSize: 10, fill: '#64748b' }}
                                    interval={0}
                                    tickLine={false}
                                    axisLine={{ stroke: '#cbd5e1' }}
                                    tickFormatter={(val) => (val && val.length > 12 ? `${val.slice(0, 10)}…` : val)}
                                />
                                <YAxis
                                    allowDecimals={false}
                                    tick={{ fontSize: 10, fill: '#64748b' }}
                                    tickLine={false}
                                    axisLine={{ stroke: '#cbd5e1' }}
                                />
                                <Tooltip
                                    formatter={(value) => [`${value} Students`, 'Count']}
                                    labelStyle={{ fontWeight: 'bold', color: '#1e293b' }}
                                    contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '6px', fontSize: '11px', fontWeight: '600' }}
                                />
                                <Bar dataKey="value" fill={barColor} radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                ) : (
                    <div className="h-[210px] flex flex-col items-center justify-center text-gray-400">
                        <p className="text-xs font-semibold text-gray-500">No data available for the selected filters</p>
                    </div>
                )}
            </div>
        );
    };

    const renderDonutChart = (data, title, subtitle, colorMap) => {
        const total = (data || []).reduce((sum, item) => sum + (Number(item.value) || 0), 0);
        const hasData = data && data.length > 0 && total > 0;

        return (
            <div className="bg-white rounded-lg border border-gray-200 p-3.5 shadow-xs flex flex-col justify-between">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100">
                    <div>
                        <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide">{title}</h3>
                        <p className="text-[11px] text-gray-400 font-medium">{subtitle || `${total} total recorded`}</p>
                    </div>
                    {hasData && (
                        <span className="text-xs font-bold text-gray-700 bg-gray-50 border border-gray-200 px-2 py-0.5 rounded">
                            Total: {total}
                        </span>
                    )}
                </div>

                {hasData ? (
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3 h-[210px]">
                        <div className="sm:col-span-7 h-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={data}
                                        dataKey="value"
                                        nameKey="name"
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={45}
                                        outerRadius={75}
                                        paddingAngle={data.length > 1 ? 2 : 0}
                                    >
                                        {data.map((entry, idx) => {
                                            const color = colorMap?.[entry.name] || PALETTE[idx % PALETTE.length];
                                            return <Cell key={`cell-${idx}`} fill={color} />;
                                        })}
                                    </Pie>
                                    <Tooltip
                                        formatter={(value) => [`${value} (${((value / total) * 100).toFixed(0)}%)`, 'Count']}
                                        contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '6px', fontSize: '11px', fontWeight: '600' }}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>

                        <div className="sm:col-span-5 space-y-1 max-h-[190px] overflow-y-auto pr-1">
                            {data.map((entry, idx) => {
                                const color = colorMap?.[entry.name] || PALETTE[idx % PALETTE.length];
                                const pct = total > 0 ? ((entry.value / total) * 100).toFixed(1) : '0';
                                return (
                                    <div key={idx} className="flex items-center justify-between text-xs py-0.5 px-1.5 rounded hover:bg-gray-50 transition-colors">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                                            <span className="truncate text-gray-700 font-medium text-[11px]" title={entry.name}>
                                                {entry.name}
                                            </span>
                                        </div>
                                        <div className="text-right shrink-0 ml-1.5">
                                            <span className="font-bold text-gray-900 text-xs">{entry.value}</span>
                                            <span className="text-[10px] text-gray-400 ml-1">({pct}%)</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ) : (
                    <div className="h-[210px] flex flex-col items-center justify-center text-gray-400">
                        <p className="text-xs font-semibold text-gray-500">No data available for the selected filters</p>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="space-y-3.5">
            {/* ── Compact Header ─────────────────────────────────────────────────── */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-200">
                <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Registrar Office</div>
                    <h1 className="text-xl font-bold text-gray-900 tracking-tight mt-0.5">Uni Statistics</h1>
                    <p className="text-gray-500 text-xs mt-0.5">
                        High-level visual analytics computed from live university data.
                    </p>
                </div>
                <button
                    onClick={fetchStats}
                    disabled={loading}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-md text-xs font-semibold shadow-xs transition-colors self-start sm:self-auto cursor-pointer"
                    title="Refresh live university statistics"
                >
                    <FaSyncAlt size={11} className={loading ? 'animate-spin' : ''} /> Refresh
                </button>
            </div>

            {unauthorized ? (
                <div className="bg-red-50 border border-red-200 rounded-lg p-8 text-center">
                    <FaExclamationTriangle className="mx-auto text-3xl text-red-500 mb-2" />
                    <h3 className="text-sm font-bold text-red-900">Access Forbidden</h3>
                    <p className="text-xs text-red-700 mt-0.5">You are not authorized to view registrar statistics (403).</p>
                </div>
            ) : (
                <>
                    {/* ── Compact Filter Toolbar ────────────────────────────────────── */}
                    <div className="bg-white rounded-lg border border-gray-200 p-3 shadow-xs">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                                Analytics Scope Filters
                            </span>
                            {hasActiveFilters && (
                                <button
                                    onClick={resetFilters}
                                    type="button"
                                    className="flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 transition cursor-pointer"
                                >
                                    <FaUndo size={9} /> Reset Scope
                                </button>
                            )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            <div>
                                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">Academic Year</label>
                                <select
                                    value={academicYear}
                                    onChange={(e) => setAcademicYear(e.target.value)}
                                    className="w-full px-2.5 py-1.5 bg-gray-50/80 border border-gray-200 rounded-md text-xs font-semibold text-gray-800 hover:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500 transition cursor-pointer"
                                >
                                    <option value="">All Academic Years</option>
                                    {academicYears.map((y) => <option key={y} value={y}>{y}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">Semester</label>
                                <select
                                    value={semester}
                                    onChange={(e) => setSemester(e.target.value)}
                                    className="w-full px-2.5 py-1.5 bg-gray-50/80 border border-gray-200 rounded-md text-xs font-semibold text-gray-800 hover:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500 transition cursor-pointer"
                                >
                                    <option value="">All Semesters</option>
                                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Semester {s}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">Department</label>
                                <select
                                    value={department}
                                    onChange={(e) => setDepartment(e.target.value)}
                                    className="w-full px-2.5 py-1.5 bg-gray-50/80 border border-gray-200 rounded-md text-xs font-semibold text-gray-800 hover:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500 transition cursor-pointer"
                                >
                                    <option value="">All Departments</option>
                                    {departmentsList.map((d) => (
                                        <option key={d._id || d.name} value={d.name}>{d.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">Course Filter</label>
                                <input
                                    value={course}
                                    onChange={(e) => setCourse(e.target.value)}
                                    placeholder="e.g. B.Tech"
                                    className="w-full px-2.5 py-1.5 bg-gray-50/80 border border-gray-200 rounded-md text-xs font-semibold text-gray-800 hover:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500 transition"
                                />
                            </div>
                        </div>
                    </div>

                    {loading ? (
                        <div className="p-16 flex flex-col items-center justify-center text-gray-400">
                            <FaSpinner className="animate-spin text-blue-600 mb-2" size={24} />
                            <p className="text-xs font-semibold text-gray-600">Computing live statistics from university database...</p>
                        </div>
                    ) : error ? (
                        <div className="p-8 text-center bg-white rounded-lg border border-gray-200 shadow-xs">
                            <FaExclamationTriangle className="mx-auto text-2xl text-red-500 mb-2" />
                            <p className="text-xs font-bold text-red-700">{error}</p>
                            <button
                                onClick={fetchStats}
                                className="mt-2 px-3 py-1 bg-white border border-gray-200 hover:bg-gray-50 rounded text-xs font-medium text-gray-700 cursor-pointer"
                            >
                                Try Again
                            </button>
                        </div>
                    ) : (
                        <>
                            {/* ── Compact Statistics Grid (8 Metrics) ───────────────────────── */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                {kpiCards.map((k, i) => (
                                    <div
                                        key={i}
                                        className="bg-white rounded-lg p-2.5 border border-gray-200 shadow-xs flex items-center gap-3 h-[74px]"
                                    >
                                        <div className={`p-2 rounded-md shrink-0 ${k.iconBg}`}>
                                            <span className="text-sm">{k.icon}</span>
                                        </div>
                                        <div className="min-w-0">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block truncate">
                                                {k.label}
                                            </span>
                                            <div className="text-lg font-bold text-gray-900 tracking-tight leading-none mt-1">
                                                {k.value ?? '—'}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* ── Compact 2-Column Chart Panels ─────────────────────────────── */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                                {renderBarChart(charts.studentsByDepartment, 'Students by Department', 'Enrollment count across university departments', '#2563eb')}
                                {renderDonutChart(charts.studentsByProgram, 'Students by Program', 'Degree level distribution (UG, PG, PhD)', PALETTE)}
                                {renderBarChart(charts.studentsByYear, 'Students by Academic Year', 'Progression across graduation batches', '#4f46e5')}
                                {renderBarChart(charts.studentsBySemester, 'Students by Current Semester', 'Active enrollment by semester level', '#0284c7')}
                                {renderDonutChart(charts.registrationStatusDist, 'Registration Status Distribution', 'Workflow status of student registrations', STATUS_COLORS)}
                                {renderDonutChart(charts.studentStatusDist, 'Student Status Distribution', 'Enrollment standing across enrolled records', STATUS_COLORS)}
                            </div>
                        </>
                    )}
                </>
            )}
        </div>
    );
};

export default RegistrarStatistics;
