import { useState, useMemo } from 'react';
import { 
    FaCalendarAlt, FaSync, FaFlask, FaClock, 
    FaCalendarWeek, FaListUl, FaDoorOpen, FaUserTie, FaMapMarkerAlt 
} from 'react-icons/fa';
import { getSubjectColor } from '../../utils/subjectColors';
import SessionInfoModal from './SessionInfoModal';

const DEFAULT_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const DAY_SHORT = {
    Monday: 'MON',
    Tuesday: 'TUE',
    Wednesday: 'WED',
    Thursday: 'THU',
    Friday: 'FRI',
    Saturday: 'SAT',
    Sunday: 'SUN'
};

/**
 * UniversalTimetable - Institutional ERP Timetable Component
 * Implements the standard weekly grid (Days as rows, Periods/Time as columns)
 * based on the Image 1 reference architecture.
 */
const UniversalTimetable = ({
    title = 'My Timetable',
    subtitle,
    academicMeta,
    role = 'faculty', // 'faculty' | 'student' | 'admin'
    slotTimings = [], // ['09:30–10:25', ...] or [{ label: 'Period 1', time: '09:30–10:25' }]
    days = DEFAULT_DAYS,
    getCellData, // (day, slotIdx) => slot or array of slots
    badges = [], // [{ label, type: 'default'|'primary'|'amber'|'emerald' }]
    extraControls = null,
    onRefresh,
    refreshing = false,
    loading = false,
    error = '',
    emptyMessage = 'No instructional sessions scheduled for this period.',
    onSlotClick,
    defaultViewMode = 'week',
    allowViewToggle = true
}) => {
    const [viewMode, setViewMode] = useState(defaultViewMode);
    const [selectedDay, setSelectedDay] = useState('All');
    const [activeModalSlot, setActiveModalSlot] = useState(null);

    // Detect today's day name dynamically
    const todayDayName = useMemo(() => {
        const d = new Date();
        const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        return names[d.getDay()];
    }, []);

    // Normalize slot timings to objects { label, time }
    const normalizedSlots = useMemo(() => {
        if (!Array.isArray(slotTimings) || slotTimings.length === 0) {
            return [
                { label: 'Period 1', time: '09:30–10:25' },
                { label: 'Period 2', time: '10:25–11:20' },
                { label: 'Period 3', time: '12:20–01:15' },
                { label: 'Period 4', time: '01:15–02:10' },
                { label: 'Period 5', time: '02:30–03:25' },
                { label: 'Period 6', time: '03:25–04:20' }
            ];
        }
        return slotTimings.map((s, idx) => {
            if (typeof s === 'string') {
                return { label: `Period ${idx + 1}`, time: s };
            }
            return {
                label: s.label || `Period ${idx + 1}`,
                time: s.time || ''
            };
        });
    }, [slotTimings]);

    // Compute active days list (ensures any day with active slots or custom days is supported)
    const activeDays = useMemo(() => {
        if (Array.isArray(days) && days.length > 0) return days;
        return DEFAULT_DAYS;
    }, [days]);

    // Aggregate counts for summary
    const stats = useMemo(() => {
        let total = 0;
        let labs = 0;
        if (!getCellData) return { total, labs };

        for (const day of activeDays) {
            for (let i = 0; i < normalizedSlots.length; i++) {
                const data = getCellData(day, i);
                if (data) {
                    const items = Array.isArray(data) ? data : [data];
                    for (const it of items) {
                        if (it && it.subject && !it.isEmpty) {
                            total++;
                            if (it.isLab) labs++;
                        }
                    }
                }
            }
        }
        return { total, labs };
    }, [activeDays, normalizedSlots, getCellData]);

    const renderCellItem = (s, idx, day, slotIdx) => {
        if (!s || !s.subject || s.isEmpty) return null;

        const slotMeta = normalizedSlots[slotIdx] || { label: `Period ${slotIdx + 1}`, time: '' };
        const colorInfo = getSubjectColor(s.subject, s.isLab);

        const handleClick = () => {
            const enriched = {
                ...s,
                day: s.day || day,
                slotIndex: s.slotIndex !== undefined ? s.slotIndex : slotIdx,
                slotLabel: s.slotLabel || slotMeta.label,
                slotTime: s.slotTime || slotMeta.time,
                isLab: Boolean(s.isLab),
                isContinuation: Boolean(s.isContinuation)
            };

            if (s.onClick) {
                s.onClick(enriched);
            } else if (onSlotClick) {
                onSlotClick(enriched);
            } else {
                setActiveModalSlot(enriched);
            }
        };

        return (
            <div
                key={idx}
                role="button"
                tabIndex={0}
                onClick={handleClick}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleClick();
                    }
                }}
                aria-label={`${s.subject}, ${day}, ${slotMeta.label} ${slotMeta.time ? `(${slotMeta.time})` : ''}`}
                className={`p-2 rounded-md border text-left transition-all cursor-pointer hover:shadow-xs hover:border-slate-300 active:scale-[0.99] focus:outline-hidden focus:ring-2 focus:ring-blue-500/50 focus:ring-offset-1 ${
                    colorInfo.cellStyle
                }`}
            >
                {/* Top Row: Subject Title + Lab Badge */}
                <div className="flex items-start justify-between gap-1 mb-1">
                    <h4 className="text-xs font-bold text-slate-900 leading-tight tracking-tight line-clamp-2" title={s.subject}>
                        {s.subject.replace(/\s*\(\s*cont\.?\s*\)/gi, '')}
                    </h4>
                    {s.isLab && (
                        <span className={`shrink-0 inline-flex items-center gap-0.5 text-[8px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded ${colorInfo.badgeStyle || 'bg-amber-100 text-amber-800 border border-amber-300'}`}>
                            <FaFlask size={7} /> LAB
                        </span>
                    )}
                </div>

                {/* Continuation Badge if applicable */}
                {s.isContinuation && (
                    <span className="inline-block text-[8px] font-bold text-slate-600 bg-slate-200/80 px-1 py-0.2 rounded mb-1">
                        (cont.)
                    </span>
                )}

                {/* Middle Row: Division (Faculty) or Faculty Name (Student/Admin) */}
                {role === 'faculty' && s.division && (
                    <div className="text-[11px] font-semibold text-slate-700 truncate">
                        {s.division}
                    </div>
                )}
                {(role === 'student' || role === 'admin') && s.facultyName && (
                    <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-700 truncate" title={s.facultyName}>
                        <FaUserTie size={9} className="text-slate-400 shrink-0" />
                        <span className="truncate">{s.facultyName}</span>
                    </div>
                )}

                {/* Bottom Row: Location Info */}
                <div className="flex items-center gap-1 text-[10px] text-slate-500 font-medium mt-0.5 truncate">
                    <FaMapMarkerAlt size={8} className="text-slate-400 shrink-0" />
                    <span className="truncate">
                        {s.roomName ? `${s.roomName}${s.buildingName ? ` · ${s.buildingName}` : ''}` : (s.buildingName || 'Room TBA')}
                    </span>
                </div>
            </div>
        );
    };

    return (
        <div className="w-full max-w-7xl mx-auto space-y-4 pb-20">
            {/* ── HEADER (IMAGE 1 REFERENCE STANDARD) ── */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                    {/* Left: Compact Title & Auth Metadata */}
                    <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-md bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                            <FaCalendarAlt size={15} />
                        </div>
                        <div>
                            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-tight">
                                {title}
                            </h1>
                            {subtitle && (
                                <p className="text-xs text-slate-600 font-medium mt-0.5">
                                    {subtitle}
                                </p>
                            )}
                            {academicMeta && (
                                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                                    {academicMeta}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Right: Badges, Controls & View Toggle */}
                    <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
                        {/* Custom / Passed Badges */}
                        {badges.map((b, idx) => {
                            let colorCls = 'bg-slate-100 text-slate-700 border-slate-200';
                            if (b.type === 'primary') colorCls = 'bg-blue-50 text-blue-700 border-blue-200';
                            if (b.type === 'amber') colorCls = 'bg-amber-50 text-amber-800 border-amber-200';
                            if (b.type === 'emerald') colorCls = 'bg-emerald-50 text-emerald-800 border-emerald-200';
                            return (
                                <span
                                    key={idx}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold border ${colorCls}`}
                                >
                                    {b.icon && <span className="shrink-0">{b.icon}</span>}
                                    {b.label}
                                </span>
                            );
                        })}

                        {/* Extra controls (e.g. Division select, Semester select) */}
                        {extraControls}

                        {/* View Switcher: Weekly Grid vs Daily Agenda */}
                        {allowViewToggle && (
                            <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5">
                                <button
                                    type="button"
                                    onClick={() => setViewMode('week')}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-all ${
                                        viewMode === 'week'
                                            ? 'bg-white text-slate-900 shadow-xs'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                    title="Weekly Grid View"
                                >
                                    <FaCalendarWeek size={11} />
                                    <span className="hidden sm:inline">Weekly Grid</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewMode('day')}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-all ${
                                        viewMode === 'day'
                                            ? 'bg-white text-slate-900 shadow-xs'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                    title="Daily Agenda View"
                                >
                                    <FaListUl size={11} />
                                    <span className="hidden sm:inline">Day View</span>
                                </button>
                            </div>
                        )}

                        {/* Refresh Action */}
                        {onRefresh && (
                            <button
                                type="button"
                                onClick={onRefresh}
                                disabled={refreshing || loading}
                                className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors disabled:opacity-50"
                                title="Refresh timetable"
                            >
                                <FaSync size={12} className={refreshing ? 'animate-spin text-blue-600' : ''} />
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* ── LOADING STATE ── */}
            {loading && (
                <div className="bg-white border border-slate-200 rounded-lg p-16 text-center">
                    <FaSync className="animate-spin text-blue-600 text-2xl mx-auto mb-3" />
                    <p className="text-xs font-semibold text-slate-600">Loading academic schedule…</p>
                </div>
            )}

            {/* ── ERROR STATE ── */}
            {!loading && error && (
                <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
                    <div className="w-12 h-12 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-3">
                        <FaCalendarAlt size={20} />
                    </div>
                    <h3 className="text-sm font-semibold text-slate-800">Unable to Load Timetable</h3>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">{error}</p>
                    {onRefresh && (
                        <button
                            type="button"
                            onClick={onRefresh}
                            className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-md border border-blue-200 transition-colors"
                        >
                            <FaSync size={11} className={refreshing ? 'animate-spin' : ''} />
                            Retry
                        </button>
                    )}
                </div>
            )}

            {/* ── TIMETABLE MAIN VIEW ── */}
            {!loading && !error && (
                <>
                    {/* ══════════════════════════════════════════════════════ */}
                    {/* MODE 1: WEEKLY TIMETABLE GRID (IMAGE 1 SPECIFICATION) */}
                    {/* DAYS = ROWS, SLOTS/PERIODS = COLUMNS                 */}
                    {/* ══════════════════════════════════════════════════════ */}
                    {viewMode === 'week' && (
                        <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[760px] border-collapse text-left">
                                    <thead>
                                        <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-700">
                                            {/* LEFTMOST COLUMN HEADER: DAY */}
                                            <th className="w-32 sm:w-36 px-3.5 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 border-r border-slate-200">
                                                DAY
                                            </th>

                                            {/* SLOT COLUMNS ACROSS THE TOP */}
                                            {normalizedSlots.map((slotMeta, slotIdx) => (
                                                <th
                                                    key={slotIdx}
                                                    className="px-2.5 py-2.5 text-center text-xs font-bold tracking-wide border-r last:border-r-0 border-slate-200"
                                                >
                                                    <div className="text-slate-800 font-extrabold text-[11px] uppercase tracking-wider">
                                                        {slotMeta.label}
                                                    </div>
                                                    <div className="text-slate-500 font-mono text-[10px] font-normal mt-0.5 whitespace-nowrap">
                                                        {slotMeta.time}
                                                    </div>
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {activeDays.map(day => {
                                            const isToday = day.toLowerCase() === todayDayName.toLowerCase();
                                            return (
                                                <tr
                                                    key={day}
                                                    className={`border-b last:border-b-0 border-slate-200 hover:bg-slate-50/30 transition-colors ${
                                                        isToday ? 'bg-blue-50/15' : ''
                                                    }`}
                                                >
                                                    {/* First Column: Day Name */}
                                                    <td className={`px-3.5 py-3 border-r border-slate-200 align-top ${
                                                        isToday ? 'bg-blue-50/60 font-black text-blue-900' : 'bg-slate-50/70 font-bold text-slate-800'
                                                    }`}>
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="text-xs uppercase tracking-wider">{day}</span>
                                                            {isToday && (
                                                                <span className="px-1.5 py-0.2 text-[8px] font-black uppercase tracking-widest bg-blue-600 text-white rounded">
                                                                    TODAY
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* Slot Columns */}
                                                    {normalizedSlots.map((slotMeta, slotIdx) => {
                                                        const rawData = getCellData ? getCellData(day, slotIdx) : null;
                                                        const cellItems = Array.isArray(rawData) ? rawData : (rawData ? [rawData] : []);
                                                        const validItems = cellItems.filter(item => item && item.subject && !item.isEmpty);

                                                        if (validItems.length === 0) {
                                                            return (
                                                                <td
                                                                    key={slotIdx}
                                                                    className={`px-2 py-2 text-center align-middle border-r last:border-r-0 border-slate-200 ${
                                                                        isToday ? 'bg-blue-50/20' : 'bg-white'
                                                                    }`}
                                                                >
                                                                    <span className="text-slate-300 text-sm font-light select-none">
                                                                        —
                                                                    </span>
                                                                </td>
                                                            );
                                                        }

                                                        return (
                                                            <td
                                                                key={slotIdx}
                                                                className={`p-1.5 align-top border-r last:border-r-0 border-slate-200 ${
                                                                    isToday ? 'bg-blue-50/20' : 'bg-white'
                                                                }`}
                                                            >
                                                                <div className="space-y-1.5">
                                                                    {validItems.map((item, idx) =>
                                                                        renderCellItem(item, idx, day, slotIdx)
                                                                    )}
                                                                </div>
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

                    {/* ══════════════════════════════════════════════════════ */}
                    {/* MODE 2: COMPACT DAY AGENDA (MOBILE & TABLET FRIENDLY)  */}
                    {/* ══════════════════════════════════════════════════════ */}
                    {viewMode === 'day' && (
                        <div className="space-y-3">
                            {/* Day filter tabs */}
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                                <button
                                    type="button"
                                    onClick={() => setSelectedDay('All')}
                                    className={`px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors border ${
                                        selectedDay === 'All'
                                            ? 'bg-blue-600 text-white border-blue-600'
                                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                    }`}
                                >
                                    All Days ({stats.total})
                                </button>
                                {activeDays.map(day => {
                                    const isToday = day.toLowerCase() === todayDayName.toLowerCase();
                                    const short = DAY_SHORT[day] || day.slice(0, 3).toUpperCase();
                                    return (
                                        <button
                                            key={day}
                                            type="button"
                                            onClick={() => setSelectedDay(day)}
                                            className={`px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors border ${
                                                selectedDay === day
                                                    ? 'bg-blue-600 text-white border-blue-600'
                                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                            }`}
                                        >
                                            {short}
                                            {isToday ? ' · Today' : ''}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Daily agenda cards */}
                            <div className="space-y-3">
                                {activeDays.filter(day => selectedDay === 'All' || selectedDay === day).map(day => {
                                    const isToday = day.toLowerCase() === todayDayName.toLowerCase();
                                    const daySlots = [];
                                    for (let i = 0; i < normalizedSlots.length; i++) {
                                        const raw = getCellData ? getCellData(day, i) : null;
                                        const items = Array.isArray(raw) ? raw : (raw ? [raw] : []);
                                        for (const it of items) {
                                            if (it && it.subject && !it.isEmpty) {
                                                daySlots.push({ ...it, slotMeta: normalizedSlots[i], slotIndex: i });
                                            }
                                        }
                                    }

                                    if (selectedDay !== 'All' && daySlots.length === 0) {
                                        return (
                                            <div
                                                key={day}
                                                className="bg-white border border-slate-200 rounded-lg p-8 text-center text-xs text-slate-500"
                                            >
                                                No instructional sessions scheduled on {day}.
                                            </div>
                                        );
                                    }

                                    if (daySlots.length === 0) return null;

                                    return (
                                        <div
                                            key={day}
                                            className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden"
                                        >
                                            {/* Day Header */}
                                            <div className={`px-4 py-2.5 border-b border-slate-200 flex items-center justify-between ${
                                                isToday ? 'bg-blue-50/70' : 'bg-slate-50'
                                            }`}>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                                                        {day}
                                                    </span>
                                                    {isToday && (
                                                        <span className="px-1.5 py-0.2 text-[8px] font-black uppercase tracking-widest bg-blue-600 text-white rounded">
                                                            TODAY
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="text-xs font-semibold text-slate-500">
                                                    {daySlots.length} session{daySlots.length !== 1 ? 's' : ''}
                                                </span>
                                            </div>

                                            {/* Day Sessions */}
                                            <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                                {daySlots.map((s, idx) => (
                                                    <div key={idx} className="space-y-1">
                                                        <div className="text-[10px] font-mono font-bold text-slate-500">
                                                            {s.slotMeta?.label} · {s.slotMeta?.time}
                                                        </div>
                                                        {renderCellItem(s, idx, day, s.slotIndex)}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* Built-in Session Information Modal */}
            {activeModalSlot && (
                <SessionInfoModal
                    slot={activeModalSlot}
                    onClose={() => setActiveModalSlot(null)}
                />
            )}
        </div>
    );
};

export default UniversalTimetable;
