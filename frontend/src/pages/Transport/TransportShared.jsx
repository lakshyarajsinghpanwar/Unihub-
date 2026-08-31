import { useMemo } from 'react';

export const TRANSPORT_API = 'http://localhost:5001/api/transport';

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
    Active: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    'In Maintenance': 'bg-amber-50 text-amber-600 border-amber-200',
    Inactive: 'bg-gray-100 text-gray-500 border-gray-200',
    Retired: 'bg-rose-50 text-rose-600 border-rose-200',
    Scheduled: 'bg-sky-50 text-sky-600 border-sky-200',
    Cancelled: 'bg-rose-50 text-rose-600 border-rose-200',
    Pending: 'bg-amber-50 text-amber-600 border-amber-200',
    Approved: 'bg-sky-50 text-sky-600 border-sky-200',
    Rejected: 'bg-rose-50 text-rose-600 border-rose-200',
    Completed: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    'In Progress': 'bg-sky-50 text-sky-600 border-sky-200'
};

export const StatusPill = ({ status, unknown }) => {
    const label = status || '—';
    const cls = STATUS_STYLES[status] || 'bg-gray-100 text-gray-500 border-gray-200';
    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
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

// Auth config shared across transport pages (matches Finance pages convention)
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