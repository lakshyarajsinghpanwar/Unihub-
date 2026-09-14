import React from 'react';
import { DAY_NAMES, isToday, sameDay, getCategoryStyle } from './calendarConstants';

/**
 * CalendarWeekView
 * 7-column layout representing the active week with scheduled events.
 */
export default function CalendarWeekView({
    currentDate = new Date(),
    eventsOnDay,
    onSelectEvent
}) {
    // Determine start of week (Sunday)
    const startOfWeek = new Date(currentDate);
    startOfWeek.setDate(currentDate.getDate() - currentDate.getDay());

    const weekDays = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(startOfWeek);
        d.setDate(d.getDate() + i);
        return d;
    });

    return (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-xs">
            {/* Week Header */}
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/90 text-center divide-x divide-slate-200">
                {weekDays.map((d, i) => {
                    const isTodayDate = isToday(d);
                    return (
                        <div
                            key={i}
                            className={`py-2 px-1 ${isTodayDate ? 'bg-blue-50/60' : ''}`}
                        >
                            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                {DAY_NAMES[i]}
                            </div>
                            <div
                                className={`text-sm font-extrabold mt-0.5 inline-flex items-center justify-center w-6 h-6 rounded-full ${
                                    isTodayDate
                                        ? 'bg-blue-600 text-white shadow-2xs'
                                        : 'text-slate-800'
                                }`}
                            >
                                {d.getDate()}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Week Events Columns */}
            <div className="grid grid-cols-7 divide-x divide-slate-200 min-h-[380px] bg-slate-50/20">
                {weekDays.map((d, i) => {
                    const isTodayDate = isToday(d);
                    const dayEvents = eventsOnDay ? eventsOnDay(d) : [];

                    return (
                        <div
                            key={i}
                            className={`p-2 space-y-1.5 ${isTodayDate ? 'bg-blue-50/15' : ''}`}
                        >
                            {dayEvents.length === 0 ? (
                                <div className="text-center text-slate-300 text-xs py-8 select-none">
                                    —
                                </div>
                            ) : (
                                dayEvents.map((evt) => {
                                    const style = getCategoryStyle(evt.eventCategory);
                                    return (
                                        <div
                                            key={evt._id || evt.title}
                                            onClick={() => onSelectEvent?.(evt)}
                                            className={`p-2 rounded-md border text-left cursor-pointer transition-all shadow-2xs hover:brightness-95 ${
                                                style.bg
                                            } ${style.border} ${style.borderLeft} border-l-[3px]`}
                                        >
                                            <div className={`text-xs font-bold truncate ${style.text}`}>
                                                {evt.title}
                                            </div>
                                            {evt.startTime && (
                                                <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                                                    {evt.startTime}{evt.endTime ? ` – ${evt.endTime}` : ''}
                                                </div>
                                            )}
                                            {evt.venue && (
                                                <div className="text-[10px] text-slate-500 truncate mt-0.5">
                                                    📍 {evt.venue}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
