import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaCalendarAlt, FaPlus, FaSave, FaPaperPlane, FaCopy, FaMagic, FaDownload,
    FaArchive, FaTrash, FaEdit, FaChartBar, FaCheck, FaTimes, FaUniversity,
    FaSpinner, FaClock, FaBookOpen, FaClipboardList, FaChevronDown, FaChevronUp,
    FaArrowLeft, FaEye, FaCalendarPlus
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const API = 'http://localhost:5001/api/calendar';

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
    const [editYearModal, setEditYearModal] = useState(null); // holds the year object being edited
    const [editYearForm, setEditYearForm] = useState({ label: '', startDate: '', endDate: '', description: '' });
    const [savingYear, setSavingYear] = useState(false);
    const [deletingYearId, setDeletingYearId] = useState(null);

    // Fetch Registrar dashboard stats & years
    const fetchDashboardData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API}/events/registrar`);
            setDashboardData(res.data.data || { stats: {}, academicYears: [] });
            
            // Auto expand first academic year
            const years = res.data.data?.academicYears || [];
            if (years.length > 0) {
                setExpandedYears(prev => ({ [years[0]._id]: true, ...prev }));
            }
        } catch (err) {
            toast.error('Failed to load dashboard statistics');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchDashboardData();
    }, [fetchDashboardData]);

    // Expand / collapse academic year row
    const toggleExpandYear = (id) => {
        setExpandedYears(prev => ({ ...prev, [id]: !prev[id] }));
    };

    // Load events for a semester
    const loadSemesterEvents = async (yearLabel, semName, nextMode) => {
        setLoading(true);
        try {
            const res = await axios.get(`${API}/events/preview?academicYear=${yearLabel}&semester=${semName}`);
            setActiveEvents(res.data.data || []);
            setSelectedPeriod({ academicYear: yearLabel, semesterName: semName });
            setViewMode(nextMode);
        } catch (err) {
            toast.error('Failed to load semester events');
        } finally {
            setLoading(false);
        }
    };

    // Handle create Academic Year
    const handleCreateYear = async () => {
        if (!yearForm.label || !yearForm.startDate || !yearForm.endDate) {
            toast.error('Academic Year label, start date, and end date are required');
            return;
        }

        // Validate format (YYYY-YYYY)
        if (!/^\d{4}-\d{4}$/.test(yearForm.label)) {
            toast.error('Academic Year format must be YYYY-YYYY (e.g., 2026-2027)');
            return;
        }

        setCreatingYear(true);
        try {
            await axios.post(`${API}/years`, yearForm);
            toast.success(`Academic Year ${yearForm.label} created successfully with Semester I and II initialized!`);
            setShowYearForm(false);
            setYearForm({ label: '', startDate: '', endDate: '', description: '' });
            fetchDashboardData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create academic year');
        } finally {
            setCreatingYear(false);
        }
    };

    // Open Edit Academic Year modal
    const openEditYearModal = (e, y) => {
        e.stopPropagation();
        setEditYearForm({
            label: y.label || '',
            startDate: y.startDate ? new Date(y.startDate).toISOString().split('T')[0] : '',
            endDate: y.endDate ? new Date(y.endDate).toISOString().split('T')[0] : '',
            description: y.description || ''
        });
        setEditYearModal(y);
    };

    // Save edited Academic Year
    const handleEditYear = async () => {
        if (!editYearForm.label || !editYearForm.startDate || !editYearForm.endDate) {
            toast.error('Label, start date, and end date are required');
            return;
        }
        if (!/^\d{4}-\d{4}$/.test(editYearForm.label)) {
            toast.error('Academic Year format must be YYYY-YYYY (e.g., 2026-2027)');
            return;
        }
        setSavingYear(true);
        try {
            await axios.put(`${API}/years/${editYearModal._id}`, editYearForm);
            toast.success(`Academic Year updated to ${editYearForm.label}`);
            setEditYearModal(null);
            fetchDashboardData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update academic year');
        } finally {
            setSavingYear(false);
        }
    };

    // Delete Academic Year
    const handleDeleteYear = async (e, y) => {
        e.stopPropagation();
        if (!window.confirm(`Delete Academic Year "${y.label}"? This will also remove all associated events.`)) return;
        setDeletingYearId(y._id);
        try {
            await axios.delete(`${API}/years/${y._id}`);
            toast.success(`Academic Year ${y.label} deleted`);
            fetchDashboardData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to delete academic year');
        } finally {
            setDeletingYearId(null);
        }
    };

    // Trigger template modal
    const triggerTemplate = (yearLabel, semName) => {
        setTemplateForm({ academicYear: yearLabel, semester: semName, startDate: '', type: 'University Standard' });
        setShowTemplateModal(true);
    };

    // Confirm template generation
    const handleGenerateTemplate = async () => {
        if (!templateForm.startDate) {
            toast.error('Please choose a start date');
            return;
        }
        setGeneratingTemplate(true);
        try {
            await axios.post(`${API}/template`, templateForm);
            toast.success(`Semester template generated with ${getEventTemplateList(templateForm.startDate).length} standard drafts!`);
            setShowTemplateModal(false);
            fetchDashboardData();
        } catch (err) {
            toast.error('Template generation failed');
        } finally {
            setGeneratingTemplate(false);
        }
    };

    // Submit complete semester plan for approval
    const handleSubmitSemester = async (yearLabel, semName) => {
        if (!window.confirm(`Are you sure you want to submit the complete calendar for ${yearLabel} - ${semName} to the Dean for approval?`)) return;
        try {
            const res = await axios.post(`${API}/semesters/submit`, { academicYear: yearLabel, semesterName: semName });
            toast.success(res.data.message || 'Semester plan submitted successfully');
            fetchDashboardData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to submit semester plan');
        }
    };

    // Archive semester
    const handleArchiveSemester = async (yearLabel, semName) => {
        if (!window.confirm(`Are you sure you want to ARCHIVE the ${semName} calendar for ${yearLabel}? This will hide all events from calendars.`)) return;
        try {
            await axios.post(`${API}/semesters/archive`, { academicYear: yearLabel, semesterName: semName });
            toast.success('Semester archived successfully');
            fetchDashboardData();
        } catch (err) {
            toast.error('Failed to archive semester');
        }
    };

    // Trigger duplicate semester
    const triggerDuplicate = (yearLabel, semName) => {
        setDupForm({ sourceAcademicYear: '', sourceSemester: '', targetAcademicYear: yearLabel, targetSemester: semName });
        setShowDuplicateModal(true);
    };

    // Duplicate logic
    const handleDuplicate = async () => {
        if (!dupForm.sourceAcademicYear || !dupForm.sourceSemester) {
            toast.error('Please specify the source calendar');
            return;
        }
        setDuplicating(true);
        try {
            const res = await axios.post(`${API}/duplicate`, dupForm);
            toast.success(`Successfully duplicated ${res.data.count} calendar events!`);
            setShowDuplicateModal(false);
            fetchDashboardData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Duplication failed');
        } finally {
            setDuplicating(false);
        }
    };

    // CRUD Event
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
                await axios.put(`${API}/events/${editingEventId}`, payload);
                toast.success('Event updated');
            } else {
                await axios.post(`${API}/events`, payload);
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
            await axios.delete(`${API}/events/${id}`);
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

    // PDF Export
    const handlePrint = () => window.print();

    // Badges mapping
    const getStatusColor = (status) => {
        const colors = {
            'Draft': { bg: '#f3f4f6', text: '#374151' },
            'Under Review': { bg: '#fef3c7', text: '#d97706' },
            'Approved': { bg: '#ecfdf5', text: '#047857' },
            'Published': { bg: '#d1fae5', text: '#065f46' },
            'Archived': { bg: '#fee2e2', text: '#991b1b' },
            'Changes-Requested': { bg: '#fff1f2', text: '#be123c' }
        };
        return colors[status] || { bg: '#e5e7eb', text: '#374151' };
    };

    const stats = dashboardData.stats || {};
    const academicYears = dashboardData.academicYears || [];

    if (loading && viewMode === 'dashboard') {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', flexDirection: 'column', gap: 16 }}>
                <FaSpinner style={{ fontSize: 32, color: '#2563eb', animation: 'spin 1s linear infinite' }} />
                <span style={{ color: '#64748b', fontSize: 14 }}>Loading semester planning dashboard...</span>
            </div>
        );
    }

    return (
        <div style={{ fontFamily: 'Inter, sans-serif', color: '#1e293b' }}>
            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
                .action-btn { transition: all 0.2s; border-radius: 8px; cursor: pointer; border: none; font-weight: 600; font-size: 13px; display: inline-flex; align-items: center; gap: 6px; }
                .action-btn:hover { transform: translateY(-1px); box-shadow: 0 4px 6px rgba(0,0,0,0.08); }
                .accordion-header:hover { background-color: #f8fafc !important; }
                .sem-card { background: white; border-radius: 12px; border: 1px solid #f1f5f9; padding: 18px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); display: flex; flex-direction: column; justify-content: space-between; }
                .sem-card-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 16px; }
            `}</style>

            {viewMode === 'dashboard' && (
                <>
                    {/* Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                        <div>
                            <h1 style={{ fontSize: 26, fontWeight: 800, margin: 0, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 10 }}>
                                <FaUniversity style={{ color: '#2563eb' }} /> University Semester Planner
                            </h1>
                            <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 14 }}>Registrar Office · {user?.name}</p>
                        </div>
                        <button
                            onClick={() => setShowYearForm(true)}
                            className="action-btn"
                            style={{ background: '#2563eb', color: 'white', padding: '10px 18px', boxShadow: '0 4px 12px rgba(37,99,235,0.2)' }}
                        >
                            <FaPlus /> Create Academic Year
                        </button>
                    </div>

                    {/* Stats */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 28 }}>
                        {[
                            { label: 'Total Academic Years', value: stats.totalAcademicYears || 0, color: '#2563eb', bg: '#eff6ff' },
                            { label: 'Under Review Semesters', value: stats.pendingApproval || 0, color: '#d97706', bg: '#fffbeb' },
                            { label: 'Published Semesters', value: stats.publishedSemesters || 0, color: '#059669', bg: '#ecfdf5' },
                            { label: 'Archived Semesters', value: stats.archivedSemesters || 0, color: '#dc2626', bg: '#fef2f2' }
                        ].map((s, idx) => (
                            <div key={idx} style={{ background: 'white', borderRadius: 16, padding: '20px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                                <span style={{ fontSize: 13, color: '#64748b', fontWeight: 600 }}>{s.label}</span>
                                <div style={{ fontSize: 26, fontWeight: 800, color: s.color }}>{s.value}</div>
                                {s.label.includes('Published') && (
                                    <span style={{ fontSize: 11, color: '#94a3b8' }}>Current Year: {stats.currentAcademicYear || 'None'}</span>
                                )}
                            </div>
                        ))}
                    </div>

                    {/* Expandable Academic Years */}
                    <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, color: '#1e293b' }}>Academic Years & Semesters</h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {academicYears.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '60px 0', background: 'white', borderRadius: 16, border: '1.5px dashed #cbd5e1', color: '#64748b' }}>
                                <FaCalendarAlt style={{ fontSize: 40, marginBottom: 12, color: '#cbd5e1' }} />
                                <div style={{ fontSize: 15, fontWeight: 600 }}>No academic years registered.</div>
                                <button onClick={() => setShowYearForm(true)} className="action-btn" style={{ background: '#2563eb', color: 'white', padding: '8px 16px', marginTop: 14 }}>Set Up Academic Year</button>
                            </div>
                        ) : academicYears.map(y => {
                            const isExpanded = expandedYears[y._id];
                            return (
                                <div key={y._id} style={{ background: 'white', borderRadius: 16, boxShadow: '0 4px 12px rgba(0,0,0,0.04)', border: '1px solid #f1f5f9', overflow: 'hidden' }}>
                                    {/* Accordion Header */}
                                    <div
                                        className="accordion-header"
                                        onClick={() => toggleExpandYear(y._id)}
                                        style={{ padding: '18px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', background: '#ffffff', borderBottom: isExpanded ? '1px solid #f1f5f9' : 'none', transition: 'background-color 0.2s' }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                                            <span style={{ fontWeight: 800, fontSize: 17, color: '#1e293b' }}>Academic Year {y.label}</span>
                                            <span style={{ background: getStatusColor(y.status).bg, color: getStatusColor(y.status).text, fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20 }}>
                                                {y.status}
                                            </span>
                                            <span style={{ fontSize: 13, color: '#94a3b8' }}>({y.totalEvents || 0} events total)</span>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                            <span style={{ fontSize: 13, color: '#64748b' }}>{new Date(y.startDate).toLocaleDateString()} – {new Date(y.endDate).toLocaleDateString()}</span>
                                            <button
                                                onClick={(e) => openEditYearModal(e, y)}
                                                title="Edit Academic Year"
                                                style={{ background: '#eff6ff', border: 'none', borderRadius: 7, padding: '5px 9px', cursor: 'pointer', color: '#2563eb', display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600, transition: 'all 0.18s' }}
                                                onMouseEnter={e => e.currentTarget.style.background = '#dbeafe'}
                                                onMouseLeave={e => e.currentTarget.style.background = '#eff6ff'}
                                            >
                                                <FaEdit style={{ fontSize: 11 }} /> Edit
                                            </button>
                                            <button
                                                onClick={(e) => handleDeleteYear(e, y)}
                                                disabled={deletingYearId === y._id}
                                                title="Delete Academic Year"
                                                style={{ background: '#fff1f2', border: 'none', borderRadius: 7, padding: '5px 9px', cursor: 'pointer', color: '#dc2626', display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600, transition: 'all 0.18s', opacity: deletingYearId === y._id ? 0.5 : 1 }}
                                                onMouseEnter={e => e.currentTarget.style.background = '#fee2e2'}
                                                onMouseLeave={e => e.currentTarget.style.background = '#fff1f2'}
                                            >
                                                {deletingYearId === y._id ? <FaSpinner style={{ animation: 'spin 1s linear infinite', fontSize: 11 }} /> : <FaTrash style={{ fontSize: 11 }} />} Delete
                                            </button>
                                            {isExpanded ? <FaChevronUp style={{ color: '#64748b' }} /> : <FaChevronDown style={{ color: '#64748b' }} />}
                                        </div>
                                    </div>

                                    {/* Semesters Expand Panel */}
                                    {isExpanded && (
                                        <div style={{ padding: '20px 24px', background: '#f8fafc', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                                            {y.semesters.map(sem => {
                                                const badge = getStatusColor(sem.status);
                                                return (
                                                    <div key={sem._id} className="sem-card">
                                                        <div>
                                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                                                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#1e293b' }}>{sem.name}</h3>
                                                                <span style={{ background: badge.bg, color: badge.text, fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20 }}>
                                                                    {sem.status}
                                                                </span>
                                                            </div>
                                                            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 12 }}>
                                                                📅 {new Date(sem.startDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })} – {new Date(sem.endDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                                                                <div style={{ fontWeight: 600, color: '#2563eb', marginTop: 4 }}>{sem.totalEvents || 0} events scheduled</div>
                                                            </div>

                                                            {sem.rejectionReason && (
                                                                <div style={{ margin: '8px 0', fontSize: 12, color: '#dc2626', background: '#fee2e2', padding: '6px 12px', borderRadius: 8 }}>
                                                                    ❌ Dean: {sem.rejectionReason}
                                                                </div>
                                                            )}
                                                            {sem.changesRequested && (
                                                                <div style={{ margin: '8px 0', fontSize: 12, color: '#b45309', background: '#fffbeb', padding: '6px 12px', borderRadius: 8 }}>
                                                                    🔄 Changes Needed: {sem.changesRequested}
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Actions */}
                                                        <div className="sem-card-actions">
                                                            {sem.status === 'Draft' && sem.totalEvents === 0 ? (
                                                                <button
                                                                    onClick={() => triggerTemplate(y.label, sem.name)}
                                                                    className="action-btn"
                                                                    style={{ background: '#7c3aed', color: 'white', padding: '8px 12px', gridColumn: 'span 2', justifyContent: 'center' }}
                                                                >
                                                                    <FaMagic /> Generate Template
                                                                </button>
                                                            ) : (
                                                                <>
                                                                    <button
                                                                        onClick={() => loadSemesterEvents(y.label, sem.name, 'edit-calendar')}
                                                                        className="action-btn"
                                                                        style={{ background: '#f1f5f9', color: '#334155', padding: '8px 12px', justifyContent: 'center' }}
                                                                    >
                                                                        <FaEdit /> Edit Events
                                                                    </button>
                                                                    <button
                                                                        onClick={() => loadSemesterEvents(y.label, sem.name, 'preview-calendar')}
                                                                        className="action-btn"
                                                                        style={{ background: '#f1f5f9', color: '#334155', padding: '8px 12px', justifyContent: 'center' }}
                                                                    >
                                                                        <FaEye /> Preview
                                                                    </button>
                                                                </>
                                                            )}

                                                            {['Draft', 'Rejected', 'Changes-Requested'].includes(sem.status) && sem.totalEvents > 0 && (
                                                                <button
                                                                    onClick={() => handleSubmitSemester(y.label, sem.name)}
                                                                    className="action-btn"
                                                                    style={{ background: '#059669', color: 'white', padding: '8px 12px', gridColumn: 'span 2', justifyContent: 'center', marginTop: 8 }}
                                                                >
                                                                    <FaPaperPlane /> Submit for Dean Approval
                                                                </button>
                                                            )}

                                                            {sem.status === 'Published' && (
                                                                <button
                                                                    onClick={() => handleArchiveSemester(y.label, sem.name)}
                                                                    className="action-btn"
                                                                    style={{ background: '#fee2e2', color: '#dc2626', padding: '8px 12px', gridColumn: 'span 2', justifyContent: 'center', marginTop: 8 }}
                                                                >
                                                                    <FaArchive /> Archive Semester
                                                                </button>
                                                            )}

                                                            {sem.totalEvents === 0 && (
                                                                <button
                                                                    onClick={() => triggerDuplicate(y.label, sem.name)}
                                                                    className="action-btn"
                                                                    style={{ background: '#f1f5f9', color: '#0891b2', padding: '8px 12px', gridColumn: 'span 2', justifyContent: 'center', marginTop: 8 }}
                                                                >
                                                                    <FaCopy /> Duplicate Previous Calendar
                                                                </button>
                                                            )}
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
                </>
            )}

            {/* ─── EDIT EVENTS VIEW ─── */}
            {viewMode === 'edit-calendar' && selectedPeriod && (
                <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <button onClick={() => setViewMode('dashboard')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: '#475569' }}><FaArrowLeft /></button>
                            <div>
                                <h2 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>Edit Calendar: {selectedPeriod.academicYear} · {selectedPeriod.semesterName}</h2>
                                <p style={{ margin: '2px 0 0', color: '#64748b', fontSize: 13 }}>Draft events in this semester plan</p>
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: 10 }}>
                            <button
                                onClick={() => { setEditingEventId(null); setEventForm(defaultForm); setShowEventForm(true); }}
                                className="action-btn"
                                style={{ background: '#2563eb', color: 'white', padding: '9px 16px' }}
                            >
                                <FaPlus /> Add Custom Event
                            </button>
                            <button onClick={() => setViewMode('dashboard')} className="action-btn" style={{ background: '#f1f5f9', color: '#475569', padding: '9px 16px' }}>
                                Back to Main
                            </button>
                        </div>
                    </div>

                    {/* Events Table list */}
                    <div style={{ background: 'white', borderRadius: 16, border: '1px solid #f1f5f9', overflow: 'hidden', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
                        {activeEvents.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: 60, color: '#94a3b8' }}>
                                <FaCalendarAlt style={{ fontSize: 36, marginBottom: 12, color: '#cbd5e1' }} />
                                <div>No events created for this semester. Click Add Custom Event to get started.</div>
                            </div>
                        ) : (
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                                <thead>
                                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                        <th style={{ padding: '12px 18px', fontWeight: 700, color: '#475569' }}>Title</th>
                                        <th style={{ padding: '12px 18px', fontWeight: 700, color: '#475569' }}>Category</th>
                                        <th style={{ padding: '12px 18px', fontWeight: 700, color: '#475569' }}>Type</th>
                                        <th style={{ padding: '12px 18px', fontWeight: 700, color: '#475569' }}>Date</th>
                                        <th style={{ padding: '12px 18px', fontWeight: 700, color: '#475569' }}>Venue</th>
                                        <th style={{ padding: '12px 18px', fontWeight: 700, color: '#475569', textAlign: 'right' }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {activeEvents.map(e => (
                                        <tr key={e._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                            <td style={{ padding: '12px 18px', fontWeight: 600, color: '#1e293b' }}>{e.title}</td>
                                            <td style={{ padding: '12px 18px' }}>
                                                <span style={{ fontSize: 11, fontWeight: 700, background: '#2563eb20', color: '#2563eb', padding: '2px 8px', borderRadius: 20 }}>
                                                    {e.eventCategory}
                                                </span>
                                            </td>
                                            <td style={{ padding: '12px 18px', color: '#64748b' }}>{e.eventType}</td>
                                            <td style={{ padding: '12px 18px', color: '#1e293b' }}>
                                                {new Date(e.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                            </td>
                                            <td style={{ padding: '12px 18px', color: '#64748b' }}>{e.venue || '—'}</td>
                                            <td style={{ padding: '12px 18px', textAlign: 'right' }}>
                                                <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                                                    <button onClick={() => triggerEditEvent(e)} style={{ border:'none', background:'#eff6ff', color:'#2563eb', cursor:'pointer', width:28, height:28, borderRadius:6, display:'flex', alignItems:'center', justifyContent:'center' }}><FaEdit /></button>
                                                    <button onClick={() => handleDeleteEvent(e._id)} style={{ border:'none', background:'#fee2e2', color:'#dc2626', cursor:'pointer', width:28, height:28, borderRadius:6, display:'flex', alignItems:'center', justifyContent:'center' }}><FaTrash /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            )}

            {/* ─── PREVIEW EVENTS VIEW ─── */}
            {viewMode === 'preview-calendar' && selectedPeriod && (
                <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <button onClick={() => setViewMode('dashboard')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: '#475569' }}><FaArrowLeft /></button>
                            <div>
                                <h2 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>Calendar Preview: {selectedPeriod.academicYear} · {selectedPeriod.semesterName}</h2>
                                <p style={{ margin: '2px 0 0', color: '#64748b', fontSize: 13 }}>Read-only preview list</p>
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                            <button onClick={handlePrint} className="action-btn" style={{ background: '#f1f5f9', color: '#475569', padding: '9px 16px' }}><FaDownload /> Print PDF</button>
                            <button onClick={() => setViewMode('dashboard')} className="action-btn" style={{ background: '#2563eb', color: 'white', padding: '9px 16px' }}>Back to Main</button>
                        </div>
                    </div>

                    <div style={{ background: 'white', borderRadius: 16, padding: 24, boxShadow: '0 4px 12px rgba(0,0,0,0.03)', border: '1px solid #f1f5f9' }}>
                        {activeEvents.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>No events scheduled in this period.</div>
                        ) : activeEvents.map((e, idx) => (
                            <div key={e._id} style={{ display: 'flex', padding: '12px 0', borderBottom: idx === activeEvents.length - 1 ? 'none' : '1px solid #f1f5f9', alignItems: 'flex-start', gap: 14 }}>
                                <div style={{ background: '#eff6ff', color: '#2563eb', fontWeight: 800, fontSize: 13, padding: '6px 12px', borderRadius: 8, textAlign: 'center', minWidth: 80 }}>
                                    {new Date(e.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                </div>
                                <div style={{ flex: 1 }}>
                                    <div style={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>{e.title}</div>
                                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>
                                        Category: {e.eventCategory} · Priority: {e.priority} {e.venue && `· Venue: ${e.venue}`}
                                    </div>
                                    {e.description && <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>{e.description}</div>}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* ─── CREATE ACADEMIC YEAR MODAL ─── */}
            {showYearForm && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, backdropFilter: 'blur(4px)' }}>
                    <div style={{ background: 'white', borderRadius: 20, width: '100%', maxWidth: 440, padding: 28, boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                            <div style={{ fontWeight: 800, fontSize: 18 }}>🎓 Set Up Academic Year</div>
                            <button onClick={() => setShowYearForm(false)} style={{ background: '#f1f5f9', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><FaTimes /></button>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div><label style={labelStyle}>Label (e.g. 2026-2027) *</label><input value={yearForm.label} onChange={e => setYearForm(p => ({ ...p, label: e.target.value }))} placeholder="YYYY-YYYY" style={inputStyle} /></div>
                            <div><label style={labelStyle}>Start Date *</label><input type="date" value={yearForm.startDate} onChange={e => setYearForm(p => ({ ...p, startDate: e.target.value }))} style={inputStyle} /></div>
                            <div><label style={labelStyle}>End Date *</label><input type="date" value={yearForm.endDate} onChange={e => setYearForm(p => ({ ...p, endDate: e.target.value }))} style={inputStyle} /></div>
                            <div><label style={labelStyle}>Description</label><input value={yearForm.description} onChange={e => setYearForm(p => ({ ...p, description: e.target.value }))} placeholder="Optional description notes" style={inputStyle} /></div>
                            <button onClick={handleCreateYear} disabled={creatingYear} style={{ background: '#2563eb', color: 'white', border: 'none', cursor: 'pointer', padding: 12, borderRadius: 10, fontWeight: 700, fontSize: 14, display:'flex', justifyContent:'center', alignItems:'center' }}>
                                {creatingYear ? <FaSpinner style={{ animation:'spin 1s linear infinite' }} /> : 'Create & Pre-populate Semesters'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── EDIT ACADEMIC YEAR MODAL ─── */}
            {editYearModal && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, backdropFilter: 'blur(4px)' }}>
                    <div style={{ background: 'white', borderRadius: 20, width: '100%', maxWidth: 440, padding: 28, boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                            <div style={{ fontWeight: 800, fontSize: 18 }}>✏️ Edit Academic Year</div>
                            <button onClick={() => setEditYearModal(null)} style={{ background: '#f1f5f9', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><FaTimes /></button>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div>
                                <label style={labelStyle}>Label (YYYY-YYYY) *</label>
                                <input value={editYearForm.label} onChange={e => setEditYearForm(p => ({ ...p, label: e.target.value }))} placeholder="e.g. 2026-2027" style={inputStyle} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div>
                                    <label style={labelStyle}>Start Date *</label>
                                    <input type="date" value={editYearForm.startDate} onChange={e => setEditYearForm(p => ({ ...p, startDate: e.target.value }))} style={inputStyle} />
                                </div>
                                <div>
                                    <label style={labelStyle}>End Date *</label>
                                    <input type="date" value={editYearForm.endDate} onChange={e => setEditYearForm(p => ({ ...p, endDate: e.target.value }))} style={inputStyle} />
                                </div>
                            </div>
                            <div>
                                <label style={labelStyle}>Description</label>
                                <input value={editYearForm.description} onChange={e => setEditYearForm(p => ({ ...p, description: e.target.value }))} placeholder="Optional notes" style={inputStyle} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 4 }}>
                                <button
                                    onClick={() => setEditYearModal(null)}
                                    style={{ background: '#f1f5f9', color: '#334155', border: 'none', cursor: 'pointer', padding: 12, borderRadius: 10, fontWeight: 700, fontSize: 14 }}
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleEditYear}
                                    disabled={savingYear}
                                    style={{ background: '#2563eb', color: 'white', border: 'none', cursor: 'pointer', padding: 12, borderRadius: 10, fontWeight: 700, fontSize: 14, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6 }}
                                >
                                    {savingYear ? <FaSpinner style={{ animation: 'spin 1s linear infinite' }} /> : <><FaSave /> Save Changes</>}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── GENERATE TEMPLATE DIALOG WITH PREVIEW ─── */}
            {showTemplateModal && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, backdropFilter: 'blur(4px)' }}>
                    <div style={{ background: 'white', borderRadius: 20, width: '100%', maxWidth: 580, maxHeight: '90vh', overflowY: 'auto', padding: 28, boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                            <div style={{ fontWeight: 800, fontSize: 18 }}>✨ Generate Semester Template</div>
                            <button onClick={() => setShowTemplateModal(false)} style={{ background: '#f1f5f9', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><FaTimes /></button>
                        </div>
                        <p style={{ fontSize: 13, color: '#64748b', marginBottom: 16 }}>Choose a start date and review the standard calendar events before confirming.</p>
                        
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 20 }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div><label style={labelStyle}>Academic Year</label><input value={templateForm.academicYear} disabled style={{ ...inputStyle, opacity: 0.7 }} /></div>
                                <div><label style={labelStyle}>Semester</label><input value={templateForm.semester} disabled style={{ ...inputStyle, opacity: 0.7 }} /></div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div><label style={labelStyle}>Template Type</label><input value={templateForm.type} disabled style={{ ...inputStyle, opacity: 0.7 }} /></div>
                                <div><label style={labelStyle}>Semester Start Date *</label><input type="date" value={templateForm.startDate} onChange={e => setTemplateForm(p => ({ ...p, startDate: e.target.value }))} style={inputStyle} /></div>
                            </div>
                        </div>

                        {/* Events Preview section */}
                        {templateForm.startDate && (
                            <div style={{ marginBottom: 20 }}>
                                <label style={labelStyle}>Preview of Events to Be Generated</label>
                                <div style={{ maxHeight: 200, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8, background: '#f8fafc', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                                    {getEventTemplateList(templateForm.startDate).map((t, idx) => (
                                        <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, paddingBottom: 6, borderBottom: '1px solid #f1f5f9' }}>
                                            <span style={{ fontWeight: 600, color: '#334155' }}>{t.title}</span>
                                            <span style={{ color: '#2563eb', fontWeight: 600 }}>{new Date(t.computedDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <button
                            onClick={handleGenerateTemplate}
                            disabled={generatingTemplate || !templateForm.startDate}
                            style={{ width: '100%', background: '#7c3aed', color: 'white', border: 'none', cursor: 'pointer', padding: 12, borderRadius: 10, fontWeight: 700, fontSize: 14, display:'flex', justifyContent:'center', alignItems:'center' }}
                        >
                            {generatingTemplate ? <FaSpinner style={{ animation:'spin 1s linear infinite' }} /> : 'Confirm & Generate Events'}
                        </button>
                    </div>
                </div>
            )}

            {/* ─── DUPLICATE MODAL ─── */}
            {showDuplicateModal && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, backdropFilter: 'blur(4px)' }}>
                    <div style={{ background: 'white', borderRadius: 20, width: '100%', maxWidth: 440, padding: 28, boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                            <div style={{ fontWeight: 800, fontSize: 18 }}>📋 Duplicate Semester Calendar</div>
                            <button onClick={() => setShowDuplicateModal(false)} style={{ background: '#f1f5f9', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><FaTimes /></button>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div><label style={labelStyle}>Source Academic Year</label><input value={dupForm.sourceAcademicYear} onChange={e => setDupForm(p => ({ ...p, sourceAcademicYear: e.target.value }))} placeholder="e.g. 2025-2026" style={inputStyle} /></div>
                            <div><label style={labelStyle}>Source Semester</label><input value={dupForm.sourceSemester} onChange={e => setDupForm(p => ({ ...p, sourceSemester: e.target.value }))} placeholder="e.g. Semester I" style={inputStyle} /></div>
                            <div><label style={labelStyle}>Target Academic Year</label><input value={dupForm.targetAcademicYear} disabled style={{ ...inputStyle, opacity: 0.7 }} /></div>
                            <div><label style={labelStyle}>Target Semester</label><input value={dupForm.targetSemester} disabled style={{ ...inputStyle, opacity: 0.7 }} /></div>
                            <button onClick={handleDuplicate} disabled={duplicating} style={{ background: '#0891b2', color: 'white', border: 'none', cursor: 'pointer', padding: 12, borderRadius: 10, fontWeight: 700, fontSize: 14, display:'flex', justifyContent:'center', alignItems:'center' }}>
                                {duplicating ? <FaSpinner style={{ animation:'spin 1s linear infinite' }} /> : 'Duplicate Calendar'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── ADD/EDIT EVENT MODAL ─── */}
            {showEventForm && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, backdropFilter: 'blur(4px)' }}>
                    <div style={{ background: 'white', borderRadius: 20, width: '100%', maxWidth: 540, maxHeight: '90vh', overflowY: 'auto', padding: 28, boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                            <div style={{ fontWeight: 800, fontSize: 18 }}>{editingEventId ? 'Edit Event Details' : '📅 Add Event to Draft Plan'}</div>
                            <button onClick={() => setShowEventForm(false)} style={{ background: '#f1f5f9', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><FaTimes /></button>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div><label style={labelStyle}>Title *</label><input value={eventForm.title} onChange={e=>setEventForm(p=>({...p,title:e.target.value}))} placeholder="Event title" style={inputStyle}/></div>
                            <div><label style={labelStyle}>Description</label><textarea value={eventForm.description} onChange={e=>setEventForm(p=>({...p,description:e.target.value}))} placeholder="Details..." style={{...inputStyle, height:60, resize:'vertical'}}/></div>
                            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                                <div>
                                    <label style={labelStyle}>Event Category</label>
                                    <select value={eventForm.eventCategory} onChange={e=>setEventForm(p=>({...p,eventCategory:e.target.value}))} style={inputStyle}>
                                        <option>University</option>
                                        <option>Department</option>
                                        <option>Examination</option>
                                        <option>Holiday</option>
                                        <option>Other</option>
                                    </select>
                                </div>
                                <div><label style={labelStyle}>Event Type</label><input value={eventForm.eventType} onChange={e=>setEventForm(p=>({...p,eventType:e.target.value}))} placeholder="e.g. Mid Semester Exam" style={inputStyle}/></div>
                            </div>
                            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                                <div><label style={labelStyle}>Start Date *</label><input type="date" value={eventForm.startDate} onChange={e=>setEventForm(p=>({...p,startDate:e.target.value}))} style={inputStyle}/></div>
                                <div><label style={labelStyle}>End Date</label><input type="date" value={eventForm.endDate} onChange={e=>setEventForm(p=>({...p,endDate:e.target.value}))} style={inputStyle}/></div>
                            </div>
                            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                                <div><label style={labelStyle}>Start Time</label><input type="time" value={eventForm.startTime} onChange={e=>setEventForm(p=>({...p,startTime:e.target.value}))} style={inputStyle}/></div>
                                <div><label style={labelStyle}>End Time</label><input type="time" value={eventForm.endTime} onChange={e=>setEventForm(p=>({...p,endTime:e.target.value}))} style={inputStyle}/></div>
                            </div>
                            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                                <div><label style={labelStyle}>Venue</label><input value={eventForm.venue} onChange={e=>setEventForm(p=>({...p,venue:e.target.value}))} placeholder="Location" style={inputStyle}/></div>
                                <div>
                                    <label style={labelStyle}>Priority</label>
                                    <select value={eventForm.priority} onChange={e=>setEventForm(p=>({...p,priority:e.target.value}))} style={inputStyle}>
                                        {PRIORITY_OPTS.map(o => <option key={o}>{o}</option>)}
                                    </select>
                                </div>
                            </div>
                            <button onClick={handleSaveEvent} disabled={savingEvent} style={{ background:'#2563eb', color:'white', border:'none', cursor:'pointer', padding:12, borderRadius:10, fontWeight:700, fontSize:14, display:'flex', justifyContent:'center', alignItems:'center' }}>
                                {savingEvent ? <FaSpinner style={{ animation:'spin 1s linear infinite' }}/> : <FaSave/>} Save Event Draft
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

const labelStyle = { display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.5px' };
const inputStyle = {
    width: '100%', padding: '10px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8,
    fontSize: 14, color: '#1e293b', outline: 'none', background: '#f8fafc', boxSizing: 'border-box',
    fontFamily: 'inherit', transition: 'border-color 0.15s'
};
