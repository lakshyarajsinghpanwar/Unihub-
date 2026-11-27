import React from 'react';
import API_BASE_URL from '../../config/api.js';

export const EXAMS_API = `${API_BASE_URL}/api/exams`;
export const HALLS_API = `${API_BASE_URL}/api/exam-halls`;
export const RESULTS_API = `${API_BASE_URL}/api/results`;
export const FACILITIES_API = `${API_BASE_URL}/api/facilities`;
export const CAL_API = `${API_BASE_URL}/api/calendar`;
export const NOTIFY_API = `${API_BASE_URL}/api/notifications`;

export const statusConfig = {
    'draft': { bg: 'bg-slate-100 text-slate-700 border-slate-200', label: 'Draft' },
    'pending_registrar': { bg: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Pending Registrar' },
    'pending_approval': { bg: 'bg-yellow-50 text-yellow-800 border-yellow-200', label: 'Pending Approval' },
    'approved': { bg: 'bg-blue-50 text-blue-700 border-blue-200', label: 'Approved' },
    'rejected': { bg: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Rejected' },
    'published': { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Published' },
    'archived': { bg: 'bg-slate-100 text-slate-500 border-slate-200', label: 'Archived' },
    'cancelled': { bg: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Cancelled' },
    'scheduled': { bg: 'bg-blue-50 text-blue-700 border-blue-200', label: 'Scheduled' },
    'completed': { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Completed' },
};

export const resultStatusConfig = {
    'prepared': { bg: 'bg-slate-100 text-slate-700 border-slate-200', label: 'Prepared' },
    'under_review': { bg: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Under Review' },
    'finalized': { bg: 'bg-blue-50 text-blue-700 border-blue-200', label: 'Ready to Publish' },
    'published': { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Published' },
    'reopened': { bg: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Reopened for Correction' },
    'archived': { bg: 'bg-slate-100 text-slate-500 border-slate-200', label: 'Archived' },
};

export const seatingStatusConfig = {
    'open': { bg: 'bg-slate-100 text-slate-700 border-slate-200', label: 'Open' },
    'published': { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Published' },
    'incomplete': { bg: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Seating Incomplete' },
    'complete': { bg: 'bg-blue-50 text-blue-700 border-blue-200', label: 'Fully Seated' },
};

export const StatusPill = ({ status, map }) => {
    const c = (map || statusConfig)[status] || (map || statusConfig).draft || { bg: 'bg-slate-100 text-slate-700 border-slate-200', label: status || '—' };
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${c.bg}`}>
            {c.label}
        </span>
    );
};

export const ResultStatusBadge = ({ status }) => (
    <StatusPill status={status} map={resultStatusConfig} />
);

const typeColors = {
    'Mid Semester': 'bg-sky-50 text-sky-700 border-sky-200',
    'End Semester': 'bg-purple-50 text-purple-700 border-purple-200',
    'Practical': 'bg-amber-50 text-amber-700 border-amber-200',
    'Viva': 'bg-teal-50 text-teal-700 border-teal-200',
    'Backlog': 'bg-rose-50 text-rose-700 border-rose-200',
    'Improvement': 'bg-orange-50 text-orange-700 border-orange-200',
    'Department Test': 'bg-cyan-50 text-cyan-700 border-cyan-200',
    'Lab Examination': 'bg-lime-50 text-lime-700 border-lime-200',
    'Internal Viva': 'bg-indigo-50 text-indigo-700 border-indigo-200',
    'Department Assessment': 'bg-pink-50 text-pink-700 border-pink-200',
};

export const TypeBadge = ({ type }) => {
    const c = typeColors[type] || 'bg-gray-50 text-gray-700 border-gray-200';
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${c}`}>
            {type}
        </span>
    );
};

export const formatDate = (d) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatDateInput = (d) => {
    if (!d) return '';
    return new Date(d).toISOString().split('T')[0];
};

export const formatTime = (t) => {
    if (!t) return '—';
    const [h, m] = t.split(':');
    const hour = parseInt(h);
    return `${hour > 12 ? hour - 12 : hour || 12}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;
};

export const EXAM_TYPES = [
    'Mid Semester', 'End Semester', 'Practical', 'Viva', 'Backlog',
    'Improvement', 'Department Test', 'Lab Examination', 'Internal Viva', 'Department Assessment',
];

export const gradeColor = (grade) => {
    if (grade === 'A+') return 'text-emerald-600';
    if (grade === 'A') return 'text-green-600';
    if (grade === 'B+') return 'text-lime-600';
    if (grade === 'B') return 'text-amber-600';
    if (grade === 'C') return 'text-orange-600';
    if (grade === 'D') return 'text-cyan-700';
    return 'text-red-600';
};

export const toastOptions = { position: 'top-right', autoClose: 3000 };