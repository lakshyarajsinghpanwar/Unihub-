import { useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import { FaSpinner, FaExclamationCircle } from 'react-icons/fa';

export const TRANSPORT_API = `${API_BASE_URL}/api/transport`;

export const VEHICLE_TYPES = ['Bus', 'Mini Bus', 'Van', 'Car', 'Utility Vehicle'];
export const VEHICLE_STATUSES = ['Active', 'In Maintenance', 'Inactive', 'Retired'];
export const ROUTE_STATUSES = ['Active', 'Inactive'];
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const TRIP_TYPES = ['Pickup', 'Drop'];
export const SCHEDULE_STATUSES = ['Scheduled', 'Cancelled'];
export const REG_STATUSES = ['Pending', 'Approved', 'Rejected', 'Active', 'Cancelled'];
export const MAINT_TYPES = ['Routine Service', 'Repair', 'Engine', 'Bodywork', 'Tyre', 'Brakes', 'Electrical', 'Inspection', 'Other'];
export const MAINT_STATUSES = ['Scheduled', 'In Progress', 'Completed', 'Cancelled'];

export const STATUS_STYLES = {
    Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'In Maintenance': 'bg-amber-50 text-amber-700 border-amber-200',
    Inactive: 'bg-slate-100 text-slate-600 border-slate-200',
    Retired: 'bg-rose-50 text-rose-700 border-rose-200',
    Scheduled: 'bg-sky-50 text-sky-700 border-sky-200',
    Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'In Progress': 'bg-sky-50 text-sky-700 border-sky-200'
};

export const StatusPill = ({ status, unknown }) => {
    const label = status || '—';
    const cls = STATUS_STYLES[status] || 'bg-slate-100 text-slate-600 border-slate-200';
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${cls}`}>
            {status ? label : (unknown || '—')}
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

export const useAuthConfig = () => {
    const token = localStorage.getItem('token');
    return useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);
};

export const TransportPageHeader = ({ title, subtitle, action }) => (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200">
        <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">{title}</h1>
            {subtitle && <p className="text-slate-500 text-xs mt-0.5">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
    </div>
);

export const SummaryStrip = ({ items }) => (
    <div className="bg-white border border-slate-200/90 rounded-xl px-4 py-2.5 shadow-2xs flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        {items.map((it, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">{it.label}:</span>
                <span className={`font-bold ${it.color || 'text-slate-800'}`}>{it.value ?? 0}</span>
                {idx < items.length - 1 && <span className="text-slate-300 ml-3.5 hidden sm:inline">|</span>}
            </div>
        ))}
    </div>
);

export const StatCard = ({ label, value, icon, tone = 'bg-blue-50 text-blue-700 border-blue-200' }) => (
    <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-2xs flex flex-col justify-between min-h-[88px]">
        <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">{label}</span>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm border ${tone}`}>
                {icon}
            </div>
        </div>
        <div className="text-2xl font-black text-slate-800 tracking-tight mt-1">{value ?? 0}</div>
    </div>
);

export const inputCls = 'w-full border border-slate-200 rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 transition-colors placeholder:text-slate-400';
export const labelCls = 'block text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1';
export const btnPrimary = 'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-blue-600 text-white rounded-lg text-xs font-bold transition-colors shadow-2xs disabled:opacity-50';
export const btnGhost = 'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors shadow-2xs';
export const btnActionEye = 'p-1.5 text-slate-600 hover:text-blue-700 bg-white hover:bg-blue-50 border border-slate-200 rounded-lg transition-colors shadow-2xs inline-flex items-center justify-center';
export const btnActionEdit = 'p-1.5 text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors shadow-2xs inline-flex items-center justify-center';
export const btnActionDanger = 'p-1.5 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors shadow-2xs inline-flex items-center justify-center';
export const btnActionSuccess = 'p-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors shadow-2xs inline-flex items-center justify-center';

export const modalBackdrop = 'fixed inset-0 bg-slate-900/40 backdrop-blur-2xs flex items-center justify-center z-50 p-4';
export const modalPanel = 'bg-white rounded-xl border border-slate-200/90 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden';

export const EmptyState = ({ icon: Icon, title, sub }) => (
    <div className="px-4 py-12 text-center text-slate-400">
        {Icon && <div className="text-3xl mb-2 text-slate-300"><Icon className="mx-auto" /></div>}
        <div className="font-semibold text-slate-700 text-sm">{title}</div>
        {sub && <div className="text-xs text-slate-400 mt-1 max-w-md mx-auto">{sub}</div>}
    </div>
);

export const LoadingState = ({ message = 'Loading records…' }) => (
    <div className="px-4 py-12 text-center text-slate-400">
        <FaSpinner className="mx-auto text-2xl animate-spin text-blue-600 mb-2" />
        <div className="text-xs font-medium text-slate-500">{message}</div>
    </div>
);

export const ErrorState = ({ message = 'Unable to load data. Please try again.', onRetry }) => (
    <div className="px-4 py-8 text-center text-rose-600 bg-rose-50/50 rounded-xl border border-rose-100 m-4">
        <FaExclamationCircle className="mx-auto text-2xl text-rose-500 mb-1.5" />
        <div className="text-xs font-semibold">{message}</div>
        {onRetry && (
            <button onClick={onRetry} className="mt-2.5 px-3 py-1 text-xs font-semibold bg-white border border-rose-200 rounded-lg hover:bg-rose-50 text-rose-700">
                Try Again
            </button>
        )}
    </div>
);