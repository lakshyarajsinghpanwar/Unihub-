import React, { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBuilding, FaPlus, FaPaperPlane, FaEdit, FaTrash,
    FaSpinner, FaCheckCircle, FaExclamationTriangle, FaClock, FaEye
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import CreateEventModal from '../../components/Calendar/CreateEventModal';
import EventDetailsModal from '../../components/Calendar/EventDetailsModal';
import { getCategoryStyle } from '../../components/Calendar/calendarConstants';

const API = `${API_BASE_URL}/api/calendar`;

const DEPT_EVENT_TYPES = [
    'Workshop', 'Seminar', 'Industrial Visit', 'Guest Lecture', 'Coding Competition',
    'Hackathon', 'Project Review', 'Department Meeting', 'Faculty Meeting',
    'Department Notice', 'Cultural Event', 'Sports Event', 'Alumni Meet', 'Other'
];

function StatusBadge({ status }) {
    let classes = 'bg-slate-100 text-slate-700 border-slate-200';
    if (status === 'Draft') classes = 'bg-slate-100 text-slate-700 border-slate-300';
    else if (status === 'Pending' || status === 'Under Review') classes = 'bg-amber-50 text-amber-800 border-amber-200';
    else if (status === 'Approved' || status === 'Published') classes = 'bg-emerald-50 text-emerald-800 border-emerald-200';
    else if (status === 'Rejected') classes = 'bg-rose-50 text-rose-800 border-rose-200';
    else if (status === 'Changes-Requested' || status === 'Revision Requested') classes = 'bg-orange-50 text-orange-800 border-orange-200';

    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border ${classes}`}>
            {status}
        </span>
    );
}

export default function HODCalendar() {
    const { user } = useAuth();
    const [tab, setTab] = useState('dept');
    const [data, setData] = useState({ myEvents: [], deptPublished: [], semesterPlans: [], academicYears: [] });
    const [loading, setLoading] = useState(true);

    const [selectedYear, setSelectedYear] = useState('2026-2027');
    const [selectedSem, setSelectedSem] = useState('Semester I');

    const [showCreateModal, setShowCreateModal] = useState(false);
    const [editingEvent, setEditingEvent] = useState(null);
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [saving, setSaving] = useState(false);
    const [submittingSem, setSubmittingSem] = useState(false);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API}/events/hod`);
            const d = res.data.data || {};
            setData(d);

            if (d.academicYears && d.academicYears.length > 0) {
                if (!selectedYear || !d.academicYears.some(y => y.label === selectedYear)) {
                    setSelectedYear(d.academicYears[0].label);
                    if (d.academicYears[0].semesters?.length) {
                        setSelectedSem(d.academicYears[0].semesters[0]);
                    }
                }
            }
        } catch (err) {
            toast.error('Failed to load HOD calendar');
        } finally {
            setLoading(false);
        }
    }, [selectedYear]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const currentPlan = data.semesterPlans?.find(
        p => p.academicYearLabel === selectedYear && p.semesterName === selectedSem
    ) || { status: 'Draft', academicYearLabel: selectedYear, semesterName: selectedSem };

    const handleSave = async (formState, attachment) => {
        setSaving(true);
        try {
            const payload = {
                ...formState,
                eventCategory: 'Department',
                department: user?.department,
                academicYear: selectedYear,
                semester: selectedSem,
                targetSemester: formState.targetSemester || user?.assignedSemester || '1'
            };

            if (editingEvent) {
                await axios.put(`${API}/events/${editingEvent._id}`, payload);
                toast.success('Event updated in department plan');
            } else {
                await axios.post(`${API}/events`, payload);
                toast.success('Event added to department calendar draft');
            }
            setShowCreateModal(false);
            setEditingEvent(null);
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Save failed');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this department event?')) return;
        try {
            await axios.delete(`${API}/events/${id}`);
            toast.success('Event deleted');
            fetchData();
        } catch (err) {
            toast.error('Delete failed');
        }
    };

    const handleSubmitCompleteCalendar = async () => {
        if (!window.confirm(`Submit the complete ${user?.department || 'Department'} Academic Calendar for ${selectedYear} • ${selectedSem} to the Dean for review?`)) {
            return;
        }
        setSubmittingSem(true);
        try {
            const res = await axios.post(`${API}/semesters/submit`, {
                academicYear: selectedYear,
                semesterName: selectedSem,
                department: user?.department
            });
            toast.success(res.data.message || 'Academic Calendar submitted for Dean approval!');
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to submit academic calendar');
        } finally {
            setSubmittingSem(false);
        }
    };

    return (
        <div className="w-full max-w-7xl mx-auto space-y-4 pb-16">
            {/* Header */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-md bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                        <FaBuilding size={16} />
                    </div>
                    <div>
                        <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-tight">
                            Department Academic Calendar
                        </h1>
                        <p className="text-xs text-slate-500 font-medium">
                            HOD Portal · {user?.department || 'Department'}
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => {
                        setEditingEvent(null);
                        setShowCreateModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition shadow-2xs cursor-pointer self-start sm:self-auto"
                >
                    <FaPlus size={11} /> Add Event to Draft
                </button>
            </div>

            {/* Workflow Control Banner */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                        <div className="flex items-center gap-1.5">
                            <label className="font-bold text-slate-500 uppercase tracking-wider text-[11px]">
                                Academic Year
                            </label>
                            <select
                                value={selectedYear}
                                onChange={e => setSelectedYear(e.target.value)}
                                className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-md text-slate-800 text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-blue-500 cursor-pointer"
                            >
                                {data.academicYears?.length ? (
                                    data.academicYears.map(y => <option key={y.label} value={y.label}>{y.label}</option>)
                                ) : (
                                    <option value="2026-2027">2026-2027</option>
                                )}
                            </select>
                        </div>

                        <div className="flex items-center gap-1.5">
                            <label className="font-bold text-slate-500 uppercase tracking-wider text-[11px]">
                                Semester
                            </label>
                            <select
                                value={selectedSem}
                                onChange={e => setSelectedSem(e.target.value)}
                                className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-md text-slate-800 text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-blue-500 cursor-pointer"
                            >
                                <option value="Semester I">Semester I</option>
                                <option value="Semester II">Semester II</option>
                            </select>
                        </div>

                        <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
                            <span className="font-bold text-slate-500 uppercase tracking-wider text-[11px]">
                                Plan Status:
                            </span>
                            <StatusBadge status={currentPlan.status} />
                        </div>
                    </div>

                    {/* Workflow Submit Button */}
                    <div>
                        {['Draft', 'Changes-Requested', 'Rejected'].includes(currentPlan.status) && (
                            <button
                                type="button"
                                onClick={handleSubmitCompleteCalendar}
                                disabled={submittingSem}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition shadow-2xs cursor-pointer disabled:opacity-50"
                            >
                                {submittingSem ? <FaSpinner size={10} className="animate-spin" /> : <FaPaperPlane size={11} />}
                                {currentPlan.status === 'Changes-Requested' ? 'Resubmit to Dean' : 'Submit to Dean for Approval'}
                            </button>
                        )}
                        {currentPlan.status === 'Under Review' && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-md">
                                <FaClock size={11} className="text-amber-600" /> Under Review with Dean
                            </span>
                        )}
                        {['Approved', 'Published'].includes(currentPlan.status) && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md">
                                <FaCheckCircle size={11} className="text-emerald-600" /> Approved & Published
                            </span>
                        )}
                    </div>
                </div>

                {/* Revision Notes Alert from Dean */}
                {currentPlan.status === 'Changes-Requested' && currentPlan.changesRequested && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-900 leading-relaxed flex items-start gap-2">
                        <FaExclamationTriangle size={13} className="text-amber-600 shrink-0 mt-0.5" />
                        <div>
                            <strong>Revisions Requested by Dean:</strong> {currentPlan.changesRequested}
                            <div className="text-[11px] text-amber-700 mt-0.5">
                                Please update the scheduled events below and click "Resubmit to Dean".
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Tabs: Draft Events vs Published Schedule */}
            <div className="space-y-3">
                <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5">
                    <button
                        type="button"
                        onClick={() => setTab('dept')}
                        className={`px-3 py-1 text-xs font-bold rounded transition cursor-pointer ${
                            tab === 'dept' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        Draft & Proposed Events ({data.myEvents?.length || 0})
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab('published')}
                        className={`px-3 py-1 text-xs font-bold rounded transition cursor-pointer ${
                            tab === 'published' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        Published Department Schedule ({data.deptPublished?.length || 0})
                    </button>
                </div>

                {/* Events list */}
                {loading ? (
                    <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-slate-500 shadow-xs">
                        <FaSpinner className="animate-spin text-blue-600 text-2xl mx-auto mb-2" />
                        <span className="text-xs font-semibold">Loading department events…</span>
                    </div>
                ) : (
                    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs">
                        {((tab === 'dept' ? data.myEvents : data.deptPublished) || []).length === 0 ? (
                            <div className="p-8 text-center text-slate-400 text-xs">
                                No {tab === 'dept' ? 'draft' : 'published'} events found for this semester.
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {((tab === 'dept' ? data.myEvents : data.deptPublished) || []).map((evt) => {
                                    const style = getCategoryStyle(evt.eventCategory);
                                    return (
                                        <div
                                            key={evt._id}
                                            className={`p-3 rounded-md border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                                style.bg
                                            } ${style.border} ${style.borderLeft} border-l-[3px]`}
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="px-2.5 py-1 rounded bg-white font-mono font-bold text-xs text-slate-800 border border-slate-200 shrink-0 text-center min-w-[70px]">
                                                    {new Date(evt.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="text-xs font-bold text-slate-900 truncate">
                                                        {evt.title}
                                                    </div>
                                                    <div className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">
                                                        <span>{evt.eventType || evt.eventCategory}</span>
                                                        {evt.venue ? ` • 📍 ${evt.venue}` : ''}
                                                        {evt.description ? ` • ${evt.description}` : ''}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                                                <StatusBadge status={evt.approvalStatus || 'Draft'} />

                                                {/* View: Eye icon ONLY */}
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedEvent(evt)}
                                                    title="View Details"
                                                    aria-label="View Details"
                                                    className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 transition cursor-pointer"
                                                >
                                                    <FaEye size={12} />
                                                </button>

                                                {tab === 'dept' && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setEditingEvent(evt);
                                                                setShowCreateModal(true);
                                                            }}
                                                            className="p-1.5 rounded-md text-slate-700 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 transition cursor-pointer"
                                                            title="Edit Event"
                                                        >
                                                            <FaEdit size={11} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(evt._id)}
                                                            className="p-1.5 rounded-md text-rose-600 hover:text-rose-800 bg-white border border-rose-200 hover:bg-rose-50 transition cursor-pointer"
                                                            title="Delete Event"
                                                        >
                                                            <FaTrash size={11} />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Event Details Inspection Modal */}
            {selectedEvent && (
                <EventDetailsModal
                    event={selectedEvent}
                    onClose={() => setSelectedEvent(null)}
                    canEdit={false}
                />
            )}

            {/* Create / Edit Department Event Modal */}
            <CreateEventModal
                isOpen={showCreateModal}
                onClose={() => {
                    setShowCreateModal(false);
                    setEditingEvent(null);
                }}
                onSave={handleSave}
                editingEvent={editingEvent}
                saving={saving}
                userRole="faculty"
                userPosition="HOD"
                userDepartment={user?.department || ''}
                academicYear={selectedYear}
                semester={selectedSem}
                eventCategory="Department"
                availableEventTypes={DEPT_EVENT_TYPES}
            />
        </div>
    );
}
