import { useMemo } from 'react';

export const LIBRARY_API = 'http://localhost:5001/api/library';

export const COPY_STATUSES = ['Available', 'Issued', 'Reserved', 'Damaged', 'Lost', 'Retired'];
export const BOOK_STATUSES = ['Active', 'Inactive', 'Retired'];
export const RESERVATION_STATUSES = ['Pending', 'Approved', 'Issued', 'Cancelled', 'Expired', 'Rejected'];
export const FINE_STATUSES = ['Outstanding', 'Paid', 'Waived'];
export const MEMBER_STATUSES = ['Active', 'Inactive', 'Suspended'];

export const STATUS_STYLES = {
    Available: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    Issued: 'bg-sky-50 text-sky-600 border-sky-200',
    Reserved: 'bg-violet-50 text-violet-600 border-violet-200',
    Damaged: 'bg-amber-50 text-amber-600 border-amber-200',
    Lost: 'bg-rose-50 text-rose-600 border-rose-200',
    Retired: 'bg-gray-100 text-gray-500 border-gray-200',
    Active: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    Inactive: 'bg-gray-100 text-gray-500 border-gray-200',
    Pending: 'bg-amber-50 text-amber-600 border-amber-200',
    Approved: 'bg-sky-50 text-sky-600 border-sky-200',
    Cancelled: 'bg-gray-100 text-gray-500 border-gray-200',
    Expired: 'bg-rose-50 text-rose-600 border-rose-200',
    Rejected: 'bg-rose-50 text-rose-600 border-rose-200',
    Outstanding: 'bg-amber-50 text-amber-600 border-amber-200',
    Paid: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    Waived: 'bg-sky-50 text-sky-600 border-sky-200',
    Good: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    Suspended: 'bg-rose-50 text-rose-600 border-rose-200'
};

export const StatusPill = ({ status, unknown = '—' }) => {
    const cls = STATUS_STYLES[status] || 'bg-gray-100 text-gray-500 border-gray-200';
    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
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

// Auth config shared across library pages (matches Transport/Finance convention)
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
export const btnPrimary = 'inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed';
export const btnGhost = 'px-4 py-2 text-sm border rounded-lg text-gray-600 hover:bg-gray-50';
export const btnDanger = 'inline-flex items-center gap-2 px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50';
export const btnSuccess = 'inline-flex items-center gap-2 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50';
export const modalBackdrop = 'fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4';
export const modalPanel = 'bg-white rounded-2xl shadow-xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto';

export const EmptyRow = ({ colSpan = 5, message = 'No records found' }) => (
    <tr><td colSpan={colSpan} className="px-6 py-10 text-center text-sm text-gray-500">{message}</td></tr>
);

export const LoadingRow = ({ colSpan = 5 }) => (
    <tr><td colSpan={colSpan} className="px-6 py-10 text-center text-sm text-gray-400">Loading…</td></tr>
);

export const userLabel = (u) => {
    if (!u) return '—';
    const parts = [u.name];
    if (u.enrollmentNo) parts.push(u.enrollmentNo);
    else if (u.staffId) parts.push(u.staffId);
    return parts.join(' ');
};