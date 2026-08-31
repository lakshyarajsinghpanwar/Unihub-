import { useMemo } from 'react';

export const PLACEMENT_API = 'http://localhost:5001/api/placement';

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
    Open: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    Closed: 'bg-gray-100 text-gray-500 border-gray-200',
    Completed: 'bg-sky-50 text-sky-600 border-sky-200',
    Cancelled: 'bg-rose-50 text-rose-600 border-rose-200',
    Scheduled: 'bg-sky-50 text-sky-600 border-sky-200',
    Ongoing: 'bg-amber-50 text-amber-600 border-amber-200',
    Proposed: 'bg-amber-50 text-amber-600 border-amber-200',
    Confirmed: 'bg-sky-50 text-sky-600 border-sky-200',
    Applied: 'bg-blue-50 text-blue-600 border-blue-200',
    Shortlisted: 'bg-amber-50 text-amber-600 border-amber-200',
    Selected: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    Withdrawn: 'bg-gray-100 text-gray-500 border-gray-200',
    Pending: 'bg-amber-50 text-amber-600 border-amber-200',
    Approved: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    Offered: 'bg-purple-50 text-purple-600 border-purple-200',
    Accepted: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    Declined: 'bg-rose-50 text-rose-600 border-rose-200',
    Eligible: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    Rejected: 'bg-rose-50 text-rose-600 border-rose-200'
};

export const StatusPill = ({ status }) => {
    const cls = STATUS_STYLES[status] || 'bg-gray-100 text-gray-500 border-gray-200';
    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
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

export const StatCard = ({ label, value, icon, tone = 'bg-blue-50 text-primary' }) => (
    <div className="bg-white border rounded-xl p-4 shadow-sm">
        <div className="flex items-center gap-3">
            <div className={`p-3 rounded-full ${tone}`}>{icon}</div>
            <div>
                <div className="text-2xl font-black text-gray-900 leading-none">{value ?? 0}</div>
                <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mt-1">{label}</div>
            </div>
        </div>
    </div>
);

export const inputCls = 'mt-1 w-full border rounded-lg px-3 py-2 text-sm focus:ring-primary focus:border-primary bg-white';
export const labelCls = 'block text-xs font-bold text-gray-500 uppercase';
export const btnPrimary = 'inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50';
export const btnGhost = 'px-4 py-2 text-sm border rounded-lg text-gray-600 hover:bg-gray-50';
export const modalBackdrop = 'fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4';
export const modalPanel = 'bg-white rounded-2xl shadow-xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto';

export const EmptyState = ({ icon: Icon, title, sub }) => (
    <div className="px-4 py-12 text-center text-gray-400">
        <div className="text-3xl mb-2"><Icon className="mx-auto opacity-40" /></div>
        <div className="font-semibold text-gray-500">{title}</div>
        {sub && <div className="text-sm mt-1">{sub}</div>}
    </div>
);