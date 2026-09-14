import React from 'react';
import { FaClock, FaMapMarkerAlt, FaCalendarCheck } from 'react-icons/fa';
import { isToday, getCategoryStyle, MONTH_NAMES, DAY_NAMES } from './calendarConstants';

/**
 * CalendarAgendaView
 * Information-dense agenda list grouped by date.
 */
export default function CalendarAgendaView({
    events = [],
    currentDate = new Date(),
    onSelectEvent
}) {
    // Filter events for current month onwards or upcoming
    const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const sorted = [...events]
        .filter(e => new Date(e.startDate) >= monthStart)
        .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
        .slice(0, 40);

    if (sorted.length === 0) {
        return (
            <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-slate-500 shadow-xs">
                <FaCalendarCheck size={28} className="mx-auto text-slate-300 mb-2" />
                <div className="text-sm font-semibold text-slate-700">No events scheduled this month</div>
                <p className="text-xs text-slate-400 mt-1">
                    Scheduled university and academic deadlines will appear in this agenda.
                </p>
            </div>
        );
    }

    // Group events by date string
    const grouped = {};
    sorted.forEach((e) => {
        const d = new Date(e.startDate);
        const key = d.toDateString();
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(e);
    });

    return (
        <div className="space-y-3">
            {Object.entries(grouped).map(([dateStr, evts]) => {
                const d = new Date(dateStr);
                const isTodayDate = isToday(d);

                return (
                    <div
                        key={dateStr}
                        className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-xs"
                    >
                        {/* Group Date Header */}
                        <div
                            className={`px-4 py-2 border-b border-slate-200 flex items-center justify-between ${
                                isTodayDate ? 'bg-blue-50/70 text-blue-950' : 'bg-slate-50 text-slate-800'
                            }`}
                        >
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-black uppercase tracking-wider text-slate-500">
                                    {DAY_NAMES[d.getDay()]}
                                </span>
                                <span className="text-base font-extrabold text-slate-900">
                                    {d.getDate()}
                                </span>
                                <span className="text-xs font-semibold text-slate-600">
                                    {MONTH_NAMES[d.getMonth()]} {d.getFullYear()}
                                </span>
                            </div>

                            {isTodayDate && (
                                <span className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-widest bg-blue-600 text-white rounded">
                                    Today
                                </span>
                            )}
                        </div>

                        {/* Events on this day */}
                        <div className="divide-y divide-slate-100 p-2 space-y-1">
                            {evts.map((e) => {
                                const style = getCategoryStyle(e.eventCategory);
                                return (
                                    <div
                                        key={e._id || e.title}
                                        onClick={() => onSelectEvent?.(e)}
                                        className={`p-2.5 rounded-md border text-left cursor-pointer transition-all hover:shadow-xs hover:brightness-98 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                                            style.bg
                                        } ${style.border} ${style.borderLeft} border-l-[3px]`}
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span className={`shrink-0 inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${style.pill}`}>
                                                {style.icon} {style.label}
                                            </span>
                                            <h4 className="text-xs font-bold text-slate-900 truncate">
                                                {e.title}
                                            </h4>
                                        </div>

                                        <div className="flex items-center gap-3 text-[11px] text-slate-500 shrink-0">
                                            {e.startTime && (
                                                <span className="flex items-center gap-1 font-mono">
                                                    <FaClock size={10} className="text-slate-400" />
                                                    {e.startTime}{e.endTime ? ` – ${e.endTime}` : ''}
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
                                );
                            })}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
