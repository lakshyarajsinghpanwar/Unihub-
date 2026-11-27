import React from 'react';
import API_BASE_URL from '../../config/api.js';
import { FaSyncAlt, FaExclamationTriangle, FaInfoCircle, FaCheckCircle, FaTimes } from 'react-icons/fa';

export const IT_API = `${API_BASE_URL}/api/it-admin`;

export const useAuthConfig = () => {
    const token = localStorage.getItem('token');
    return {
        headers: {
            Authorization: `Bearer ${token}`
        }
    };
};

// ── Compact Standard Page Header ─────────────────────────────────────────────
export const ITPageHeader = ({ title, subtitle, rightContent, onRefresh, refreshing }) => (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-200">
        <div>
            <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-gray-900 tracking-tight">{title}</h1>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-100">
                    IT Administrator
                </span>
            </div>
            {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
            {onRefresh && (
                <button
                    onClick={onRefresh}
                    disabled={refreshing}
                    className="p-1.5 rounded-md border border-gray-300 bg-white text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-50"
                    title="Refresh data"
                    aria-label="Refresh data"
                >
                    <FaSyncAlt className={`text-xs ${refreshing ? 'animate-spin text-blue-600' : ''}`} />
                </button>
            )}
            {rightContent}
        </div>
    </div>
);

// ── Summary KPI Strip ────────────────────────────────────────────────────────
export const ITSummaryStrip = ({ items }) => (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {items.map((item, idx) => (
            <div key={idx} className="bg-white p-2.5 rounded-lg border border-gray-200 shadow-2xs">
                <div className="flex items-center justify-between text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                    <span>{item.label}</span>
                    {item.icon && <span className="text-gray-400 text-xs">{item.icon}</span>}
                </div>
                <div className={`text-base font-black mt-0.5 ${item.color || 'text-gray-900'}`}>
                    {item.value ?? '—'}
                </div>
                {item.sub && <div className="text-[10px] text-gray-500 truncate mt-0.5">{item.sub}</div>}
            </div>
        ))}
    </div>
);

// ── Semantic Status & Severity Pills ─────────────────────────────────────────
export const ITStatusPill = ({ status }) => {
    const s = String(status || '').toLowerCase();
    let cls = 'bg-gray-50 text-gray-600 border-gray-200';

    if (s.includes('active') || s.includes('success') || s.includes('connected') || s.includes('completed')) {
        cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
    } else if (s.includes('lock') || s.includes('fail') || s.includes('error') || s.includes('critical') || s.includes('suspend')) {
        cls = 'bg-rose-50 text-rose-700 border-rose-200';
    } else if (s.includes('warn') || s.includes('pending') || s.includes('progress') || s.includes('inact')) {
        cls = 'bg-amber-50 text-amber-700 border-amber-200';
    } else if (s.includes('info') || s.includes('verified')) {
        cls = 'bg-blue-50 text-blue-700 border-blue-200';
    }

    return (
        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border inline-block ${cls}`}>
            {status || 'Unknown'}
        </span>
    );
};

export const ITSeverityPill = ({ severity }) => {
    const sev = String(severity || '').toUpperCase();
    let cls = 'bg-gray-50 text-gray-700 border-gray-200';

    if (sev === 'INFO') {
        cls = 'bg-blue-50 text-blue-700 border-blue-200';
    } else if (sev === 'WARNING') {
        cls = 'bg-amber-50 text-amber-700 border-amber-200';
    } else if (sev === 'ERROR') {
        cls = 'bg-rose-50 text-rose-700 border-rose-200';
    } else if (sev === 'CRITICAL') {
        cls = 'bg-red-600 text-white border-red-700 font-black';
    }

    return (
        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border inline-block uppercase tracking-wider ${cls}`}>
            {sev}
        </span>
    );
};

export const ITRolePill = ({ role, position, adminRole }) => {
    const r = String(role || '').toLowerCase();
    let cls = 'bg-gray-50 text-gray-600 border-gray-200';
    let label = role;

    if (r === 'admin') {
        cls = 'bg-purple-50 text-purple-700 border-purple-200';
        label = adminRole || 'Admin';
    } else if (r === 'faculty') {
        cls = 'bg-blue-50 text-blue-700 border-blue-200';
        label = position || 'Faculty';
    } else if (r === 'staff') {
        cls = 'bg-indigo-50 text-indigo-700 border-indigo-200';
        label = position || 'Staff';
    } else if (r === 'student') {
        cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        label = 'Student';
    }

    return (
        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border inline-block ${cls}`}>
            {label}
        </span>
    );
};

// ── Standard Button Styles ───────────────────────────────────────────────────
export const btnPrimary = 'px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-md shadow-2xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50';
export const btnSecondary = 'px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 text-xs font-semibold rounded-md shadow-2xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50';
export const btnDanger = 'px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-md shadow-2xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50';
export const btnGhost = 'px-2.5 py-1 text-gray-600 hover:text-gray-900 hover:bg-gray-100 text-xs font-medium rounded-md transition-colors';
export const btnActionEye = 'p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors inline-flex items-center justify-center';

// ── Standard Input Styles ────────────────────────────────────────────────────
export const inputCls = 'w-full text-xs bg-white border border-gray-300 rounded-md px-2.5 py-1.5 text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-colors';
export const selectCls = 'w-full text-xs bg-white border border-gray-300 rounded-md px-2.5 py-1.5 text-gray-800 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-colors';
export const labelCls = 'block text-[11px] font-semibold text-gray-700 mb-1';

// ── Standard Modal Styles ────────────────────────────────────────────────────
export const modalBackdrop = 'fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fade-in';
export const modalPanel = 'bg-white rounded-xl shadow-xl border border-gray-200 w-full overflow-hidden flex flex-col max-h-[90vh] transition-all';

// ── Loading, Empty, and Error States ─────────────────────────────────────────
export const ITLoadingState = ({ message = 'Loading system data...' }) => (
    <div className="py-12 flex flex-col items-center justify-center text-center">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-2" />
        <p className="text-xs text-gray-500 font-medium">{message}</p>
    </div>
);

export const ITEmptyState = ({ title = 'No records found', message = 'There are no items matching the selected criteria.', action }) => (
    <div className="py-12 px-4 flex flex-col items-center justify-center text-center">
        <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 mb-2">
            <FaInfoCircle size={18} />
        </div>
        <h3 className="text-xs font-bold text-gray-800">{title}</h3>
        <p className="text-xs text-gray-500 mt-0.5 max-w-sm">{message}</p>
        {action && <div className="mt-3">{action}</div>}
    </div>
);

export const ITErrorState = ({ message = 'Failed to load data.', onRetry }) => (
    <div className="py-8 px-4 flex flex-col items-center justify-center text-center">
        <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center text-rose-500 mb-2">
            <FaExclamationTriangle size={18} />
        </div>
        <h3 className="text-xs font-bold text-rose-800">Operational Error</h3>
        <p className="text-xs text-rose-600 mt-0.5 max-w-sm">{message}</p>
        {onRetry && (
            <button
                onClick={onRetry}
                className="mt-3 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-md transition-colors"
            >
                Retry Request
            </button>
        )}
    </div>
);
