import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    FaChalkboardTeacher, FaUserCheck, FaBullhorn, FaBell, FaFileAlt,
    FaChartLine, FaCalendarAlt, FaClipboardCheck, FaUniversity,
    FaUserTie, FaArrowRight, FaClock, FaCheckCircle, FaDoorOpen
} from 'react-icons/fa';
import axios from 'axios';
import useAuth from '../../hooks/useAuth';
import { getFacultyFeatures } from '../../constants/facultyPositionFeatures';

const API_BASE = 'http://localhost:5001/api';

const POSITION_COLORS = {
    'HOD': 'bg-purple-50 text-purple-700 border-purple-200',
    'Dean': 'bg-indigo-50 text-indigo-700 border-indigo-200',
    'Professor': 'bg-blue-50 text-blue-700 border-blue-200',
    'Associate Professor': 'bg-sky-50 text-sky-700 border-sky-200',
    'Assistant Professor': 'bg-teal-50 text-teal-700 border-teal-200',
    'Lecturer': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Teaching Assistant': 'bg-amber-50 text-amber-700 border-amber-200',
    'Lab Instructor': 'bg-rose-50 text-rose-700 border-rose-200'
};

const FEATURE_ACCENTS = {
    purple: { iconBg: 'bg-purple-50 text-purple-600 group-hover:bg-purple-600 group-hover:text-white', border: 'hover:border-purple-200' },
    blue: { iconBg: 'bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white', border: 'hover:border-blue-200' },
    indigo: { iconBg: 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white', border: 'hover:border-indigo-200' },
    emerald: { iconBg: 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white', border: 'hover:border-emerald-200' },
    yellow: { iconBg: 'bg-amber-50 text-amber-600 group-hover:bg-amber-600 group-hover:text-white', border: 'hover:border-amber-200' },
    teal: { iconBg: 'bg-teal-50 text-teal-600 group-hover:bg-teal-600 group-hover:text-white', border: 'hover:border-teal-200' },
    orange: { iconBg: 'bg-orange-50 text-orange-600 group-hover:bg-orange-600 group-hover:text-white', border: 'hover:border-orange-200' },
    pink: { iconBg: 'bg-pink-50 text-pink-600 group-hover:bg-pink-600 group-hover:text-white', border: 'hover:border-pink-200' },
    cyan: { iconBg: 'bg-cyan-50 text-cyan-600 group-hover:bg-cyan-600 group-hover:text-white', border: 'hover:border-cyan-200' },
    red: { iconBg: 'bg-rose-50 text-rose-600 group-hover:bg-rose-600 group-hover:text-white', border: 'hover:border-rose-200' }
};

const FacultyDashboard = () => {
    const { user } = useAuth();
    const [adminNotifications, setAdminNotifications] = useState([]);
    const [sentNotifications, setSentNotifications] = useState([]);
    const [todaySchedule, setTodaySchedule] = useState([]);
    const [loadingData, setLoadingData] = useState(true);

    const position = user?.facultyPosition || user?.staffPosition || 'Faculty Member';
    const allowedFeatures = getFacultyFeatures(position);
    const positionStyle = POSITION_COLORS[position] || 'bg-blue-50 text-blue-700 border-blue-200';

    useEffect(() => {
        const fetchDashboardData = async () => {
            const token = localStorage.getItem('token');
            if (!token) return;
            const headers = { Authorization: `Bearer ${token}` };

            try {
                // 1. Fetch official faculty notices
                const notifRes = await axios.get(`${API_BASE}/notifications/faculty`, { headers }).catch(() => ({ data: [] }));
                setAdminNotifications(Array.isArray(notifRes.data) ? notifRes.data : []);

                // 2. Fetch sent broadcasts if feature is enabled
                if (allowedFeatures.some(f => f.path === '/faculty/announcements')) {
                    const sentRes = await axios.get(`${API_BASE}/notifications/sent`, { headers }).catch(() => ({ data: [] }));
                    setSentNotifications(Array.isArray(sentRes.data) ? sentRes.data : []);
                }

                // 3. Fetch personal timetable for schedule widget
                const ttRes = await axios.get(`${API_BASE}/timetable/faculty-view`, { headers }).catch(() => ({ data: [] }));
                if (Array.isArray(ttRes.data)) {
                    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                    const currentDay = days[new Date().getDay()];
                    const todaySlots = ttRes.data.filter(s => s.day === currentDay || s.day === 'Monday');
                    setTodaySchedule(todaySlots.slice(0, 4));
                }
            } catch (err) {
                console.error('Error loading dashboard data:', err);
            } finally {
                setLoadingData(false);
            }
        };

        fetchDashboardData();
    }, [position]);

    return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            {/* Top ERP Header Banner */}
            <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-2xl shadow-xs shrink-0">
                        <FaUserTie />
                    </div>
                    <div>
                        <div className="flex items-center gap-3 flex-wrap">
                            <h1 className="text-2xl md:text-3xl font-black text-gray-900">
                                {user?.name || 'Faculty Portal'}
                            </h1>
                            <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${positionStyle}`}>
                                {position}
                            </span>
                        </div>
                        <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-500 font-medium flex-wrap">
                            <span className="flex items-center gap-1.5 text-gray-700 font-semibold">
                                <FaUniversity className="text-gray-400" />
                                {user?.department || 'Department of Computer Science & Engineering'}
                            </span>
                            {user?.staffId && (
                                <>
                                    <span className="text-gray-300">•</span>
                                    <span className="font-mono text-gray-400">ID: {user.staffId}</span>
                                </>
                            )}
                            <span className="text-gray-300">•</span>
                            <span className="text-indigo-600 font-bold">Academic Session 2026-2027</span>
                        </div>
                    </div>
                </div>

                {/* Quick Indicators */}
                <div className="flex items-center gap-3 self-start md:self-auto">
                    <div className="px-4 py-2.5 bg-gray-50 rounded-2xl border border-gray-100 text-center">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Authorized Modules</span>
                        <span className="text-lg font-black text-gray-900">{allowedFeatures.length}</span>
                    </div>
                    <div className="px-4 py-2.5 bg-gray-50 rounded-2xl border border-gray-100 text-center">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Active Alerts</span>
                        <span className="text-lg font-black text-indigo-600">{adminNotifications.length}</span>
                    </div>
                </div>
            </div>

            {/* Department / Position Quick Modules Section */}
            <div>
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-sm font-black uppercase tracking-wider text-gray-400">
                        Academic & Management Features
                    </h2>
                    <span className="text-xs text-gray-400 font-medium">
                        Showing modules for {position}
                    </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {allowedFeatures.map((feature, index) => {
                        const style = FEATURE_ACCENTS[feature.color] || FEATURE_ACCENTS.blue;
                        return (
                            <Link
                                key={index}
                                to={feature.path}
                                className={`bg-white p-5 rounded-2xl border border-gray-100 ${style.border} shadow-xs hover:shadow-md transition-all group flex flex-col justify-between`}
                            >
                                <div className="flex items-start gap-3.5">
                                    <div className={`p-3 rounded-xl ${style.iconBg} transition-all shrink-0 text-base shadow-xs`}>
                                        {feature.icon}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <h3 className="text-sm font-bold text-gray-900 group-hover:text-indigo-600 transition-colors truncate">
                                            {feature.name}
                                        </h3>
                                        <p className="text-xs text-gray-400 font-medium mt-0.5 line-clamp-2">
                                            {feature.description}
                                        </p>
                                    </div>
                                </div>
                                <div className="mt-4 pt-3 border-t border-gray-50 flex items-center justify-between text-xs font-bold text-gray-400 group-hover:text-indigo-600 transition-colors">
                                    <span>Access Module</span>
                                    <FaArrowRight className="text-[10px] transform group-hover:translate-x-0.5 transition-transform" />
                                </div>
                            </Link>
                        );
                    })}

                    {allowedFeatures.length === 0 && (
                        <div className="col-span-full py-16 text-center bg-white rounded-3xl border border-dashed border-gray-200">
                            <p className="text-gray-400 font-bold uppercase tracking-wider text-xs">No active features assigned to this position</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom Section: Communications & Schedules */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Official Notifications Card */}
                <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-6 flex flex-col h-[480px]">
                    <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shadow-xs">
                                <FaBell size={15} />
                            </div>
                            <div>
                                <h3 className="text-base font-black text-gray-900">Institutional Notices</h3>
                                <p className="text-xs text-gray-400 font-medium">Official announcements from central administration</p>
                            </div>
                        </div>
                        <span className="px-2.5 py-1 bg-gray-50 text-gray-600 rounded-lg text-xs font-bold">
                            {adminNotifications.length} Total
                        </span>
                    </div>

                    <div className="flex-1 overflow-y-auto pt-4 space-y-3 pr-1">
                        {adminNotifications.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center p-8">
                                <div className="w-14 h-14 bg-gray-50 text-gray-300 rounded-full flex items-center justify-center mb-3">
                                    <FaBell size={24} />
                                </div>
                                <p className="font-bold text-gray-700 text-sm">No new notices</p>
                                <p className="text-xs text-gray-400 mt-1 max-w-xs">All official messages from central university offices will appear here.</p>
                            </div>
                        ) : (
                            adminNotifications.map(item => (
                                <div key={item._id} className="p-4 bg-gray-50/70 hover:bg-blue-50/40 rounded-2xl border border-gray-100 transition-colors">
                                    <div className="flex justify-between items-start mb-1.5">
                                        <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-md text-[10px] font-black uppercase tracking-wider">
                                            {item.priority || 'Notice'}
                                        </span>
                                        <span className="text-[11px] font-semibold text-gray-400">
                                            {new Date(item.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                                        </span>
                                    </div>
                                    <h4 className="font-bold text-gray-900 text-xs mb-1">{item.title}</h4>
                                    <p className="text-gray-600 text-xs leading-relaxed line-clamp-2">{item.message}</p>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Right Card: Recent Broadcasts (if permitted) or Teaching Schedule Snapshot */}
                {allowedFeatures.some(f => f.path === '/faculty/announcements') ? (
                    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-6 flex flex-col h-[480px]">
                        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shadow-xs">
                                    <FaBullhorn size={15} />
                                </div>
                                <div>
                                    <h3 className="text-base font-black text-gray-900">Recent Class Broadcasts</h3>
                                    <p className="text-xs text-gray-400 font-medium">Alerts dispatched to student divisions</p>
                                </div>
                            </div>
                            <Link
                                to="/faculty/announcements"
                                className="px-3 py-1.5 bg-amber-50 text-amber-700 hover:bg-amber-100 rounded-xl text-xs font-bold transition-colors"
                            >
                                New Broadcast
                            </Link>
                        </div>

                        <div className="flex-1 overflow-y-auto pt-4 space-y-3 pr-1">
                            {sentNotifications.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-center p-8">
                                    <div className="w-14 h-14 bg-gray-50 text-gray-300 rounded-full flex items-center justify-center mb-3">
                                        <FaBullhorn size={24} />
                                    </div>
                                    <p className="font-bold text-gray-700 text-sm">No recent broadcasts</p>
                                    <p className="text-xs text-gray-400 mt-1 max-w-xs">Broadcast urgent notices and coursework updates directly to student cohorts.</p>
                                </div>
                            ) : (
                                sentNotifications.slice(0, 8).map(item => (
                                    <div key={item._id} className="p-4 bg-gray-50/70 hover:bg-amber-50/40 rounded-2xl border border-gray-100 transition-colors">
                                        <div className="flex justify-between items-start mb-1.5">
                                            <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-md text-[10px] font-bold">
                                                {item.targetDivision ? `Div ${item.targetDivision}` : 'All Enrolled Students'}
                                            </span>
                                            <span className="text-[11px] font-semibold text-gray-400">
                                                {new Date(item.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
                                            </span>
                                        </div>
                                        <h4 className="font-bold text-gray-900 text-xs mb-1">{item.title}</h4>
                                        <p className="text-gray-600 text-xs leading-relaxed line-clamp-2">{item.message}</p>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-6 flex flex-col h-[480px]">
                        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shadow-xs">
                                    <FaCalendarAlt size={15} />
                                </div>
                                <div>
                                    <h3 className="text-base font-black text-gray-900">Teaching Schedule Snapshot</h3>
                                    <p className="text-xs text-gray-400 font-medium">Assigned instructional sessions</p>
                                </div>
                            </div>
                            <Link
                                to="/faculty/my-timetable"
                                className="px-3 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-xl text-xs font-bold transition-colors"
                            >
                                Full Schedule
                            </Link>
                        </div>

                        <div className="flex-1 overflow-y-auto pt-4 space-y-3 pr-1">
                            {todaySchedule.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-center p-8">
                                    <div className="w-14 h-14 bg-gray-50 text-gray-300 rounded-full flex items-center justify-center mb-3">
                                        <FaCalendarAlt size={24} />
                                    </div>
                                    <p className="font-bold text-gray-700 text-sm">No scheduled sessions</p>
                                    <p className="text-xs text-gray-400 mt-1 max-w-xs">Your instructional sessions from the published timetable will display here.</p>
                                </div>
                            ) : (
                                todaySchedule.map((slot, i) => (
                                    <div key={i} className="p-4 bg-gray-50/70 rounded-2xl border border-gray-100 flex items-center justify-between">
                                        <div>
                                            <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider block">
                                                {slot.day || 'Scheduled'} • {slot.startTime} - {slot.endTime}
                                            </span>
                                            <h4 className="font-bold text-gray-900 text-xs mt-0.5">{slot.subject}</h4>
                                            <p className="text-xs text-gray-500 font-medium mt-0.5">Division {slot.division}</p>
                                        </div>
                                        <div className="text-right">
                                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${slot.type === 'Lab' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                                                {slot.type || 'Theory'}
                                            </span>
                                            {slot.room && (
                                                <p className="text-[11px] font-bold text-gray-500 mt-1 flex items-center justify-end gap-1">
                                                    <FaDoorOpen className="text-gray-400" /> {slot.room}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default FacultyDashboard;
