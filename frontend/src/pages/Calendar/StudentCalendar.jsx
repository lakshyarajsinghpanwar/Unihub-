import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
    FaCalendarAlt, FaSearch, FaFilter, FaDownload, FaPrint, FaChevronLeft, FaChevronRight,
    FaBell, FaBookOpen, FaFlask, FaGraduationCap, FaBus, FaBed, FaBuilding, FaUniversity,
    FaMapMarkerAlt, FaClock, FaUser, FaTag, FaTimes, FaRegCalendar,
    FaListUl, FaThLarge, FaStarOfLife
} from 'react-icons/fa';
import { MdTimeline } from 'react-icons/md';
import useAuth from '../../hooks/useAuth';

/* ─── Color palette per category ─── */
const CATEGORY_COLORS = {
    University: { bg: '#2563eb', light: '#dbeafe', text: '#1e40af', label: 'University' },
    Department: { bg: '#1e3a8a', light: '#dde4fb', text: '#1e3a8a', label: 'Department' },
    Examination: { bg: '#dc2626', light: '#fee2e2', text: '#991b1b', label: 'Exam' },
    Faculty: { bg: '#10b981', light: '#d1fae5', text: '#065f46', label: 'Assignment' },
    Placement: { bg: '#f97316', light: '#ffedd5', text: '#9a3412', label: 'Placement' },
    Holiday: { bg: '#eab308', light: '#fef9c3', text: '#78350f', label: 'Holiday' },
    Hostel: { bg: '#ec4899', light: '#fce7f3', text: '#9d174d', label: 'Hostel' },
    Transport: { bg: '#6366f1', light: '#ede9fe', text: '#4338ca', label: 'Transport' },
    Library: { bg: '#0891b2', light: '#cffafe', text: '#155e75', label: 'Library' },
    Finance: { bg: '#0d9488', light: '#ccfbf1', text: '#134e4a', label: 'Finance' },
    Other: { bg: '#6b7280', light: '#f3f4f6', text: '#374151', label: 'Other' },
};

const CATEGORY_ICONS = {
    University: <FaUniversity />, Department: <FaBuilding />, Examination: <FaGraduationCap />,
    Faculty: <FaBookOpen />, Placement: <FaBuilding />, Holiday: <FaCalendarAlt />,
    Hostel: <FaBed />, Transport: <FaBus />, Library: <FaBookOpen />, Other: <FaTag />
};

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }
function firstDayOf(y, m) { return new Date(y, m, 1).getDay(); }

function sameDay(d1, d2) {
    return d1.getFullYear() === d2.getFullYear() &&
        d1.getMonth() === d2.getMonth() &&
        d1.getDate() === d2.getDate();
}

function isToday(d) { return sameDay(d, new Date()); }

const API = 'http://localhost:5001/api/calendar';

