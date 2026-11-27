import React, { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaCalendarAlt, FaPlus, FaSave, FaPaperPlane, FaCopy, FaMagic, FaDownload,
    FaArchive, FaTrash, FaEdit, FaCheck, FaTimes, FaUniversity,
    FaSpinner, FaClock, FaChevronDown, FaChevronUp,
    FaArrowLeft, FaEye
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const API = `${API_BASE_URL}/api/calendar`;

const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
};

const UNIVERSITY_EVENT_TYPES = [
    'Semester Start', 'Semester End', 'Registration', 'Course Registration', 'Orientation',
    'Academic Calendar Release', 'University Holiday', 'Convocation', 'Annual Day',
    'Cultural Festival', 'Sports Week', 'Vacation', 'Graduation Ceremony', 'Other'
];

const PRIORITY_OPTS = ['Low', 'Medium', 'High', 'Critical'];

const defaultForm = {
    title: '', description: '', eventCategory: 'University', eventType: '',
    startDate: '', endDate: '', startTime: '', endTime: '', venue: '',
    priority: 'High', visibilityScope: 'All', department: '', academicYear: '', semester: '',
    isAllDay: false
};

const getEventTemplateList = (startStr) => {
    const start = new Date(startStr);
    if (isNaN(start.getTime())) return [];
    
    const templates = [
        { title: 'Semester Start', eventType: 'Semester Start', offsetDays: 0, category: 'University', colorCode: '#2563eb' },
        { title: 'Registration Period', eventType: 'Registration', offsetDays: 1, category: 'University', colorCode: '#2563eb' },
        { title: 'Student Orientation', eventType: 'Orientation', offsetDays: 3, category: 'University', colorCode: '#2563eb' },
        { title: 'Mid Semester Examination Begin', eventType: 'Mid Semester Exam', offsetDays: 60, category: 'Examination', colorCode: '#dc2626' },
        { title: 'Mid Semester Examination End', eventType: 'Mid Semester Exam', offsetDays: 66, category: 'Examination', colorCode: '#dc2626' },
        { title: 'Practical Examination', eventType: 'Practical Exam', offsetDays: 90, category: 'Examination', colorCode: '#dc2626' },
        { title: 'Viva Schedule', eventType: 'Viva', offsetDays: 95, category: 'Examination', colorCode: '#dc2626' },
        { title: 'Departmental Workshops & Seminars', eventType: 'Workshop', offsetDays: 100, category: 'Department', colorCode: '#7c3aed' },
        { title: 'End Semester Examination Begin', eventType: 'End Semester Exam', offsetDays: 120, category: 'Examination', colorCode: '#dc2626' },
        { title: 'End Semester Examination End', eventType: 'End Semester Exam', offsetDays: 135, category: 'Examination', colorCode: '#dc2626' },
        { title: 'Result Declaration', eventType: 'Result Declaration', offsetDays: 145, category: 'Examination', colorCode: '#dc2626' },
        { title: 'Semester End', eventType: 'Semester End', offsetDays: 159, category: 'University', colorCode: '#2563eb' },
        { title: 'Winter/Summer Vacation', eventType: 'Vacation', offsetDays: 160, category: 'Holiday', colorCode: '#eab308' }
    ];

    return templates.map(t => ({
        ...t,
        computedDate: new Date(start.getTime() + t.offsetDays * 86400000).toISOString().split('T')[0]
    }));
};

