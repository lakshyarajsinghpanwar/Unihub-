import React from 'react';

/**
 * AdminStatusBadge - Unified semantic status badge matching the Student UI design tokens.
 *
 * @param {string} status - Status text (e.g. 'Active', 'Pending', 'Inactive', 'Approved', 'Rejected', 'Published', 'Draft', 'Maintenance')
 * @param {string} [className] - Additional Tailwind classes
 */
const AdminStatusBadge = ({ status = '', className = '' }) => {
    const s = String(status).trim().toLowerCase();

    let colorStyle = 'bg-gray-50 text-gray-700 border-gray-200';

    if (['active', 'approved', 'published', 'verified', 'resolved', 'success', 'good'].includes(s)) {
        colorStyle = 'bg-emerald-50 text-emerald-700 border-emerald-200';
    } else if (['pending', 'in progress', 'under review', 'maintenance', 'warning', 'partially paid', 'correction requested'].includes(s)) {
        colorStyle = 'bg-amber-50 text-amber-700 border-amber-200';
    } else if (['inactive', 'rejected', 'failed', 'suspended', 'closed', 'deleted', 'low attendance', 'unresolved'].includes(s)) {
        colorStyle = 'bg-rose-50 text-rose-700 border-rose-200';
    } else if (['draft', 'info', 'scheduled', 'university', 'exam'].includes(s)) {
        colorStyle = 'bg-blue-50 text-blue-700 border-blue-200';
    }

    return (
        <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${colorStyle} ${className}`}
        >
            {status}
        </span>
    );
};

export default AdminStatusBadge;
