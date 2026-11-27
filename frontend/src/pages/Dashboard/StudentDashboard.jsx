import { useState, useEffect, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import { Link } from 'react-router-dom';
import { 
    FaBookOpen, FaCalendarAlt, FaArrowRight, FaExternalLinkAlt, FaChevronRight
} from 'react-icons/fa';
import axios from 'axios';
import useAuth from '../../hooks/useAuth';
import DashboardModuleGrid from '../../components/Dashboard/DashboardModuleGrid';
import NotificationPanel from '../../components/Common/NotificationPanel';
import useNotifications from '../../hooks/useNotifications';

const SLOT_TIMINGS = {
    1: '09:30 - 10:20',
    2: '10:25 - 11:15',
    3: '11:20 - 12:10',
    4: '12:50 - 01:40',
    5: '01:45 - 02:35',
    6: '02:40 - 03:30'
};

const formatExamDate = (exam) => {
    if (!exam) return 'Date to be announced';
    const rawDate = exam.examDate || exam.date;
    if (!rawDate) return 'Date to be announced';
    const parsed = new Date(rawDate);
    if (isNaN(parsed.getTime())) return 'Date to be announced';
    return parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const StudentDashboard = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const authHeaders = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [recentNotes, setRecentNotes] = useState([]);
    const [timetable, setTimetable] = useState(null);
    const [attendanceRecords, setAttendanceRecords] = useState([]);
    const [fees, setFees] = useState([]);
    const [upcomingExams, setUpcomingExams] = useState([]);
    const [loadingSummary, setLoadingSummary] = useState(true);

    // Shared notification system
    const notifHook = useNotifications('student');

    const todayDayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()];

    useEffect(() => {
        const loadDashboardData = async () => {
            try {
                // Fetch academic notes
                const notesRes = await axios.get(`${API_BASE_URL}/api/academic/notes`).catch(() => ({ data: [] }));
                setRecentNotes((notesRes.data || []).slice(0, 4));

                // Fetch personalized real academic data in parallel
                const [ttRes, attRes, feesRes, examsRes] = await Promise.all([
                    axios.get(`${API_BASE_URL}/api/timetable/student-view`, authHeaders).catch(() => ({ data: null })),
                    axios.get(`${API_BASE_URL}/api/academic/student/attendance`, authHeaders).catch(() => ({ data: [] })),
                    axios.get(`${API_BASE_URL}/api/finance/me`, authHeaders).catch(() => ({ data: [] })),
                    axios.get(`${API_BASE_URL}/api/exams/student`, authHeaders).catch(() => ({ data: [] }))
                ]);

                if (ttRes.data) setTimetable(ttRes.data);
                if (Array.isArray(attRes.data)) setAttendanceRecords(attRes.data);
                if (Array.isArray(feesRes.data)) setFees(feesRes.data);
                if (Array.isArray(examsRes.data)) setUpcomingExams(examsRes.data);
            } catch (error) {
                console.error('Failed to load dashboard elements', error);
            } finally {
                setLoadingSummary(false);
            }
        };

        if (token) {
            loadDashboardData();
        }
    }, [token, authHeaders]);

    // Sync Navbar bell after any notification mutation
    useEffect(() => {
        if (typeof window.__refreshNavbarUnreadCount === 'function') {
            window.__refreshNavbarUnreadCount();
        }
    }, [notifHook.unreadCount]);

    // Calculate today's classes from real timetable
    const todayClasses = useMemo(() => {
        if (!timetable?.schedule || !Array.isArray(timetable.schedule)) return [];
        const dayPlan = timetable.schedule.find(d => d.day === todayDayName);
        if (!dayPlan || !Array.isArray(dayPlan.slots)) return [];
        return dayPlan.slots.filter(s => !s.isEmpty && s.subject);
    }, [timetable, todayDayName]);

    // Calculate real attendance stats
    const attendanceStats = useMemo(() => {
        if (!attendanceRecords || attendanceRecords.length === 0) return null;
        const total = attendanceRecords.length;
        const present = attendanceRecords.filter(r => r.status === 'Present' || r.status === 'Late').length;
        const absent = attendanceRecords.filter(r => r.status === 'Absent').length;
        const percentage = total > 0 ? Math.round((present / total) * 100) : 0;
        let statusLabel = 'Good';
        let statusBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';

        if (percentage < 75 && percentage >= 65) {
            statusLabel = 'Average';
            statusBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        } else if (percentage < 65) {
            statusLabel = 'Low Attendance';
            statusBadgeClass = 'bg-rose-50 text-rose-700 border-rose-200';
        }

        return { total, present, absent, percentage, statusLabel, statusBadgeClass };
    }, [attendanceRecords]);

    // Determine the next urgent academic item (Exam or Fees Due)
    const nextAcademicItem = useMemo(() => {
        // 1. Check for pending fee due
        const pendingFee = fees.find(f => (f.dueAmount || 0) > 0);
        if (pendingFee) {
            return {
                type: 'fee',
                title: 'Fees Due',
                primaryText: `₹${(pendingFee.dueAmount || 0).toLocaleString('en-IN')}`,
                secondaryText: pendingFee.dueDate 
                    ? `Due ${new Date(pendingFee.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
                    : 'Payment Due',
                badge: pendingFee.status || 'Partially Paid',
                badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
                link: '/student/fees',
                linkText: 'View Fees'
            };
        }

        // 2. Check for upcoming exam
        if (upcomingExams.length > 0) {
            const sortedExams = [...upcomingExams]
                .filter(e => e && (e.examDate || e.date))
                .sort((a, b) => {
                    const da = new Date(a.examDate || a.date || 0);
                    const db = new Date(b.examDate || b.date || 0);
                    return da - db;
                });
            const nextExam = sortedExams[0];
            if (nextExam) {
                const formattedDate = formatExamDate(nextExam);
                return {
                    type: 'exam',
                    title: 'Upcoming Exam',
                    primaryText: nextExam.subject || 'Examination',
                    secondaryText: `${formattedDate} • ${nextExam.startTime || '9:00 AM'}`,
                    badge: nextExam.examType || 'Exam',
                    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
                    link: '/student/exams',
                    linkText: 'View Schedule'
                };
            }
        }

        return null;
    }, [fees, upcomingExams]);

    // Navigation links are now handled inside NotificationPanel

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-12">
            {/* ── Page Header ── */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 sm:p-6 rounded-2xl border border-gray-200/80 shadow-xs">
                <div>
                    <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                        Welcome back, {user?.name?.split(' ')[0] || 'Student'}
                    </h1>
                    <p className="text-xs text-gray-500 font-medium mt-1 flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-gray-800">{user?.enrollmentNo || 'Student Portal'}</span>
                        <span>•</span>
                        <span>{user?.department || 'Department of Technology'}</span>
                        <span>•</span>
                        <span className="text-blue-600 font-semibold">{user?.course || 'B.Tech'} Sem {user?.semester || 1}</span>
                    </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-100 shrink-0">
                    <FaCalendarAlt className="text-blue-600" />
                    <span>{new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </div>
            </div>

            {/* ── SECTION 1: Personalized Summary ("Today / Next" Area) ── */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1. Today's Classes */}
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200/80 shadow-xs flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-blue-700">
                                <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                                <span>Today ({todayDayName})</span>
                            </div>
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-50 text-blue-700 rounded-md border border-blue-100">
                                {todayClasses.length} Scheduled
                            </span>
                        </div>

                        {loadingSummary ? (
                            <div className="space-y-2 py-3 animate-pulse">
                                <div className="h-4 bg-gray-100 rounded w-2/3"></div>
                                <div className="h-3 bg-gray-100 rounded w-1/2"></div>
                            </div>
                        ) : todayClasses.length === 0 ? (
                            <div className="py-4 text-center">
                                <p className="text-xs font-semibold text-gray-600">No classes scheduled today.</p>
                                <p className="text-[11px] text-gray-400 mt-0.5">Enjoy your free time or revise class notes.</p>
                            </div>
                        ) : (
                            <div className="space-y-2.5 mb-2">
                                {todayClasses.slice(0, 2).map((slot, idx) => (
                                    <div key={idx} className="p-2.5 bg-gray-50/80 rounded-xl border border-gray-100 text-xs">
                                        <div className="flex items-center justify-between text-[10px] font-bold text-gray-400 mb-0.5">
                                            <span>{SLOT_TIMINGS[slot.slotNumber] || `Slot ${slot.slotNumber}`}</span>
                                            <span className="text-blue-600 font-semibold">{slot.roomName ? `${slot.roomName}${slot.buildingName ? ` · ${slot.buildingName}` : ''}` : 'Classroom'}</span>
                                        </div>
                                        <h4 className="font-bold text-gray-900 truncate">{slot.subject}</h4>
                                        <p className="text-[11px] text-gray-500 truncate mt-0.5">Prof. {slot.teachingStaffName || 'Faculty'}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="pt-2 border-t border-gray-100">
                        <Link 
                            to="/student/timetable" 
                            className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center justify-between group"
                        >
                            <span>View Timetable</span>
                            <FaArrowRight size={10} className="group-hover:translate-x-0.5 transition-transform" />
                        </Link>
                    </div>
                </div>

                {/* 2. Attendance Snapshot */}
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200/80 shadow-xs flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-teal-700">
                                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                                <span>Attendance</span>
                            </div>
                            {attendanceStats && (
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${attendanceStats.statusBadgeClass}`}>
                                    {attendanceStats.statusLabel}
                                </span>
                            )}
                        </div>

                        {loadingSummary ? (
                            <div className="space-y-2 py-3 animate-pulse">
                                <div className="h-6 bg-gray-100 rounded w-1/3"></div>
                                <div className="h-3 bg-gray-100 rounded w-1/2"></div>
                            </div>
                        ) : attendanceStats ? (
                            <div className="space-y-2 py-1">
                                <div className="flex items-baseline gap-2">
                                    <span className="text-3xl font-black text-gray-900 tracking-tight">
                                        {attendanceStats.percentage}%
                                    </span>
                                    <span className="text-xs font-medium text-gray-500">overall presence</span>
                                </div>
                                <p className="text-xs text-gray-600 font-medium">
                                    <strong className="text-emerald-600 font-bold">{attendanceStats.present} Present</strong> • <span className="text-rose-600 font-bold">{attendanceStats.absent} Absent</span> ({attendanceStats.total} total sessions)
                                </p>
                            </div>
                        ) : (
                            <div className="py-4 text-center">
                                <p className="text-xs font-semibold text-gray-600">No attendance logged yet.</p>
                                <p className="text-[11px] text-gray-400 mt-0.5">Records will reflect as faculty submit daily sheets.</p>
                            </div>
                        )}
                    </div>

                    <div className="pt-2 border-t border-gray-100">
                        <Link 
                            to="/student/attendance" 
                            className="text-xs font-bold text-teal-700 hover:text-teal-800 flex items-center justify-between group"
                        >
                            <span>View Attendance</span>
                            <FaArrowRight size={10} className="group-hover:translate-x-0.5 transition-transform" />
                        </Link>
                    </div>
                </div>

                {/* 3. Next Important Academic Item (Fee / Exam) */}
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200/80 shadow-xs flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-indigo-700">
                                <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
                                <span>{nextAcademicItem?.title || 'Academic Notice'}</span>
                            </div>
                            {nextAcademicItem?.badge && (
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${nextAcademicItem.badgeClass}`}>
                                    {nextAcademicItem.badge}
                                </span>
                            )}
                        </div>

                        {loadingSummary ? (
                            <div className="space-y-2 py-3 animate-pulse">
                                <div className="h-5 bg-gray-100 rounded w-1/2"></div>
                                <div className="h-3 bg-gray-100 rounded w-3/4"></div>
                            </div>
                        ) : nextAcademicItem ? (
                            <div className="space-y-1.5 py-1">
                                <h3 className="text-xl font-black text-gray-900 truncate">
                                    {nextAcademicItem.primaryText}
                                </h3>
                                <p className="text-xs font-medium text-gray-600">
                                    {nextAcademicItem.secondaryText}
                                </p>
                            </div>
                        ) : (
                            <div className="py-4 text-center">
                                <p className="text-xs font-semibold text-gray-600">All academic dues & exams clear</p>
                                <p className="text-[11px] text-gray-400 mt-0.5">No upcoming exam deadlines or fees due.</p>
                            </div>
                        )}
                    </div>

                    <div className="pt-2 border-t border-gray-100">
                        <Link 
                            to={nextAcademicItem?.link || '/student/academics'} 
                            className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center justify-between group"
                        >
                            <span>{nextAcademicItem?.linkText || 'Open Portal'}</span>
                            <FaArrowRight size={10} className="group-hover:translate-x-0.5 transition-transform" />
                        </Link>
                    </div>
                </div>
            </div>

            {/* ── SECTION 2: Quick Access Services Grid ── */}
            <DashboardModuleGrid title="Quick Access & Services" />

            {/* ── SECTION 3: 2-Column Overview (Academic Resources & Recent Notifications) ── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left Column: Academic Resources Widget */}
                <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden flex flex-col justify-between">
                    <div>
                        <div className="px-5 py-3.5 border-b border-gray-100 bg-gray-50/70 flex items-center justify-between">
                            <div className="flex items-center gap-2 font-black text-gray-900 text-xs sm:text-sm">
                                <FaBookOpen className="text-blue-600" />
                                <span>Academic Resources</span>
                            </div>
                            <Link to="/student/academics" className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1">
                                <span>All Materials</span>
                                <FaChevronRight size={9} />
                            </Link>
                        </div>

                        {recentNotes.length === 0 ? (
                            <div className="p-8 text-center text-gray-400 space-y-1">
                                <FaBookOpen size={24} className="text-gray-300 mx-auto mb-2" />
                                <p className="text-xs font-semibold text-gray-600">No recent notes available</p>
                                <p className="text-[11px] text-gray-400">Class study handouts will appear here when posted.</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-100">
                                {recentNotes.map(note => (
                                    <div key={note._id} className="p-3.5 sm:p-4 hover:bg-gray-50/60 transition-colors flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100 inline-block mb-1">
                                                {note.subject}
                                            </span>
                                            <h4 className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                                                {note.title}
                                            </h4>
                                            <p className="text-[11px] text-gray-400 mt-0.5 truncate">
                                                Prof. {note.faculty?.name || 'Faculty'}
                                            </p>
                                        </div>

                                        <Link
                                            to="/student/academics"
                                            className="px-3 py-1.5 bg-gray-50 hover:bg-blue-50 text-gray-700 hover:text-blue-700 rounded-xl text-xs font-bold border border-gray-200 hover:border-blue-200 transition-all flex items-center gap-1 shrink-0"
                                        >
                                            <span>Open</span>
                                            <FaExternalLinkAlt size={9} />
                                        </Link>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="p-3 bg-gray-50/70 border-t border-gray-100 text-center">
                        <Link to="/student/academics" className="text-xs font-bold text-gray-600 hover:text-blue-600 transition">
                            Explore full course library & AI analysis →
                        </Link>
                    </div>
                </div>

                {/* Right Column: Recent Notifications Feed */}
                <div id="notifications-section" className="outline-none focus:outline-none focus:ring-0 ring-0">
                    <NotificationPanel
                        {...notifHook}
                        userRole="student"
                        maxVisible={6}
                    />
                </div>
            </div>
        </div>
    );
};

export default StudentDashboard;
