import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBookOpen, FaPlus, FaEdit, FaTrash, FaTimes, FaSave, FaSpinner,
    FaCalendarAlt, FaSearch, FaFilter, FaDownload, FaPrint,
    FaChevronLeft, FaChevronRight, FaBell, FaBookOpen as FaBookOpen2,
    FaFlask, FaGraduationCap, FaBus, FaBed, FaBuilding, FaUniversity,
    FaMapMarkerAlt, FaClock, FaUser, FaTag, FaRegCalendar,
    FaListUl, FaThLarge, FaStarOfLife, FaPaperclip, FaUpload
} from 'react-icons/fa';
import { MdTimeline } from 'react-icons/md';
import useAuth from '../../hooks/useAuth';

const CATEGORY_COLORS = {
    University: { bg: '#2563eb', light: '#dbeafe', text: '#1e40af', label: 'University' },
    Department: { bg: '#1e3a8a', light: '#dde4fb', text: '#1e3a8a', label: 'Department' },
    Examination: { bg: '#dc2626', light: '#fee2e2', text: '#991b1b', label: 'Exam' },
    Faculty: { bg: '#10b981', light: '#d1fae5', text: '#065f46', label: 'Faculty' },
    Placement: { bg: '#f97316', light: '#ffedd5', text: '#9a3412', label: 'Placement' },
    Holiday: { bg: '#eab308', light: '#fef9c3', text: '#78350f', label: 'Holiday' },
    Hostel: { bg: '#ec4899', light: '#fce7f3', text: '#9d174d', label: 'Hostel' },
    Transport: { bg: '#6366f1', light: '#ede9fe', text: '#4338ca', label: 'Transport' },
    Library: { bg: '#0891b2', light: '#cffafe', text: '#155e75', label: 'Library' },
    Other: { bg: '#6b7280', light: '#f3f4f6', text: '#374151', label: 'Other' },
};

const CATEGORY_ICONS = {
    University: <FaUniversity />, Department: <FaBuilding />, Examination: <FaGraduationCap />,
    Faculty: <FaBookOpen2 />, Placement: <FaBuilding />, Holiday: <FaCalendarAlt />,
    Hostel: <FaBed />, Transport: <FaBus />, Library: <FaBookOpen2 />, Other: <FaTag />
};

const FACULTY_EVENT_TYPES = [
    'Assignment Deadline', 'Internal Test', 'Quiz', 'Practical Session', 'Viva Schedule',
    'Presentation Date', 'Lab Submission Deadline', 'Project Review', 'Manual Submission Deadline',
    'Consultation Hours', 'Classroom Activity', 'Extra Lecture', 'Other'
];

const FILTER_GROUPS = [
    { key: 'my', label: 'My Events', color: '#10b981' },
    { key: 'university', label: 'University Events', color: '#2563eb' },
    { key: 'dept', label: 'Department Events', color: '#1e3a8a' },
    { key: 'exam', label: 'Examination Events', color: '#dc2626' },
    { key: 'assignment', label: 'Assignment Events', color: '#8b5cf6' },
];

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
const ASSIGN_API = 'http://localhost:5001/api/assignments';

const defaultForm = {
    title: '', description: '', eventType: '',
    subjectName: '', targetSemester: '', division: '',
    startDate: '', endDate: '', startTime: '', endTime: '',
    venue: '', priority: 'Medium'
};