export default function StudentCalendar() {
    const { user } = useAuth();
    const today = new Date();

    // Calendar state
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState('month'); // month | week | agenda | timeline
    const [currentDate, setCurrentDate] = useState(today);
    const [selectedDay, setSelectedDay] = useState(null);
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeFilters, setActiveFilters] = useState(Object.keys(CATEGORY_COLORS));

    // Academic Period Switcher state
    const [academicYears, setAcademicYears] = useState([]);
    const [selectedYear, setSelectedYear] = useState('');
    const [selectedSemester, setSelectedSemester] = useState('');
    const [isPeriodAutoDetected, setIsPeriodAutoDetected] = useState(true);

    // Initial period auto-detection
    const detectPeriod = useCallback(async () => {
        try {
            const periodRes = await axios.get(`${API}/current-period`);
            const yearsRes = await axios.get(`${API}/years`);
            
            setAcademicYears(yearsRes.data.data || []);
            
            if (periodRes.data.data) {
                const { academicYearLabel, semesterName } = periodRes.data.data;
                setSelectedYear(academicYearLabel);
                setSelectedSemester(semesterName);
                setIsPeriodAutoDetected(true);
            } else if (yearsRes.data.data?.length > 0) {
                setSelectedYear(yearsRes.data.data[0].label);
                setSelectedSemester('Semester I');
            }
        } catch (err) {
            console.error('Failed to detect current academic period', err);
        }
    }, []);

    useEffect(() => {
        detectPeriod();
    }, [detectPeriod]);

    // Fetch Events for selected Period
    const fetchPeriodEvents = useCallback(async () => {
        if (!selectedYear || !selectedSemester) return;
        setLoading(true);
        try {
            const res = await axios.get(`${API}/events/student?academicYear=${selectedYear}&semester=${selectedSemester}`);
            setEvents(res.data.data || []);
        } catch (err) {
            console.error('Failed to fetch period events', err);
        } finally {
            setLoading(false);
        }
    }, [selectedYear, selectedSemester]);

    useEffect(() => {
        fetchPeriodEvents();
    }, [fetchPeriodEvents]);

    /* ─── Filters & Helpers ─── */
    const filteredEvents = events.filter(e => {
        const matchCat = activeFilters.includes(e.eventCategory);
        const matchSearch = !searchQuery || e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (e.description || '').toLowerCase().includes(searchQuery.toLowerCase());
        return matchCat && matchSearch;
    });

    const eventsOnDay = (date) => {
        if (!date) return [];
        const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        return filteredEvents.filter(e => {
            const sd = new Date(e.startDate);
            const ed = e.endDate ? new Date(e.endDate) : sd;
            const start = new Date(sd.getFullYear(), sd.getMonth(), sd.getDate());
            const end = new Date(ed.getFullYear(), ed.getMonth(), ed.getDate());
            return target >= start && target <= end;
        });
    };

    const upcomingEvents = filteredEvents
        .filter(e => new Date(e.startDate) >= today)
        .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
        .slice(0, 8);

    const todayEvents = eventsOnDay(today);

    const nextExam = filteredEvents
        .filter(e => e.eventCategory === 'Examination' && new Date(e.startDate) >= today)
        .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))[0];

    const nextHoliday = filteredEvents
        .filter(e => e.eventCategory === 'Holiday' && new Date(e.startDate) >= today)
        .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))[0];

    const daysUntil = (event) => {
        if (!event) return null;
        const diff = Math.ceil((new Date(event.startDate) - today) / 86400000);
        return diff;
    };

    /* ─── Navigation ─── */
    const navPrev = () => {
        const d = new Date(currentDate);
        if (viewMode === 'month') d.setMonth(d.getMonth() - 1);
        else if (viewMode === 'week') d.setDate(d.getDate() - 7);
        else d.setDate(d.getDate() - 1);
        setCurrentDate(d);
    };

    const navNext = () => {
        const d = new Date(currentDate);
        if (viewMode === 'month') d.setMonth(d.getMonth() + 1);
        else if (viewMode === 'week') d.setDate(d.getDate() + 7);
        else d.setDate(d.getDate() + 1);
        setCurrentDate(d);
    };

    const toggleFilter = (cat) => {
        setActiveFilters(prev =>
            prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
        );
    };

    const handlePrint = () => window.print();

    const handleExport = () => {
        const rows = filteredEvents.map(e =>
            `"${e.title}","${e.eventCategory}","${new Date(e.startDate).toLocaleDateString()}","${e.venue || ''}","${e.description || ''}"`
        );
        const csv = ['Title,Category,Date,Venue,Description', ...rows].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = `academic-calendar-${selectedYear}-${selectedSemester}.csv`; a.click();
    };

    // User switches year or semester manually
    const handleYearChange = (e) => {
        setSelectedYear(e.target.value);
        setIsPeriodAutoDetected(false);
    };

    const handleSemesterChange = (e) => {
        setSelectedSemester(e.target.value);
        setIsPeriodAutoDetected(false);
    };

    // Reset to auto-detected period
    const handleResetPeriod = () => {
        detectPeriod();
    };

    /* ─── Month Grid ─── */
    const renderMonthGrid = () => {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        const totalDays = daysInMonth(year, month);
        const firstDay = firstDayOf(year, month);
        const cells = [];

        for (let i = 0; i < firstDay; i++) cells.push(null);
        for (let d = 1; d <= totalDays; d++) cells.push(new Date(year, month, d));

        return (
            <div className="cal-grid">
                <div className="cal-day-headers">
                    {DAYS.map(d => (
                        <div key={d} className="cal-day-header">{d}</div>
                    ))}
                </div>
                <div className="cal-cells">
                    {cells.map((date, idx) => {
                        if (!date) return <div key={`blank-${idx}`} className="cal-cell empty" />;
                        const dayEvts = eventsOnDay(date);
                        const isSelected = selectedDay && sameDay(date, selectedDay);
                        return (
                            <div
                                key={idx}
                                className={`cal-cell ${isToday(date) ? 'today' : ''} ${isSelected ? 'selected' : ''}`}
                                onClick={() => setSelectedDay(date)}
                            >
                                <span className={`cal-date-num ${isToday(date) ? 'today-num' : ''}`}>
                                    {date.getDate()}
                                </span>
                                <div className="cal-events-dots">
                                    {dayEvts.slice(0, 3).map((e, i) => {
                                        const color = CATEGORY_COLORS[e.eventCategory] || CATEGORY_COLORS.Other;
                                        return (
                                            <div
                                                key={i}
                                                className="cal-event-dot"
                                                style={{ backgroundColor: color.bg }}
                                                title={e.title}
                                                onClick={(ev) => { ev.stopPropagation(); setSelectedEvent(e); }}
                                            >
                                                <span>{e.title}</span>
                                            </div>
                                        );
                                    })}
                                    {dayEvts.length > 3 && (
                                        <div className="cal-more">+{dayEvts.length - 3} more</div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    /* ─── Week View ─── */
    const renderWeekView = () => {
        const startOfWeek = new Date(currentDate);
        startOfWeek.setDate(currentDate.getDate() - currentDate.getDay());
        const weekDays = Array.from({ length: 7 }, (_, i) => {
            const d = new Date(startOfWeek); d.setDate(d.getDate() + i); return d;
        });
        return (
            <div className="week-view">
                <div className="week-header">
                    {weekDays.map((d, i) => (
                        <div key={i} className={`week-day-col ${isToday(d) ? 'today' : ''}`}>
                            <div className="week-day-name">{DAYS[i]}</div>
                            <div className={`week-day-num ${isToday(d) ? 'today-num' : ''}`}>{d.getDate()}</div>
                        </div>
                    ))}
                </div>
                <div className="week-body">
                    {weekDays.map((d, i) => {
                        const dayEvts = eventsOnDay(d);
                        return (
                            <div key={i} className={`week-day-events ${isToday(d) ? 'today-col' : ''}`}>
                                {dayEvts.length === 0 ? (
                                    <div className="week-empty">—</div>
                                ) : dayEvts.map((e, j) => {
                                    const color = CATEGORY_COLORS[e.eventCategory] || CATEGORY_COLORS.Other;
                                    return (
                                        <div
                                            key={j}
                                            className="week-event-chip"
                                            style={{ backgroundColor: color.light, borderLeft: `3px solid ${color.bg}`, color: color.text }}
                                            title={e.title}
                                            onClick={() => setSelectedEvent(e)}
                                        >
                                            <span className="chip-title">{e.title}</span>
                                            {e.startTime && <span className="chip-time">{e.startTime}</span>}
                                        </div>
                                    );
                                })}
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    /* ─── Agenda View ─── */
    const renderAgendaView = () => {
        const next30 = filteredEvents
            .filter(e => new Date(e.startDate) >= new Date(currentDate.getFullYear(), currentDate.getMonth(), 1))
            .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
            .slice(0, 30);

        if (next30.length === 0) {
            return <div className="agenda-empty">No events scheduled this month.</div>;
        }

        const grouped = {};
        next30.forEach(e => {
            const key = new Date(e.startDate).toDateString();
            if (!grouped[key]) grouped[key] = [];
            grouped[key].push(e);
        });

        return (
            <div className="agenda-view">
                {Object.entries(grouped).map(([dateStr, evts]) => {
                    const d = new Date(dateStr);
                    return (
                        <div key={dateStr} className="agenda-group">
                            <div className={`agenda-date-header ${isToday(d) ? 'agenda-today' : ''}`}>
                                <span className="agenda-day-name">{DAYS[d.getDay()]}</span>
                                <span className="agenda-day-num">{d.getDate()}</span>
                                <span className="agenda-month">{MONTHS[d.getMonth()]} {d.getFullYear()}</span>
                                {isToday(d) && <span className="today-badge">Today</span>}
                            </div>
                            {evts.map((e, i) => {
                                const color = CATEGORY_COLORS[e.eventCategory] || CATEGORY_COLORS.Other;
                                return (
                                    <div
                                        key={i}
                                        className="agenda-event"
                                        style={{ borderLeft: `4px solid ${color.bg}` }}
                                        onClick={() => setSelectedEvent(e)}
                                    >
                                        <div className="agenda-event-cat" style={{ backgroundColor: color.light, color: color.text }}>
                                            {CATEGORY_ICONS[e.eventCategory]} {color.label}
                                        </div>
                                        <div className="agenda-event-title">{e.title}</div>
                                        <div className="agenda-event-meta">
                                            {e.startTime && <span><FaClock style={{ marginRight: 4 }} />{e.startTime}{e.endTime ? ` – ${e.endTime}` : ''}</span>}
                                            {e.venue && <span><FaMapMarkerAlt style={{ marginRight: 4 }} />{e.venue}</span>}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    );
                })}
            </div>
        );
    };

    /* ─── Timeline View ─── */
    const renderTimelineView = () => {
        const sorted = [...filteredEvents].sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
        return (
            <div className="timeline-view">
                {sorted.map((e, i) => {
                    const color = CATEGORY_COLORS[e.eventCategory] || CATEGORY_COLORS.Other;
                    const isPast = new Date(e.startDate) < today;
                    return (
                        <div key={i} className={`timeline-item ${isPast ? 'past' : ''}`}>
                            <div className="timeline-dot" style={{ backgroundColor: color.bg }} />
                            <div className="timeline-date">
                                {new Date(e.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </div>
                            <div
                                className="timeline-content"
                                style={{ borderLeft: `3px solid ${color.bg}` }}
                                onClick={() => setSelectedEvent(e)}
                            >
                                <span className="timeline-cat" style={{ backgroundColor: color.light, color: color.text }}>
                                    {color.label}
                                </span>
                                <div className="timeline-title">{e.title}</div>
                                {e.venue && <div className="timeline-venue"><FaMapMarkerAlt /> {e.venue}</div>}
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    };

    return (
        <>
            <style>{`
                .cal-page { display: flex; gap: 20px; min-height: 100%; font-family: 'Inter', sans-serif; }
                .cal-left { width: 280px; flex-shrink: 0; display: flex; flex-direction: column; gap: 16px; }
                .filter-card { background: white; border-radius: 16px; padding: 16px; box-shadow: 0 2px 12px rgba(0,0,0,0.08); }
                .filter-title { font-weight: 700; font-size: 13px; color: #1e293b; margin-bottom: 12px; display: flex; justify-content: space-between; }
                .filter-item { display: flex; align-items: center; gap: 8px; padding: 6px 0; cursor: pointer; }
                .filter-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
                .filter-label { font-size: 12px; color: #475569; font-weight: 500; }
                .filter-item.inactive .filter-label { color: #94a3b8; text-decoration: line-through; }
                .filter-item.inactive .filter-dot { opacity: 0.3; }

                /* Period Switcher Card */
                .period-card { background: white; border-radius: 16px; padding: 16px; box-shadow: 0 2px 12px rgba(0,0,0,0.08); display: flex; flex-direction: column; gap: 10px; }
                .period-select { width: 100%; padding: 8px; border: 1.5px solid #e2e8f0; border-radius: 8px; font-size: 12px; color: #334155; font-weight: 600; outline: none; background: #f8fafc; }
                .period-auto-badge { align-self: flex-start; font-size: 10px; background: #ecfdf5; color: #059669; font-weight: 700; padding: 2px 8px; border-radius: 20px; }

                .cal-main { flex: 1; display: flex; flex-direction: column; gap: 16px; min-width: 0; }
                .cal-header { background: white; border-radius: 16px; padding: 16px 20px; box-shadow: 0 2px 12px rgba(0,0,0,0.08); display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
                .cal-title-group { display: flex; align-items: center; gap: 10px; flex: 1; }
                .cal-icon { color: #2563eb; font-size: 22px; }
                .cal-page-title { font-weight: 800; font-size: 20px; color: #1e293b; }
                .cal-page-subtitle { font-size: 13px; color: #64748b; margin-top: 2px; }
                .cal-nav-group { display: flex; align-items: center; gap: 4px; }
                .cal-nav-btn { background: #f1f5f9; border: none; cursor: pointer; padding: 8px 12px; border-radius: 8px; color: #475569; font-size: 14px; display: flex; align-items: center; }
                .cal-nav-btn:hover { background: #e2e8f0; }
                .cal-current-label { font-weight: 700; font-size: 15px; color: #1e293b; min-width: 160px; text-align: center; }
                .cal-today-btn { background: #2563eb; color: white; border: none; cursor: pointer; padding: 8px 14px; border-radius: 8px; font-size: 13px; font-weight: 600; }
                .view-tabs { display: flex; background: #f1f5f9; border-radius: 10px; padding: 3px; gap: 2px; }
                .view-tab { background: none; border: none; cursor: pointer; padding: 6px 12px; border-radius: 8px; font-size: 12px; font-weight: 600; color: #64748b; display: flex; align-items: center; gap: 5px; white-space: nowrap; }
                .view-tab.active { background: white; color: #2563eb; box-shadow: 0 1px 4px rgba(0,0,0,0.1); }
                .cal-actions { display: flex; gap: 8px; }
                .cal-action-btn { background: #f1f5f9; border: none; cursor: pointer; padding: 8px 12px; border-radius: 8px; color: #475569; font-size: 13px; display: flex; align-items: center; gap: 6px; font-weight: 500; }
                .cal-action-btn:hover { background: #e2e8f0; }

                .search-bar { background: white; border-radius: 12px; padding: 10px 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); display: flex; align-items: center; gap: 10px; }
                .search-input { border: none; outline: none; flex: 1; font-size: 14px; color: #1e293b; background: transparent; }
                .search-input::placeholder { color: #94a3b8; }

                .cal-body { background: white; border-radius: 16px; padding: 16px; box-shadow: 0 2px 12px rgba(0,0,0,0.08); flex: 1; }
                .cal-grid { display: flex; flex-direction: column; gap: 0; }
                .cal-day-headers { display: grid; grid-template-columns: repeat(7, 1fr); border-bottom: 1px solid #f1f5f9; margin-bottom: 4px; }
                .cal-day-header { text-align: center; font-size: 12px; font-weight: 700; color: #94a3b8; padding: 8px 0; text-transform: uppercase; letter-spacing: 0.5px; }
                .cal-cells { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px; }
                .cal-cell { min-height: 90px; border-radius: 8px; padding: 6px; cursor: pointer; transition: background 0.15s; border: 1px solid transparent; min-width: 0; box-sizing: border-box; }
                .cal-cell:hover { background: #f8fafc; }
                .cal-cell.today { background: #eff6ff; border-color: #bfdbfe; }
                .cal-cell.selected { background: #dbeafe; border-color: #2563eb; }
                .cal-cell.empty { cursor: default; }
                .cal-date-num { display: inline-block; font-size: 13px; font-weight: 600; color: #475569; width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
                .today-num { background: #2563eb !important; color: white !important; font-weight: 800; }
                .cal-events-dots { display: flex; flex-direction: column; gap: 2px; margin-top: 4px; min-width: 0; }
                .cal-event-dot { padding: 2px 5px; border-radius: 4px; font-size: 10px; font-weight: 600; color: white; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; box-sizing: border-box; width: 100%; display: block; }
                .cal-more { font-size: 10px; color: #64748b; padding: 1px 5px; }

                .week-view { display: flex; flex-direction: column; }
                .week-header { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); border-bottom: 2px solid #f1f5f9; }
                .week-day-col { text-align: center; padding: 10px 4px; border-bottom: 2px solid transparent; }
                .week-day-col.today { border-bottom-color: #2563eb; }
                .week-day-name { font-size: 11px; font-weight: 600; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px; }
                .week-day-num { font-size: 18px; font-weight: 800; color: #1e293b; margin-top: 2px; width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; }
                .week-day-num.today-num { background: #2563eb; color: white; }
                .week-body { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; margin-top: 8px; }
                .week-day-events { display: flex; flex-direction: column; gap: 3px; padding: 6px; background: #f8fafc; border-radius: 8px; min-width: 0; box-sizing: border-box; max-height: 350px; overflow-y: auto; min-height: 40px; }
                .week-day-events::-webkit-scrollbar { width: 3px; }
                .week-day-events::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
                .week-day-events.today-col { background: #eff6ff; }
                .week-empty { color: #cbd5e1; font-size: 13px; text-align: center; padding: 12px 0; }
                .week-event-chip { padding: 6px 8px; border-radius: 6px; cursor: pointer; transition: box-shadow 0.15s, opacity 0.15s; box-sizing: border-box; width: 100%; min-width: 0; box-shadow: 0 1px 2px rgba(0,0,0,0.05); }
                .week-event-chip:hover { opacity: 0.9; box-shadow: 0 2px 6px rgba(0,0,0,0.1); }
                .chip-title { display: block; font-size: 11px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .chip-time { display: block; font-size: 10px; margin-top: 1px; opacity: 0.75; }

                .agenda-view { display: flex; flex-direction: column; gap: 0; }
                .agenda-empty { text-align: center; padding: 60px; color: #94a3b8; font-size: 15px; }
                .agenda-group { margin-bottom: 16px; }
                .agenda-date-header { display: flex; align-items: center; gap: 10px; padding: 10px 16px; background: #f8fafc; border-radius: 10px; margin-bottom: 8px; }
                .agenda-date-header.agenda-today { background: #eff6ff; }
                .agenda-day-name { font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; width: 32px; }
                .agenda-day-num { font-size: 22px; font-weight: 800; color: #1e293b; width: 36px; }
                .agenda-month { font-size: 13px; color: #64748b; flex: 1; }
                .today-badge { background: #2563eb; color: white; font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 20px; }
                .agenda-event { display: flex; align-items: flex-start; gap: 12px; padding: 12px 16px; background: white; border-radius: 10px; margin-bottom: 6px; cursor: pointer; transition: box-shadow 0.15s; border: 1px solid #f1f5f9; }
                .agenda-event:hover { box-shadow: 0 4px 12px rgba(0,0,0,0.08); }
                .agenda-event-cat { display: flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 20px; white-space: nowrap; }
                .agenda-event-title { font-weight: 600; font-size: 14px; color: #1e293b; flex: 1; }
                .agenda-event-meta { display: flex; align-items: center; gap: 12px; font-size: 12px; color: #64748b; flex-wrap: wrap; }
                .agenda-event-meta span { display: flex; align-items: center; }

                .timeline-view { display: flex; flex-direction: column; gap: 0; padding: 8px 0; }
                .timeline-item { display: flex; align-items: flex-start; gap: 12px; padding: 8px 0; position: relative; }
                .timeline-item::before { content: ''; position: absolute; left: 7px; top: 24px; bottom: -8px; width: 2px; background: #e2e8f0; }
                .timeline-item:last-child::before { display: none; }
                .timeline-dot { width: 16px; height: 16px; border-radius: 50%; flex-shrink: 0; margin-top: 4px; box-shadow: 0 0 0 3px white, 0 0 0 5px rgba(0,0,0,0.1); }
                .timeline-item.past .timeline-dot { opacity: 0.4; }
                .timeline-date { font-size: 11px; font-weight: 600; color: #64748b; white-space: nowrap; width: 100px; padding-top: 6px; }
                .timeline-content { flex: 1; background: white; border-radius: 10px; padding: 10px 14px; cursor: pointer; border: 1px solid #f1f5f9; transition: box-shadow 0.15s; }
                .timeline-content:hover { box-shadow: 0 4px 12px rgba(0,0,0,0.08); }
                .timeline-cat { display: inline-block; font-size: 10px; font-weight: 700; padding: 1px 8px; border-radius: 20px; margin-bottom: 4px; }
                .timeline-title { font-weight: 600; font-size: 13px; color: #1e293b; }
                .timeline-venue { font-size: 11px; color: #94a3b8; margin-top: 3px; display: flex; align-items: center; gap: 4px; }
                .timeline-item.past .timeline-content { opacity: 0.6; }

                .cal-right { width: 260px; flex-shrink: 0; display: flex; flex-direction: column; gap: 16px; }
                .side-card { background: white; border-radius: 16px; padding: 16px; box-shadow: 0 2px 12px rgba(0,0,0,0.08); }
                .side-card-title { font-weight: 700; font-size: 13px; color: #1e293b; margin-bottom: 12px; display: flex; align-items: center; gap: 7px; }
                .side-card-title svg { color: #2563eb; }

                .countdown-item { background: linear-gradient(135deg, #eff6ff, #dbeafe); border-radius: 10px; padding: 12px; margin-bottom: 8px; }
                .countdown-label { font-size: 11px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; }
                .countdown-event { font-size: 13px; font-weight: 700; color: #1e293b; margin: 4px 0; }
                .countdown-days { font-size: 24px; font-weight: 900; color: #2563eb; }
                .countdown-days span { font-size: 12px; font-weight: 500; color: #64748b; margin-left: 4px; }
                .countdown-date { font-size: 11px; color: #64748b; }
                .countdown-item.exam { background: linear-gradient(135deg, #fff1f2, #fecaca); }
                .countdown-item.exam .countdown-days { color: #dc2626; }
                .countdown-item.holiday { background: linear-gradient(135deg, #fefce8, #fef9c3); }
                .countdown-item.holiday .countdown-days { color: #ca8a04; }

                .upcoming-item { display: flex; align-items: flex-start; gap: 10px; padding: 8px 0; border-bottom: 1px solid #f8fafc; cursor: pointer; }
                .upcoming-item:last-child { border-bottom: none; }
                .upcoming-item:hover .upcoming-title { color: #2563eb; }
                .upcoming-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; margin-top: 5px; }
                .upcoming-content { flex: 1; min-width: 0; }
                .upcoming-title { font-size: 12px; font-weight: 600; color: #1e293b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                .upcoming-date { font-size: 11px; color: #94a3b8; margin-top: 1px; }
                .upcoming-cat-pill { font-size: 9px; font-weight: 700; padding: 1px 6px; border-radius: 20px; white-space: nowrap; }

                .today-event { padding: 8px 10px; border-radius: 8px; margin-bottom: 6px; cursor: pointer; }
                .today-event-title { font-size: 12px; font-weight: 600; }
                .today-event-time { font-size: 11px; opacity: 0.7; margin-top: 2px; }

                .event-modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 20px; backdrop-filter: blur(4px); }
                .event-modal { background: white; border-radius: 20px; width: 100%; max-width: 520px; max-height: 85vh; overflow-y: auto; box-shadow: 0 20px 60px rgba(0,0,0,0.3); }
                .event-modal-header { padding: 24px 24px 16px; border-bottom: 1px solid #f1f5f9; position: sticky; top: 0; background: white; border-radius: 20px 20px 0 0; }
                .event-modal-cat { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 700; padding: 4px 12px; border-radius: 20px; margin-bottom: 10px; }
                .event-modal-title { font-size: 20px; font-weight: 800; color: #1e293b; line-height: 1.3; }
                .modal-close-btn { position: absolute; top: 16px; right: 16px; background: #f1f5f9; border: none; cursor: pointer; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #64748b; font-size: 14px; }
                .modal-close-btn:hover { background: #e2e8f0; }
                .event-modal-body { padding: 20px 24px 24px; display: flex; flex-direction: column; gap: 12px; }
                .event-detail-row { display: flex; align-items: flex-start; gap: 12px; }
                .event-detail-icon { color: #64748b; font-size: 14px; flex-shrink: 0; margin-top: 2px; }
                .event-detail-label { font-size: 11px; color: #94a3b8; font-weight: 600; text-transform: uppercase; }
                .event-detail-value { font-size: 13px; color: #1e293b; font-weight: 500; }
                .event-desc { background: #f8fafc; border-radius: 10px; padding: 12px; font-size: 13px; color: #475569; line-height: 1.6; }
                .modal-priority { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 700; padding: 3px 10px; border-radius: 20px; }
                .priority-Low { background: #f0fdf4; color: #15803d; }
                .priority-Medium { background: #fffbeb; color: #92400e; }
                .priority-High { background: #fff1f2; color: #be123c; }
                .priority-Critical { background: #faf5ff; color: #7e22ce; }

                .day-panel { background: white; border-radius: 14px; padding: 14px; box-shadow: 0 2px 12px rgba(0,0,0,0.08); margin-top: -8px; }
                .day-panel-title { font-weight: 700; font-size: 13px; color: #1e293b; margin-bottom: 10px; }

                .cal-loading { display: flex; align-items: center; justify-content: center; padding: 80px; flex-direction: column; gap: 16px; }
                .cal-spinner { width: 40px; height: 40px; border: 3px solid #e2e8f0; border-top-color: #2563eb; border-radius: 50%; animation: spin 0.8s linear infinite; }
                @keyframes spin { to { transform: rotate(360deg); } }

                @media print {
                    .cal-left, .cal-right, .cal-header .cal-actions, .view-tabs, .search-bar { display: none !important; }
                    .cal-page { display: block; }
                    .cal-main { box-shadow: none; }
                }
            `}</style>

            <div className="cal-page">
                {/* ─── LEFT: Academic Switcher & Filters ─── */}
                <div className="cal-left">
                    {/* Switcher Card */}
                    <div className="period-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: 13, fontWeight: 800, color: '#1e293b' }}>Academic Period</span>
                            {isPeriodAutoDetected && <span className="period-auto-badge">Auto</span>}
                        </div>
                        
                        <div>
                            <span style={{ display:'block', fontSize:10, color:'#94a3b8', fontWeight:700, marginBottom:4, textTransform:'uppercase' }}>Academic Year</span>
                            <select value={selectedYear} onChange={handleYearChange} className="period-select">
                                {academicYears.map(y => (
                                    <option key={y._id} value={y.label}>{y.label}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <span style={{ display:'block', fontSize:10, color:'#94a3b8', fontWeight:700, marginBottom:4, textTransform:'uppercase' }}>Semester</span>
                            <select value={selectedSemester} onChange={handleSemesterChange} className="period-select">
                                <option value="Semester I">Semester I (July-Dec)</option>
                                <option value="Semester II">Semester II (Jan-June)</option>
                            </select>
                        </div>

                        {!isPeriodAutoDetected && (
                            <button
                                onClick={handleResetPeriod}
                                style={{ border: 'none', background: '#eff6ff', color: '#2563eb', fontSize: 11, fontWeight: 700, padding: '6px 10px', borderRadius: 6, cursor: 'pointer', textAlign: 'center' }}
                            >
                                Reset to Current Semester
                            </button>
                        )}
                    </div>

                    {/* Category Filters */}
                    <div className="filter-card">
                        <div className="filter-title">
                            <span>Event Categories</span>
                            <button
                                onClick={() => setActiveFilters(activeFilters.length === Object.keys(CATEGORY_COLORS).length ? [] : Object.keys(CATEGORY_COLORS))}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 11, color: '#2563eb', fontWeight: 600 }}
                            >
                                {activeFilters.length === Object.keys(CATEGORY_COLORS).length ? 'None' : 'All'}
                            </button>
                        </div>
                        {Object.entries(CATEGORY_COLORS).map(([cat, clr]) => (
                            <div
                                key={cat}
                                className={`filter-item ${!activeFilters.includes(cat) ? 'inactive' : ''}`}
                                onClick={() => toggleFilter(cat)}
                            >
                                <div className="filter-dot" style={{ backgroundColor: clr.bg }} />
                                <span className="filter-label">{clr.label}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* ─── CENTER: Calendar View ─── */}
                <div className="cal-main">
                    {/* Header */}
                    <div className="cal-header">
                        <div className="cal-title-group">
                            <FaCalendarAlt className="cal-icon" />
                            <div>
                                <div className="cal-page-title">Academic Calendar</div>
                                <div className="cal-page-subtitle">{selectedYear} · {selectedSemester}</div>
                            </div>
                        </div>

                        {/* Navigation */}
                        <div className="cal-nav-group">
                            <button className="cal-nav-btn" onClick={navPrev}><FaChevronLeft /></button>
                            <span className="cal-current-label">
                                {viewMode === 'month'
                                    ? `${MONTHS[currentDate.getMonth()]} ${currentDate.getFullYear()}`
                                    : viewMode === 'week'
                                    ? `Week of ${currentDate.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}`
                                    : currentDate.toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric' })}
                            </span>
                            <button className="cal-nav-btn" onClick={navNext}><FaChevronRight /></button>
                            <button className="cal-today-btn" onClick={() => { setCurrentDate(today); setSelectedDay(today); }}>Today</button>
                        </div>

                        {/* View Tabs */}
                        <div className="view-tabs">
                            {[
                                { key: 'month', label: 'Month', icon: <FaThLarge /> },
                                { key: 'week', label: 'Week', icon: <FaRegCalendar /> },
                                { key: 'agenda', label: 'Agenda', icon: <FaListUl /> },
                                { key: 'timeline', label: 'Timeline', icon: <MdTimeline /> },
                            ].map(v => (
                                <button
                                    key={v.key}
                                    className={`view-tab ${viewMode === v.key ? 'active' : ''}`}
                                    onClick={() => setViewMode(v.key)}
                                >
                                    {v.icon} {v.label}
                                </button>
                            ))}
                        </div>

                        <div className="cal-actions">
                            <button className="cal-action-btn" onClick={handlePrint}><FaPrint /> Print</button>
                            <button className="cal-action-btn" onClick={handleExport}><FaDownload /> Export</button>
                        </div>
                    </div>

                    {/* Search */}
                    <div className="search-bar">
                        <FaSearch style={{ color: '#94a3b8' }} />
                        <input
                            className="search-input"
                            placeholder="Search university events, coursework, exams..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                        />
                        {searchQuery && (
                            <button onClick={() => setSearchQuery('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                                <FaTimes />
                            </button>
                        )}
                    </div>

                    {/* Calendar Grid Body */}
                    <div className="cal-body">
                        {loading ? (
                            <div className="cal-loading">
                                <div className="cal-spinner" />
                                <span style={{ color: '#94a3b8', fontSize: 14 }}>Loading calendar events...</span>
                            </div>
                        ) : (
                            <>
                                {viewMode === 'month' && renderMonthGrid()}
                                {viewMode === 'week' && renderWeekView()}
                                {viewMode === 'agenda' && renderAgendaView()}
                                {viewMode === 'timeline' && renderTimelineView()}
                            </>
                        )}
                    </div>

                    {/* Day Panel (detailed list when day is clicked in month view) */}
                    {viewMode === 'month' && selectedDay && eventsOnDay(selectedDay).length > 0 && (
                        <div className="day-panel">
                            <div className="day-panel-title">
                                {selectedDay.toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                                {isToday(selectedDay) && <span className="today-badge" style={{ marginLeft: 8 }}>Today</span>}
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                {eventsOnDay(selectedDay).map((e, i) => {
                                    const color = CATEGORY_COLORS[e.eventCategory] || CATEGORY_COLORS.Other;
                                    return (
                                        <div
                                            key={i}
                                            className="today-event"
                                            style={{ backgroundColor: color.light, borderLeft: `4px solid ${color.bg}`, cursor: 'pointer' }}
                                            onClick={() => setSelectedEvent(e)}
                                        >
                                            <div className="today-event-title" style={{ color: color.text }}>{e.title}</div>
                                            {(e.startTime || e.venue) && (
                                                <div className="today-event-time" style={{ color: color.text }}>
                                                    {e.startTime && `${e.startTime}${e.endTime ? ` – ${e.endTime}` : ''}`}
                                                    {e.venue && ` · ${e.venue}`}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>

                {/* ─── RIGHT Panel ─── */}
                <div className="cal-right">
                    {/* Countdown Card */}
                    <div className="side-card">
                        <div className="side-card-title"><FaStarOfLife /> Semester Countdowns</div>
                        {nextExam ? (
                            <div className="countdown-item exam">
                                <div className="countdown-label">Next Examination</div>
                                <div className="countdown-event">{nextExam.title}</div>
                                <div className="countdown-days">{daysUntil(nextExam)}<span>days</span></div>
                                <div className="countdown-date">{new Date(nextExam.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div>
                            </div>
                        ) : (
                            <div className="countdown-item"><div className="countdown-label">No upcoming examinations</div></div>
                        )}
                        {nextHoliday ? (
                            <div className="countdown-item holiday">
                                <div className="countdown-label">Next Holiday / Vacation</div>
                                <div className="countdown-event">{nextHoliday.title}</div>
                                <div className="countdown-days">{daysUntil(nextHoliday)}<span>days</span></div>
                                <div className="countdown-date">{new Date(nextHoliday.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div>
                            </div>
                        ) : (
                            <div className="countdown-item holiday"><div className="countdown-label">No holidays soon</div></div>
                        )}
                    </div>

                    {/* Today's Agenda list */}
                    {todayEvents.length > 0 && (
                        <div className="side-card">
                            <div className="side-card-title"><FaCalendarAlt /> Today's Events</div>
                            {todayEvents.map((e, i) => {
                                const color = CATEGORY_COLORS[e.eventCategory] || CATEGORY_COLORS.Other;
                                return (
                                    <div
                                        key={i}
                                        className="today-event"
                                        style={{ backgroundColor: color.light, borderLeft: `3px solid ${color.bg}`, cursor: 'pointer', marginBottom: 6 }}
                                        onClick={() => setSelectedEvent(e)}
                                    >
                                        <div className="today-event-title" style={{ color: color.text }}>{e.title}</div>
                                        {e.startTime && <div className="today-event-time" style={{ color: color.text }}>{e.startTime}</div>}
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* Upcoming Events */}
                    <div className="side-card">
                        <div className="side-card-title"><FaBell /> Upcoming Scheduled Events</div>
                        {upcomingEvents.length === 0 ? (
                            <div style={{ color: '#94a3b8', fontSize: 13, textAlign: 'center', padding: '20px 0' }}>No upcoming events.</div>
                        ) : upcomingEvents.map((e, i) => {
                            const color = CATEGORY_COLORS[e.eventCategory] || CATEGORY_COLORS.Other;
                            return (
                                <div key={i} className="upcoming-item" onClick={() => setSelectedEvent(e)}>
                                    <div className="upcoming-dot" style={{ backgroundColor: color.bg }} />
                                    <div className="upcoming-content">
                                        <div className="upcoming-title">{e.title}</div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                                            <span className="upcoming-date">{new Date(e.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                                            <span className="upcoming-cat-pill" style={{ backgroundColor: color.light, color: color.text }}>{color.label}</span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* ─── EVENT DETAILS MODAL ─── */}
            {selectedEvent && (
                <div className="event-modal-overlay" onClick={() => setSelectedEvent(null)}>
                    <div className="event-modal" onClick={e => e.stopPropagation()}>
                        <div className="event-modal-header">
                            <button className="modal-close-btn" onClick={() => setSelectedEvent(null)}><FaTimes /></button>
                            {(() => {
                                const color = CATEGORY_COLORS[selectedEvent.eventCategory] || CATEGORY_COLORS.Other;
                                return (
                                    <>
                                        <div className="event-modal-cat" style={{ backgroundColor: color.light, color: color.text }}>
                                            {CATEGORY_ICONS[selectedEvent.eventCategory]} {color.label}
                                        </div>
                                        <div className="event-modal-title">{selectedEvent.title}</div>
                                    </>
                                );
                            })()}
                        </div>
                        <div className="event-modal-body">
                            {selectedEvent.description && (
                                <div className="event-desc">{selectedEvent.description}</div>
                            )}
                            <div className="event-detail-row">
                                <FaClock className="event-detail-icon" />
                                <div>
                                    <div className="event-detail-label">Date & Time</div>
                                    <div className="event-detail-value">
                                        {new Date(selectedEvent.startDate).toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                                        {selectedEvent.endDate && selectedEvent.endDate !== selectedEvent.startDate && (
                                            <> — {new Date(selectedEvent.endDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}</>
                                        )}
                                        {selectedEvent.startTime && <div style={{ marginTop: 2, color: '#64748b', fontSize: 12 }}>{selectedEvent.startTime}{selectedEvent.endTime ? ` – ${selectedEvent.endTime}` : ''}</div>}
                                    </div>
                                </div>
                            </div>
                            {selectedEvent.venue && (
                                <div className="event-detail-row">
                                    <FaMapMarkerAlt className="event-detail-icon" />
                                    <div>
                                        <div className="event-detail-label">Venue</div>
                                        <div className="event-detail-value">{selectedEvent.venue}</div>
                                    </div>
                                </div>
                            )}
                            {selectedEvent.creatorName && (
                                <div className="event-detail-row">
                                    <FaUser className="event-detail-icon" />
                                    <div>
                                        <div className="event-detail-label">Creator</div>
                                        <div className="event-detail-value">{selectedEvent.creatorName} · {selectedEvent.creatorPosition}</div>
                                    </div>
                                </div>
                            )}
                            {selectedEvent.eventType && (
                                <div className="event-detail-row">
                                    <FaTag className="event-detail-icon" />
                                    <div>
                                        <div className="event-detail-label">Event Type</div>
                                        <div className="event-detail-value">{selectedEvent.eventType}</div>
                                    </div>
                                </div>
                            )}
                            {selectedEvent.priority && (
                                <div>
                                    <span className={`modal-priority priority-${selectedEvent.priority}`}>
                                        <FaTag /> {selectedEvent.priority} Priority
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
