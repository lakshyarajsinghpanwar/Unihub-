import React, { useEffect } from 'react';
import {
    FaTimes, FaCalendarAlt, FaClock, FaMapMarkerAlt,
    FaBookOpen, FaLayerGroup, FaGraduationCap, FaUserTie,
    FaPaperclip, FaEdit, FaTrash
} from 'react-icons/fa';
import { getCategoryStyle } from './calendarConstants';

/**
 * EventDetailsModal
 * Compact, professional modal displaying full academic event metadata without exposing internal IDs.
 * Supports Edit/Delete actions if authorized.
 */
export default function EventDetailsModal({
    event,
    onClose,
    onEdit,
    onDelete,
    canEdit = false
}) {
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') onClose?.();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    if (!event) return null;

    const style = getCategoryStyle(event.eventCategory);

    // Format dates cleanly
    const sDate = event.startDate
        ? new Date(event.startDate).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric'
          })
        : '';
    const eDate = event.endDate
        ? new Date(event.endDate).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric'
          })
        : '';

    const dateDisplay = eDate && eDate !== sDate ? `${sDate} – ${eDate}` : sDate;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-details-title"
        >
            <div
                className={`bg-white w-full max-w-lg rounded-xl shadow-xl border border-slate-200 flex flex-col overflow-hidden border-t-4 ${style.borderLeft.replace('border-l-', 'border-t-')}`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* ── Header ── */}
                <div className="p-4 border-b border-slate-100 flex items-start justify-between bg-slate-50/80">
                    <div className="flex items-start gap-2.5">
                        <div className={`p-2 rounded-lg border shrink-0 mt-0.5 ${style.pill}`}>
                            {style.icon}
                        </div>
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <span className={`inline-flex items-center text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${style.pill}`}>
                                    {event.eventCategory || 'Academic'}
                                </span>
                                {event.eventType && (
                                    <span className="text-[11px] font-semibold text-slate-500">
                                        • {event.eventType}
                                    </span>
                                )}
                            </div>
                            <h3 id="event-details-title" className="text-base font-bold text-slate-900 leading-tight">
                                {event.title}
                            </h3>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close event details"
                        className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
                    >
                        <FaTimes size={14} />
                    </button>
                </div>

                {/* ── Body ── */}
                <div className="p-5 space-y-4 text-xs">
                    {/* Description if present */}
                    {event.description && (
                        <div className="p-3 bg-slate-50/90 rounded-lg border border-slate-200/80 text-slate-700 leading-relaxed font-medium">
                            {event.description}
                        </div>
                    )}

                    {/* Metadata Grid */}
                    <div className="grid grid-cols-2 gap-2.5">
                        {/* Date */}
                        <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/80">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                                Date
                            </span>
                            <div className="flex items-center gap-1.5 font-bold text-slate-800">
                                <FaCalendarAlt size={11} className="text-slate-400 shrink-0" />
                                <span>{dateDisplay || 'Date TBA'}</span>
                            </div>
                        </div>

                        {/* Timing */}
                        <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/80">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                                Time
                            </span>
                            <div className="flex items-center gap-1.5 font-bold text-slate-800">
                                <FaClock size={11} className="text-slate-400 shrink-0" />
                                <span>
                                    {event.startTime ? `${event.startTime}${event.endTime ? ` – ${event.endTime}` : ''}` : 'All Day / Scheduled'}
                                </span>
                            </div>
                        </div>

                        {/* Venue / Location */}
                        <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/80">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                                Venue
                            </span>
                            <div className="flex items-center gap-1.5 font-bold text-slate-800 truncate">
                                <FaMapMarkerAlt size={11} className="text-slate-400 shrink-0" />
                                <span className="truncate">{event.venue || 'Campus Main / Virtual'}</span>
                            </div>
                        </div>

                        {/* Priority */}
                        <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/80">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                                Priority
                            </span>
                            <div className="font-bold text-slate-800">
                                {event.priority || 'Medium'}
                            </div>
                        </div>

                        {/* Subject (if applicable) */}
                        {event.subjectName && (
                            <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/80">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                                    Subject
                                </span>
                                <div className="flex items-center gap-1.5 font-bold text-slate-800 truncate">
                                    <FaBookOpen size={11} className="text-slate-400 shrink-0" />
                                    <span className="truncate">{event.subjectName}</span>
                                </div>
                            </div>
                        )}

                        {/* Academic Scope (Semester / Division) */}
                        {(event.targetSemester || event.semester || event.division) && (
                            <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/80">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                                    Academic Scope
                                </span>
                                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                                    <FaGraduationCap size={12} className="text-slate-400 shrink-0" />
                                    <span>
                                        {event.targetSemester ? `Sem ${event.targetSemester}` : (event.semester || 'All')}
                                        {event.division ? ` · Div ${event.division}` : ''}
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* Creator Info */}
                        {event.creatorName && (
                            <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/80 col-span-2">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                                    Organized By
                                </span>
                                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                                    <FaUserTie size={11} className="text-slate-400 shrink-0" />
                                    <span>{event.creatorName}</span>
                                    {event.creatorPosition && (
                                        <span className="text-slate-500 font-normal">({event.creatorPosition})</span>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Attachment Link if present */}
                        {event.attachmentUrl && (
                            <div className="col-span-2 p-2.5 bg-blue-50/40 rounded-lg border border-blue-100 flex items-center justify-between">
                                <span className="flex items-center gap-1.5 font-bold text-blue-800">
                                    <FaPaperclip size={11} /> Event Attachment Available
                                </span>
                                <a
                                    href={event.attachmentUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-2.5 py-1 text-[11px] font-bold bg-white text-blue-600 border border-blue-200 rounded hover:bg-blue-50 transition"
                                >
                                    View File
                                </a>
                            </div>
                        )}
                    </div>
                </div>

                {/* ── Footer ── */}
                <div className="p-3.5 bg-slate-50/90 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        {canEdit && onEdit && (
                            <button
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onEdit(event);
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition cursor-pointer"
                            >
                                <FaEdit size={11} /> Edit
                            </button>
                        )}

                        {canEdit && onDelete && (
                            <button
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onDelete(event._id);
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition cursor-pointer"
                            >
                                <FaTrash size={10} /> Delete
                            </button>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-1.5 bg-white border border-slate-300 text-slate-700 text-xs font-bold rounded-lg hover:bg-slate-100 transition cursor-pointer shadow-2xs"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}
