import { useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';

export const LIBRARY_API = `${API_BASE_URL}/api/library`;

export const COPY_STATUSES = ['Available', 'Issued', 'Reserved', 'Damaged', 'Lost', 'Retired'];
export const BOOK_STATUSES = ['Active', 'Inactive', 'Retired'];
export const RESERVATION_STATUSES = ['Pending', 'Approved', 'Issued', 'Cancelled', 'Expired', 'Rejected'];
export const FINE_STATUSES = ['Outstanding', 'Paid', 'Waived'];
export const MEMBER_STATUSES = ['Active', 'Inactive', 'Suspended'];

export const STATUS_STYLES = {
    Available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Issued: 'bg-sky-50 text-sky-700 border-sky-200',
    Reserved: 'bg-violet-50 text-violet-700 border-violet-200',
    Damaged: 'bg-amber-50 text-amber-700 border-amber-200',
    Lost: 'bg-rose-50 text-rose-700 border-rose-200',
    Retired: 'bg-gray-100 text-gray-600 border-gray-200',
    Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Inactive: 'bg-gray-100 text-gray-600 border-gray-200',
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    Approved: 'bg-sky-50 text-sky-700 border-sky-200',
    Cancelled: 'bg-gray-100 text-gray-600 border-gray-200',
    Expired: 'bg-rose-50 text-rose-700 border-rose-200',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    Outstanding: 'bg-amber-50 text-amber-700 border-amber-200',
    Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Waived: 'bg-blue-50 text-blue-700 border-blue-200',
    Good: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Suspended: 'bg-rose-50 text-rose-700 border-rose-200',
    Overdue: 'bg-rose-50 text-rose-700 border-rose-200'
};

export const StatusPill = ({ status, unknown = '—' }) => {
    const cls = STATUS_STYLES[status] || 'bg-gray-100 text-gray-600 border-gray-200';
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${cls}`}>
            {status || unknown}
        </span>
    );
};

export const formatDate = (value) => {
    if (!value) return '—';
    const d = new Date(value);
    if (isNaN(d)) return '—';
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const toDateInput = (value) => {
    if (!value) return '';
    const d = new Date(value);
    if (isNaN(d)) return '';
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

// Auth config shared across library pages
export const useAuthConfig = () => {
    const token = localStorage.getItem('token');
    return useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);
};

export const api = async (config, path, options = {}) => {
    const res = await fetch(`${LIBRARY_API}${path}`, {
        method: options.method || 'GET',
        headers: { 'Content-Type': 'application/json', ...config.headers },
        body: options.body ? JSON.stringify(options.body) : undefined
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.message || `Request failed (${res.status})`);
    return json;
};

export const LibraryHeader = ({ title, subtitle, action }) => (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-200">
        <div>
            <h1 className="text-xl font-bold text-gray-900 tracking-tight">{title}</h1>
            {subtitle && <p className="text-gray-500 text-xs mt-0.5">{subtitle}</p>}
        </div>
        {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
);

export const LibraryMetricStrip = ({ items = [] }) => {
    const count = items.length;
    const gridCols = count <= 2 ? 'grid-cols-2' : count === 3 ? 'grid-cols-3' : count === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6';

    return (
        <div className="bg-white border border-gray-200/90 rounded-xl p-3 shadow-2xs">
            <div className={`grid ${gridCols} gap-3 divide-y sm:divide-y-0 sm:divide-x divide-gray-100`}>
                {items.map((item, idx) => (
                    <div key={idx} className={`flex flex-col ${idx > 0 ? 'sm:pl-3 pt-2 sm:pt-0' : ''}`}>
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                            {item.label}
                        </span>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                            <span className={`text-lg font-bold tracking-tight ${item.color || 'text-gray-900'}`}>
                                {item.value ?? 0}
                            </span>
                            {item.subtext && (
                                <span className="text-[10px] text-gray-400 font-medium">
                                    {item.subtext}
                                </span>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export const StatCard = ({ label, value, icon, tone = 'bg-blue-50 text-blue-700' }) => (
    <div className="bg-white border border-gray-200/90 rounded-xl p-3 flex items-center gap-3 shadow-2xs">
        {icon && (
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-sm ${tone}`}>
                {icon}
            </div>
        )}
        <div className="min-w-0">
            <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider truncate">
                {label}
            </span>
            <span className="text-lg font-bold text-gray-900 tracking-tight">
                {value ?? 0}
            </span>
        </div>
    </div>
);

export const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-1.5 text-xs text-gray-900 bg-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-colors shadow-2xs';
export const labelCls = 'block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1';
export const btnPrimary = 'inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const btnGhost = 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-gray-300 rounded-lg text-gray-700 bg-white hover:bg-gray-50 transition-colors shadow-2xs cursor-pointer disabled:opacity-50';
export const btnDanger = 'inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50';
export const btnSuccess = 'inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50';
export const btnIcon = 'inline-flex items-center justify-center w-7 h-7 rounded-lg border border-gray-300 text-gray-600 hover:text-blue-600 hover:border-blue-300 hover:bg-blue-50/60 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs';
export const btnIconDanger = 'inline-flex items-center justify-center w-7 h-7 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-40 shadow-2xs';
export const btnIconSuccess = 'inline-flex items-center justify-center w-7 h-7 rounded-lg border border-emerald-200 text-emerald-600 hover:bg-emerald-50 transition-colors cursor-pointer disabled:opacity-40 shadow-2xs';
export const modalBackdrop = 'fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4';
export const modalPanel = 'bg-white rounded-xl border border-gray-200 shadow-xl w-full p-5 max-h-[90vh] overflow-y-auto';

export const EmptyRow = ({ colSpan = 5, message = 'No records found' }) => (
    <tr>
        <td colSpan={colSpan} className="px-6 py-8 text-center text-xs text-gray-400 font-medium">
            {message}
        </td>
    </tr>
);

export const LoadingRow = ({ colSpan = 5 }) => (
    <tr>
        <td colSpan={colSpan} className="px-6 py-8 text-center text-xs text-gray-400 font-medium">
            <span className="inline-flex items-center gap-2">
                <span className="w-3.5 h-3.5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                Loading records…
            </span>
        </td>
    </tr>
);

export const LibraryEmptyState = ({ title = 'No records found', message, action }) => (
    <div className="bg-white border border-gray-200/90 rounded-xl p-8 text-center shadow-2xs">
        <div className="w-10 h-10 rounded-full bg-gray-50 border border-gray-200 flex items-center justify-center mx-auto text-gray-400 text-sm mb-2.5">
            📋
        </div>
        <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide">{title}</h3>
        {message && <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">{message}</p>}
        {action && <div className="mt-3.5">{action}</div>}
    </div>
);

export const LibraryErrorState = ({ message = 'Failed to load records', onRetry }) => (
    <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-4 flex items-center justify-between gap-3 text-xs text-rose-700 shadow-2xs">
        <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
            <span className="font-medium">{message}</span>
        </div>
        {onRetry && (
            <button
                onClick={onRetry}
                className="px-2.5 py-1 bg-white border border-rose-300 rounded text-rose-700 hover:bg-rose-100 font-semibold cursor-pointer shrink-0"
            >
                Retry
            </button>
        )}
    </div>
);

export const userLabel = (u) => {
    if (!u) return '—';
    const parts = [u.name];
    if (u.enrollmentNo) parts.push(`(${u.enrollmentNo})`);
    else if (u.staffId) parts.push(`(${u.staffId})`);
    return parts.join(' ');
};