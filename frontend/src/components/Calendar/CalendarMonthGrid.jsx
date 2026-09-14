import React from 'react';
import {
    DAY_NAMES, daysInMonth, firstDayOf, sameDay, isToday, getCategoryStyle
} from './calendarConstants';

/**
 * CalendarMonthGrid
 * High-density, professional monthly calendar grid with light-background event pills,
 * subtle borders, today highlight, and event overflow handling.
 */
export default function CalendarMonthGrid({
    currentDate = new Date(),
    eventsOnDay,
    selectedDay,
    onSelectDay,
    onSelectEvent,
    onDayDoubleClick
}) {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const totalDays = daysInMonth(year, month);
    const startDayOffset = firstDayOf(year, month);

    const cells = [];
    for (let i = 0; i < startDayOffset; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(new Date(year, month, d));

    return (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-xs">
            {/* Day of Week Headers (SUN through SAT) */}
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/90 text-center">
                {DAY_NAMES.map((dayName, idx) => (
                    <div
                        key={dayName}
                        className={`py-2 text-[11px] font-bold uppercase tracking-wider ${
                            idx === 0 || idx === 6 ? 'text-slate-400' : 'text-slate-600'
                        } ${idx < 6 ? 'border-r border-slate-200' : ''}`}
                    >
                        {dayName}
                    </div>
                ))}
            </div>

            {/* Calendar Cells Grid */}
            <div className="grid grid-cols-7 auto-rows-fr divide-y divide-slate-200">
                {cells.map((date, idx) => {
                    if (!date) {
                        return (
                            <div
                                key={`empty-${idx}`}
                                className="min-h-[105px] p-1.5 bg-slate-50/40 border-r border-slate-200 last:border-r-0 select-none"
                            />
                        );
                    }

                    const isTodayDate = isToday(date);
                    const isSelected = selectedDay && sameDay(date, selectedDay);
                    const dayEvents = eventsOnDay ? eventsOnDay(date) : [];
                    const maxVisible = 3;
                    const visibleEvents = dayEvents.slice(0, maxVisible);
                    const overflowCount = dayEvents.length - maxVisible;
                    const colIndex = idx % 7;

                    return (
                        <div
                            key={date.toISOString()}
                            onClick={() => onSelectDay?.(date)}
                            onDoubleClick={() => onDayDoubleClick?.(date)}
                            className={`min-h-[105px] p-1.5 transition-colors border-r border-slate-200 last:border-r-0 flex flex-col justify-between ${
                                isTodayDate
                                    ? 'bg-blue-50/30'
                                    : isSelected
                                    ? 'bg-blue-50/20'
                                    : 'hover:bg-slate-50/60 bg-white'
                            }`}
                        >
                            {/* Top Date Number & Today Pill */}
                            <div className="flex items-center justify-between mb-1">
                                <span
                                    className={`inline-flex items-center justify-center text-xs font-bold w-6 h-6 rounded-full transition-all ${
                                        isTodayDate
                                            ? 'bg-blue-600 text-white shadow-2xs'
                                            : isSelected
                                            ? 'bg-slate-800 text-white'
                                            : 'text-slate-700'
                                    }`}
                                >
                                    {date.getDate()}
                                </span>

                                {isTodayDate && (
                                    <span className="text-[9px] font-black uppercase tracking-wider text-blue-700 px-1 py-0.2 rounded bg-blue-100/70">
                                        Today
                                    </span>
                                )}
                            </div>

                            {/* Event Pills List */}
                            <div className="space-y-1 flex-1 overflow-hidden">
                                {visibleEvents.map((evt) => {
                                    const style = getCategoryStyle(evt.eventCategory);
                                    return (
                                        <div
                                            key={evt._id || evt.title}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onSelectEvent?.(evt);
                                            }}
                                            title={`${evt.title} (${style.label})${evt.venue ? ` • ${evt.venue}` : ''}`}
                                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold truncate border cursor-pointer transition-all shadow-2xs hover:brightness-95 ${
                                                style.bg
                                            } ${style.border} ${style.borderLeft} border-l-[3px] ${style.text}`}
                                        >
                                            <div className="truncate leading-tight">
                                                {evt.title}
                                            </div>
                                        </div>
                                    );
                                })}

                                {overflowCount > 0 && (
                                    <div
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onSelectDay?.(date);
                                        }}
                                        className="text-[10px] font-bold text-slate-500 hover:text-blue-600 hover:underline px-1 cursor-pointer select-none"
                                    >
                                        +{overflowCount} more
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
