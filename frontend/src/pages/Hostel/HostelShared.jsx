import React from 'react';
import API_BASE_URL from '../../config/api.js';
import { FaSync, FaExclamationTriangle, FaEye } from 'react-icons/fa';

export const HOSTEL_API = `${API_BASE_URL}/api/hostel`;

// Semantic status styling for hostel operations
export const STATUS_STYLES = {
    // Resident check-in status
    CheckedIn: {
        bg: 'bg-emerald-50',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
        label: 'Checked In',
        dot: 'bg-emerald-500'
    },
    Allocated: {
        bg: 'bg-blue-50',
        text: 'text-blue-700',
        border: 'border-blue-200',
        label: 'Allocated',
        dot: 'bg-blue-500'
    },
    Out: {
        bg: 'bg-rose-50',
        text: 'text-rose-700',
        border: 'border-rose-200',
        label: 'Out',
        dot: 'bg-rose-500'
    },
    // Complaint statuses
    Pending: {
        bg: 'bg-amber-50',
        text: 'text-amber-700',
        border: 'border-amber-200',
        label: 'Pending',
        dot: 'bg-amber-500'
    },
    'In Review': {
        bg: 'bg-sky-50',
        text: 'text-sky-700',
        border: 'border-sky-200',
        label: 'In Review',
        dot: 'bg-sky-500'
    },
    'In Progress': {
        bg: 'bg-indigo-50',
        text: 'text-indigo-700',
        border: 'border-indigo-200',
        label: 'In Progress',
        dot: 'bg-indigo-500'
    },
    Resolved: {
        bg: 'bg-emerald-50',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
        label: 'Resolved',
        dot: 'bg-emerald-500'
    },
    Rejected: {
        bg: 'bg-rose-50',
        text: 'text-rose-700',
        border: 'border-rose-200',
        label: 'Rejected',
        dot: 'bg-rose-500'
    },
    // Leave statuses
    Approved: {
        bg: 'bg-emerald-50',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
        label: 'Approved',
        dot: 'bg-emerald-500'
    },
    Completed: {
        bg: 'bg-blue-50',
        text: 'text-blue-700',
        border: 'border-blue-200',
        label: 'Completed',
        dot: 'bg-blue-500'
    },
    Cancelled: {
        bg: 'bg-gray-100',
        text: 'text-gray-600',
        border: 'border-gray-200',
        label: 'Cancelled',
        dot: 'bg-gray-400'
    },
    Active: {
        bg: 'bg-emerald-50',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
        label: 'Active',
        dot: 'bg-emerald-500'
    },
    Inactive: {
        bg: 'bg-gray-100',
        text: 'text-gray-600',
        border: 'border-gray-200',
        label: 'Inactive',
        dot: 'bg-gray-400'
    }
};

export const PRIORITY_STYLES = {
    High: {
        bg: 'bg-rose-50',
        text: 'text-rose-700',
        border: 'border-rose-200',
        label: 'High Priority'
    },
    Medium: {
        bg: 'bg-amber-50',
        text: 'text-amber-700',
        border: 'border-amber-200',
        label: 'Medium Priority'
    },
    Low: {
        bg: 'bg-slate-50',
        text: 'text-slate-700',
        border: 'border-slate-200',
        label: 'Low Priority'
    }
};

/**
 * Compact Status Pill Component
 */
export const HostelStatusPill = ({ status }) => {
    const s = STATUS_STYLES[status] || {
        bg: 'bg-gray-100',
        text: 'text-gray-700',
        border: 'border-gray-200',
        label: status || 'Unknown',
        dot: 'bg-gray-400'
    };
    return (
        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold border ${s.bg} ${s.text} ${s.border}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
            {s.label}
        </span>
    );
};

/**
 * Compact Priority Pill Component
 */
