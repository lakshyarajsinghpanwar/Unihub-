import React from 'react';
import {
    FaSearch, FaChevronLeft, FaChevronRight, FaPrint, FaDownload,
    FaCalendarAlt, FaCalendarWeek, FaListUl
} from 'react-icons/fa';
import { MdTimeline } from 'react-icons/md';
import { MONTH_NAMES } from './calendarConstants';

/**
 * CalendarToolbar
 * Integrated controls: Search, View switcher (Month/Week/Agenda/Timeline),
 * Month navigation (< Month Year >), Print/Export, and compact Category Filter chips.
 */
export default function CalendarToolbar({
    searchQuery = '',
    onSearchChange,
    viewMode = 'month',
    onViewModeChange,
    currentDate = new Date(),
    onPrev,
    onNext,
    onPrint,
    onExport,
    filterOptions = [],
    activeFilters = [],
    onToggleFilter,
    onSelectAllFilters
}) {
    const year = currentDate.getFullYear();
    const monthName = MONTH_NAMES[currentDate.getMonth()];

    return (
        <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5 shadow-xs">
            {/* Top Toolbar Row: Search, Navigation, Views, Actions */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
                {/* Left: Search input */}
                <div className="relative flex-1 max-w-xs">
                    <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={onSearchChange}
                        placeholder="Search events..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-800 placeholder-slate-400 focus:outline-hidden focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition"
                    />
                </div>

                {/* Center: Month/Year Navigator */}
                <div className="flex items-center justify-center gap-1.5 order-first md:order-none">
                    <button
                        type="button"
                        onClick={onPrev}
                        aria-label="Previous period"
                        className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                    >
                        <FaChevronLeft size={11} />
                    </button>
                    <span className="text-sm font-bold text-slate-800 min-w-[140px] text-center select-none">
                        {monthName} {year}
                    </span>
                    <button
                        type="button"
                        onClick={onNext}
                        aria-label="Next period"
                        className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                    >
                        <FaChevronRight size={11} />
                    </button>
                </div>

                {/* Right: View Switchers and Secondary Actions */}
                <div className="flex items-center gap-2 self-start md:self-auto flex-wrap">
                    {/* View Switcher: Month / Week / Agenda / Timeline */}
                    <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5">
                        <button
                            type="button"
                            onClick={() => onViewModeChange('month')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-all cursor-pointer ${
                                viewMode === 'month'
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                            title="Month View"
                        >
                            <FaCalendarAlt size={10} />
                            <span>Month</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => onViewModeChange('week')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-all cursor-pointer ${
                                viewMode === 'week'
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                            title="Week View"
                        >
                            <FaCalendarWeek size={10} />
                            <span>Week</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => onViewModeChange('agenda')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-all cursor-pointer ${
                                viewMode === 'agenda'
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                            title="Agenda View"
                        >
                            <FaListUl size={10} />
                            <span>Agenda</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => onViewModeChange('timeline')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-all cursor-pointer ${
                                viewMode === 'timeline'
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                            title="Timeline View"
                        >
                            <MdTimeline size={12} />
                            <span>Timeline</span>
                        </button>
                    </div>

                    {/* Secondary Actions: Print & Export */}
                    {onPrint && (
                        <button
                            type="button"
                            onClick={onPrint}
                            title="Print Calendar"
                            aria-label="Print Calendar"
                            className="p-1.5 text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition cursor-pointer"
                        >
                            <FaPrint size={12} />
                        </button>
                    )}

                    {onExport && (
                        <button
                            type="button"
                            onClick={onExport}
                            title="Export Calendar CSV"
                            aria-label="Export Calendar CSV"
                            className="p-1.5 text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition cursor-pointer"
                        >
                            <FaDownload size={12} />
                        </button>
                    )}
                </div>
            </div>

            {/* Bottom Toolbar Row: Compact Filter Chips */}
            {filterOptions.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-slate-100 text-xs">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
                        Events:
                    </span>

                    {/* "All" Toggle */}
                    <button
                        type="button"
                        onClick={onSelectAllFilters}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition cursor-pointer ${
                            activeFilters.length === filterOptions.length
                                ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                    >
                        All
                    </button>

                    {/* Individual category chips */}
                    {filterOptions.map((opt) => {
                        const isActive = activeFilters.includes(opt.key);
                        return (
                            <button
                                key={opt.key}
                                type="button"
                                onClick={() => onToggleFilter(opt.key)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-semibold border transition cursor-pointer whitespace-nowrap ${
                                    isActive
                                        ? 'bg-white text-slate-900 border-slate-300 shadow-2xs'
                                        : 'bg-slate-50/70 text-slate-400 border-slate-200 opacity-60 hover:opacity-100'
                                }`}
                            >
                                <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${
                                        isActive ? '' : 'grayscale'
                                    }`}
                                    style={{ backgroundColor: opt.dotColor || '#3b82f6' }}
                                />
                                <span>{opt.label}</span>
                                {opt.count !== undefined && (
                                    <span className="text-[10px] text-slate-400 font-normal">
                                        ({opt.count})
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
