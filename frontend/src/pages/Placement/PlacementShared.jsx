import { useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';

export const PLACEMENT_API = `${API_BASE_URL}/api/placement`;

export const POSTING_STATUSES = ['Open', 'Closed', 'Completed', 'Cancelled'];
export const APPLICATION_STATUSES = ['Applied', 'Shortlisted', 'Rejected', 'Selected', 'Withdrawn'];
export const OFFER_STATUSES = ['Pending', 'Offered', 'Accepted', 'Declined'];
export const DRIVE_STATUSES = ['Scheduled', 'Ongoing', 'Completed', 'Cancelled'];
export const VISIT_STATUSES = ['Proposed', 'Confirmed', 'Completed', 'Cancelled'];
export const TRANSPORT_STATUSES = ['Pending', 'Approved', 'Rejected', 'Cancelled'];
export const DRIVE_MODES = ['On-Campus', 'Off-Campus', 'Virtual'];
export const VEHICLE_TYPES = ['Bus', 'AC Bus', 'Mini Bus', 'Van', 'Car', 'Auto'];
export const CRITERIA_MODES = [
    { value: 'all', label: 'All criteria must be met' },
    { value: 'any-one', label: 'At least one criterion must be met' },
    { value: 'any-two', label: 'At least two criteria must be met' }
];
export const AUDIENCES = [
    { value: 'all', label: 'All students' },
    { value: 'department', label: 'Department' },
    { value: 'division', label: 'Division' },
    { value: 'eligible', label: 'Eligible students' },
    { value: 'participating', label: 'Participating students' },
    { value: 'applicants', label: 'Applicants' },
    { value: 'selected', label: 'Selected students' }
];

export const STATUS_STYLES = {
    Open: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Closed: 'bg-slate-100 text-slate-600 border-slate-200',
    Completed: 'bg-sky-50 text-sky-700 border-sky-200',
    Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
    Scheduled: 'bg-sky-50 text-sky-700 border-sky-200',
    Ongoing: 'bg-amber-50 text-amber-700 border-amber-200',
    Proposed: 'bg-amber-50 text-amber-700 border-amber-200',
    Confirmed: 'bg-sky-50 text-sky-700 border-sky-200',
    Applied: 'bg-blue-50 text-blue-700 border-blue-200',
    Shortlisted: 'bg-amber-50 text-amber-700 border-amber-200',
    Selected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Withdrawn: 'bg-slate-100 text-slate-500 border-slate-200',
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Offered: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Declined: 'bg-rose-50 text-rose-700 border-rose-200',
    Eligible: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200'
};

export const StatusPill = ({ status }) => {
    const cls = STATUS_STYLES[status] || 'bg-slate-100 text-slate-600 border-slate-200';
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${cls}`}>
            {status || '—'}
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

export const inputCls = 'mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 transition-colors';
export const labelCls = 'block text-[11px] font-bold text-slate-500 uppercase tracking-wide';
export const btnPrimary = 'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold transition-colors shadow-2xs disabled:opacity-50';
export const btnGhost = 'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors shadow-2xs';
export const btnSuccess = 'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold transition-colors shadow-2xs';
export const btnDanger = 'inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold transition-colors shadow-2xs';
export const modalBackdrop = 'fixed inset-0 bg-slate-900/40 backdrop-blur-2xs flex items-center justify-center z-50 p-4';
export const modalPanel = 'bg-white rounded-xl border border-slate-200/90 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden';

export const EmptyState = ({ icon: Icon, title, sub }) => (
    <div className="px-4 py-12 text-center text-slate-400">
        <div className="text-3xl mb-2 text-slate-300"><Icon className="mx-auto" /></div>
        <div className="font-semibold text-slate-600 text-sm">{title}</div>
        {sub && <div className="text-xs text-slate-400 mt-1">{sub}</div>}
    </div>
);