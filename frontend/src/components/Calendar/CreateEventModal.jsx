import React, { useState, useEffect, useRef } from 'react';
import { FaTimes, FaSpinner, FaInfoCircle, FaPaperclip } from 'react-icons/fa';

// Stable empty-array defaults so effect dependency checks don't see a new
// reference on every render (prevents infinite form-reset loops when the
// modal is mounted with no subject/semester/division options).
const EMPTY_SUBJECT_OPTIONS = [];
const EMPTY_SEMESTER_OPTIONS = [];
const EMPTY_DIVISION_OPTIONS = [];
const EMPTY_EVENT_TYPES = [];

/**
 * CreateEventModal
 * Compact, professional 2-column modal with inline validation, conditional fields,
 * and accurate approval/publishing status messaging.
 */
export default function CreateEventModal({
    isOpen,
    onClose,
    onSave,
    editingEvent = null,
    saving = false,
    userRole = 'faculty',
    userPosition = 'Assistant Professor',
    userDepartment = '',
    academicYear = '2026-2027',
    semester = 'Semester I',
    subjectOptions = EMPTY_SUBJECT_OPTIONS,
    semesterOptions = EMPTY_SEMESTER_OPTIONS,
    divisionOptions = EMPTY_DIVISION_OPTIONS,
    eventCategory = 'Faculty',
    availableEventTypes = EMPTY_EVENT_TYPES
}) {
    const fileInputRef = useRef(null);

    const [form, setForm] = useState({
        title: '',
        description: '',
        eventType: '',
        subjectName: '',
        targetSemester: '',
        division: '',
        startDate: '',
        endDate: '',
        startTime: '',
        endTime: '',
        venue: '',
        priority: 'Medium'
    });

    const [attachment, setAttachment] = useState(null);
    const [errors, setErrors] = useState({});

    // Populate form when editing or opening
    useEffect(() => {
        if (editingEvent) {
            setForm({
                title: editingEvent.title || '',
                description: editingEvent.description || '',
                eventType: editingEvent.eventType || '',
                subjectName: editingEvent.subjectName || '',
                targetSemester: editingEvent.targetSemester ? String(editingEvent.targetSemester) : '',
                division: editingEvent.division || '',
                startDate: editingEvent.startDate ? editingEvent.startDate.split('T')[0] : '',
                endDate: editingEvent.endDate ? editingEvent.endDate.split('T')[0] : '',
                startTime: editingEvent.startTime || '',
                endTime: editingEvent.endTime || '',
                venue: editingEvent.venue || '',
                priority: editingEvent.priority || 'Medium'
            });
            setAttachment(null);
        } else {
            const todayStr = new Date().toISOString().split('T')[0];
            setForm({
                title: '',
                description: '',
                eventType: availableEventTypes[0] || '',
                subjectName: subjectOptions[0] || '',
                targetSemester: semesterOptions[0] ? String(semesterOptions[0]) : '',
                division: divisionOptions[0] ? String(divisionOptions[0]) : '',
                startDate: todayStr,
                endDate: todayStr,
                startTime: '',
                endTime: '',
                venue: '',
                priority: 'Medium'
            });
            setAttachment(null);
        }
        setErrors({});
    }, [editingEvent, isOpen, availableEventTypes, subjectOptions, semesterOptions, divisionOptions]);

    // Keyboard ESC listener
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') onClose?.();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    if (!isOpen) return null;

    // Determine conditional applicability of fields
    const typesRequiringSubject = [
        'Assignment Deadline', 'Internal Test', 'Quiz', 'Practical Session',
        'Viva Schedule', 'Presentation Date', 'Lab Submission Deadline',
        'Project Review', 'Manual Submission Deadline'
    ];
    const isSubjectApplicable = subjectOptions.length > 0 && (
        !form.eventType || typesRequiringSubject.includes(form.eventType)
    );

    const isAcademicScopeApplicable = eventCategory === 'Faculty' || eventCategory === 'Department';

    // Determine accurate workflow status message
    const autoPublishCategories = ['Faculty', 'Placement', 'Hostel', 'Transport', 'Library', 'Finance'];
    const isAutoPublished = autoPublishCategories.includes(eventCategory);

    // Validation
    const validate = () => {
        const errs = {};
        if (!form.title.trim()) {
            errs.title = 'Event title is required.';
        }
        if (!form.startDate) {
            errs.startDate = 'Start date is required.';
        }
        if (form.startDate && form.endDate && form.startDate > form.endDate) {
            errs.endDate = 'End date cannot be earlier than start date.';
        }
        if (form.startDate && form.endDate && form.startDate === form.endDate && form.startTime && form.endTime) {
            if (form.startTime >= form.endTime) {
                errs.endTime = 'End time must be after start time.';
            }
        }
        setErrors(errs);
        return Object.keys(errs).length === 0;
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!validate()) return;
        onSave?.(form, attachment);
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
        >
            <div
                className="bg-white w-full max-w-xl rounded-xl shadow-xl border border-slate-200 flex flex-col overflow-hidden my-auto max-h-[92vh]"
                onClick={(e) => e.stopPropagation()}
            >
                {/* ── Modal Header ── */}
                <div className="p-4 border-b border-slate-100 flex items-start justify-between bg-slate-50/80 shrink-0">
                    <div>
                        <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                            {editingEvent ? 'Edit Academic Event' : 'Create Academic Event'}
                        </h2>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                            Create an event for {userDepartment ? `${userDepartment} · ` : ''}{academicYear} ({semester})
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close modal"
                        className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
                    >
                        <FaTimes size={14} />
                    </button>
                </div>

                {/* ── Modal Body / Form ── */}
                <form onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
                    {/* SECTION 1: BASIC INFORMATION */}
                    <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                            Basic Information
                        </span>

                        <div className="space-y-2.5">
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                    Event Title <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={form.title}
                                    onChange={(e) => {
                                        setForm({ ...form, title: e.target.value });
                                        if (errors.title) setErrors({ ...errors, title: '' });
                                    }}
                                    placeholder="e.g. Unit Test 1, Assignment Submission, Guest Lecture"
                                    className={`w-full px-3 py-1.5 bg-slate-50 border rounded-md text-slate-800 placeholder-slate-400 text-xs focus:bg-white focus:outline-hidden focus:ring-1 transition ${
                                        errors.title ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200 focus:ring-blue-500'
                                    }`}
                                />
                                {errors.title && (
                                    <p className="text-[10px] text-rose-600 font-medium mt-0.5">
                                        {errors.title}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                    Description
                                </label>
                                <textarea
                                    value={form.description}
                                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                                    placeholder="Add optional agenda, instructions, or notes for participants..."
                                    rows={2}
                                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 placeholder-slate-400 text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500 transition resize-y"
                                />
                            </div>
                        </div>
                    </div>

                    {/* SECTION 2: EVENT DETAILS (2-Columns) */}
                    <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                            Event Details
                        </span>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {/* Event Type */}
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                    Event Type
                                </label>
                                <select
                                    value={form.eventType}
                                    onChange={(e) => setForm({ ...form, eventType: e.target.value })}
                                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500 cursor-pointer"
                                >
                                    {availableEventTypes.length > 0 ? (
                                        availableEventTypes.map((t) => (
                                            <option key={t} value={t}>
                                                {t}
                                            </option>
                                        ))
                                    ) : (
                                        <option value="Academic Activity">Academic Activity</option>
                                    )}
                                </select>
                            </div>

                            {/* Subject (Conditional) */}
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                    Subject {isSubjectApplicable ? '' : <span className="text-slate-400 font-normal">(Optional)</span>}
                                </label>
                                <select
                                    value={form.subjectName}
                                    disabled={!isSubjectApplicable && subjectOptions.length === 0}
                                    onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
                                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500 cursor-pointer disabled:opacity-50"
                                >
                                    <option value="">General / None</option>
                                    {subjectOptions.map((s) => (
                                        <option key={s} value={s}>
                                            {s}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* SECTION 3: ACADEMIC SCOPE (Conditional) */}
                    {isAcademicScopeApplicable && (
                        <div>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                                Academic Scope
                            </span>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                        Semester
                                    </label>
                                    <select
                                        value={form.targetSemester}
                                        onChange={(e) => setForm({ ...form, targetSemester: e.target.value })}
                                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500 cursor-pointer"
                                    >
                                        <option value="">All Semesters</option>
                                        {semesterOptions.map((s) => (
                                            <option key={s} value={String(s)}>
                                                Semester {s}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                        Division
                                    </label>
                                    <select
                                        value={form.division}
                                        onChange={(e) => setForm({ ...form, division: e.target.value })}
                                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500 cursor-pointer"
                                    >
                                        <option value="">All Divisions</option>
                                        {divisionOptions.map((d) => (
                                            <option key={d} value={d}>
                                                Division {d}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* SECTION 4: SCHEDULE (Dates & Times) */}
                    <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                            Schedule
                        </span>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                    Start Date <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="date"
                                    value={form.startDate}
                                    onChange={(e) => {
                                        setForm({ ...form, startDate: e.target.value });
                                        if (errors.startDate) setErrors({ ...errors, startDate: '' });
                                    }}
                                    className={`w-full px-2.5 py-1.5 bg-slate-50 border rounded-md text-slate-800 text-xs focus:bg-white focus:outline-hidden focus:ring-1 transition ${
                                        errors.startDate ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200 focus:ring-blue-500'
                                    }`}
                                />
                                {errors.startDate && (
                                    <p className="text-[10px] text-rose-600 font-medium mt-0.5">
                                        {errors.startDate}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                    End Date
                                </label>
                                <input
                                    type="date"
                                    value={form.endDate}
                                    onChange={(e) => {
                                        setForm({ ...form, endDate: e.target.value });
                                        if (errors.endDate) setErrors({ ...errors, endDate: '' });
                                    }}
                                    className={`w-full px-2.5 py-1.5 bg-slate-50 border rounded-md text-slate-800 text-xs focus:bg-white focus:outline-hidden focus:ring-1 transition ${
                                        errors.endDate ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200 focus:ring-blue-500'
                                    }`}
                                />
                                {errors.endDate && (
                                    <p className="text-[10px] text-rose-600 font-medium mt-0.5">
                                        {errors.endDate}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                    Start Time
                                </label>
                                <input
                                    type="time"
                                    value={form.startTime}
                                    onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                    End Time
                                </label>
                                <input
                                    type="time"
                                    value={form.endTime}
                                    onChange={(e) => {
                                        setForm({ ...form, endTime: e.target.value });
                                        if (errors.endTime) setErrors({ ...errors, endTime: '' });
                                    }}
                                    className={`w-full px-2.5 py-1.5 bg-slate-50 border rounded-md text-slate-800 text-xs focus:bg-white focus:outline-hidden focus:ring-1 transition ${
                                        errors.endTime ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200 focus:ring-blue-500'
                                    }`}
                                />
                                {errors.endTime && (
                                    <p className="text-[10px] text-rose-600 font-medium mt-0.5">
                                        {errors.endTime}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* SECTION 5: LOCATION, PRIORITY & ATTACHMENT */}
                    <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                            Location & Attachment
                        </span>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2.5">
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                    Venue / Room
                                </label>
                                <input
                                    type="text"
                                    value={form.venue}
                                    onChange={(e) => setForm({ ...form, venue: e.target.value })}
                                    placeholder="e.g. Audi-1, Lab L-101, Online"
                                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                    Priority
                                </label>
                                <select
                                    value={form.priority}
                                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-800 text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500 cursor-pointer"
                                >
                                    <option value="Low">Low Priority</option>
                                    <option value="Medium">Medium Priority</option>
                                    <option value="High">High Priority</option>
                                    <option value="Critical">Critical</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Attachment (PDF, Image, Notice)
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={(e) => setAttachment(e.target.files[0] || null)}
                                    className="text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                                />
                                {attachment && (
                                    <span className="text-[11px] text-slate-600 font-medium truncate max-w-[150px]">
                                        {attachment.name}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Accurate Workflow Status Explanation */}
                    <div className={`p-2.5 rounded-md border flex items-start gap-2 ${
                        isAutoPublished
                            ? 'bg-emerald-50/60 border-emerald-200/80 text-emerald-900'
                            : 'bg-amber-50/60 border-amber-200/80 text-amber-900'
                    }`}>
                        <FaInfoCircle size={12} className="shrink-0 mt-0.5 opacity-80" />
                        <div className="text-[11px] leading-tight">
                            {isAutoPublished ? (
                                <span>
                                    <strong>Immediate Publication:</strong> This {eventCategory.toLowerCase()} event is automatically published to authorized students and faculty upon creation.
                                </span>
                            ) : (
                                <span>
                                    <strong>Dean Approval Workflow:</strong> This event will be saved to your department calendar draft and submitted to the Dean for formal review and approval.
                                </span>
                            )}
                        </div>
                    </div>

                    {/* ── Footer ── */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="px-3.5 py-1.5 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-md hover:bg-slate-100 transition cursor-pointer"
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={saving}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-md transition shadow-2xs cursor-pointer disabled:opacity-50"
                        >
                            {saving && <FaSpinner size={10} className="animate-spin" />}
                            {editingEvent ? 'Update Event' : 'Create Event'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
