import React from 'react';

export const FINANCE_API = 'http://localhost:5001/api/finance';

// Full dropdown contract returned by GET /finance/options. Every page initializes
// its filter state to this exact shape so no key is ever undefined at render time.
export const OPTIONS_DEFAULTS = {
    academicYears: [],
    semesters: [],
    departments: [],
    courses: [],
    programs: [],
    statuses: []
};

export const feeStatusConfig = {
    'Paid': { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Paid' },
    'Partially Paid': { bg: 'bg-blue-50 text-blue-700 border-blue-200', label: 'Partially Paid' },
    'Pending': { bg: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Pending' },
    'Overdue': { bg: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Overdue' },
    'Waived': { bg: 'bg-slate-100 text-slate-600 border-slate-200', label: 'Waived' },
};

export const txnStatusConfig = {
    'pending': { bg: 'bg-sky-50 text-sky-700 border-sky-200', label: 'Pending' },
    'success': { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Successful' },
    'failed': { bg: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Failed' },
    'cancelled': { bg: 'bg-slate-100 text-slate-600 border-slate-200', label: 'Cancelled' },
    'refunded': { bg: 'bg-slate-100 text-slate-600 border-slate-200', label: 'Refunded' },
};

export const StatusPill = ({ status, map }) => {
    const c = (map || feeStatusConfig)[status] || { bg: 'bg-gray-100 text-gray-700 border-gray-200', label: status };
    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${c.bg}`}>
            {c.label}
        </span>
    );
};

export const formatDate = (d) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatMoney = (n) => {
    if (n === null || n === undefined || isNaN(n)) return '₹0';
    return '₹' + Number(n).toLocaleString('en-IN');
};

export const exportCsv = (rows, filename) => {
    if (!rows || rows.length === 0) return false;
    const headers = Object.keys(rows[0]);
    const csv = [headers.join(','), ...rows.map(r => headers.map(h => `"${(r[h] ?? '').toString().replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return true;
};

export const PAYMENT_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Card', 'Cheque', 'Other'];

// Methods accepted by the online payment gateway (sandbox in dev).
export const ONLINE_MODES = ['UPI', 'Card', 'Net Banking'];

export const paymentModeColor = {
    'UPI': 'bg-violet-50 text-violet-700',
    'Card': 'bg-indigo-50 text-indigo-700',
    'Net Banking': 'bg-sky-50 text-sky-700',
    'Cash': 'bg-emerald-50 text-emerald-700',
    'Bank Transfer': 'bg-teal-50 text-teal-700',
    'Cheque': 'bg-amber-50 text-amber-700',
    'Other': 'bg-gray-100 text-gray-600',
};

export const channelPill = (channel) => (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${channel === 'online' ? 'bg-violet-100 text-violet-700' : 'bg-slate-100 text-slate-600'}`}>
        {channel === 'online' ? 'Online' : 'Offline'}
    </span>
);