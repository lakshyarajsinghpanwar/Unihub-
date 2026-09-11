import { useState, useEffect } from 'react';
import { 
    FaCalendarAlt, FaSync, FaFlask, FaClock, 
    FaUserTie, FaMapMarkerAlt, FaTimes, FaBookOpen, 
    FaChalkboardTeacher, FaInfoCircle, FaCalendarWeek, FaThList
} from 'react-icons/fa';
import axios from 'axios';
import useAuth from '../../hooks/useAuth';

const API = 'http://localhost:5001/api/timetable';

const SLOT_PATTERNS = {
    A: [
        { label: 'Slot 1', time: '07:30–08:20' }, { label: 'Slot 2', time: '08:20–09:10' },
        { label: 'Slot 3', time: '09:30–10:25' }, { label: 'Slot 4', time: '10:25–11:20' },
        { label: 'Slot 5', time: '12:20–01:15' }, { label: 'Slot 6', time: '01:15–02:10' }
    ],
    B: [
        { label: 'Slot 1', time: '09:30–10:25' }, { label: 'Slot 2', time: '10:25–11:20' },
        { label: 'Slot 3', time: '12:20–01:15' }, { label: 'Slot 4', time: '01:15–02:10' },
        { label: 'Slot 5', time: '02:30–03:25' }, { label: 'Slot 6', time: '03:25–04:20' }
    ]
};