export const HostelPriorityPill = ({ priority }) => {
    const p = PRIORITY_STYLES[priority] || {
        bg: 'bg-gray-100',
        text: 'text-gray-700',
        border: 'border-gray-200',
        label: priority || 'Normal'
    };
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${p.bg} ${p.text} ${p.border}`}>
            {p.label}
        </span>
    );
};

/**
 * Compact Page Header
 */
export const HostelPageHeader = ({
    title,
    subtitle,
    section = 'Hostel Management',
    actions = null,
    onRefresh = null,
    refreshing = false
}) => {
    return (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-200">
            <div>
                <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                        {section}
                    </span>
                    <span className="text-[11px] text-gray-400 font-medium">Floor-Scoped</span>
                </div>
                <h1 className="text-xl font-bold text-gray-900 tracking-tight mt-1">
                    {title}
                </h1>
                {subtitle && (
                    <p className="text-xs text-gray-500 mt-0.5">
                        {subtitle}
                    </p>
                )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
                {actions}
                {onRefresh && (
                    <button
                        onClick={onRefresh}
                        disabled={refreshing}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 hover:border-gray-400 transition-colors disabled:opacity-50"
                        title="Refresh live data"
                    >
                        <FaSync className={`text-[11px] ${refreshing ? 'animate-spin text-blue-600' : 'text-gray-500'}`} />
                        <span>Refresh</span>
                    </button>
                )}
            </div>
        </div>
    );
};

/**
 * Compact Summary Strip
 */
export const HostelSummaryStrip = ({ items = [] }) => {
    if (!items.length) return null;
    return (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {items.map((it, idx) => (
                <div
                    key={idx}
                    className={`p-2.5 bg-white rounded-lg border border-gray-200 shadow-2xs ${it.onClick ? 'cursor-pointer hover:border-blue-400 transition-colors' : ''}`}
                    onClick={it.onClick}
                >
                    <div className="flex items-center justify-between text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                        <span>{it.label}</span>
                        {it.icon && <span className="text-gray-400 text-xs">{it.icon}</span>}
                    </div>
                    <div className="flex items-baseline gap-1.5 mt-1">
                        <span className="text-lg font-black text-gray-900">{it.value ?? '—'}</span>
                        {it.sub && <span className="text-[10px] font-normal text-gray-500">{it.sub}</span>}
                    </div>
                    {it.helper && (
                        <div className={`text-[10px] font-semibold mt-0.5 ${it.helperClass || 'text-gray-500'}`}>
                            {it.helper}
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
};

// Form & Input Styles
export const inputCls = "w-full px-3 py-1.5 text-xs bg-white border border-gray-300 rounded-md focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-hidden text-gray-900 placeholder:text-gray-400 transition-colors";
export const selectCls = "w-full px-3 py-1.5 text-xs bg-white border border-gray-300 rounded-md focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-hidden text-gray-900 transition-colors";
export const labelCls = "block text-[11px] font-semibold text-gray-700 mb-1";

// Standard Button Styles
export const btnPrimary = "inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-md shadow-2xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
export const btnSecondary = "inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 rounded-md shadow-2xs transition-colors disabled:opacity-50";
export const btnDanger = "inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 rounded-md shadow-2xs transition-colors disabled:opacity-50";
export const btnGhost = "inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors";

/**
 * Standard View Details button (FaEye icon only)
 */
export const btnActionEye = "p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-md transition-colors inline-flex items-center justify-center";

// Modal Wrappers
export const modalBackdrop = "fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto";
export const modalPanel = "bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-2xl overflow-hidden my-6";

/**
 * Compact Empty State
 */
export const HostelEmptyState = ({ title = 'No records found', message = 'No entries match the current filter or criteria.', icon = null }) => (
    <div className="py-12 px-4 text-center">
        {icon || <FaExclamationTriangle className="mx-auto text-3xl text-gray-300 mb-2" />}
        <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wide">{title}</h3>
        <p className="text-xs text-gray-400 mt-0.5 max-w-sm mx-auto">{message}</p>
    </div>
);

/**
 * Compact Loading State
 */
export const HostelLoadingState = ({ message = 'Loading live data...' }) => (
    <div className="py-12 px-4 flex flex-col items-center justify-center text-gray-400">
        <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-2" />
        <span className="text-xs font-medium text-gray-500">{message}</span>
    </div>
);

/**
 * Compact Error State
 */
export const HostelErrorState = ({ message = 'An error occurred while loading data.', onRetry = null }) => (
    <div className="py-8 px-4 text-center">
        <FaExclamationTriangle className="mx-auto text-2xl text-rose-500 mb-2" />
        <p className="text-xs font-semibold text-rose-700">{message}</p>
        {onRetry && (
            <button
                onClick={onRetry}
                className="mt-2 text-xs font-bold text-blue-600 hover:underline"
            >
                Try Again
            </button>
        )}
    </div>
);

/**
 * Auth config helper hook
 */
export const useAuthConfig = () => {
    const token = localStorage.getItem('token');
    return {
        headers: {
            Authorization: `Bearer ${token}`
        }
    };
};
