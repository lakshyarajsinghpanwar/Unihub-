import React from 'react';
import { FaCalendarAlt, FaPlus, FaCheckCircle } from 'react-icons/fa';

/**
 * CalendarHeader
 * Compact, institutional header with horizontal academic period selector,
 * Today button, and optional Create Event action.
 */
export default function CalendarHeader({
    title = 'Academic Calendar',
    subtitle = 'Institutional schedule & event registry',
    academicYears = [],
    selectedYear = '',
    onYearChange,
    selectedSemester = '',
    onSemesterChange,
    isPeriodAutoDetected = false,
    onResetPeriod,
    onToday,
    onCreateEvent,
    canCreateEvent = false
}) {
    // Determine available semesters for the selected academic year
    const activeYearObj = academicYears.find(y => y.label === selectedYear);
    const semesterOptions = activeYearObj?.semesters?.length
        ? activeYearObj.semesters.map(s => (typeof s === 'object' ? (s.name || s.label || String(s)) : String(s)))
        : ['Semester I', 'Semester II'];

    return (
        <div className="bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4 shadow-xs">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                {/* Left: Title and Academic Period Selector */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-md bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shrink-0">
                            <FaCalendarAlt size={16} />
                        </div>
                        <div>
                            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-tight">
                                {title}
                            </h1>
                            <p className="text-xs text-slate-500 font-medium">
                                {subtitle}
                            </p>
                        </div>
                    </div>

                    {/* Compact Horizontal Academic Period Selectors */}
                    <div className="flex flex-wrap items-center gap-2 pt-1 sm:pt-0 sm:border-l sm:border-slate-200 sm:pl-4">
                        <div className="flex items-center gap-1.5">
                            <label htmlFor="cal-acad-year" className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                Year
                            </label>
                            <select
                                id="cal-acad-year"
                                value={selectedYear}
                                onChange={onYearChange}
                                className="px-2.5 py-1 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-md text-slate-800 hover:bg-slate-100 transition focus:outline-hidden focus:ring-1 focus:ring-blue-500 cursor-pointer"
                            >
                                {academicYears.length > 0 ? (
                                    academicYears.map(y => (
                                        <option key={y._id || y.label} value={y.label}>
                                            {y.label}
                                        </option>
                                    ))
                                ) : (
                                    <option value="2026-2027">2026–2027</option>
                                )}
                            </select>
                        </div>

                        <div className="flex items-center gap-1.5">
                            <label htmlFor="cal-acad-sem" className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                Semester
                            </label>
                            <select
                                id="cal-acad-sem"
                                value={selectedSemester}
                                onChange={onSemesterChange}
                                className="px-2.5 py-1 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-md text-slate-800 hover:bg-slate-100 transition focus:outline-hidden focus:ring-1 focus:ring-blue-500 cursor-pointer"
                            >
                                {semesterOptions.map(sem => {
                                    const semName = typeof sem === 'object' ? (sem.name || sem.label || String(sem)) : String(sem);
                                    return (
                                        <option key={semName} value={semName}>
                                            {semName}
                                        </option>
                                    );
                                })}
                            </select>
                        </div>

                        {/* Real Auto-detected State Indicator */}
                        {isPeriodAutoDetected ? (
                            <span 
                                title="System is currently auto-detecting the active academic term"
                                className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200"
                            >
                                <FaCheckCircle size={9} /> Current Term
                            </span>
                        ) : (
                            onResetPeriod && (
                                <button
                                    type="button"
                                    onClick={onResetPeriod}
                                    className="text-[10px] font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                                >
                                    Reset to Current
                                </button>
                            )
                        )}
                    </div>
                </div>

                {/* Right: Actions (Today, Create Event) */}
                <div className="flex items-center gap-2 self-start lg:self-auto shrink-0">
                    <button
                        type="button"
                        onClick={onToday}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 hover:text-slate-900 rounded-md transition cursor-pointer shadow-2xs"
                    >
                        Today
                    </button>

                    {canCreateEvent && (
                        <button
                            type="button"
                            onClick={onCreateEvent}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition shadow-2xs cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-blue-500/50"
                        >
                            <FaPlus size={11} /> Create Event
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