const SLOT_THEMES = [
    { bg: 'bg-blue-50/70', border: 'border-blue-200', text: 'text-blue-900', sub: 'text-blue-600', hover: 'hover:border-blue-400' },
    { bg: 'bg-indigo-50/70', border: 'border-indigo-200', text: 'text-indigo-900', sub: 'text-indigo-600', hover: 'hover:border-indigo-400' },
    { bg: 'bg-emerald-50/70', border: 'border-emerald-200', text: 'text-emerald-900', sub: 'text-emerald-600', hover: 'hover:border-emerald-400' },
    { bg: 'bg-purple-50/70', border: 'border-purple-200', text: 'text-purple-900', sub: 'text-purple-600', hover: 'hover:border-purple-400' },
    { bg: 'bg-amber-50/70', border: 'border-amber-200', text: 'text-amber-900', sub: 'text-amber-600', hover: 'hover:border-amber-400' },
    { bg: 'bg-teal-50/70', border: 'border-teal-200', text: 'text-teal-900', sub: 'text-teal-600', hover: 'hover:border-teal-400' }
];

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const StudentTimetable = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const auth = { headers: { Authorization: `Bearer ${token}` } };

    const [timetable, setTimetable] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedSlot, setSelectedSlot] = useState(null);

    // Responsive view mode state
    const [viewMode, setViewMode] = useState(() => {
        const saved = sessionStorage.getItem('student_timetable_view_mode');
        if (saved) return saved;
        return window.innerWidth < 1024 ? 'day' : 'week';
    });
    const [selectedDay, setSelectedDay] = useState('All');

    const handleViewModeChange = (mode) => {
        setViewMode(mode);
        sessionStorage.setItem('student_timetable_view_mode', mode);
    };

    useEffect(() => {
        const load = async () => {
            try {
                const res = await axios.get(`${API}/student-view`, auth);
                setTimetable(res.data);
            } catch (e) {
                setError(e.response?.data?.message || 'No timetable available for your class yet.');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    const todayDayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center py-24">
                <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                <p className="mt-4 text-xs font-bold text-gray-400 uppercase tracking-widest">Loading Academic Timetable...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="max-w-2xl mx-auto py-20 text-center bg-white rounded-2xl border border-gray-100 p-8 shadow-sm">
                <div className="w-16 h-16 bg-blue-50 text-blue-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <FaCalendarAlt size={28} />
                </div>
                <h3 className="text-base font-bold text-gray-800">{error}</h3>
                <p className="text-xs text-gray-400 mt-1">Check back once the department publishes the approved timetable.</p>
            </div>
        );
    }

    const slots = SLOT_PATTERNS[timetable?.slotPattern] || SLOT_PATTERNS.A;

    return (
        <div className="max-w-full space-y-5 pb-16">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs">
                <div>
                    <h1 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2.5">
                        <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                            <FaCalendarAlt size={18} />
                        </div>
                        My Academic Timetable
                    </h1>
                    <p className="text-gray-500 text-xs font-medium mt-0.5">
                        {user?.department || 'Department of Computer Science'} · {user?.course || 'B.Tech'}
                    </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    {timetable?.academicYear && (
                        <span className="px-3 py-1 bg-gray-50 text-gray-600 rounded-xl text-xs font-bold border border-gray-200/70">
                            AY: {timetable.academicYear}
                        </span>
                    )}
                    <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-xl text-xs font-bold border border-blue-100">
                        Division: <span className="font-extrabold">{timetable?.division}</span>
                    </span>
                    <span className="px-3 py-1 bg-indigo-50 text-indigo-700 rounded-xl text-xs font-bold border border-indigo-100">
                        Semester: <span className="font-extrabold">{timetable?.semester}</span>
                    </span>

                    {/* View Switcher Toggle */}
                    <div className="flex items-center p-1 bg-gray-100 rounded-xl border border-gray-200/60 ml-2">
                        <button
                            type="button"
                            onClick={() => handleViewModeChange('week')}
                            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                                viewMode === 'week'
                                    ? 'bg-white text-primary shadow-xs'
                                    : 'text-gray-500 hover:text-gray-900'
                            }`}
                        >
                            <FaCalendarWeek size={12} />
                            <span>Week View</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => handleViewModeChange('day')}
                            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                                viewMode === 'day'
                                    ? 'bg-white text-primary shadow-xs'
                                    : 'text-gray-500 hover:text-gray-900'
                            }`}
                        >
                            <FaThList size={12} />
                            <span>Day View</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Compact Timing Bar */}
            <div className="bg-white rounded-2xl p-3.5 border border-gray-100 shadow-xs flex items-center gap-3 overflow-x-auto">
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest shrink-0 pl-1">
                    Pattern {timetable?.slotPattern || 'A'}:
                </span>
                <div className="flex items-center gap-2 shrink-0">
                    {slots.map((s, i) => (
                        <div 
                            key={i} 
                            className="px-2.5 py-1 bg-gray-50 rounded-lg text-xs font-bold text-gray-700 border border-gray-200/80 flex items-center gap-1.5"
                        >
                            <span className="text-primary font-extrabold">{s.label}</span>
                            <span className="text-gray-400 font-normal text-[11px]">{s.time}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* ── MODE 1: WEEK VIEW ── */}
            {viewMode === 'week' && (
                <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full table-fixed text-left border-collapse min-w-[700px]">
                            <thead>
                                <tr className="bg-gray-50/80 border-b border-gray-100 text-[10px] font-black text-gray-500 uppercase tracking-wider">
                                    <th className="px-3 py-3 w-28 text-center sticky left-0 bg-gray-50 z-10 border-r border-gray-100">
                                        Day
                                    </th>
                                    {slots.map((s, i) => (
                                        <th key={i} className="px-2 py-3 text-center border-r border-gray-100 last:border-r-0">
                                            <div className="text-gray-800 font-extrabold text-[11px]">{s.label}</div>
                                            <div className="text-gray-400 text-[10px] font-medium tracking-tight">{s.time}</div>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 font-medium">
                                {(timetable?.schedule || []).map((dayObj) => {
                                    const isToday = dayObj.day.toLowerCase() === todayDayName.toLowerCase();
                                    return (
                                        <tr 
                                            key={dayObj.day} 
                                            className={`transition-colors ${isToday ? 'bg-blue-50/20' : 'hover:bg-gray-50/40'}`}
                                        >
                                            <td className="px-3 py-3 text-center border-r border-gray-100 sticky left-0 bg-white z-10 shadow-2xs">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    <span className={`text-xs font-bold ${isToday ? 'text-primary' : 'text-gray-900'}`}>
                                                        {dayObj.day}
                                                    </span>
                                                    {isToday && (
                                                        <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" title="Today" />
                                                    )}
                                                </div>
                                                {dayObj.day === 'Saturday' && (
                                                    <div className="text-[9px] text-gray-400 font-medium mt-0.5">Even wks</div>
                                                )}
                                            </td>

                                            {(dayObj.slots || []).map((slot, si) => {
                                                const isEmpty = slot.isEmpty || !slot.subject;
                                                const theme = SLOT_THEMES[si % SLOT_THEMES.length];
                                                const slotTime = slots[si]?.time || '';

                                                return (
                                                    <td key={si} className="p-1.5 align-top border-r border-gray-100 last:border-r-0">
                                                        {isEmpty ? (
                                                            <div className="h-16 flex items-center justify-center text-gray-300 text-xs select-none">
                                                                —
                                                            </div>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={() => setSelectedSlot({
                                                                    ...slot,
                                                                    day: dayObj.day,
                                                                    slotIndex: si + 1,
                                                                    slotTime,
                                                                    slotLabel: slots[si]?.label
                                                                })}
                                                                className={`w-full h-16 rounded-xl border p-2 text-left flex flex-col justify-between transition-all duration-150 ${theme.bg} ${theme.border} ${theme.hover} hover:shadow-xs cursor-pointer active:scale-95`}
                                                            >
                                                                <div className="flex items-center justify-between gap-1">
                                                                    <span className="text-[11px] font-extrabold leading-tight text-gray-900 line-clamp-1">
                                                                        {slot.subject?.split(' (cont')[0]}
                                                                    </span>
                                                                    {slot.isLab && (
                                                                        <span className="px-1.5 py-0.2 bg-amber-100 text-amber-800 text-[8px] font-black uppercase rounded shrink-0">
                                                                            Lab
                                                                        </span>
                                                                    )}
                                                                </div>

                                                                <div className="flex items-center justify-between text-[10px] text-gray-500 mt-auto">
                                                                    <span className="truncate max-w-[75px]">
                                                                        {slot.teachingStaffName?.replace('Prof. ', '') || 'Faculty'}
                                                                    </span>
                                                                    {slot.roomName && (
                                                                        <span className="font-bold text-gray-600 shrink-0 text-[9px] bg-gray-100 px-1 py-0.5 rounded">
                                                                            {slot.roomName}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                {slot.buildingName && (
                                                                    <div className="text-[8px] text-gray-400 font-bold truncate text-right mt-0.5">
                                                                        {slot.buildingName}
                                                                    </div>
                                                                )}
                                                            </button>
                                                        )}
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ── MODE 2: DAY VIEW ── */}
            {viewMode === 'day' && (
                <div className="space-y-4">
                    {/* Day Filter Pills */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                        <button
                            type="button"
                            onClick={() => setSelectedDay('All')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                selectedDay === 'All'
                                    ? 'bg-primary text-white shadow-xs'
                                    : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                            }`}
                        >
                            All Days
                        </button>
                        {DAYS.map(day => (
                            <button
                                key={day}
                                type="button"
                                onClick={() => setSelectedDay(day)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                                    selectedDay === day
                                        ? 'bg-primary text-white shadow-xs'
                                        : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                                }`}
                            >
                                {day}
                                {day.toLowerCase() === todayDayName.toLowerCase() && (
                                    <span className="ml-1 text-[9px] font-extrabold text-amber-500">• Today</span>
                                )}
                            </button>
                        ))}
                    </div>

                    {/* Chronological List of Classes */}
                    <div className="space-y-4">
                        {DAYS.filter(d => selectedDay === 'All' || selectedDay === d).map(dayName => {
                            const daySched = (timetable?.schedule || []).find(s => s.day === dayName);
                            const slotsList = daySched?.slots || [];
                            const activeClasses = slotsList.filter(s => s && !s.isEmpty && s.subject);
                            const isToday = dayName.toLowerCase() === todayDayName.toLowerCase();

                            return (
                                <div key={dayName} className={`bg-white rounded-2xl p-4 sm:p-5 border shadow-xs space-y-3 ${
                                    isToday ? 'border-primary/40 shadow-sm' : 'border-gray-200/80'
                                }`}>
                                    <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                                        <div className="flex items-center gap-2">
                                            <span className={`w-2 h-2 rounded-full ${isToday ? 'bg-primary' : 'bg-gray-300'}`} />
                                            <h3 className="font-black text-sm text-gray-900">{dayName}</h3>
                                            {isToday && (
                                                <span className="px-2 py-0.5 bg-blue-50 text-primary text-[10px] font-black rounded-md">
                                                    Current Day
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-xs text-gray-400 font-bold">
                                            {activeClasses.length} {activeClasses.length === 1 ? 'Class' : 'Classes'}
                                        </span>
                                    </div>

                                    {slotsList.length === 0 ? (
                                        <p className="text-xs text-gray-400 italic p-3">No classes scheduled.</p>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            {slotsList.map((slot, si) => {
                                                const slotDef = slots[si] || { label: `Slot ${si + 1}`, time: '' };
                                                const isEmpty = !slot || slot.isEmpty || !slot.subject;

                                                if (isEmpty) {
                                                    return (
                                                        <div key={si} className="p-3 bg-gray-50/50 rounded-xl border border-dashed border-gray-200 flex items-center justify-between text-xs text-gray-400">
                                                            <span className="font-bold text-gray-500">{slotDef.label} ({slotDef.time})</span>
                                                            <span className="italic">Break / Free</span>
                                                        </div>
                                                    );
                                                }

                                                return (
                                                    <div
                                                        key={si}
                                                        onClick={() => setSelectedSlot({
                                                            ...slot,
                                                            day: dayName,
                                                            slotIndex: si + 1,
                                                            slotTime: slotDef.time,
                                                            slotLabel: slotDef.label
                                                        })}
                                                        className={`p-3.5 rounded-xl border transition-all cursor-pointer hover:shadow-xs ${
                                                            slot.isLab 
                                                                ? 'bg-purple-50/60 border-purple-200' 
                                                                : 'bg-blue-50/40 border-blue-200'
                                                        }`}
                                                    >
                                                        <div className="flex items-center justify-between gap-2 mb-1.5 pb-1.5 border-b border-gray-200/50">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="font-black text-gray-800 text-[10px] bg-white px-1.5 py-0.5 rounded border border-gray-200">
                                                                    {slotDef.label}
                                                                </span>
                                                                <span className="text-[11px] font-semibold text-gray-500">
                                                                    {slotDef.time}
                                                                </span>
                                                            </div>
                                                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${
                                                                slot.isLab ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
                                                            }`}>
                                                                {slot.isLab ? 'Lab' : 'Theory'}
                                                            </span>
                                                        </div>
                                                        <h4 className="font-bold text-xs text-gray-900 leading-snug line-clamp-1">
                                                            {slot.subject}
                                                        </h4>
                                                        <div className="flex items-center justify-between text-[11px] text-gray-500 mt-2">
                                                            <span className="flex items-center gap-1 truncate">
                                                                <FaUserTie size={10} className="text-gray-400" />
                                                                {slot.teachingStaffName || 'Faculty'}
                                                            </span>
                                                            <span className="flex items-center gap-1 font-bold text-gray-700">
                                                                <FaMapMarkerAlt size={10} className="text-gray-400" />
                                                                {slot.roomName ? `${slot.roomName}${slot.buildingName ? ` (${slot.buildingName})` : ''}` : 'Room TBA'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Clickable Class Detail Modal */}
            {selectedSlot && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-xs animate-in fade-in duration-150">
                    <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-gray-100 flex flex-col overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-gray-50 to-white">
                            <div className="flex items-center gap-2.5">
                                <div className={`p-2 rounded-xl ${selectedSlot.isLab ? 'bg-purple-50 text-purple-600' : 'bg-blue-50 text-blue-600'}`}>
                                    {selectedSlot.isLab ? <FaFlask size={16} /> : <FaBookOpen size={16} />}
                                </div>
                                <div>
                                    <h3 className="text-sm font-black text-gray-900 leading-tight">Session Information</h3>
                                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-0.5">
                                        {selectedSlot.day} • {selectedSlot.slotLabel} ({selectedSlot.slotTime})
                                    </p>
                                </div>
                            </div>
                            <button 
                                onClick={() => setSelectedSlot(null)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
                            >
                                <FaTimes size={16} />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 text-xs">
                            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-wider block mb-0.5">Course / Subject</span>
                                <span className="font-black text-sm text-gray-900">{selectedSlot.subject}</span>
                                {selectedSlot.isLab && (
                                    <span className="inline-block mt-1 px-2 py-0.5 bg-purple-100 text-purple-700 text-[10px] font-bold rounded-md">
                                        Laboratory Practical
                                    </span>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-wider block mb-0.5">Instructor</span>
                                    <div className="flex items-center gap-1.5 font-bold text-gray-800 mt-1">
                                        <FaUserTie className="text-gray-400" />
                                        <span className="truncate">{selectedSlot.teachingStaffName || 'Assigned Faculty'}</span>
                                    </div>
                                </div>

                                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-wider block mb-0.5">Room</span>
                                    <div className="flex items-center gap-1.5 font-bold text-gray-800 mt-1">
                                        <FaMapMarkerAlt className="text-gray-400" />
                                        <span>{selectedSlot.roomName || 'TBA'}</span>
                                    </div>
                                    {selectedSlot.buildingName && (
                                        <p className="text-[10px] text-gray-400 mt-0.5 ml-4">{selectedSlot.buildingName}</p>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setSelectedSlot(null)}
                                className="px-5 py-2 bg-white border border-gray-200 text-gray-800 text-xs font-bold rounded-xl hover:bg-gray-100 transition shadow-xs"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentTimetable;