export default function FacultyCalendarPage() {
    const { user } = useAuth();
    const fileInputRef = useRef(null);
    const today = new Date();

    const [events, setEvents] = useState({ myEvents: [], universityEvents: [], deptEvents: [], examEvents: [] });
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState('month');
    const [currentDate, setCurrentDate] = useState(today);
    const [selectedDay, setSelectedDay] = useState(null);
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeFilters, setActiveFilters] = useState(['my', 'university', 'dept', 'exam']);

    const [academicYears, setAcademicYears] = useState([]);
    const [selectedYear, setSelectedYear] = useState('');
    const [selectedSemester, setSelectedSemester] = useState('');
    const [isPeriodAutoDetected, setIsPeriodAutoDetected] = useState(true);

    const [mySubjects, setMySubjects] = useState([]);
    const [subjectsLoading, setSubjectsLoading] = useState(true);

    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState(defaultForm);
    const [formAttachment, setFormAttachment] = useState(null);
    const [editingId, setEditingId] = useState(null);
    const [editingEvent, setEditingEvent] = useState(null);
    const [saving, setSaving] = useState(false);

    /* ─── Academic Period ─── */
    const detectPeriod = useCallback(async () => {
        try {
            const [periodRes, yearsRes] = await Promise.all([
                axios.get(`${API}/current-period`),
                axios.get(`${API}/years`)
            ]);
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

    useEffect(() => { detectPeriod(); }, [detectPeriod]);

    /* ─── Faculty Assignments ─── */
    useEffect(() => {
        const load = async () => {
            setSubjectsLoading(true);
            try {
                const res = await axios.get(`${ASSIGN_API}/my-subjects`);
                setMySubjects(res.data || []);
            } catch {
                setMySubjects([]);
            } finally {
                setSubjectsLoading(false);
            }
        };
        load();
    }, []);

    const subjectOptions = useMemo(() => {
        if (mySubjects.length > 0) {
            return [...new Set(mySubjects.map(s => s.subject))].sort();
        }
        return user?.subjects || [];
    }, [mySubjects, user]);

    const semesterOptions = useMemo(() => {
        if (mySubjects.length > 0 && form.subjectName) {
            return [...new Set(
                mySubjects.filter(s => s.subject === form.subjectName).map(s => s.semester)
            )].sort();
        }
        return [];
    }, [mySubjects, form.subjectName]);

    const divisionOptions = useMemo(() => {
        if (mySubjects.length > 0 && form.subjectName && form.targetSemester) {
            return [...new Set(
                mySubjects.filter(s => s.subject === form.subjectName && String(s.semester) === String(form.targetSemester)).map(s => s.division)
            )].sort();
        }
        return [];
    }, [mySubjects, form.subjectName, form.targetSemester]);

    useEffect(() => {
        if (!editingId && semesterOptions.length === 1 && form.targetSemester === '') {
            setForm(p => ({ ...p, targetSemester: String(semesterOptions[0]) }));
        }
    }, [semesterOptions, editingId]);

    useEffect(() => {
        if (!editingId && divisionOptions.length === 1 && form.division === '') {
            setForm(p => ({ ...p, division: String(divisionOptions[0]) }));
        }
    }, [divisionOptions, editingId]);

    /* ─── Events ─── */
    const fetchData = useCallback(async (year, semester) => {
        if (!year || !semester) return;
        setLoading(true);
        try {
            const res = await axios.get(`${API}/events/faculty?academicYear=${year}&semester=${semester}`);
            setEvents(res.data.data || {});
        } catch (err) {
            toast.error('Failed to load faculty calendar');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (selectedYear && selectedSemester) {
            fetchData(selectedYear, selectedSemester);
        }
    }, [fetchData, selectedYear, selectedSemester]);

    const handleYearChange = (e) => {
        setSelectedYear(e.target.value);
        setIsPeriodAutoDetected(false);
    };

    const handleSemesterChange = (e) => {
        setSelectedSemester(e.target.value);
        setIsPeriodAutoDetected(false);
    };

    const handleResetPeriod = () => { detectPeriod(); };

    /* ─── Event Merging & Filtering ─── */
    const allEvents = useMemo(() => {
        const merged = [
            ...(events.myEvents || []).map(e => ({ ...e, _isEditable: e.creatorId === user?._id && e.eventCategory === 'Faculty' })),
            ...(events.universityEvents || []).map(e => ({ ...e, _isEditable: false })),
            ...(events.deptEvents || []).map(e => ({ ...e, _isEditable: false })),
            ...(events.examEvents || []).map(e => ({ ...e, _isEditable: false })),
        ];
        // Deduplicate by _id (myEvents might overlap with published groups if status matches)
        const seen = new Set();
        return merged.filter(e => {
            if (seen.has(e._id)) return false;
            seen.add(e._id);
            return true;
        });
    }, [events, user]);

    const filteredEvents = useMemo(() => {
        return allEvents.filter(e => {
            const matchMy = activeFilters.includes('my') && e.creatorId === user?._id;
            const matchUniv = activeFilters.includes('university') && (e.eventCategory === 'University' || e.eventCategory === 'Holiday');
            const matchDept = activeFilters.includes('dept') && e.eventCategory === 'Department';
            const matchExam = activeFilters.includes('exam') && e.eventCategory === 'Examination';
            const matchAssign = activeFilters.includes('assignment') && e.sourceModule === 'Assignment';
            const matchCategory = matchMy || matchUniv || matchDept || matchExam || matchAssign;
            const matchSearch = !searchQuery ||
                e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (e.description || '').toLowerCase().includes(searchQuery.toLowerCase());
            return matchCategory && matchSearch;
        });
    }, [allEvents, activeFilters, searchQuery, user]);

    const eventsOnDay = useCallback((date) => {
        if (!date) return [];
        const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        return filteredEvents.filter(e => {
            const sd = new Date(e.startDate);
            const ed = e.endDate ? new Date(e.endDate) : sd;
            const start = new Date(sd.getFullYear(), sd.getMonth(), sd.getDate());
            const end = new Date(ed.getFullYear(), ed.getMonth(), ed.getDate());
            return target >= start && target <= end;
        });
    }, [filteredEvents]);

    const toggleFilter = (key) => {
        setActiveFilters(prev =>
            prev.includes(key) ? prev.filter(f => f !== key) : [...prev, key]
        );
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

    /* ─── CRUD ─── */
    const openCreateForm = (prefillDate) => {
        setForm({
            ...defaultForm,
            startDate: prefillDate || ''
        });
        setFormAttachment(null);
        setEditingId(null);
        setEditingEvent(null);
        setShowForm(true);
    };

    const openEditForm = (e) => {
        setForm({
            title: e.title || '',
            description: e.description || '',
            eventType: e.eventType || '',
            subjectName: e.subjectName || '',
            targetSemester: e.targetSemester || '',
            division: e.division || '',
            startDate: e.startDate?.split('T')[0] || '',
            endDate: e.endDate?.split('T')[0] || '',
            startTime: e.startTime || '',
            endTime: e.endTime || '',
            venue: e.venue || '',
            priority: e.priority || 'Medium',
        });
        setFormAttachment(null);
        setEditingId(e._id);
        setEditingEvent(e);
        setShowForm(true);
    };

    const handleSave = async () => {
        if (!form.title || !form.startDate) { toast.error('Title and start date required'); return; }
        setSaving(true);
        try {
            const formData = new FormData();
            formData.append('title', form.title);
            formData.append('description', form.description || '');
            formData.append('eventType', form.eventType || '');
            formData.append('subjectName', form.subjectName || '');
            formData.append('startDate', form.startDate);
            formData.append('endDate', form.endDate || '');
            formData.append('startTime', form.startTime || '');
            formData.append('endTime', form.endTime || '');
            formData.append('venue', form.venue || '');
            formData.append('priority', form.priority);
            formData.append('eventCategory', 'Faculty');
            formData.append('visibilityScope', 'Division');
            formData.append('department', user?.department || '');
            formData.append('targetSemester', form.targetSemester ? String(Number(form.targetSemester)) : (user?.assignedSemester ? String(user.assignedSemester) : ''));
            formData.append('division', form.division || (user?.divisions?.[0] || ''));
            formData.append('academicYear', selectedYear);
            formData.append('semester', selectedSemester);
            if (formAttachment) {
                formData.append('attachment', formAttachment);
            }

            const config = { headers: { 'Content-Type': 'multipart/form-data' } };

            if (editingId) {
                await axios.put(`${API}/events/${editingId}`, formData, config);
                toast.success('Event updated!');
            } else {
                await axios.post(`${API}/events`, formData, config);
                toast.success('Event created! Automatically visible to students.');
            }
            setShowForm(false);
            setForm(defaultForm);
            setFormAttachment(null);
            setEditingId(null);
            setEditingEvent(null);
            fetchData(selectedYear, selectedSemester);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Save failed');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Remove this event from student calendars?')) return;
        try {
            await axios.delete(`${API}/events/${id}`);
            toast.success('Event removed');
            fetchData(selectedYear, selectedSemester);
        } catch (err) {
            toast.error('Delete failed');
        }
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

    const upcomingEvents = useMemo(() => {
        return filteredEvents
            .filter(e => new Date(e.startDate) >= today)
            .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
            .slice(0, 8);
    }, [filteredEvents, today]);

    const todayEvents = useMemo(() => eventsOnDay(today), [eventsOnDay, today]);

    const nextExam = useMemo(() => {
        return filteredEvents
            .filter(e => e.eventCategory === 'Examination' && new Date(e.startDate) >= today)
            .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))[0];
    }, [filteredEvents, today]);

    const nextHoliday = useMemo(() => {
        return filteredEvents
            .filter(e => (e.eventCategory === 'Holiday' || e.eventType === 'Vacation') && new Date(e.startDate) >= today)
            .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))[0];
    }, [filteredEvents, today]);

    const daysUntil = (event) => {
        if (!event) return null;
        return Math.ceil((new Date(event.startDate) - today) / 86400000);
    };

    /* ─── Calendar Views ─── */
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
                    {DAYS.map(d => (<div key={d} className="cal-day-header">{d}</div>))}
                </div>
                <div className="cal-cells">
                    {cells.map((date, idx) => {
                        if (!date) return <div key={`blank-${idx}`} className="cal-cell empty" />;
                        const dayEvts = eventsOnDay(date);
                        const isSel = selectedDay && sameDay(date, selectedDay);
                        return (
                            <div
                                key={idx}
                                className={`cal-cell ${isToday(date) ? 'today' : ''} ${isSel ? 'selected' : ''}`}
                                onClick={() => { setSelectedDay(date); openCreateForm(date.toISOString().split('T')[0]); }}
                            >
                                <span className={`cal-date-num ${isToday(date) ? 'today-num' : ''}`}>
                                    {date.getDate()}
                                </span>
                                <div className="cal-events-dots">
                                    {dayEvts.slice(0, 3).map((e, i) => {
                                        const color = CATEGORY_COLORS[e.eventCategory] || CATEGORY_COLORS.Other;
                                        const isEditable = e._isEditable;
                                        return (
                                            <div
                                                key={i}
                                                className={`cal-event-dot ${isEditable ? 'editable' : ''}`}
                                                style={{ backgroundColor: isEditable ? color.bg : color.light, color: isEditable ? 'white' : color.text, borderLeft: isEditable ? 'none' : `2px solid ${color.bg}` }}
                                                title={e.title + (e.sourceModule === 'Assignment' ? ' (from Assignment)' : '')}
                                                onClick={(ev) => { ev.stopPropagation(); setSelectedEvent(e); }}
                                            >
                                                {e.sourceModule === 'Assignment' && <span style={{ marginRight: 2 }}>📋</span>}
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
                                    <div className="week-empty" onClick={() => openCreateForm(d.toISOString().split('T')[0])}>+</div>
                                ) : dayEvts.map((e, j) => {
                                    const color = CATEGORY_COLORS[e.eventCategory] || CATEGORY_COLORS.Other;
                                    const isEditable = e._isEditable;
                                    return (
                                        <div
                                            key={j}
                                            className={`week-event-chip ${isEditable ? 'editable' : ''}`}
                                            style={{
                                                backgroundColor: isEditable ? color.light : '#f8fafc',
                                                borderLeft: `3px solid ${color.bg}`,
                                                color: color.text,
                                                cursor: isEditable ? 'pointer' : 'default'
                                            }}
                                            title={e.title}
                                            onClick={() => {
                                                if (isEditable) {
                                                    openEditForm(e);
                                                } else {
                                                    setSelectedEvent(e);
                                                }
                                            }}
                                        >
                                            <span className="chip-title">
                                                {e.sourceModule === 'Assignment' && <span style={{ marginRight: 2 }}>📋</span>}
                                                {e.title}
                                            </span>
                                            {e.startTime && <span className="chip-time">{e.startTime}</span>}
                                            {isEditable && (
                                                <span className="chip-actions">
                                                    <FaEdit size={10} onClick={(ev) => { ev.stopPropagation(); openEditForm(e); }} />
                                                    <FaTrash size={10} onClick={(ev) => { ev.stopPropagation(); handleDelete(e._id); }} style={{ marginLeft: 4 }} />
                                                </span>
                                            )}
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
                                const isEditable = e._isEditable;
                                return (
                                    <div
                                        key={i}
                                        className="agenda-event"
                                        style={{ borderLeft: `4px solid ${color.bg}` }}
                                        onClick={() => isEditable ? openEditForm(e) : setSelectedEvent(e)}
                                    >
                                        <div className="agenda-event-cat" style={{ backgroundColor: color.light, color: color.text }}>
                                            {CATEGORY_ICONS[e.eventCategory]} {color.label}
                                            {e.sourceModule === 'Assignment' && <span style={{ marginLeft: 4 }}>📋</span>}
                                        </div>
                                        <div className="agenda-event-title">{e.title}</div>
                                        <div className="agenda-event-meta">
                                            {e.startTime && <span><FaClock style={{ marginRight: 4 }} />{e.startTime}{e.endTime ? ` – ${e.endTime}` : ''}</span>}
                                            {e.venue && <span><FaMapMarkerAlt style={{ marginRight: 4 }} />{e.venue}</span>}
                                            {e.subjectName && <span><FaBookOpen2 style={{ marginRight: 4 }} />{e.subjectName}</span>}
                                        </div>
                                        {isEditable && (
                                            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                                                <button onClick={(ev) => { ev.stopPropagation(); openEditForm(e); }} style={{ background: '#dbeafe', color: '#2563eb', border: 'none', cursor: 'pointer', padding: '4px 8px', borderRadius: 6, fontSize: 11, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 3 }}><FaEdit /> Edit</button>
                                                <button onClick={(ev) => { ev.stopPropagation(); handleDelete(e._id); }} style={{ background: '#fee2e2', color: '#dc2626', border: 'none', cursor: 'pointer', padding: '4px 8px', borderRadius: 6, fontSize: 11, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 3 }}><FaTrash /> Delete</button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    );
                })}
            </div>
        );
    };

    const renderTimelineView = () => {
        const sorted = [...filteredEvents].sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
        if (sorted.length === 0) {
            return <div className="agenda-empty" style={{ padding: 40 }}>No events match your filters.</div>;
        }
        return (
            <div className="timeline-view">
                {sorted.map((e, i) => {
                    const color = CATEGORY_COLORS[e.eventCategory] || CATEGORY_COLORS.Other;
                    const isPast = new Date(e.startDate) < today;
                    const isEditable = e._isEditable;
                    return (
                        <div key={i} className={`timeline-item ${isPast ? 'past' : ''}`}>
                            <div className="timeline-dot" style={{ backgroundColor: color.bg }} />
                            <div className="timeline-date">
                                {new Date(e.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </div>
                            <div
                                className="timeline-content"
                                style={{ borderLeft: `3px solid ${color.bg}` }}
                                onClick={() => isEditable ? openEditForm(e) : setSelectedEvent(e)}
                            >
                                <span className="timeline-cat" style={{ backgroundColor: color.light, color: color.text }}>
                                    {color.label}
                                    {e.sourceModule === 'Assignment' && <span style={{ marginLeft: 4 }}>📋</span>}
                                </span>
                                <div className="timeline-title">{e.title}</div>
                                {e.venue && <div className="timeline-venue"><FaMapMarkerAlt /> {e.venue}</div>}
                                {isEditable && (
                                    <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                                        <button onClick={(ev) => { ev.stopPropagation(); openEditForm(e); }} style={{ background: '#dbeafe', color: '#2563eb', border: 'none', cursor: 'pointer', padding: '3px 7px', borderRadius: 5, fontSize: 10, fontWeight: 600 }}><FaEdit size={10} /> Edit</button>
                                        <button onClick={(ev) => { ev.stopPropagation(); handleDelete(e._id); }} style={{ background: '#fee2e2', color: '#dc2626', border: 'none', cursor: 'pointer', padding: '3px 7px', borderRadius: 5, fontSize: 10, fontWeight: 600 }}><FaTrash size={10} /> Delete</button>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    };

    if (loading && !events.myEvents) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '50vh', flexDirection: 'column', gap: 16 }}>
                <FaSpinner style={{ fontSize: 32, color: '#10b981', animation: 'spin 1s linear infinite' }} />
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                <span style={{ color: '#64748b' }}>Loading Faculty Calendar...</span>
            </div>
        );
    }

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

                .period-card { background: white; border-radius: 16px; padding: 16px; box-shadow: 0 2px 12px rgba(0,0,0,0.08); display: flex; flex-direction: column; gap: 10px; }
                .period-select { width: 100%; padding: 8px; border: 1.5px solid #e2e8f0; border-radius: 8px; font-size: 12px; color: #334155; font-weight: 600; outline: none; background: #f8fafc; }
                .period-auto-badge { align-self: flex-start; font-size: 10px; background: #ecfdf5; color: #059669; font-weight: 700; padding: 2px 8px; border-radius: 20px; }

                .cal-main { flex: 1; display: flex; flex-direction: column; gap: 16px; min-width: 0; }
                .cal-header { background: white; border-radius: 16px; padding: 16px 20px; box-shadow: 0 2px 12px rgba(0,0,0,0.08); display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
                .cal-title-group { display: flex; align-items: center; gap: 10px; flex: 1; }
                .cal-icon { color: #10b981; font-size: 22px; }
                .cal-page-title { font-weight: 800; font-size: 20px; color: #1e293b; }
                .cal-page-subtitle { font-size: 13px; color: #64748b; margin-top: 2px; }
                .cal-nav-group { display: flex; align-items: center; gap: 4px; }
                .cal-nav-btn { background: #f1f5f9; border: none; cursor: pointer; padding: 8px 12px; border-radius: 8px; color: #475569; font-size: 14px; display: flex; align-items: center; }
                .cal-nav-btn:hover { background: #e2e8f0; }
                .cal-current-label { font-weight: 700; font-size: 15px; color: #1e293b; min-width: 160px; text-align: center; }
                .cal-today-btn { background: #10b981; color: white; border: none; cursor: pointer; padding: 8px 14px; border-radius: 8px; font-size: 13px; font-weight: 600; }
                .create-event-btn { background: #10b981; color: white; border: none; cursor: pointer; padding: 10px 18px; border-radius: 10px; font-weight: 600; font-size: 14px; display: flex; align-items: center; gap: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); }
                .create-event-btn:hover { background: #059669; }
                .view-tabs { display: flex; background: #f1f5f9; border-radius: 10px; padding: 3px; gap: 2px; }
                .view-tab { background: none; border: none; cursor: pointer; padding: 6px 12px; border-radius: 8px; font-size: 12px; font-weight: 600; color: #64748b; display: flex; align-items: center; gap: 5px; white-space: nowrap; }
                .view-tab.active { background: white; color: #10b981; box-shadow: 0 1px 4px rgba(0,0,0,0.1); }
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
                .cal-cell.selected { background: #dbeafe; border-color: #10b981; }
                .cal-cell.empty { cursor: default; }
                .cal-date-num { font-size: 13px; font-weight: 600; color: #475569; width: 26px; height: 26px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; }
                .today-num { background: #10b981 !important; color: white !important; font-weight: 800; }
                .cal-events-dots { display: flex; flex-direction: column; gap: 2px; margin-top: 4px; min-width: 0; }
                .cal-event-dot { padding: 2px 5px; border-radius: 4px; font-size: 10px; font-weight: 600; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; box-sizing: border-box; width: 100%; display: block; }
                .cal-event-dot.editable { cursor: pointer; }
                .cal-event-dot.editable:hover { opacity: 0.85; }
                .cal-more { font-size: 10px; color: #64748b; padding: 1px 5px; }

                .week-view { display: flex; flex-direction: column; }
                .week-header { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); border-bottom: 2px solid #f1f5f9; }
                .week-day-col { text-align: center; padding: 10px 4px; border-bottom: 2px solid transparent; }
                .week-day-col.today { border-bottom-color: #10b981; }
                .week-day-name { font-size: 11px; font-weight: 600; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px; }
                .week-day-num { font-size: 18px; font-weight: 800; color: #1e293b; margin-top: 2px; width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; }
                .week-day-num.today-num { background: #10b981; color: white; }
                .week-body { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; margin-top: 8px; }
                .week-day-events { display: flex; flex-direction: column; gap: 3px; padding: 6px; background: #f8fafc; border-radius: 8px; min-width: 0; box-sizing: border-box; max-height: 350px; overflow-y: auto; min-height: 40px; }
                .week-day-events::-webkit-scrollbar { width: 3px; }
                .week-day-events::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
                .week-day-events.today-col { background: #eff6ff; }
                .week-empty { color: #94a3b8; font-size: 20px; text-align: center; padding: 8px 0; cursor: pointer; border-radius: 6px; transition: background 0.15s; }
                .week-empty:hover { background: #e2e8f0; color: #10b981; }
                .week-event-chip { padding: 6px 8px; border-radius: 6px; cursor: pointer; transition: box-shadow 0.15s, opacity 0.15s; box-sizing: border-box; width: 100%; min-width: 0; box-shadow: 0 1px 2px rgba(0,0,0,0.05); position: relative; }
                .week-event-chip:hover { opacity: 0.9; box-shadow: 0 2px 6px rgba(0,0,0,0.1); }
                .week-event-chip.editable:hover .chip-actions { display: flex; }
                .chip-title { display: block; font-size: 11px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .chip-time { display: block; font-size: 10px; margin-top: 1px; opacity: 0.75; }
                .chip-actions { display: none; position: absolute; top: 2px; right: 4px; background: rgba(255,255,255,0.9); padding: 1px 4px; border-radius: 4px; gap: 2px; align-items: center; }

                .agenda-view { display: flex; flex-direction: column; gap: 0; }
                .agenda-empty { text-align: center; padding: 60px; color: #94a3b8; font-size: 15px; }
                .agenda-group { margin-bottom: 16px; }
                .agenda-date-header { display: flex; align-items: center; gap: 10px; padding: 10px 16px; background: #f8fafc; border-radius: 10px; margin-bottom: 8px; }
                .agenda-date-header.agenda-today { background: #eff6ff; }
                .agenda-day-name { font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; width: 32px; }
                .agenda-day-num { font-size: 22px; font-weight: 800; color: #1e293b; width: 36px; }
                .agenda-month { font-size: 13px; color: #64748b; flex: 1; }
                .today-badge { background: #10b981; color: white; font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 20px; }
                .agenda-event { display: flex; flex-direction: column; gap: 4px; padding: 12px 16px; background: white; border-radius: 10px; margin-bottom: 6px; cursor: pointer; transition: box-shadow 0.15s; border: 1px solid #f1f5f9; }
                .agenda-event:hover { box-shadow: 0 4px 12px rgba(0,0,0,0.08); }
                .agenda-event-cat { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 20px; white-space: nowrap; width: fit-content; }
                .agenda-event-title { font-weight: 600; font-size: 14px; color: #1e293b; }
                .agenda-event-meta { display: flex; align-items: center; gap: 12px; font-size: 12px; color: #64748b; flex-wrap: wrap; margin-top: 2px; }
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
                .timeline-cat { display: inline-flex; align-items: center; font-size: 10px; font-weight: 700; padding: 1px 8px; border-radius: 20px; margin-bottom: 4px; }
                .timeline-title { font-weight: 600; font-size: 13px; color: #1e293b; }
                .timeline-venue { font-size: 11px; color: #94a3b8; margin-top: 3px; display: flex; align-items: center; gap: 4px; }
                .timeline-item.past .timeline-content { opacity: 0.6; }

                .cal-right { width: 260px; flex-shrink: 0; display: flex; flex-direction: column; gap: 16px; }
                .side-card { background: white; border-radius: 16px; padding: 16px; box-shadow: 0 2px 12px rgba(0,0,0,0.08); }
                .side-card-title { font-weight: 700; font-size: 13px; color: #1e293b; margin-bottom: 12px; display: flex; align-items: center; gap: 7px; }
                .side-card-title svg { color: #10b981; }

                .countdown-item { background: linear-gradient(135deg, #eff6ff, #dbeafe); border-radius: 10px; padding: 12px; margin-bottom: 8px; }
                .countdown-label { font-size: 11px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; }
                .countdown-event { font-size: 13px; font-weight: 700; color: #1e293b; margin: 4px 0; }
                .countdown-days { font-size: 24px; font-weight: 900; color: #10b981; }
                .countdown-days span { font-size: 12px; font-weight: 500; color: #64748b; margin-left: 4px; }
                .countdown-date { font-size: 11px; color: #64748b; }
                .countdown-item.exam { background: linear-gradient(135deg, #fff1f2, #fecaca); }
                .countdown-item.exam .countdown-days { color: #dc2626; }
                .countdown-item.holiday { background: linear-gradient(135deg, #fefce8, #fef9c3); }
                .countdown-item.holiday .countdown-days { color: #ca8a04; }

                .upcoming-item { display: flex; align-items: flex-start; gap: 10px; padding: 8px 0; border-bottom: 1px solid #f8fafc; cursor: pointer; }
                .upcoming-item:last-child { border-bottom: none; }
                .upcoming-item:hover .upcoming-title { color: #10b981; }
                .upcoming-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; margin-top: 5px; }
                .upcoming-content { flex: 1; min-width: 0; }
                .upcoming-title { font-size: 12px; font-weight: 600; color: #1e293b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                .upcoming-date { font-size: 11px; color: #94a3b8; margin-top: 1px; }
                .upcoming-cat-pill { font-size: 9px; font-weight: 700; padding: 1px 6px; border-radius: 20px; white-space: nowrap; }

                .today-item { padding: 8px 10px; border-radius: 8px; margin-bottom: 6px; cursor: pointer; }
                .today-item-title { font-size: 12px; font-weight: 600; }
                .today-item-time { font-size: 11px; opacity: 0.7; margin-top: 2px; }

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

                .form-modal { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 20px; backdrop-filter: blur(4px); }
                .form-container { background: white; border-radius: 20px; width: 100%; max-width: 560px; max-height: 90vh; overflow-y: auto; box-shadow: 0 20px 60px rgba(0,0,0,0.3); }
                .form-header { padding: 20px 24px; border-bottom: 1px solid #f1f5f9; display: flex; justify-content: space-between; align-items: center; position: sticky; top: 0; background: white; border-radius: 20px 20px 0 0; }
                .form-body { padding: 20px 24px; display: flex; flex-direction: column; gap: 14px; }
                .form-label { display: block; font-size: 12px; font-weight: 600; color: #475569; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.4px; }
                .form-input { width: 100%; padding: 10px 12px; border: 1.5px solid #e2e8f0; border-radius: 8px; font-size: 14px; color: #1e293b; outline: none; background: #f8fafc; box-sizing: border-box; font-family: inherit; }
                .form-input:focus { border-color: #10b981; }
                .form-select { width: 100%; padding: 10px 12px; border: 1.5px solid #e2e8f0; border-radius: 8px; font-size: 14px; color: #1e293b; outline: none; background: #f8fafc; box-sizing: border-box; font-family: inherit; }
                .form-select:focus { border-color: #10b981; }

                .no-assign-msg { font-size: 12px; color: #94a3b8; font-style: italic; padding: 6px 0; }

                .cal-loading { display: flex; align-items: center; justify-content: center; padding: 80px; flex-direction: column; gap: 16px; }
                @keyframes spin { to { transform: rotate(360deg); } }

                @media print {
                    .cal-left, .cal-right, .cal-header .cal-actions, .view-tabs, .search-bar { display: none !important; }
                    .cal-page { display: block; }
                    .cal-main { box-shadow: none; }
                }
            `}</style>

            <div className="cal-page">
                {/* ─── LEFT SIDEBAR ─── */}
                <div className="cal-left">
                    <div className="period-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: 13, fontWeight: 800, color: '#1e293b' }}>Academic Period</span>
                            {isPeriodAutoDetected && <span className="period-auto-badge">Auto</span>}
                        </div>
                        <div>
                            <span style={{ display: 'block', fontSize: 10, color: '#94a3b8', fontWeight: 700, marginBottom: 4, textTransform: 'uppercase' }}>Academic Year</span>
                            <select value={selectedYear} onChange={handleYearChange} className="period-select">
                                {academicYears.map(y => (
                                    <option key={y._id} value={y.label}>{y.label}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <span style={{ display: 'block', fontSize: 10, color: '#94a3b8', fontWeight: 700, marginBottom: 4, textTransform: 'uppercase' }}>Semester</span>
                            <select value={selectedSemester} onChange={handleSemesterChange} className="period-select">
                                <option value="Semester I">Semester I (July-Dec)</option>
                                <option value="Semester II">Semester II (Jan-June)</option>
                            </select>
                        </div>
                        {!isPeriodAutoDetected && (
                            <button onClick={handleResetPeriod} style={{ border: 'none', background: '#eff6ff', color: '#10b981', fontSize: 11, fontWeight: 700, padding: '6px 10px', borderRadius: 6, cursor: 'pointer', textAlign: 'center' }}>
                                Reset to Current Semester
                            </button>
                        )}
                    </div>

                    <div className="filter-card">
                        <div className="filter-title">
                            <span>Show Events</span>
                            <button
                                onClick={() => setActiveFilters(activeFilters.length === FILTER_GROUPS.length ? [] : FILTER_GROUPS.map(g => g.key))}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 11, color: '#10b981', fontWeight: 600 }}
                            >
                                {activeFilters.length === FILTER_GROUPS.length ? 'None' : 'All'}
                            </button>
                        </div>
                        {FILTER_GROUPS.map(g => (
                            <div
                                key={g.key}
                                className={`filter-item ${!activeFilters.includes(g.key) ? 'inactive' : ''}`}
                                onClick={() => toggleFilter(g.key)}
                            >
                                <div className="filter-dot" style={{ backgroundColor: g.color }} />
                                <span className="filter-label">{g.label}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* ─── CENTER: CALENDAR ─── */}
                <div className="cal-main">
                    <div className="cal-header">
                        <div className="cal-title-group">
                            <FaBookOpen className="cal-icon" />
                            <div>
                                <div className="cal-page-title">Academic Calendar</div>
                                <div className="cal-page-subtitle">Faculty Portal · {user?.name} · {user?.facultyPosition} · {selectedYear} · {selectedSemester}</div>
                            </div>
                        </div>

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
                            <button className="create-event-btn" onClick={() => openCreateForm('')}>
                                <FaPlus /> Create Event
                            </button>
                        </div>
                    </div>

                    <div className="search-bar">
                        <FaSearch style={{ color: '#94a3b8' }} />
                        <input
                            className="search-input"
                            placeholder="Search events by title or description..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                        />
                        {searchQuery && (
                            <button onClick={() => setSearchQuery('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                                <FaTimes />
                            </button>
                        )}
                    </div>

                    <div className="cal-body">
                        {loading ? (
                            <div className="cal-loading">
                                <FaSpinner style={{ fontSize: 32, color: '#10b981', animation: 'spin 1s linear infinite' }} />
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
                </div>

                {/* ─── RIGHT PANEL ─── */}
                <div className="cal-right">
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

                    {todayEvents.length > 0 && (
                        <div className="side-card">
                            <div className="side-card-title"><FaCalendarAlt /> Today's Events</div>
                            {todayEvents.map((e, i) => {
                                const color = CATEGORY_COLORS[e.eventCategory] || CATEGORY_COLORS.Other;
                                return (
                                    <div
                                        key={i}
                                        className="today-item"
                                        style={{ backgroundColor: color.light, borderLeft: `3px solid ${color.bg}`, cursor: 'pointer' }}
                                        onClick={() => setSelectedEvent(e)}
                                    >
                                        <div className="today-item-title" style={{ color: color.text }}>{e.title}</div>
                                        {e.startTime && <div className="today-item-time" style={{ color: color.text }}>{e.startTime}</div>}
                                    </div>
                                );
                            })}
                        </div>
                    )}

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

            {/* ─── CREATE/EDIT FORM MODAL ─── */}
            {showForm && (
                <div className="form-modal" onClick={() => setShowForm(false)}>
                    <div className="form-container" onClick={e => e.stopPropagation()}>
                        <div className="form-header">
                            <div>
                                <div style={{ fontWeight: 800, fontSize: 18 }}>
                                    {editingId ? 'Edit Event' : '📚 Create Academic Event'}
                                </div>
                                <div style={{ fontSize: 12, color: '#10b981', marginTop: 2 }}>
                                    Auto-published to students in the selected division — no approval needed
                                </div>
                            </div>
                            <button className="modal-close-btn" onClick={() => setShowForm(false)}><FaTimes /></button>
                        </div>
                        <div className="form-body">
                            <div>
                                <label className="form-label">Event Title *</label>
                                <input className="form-input" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="e.g. Assignment Deadline: Unit 2" />
                            </div>
                            <div>
                                <label className="form-label">Description</label>
                                <textarea className="form-input" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Details..." style={{ height: 72, resize: 'vertical' }} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div>
                                    <label className="form-label">Event Type *</label>
                                    <select className="form-select" value={form.eventType} onChange={e => setForm(p => ({ ...p, eventType: e.target.value }))}>
                                        <option value="">Select type...</option>
                                        {FACULTY_EVENT_TYPES.map(t => <option key={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="form-label">Subject</label>
                                    {subjectsLoading ? (
                                        <FaSpinner style={{ animation: 'spin 1s linear infinite', color: '#94a3b8', marginTop: 8 }} />
                                    ) : subjectOptions.length > 0 ? (
                                        <select className="form-select" value={form.subjectName} onChange={e => setForm(p => ({ ...p, subjectName: e.target.value, targetSemester: '', division: '' }))}>
                                            <option value="">Select subject...</option>
                                            {subjectOptions.map(s => <option key={s}>{s}</option>)}
                                        </select>
                                    ) : (
                                        <div className="no-assign-msg">No subjects have been assigned yet. Please contact your HOD.</div>
                                    )}
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div>
                                    <label className="form-label">Semester</label>
                                    {subjectOptions.length === 0 ? (
                                        <div className="no-assign-msg">No teaching assignments have been assigned to you yet.</div>
                                    ) : !form.subjectName ? (
                                        <select className="form-select" disabled value="">
                                            <option value="">Select a subject first</option>
                                        </select>
                                    ) : semesterOptions.length === 0 ? (
                                        <select className="form-select" disabled value="">
                                            <option value="">No semesters available</option>
                                        </select>
                                    ) : (
                                        <select className="form-select" value={form.targetSemester} onChange={e => setForm(p => ({ ...p, targetSemester: e.target.value, division: '' }))}>
                                            <option value="">Select semester...</option>
                                            {semesterOptions.map(s => <option key={s} value={String(s)}>Semester {s}</option>)}
                                        </select>
                                    )}
                                </div>
                                <div>
                                    <label className="form-label">Division</label>
                                    {subjectOptions.length === 0 ? (
                                        <div className="no-assign-msg">No teaching assignments have been assigned to you yet.</div>
                                    ) : !form.subjectName ? (
                                        <select className="form-select" disabled value="">
                                            <option value="">Select a subject first</option>
                                        </select>
                                    ) : !form.targetSemester ? (
                                        <select className="form-select" disabled value="">
                                            <option value="">Select semester first</option>
                                        </select>
                                    ) : divisionOptions.length === 0 ? (
                                        <select className="form-select" disabled value="">
                                            <option value="">No divisions available</option>
                                        </select>
                                    ) : (
                                        <select className="form-select" value={form.division} onChange={e => setForm(p => ({ ...p, division: e.target.value }))}>
                                            <option value="">Select division...</option>
                                            {divisionOptions.map(d => <option key={d} value={String(d)}>{d}</option>)}
                                        </select>
                                    )}
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div><label className="form-label">Start Date *</label><input type="date" className="form-input" value={form.startDate} onChange={e => setForm(p => ({ ...p, startDate: e.target.value }))} /></div>
                                <div><label className="form-label">End Date</label><input type="date" className="form-input" value={form.endDate} onChange={e => setForm(p => ({ ...p, endDate: e.target.value }))} /></div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div><label className="form-label">Start Time</label><input type="time" className="form-input" value={form.startTime} onChange={e => setForm(p => ({ ...p, startTime: e.target.value }))} /></div>
                                <div><label className="form-label">End Time</label><input type="time" className="form-input" value={form.endTime} onChange={e => setForm(p => ({ ...p, endTime: e.target.value }))} /></div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div>
                                    <label className="form-label">Venue</label>
                                    <input className="form-input" value={form.venue} onChange={e => setForm(p => ({ ...p, venue: e.target.value }))} placeholder="Room / Lab" />
                                </div>
                                <div>
                                    <label className="form-label">Priority</label>
                                    <select className="form-select" value={form.priority} onChange={e => setForm(p => ({ ...p, priority: e.target.value }))}>
                                        <option>Low</option><option>Medium</option><option>High</option><option>Critical</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="form-label">
                                    Attachment <span style={{ fontWeight: 400, textTransform: 'none', color: '#94a3b8' }}>(PDF, DOC, PPT, XLS, Image — optional)</span>
                                </label>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', background: '#f1f5f9', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#475569' }}>
                                        <FaUpload />
                                        {formAttachment ? formAttachment.name : 'Choose file'}
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.gif,.webp"
                                            style={{ display: 'none' }}
                                            onChange={e => setFormAttachment(e.target.files[0] || null)}
                                        />
                                    </label>
                                    {formAttachment && (
                                        <button onClick={() => { setFormAttachment(null); if (fileInputRef.current) fileInputRef.current.value = ''; }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#dc2626', fontSize: 12, fontWeight: 600 }}>Remove</button>
                                    )}
                                    {editingEvent?.attachmentUrl && !formAttachment && (
                                        <a href={`http://localhost:5001${editingEvent.attachmentUrl}`} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: '#2563eb', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                                            <FaPaperclip /> Current attachment
                                        </a>
                                    )}
                                </div>
                            </div>
                            <button
                                onClick={handleSave}
                                disabled={saving}
                                style={{ background: '#10b981', color: 'white', border: 'none', cursor: 'pointer', padding: 13, borderRadius: 10, fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}
                            >
                                {saving ? <FaSpinner style={{ animation: 'spin 1s linear infinite' }} /> : <FaSave />}
                                {editingId ? 'Update Event' : 'Create & Publish to Students'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── EVENT DETAIL MODAL ─── */}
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
                                            {selectedEvent.sourceModule === 'Assignment' && <span style={{ marginLeft: 6 }}>📋 From Assignment</span>}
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
                            {selectedEvent.subjectName && (
                                <div className="event-detail-row">
                                    <FaBookOpen2 className="event-detail-icon" />
                                    <div>
                                        <div className="event-detail-label">Subject</div>
                                        <div className="event-detail-value">{selectedEvent.subjectName}</div>
                                    </div>
                                </div>
                            )}
                            {selectedEvent.division && (
                                <div className="event-detail-row">
                                    <FaUser className="event-detail-icon" />
                                    <div>
                                        <div className="event-detail-label">Division</div>
                                        <div className="event-detail-value">{selectedEvent.division}</div>
                                    </div>
                                </div>
                            )}
                            {selectedEvent.creatorName && (
                                <div className="event-detail-row">
                                    <FaUser className="event-detail-icon" />
                                    <div>
                                        <div className="event-detail-label">Created by</div>
                                        <div className="event-detail-value">{selectedEvent.creatorName} · {selectedEvent.creatorPosition}</div>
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
                            {selectedEvent.attachmentUrl && (
                                <div className="event-detail-row">
                                    <FaPaperclip className="event-detail-icon" />
                                    <div>
                                        <div className="event-detail-label">Attachment</div>
                                        <a href={`http://localhost:5001${selectedEvent.attachmentUrl}`} target="_blank" rel="noreferrer" className="event-detail-value" style={{ color: '#2563eb', textDecoration: 'underline' }}>Download file</a>
                                    </div>
                                </div>
                            )}
                            {selectedEvent._isEditable && (
                                <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                                    <button
                                        onClick={() => { setSelectedEvent(null); openEditForm(selectedEvent); }}
                                        style={{ flex: 1, background: '#dbeafe', color: '#2563eb', border: 'none', cursor: 'pointer', padding: '10px', borderRadius: 8, fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                                    >
                                        <FaEdit /> Edit Event
                                    </button>
                                    <button
                                        onClick={() => { setSelectedEvent(null); handleDelete(selectedEvent._id); }}
                                        style={{ flex: 1, background: '#fee2e2', color: '#dc2626', border: 'none', cursor: 'pointer', padding: '10px', borderRadius: 8, fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                                    >
                                        <FaTrash /> Delete Event
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
