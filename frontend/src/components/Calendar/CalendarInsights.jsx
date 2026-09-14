import React from 'react';
import { FaGraduationCap, FaUmbrellaBeach, FaCalendarCheck } from 'react-icons/fa';
import { daysUntil, getCategoryStyle } from './calendarConstants';

/**
 * CalendarInsights
 * Compact, unified panel containing concise countdown indicators and upcoming events list.
 */
export default function CalendarInsights({
    nextExam,
    nextHoliday,
    upcomingEvents = [],
    onSelectEvent
}) {
    const examDays = nextExam ? daysUntil(nextExam.startDate) : null;
    const holidayDays = nextHoliday ? daysUntil(nextHoliday.startDate) : null;

    return (
        <div className="space-y-3">
            {/* ── Concise Countdown Block ── */}
            {(nextExam || nextHoliday) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                    {/* Next Examination */}
                    {nextExam && (
                        <div
                            onClick={() => onSelectEvent?.(nextExam)}
                            className="p-3 bg-white border border-rose-200/80 rounded-lg hover:shadow-xs transition cursor-pointer"
                        >
                            <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-rose-800 uppercase tracking-wider mb-1">
                                <span className="flex items-center gap-1">
                                    <FaGraduationCap size={11} className="text-rose-600" />
                                    Next Examination
                                </span>
                                {examDays !== null && (
                                    <span className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-900 font-extrabold text-[10px]">
                                        {examDays === 0 ? 'Today' : `${examDays}d`}
                                    </span>
                                )}
                            </div>
                            <div className="text-xs font-bold text-slate-900 truncate" title={nextExam.title}>
                                {nextExam.title}
                            </div>
                            <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                                {new Date(nextExam.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                {nextExam.venue ? ` · ${nextExam.venue}` : ''}
                            </div>
                        </div>
                    )}

                    {/* Next Holiday */}
                    {nextHoliday && (
                        <div
                            onClick={() => onSelectEvent?.(nextHoliday)}
                            className="p-3 bg-white border border-amber-200/80 rounded-lg hover:shadow-xs transition cursor-pointer"
                        >
                            <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-amber-800 uppercase tracking-wider mb-1">
                                <span className="flex items-center gap-1">
                                    <FaUmbrellaBeach size={11} className="text-amber-600" />
                                    Next Holiday
                                </span>
                                {holidayDays !== null && (
                                    <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 font-extrabold text-[10px]">
                                        {holidayDays === 0 ? 'Today' : `${holidayDays}d`}
                                    </span>
                                )}
                            </div>
                            <div className="text-xs font-bold text-slate-900 truncate" title={nextHoliday.title}>
                                {nextHoliday.title}
                            </div>
                            <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                                {new Date(nextHoliday.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* ── Upcoming Scheduled Events List ── */}
            <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-xs">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                        <FaCalendarCheck size={11} className="text-blue-600" />
                        Upcoming Events
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">
                        {upcomingEvents.length}
                    </span>
                </div>

                {upcomingEvents.length === 0 ? (
                    <div className="text-center text-slate-400 text-xs py-5">
                        No upcoming events scheduled.
                    </div>
                ) : (
                    <div className="space-y-1.5">
                        {upcomingEvents.map((evt) => {
                            const style = getCategoryStyle(evt.eventCategory);
                            const d = new Date(evt.startDate);

                            return (
                                <div
                                    key={evt._id || evt.title}
                                    onClick={() => onSelectEvent?.(evt)}
                                    className="p-2 rounded-md hover:bg-slate-50 border border-transparent hover:border-slate-200 transition cursor-pointer flex items-start gap-2.5 group"
                                >
                                    {/* Date badge */}
                                    <div className="shrink-0 w-9 text-center bg-slate-100 group-hover:bg-blue-50 group-hover:text-blue-700 rounded p-1 transition-colors">
                                        <div className="text-[9px] font-bold uppercase text-slate-500 group-hover:text-blue-600">
                                            {d.toLocaleDateString('en-IN', { month: 'short' })}
                                        </div>
                                        <div className="text-xs font-extrabold text-slate-800 group-hover:text-blue-700">
                                            {d.getDate()}
                                        </div>
                                    </div>

                                    {/* Event text */}
                                    <div className="flex-1 min-w-0">
                                        <div className="text-xs font-bold text-slate-800 truncate group-hover:text-blue-600 transition-colors">
                                            {evt.title}
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-0.5">
                                            <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                                            <span className="truncate">{style.label}</span>
                                            {evt.venue && <span className="truncate">· 📍 {evt.venue}</span>}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
