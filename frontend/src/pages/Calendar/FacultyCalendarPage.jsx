import React, { useState, useEffect, useCallback, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaSpinner } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import CalendarHeader from '../../components/Calendar/CalendarHeader';
import CalendarToolbar from '../../components/Calendar/CalendarToolbar';
import CalendarMonthGrid from '../../components/Calendar/CalendarMonthGrid';
import CalendarWeekView from '../../components/Calendar/CalendarWeekView';
import CalendarAgendaView from '../../components/Calendar/CalendarAgendaView';
import CalendarTimelineView from '../../components/Calendar/CalendarTimelineView';
import CalendarInsights from '../../components/Calendar/CalendarInsights';
import EventDetailsModal from '../../components/Calendar/EventDetailsModal';
import CreateEventModal from '../../components/Calendar/CreateEventModal';

const API = `${API_BASE_URL}/api/calendar`;
const ASSIGN_API = `${API_BASE_URL}/api/assignments`;

const FACULTY_EVENT_TYPES = [
    'Assignment Deadline', 'Internal Test', 'Quiz', 'Practical Session', 'Viva Schedule',
    'Presentation Date', 'Lab Submission Deadline', 'Project Review', 'Manual Submission Deadline',
    'Consultation Hours', 'Classroom Activity', 'Extra Lecture', 'Other'
];

