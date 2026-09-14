import React from 'react';
import { FaMapMarkerAlt, FaCalendarAlt } from 'react-icons/fa';
import { getCategoryStyle } from './calendarConstants';

/**
 * CalendarTimelineView
 * Chronological semester progression timeline.
 */
export default function CalendarTimelineView({
    events = [],
    onSelectEvent
}) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sorted = [...events].sort((a, b) => new Date(a.startDate) - new Date(b.startDate));

    if (sorted.length === 0) {
        return (
            <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-slate-500 shadow-xs">
                <FaCalendarAlt size={28} className="mx-auto text-slate-300 mb-2" />
                <div className="text-sm font-semibold text-slate-700">No events found in timeline</div>
            </div>
        );
    }

    return (
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
            <div className="relative border-l-2 border-slate-200 ml-4 space-y-5 py-2">
                {sorted.map((evt) => {
                    const style = getCategoryStyle(evt.eventCategory);
                    const evtDate = new Date(evt.startDate);
                    const isPast = evtDate < today;

                    return (
                        <div
                            key={evt._id || evt.title}
                            className={`relative pl-6 ${isPast ? 'opacity-70' : ''}`}
                        >
                            {/* Dot on line */}
                            <span
                                className={`absolute -left-[9px] top-1.5 w-4 h-4 rounded-full border-2 border-white ring-2 ring-slate-200 ${
                                    style.dot
                                }`}
                            />

                            <div
                                onClick={() => onSelectEvent?.(evt)}
                                className={`p-3 rounded-md border text-left cursor-pointer transition-all hover:shadow-xs hover:border-slate-300 ${
                                    style.bg
                                } ${style.border} ${style.borderLeft} border-l-[3px]`}
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                                    <span className={`inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${style.pill}`}>
                                        {style.icon} {style.label}
                                    </span>
                                    <span className="text-[11px] font-mono text-slate-500 font-semibold">
                                        {evtDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                        {evt.startTime ? ` · ${evt.startTime}` : ''}
                                    </span>
                                </div>

                                <h4 className="text-xs font-bold text-slate-900 leading-tight">
                                    {evt.title}
                                </h4>

                                {evt.description && (
                                    <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">
                                        {evt.description}
                                    </p>
                                )}

                                {evt.venue && (
                                    <div className="flex items-center gap-1 text-[10px] text-slate-500 mt-1 font-medium">
                                        <FaMapMarkerAlt size={9} className="text-slate-400" />
                                        <span>{evt.venue}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
