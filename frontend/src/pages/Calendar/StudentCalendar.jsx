import React, { useState, useEffect, useCallback, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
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
import { CATEGORY_STYLES } from '../../components/Calendar/calendarConstants';

const API = `${API_BASE_URL}/api/calendar`;

export default function StudentCalendar() {
    const { user } = useAuth();
    const today = useMemo(() => new Date(), []);

    // Calendar state
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState('month'); // month | week | agenda | timeline
    const [currentDate, setCurrentDate] = useState(today);
    const [selectedDay, setSelectedDay] = useState(null);
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeFilters, setActiveFilters] = useState(Object.keys(CATEGORY_STYLES));

    // Academic Period Switcher state
    const [academicYears, setAcademicYears] = useState([]);
    const [selectedYear, setSelectedYear] = useState('');
    const [selectedSemester, setSelectedSemester] = useState('');
    const [isPeriodAutoDetected, setIsPeriodAutoDetected] = useState(true);

    // Initial period auto-detection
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

    // Event category filter options
    const filterOptions = useMemo(() => {
        return Object.keys(CATEGORY_STYLES).map(key => ({
            key,
            label: CATEGORY_STYLES[key].label,
            dotColor: CATEGORY_STYLES[key].hex,
            count: events.filter(e => e.eventCategory === key).length
        })).filter(opt => opt.count > 0 || ['University', 'Department', 'Examination', 'Faculty', 'Holiday'].includes(opt.key));
    }, [events]);

    const toggleFilter = (cat) => {
        setActiveFilters(prev =>
            prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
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
        return events.filter(e => {
            const matchCat = activeFilters.includes(e.eventCategory || 'Other');
            const matchSearch = !searchQuery ||
                (e.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (e.description || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (e.venue || '').toLowerCase().includes(searchQuery.toLowerCase());
            return matchCat && matchSearch;
        });
    }, [events, activeFilters, searchQuery]);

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
        a.download = `academic-calendar-${selectedYear}-${selectedSemester}.csv`;
        a.click();
    };

    // Period selectors
    const handleYearChange = (e) => {
        setSelectedYear(e.target.value);
        setIsPeriodAutoDetected(false);
    };

    const handleSemesterChange = (e) => {
        setSelectedSemester(e.target.value);
        setIsPeriodAutoDetected(false);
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
            .filter(e => e.eventCategory === 'Holiday' && new Date(e.startDate) >= today)
            .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))[0];
    }, [filteredEvents, today]);

    return (
        <div className="w-full max-w-7xl mx-auto space-y-3.5 pb-16">
            {/* Header: Title, Academic Period Selector, Today Action */}
            <CalendarHeader
                title="Academic Calendar"
                subtitle={
                    user?.department
                        ? `${user.department} · Student Schedule`
                        : 'Official Published University Schedule'
                }
                academicYears={academicYears}
                selectedYear={selectedYear}
                onYearChange={handleYearChange}
                selectedSemester={selectedSemester}
                onSemesterChange={handleSemesterChange}
                isPeriodAutoDetected={isPeriodAutoDetected}
                onResetPeriod={detectPeriod}
                onToday={navToday}
                canCreateEvent={false}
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
                                Loading academic events…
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
                    canEdit={false}
                />
            )}
        </div>
    );
}