export default function RegistrarCalendar() {
    const { user } = useAuth();
    
    // View state
    const [viewMode, setViewMode] = useState('dashboard'); // dashboard | edit-calendar | preview-calendar
    const [selectedPeriod, setSelectedPeriod] = useState(null); // { academicYear, semesterName }
    const [activeEvents, setActiveEvents] = useState([]);

    // Data lists
    const [dashboardData, setDashboardData] = useState({ stats: {}, academicYears: [] });
    const [loading, setLoading] = useState(true);
    const [expandedYears, setExpandedYears] = useState({});

    // Modals & Forms
    const [showYearForm, setShowYearForm] = useState(false);
    const [yearForm, setYearForm] = useState({ label: '', startDate: '', endDate: '', description: '' });
    const [creatingYear, setCreatingYear] = useState(false);

    const [showEventForm, setShowEventForm] = useState(false);
    const [eventForm, setEventForm] = useState(defaultForm);
    const [savingEvent, setSavingEvent] = useState(false);
    const [editingEventId, setEditingEventId] = useState(null);

    const [showTemplateModal, setShowTemplateModal] = useState(false);
    const [templateForm, setTemplateForm] = useState({ academicYear: '', semester: '', startDate: '', type: 'University Standard' });
    const [generatingTemplate, setGeneratingTemplate] = useState(false);

    const [showDuplicateModal, setShowDuplicateModal] = useState(false);
    const [dupForm, setDupForm] = useState({ sourceAcademicYear: '', sourceSemester: '', targetAcademicYear: '', targetSemester: '' });
    const [duplicating, setDuplicating] = useState(false);

    // Edit Academic Year modal
    const [editYearModal, setEditYearModal] = useState(null);
    const [editYearForm, setEditYearForm] = useState({ label: '', startDate: '', endDate: '', description: '' });
    const [savingYear, setSavingYear] = useState(false);
    const [deletingYearId, setDeletingYearId] = useState(null);

    // Fetch Registrar dashboard stats & years
    const fetchDashboardData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API}/events/registrar`, getAuthHeaders());
            setDashboardData(res.data.data || { stats: {}, academicYears: [] });
            
            const years = res.data.data?.academicYears || [];
            if (years.length > 0) {
                // Auto-expand the first year
                setExpandedYears({ [years[0]._id]: true });
            }
        } catch (err) {
            toast.error('Failed to load academic calendar overview');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchDashboardData();
    }, [fetchDashboardData]);

    const toggleExpandYear = (id) => {
        setExpandedYears(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const loadSemesterEvents = async (academicYear, semesterName, targetView = 'edit-calendar') => {
        try {
            const res = await axios.get(`${API}/events/calendar-view`, {
                params: { academicYear, semester: semesterName },
                ...getAuthHeaders()
            });
            setActiveEvents(res.data.data || []);
            setSelectedPeriod({ academicYear, semesterName });
            setViewMode(targetView);
        } catch (err) {
            toast.error('Failed to load semester events');
        }
    };

    const handleCreateYear = async () => {
        if (!yearForm.label || !yearForm.startDate || !yearForm.endDate) {
            toast.error('Label, Start Date and End Date are mandatory');
            return;
        }
        if (new Date(yearForm.startDate) >= new Date(yearForm.endDate)) {
            toast.error('Start Date must be before End Date');
            return;
        }
        setCreatingYear(true);
        try {
            await axios.post(`${API}/years`, yearForm, getAuthHeaders());
            toast.success(`Academic Year ${yearForm.label} created!`);
            setShowYearForm(false);
            setYearForm({ label: '', startDate: '', endDate: '', description: '' });
            fetchDashboardData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create academic year');
        } finally {
            setCreatingYear(false);
        }
    };

    const openEditYearModal = (e, yearObj) => {
        e.stopPropagation();
        setEditYearModal(yearObj);
        setEditYearForm({
            label: yearObj.label || '',
            startDate: yearObj.startDate ? new Date(yearObj.startDate).toISOString().split('T')[0] : '',
            endDate: yearObj.endDate ? new Date(yearObj.endDate).toISOString().split('T')[0] : '',
            description: yearObj.description || '',
        });
    };

    const handleEditYear = async () => {
        if (!editYearForm.label || !editYearForm.startDate || !editYearForm.endDate) {
            toast.error('Label, Start Date and End Date are required');
            return;
        }
        if (new Date(editYearForm.startDate) >= new Date(editYearForm.endDate)) {
            toast.error('Start Date must be before End Date');
            return;
        }
        setSavingYear(true);
        try {
            await axios.put(`${API}/years/${editYearModal._id}`, editYearForm, getAuthHeaders());
            toast.success(`Academic Year ${editYearForm.label} updated!`);
            setEditYearModal(null);
            fetchDashboardData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update academic year');
        } finally {
            setSavingYear(false);
        }
    };

    const handleDeleteYear = async (e, yearObj) => {
        e.stopPropagation();
        if (!window.confirm(`Are you sure you want to delete Academic Year ${yearObj.label}? This will remove all associated draft semesters and events.`)) {
            return;
        }
        setDeletingYearId(yearObj._id);
        try {
            await axios.delete(`${API}/years/${yearObj._id}`, getAuthHeaders());
            toast.success(`Academic Year ${yearObj.label} deleted`);
            fetchDashboardData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to delete academic year');
        } finally {
            setDeletingYearId(null);
        }
    };

    const triggerTemplate = (yearLabel, semName) => {
        setTemplateForm({ academicYear: yearLabel, semester: semName, startDate: '', type: 'University Standard' });
        setShowTemplateModal(true);
    };

    const handleGenerateTemplate = async () => {
        if (!templateForm.startDate) {
            toast.error('Please choose a start date');
            return;
        }
        setGeneratingTemplate(true);
        try {
            await axios.post(`${API}/template`, templateForm, getAuthHeaders());
            toast.success(`Semester template generated!`);
            setShowTemplateModal(false);
            fetchDashboardData();
        } catch (err) {
            toast.error('Template generation failed');
        } finally {
            setGeneratingTemplate(false);
        }
    };

    const handleSubmitSemester = async (yearLabel, semName) => {
        if (!window.confirm(`Are you sure you want to submit the calendar for ${yearLabel} - ${semName} to the Dean for approval?`)) return;
        try {
            const res = await axios.post(`${API}/semesters/submit`, { academicYear: yearLabel, semesterName: semName }, getAuthHeaders());
            toast.success(res.data.message || 'Semester plan submitted successfully');
            fetchDashboardData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to submit semester plan');
        }
    };

    const handleArchiveSemester = async (yearLabel, semName) => {
        if (!window.confirm(`Are you sure you want to ARCHIVE the ${semName} calendar for ${yearLabel}?`)) return;
        try {
            await axios.post(`${API}/semesters/archive`, { academicYear: yearLabel, semesterName: semName }, getAuthHeaders());
            toast.success('Semester archived successfully');
            fetchDashboardData();
        } catch (err) {
            toast.error('Failed to archive semester');
        }
    };

    const triggerDuplicate = (yearLabel, semName) => {
        setDupForm({ sourceAcademicYear: '', sourceSemester: '', targetAcademicYear: yearLabel, targetSemester: semName });
        setShowDuplicateModal(true);
    };

    const handleDuplicate = async () => {
        if (!dupForm.sourceAcademicYear || !dupForm.sourceSemester) {
            toast.error('Please specify the source calendar');
            return;
        }
        setDuplicating(true);
        try {
            const res = await axios.post(`${API}/duplicate`, dupForm, getAuthHeaders());
            toast.success(`Successfully duplicated ${res.data.count} calendar events!`);
            setShowDuplicateModal(false);
            fetchDashboardData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Duplication failed');
        } finally {
            setDuplicating(false);
        }
    };

    const handleSaveEvent = async () => {
        if (!eventForm.title || !eventForm.startDate) {
            toast.error('Title and Start Date are required');
            return;
        }
        setSavingEvent(true);
        try {
            const payload = {
                ...eventForm,
                academicYear: selectedPeriod.academicYear,
                semester: selectedPeriod.semesterName
            };
            if (editingEventId) {
                await axios.put(`${API}/events/${editingEventId}`, payload, getAuthHeaders());
                toast.success('Event updated');
            } else {
                await axios.post(`${API}/events`, payload, getAuthHeaders());
                toast.success('Event added to drafts');
            }
            setShowEventForm(false);
            setEventForm(defaultForm);
            setEditingEventId(null);
            loadSemesterEvents(selectedPeriod.academicYear, selectedPeriod.semesterName, viewMode);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save event');
        } finally {
            setSavingEvent(false);
        }
    };

    const handleDeleteEvent = async (id) => {
        if (!window.confirm('Delete this event?')) return;
        try {
            await axios.delete(`${API}/events/${id}`, getAuthHeaders());
            toast.success('Event removed');
            loadSemesterEvents(selectedPeriod.academicYear, selectedPeriod.semesterName, viewMode);
        } catch (err) {
            toast.error('Failed to delete event');
        }
    };

    const triggerEditEvent = (e) => {
        setEventForm({
            title: e.title || '',
            description: e.description || '',
            eventCategory: e.eventCategory || 'University',
            eventType: e.eventType || '',
            startDate: e.startDate ? new Date(e.startDate).toISOString().split('T')[0] : '',
            endDate: e.endDate ? new Date(e.endDate).toISOString().split('T')[0] : '',
            startTime: e.startTime || '',
            endTime: e.endTime || '',
            venue: e.venue || '',
            priority: e.priority || 'High',
            visibilityScope: e.visibilityScope || 'All',
            department: e.department || '',
            isAllDay: e.isAllDay || false
        });
        setEditingEventId(e._id);
        setShowEventForm(true);
    };

    const handlePrint = () => window.print();

    const getStatusColor = (status) => {
        const colors = {
            'Draft': 'bg-gray-100 text-gray-700 border-gray-200',
            'Under Review': 'bg-amber-50 text-amber-700 border-amber-200',
            'Approved': 'bg-emerald-50 text-emerald-700 border-emerald-200',
            'Published': 'bg-teal-50 text-teal-700 border-teal-200',
            'Archived': 'bg-red-50 text-red-700 border-red-200',
            'Changes-Requested': 'bg-rose-50 text-rose-700 border-rose-200'
        };
        return colors[status] || 'bg-gray-100 text-gray-700 border-gray-200';
    };

    const stats = dashboardData.stats || {};
    const academicYears = dashboardData.academicYears || [];

    if (loading && viewMode === 'dashboard') {
        return (
            <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                <FaSpinner className="animate-spin text-blue-600 mb-2" size={24} />
                <span className="text-xs font-medium">Loading semester planning overview...</span>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {viewMode === 'dashboard' && (
                <>
                    {/* Compact Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-200">
                        <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Registrar Office</div>
                            <h1 className="text-xl font-bold text-gray-900 tracking-tight mt-0.5">University Semester Planner</h1>
                            <p className="text-gray-500 text-xs mt-0.5">Registrar Office · {user?.name}</p>
                        </div>
                        <button
                            onClick={() => setShowYearForm(true)}
                            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-semibold shadow-xs transition-colors self-start sm:self-auto"
                        >
                            <FaPlus size={11} /> Create Academic Year
                        </button>
                    </div>

                    {/* Compact Status Metric Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-xs">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Total Academic Years</span>
                            <div className="text-xl font-bold text-blue-900 mt-0.5">{stats.totalAcademicYears || 0}</div>
                        </div>
                        <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-xs">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Under Review Semesters</span>
                            <div className="text-xl font-bold text-amber-700 mt-0.5">{stats.pendingApproval || 0}</div>
                        </div>
                        <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-xs">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Published Semesters</span>
                            <div className="text-xl font-bold text-emerald-700 mt-0.5">{stats.publishedSemesters || 0}</div>
                        </div>
                        <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-xs">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Archived Semesters</span>
                            <div className="text-xl font-bold text-red-700 mt-0.5">{stats.archivedSemesters || 0}</div>
                        </div>
                    </div>

                    {/* Expandable Academic Years Section */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between pt-1">
                            <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                                Academic Years & Semesters ({academicYears.length})
                            </h2>
                        </div>

                        {academicYears.length === 0 ? (
                            <div className="text-center py-12 bg-white rounded-lg border border-dashed border-gray-300 text-gray-400">
                                <FaCalendarAlt className="mx-auto text-3xl mb-2 text-gray-300" />
                                <p className="text-xs font-semibold text-gray-700">No academic years registered.</p>
                                <button
                                    onClick={() => setShowYearForm(true)}
                                    className="mt-2 px-3 py-1 bg-blue-600 text-white text-xs font-semibold rounded-md hover:bg-blue-700 transition"
                                >
                                    Set Up Academic Year
                                </button>
                            </div>
                        ) : (
                            academicYears.map((y) => {
                                const isExpanded = expandedYears[y._id];
                                return (
                                    <div key={y._id} className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-xs">
                                        {/* Academic Year Row Header */}
                                        <div
                                            onClick={() => toggleExpandYear(y._id)}
                                            className="px-4 py-2.5 flex items-center justify-between cursor-pointer hover:bg-gray-50 transition-colors border-b border-transparent data-[expanded=true]:border-gray-200"
                                            data-expanded={isExpanded}
                                        >
                                            <div className="flex items-center gap-2.5">
                                                <span className="font-bold text-xs text-gray-900">Academic Year {y.label}</span>
                                                <span className={`px-2 py-0.2 rounded text-[10px] font-semibold border ${getStatusColor(y.status)}`}>
                                                    {y.status}
                                                </span>
                                                <span className="text-[11px] text-gray-400">({y.totalEvents || 0} events)</span>
                                            </div>

                                            <div className="flex items-center gap-2 text-xs">
                                                <span className="text-gray-500 text-[11px] hidden sm:inline">
                                                    {new Date(y.startDate).toLocaleDateString()} – {new Date(y.endDate).toLocaleDateString()}
                                                </span>
                                                <button
                                                    onClick={(e) => openEditYearModal(e, y)}
                                                    className="p-1 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded border border-gray-200 transition"
                                                    title="Edit academic year"
                                                    aria-label="Edit academic year"
                                                >
                                                    <FaEdit size={11} />
                                                </button>
                                                {y.status === 'Draft' && (
                                                    <button
                                                        onClick={(e) => handleDeleteYear(e, y)}
                                                        disabled={deletingYearId === y._id}
                                                        className="p-1 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded border border-gray-200 transition disabled:opacity-50"
                                                        title="Delete academic year"
                                                        aria-label="Delete academic year"
                                                    >
                                                        {deletingYearId === y._id ? <FaSpinner className="animate-spin text-red-600" size={11} /> : <FaTrash size={11} />}
                                                    </button>
                                                )}
                                                <span className="text-gray-400 ml-1">
                                                    {isExpanded ? <FaChevronUp size={11} /> : <FaChevronDown size={11} />}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Semesters Table inside Expandable Container */}
                                        {isExpanded && (
                                            <div className="p-3 bg-gray-50/60 border-t border-gray-200">
                                                <table className="w-full text-left text-xs border-collapse bg-white rounded border border-gray-200 overflow-hidden">
                                                    <thead>
                                                        <tr className="bg-gray-50 text-gray-600 font-bold uppercase tracking-wider text-[10px] border-b border-gray-200">
                                                            <th className="py-2 px-3">Semester</th>
                                                            <th className="py-2 px-3">Date Range</th>
                                                            <th className="py-2 px-3">Events</th>
                                                            <th className="py-2 px-3">Status</th>
                                                            <th className="py-2 px-3 text-right">Actions</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-gray-100 text-gray-700">
                                                        {y.semesters.map((sem) => (
                                                            <tr key={sem._id} className="hover:bg-blue-50/30 transition-colors">
                                                                <td className="py-2 px-3 font-semibold text-gray-900">{sem.name}</td>
                                                                <td className="py-2 px-3 text-gray-500 text-[11px]">
                                                                    {new Date(sem.startDate).toLocaleDateString()} – {new Date(sem.endDate).toLocaleDateString()}
                                                                </td>
                                                                <td className="py-2 px-3 font-medium text-blue-700">
                                                                    {sem.totalEvents || 0} scheduled
                                                                </td>
                                                                <td className="py-2 px-3">
                                                                    <span className={`inline-block px-2 py-0.2 rounded text-[10px] font-semibold border ${getStatusColor(sem.status)}`}>
                                                                        {sem.status}
                                                                    </span>
                                                                </td>
                                                                <td className="py-2 px-3 text-right whitespace-nowrap">
                                                                    <div className="inline-flex items-center gap-1 justify-end">
                                                                        {/* View Details Eye Icon */}
                                                                        <button
                                                                            onClick={() => loadSemesterEvents(y.label, sem.name, 'preview-calendar')}
                                                                            className="p-1.5 bg-white border border-gray-200 hover:border-blue-400 hover:bg-blue-50 text-blue-600 rounded transition shadow-xs"
                                                                            title="View details"
                                                                            aria-label="View details"
                                                                        >
                                                                            <FaEye size={12} />
                                                                        </button>

                                                                        {/* Edit Events */}
                                                                        <button
                                                                            onClick={() => loadSemesterEvents(y.label, sem.name, 'edit-calendar')}
                                                                            className="p-1.5 bg-white border border-gray-200 hover:border-blue-400 hover:bg-blue-50 text-gray-700 rounded transition shadow-xs"
                                                                            title="Edit calendar events"
                                                                            aria-label="Edit calendar events"
                                                                        >
                                                                            <FaEdit size={12} />
                                                                        </button>

                                                                        {/* Template generation if empty draft */}
                                                                        {sem.status === 'Draft' && sem.totalEvents === 0 && (
                                                                            <button
                                                                                onClick={() => triggerTemplate(y.label, sem.name)}
                                                                                className="px-2 py-1 bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 rounded text-[10px] font-semibold flex items-center gap-1 transition"
                                                                                title="Generate template"
                                                                            >
                                                                                <FaMagic size={10} /> Template
                                                                            </button>
                                                                        )}

                                                                        {/* Submit to Dean */}
                                                                        {['Draft', 'Rejected', 'Changes-Requested'].includes(sem.status) && sem.totalEvents > 0 && (
                                                                            <button
                                                                                onClick={() => handleSubmitSemester(y.label, sem.name)}
                                                                                className="px-2 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 rounded text-[10px] font-semibold flex items-center gap-1 transition"
                                                                                title="Submit for Dean approval"
                                                                            >
                                                                                <FaPaperPlane size={10} /> Submit
                                                                            </button>
                                                                        )}

                                                                        {/* Archive semester */}
                                                                        {sem.status === 'Published' && (
                                                                            <button
                                                                                onClick={() => handleArchiveSemester(y.label, sem.name)}
                                                                                className="px-2 py-1 bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 rounded text-[10px] font-semibold flex items-center gap-1 transition"
                                                                                title="Archive semester"
                                                                            >
                                                                                <FaArchive size={10} /> Archive
                                                                            </button>
                                                                        )}

                                                                        {/* Duplicate previous */}
                                                                        {sem.totalEvents === 0 && (
                                                                            <button
                                                                                onClick={() => triggerDuplicate(y.label, sem.name)}
                                                                                className="px-2 py-1 bg-gray-50 text-gray-700 border border-gray-200 hover:bg-gray-100 rounded text-[10px] font-semibold flex items-center gap-1 transition"
                                                                                title="Duplicate previous calendar"
                                                                            >
                                                                                <FaCopy size={10} /> Duplicate
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </>
            )}

            {/* ─── EDIT EVENTS VIEW ─── */}
            {viewMode === 'edit-calendar' && selectedPeriod && (
                <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-200">
                        <div className="flex items-center gap-2">
                            <button onClick={() => setViewMode('dashboard')} className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded transition"><FaArrowLeft size={13} /></button>
                            <div>
                                <h2 className="text-base font-bold text-gray-900">Edit Calendar: {selectedPeriod.academicYear} · {selectedPeriod.semesterName}</h2>
                                <p className="text-gray-500 text-xs">Manage drafted events in this semester plan.</p>
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={() => { setEditingEventId(null); setEventForm(defaultForm); setShowEventForm(true); }}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-semibold shadow-xs transition"
                            >
                                <FaPlus size={11} /> Add Event
                            </button>
                            <button
                                onClick={() => setViewMode('dashboard')}
                                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md text-xs font-semibold transition"
                            >
                                Back to Main
                            </button>
                        </div>
                    </div>

                    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-xs">
                        {activeEvents.length === 0 ? (
                            <div className="text-center py-12 text-gray-400">
                                <FaCalendarAlt className="mx-auto text-3xl mb-2 text-gray-300" />
                                <p className="text-xs font-semibold text-gray-700">No events created for this semester.</p>
                                <p className="text-[11px] text-gray-400 mt-0.5">Click Add Event to get started.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-gray-50 text-gray-600 font-bold uppercase tracking-wider text-[10px] border-b border-gray-200">
                                            <th className="py-2.5 px-3">Title</th>
                                            <th className="py-2.5 px-3">Category</th>
                                            <th className="py-2.5 px-3">Type</th>
                                            <th className="py-2.5 px-3">Date</th>
                                            <th className="py-2.5 px-3">Venue</th>
                                            <th className="py-2.5 px-3 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 text-gray-700">
                                        {activeEvents.map(e => (
                                            <tr key={e._id} className="hover:bg-blue-50/30 transition-colors">
                                                <td className="py-2.5 px-3 font-semibold text-gray-900">{e.title}</td>
                                                <td className="py-2.5 px-3">
                                                    <span className="px-2 py-0.2 bg-blue-50 text-blue-700 font-semibold rounded text-[10px] border border-blue-200">
                                                        {e.eventCategory}
                                                    </span>
                                                </td>
                                                <td className="py-2.5 px-3 text-gray-500">{e.eventType}</td>
                                                <td className="py-2.5 px-3 text-gray-900 font-medium">
                                                    {new Date(e.startDate).toLocaleDateString()}
                                                </td>
                                                <td className="py-2.5 px-3 text-gray-500">{e.venue || '—'}</td>
                                                <td className="py-2.5 px-3 text-right">
                                                    <div className="flex gap-1.5 justify-end">
                                                        <button onClick={() => triggerEditEvent(e)} className="p-1 text-blue-600 hover:bg-blue-50 border border-gray-200 rounded transition" title="Edit"><FaEdit size={11} /></button>
                                                        <button onClick={() => handleDeleteEvent(e._id)} className="p-1 text-red-600 hover:bg-red-50 border border-gray-200 rounded transition" title="Delete"><FaTrash size={11} /></button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ─── PREVIEW EVENTS VIEW ─── */}
            {viewMode === 'preview-calendar' && selectedPeriod && (
                <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-200">
                        <div className="flex items-center gap-2">
                            <button onClick={() => setViewMode('dashboard')} className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded transition"><FaArrowLeft size={13} /></button>
                            <div>
                                <h2 className="text-base font-bold text-gray-900">Calendar Preview: {selectedPeriod.academicYear} · {selectedPeriod.semesterName}</h2>
                                <p className="text-gray-500 text-xs">Official academic calendar schedule preview.</p>
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <button onClick={handlePrint} className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-md text-xs font-semibold shadow-xs transition">
                                <FaDownload size={11} /> Print PDF
                            </button>
                            <button onClick={() => setViewMode('dashboard')} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-semibold shadow-xs transition">
                                Back to Main
                            </button>
                        </div>
                    </div>

                    <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-xs">
                        {activeEvents.length === 0 ? (
                            <div className="text-center py-10 text-gray-400 text-xs">No events scheduled in this period.</div>
                        ) : (
                            <div className="divide-y divide-gray-100">
                                {activeEvents.map((e) => (
                                    <div key={e._id} className="py-2.5 flex items-start gap-3">
                                        <div className="bg-blue-50 text-blue-700 font-bold text-xs px-2.5 py-1 rounded border border-blue-200 shrink-0 text-center min-w-[70px]">
                                            {new Date(e.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                        </div>
                                        <div className="flex-1">
                                            <div className="font-semibold text-xs text-gray-900">{e.title}</div>
                                            <div className="text-[11px] text-gray-500 mt-0.5">
                                                Category: {e.eventCategory} · Priority: {e.priority} {e.venue && `· Venue: ${e.venue}`}
                                            </div>
                                            {e.description && <div className="text-[11px] text-gray-400 mt-0.5">{e.description}</div>}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ─── CREATE ACADEMIC YEAR MODAL ─── */}
            {showYearForm && (
                <div className="fixed inset-0 bg-gray-900/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
                    <div className="bg-white rounded-xl max-w-md w-full shadow-xl border border-gray-200 overflow-hidden text-xs">
                        <div className="p-4 border-b border-gray-200 flex justify-between items-center bg-white">
                            <h3 className="font-bold text-sm text-gray-900">Set Up Academic Year</h3>
                            <button onClick={() => setShowYearForm(false)} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded transition"><FaTimes size={13} /></button>
                        </div>
                        <div className="p-4 space-y-3">
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Label (e.g. 2026-2027) *</label>
                                <input value={yearForm.label} onChange={e => setYearForm(p => ({ ...p, label: e.target.value }))} placeholder="YYYY-YYYY" className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs outline-none focus:bg-white focus:border-blue-500 transition" />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Start Date *</label>
                                    <input type="date" value={yearForm.startDate} onChange={e => setYearForm(p => ({ ...p, startDate: e.target.value }))} className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs outline-none focus:bg-white focus:border-blue-500 transition" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">End Date *</label>
                                    <input type="date" value={yearForm.endDate} onChange={e => setYearForm(p => ({ ...p, endDate: e.target.value }))} className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs outline-none focus:bg-white focus:border-blue-500 transition" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Description Notes</label>
                                <input value={yearForm.description} onChange={e => setYearForm(p => ({ ...p, description: e.target.value }))} placeholder="Optional notes" className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs outline-none focus:bg-white focus:border-blue-500 transition" />
                            </div>
                            <div className="pt-2 border-t border-gray-100 flex justify-end gap-2">
                                <button onClick={() => setShowYearForm(false)} className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-xs font-semibold transition">Cancel</button>
                                <button onClick={handleCreateYear} disabled={creatingYear} className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold transition flex items-center gap-1.5 shadow-xs">
                                    {creatingYear ? <FaSpinner className="animate-spin" size={11} /> : 'Create Year'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── EDIT ACADEMIC YEAR MODAL ─── */}
            {editYearModal && (
                <div className="fixed inset-0 bg-gray-900/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
                    <div className="bg-white rounded-xl max-w-md w-full shadow-xl border border-gray-200 overflow-hidden text-xs">
                        <div className="p-4 border-b border-gray-200 flex justify-between items-center bg-white">
                            <h3 className="font-bold text-sm text-gray-900">Edit Academic Year</h3>
                            <button onClick={() => setEditYearModal(null)} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded transition"><FaTimes size={13} /></button>
                        </div>
                        <div className="p-4 space-y-3">
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Label (YYYY-YYYY) *</label>
                                <input value={editYearForm.label} onChange={e => setEditYearForm(p => ({ ...p, label: e.target.value }))} className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs outline-none focus:bg-white focus:border-blue-500 transition" />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Start Date *</label>
                                    <input type="date" value={editYearForm.startDate} onChange={e => setEditYearForm(p => ({ ...p, startDate: e.target.value }))} className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs outline-none focus:bg-white focus:border-blue-500 transition" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">End Date *</label>
                                    <input type="date" value={editYearForm.endDate} onChange={e => setEditYearForm(p => ({ ...p, endDate: e.target.value }))} className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs outline-none focus:bg-white focus:border-blue-500 transition" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Description Notes</label>
                                <input value={editYearForm.description} onChange={e => setEditYearForm(p => ({ ...p, description: e.target.value }))} placeholder="Optional notes" className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs outline-none focus:bg-white focus:border-blue-500 transition" />
                            </div>
                            <div className="pt-2 border-t border-gray-100 flex justify-end gap-2">
                                <button onClick={() => setEditYearModal(null)} className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-xs font-semibold transition">Cancel</button>
                                <button onClick={handleEditYear} disabled={savingYear} className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold transition flex items-center gap-1.5 shadow-xs">
                                    {savingYear ? <FaSpinner className="animate-spin" size={11} /> : 'Save Changes'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── GENERATE TEMPLATE MODAL ─── */}
            {showTemplateModal && (
                <div className="fixed inset-0 bg-gray-900/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
                    <div className="bg-white rounded-xl max-w-lg w-full shadow-xl border border-gray-200 overflow-hidden text-xs">
                        <div className="p-4 border-b border-gray-200 flex justify-between items-center bg-white">
                            <h3 className="font-bold text-sm text-gray-900">Generate Semester Template</h3>
                            <button onClick={() => setShowTemplateModal(false)} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded transition"><FaTimes size={13} /></button>
                        </div>
                        <div className="p-4 space-y-3">
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Academic Year</label>
                                    <input value={templateForm.academicYear} disabled className="w-full px-2.5 py-1.5 bg-gray-100 border border-gray-200 rounded text-xs text-gray-500" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Semester</label>
                                    <input value={templateForm.semester} disabled className="w-full px-2.5 py-1.5 bg-gray-100 border border-gray-200 rounded text-xs text-gray-500" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Semester Start Date *</label>
                                <input type="date" value={templateForm.startDate} onChange={e => setTemplateForm(p => ({ ...p, startDate: e.target.value }))} className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs outline-none focus:bg-white focus:border-blue-500 transition" />
                            </div>

                            {templateForm.startDate && (
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Preview of Standard Events</label>
                                    <div className="max-h-40 overflow-y-auto border border-gray-200 rounded p-2 bg-gray-50 space-y-1">
                                        {getEventTemplateList(templateForm.startDate).map((t, idx) => (
                                            <div key={idx} className="flex justify-between py-0.5 border-b border-gray-100 text-[11px]">
                                                <span className="font-medium text-gray-700">{t.title}</span>
                                                <span className="font-semibold text-blue-700">{new Date(t.computedDate).toLocaleDateString()}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="pt-2 border-t border-gray-100 flex justify-end gap-2">
                                <button onClick={() => setShowTemplateModal(false)} className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-xs font-semibold transition">Cancel</button>
                                <button onClick={handleGenerateTemplate} disabled={generatingTemplate || !templateForm.startDate} className="px-4 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded text-xs font-semibold transition flex items-center gap-1.5 shadow-xs">
                                    {generatingTemplate ? <FaSpinner className="animate-spin" size={11} /> : 'Generate Events'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── DUPLICATE MODAL ─── */}
            {showDuplicateModal && (
                <div className="fixed inset-0 bg-gray-900/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
                    <div className="bg-white rounded-xl max-w-md w-full shadow-xl border border-gray-200 overflow-hidden text-xs">
                        <div className="p-4 border-b border-gray-200 flex justify-between items-center bg-white">
                            <h3 className="font-bold text-sm text-gray-900">Duplicate Semester Calendar</h3>
                            <button onClick={() => setShowDuplicateModal(false)} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded transition"><FaTimes size={13} /></button>
                        </div>
                        <div className="p-4 space-y-3">
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Source Academic Year</label>
                                <input value={dupForm.sourceAcademicYear} onChange={e => setDupForm(p => ({ ...p, sourceAcademicYear: e.target.value }))} placeholder="e.g. 2025-2026" className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs outline-none focus:bg-white focus:border-blue-500 transition" />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Source Semester</label>
                                <input value={dupForm.sourceSemester} onChange={e => setDupForm(p => ({ ...p, sourceSemester: e.target.value }))} placeholder="e.g. Semester 1" className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs outline-none focus:bg-white focus:border-blue-500 transition" />
                            </div>
                            <div className="pt-2 border-t border-gray-100 flex justify-end gap-2">
                                <button onClick={() => setShowDuplicateModal(false)} className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-xs font-semibold transition">Cancel</button>
                                <button onClick={handleDuplicate} disabled={duplicating} className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold transition flex items-center gap-1.5 shadow-xs">
                                    {duplicating ? <FaSpinner className="animate-spin" size={11} /> : 'Duplicate'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── ADD/EDIT EVENT MODAL ─── */}
            {showEventForm && (
                <div className="fixed inset-0 bg-gray-900/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
                    <div className="bg-white rounded-xl max-w-lg w-full shadow-xl border border-gray-200 overflow-hidden text-xs max-h-[85vh] flex flex-col">
                        <div className="p-4 border-b border-gray-200 flex justify-between items-center bg-white">
                            <h3 className="font-bold text-sm text-gray-900">{editingEventId ? 'Edit Event Details' : 'Add Event to Draft Plan'}</h3>
                            <button onClick={() => setShowEventForm(false)} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded transition"><FaTimes size={13} /></button>
                        </div>
                        <div className="p-4 space-y-3 overflow-y-auto flex-1 bg-gray-50/40">
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Title *</label>
                                <input value={eventForm.title} onChange={e => setEventForm(p => ({ ...p, title: e.target.value }))} placeholder="Event title" className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded text-xs outline-none focus:border-blue-500 transition" />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Description</label>
                                <textarea value={eventForm.description} onChange={e => setEventForm(p => ({ ...p, description: e.target.value }))} rows={2} placeholder="Event details..." className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded text-xs outline-none focus:border-blue-500 transition" />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Category</label>
                                    <select value={eventForm.eventCategory} onChange={e => setEventForm(p => ({ ...p, eventCategory: e.target.value }))} className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded text-xs outline-none focus:border-blue-500 transition">
                                        <option>University</option>
                                        <option>Department</option>
                                        <option>Examination</option>
                                        <option>Holiday</option>
                                        <option>Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Event Type</label>
                                    <input value={eventForm.eventType} onChange={e => setEventForm(p => ({ ...p, eventType: e.target.value }))} placeholder="e.g. Mid Semester Exam" className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded text-xs outline-none focus:border-blue-500 transition" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Start Date *</label>
                                    <input type="date" value={eventForm.startDate} onChange={e => setEventForm(p => ({ ...p, startDate: e.target.value }))} className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded text-xs outline-none focus:border-blue-500 transition" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">End Date</label>
                                    <input type="date" value={eventForm.endDate} onChange={e => setEventForm(p => ({ ...p, endDate: e.target.value }))} className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded text-xs outline-none focus:border-blue-500 transition" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Venue</label>
                                    <input value={eventForm.venue} onChange={e => setEventForm(p => ({ ...p, venue: e.target.value }))} placeholder="Location" className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded text-xs outline-none focus:border-blue-500 transition" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Priority</label>
                                    <select value={eventForm.priority} onChange={e => setEventForm(p => ({ ...p, priority: e.target.value }))} className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded text-xs outline-none focus:border-blue-500 transition">
                                        {PRIORITY_OPTS.map(o => <option key={o}>{o}</option>)}
                                    </select>
                                </div>
                            </div>
                        </div>
                        <div className="p-3 bg-white border-t border-gray-200 flex justify-end gap-2">
                            <button onClick={() => setShowEventForm(false)} className="px-3.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-xs font-semibold transition">Cancel</button>
                            <button onClick={handleSaveEvent} disabled={savingEvent} className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold transition flex items-center gap-1.5 shadow-xs">
                                {savingEvent ? <FaSpinner className="animate-spin" size={11} /> : <FaSave size={11} />} Save Event Draft
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
