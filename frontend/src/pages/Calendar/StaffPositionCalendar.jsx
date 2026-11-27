import React, { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaCalendarAlt, FaPlus, FaEdit, FaTrash, FaTimes, FaSave, FaSpinner,
    FaEye, FaClock, FaMapMarkerAlt, FaCheckCircle, FaExclamationTriangle,
    FaInfoCircle, FaCalendarCheck
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import EventDetailsModal from '../../components/Calendar/EventDetailsModal';
import { CATEGORY_STYLES, getCategoryStyle } from '../../components/Calendar/calendarConstants';

const API = `${API_BASE_URL}/api/calendar`;

/* Event types per staff position */
const POSITION_CONFIG = {
    'Examination Officer': {
        color: '#dc2626', bg: '#fee2e2', category: 'Examination', label: 'Examination Officer',
        eventTypes: ['Mid Semester Exam', 'End Semester Exam', 'Practical Exam', 'Viva', 'Re-Examination', 'Supplementary Exam', 'Result Declaration', 'Revaluation Dates', 'Admit Card Distribution', 'Hall Ticket Release', 'Other Exam Activity'],
        autoPublish: false
    },
    'Placement Officer': {
        color: '#ea580c', bg: '#ffedd5', category: 'Placement', label: 'Placement Officer',
        eventTypes: ['Placement Drive', 'Company Visit', 'Internship Program', 'Resume Workshop', 'Aptitude Test', 'Mock Interview', 'Career Guidance', 'Recruitment Event', 'Pre-Placement Talk', 'Other'],
        autoPublish: true
    },
    'Hostel Warden': {
        color: '#db2777', bg: '#fce7f3', category: 'Hostel', label: 'Hostel Warden',
        eventTypes: ['Hostel Meeting', 'Hostel Maintenance', 'Hostel Leave Deadline', 'Mess Notice', 'Hostel Inspection', 'Hostel Activity', 'Curfew Notice', 'Other'],
        autoPublish: true
    },
    'Transport Manager': {
        color: '#4f46e5', bg: '#ede9fe', category: 'Transport', label: 'Transport Manager',
        eventTypes: ['Bus Timing Change', 'Holiday Bus Schedule', 'Transport Notice', 'Emergency Transport Update', 'Route Change', 'New Route', 'Other'],
        autoPublish: true
    },
    'Librarian': {
        color: '#0284c7', bg: '#e0f2fe', category: 'Library', label: 'Librarian',
        eventTypes: ['Book Exhibition', 'Library Week', 'Reading Competition', 'New Book Release', 'Library Workshop', 'Digital Library Training', 'Library Notice', 'Other'],
        autoPublish: true
    },
    'Registrar': {
        color: '#2563eb', bg: '#dbeafe', category: 'University', label: 'Registrar',
        eventTypes: ['Semester Start', 'Semester End', 'Course Registration', 'Orientation', 'Academic Calendar Release', 'University Holiday', 'Convocation', 'Annual Day', 'Cultural Festival', 'Sports Week', 'Vacation', 'Graduation Ceremony', 'Other'],
        autoPublish: false
    },
    'Finance Officer': {
        color: '#0d9488', bg: '#ccfbf1', category: 'Finance', label: 'Finance Officer',
        eventTypes: ['Semester Fee Payment Deadline', 'Instalment Payment Deadline', 'Late Fee Starts', 'Fee Verification Mop-up', 'Scholarship Disbursement', 'Refund Portal Opens', 'Fee Waiver Application Window', 'Financial Aid Deadline', 'Bank Clearance Window', 'Other'],
        autoPublish: true
    },
    'IT Administrator': {
        color: '#0284c7', bg: '#e0f2fe', category: 'System', label: 'IT Administrator',
        eventTypes: ['System Maintenance Window', 'Network Upgrade', 'Server Maintenance', 'Portal Downtime Notice', 'Security Audit Window', 'Data Center Maintenance', 'Academic Schedule', 'University Holiday', 'Other'],
        autoPublish: true
    }
};

const defaultForm = {
    title: '', description: '', eventType: '',
    startDate: '', endDate: '', startTime: '', endTime: '',
    venue: '', priority: 'High', visibilityScope: 'All'
};

export default function StaffPositionCalendar() {
    const { user } = useAuth();
    const position = user?.staffPosition;
    const config = POSITION_CONFIG[position];

    const [events, setEvents] = useState([]);
    const [allEvents, setAllEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState(defaultForm);
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);
    const [tab, setTab] = useState('uni');
    const [selectedEvent, setSelectedEvent] = useState(null);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [mineRes, allRes] = await Promise.all([
                axios.get(`${API}/events/mine`),
                axios.get(`${API}/events/admin?archived=false`)
            ]);
            setEvents(mineRes.data.data || []);
            setAllEvents(allRes.data.data || []);
        } catch (err) {
            toast.error('Failed to load academic calendar data');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchData(); }, [fetchData]);

    if (!config) return (
        <div className="min-h-[50vh] flex flex-col items-center justify-center p-8 text-center">
            <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                <FaCalendarAlt size={24} />
            </div>
            <h3 className="text-sm font-semibold text-slate-800">Position Not Configured</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Academic calendar management is currently not configured for your staff role.
            </p>
        </div>
    );

    const handleSave = async (submitAfter = false) => {
        if (!form.title.trim()) { toast.error('Event title is required'); return; }
        if (!form.startDate) { toast.error('Start date is required'); return; }
        if (form.startDate && form.endDate && form.startDate > form.endDate) {
            toast.error('End date cannot be earlier than start date');
            return;
        }

        setSaving(true);
        try {
            const payload = {
                ...form,
                eventCategory: config.category,
                visibilityScope: config.category === 'Hostel' ? 'Hostel' : config.category === 'Transport' ? 'Transport' : config.category === 'Placement' ? 'Placement-Eligible' : 'All'
            };
            let saved;
            if (editingId) {
                const res = await axios.put(`${API}/events/${editingId}`, payload);
                saved = res.data.data;
                toast.success('Event updated successfully');
            } else {
                const res = await axios.post(`${API}/events`, payload);
                saved = res.data.data;
                toast.success(config.autoPublish ? 'Event published automatically!' : 'Saved as draft');
            }
            if (!config.autoPublish && submitAfter && saved?._id) {
                await axios.post(`${API}/events/${saved._id}/submit`);
                toast.success('Submitted for Dean review and approval');
            }
            setShowForm(false);
            setForm(defaultForm);
            setEditingId(null);
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save event');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this event? This action cannot be undone.')) return;
        try {
            await axios.delete(`${API}/events/${id}`);
            toast.success('Event deleted');
            if (selectedEvent?._id === id) setSelectedEvent(null);
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to delete event');
        }
    };

    const handleSubmitForApproval = async (id) => {
        try {
            await axios.post(`${API}/events/${id}/submit`);
            toast.success('Submitted for Dean approval');
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Submission failed');
        }
    };

    const StatusBadge = ({ e }) => {
        if (e.isPublished) {
            return (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <FaCheckCircle size={9} /> Published
                </span>
            );
        }
        const m = {
            Draft: 'bg-slate-100 text-slate-600 border-slate-200',
            Pending: 'bg-amber-50 text-amber-700 border-amber-200',
            Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            Rejected: 'bg-red-50 text-red-700 border-red-200',
            'Changes-Requested': 'bg-orange-50 text-orange-700 border-orange-200'
        };
        const cls = m[e.approvalStatus] || m.Draft;
        return (
            <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${cls}`}>
                {e.approvalStatus === 'Pending' ? 'Dean Review' : e.approvalStatus}
            </span>
        );
    };

    const myDrafts = events.filter(e => ['Draft', 'Rejected', 'Changes-Requested'].includes(e.approvalStatus));
    const myPending = events.filter(e => e.approvalStatus === 'Pending');
    const myPublished = events.filter(e => e.isPublished);

    return (
        <div className="space-y-4 max-w-7xl mx-auto pb-10">
            {/* ── Institutional Header ── */}
            <div className="bg-white border border-slate-200 rounded-lg p-3 sm:p-4 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                        <FaCalendarCheck size={16} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                                {config.label} Academic Calendar
                            </h1>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                                {user?.name}
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                            {config.autoPublish ? (
                                <span className="text-emerald-700 font-medium">
                                    ● Events auto-publish immediately to institutional calendar
                                </span>
                            ) : (
                                <span className="text-amber-700 font-medium">
                                    ● Events require Dean review & approval before publishing
                                </span>
                            )}
                        </p>
                    </div>
                </div>

                <button
                    onClick={() => {
                        setEditingId(null);
                        setForm({
                            ...defaultForm,
                            eventType: config.eventTypes[0] || '',
                            startDate: new Date().toISOString().split('T')[0],
                            endDate: new Date().toISOString().split('T')[0]
                        });
                        setShowForm(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-md shadow-2xs transition cursor-pointer"
                >
                    <FaPlus size={10} />
                    <span>Create Event</span>
                </button>
            </div>

            {/* ── Quick KPI Metric Cards ── */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                    { label: 'Published Events', value: allEvents.filter(e => e.isPublished).length, sub: 'Institution-wide' },
                    { label: 'My Drafts', value: myDrafts.length, sub: 'Needs submission' },
                    { label: 'Pending Review', value: myPending.length, sub: 'Dean queue' },
                    { label: 'My Published', value: myPublished.length, sub: 'Active' },
                ].map((s) => (
                    <div key={s.label} className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
                        <span className="text-[11px] font-medium text-slate-500 block">{s.label}</span>
                        <div className="flex items-baseline justify-between mt-1">
                            <span className="text-xl font-bold text-slate-900">{s.value}</span>
                            <span className="text-[10px] text-slate-400 font-medium">{s.sub}</span>
                        </div>
                    </div>
                ))}
            </div>

            {/* ── Tabs Filter ── */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200 w-fit overflow-x-auto max-w-full">
                {[
                    ['uni', 'Published Calendar'],
                    ['my', 'My Events'],
                    ['drafts', `Drafts (${myDrafts.length})`],
                    ['pending', `Pending Approval (${myPending.length})`],
                    ['published', `Published (${myPublished.length})`]
                ].map(([k, l]) => (
                    <button
                        key={k}
                        onClick={() => setTab(k)}
                        className={`px-3 py-1 text-xs font-semibold rounded-md transition whitespace-nowrap cursor-pointer ${
                            tab === k
                                ? 'bg-white text-slate-900 shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        {l}
                    </button>
                ))}
            </div>

            {/* ── Events List ── */}
            {loading ? (
                <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
                    <FaSpinner size={22} className="animate-spin text-blue-600 mx-auto" />
                    <span className="text-xs text-slate-500 mt-2 block font-medium">Loading events...</span>
                </div>
            ) : (
                <div className="space-y-2">
                    {tab === 'uni' ? (
                        allEvents.filter(e => e.isPublished).length === 0 ? (
                            <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-xs text-slate-500">
                                No published events found in the university academic calendar.
                            </div>
                        ) : (
                            allEvents.filter(e => e.isPublished).map(e => {
                                const style = getCategoryStyle(e.eventCategory);
                                return (
                                    <div
                                        key={e._id}
                                        className={`bg-white border border-slate-200 rounded-lg p-3 shadow-2xs hover:border-slate-300 transition flex items-center justify-between gap-3 border-l-4 ${style.borderLeft}`}
                                    >
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${style.badgeBg} ${style.badgeText} ${style.badgeBorder}`}>
                                                    {e.eventCategory}
                                                </span>
                                                <h3 className="text-xs font-bold text-slate-900 truncate">
                                                    {e.title}
                                                </h3>
                                            </div>
                                            <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1 flex-wrap">
                                                {e.eventType && <span className="font-medium text-slate-700">{e.eventType}</span>}
                                                <span className="flex items-center gap-1">
                                                    <FaCalendarAlt size={10} className="text-slate-400" />
                                                    {new Date(e.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                </span>
                                                {e.startTime && (
                                                    <span className="flex items-center gap-1">
                                                        <FaClock size={10} className="text-slate-400" />
                                                        {e.startTime} {e.endTime ? `– ${e.endTime}` : ''}
                                                    </span>
                                                )}
                                                {e.venue && (
                                                    <span className="flex items-center gap-1">
                                                        <FaMapMarkerAlt size={10} className="text-slate-400" />
                                                        {e.venue}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Action Button: Eye Icon ONLY */}
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => setSelectedEvent(e)}
                                                aria-label="View event details"
                                                title="View event details"
                                                className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 border border-slate-200 rounded-md transition cursor-pointer"
                                            >
                                                <FaEye size={12} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })
                        )
                    ) : (
                        (tab === 'my' ? events : tab === 'drafts' ? myDrafts : tab === 'pending' ? myPending : myPublished).length === 0 ? (
                            <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-xs text-slate-500">
                                No events found in this tab.
                            </div>
                        ) : (
                            (tab === 'my' ? events : tab === 'drafts' ? myDrafts : tab === 'pending' ? myPending : myPublished).map(e => {
                                const style = getCategoryStyle(e.eventCategory);
                                const isOwner = e.createdBy?._id === user?._id || e.createdBy === user?._id || !e.createdBy;
                                const isEditable = ['Draft', 'Rejected', 'Changes-Requested'].includes(e.approvalStatus);

                                return (
                                    <div
                                        key={e._id}
                                        className={`bg-white border border-slate-200 rounded-lg p-3 shadow-2xs hover:border-slate-300 transition flex items-center justify-between gap-3 border-l-4 ${style.borderLeft}`}
                                    >
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h3 className="text-xs font-bold text-slate-900 truncate">
                                                    {e.title}
                                                </h3>
                                                <StatusBadge e={e} />
                                            </div>
                                            <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1 flex-wrap">
                                                {e.eventType && <span className="font-medium text-slate-700">{e.eventType}</span>}
                                                <span className="flex items-center gap-1">
                                                    <FaCalendarAlt size={10} className="text-slate-400" />
                                                    {new Date(e.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                </span>
                                                {e.startTime && (
                                                    <span className="flex items-center gap-1">
                                                        <FaClock size={10} className="text-slate-400" />
                                                        {e.startTime} {e.endTime ? `– ${e.endTime}` : ''}
                                                    </span>
                                                )}
                                                {e.venue && (
                                                    <span className="flex items-center gap-1">
                                                        <FaMapMarkerAlt size={10} className="text-slate-400" />
                                                        {e.venue}
                                                    </span>
                                                )}
                                            </div>
                                            {e.rejectionReason && (
                                                <div className="text-[11px] text-red-600 bg-red-50 border border-red-200 rounded px-2 py-0.5 mt-1.5 flex items-center gap-1">
                                                    <FaExclamationTriangle size={10} /> Dean Feedback: {e.rejectionReason}
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                            {/* Action Button: Eye Icon ONLY */}
                                            <button
                                                type="button"
                                                onClick={() => setSelectedEvent(e)}
                                                aria-label="View event details"
                                                title="View event details"
                                                className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 border border-slate-200 rounded-md transition cursor-pointer"
                                            >
                                                <FaEye size={12} />
                                            </button>

                                            {isEditable && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setForm({
                                                                title: e.title || '',
                                                                description: e.description || '',
                                                                eventType: e.eventType || '',
                                                                startDate: e.startDate?.split('T')[0] || '',
                                                                endDate: e.endDate?.split('T')[0] || '',
                                                                startTime: e.startTime || '',
                                                                endTime: e.endTime || '',
                                                                venue: e.venue || '',
                                                                priority: e.priority || 'High',
                                                                visibilityScope: e.visibilityScope || 'All'
                                                            });
                                                            setEditingId(e._id);
                                                            setShowForm(true);
                                                        }}
                                                        aria-label="Edit event"
                                                        title="Edit event"
                                                        className="p-1.5 text-blue-600 hover:bg-blue-50 border border-slate-200 rounded-md transition cursor-pointer"
                                                    >
                                                        <FaEdit size={12} />
                                                    </button>
                                                    {!config.autoPublish && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSubmitForApproval(e._id)}
                                                            className="px-2 py-1 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 rounded-md transition cursor-pointer"
                                                        >
                                                            Submit
                                                        </button>
                                                    )}
                                                </>
                                            )}

                                            <button
                                                type="button"
                                                onClick={() => handleDelete(e._id)}
                                                aria-label="Delete event"
                                                title="Delete event"
                                                className="p-1.5 text-red-500 hover:bg-red-50 border border-slate-200 rounded-md transition cursor-pointer"
                                            >
                                                <FaTrash size={12} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })
                        )
                    )}
                </div>
            )}

            {/* ── Event Details Modal (Uses Standard EventDetailsModal) ── */}
            {selectedEvent && (
                <EventDetailsModal
                    event={selectedEvent}
                    onClose={() => setSelectedEvent(null)}
                    onDelete={handleDelete}
                    canEdit={['Draft', 'Rejected', 'Changes-Requested'].includes(selectedEvent.approvalStatus)}
                    onEdit={() => {
                        const e = selectedEvent;
                        setForm({
                            title: e.title || '',
                            description: e.description || '',
                            eventType: e.eventType || '',
                            startDate: e.startDate?.split('T')[0] || '',
                            endDate: e.endDate?.split('T')[0] || '',
                            startTime: e.startTime || '',
                            endTime: e.endTime || '',
                            venue: e.venue || '',
                            priority: e.priority || 'High',
                            visibilityScope: e.visibilityScope || 'All'
                        });
                        setEditingId(e._id);
                        setSelectedEvent(null);
                        setShowForm(true);
                    }}
                />
            )}

            {/* ── Create / Edit Event Modal ── */}
            {showForm && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
                    onClick={() => setShowForm(false)}
                >
                    <div
                        className="bg-white w-full max-w-lg rounded-xl shadow-xl border border-slate-200 flex flex-col overflow-hidden my-auto max-h-[92vh]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="p-4 border-b border-slate-100 flex items-start justify-between bg-slate-50/80 shrink-0">
                            <div>
                                <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                                    {editingId ? 'Edit Event' : `Create ${config.label} Event`}
                                </h2>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                    {config.autoPublish ? 'Will publish directly to university calendar' : 'Requires Dean approval before publishing'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>

                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                handleSave(false);
                            }}
                            className="p-4 sm:p-5 overflow-y-auto space-y-3.5 text-xs"
                        >
                            <div>
                                <label className="block text-[11px] font-bold text-slate-700 mb-1">Event Title *</label>
                                <input
                                    type="text"
                                    value={form.title}
                                    onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                                    placeholder="e.g., End Semester Practical Examinations"
                                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-md text-xs text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                                    required
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Event Type *</label>
                                    <select
                                        value={form.eventType}
                                        onChange={e => setForm(p => ({ ...p, eventType: e.target.value }))}
                                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-md text-xs text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                                        required
                                    >
                                        <option value="">Select type...</option>
                                        {config.eventTypes.map(t => (
                                            <option key={t} value={t}>{t}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Priority</label>
                                    <select
                                        value={form.priority}
                                        onChange={e => setForm(p => ({ ...p, priority: e.target.value }))}
                                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-md text-xs text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                                    >
                                        <option value="Low">Low</option>
                                        <option value="Medium">Medium</option>
                                        <option value="High">High</option>
                                        <option value="Critical">Critical</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Start Date *</label>
                                    <input
                                        type="date"
                                        value={form.startDate}
                                        onChange={e => setForm(p => ({ ...p, startDate: e.target.value }))}
                                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-md text-xs text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-700 mb-1">End Date</label>
                                    <input
                                        type="date"
                                        value={form.endDate}
                                        onChange={e => setForm(p => ({ ...p, endDate: e.target.value }))}
                                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-md text-xs text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Start Time</label>
                                    <input
                                        type="time"
                                        value={form.startTime}
                                        onChange={e => setForm(p => ({ ...p, startTime: e.target.value }))}
                                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-md text-xs text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-700 mb-1">End Time</label>
                                    <input
                                        type="time"
                                        value={form.endTime}
                                        onChange={e => setForm(p => ({ ...p, endTime: e.target.value }))}
                                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-md text-xs text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-700 mb-1">Venue / Location</label>
                                <input
                                    type="text"
                                    value={form.venue}
                                    onChange={e => setForm(p => ({ ...p, venue: e.target.value }))}
                                    placeholder="e.g., Examination Hall B, Main Block"
                                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-md text-xs text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-700 mb-1">Description</label>
                                <textarea
                                    value={form.description}
                                    onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                                    placeholder="Details or guidelines..."
                                    rows={3}
                                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-md text-xs text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none resize-y"
                                />
                            </div>

                            {/* Workflow explanation note */}
                            <div className={`p-2.5 rounded-md border flex items-start gap-2 ${
                                config.autoPublish
                                    ? 'bg-emerald-50/60 border-emerald-200/80 text-emerald-900'
                                    : 'bg-amber-50/60 border-amber-200/80 text-amber-900'
                            }`}>
                                <FaInfoCircle size={12} className="shrink-0 mt-0.5 opacity-80" />
                                <div className="text-[11px] leading-tight">
                                    {config.autoPublish ? (
                                        <span>
                                            <strong>Immediate Publication:</strong> This {config.category.toLowerCase()} event is automatically published to students and faculty upon creation.
                                        </span>
                                    ) : (
                                        <span>
                                            <strong>Dean Approval Required:</strong> This event requires formal review and approval by the Dean before appearing on the university calendar.
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Modal Footer */}
                            <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setShowForm(false)}
                                    disabled={saving}
                                    className="px-3.5 py-1.5 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-md hover:bg-slate-100 transition cursor-pointer"
                                >
                                    Cancel
                                </button>

                                {config.autoPublish ? (
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-md transition shadow-2xs cursor-pointer disabled:opacity-50"
                                    >
                                        {saving ? <FaSpinner size={10} className="animate-spin" /> : <FaSave size={10} />}
                                        <span>{editingId ? 'Update & Publish' : 'Create & Publish'}</span>
                                    </button>
                                ) : (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => handleSave(false)}
                                            disabled={saving}
                                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-md transition cursor-pointer"
                                        >
                                            Save Draft
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleSave(true)}
                                            disabled={saving}
                                            className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-md transition shadow-2xs cursor-pointer disabled:opacity-50"
                                        >
                                            {saving ? <FaSpinner size={10} className="animate-spin" /> : <FaSave size={10} />}
                                            <span>Save & Submit to Dean</span>
                                        </button>
                                    </>
                                )}
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
