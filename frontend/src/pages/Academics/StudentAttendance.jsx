import { useState, useEffect, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { 
    FaCalendarAlt, FaFilter, FaCheckCircle, FaTimesCircle, 
    FaChartPie, FaBook, FaClock, FaChevronLeft, FaChevronRight,
    FaInfoCircle, FaTimes, FaMapMarkerAlt, FaUserTie, FaFlask, FaExclamationTriangle
} from 'react-icons/fa';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';

const SLOT_PATTERNS = {
    A: [
        { slotNumber: 1, time: '07:30 – 08:20' },
        { slotNumber: 2, time: '08:20 – 09:10' },
        { slotNumber: 3, time: '09:30 – 10:25' },
        { slotNumber: 4, time: '10:25 – 11:20' },
        { slotNumber: 5, time: '12:20 – 01:15' },
        { slotNumber: 6, time: '01:15 – 02:10' }
    ],
    B: [
        { slotNumber: 1, time: '09:30 – 10:25' },
        { slotNumber: 2, time: '10:25 – 11:20' },
        { slotNumber: 3, time: '12:20 – 01:15' },
        { slotNumber: 4, time: '01:15 – 02:10' },
        { slotNumber: 5, time: '02:30 – 03:25' },
        { slotNumber: 6, time: '03:25 – 04:20' }
    ]
};

const ATTENDANCE_THRESHOLD = 75; // University authoritative threshold

const StudentAttendance = () => {
    const { user } = useAuth();
    const [rawAttendance, setRawAttendance] = useState([]);
    const [allSubjects, setAllSubjects] = useState([]);
    const [timetable, setTimetable] = useState(null);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({
        semester: user?.semester || '',
        subject: ''
    });

    // Calendar Navigation State
    const [viewMode, setViewMode] = useState('month'); // 'month' | 'week'
    const [selectedDate, setSelectedDate] = useState(null); // 'YYYY-MM-DD'
    const [currentMonth, setCurrentMonth] = useState(new Date()); // Anchor for month navigation

    // Slot Detail Drawer/Modal State
    const [activeSlotModal, setActiveSlotModal] = useState(null);

    const token = localStorage.getItem('token');
    const authHeaders = useMemo(() => ({
        headers: { Authorization: `Bearer ${token}` }
    }), [token]);

    const attendance = useMemo(() => {
        if (!filters.subject) return rawAttendance;
        return rawAttendance.filter(r => r.subject === filters.subject);
    }, [rawAttendance, filters.subject]);

    const availableSubjects = useMemo(() => {
        if (allSubjects.length > 0) return allSubjects.map(s => s.subjectName).sort();
        return Array.from(new Set(rawAttendance.map(r => r.subject))).sort();
    }, [rawAttendance, allSubjects]);

    useEffect(() => {
        fetchAttendanceAndTimetable();
    }, [filters.semester, filters.subject]);

    const fetchAttendanceAndTimetable = async () => {
        try {
            setLoading(true);
            const { subject, ...apiFilters } = filters;

            // Parallel fetch: Attendance, Subjects, and Published Timetable
            const promises = [
                axios.get(`${API_BASE_URL}/api/academic/student/attendance`, { 
                    params: apiFilters,
                    ...authHeaders 
                }),
                axios.get(`${API_BASE_URL}/api/timetable/student-view`, authHeaders).catch(() => ({ data: null }))
            ];

            if (apiFilters.semester) {
                promises.push(
                    axios.get(`${API_BASE_URL}/api/subjects`, {
                        params: {
                            program: user?.programs,
                            course: user?.course,
                            department: user?.department,
                            specialization: user?.studentSpecialization || 'Core',
                            semester: apiFilters.semester
                        },
                        ...authHeaders
                    }).catch(() => ({ data: [] }))
                );
            }

            const [attRes, ttRes, subRes] = await Promise.all(promises);

            const fetchedRecords = attRes.data || [];
            setRawAttendance(fetchedRecords);
            if (ttRes?.data) setTimetable(ttRes.data);
            if (subRes?.data) setAllSubjects(subRes.data);

            // Default selected date to most recent attendance record or today
            if (fetchedRecords.length > 0) {
                const latestDate = new Date(fetchedRecords[0].date);
                setSelectedDate(formatDateKey(latestDate));
                setCurrentMonth(new Date(latestDate.getFullYear(), latestDate.getMonth(), 1));
            } else {
                const today = new Date();
                setSelectedDate(formatDateKey(today));
                setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1));
            }
        } catch (error) {
            console.error('Failed to fetch attendance', error);
            toast.error('Failed to load attendance data');
        } finally {
            setLoading(false);
        }
    };

    // Calculate Summaries
    const summaries = useMemo(() => {
        const stats = {
            total: attendance.length,
            present: attendance.filter(r => r.status === 'Present').length,
            absent: attendance.filter(r => r.status === 'Absent').length,
            subjects: {}
        };

        const displaySubjects = filters.subject ? [filters.subject] : availableSubjects;
        displaySubjects.forEach(sub => {
            stats.subjects[sub] = { attended: 0, total: 0 };
        });

        attendance.forEach(record => {
            if (stats.subjects[record.subject]) {
                stats.subjects[record.subject].total += 1;
                if (record.status === 'Present') {
                    stats.subjects[record.subject].attended += 1;
                }
            }
        });

        return stats;
    }, [attendance, filters.subject, availableSubjects]);

    const overallPercentage = summaries.total > 0
        ? parseFloat(((summaries.present / summaries.total) * 100).toFixed(1))
        : 0;

    // Status: Good / At Risk / Critical
    const attendanceStatus = useMemo(() => {
        if (summaries.total === 0) return { label: 'No Records', color: 'gray', badge: 'bg-gray-100 text-gray-700' };
        if (overallPercentage >= ATTENDANCE_THRESHOLD) {
            return { label: 'Good Standing', color: 'emerald', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
        }
        if (overallPercentage >= 65) {
            return { label: 'At Risk', color: 'amber', badge: 'bg-amber-50 text-amber-700 border-amber-200' };
        }
        return { label: 'Critical Alert', color: 'red', badge: 'bg-rose-50 text-rose-700 border-rose-200' };
    }, [overallPercentage, summaries.total]);

    // Map date string YYYY-MM-DD -> 6 slot records
    const attendanceByDate = useMemo(() => {
        const map = new Map();
        attendance.forEach(record => {
            const dateKey = formatDateKey(new Date(record.date));
            if (!map.has(dateKey)) {
                map.set(dateKey, Array(6).fill(null));
            }
            const slots = map.get(dateKey);
            const idx = Math.max(0, Math.min(5, (record.slotNumber || 1) - 1));
            slots[idx] = record;
        });
        return map;
    }, [attendance]);

    // Format helper YYYY-MM-DD
    function formatDateKey(dateObj) {
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
        const d = String(dateObj.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    // Days in currentMonth for the calendar
    const calendarDays = useMemo(() => {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();
        const firstDayOfMonth = new Date(year, month, 1);
        const lastDayOfMonth = new Date(year, month + 1, 0);

        // Day of week: 0 (Sun) to 6 (Sat). We align Mon (0) to Sun (6)
        let startDay = firstDayOfMonth.getDay() - 1;
        if (startDay === -1) startDay = 6; // Sunday becomes 6

        const days = [];
        // Previous month padding days
        const prevMonthLastDay = new Date(year, month, 0).getDate();
        for (let i = startDay - 1; i >= 0; i--) {
            const d = new Date(year, month - 1, prevMonthLastDay - i);
            days.push({ date: d, isCurrentMonth: false, dateKey: formatDateKey(d) });
        }

        // Current month days
        for (let day = 1; day <= lastDayOfMonth.getDate(); day++) {
            const d = new Date(year, month, day);
            days.push({ date: d, isCurrentMonth: true, dateKey: formatDateKey(d) });
        }

        // Next month padding to complete 35 or 42 grid cells
        const remaining = (7 - (days.length % 7)) % 7;
        for (let i = 1; i <= remaining; i++) {
            const d = new Date(year, month + 1, i);
            days.push({ date: d, isCurrentMonth: false, dateKey: formatDateKey(d) });
        }

        return days;
    }, [currentMonth]);

    // Navigate Month
    const handlePrevMonth = () => {
        setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    };

    const handleNextMonth = () => {
        setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    };

    const handleJumpToToday = () => {
        const now = new Date();
        setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
        setSelectedDate(formatDateKey(now));
    };

    // Resolve timetable info for clicked slot
    const getSlotTimetableDetails = (slotIdx, dateStr) => {
        const slotNumber = slotIdx + 1;
        const patternKey = timetable?.slotPattern || user?.slotPattern || 'A';
        const patternSlots = SLOT_PATTERNS[patternKey] || SLOT_PATTERNS.A;
        const timeInfo = patternSlots.find(s => s.slotNumber === slotNumber)?.time || 'Time not specified';

        if (!dateStr) return { timeInfo, room: null, isLab: false };

        const dayName = new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long' });
        const daySchedule = timetable?.schedule?.find(d => d.day === dayName);
        const ttSlot = daySchedule?.slots?.[slotIdx];

        return {
            timeInfo,
            room: ttSlot?.roomName || null,
            facultyName: ttSlot?.teachingStaffName || null,
            isLab: ttSlot?.isLab || false,
            subject: ttSlot?.subject || null
        };
    };

    // Slot Click Handler
    const handleSlotClick = (slot, index, dateStr) => {
        if (!slot && index === 3) {
            toast.info('Break Period: No lecture scheduled for this slot.');
            return;
        }
        if (!slot) {
            toast.info('No class scheduled for Slot ' + (index + 1) + '.');
            return;
        }

        const ttDetails = getSlotTimetableDetails(index, dateStr);
        setActiveSlotModal({
            slotNumber: index + 1,
            date: dateStr,
            subject: slot.subject || ttDetails.subject || 'Subject Lecture',
            facultyName: slot.facultyName || ttDetails.facultyName || 'Faculty',
            status: slot.status,
            time: ttDetails.timeInfo,
            room: ttDetails.room || 'Campus Lecture Hall',
            division: slot.division || user?.division || 'A',
            isLab: slot.isLab || ttDetails.isLab || false,
            semester: slot.semester || filters.semester || user?.semester
        });
    };

    // Currently selected date's slots
    const selectedDateSlots = useMemo(() => {
        if (!selectedDate) return Array(6).fill(null);
        return attendanceByDate.get(selectedDate) || Array(6).fill(null);
    }, [selectedDate, attendanceByDate]);

    return (
        <div className="max-w-7xl mx-auto py-6 px-4 space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">Attendance Overview</h1>
                    <p className="text-gray-500 font-medium text-xs sm:text-sm">
                        Academic records and live lecture attendance monitoring
                    </p>
                </div>
                {/* Refined Quick Filter Bar */}
                <div className="flex items-center gap-2.5 bg-white p-1.5 rounded-2xl border border-gray-200 shadow-xs">
                    <div className="flex items-center gap-1.5 pl-2 text-gray-400">
                        <FaFilter size={12} />
                    </div>
                    <select
                        className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold text-gray-800 outline-none focus:ring-2 focus:ring-blue-500"
                        value={filters.semester}
                        onChange={(e) => setFilters(prev => ({ ...prev, semester: e.target.value }))}
                    >
                        <option value="">All Semesters</option>
                        {Array.from({ length: user?.semester || 8 }, (_, i) => i + 1).map(s => (
                            <option key={s} value={s}>Semester {s}</option>
                        ))}
                    </select>
                    <select
                        className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold text-gray-800 outline-none focus:ring-2 focus:ring-blue-500 max-w-[160px] truncate"
                        value={filters.subject}
                        onChange={(e) => setFilters(prev => ({ ...prev, subject: e.target.value }))}
                    >
                        <option value="">All Subjects</option>
                        {availableSubjects.map(sub => (
                            <option key={sub} value={sub}>{sub}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* 1. Compact Statistics Row (Requirement 1) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-100 shadow-xs flex items-center gap-3.5">
                    <div className="w-11 h-11 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center shrink-0">
                        <FaBook size={18} />
                    </div>
                    <div>
                        <p className="text-gray-400 font-bold text-[10px] uppercase tracking-wider">Conducted</p>
                        <h3 className="text-xl sm:text-2xl font-black text-gray-900">{summaries.total}</h3>
                    </div>
                </div>

                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-100 shadow-xs flex items-center gap-3.5">
                    <div className="w-11 h-11 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center shrink-0">
                        <FaCheckCircle size={18} />
                    </div>
                    <div>
                        <p className="text-gray-400 font-bold text-[10px] uppercase tracking-wider">Attended</p>
                        <h3 className="text-xl sm:text-2xl font-black text-emerald-700">{summaries.present}</h3>
                    </div>
                </div>

                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-100 shadow-xs flex items-center gap-3.5">
                    <div className="w-11 h-11 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center shrink-0">
                        <FaTimesCircle size={18} />
                    </div>
                    <div>
                        <p className="text-gray-400 font-bold text-[10px] uppercase tracking-wider">Absent</p>
                        <h3 className="text-xl sm:text-2xl font-black text-rose-700">{summaries.absent}</h3>
                    </div>
                </div>

                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-100 shadow-xs flex items-center gap-3.5">
                    <div className="w-11 h-11 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center shrink-0">
                        <FaChartPie size={18} />
                    </div>
                    <div>
                        <p className="text-gray-400 font-bold text-[10px] uppercase tracking-wider">Overall Rate</p>
                        <h3 className="text-xl sm:text-2xl font-black text-purple-700">{overallPercentage}%</h3>
                    </div>
                </div>
            </div>

            {/* 2. Compact Attendance Status Health Area (Requirement 2) */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-100 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2.5">
                    <div className="flex items-center gap-3">
                        <span className="text-xs font-black text-gray-900 uppercase tracking-wide">
                            Academic Requirement: {ATTENDANCE_THRESHOLD}% Minimum
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider border ${attendanceStatus.badge}`}>
                            {attendanceStatus.label}
                        </span>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-bold text-gray-500">
                        <span className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                            Present: <strong className="text-gray-800">{summaries.present}</strong>
                        </span>
                        <span className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block"></span>
                            Absent: <strong className="text-gray-800">{summaries.absent}</strong>
                        </span>
                        <span className="flex items-center gap-1.5">
                            Rate: <strong className="text-blue-700">{overallPercentage}%</strong>
                        </span>
                    </div>
                </div>
                {/* Visual Progress Bar */}
                <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden relative">
                    <div 
                        className={`h-full transition-all duration-500 ${
                            overallPercentage >= ATTENDANCE_THRESHOLD ? 'bg-emerald-500' :
                            overallPercentage >= 65 ? 'bg-amber-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, overallPercentage))}%` }}
                    />
                    {/* 75% Requirement Marker */}
                    <div 
                        className="absolute top-0 bottom-0 w-0.5 bg-gray-900 z-10"
                        style={{ left: `${ATTENDANCE_THRESHOLD}%` }}
                        title={`Threshold: ${ATTENDANCE_THRESHOLD}%`}
                    />
                </div>
            </div>

            {/* Main Interactive Work Area: Calendar/Date Nav (Left) & Subject Stats (Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* 4 & 5. Date Navigator & Slot View (Lg: 8 cols) */}
                <div className="lg:col-span-8 space-y-4">
                    {/* Calendar Control Header */}
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                                <FaCalendarAlt size={16} />
                            </div>
                            <span className="text-sm font-black text-gray-900">
                                {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={handleJumpToToday}
                                className="px-2.5 py-1 text-xs font-bold text-gray-600 hover:text-blue-600 bg-gray-50 hover:bg-blue-50 rounded-lg transition border border-gray-200"
                            >
                                Today
                            </button>
                            <button
                                type="button"
                                onClick={handlePrevMonth}
                                className="p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition"
                                aria-label="Previous Month"
                            >
                                <FaChevronLeft size={12} />
                            </button>
                            <button
                                type="button"
                                onClick={handleNextMonth}
                                className="p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition"
                                aria-label="Next Month"
                            >
                                <FaChevronRight size={12} />
                            </button>
                        </div>
                    </div>

                    {/* Compact Calendar Month Grid (Req 5) */}
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
                        <div className="grid grid-cols-7 gap-1 text-center mb-2">
                            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                                <span key={day} className="text-[10px] font-black uppercase tracking-wider text-gray-400 py-1">
                                    {day}
                                </span>
                            ))}
                        </div>

                        <div className="grid grid-cols-7 gap-1">
                            {calendarDays.map((item, idx) => {
                                const isSelected = selectedDate === item.dateKey;
                                const dayRecords = attendanceByDate.get(item.dateKey);
                                const hasRecords = dayRecords && dayRecords.some(r => r !== null);
                                
                                // Record status indicator dot: all present vs absent
                                let statusDot = null;
                                if (hasRecords) {
                                    const nonNull = dayRecords.filter(r => r !== null);
                                    const absentCount = nonNull.filter(r => r.status === 'Absent').length;
                                    const dotColor = absentCount === 0 ? 'bg-emerald-500' : (absentCount === nonNull.length ? 'bg-rose-500' : 'bg-amber-500');
                                    statusDot = <span className={`w-1.5 h-1.5 rounded-full ${dotColor} inline-block mx-auto mt-0.5`}></span>;
                                }

                                const isToday = formatDateKey(new Date()) === item.dateKey;

                                return (
                                    <button
                                        key={idx}
                                        type="button"
                                        onClick={() => setSelectedDate(item.dateKey)}
                                        className={`py-2 rounded-xl text-xs font-bold transition flex flex-col items-center justify-center relative ${
                                            isSelected 
                                                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20 font-black' 
                                                : item.isCurrentMonth
                                                    ? 'text-gray-800 hover:bg-blue-50 hover:text-blue-600'
                                                    : 'text-gray-300 hover:bg-gray-50'
                                        } ${isToday && !isSelected ? 'border border-blue-400 font-black text-blue-600' : ''}`}
                                    >
                                        <span>{item.date.getDate()}</span>
                                        {statusDot}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Selected Date Slot Attendance Deck (Req 7, 8, 9, 44) */}
                    <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs space-y-4">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <div className="flex items-center gap-2.5">
                                <FaClock className="text-blue-600" size={15} />
                                <div>
                                    <h3 className="text-sm font-black text-gray-900">
                                        {selectedDate ? new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }) : 'Select Date'}
                                    </h3>
                                    <p className="text-[11px] text-gray-400 font-medium">
                                        Click any active slot to inspect room, instructor, and lecture record
                                    </p>
                                </div>
                            </div>
                            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100">
                                6 Slots Daily
                            </span>
                        </div>

                        {/* 6 Slot Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                            {selectedDateSlots.map((slot, idx) => {
                                const isBreak = !slot && idx === 3;
                                const hasClass = !!slot;
                                const ttInfo = getSlotTimetableDetails(idx, selectedDate);

                                return (
                                    <div
                                        key={idx}
                                        onClick={() => handleSlotClick(slot, idx, selectedDate)}
                                        className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between h-28 select-none ${
                                            hasClass
                                                ? slot.status === 'Present'
                                                    ? 'bg-emerald-50/60 border-emerald-200 hover:border-emerald-400 hover:shadow-xs'
                                                    : 'bg-rose-50/60 border-rose-200 hover:border-rose-400 hover:shadow-xs'
                                                : isBreak
                                                    ? 'bg-amber-50/40 border-amber-200 hover:bg-amber-50/70'
                                                    : 'bg-gray-50/60 border-gray-200/80 hover:bg-gray-100/70'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-gray-400">
                                            <span>Slot {idx + 1}</span>
                                            {slot?.isLab && <FaFlask className="text-purple-600" size={10} title="Lab Session" />}
                                        </div>

                                        <div className="my-1">
                                            {hasClass ? (
                                                <>
                                                    <h4 className="text-xs font-black text-gray-900 line-clamp-1" title={slot.subject}>
                                                        {slot.subject}
                                                    </h4>
                                                    <p className="text-[10px] text-gray-500 font-medium line-clamp-1 mt-0.5">
                                                        {slot.facultyName || ttInfo.facultyName || 'Faculty'}
                                                    </p>
                                                </>
                                            ) : isBreak ? (
                                                <div className="text-center py-2">
                                                    <span className="text-xs font-black text-amber-700">BREAK</span>
                                                    <p className="text-[9px] text-amber-600">Lunch Break</p>
                                                </div>
                                            ) : (
                                                <div className="text-center py-2 text-gray-400">
                                                    <span className="text-xs font-bold">—</span>
                                                    <p className="text-[9px]">No Lecture</p>
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex items-center justify-between pt-1 border-t border-gray-100/60 text-[9px] font-bold">
                                            <span className="text-gray-400 font-mono text-[9px] truncate">
                                                {ttInfo.timeInfo.split('–')[0].trim()}
                                            </span>
                                            {hasClass && (
                                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                                    slot.status === 'Present' ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
                                                }`}>
                                                    {slot.status}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* 3. Subject Statistics List / Table (Lg: 4 cols) (Requirement 3) */}
                <div className="lg:col-span-4 space-y-4">
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="p-2 bg-purple-50 text-purple-600 rounded-xl">
                                <FaBook size={16} />
                            </div>
                            <div>
                                <h2 className="text-sm font-black text-gray-900">Subject Breakdown</h2>
                                <p className="text-[10px] text-gray-400 font-medium">Conducted vs Attended breakdown</p>
                            </div>
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 bg-purple-50 px-2 py-0.5 rounded-lg">
                            {Object.keys(summaries.subjects).length} Courses
                        </span>
                    </div>

                    <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-gray-50/70 border-b border-gray-100 text-[10px] font-black text-gray-400 uppercase tracking-wider">
                                        <th className="px-3.5 py-2.5">Subject</th>
                                        <th className="px-2 py-2.5 text-center">P / Total</th>
                                        <th className="px-3.5 py-2.5 text-right">%</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50 text-xs font-medium">
                                    {Object.entries(summaries.subjects).map(([subject, data]) => {
                                        const hasClasses = data.total > 0;
                                        const pct = hasClasses ? Math.round((data.attended / data.total) * 100) : null;
                                        const isLow = hasClasses && pct < ATTENDANCE_THRESHOLD;

                                        return (
                                            <tr key={subject} className="hover:bg-gray-50/50 transition-colors">
                                                <td className="px-3.5 py-2.5 max-w-[150px]">
                                                    <p className="font-bold text-gray-900 truncate" title={subject}>
                                                        {subject}
                                                    </p>
                                                    {isLow && (
                                                        <span className="text-[9px] font-bold text-rose-500 flex items-center gap-1 mt-0.5">
                                                            <FaExclamationTriangle size={8} /> Below {ATTENDANCE_THRESHOLD}%
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-2 py-2.5 text-center font-semibold text-gray-600 whitespace-nowrap">
                                                    {data.attended} / {data.total}
                                                </td>
                                                <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                                    {hasClasses ? (
                                                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-black ${
                                                            pct >= ATTENDANCE_THRESHOLD
                                                                ? 'bg-emerald-50 text-emerald-700'
                                                                : 'bg-rose-50 text-rose-700'
                                                        }`}>
                                                            {pct}%
                                                        </span>
                                                    ) : (
                                                        <span className="text-gray-400 font-bold text-[11px]" title="Not Started">
                                                            —
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {Object.keys(summaries.subjects).length === 0 && (
                                        <tr>
                                            <td colSpan="3" className="px-4 py-8 text-center text-gray-400 text-xs font-bold">
                                                No enrolled subjects found
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>

            {/* 7 & 8. Authoritative Slot Detail Modal / Popover (Requirements 7, 8, 44) */}
            {activeSlotModal && (
                <div 
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200"
                    onClick={() => setActiveSlotModal(null)}
                >
                    <div 
                        className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl border border-gray-100 space-y-5 animate-in zoom-in-95 duration-150"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <div className="flex items-center gap-2">
                                <span className="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-black uppercase tracking-wider">
                                    Slot {activeSlotModal.slotNumber}
                                </span>
                                <span className={`px-2.5 py-1 rounded-lg text-xs font-black uppercase tracking-wider ${
                                    activeSlotModal.status === 'Present' 
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                                }`}>
                                    {activeSlotModal.status}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActiveSlotModal(null)}
                                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>

                        {/* Subject Title */}
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">
                                {activeSlotModal.isLab ? 'Laboratory Session' : 'Lecture Subject'}
                            </p>
                            <h3 className="text-xl font-black text-gray-900 leading-snug">
                                {activeSlotModal.subject}
                            </h3>
                        </div>

                        {/* Details Grid */}
                        <div className="grid grid-cols-2 gap-3 text-xs bg-gray-50/70 p-4 rounded-2xl border border-gray-100">
                            <div>
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-0.5">Professor</span>
                                <p className="font-bold text-gray-800 flex items-center gap-1.5 truncate">
                                    <FaUserTie className="text-blue-500 shrink-0" size={11} />
                                    {activeSlotModal.facultyName}
                                </p>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-0.5">Room Location</span>
                                <p className="font-bold text-gray-800 flex items-center gap-1.5 truncate">
                                    <FaMapMarkerAlt className="text-rose-500 shrink-0" size={11} />
                                    {activeSlotModal.room}
                                </p>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-0.5">Class Time</span>
                                <p className="font-bold text-gray-800 flex items-center gap-1.5">
                                    <FaClock className="text-purple-500 shrink-0" size={11} />
                                    {activeSlotModal.time}
                                </p>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-0.5">Division / Sem</span>
                                <p className="font-bold text-gray-800">
                                    Div {activeSlotModal.division} • Sem {activeSlotModal.semester}
                                </p>
                            </div>
                        </div>

                        {/* Footer Status Message */}
                        <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 flex items-start gap-2.5 text-xs text-blue-900">
                            <FaInfoCircle className="text-blue-600 shrink-0 mt-0.5" size={13} />
                            <p className="font-medium leading-relaxed">
                                Recorded by faculty on {new Date(activeSlotModal.date + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}. Official University Attendance Ledger.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => setActiveSlotModal(null)}
                            className="w-full py-2.5 bg-gray-900 text-white font-bold text-xs rounded-xl hover:bg-gray-800 transition"
                        >
                            Close Detail
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentAttendance;