export default function FacultyCalendarPage() {
    const { user } = useAuth();
    const today = useMemo(() => new Date(), []);

    const [events, setEvents] = useState({ myEvents: [], universityEvents: [], deptEvents: [], examEvents: [] });
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState('month'); // month | week | agenda | timeline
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
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [editingEvent, setEditingEvent] = useState(null);
    const [saving, setSaving] = useState(false);

    // Detect active academic period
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

    useEffect(() => {
        detectPeriod();
    }, [detectPeriod]);

    // Load faculty's assigned subjects & classes
    useEffect(() => {
        const loadSubjects = async () => {
            try {
                const res = await axios.get(`${ASSIGN_API}/my-subjects`);
                setMySubjects(res.data || []);
            } catch {
                setMySubjects([]);
            }
        };
        loadSubjects();
    }, []);

    const subjectOptions = useMemo(() => {
        if (mySubjects.length > 0) {
            return [...new Set(mySubjects.map(s => s.subject))].sort();
        }
        return user?.subjects || [];
    }, [mySubjects, user]);

    const semesterOptions = useMemo(() => {
        if (mySubjects.length > 0) {
            return [...new Set(mySubjects.map(s => s.semester))].sort();
        }
        return [1, 2, 3, 4, 5, 6, 7, 8];
    }, [mySubjects]);

    const divisionOptions = useMemo(() => {
        if (mySubjects.length > 0) {
            return [...new Set(mySubjects.map(s => s.division))].sort();
        }
        return user?.divisions || [];
    }, [mySubjects, user]);

    // Fetch faculty calendar events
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

    // Merge all authorized events and tag editable ones
    const allEvents = useMemo(() => {
        const merged = [
            ...(events.myEvents || []).map(e => ({ ...e, _isEditable: e.creatorId === user?._id && e.eventCategory === 'Faculty' })),
            ...(events.universityEvents || []).map(e => ({ ...e, _isEditable: false })),
            ...(events.deptEvents || []).map(e => ({ ...e, _isEditable: false })),
            ...(events.examEvents || []).map(e => ({ ...e, _isEditable: false })),
        ];
        const seen = new Set();
        return merged.filter(e => {
            if (seen.has(e._id)) return false;
            seen.add(e._id);
            return true;
        });
    }, [events, user]);

    // Filter definitions
    const filterOptions = useMemo(() => [
        { key: 'my', label: 'My Events', dotColor: '#059669', count: allEvents.filter(e => e.creatorId === user?._id).length },
        { key: 'university', label: 'University Events', dotColor: '#2563eb', count: allEvents.filter(e => e.eventCategory === 'University' || e.eventCategory === 'Holiday').length },
        { key: 'dept', label: 'Department Events', dotColor: '#4f46e5', count: allEvents.filter(e => e.eventCategory === 'Department').length },
        { key: 'exam', label: 'Examinations', dotColor: '#e11d48', count: allEvents.filter(e => e.eventCategory === 'Examination').length },
        { key: 'assignment', label: 'Assignments', dotColor: '#7c3aed', count: allEvents.filter(e => e.sourceModule === 'Assignment').length },
    ], [allEvents, user]);

    const toggleFilter = (key) => {
        setActiveFilters(prev =>
            prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
        );
    };

    const selectAllFilters = () => {
        if (activeFilters.length === filterOptions.length) {
            setActiveFilters([]);
        } else {
            setActiveFilters(filterOptions.map(f => f.key));
        }
    };

    // Filter events
    const filteredEvents = useMemo(() => {
        return allEvents.filter(e => {
            const matchMy = activeFilters.includes('my') && e.creatorId === user?._id;
            const matchUniv = activeFilters.includes('university') && (e.eventCategory === 'University' || e.eventCategory === 'Holiday');
            const matchDept = activeFilters.includes('dept') && e.eventCategory === 'Department';
            const matchExam = activeFilters.includes('exam') && e.eventCategory === 'Examination';
            const matchAssign = activeFilters.includes('assignment') && e.sourceModule === 'Assignment';
            const matchCategory = matchMy || matchUniv || matchDept || matchExam || matchAssign;

            const matchSearch = !searchQuery ||
                (e.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (e.description || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (e.venue || '').toLowerCase().includes(searchQuery.toLowerCase());

            return matchCategory && matchSearch;
        });
    }, [allEvents, activeFilters, searchQuery, user]);

    // Resolve events for any day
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

    // Navigation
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

    const navToday = () => {
        setCurrentDate(new Date());
        setSelectedDay(new Date());
    };

    const handlePrint = () => window.print();

    const handleExport = () => {
        const rows = filteredEvents.map(e =>
            `"${e.title}","${e.eventCategory}","${new Date(e.startDate).toLocaleDateString()}","${e.venue || ''}","${e.description || ''}"`
        );
        const csv = ['Title,Category,Date,Venue,Description', ...rows].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `faculty-calendar-${selectedYear}-${selectedSemester}.csv`;
        a.click();
    };

    const handleYearChange = (e) => {
        setSelectedYear(e.target.value);
        setIsPeriodAutoDetected(false);
    };

    const handleSemesterChange = (e) => {
        setSelectedSemester(e.target.value);
        setIsPeriodAutoDetected(false);
    };

    // Save Event (Create or Update)
    const handleSaveEvent = async (formDataState, attachmentFile) => {
        setSaving(true);
        try {
            const data = new FormData();
            data.append('title', formDataState.title);
            data.append('description', formDataState.description || '');
            data.append('eventType', formDataState.eventType || '');
            data.append('subjectName', formDataState.subjectName || '');
            data.append('startDate', formDataState.startDate);
            data.append('endDate', formDataState.endDate || '');
            data.append('startTime', formDataState.startTime || '');
            data.append('endTime', formDataState.endTime || '');
            data.append('venue', formDataState.venue || '');
            data.append('priority', formDataState.priority || 'Medium');
            data.append('eventCategory', 'Faculty');
            data.append('visibilityScope', 'Division');
            data.append('department', user?.department || '');
            data.append('targetSemester', formDataState.targetSemester ? String(Number(formDataState.targetSemester)) : '');
            data.append('division', formDataState.division || '');
            data.append('academicYear', selectedYear);
            data.append('semester', selectedSemester);

            if (attachmentFile) {
                data.append('attachment', attachmentFile);
            }

            const config = { headers: { 'Content-Type': 'multipart/form-data' } };

            if (editingEvent) {
                await axios.put(`${API}/events/${editingEvent._id}`, data, config);
                toast.success('Event updated successfully');
            } else {
                await axios.post(`${API}/events`, data, config);
                toast.success('Event created and published to students');
            }

            setShowCreateModal(false);
            setEditingEvent(null);
            fetchData(selectedYear, selectedSemester);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save event');
        } finally {
            setSaving(false);
        }
    };

    // Delete event
    const handleDeleteEvent = async (id) => {
        if (!window.confirm('Remove this event from student calendars?')) return;
        try {
            await axios.delete(`${API}/events/${id}`);
            toast.success('Event removed');
            fetchData(selectedYear, selectedSemester);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        }
    };

    // Insights computations
    const upcomingEvents = useMemo(() => {
        return filteredEvents
            .filter(e => new Date(e.startDate) >= today)
            .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
            .slice(0, 7);
    }, [filteredEvents, today]);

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

    return (
        <div className="w-full max-w-7xl mx-auto space-y-3.5 pb-16">
            {/* Header: Title, Academic Period Selector, Today & Create Event Actions */}
            <CalendarHeader
                title="Academic Calendar"
                subtitle={
                    <span>
                        <span className="font-semibold text-slate-800">{user?.name || 'Faculty Member'}</span>
                        {user?.department ? ` · ${user.department}` : ''}
                        {user?.facultyPosition ? ` · ${user.facultyPosition}` : ''}
                    </span>
                }
                academicYears={academicYears}
                selectedYear={selectedYear}
                onYearChange={handleYearChange}
                selectedSemester={selectedSemester}
                onSemesterChange={handleSemesterChange}
                isPeriodAutoDetected={isPeriodAutoDetected}
                onResetPeriod={detectPeriod}
                onToday={navToday}
                onCreateEvent={() => {
                    setEditingEvent(null);
                    setShowCreateModal(true);
                }}
                canCreateEvent={true}
            />

            {/* Toolbar: Search, Navigation, Views, Actions, and Filter Chips */}
            <CalendarToolbar
                searchQuery={searchQuery}
                onSearchChange={(e) => setSearchQuery(e.target.value)}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                currentDate={currentDate}
                onPrev={navPrev}
                onNext={navNext}
                onPrint={handlePrint}
                onExport={handleExport}
                filterOptions={filterOptions}
                activeFilters={activeFilters}
                onToggleFilter={toggleFilter}
                onSelectAllFilters={selectAllFilters}
            />

            {/* Main Calendar Area + Insights Sidebar */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-3.5 items-start">
                {/* Center / Primary Focus: 3 Cols on Desktop */}
                <div className="lg:col-span-3 min-w-0">
                    {loading ? (
                        <div className="bg-white border border-slate-200 rounded-lg p-16 text-center shadow-xs">
                            <FaSpinner className="animate-spin text-blue-600 text-2xl mx-auto mb-2.5" />
                            <p className="text-xs font-semibold text-slate-600">
                                Loading faculty calendar…
                            </p>
                        </div>
                    ) : (
                        <>
                            {viewMode === 'month' && (
                                <CalendarMonthGrid
                                    currentDate={currentDate}
                                    eventsOnDay={eventsOnDay}
                                    selectedDay={selectedDay}
                                    onSelectDay={setSelectedDay}
                                    onSelectEvent={setSelectedEvent}
                                    onDayDoubleClick={() => {
                                        setEditingEvent(null);
                                        setShowCreateModal(true);
                                    }}
                                />
                            )}

                            {viewMode === 'week' && (
                                <CalendarWeekView
                                    currentDate={currentDate}
                                    eventsOnDay={eventsOnDay}
                                    onSelectEvent={setSelectedEvent}
                                />
                            )}

                            {viewMode === 'agenda' && (
                                <CalendarAgendaView
                                    events={filteredEvents}
                                    currentDate={currentDate}
                                    onSelectEvent={setSelectedEvent}
                                />
                            )}

                            {viewMode === 'timeline' && (
                                <CalendarTimelineView
                                    events={filteredEvents}
                                    onSelectEvent={setSelectedEvent}
                                />
                            )}
                        </>
                    )}
                </div>

                {/* Right / Secondary: Calendar Insights & Countdowns (1 Col) */}
                <div className="lg:col-span-1 min-w-0">
                    <CalendarInsights
                        nextExam={nextExam}
                        nextHoliday={nextHoliday}
                        upcomingEvents={upcomingEvents}
                        onSelectEvent={setSelectedEvent}
                    />
                </div>
            </div>

            {/* Event Details Inspection Modal */}
            {selectedEvent && (
                <EventDetailsModal
                    event={selectedEvent}
                    onClose={() => setSelectedEvent(null)}
                    onEdit={(evt) => {
                        setEditingEvent(evt);
                        setShowCreateModal(true);
                    }}
                    onDelete={handleDeleteEvent}
                    canEdit={selectedEvent._isEditable}
                />
            )}

            {/* Compact 2-Column Create / Edit Event Modal */}
            <CreateEventModal
                isOpen={showCreateModal}
                onClose={() => {
                    setShowCreateModal(false);
                    setEditingEvent(null);
                }}
                onSave={handleSaveEvent}
                editingEvent={editingEvent}
                saving={saving}
                userRole="faculty"
                userPosition={user?.facultyPosition || 'Assistant Professor'}
                userDepartment={user?.department || ''}
                academicYear={selectedYear}
                semester={selectedSemester}
                subjectOptions={subjectOptions}
                semesterOptions={semesterOptions}
                divisionOptions={divisionOptions}
                eventCategory="Faculty"
                availableEventTypes={FACULTY_EVENT_TYPES}
            />
        </div>
    );
}
