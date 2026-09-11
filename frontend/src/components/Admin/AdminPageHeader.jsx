import React from 'react';

/**
 * AdminPageHeader - Professional, compact page header matching the UniHub Student UI design tokens.
 *
 * @param {string} title - Main page heading
 * @param {string} [subtitle] - Descriptive subtitle / context
 * @param {string} [category] - Optional category or role badge text (e.g. 'Academic Administration')
 * @param {React.ReactNode} [icon] - Optional icon element
 * @param {React.ReactNode} [actions] - Action buttons or controls to display on the right
 * @param {React.ReactNode} [status] - Optional status badge or indicator
 */
const AdminPageHeader = ({
    title,
    subtitle,
    category,
    icon,
    actions,
    status
}) => {
    return (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-2xl border border-gray-200/80 shadow-xs mb-6">
            <div className="min-w-0">
                {(category || icon) && (
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-blue-50 text-blue-700 text-xs font-black rounded-lg border border-blue-100 mb-2">
                        {icon && <span className="text-sm shrink-0">{icon}</span>}
                        {category && <span>{category}</span>}
                    </div>
                )}
                <div className="flex items-center gap-3 flex-wrap">
                    <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                        {title}
                    </h1>
                    {status && <div>{status}</div>}
                </div>
                {subtitle && (
                    <p className="text-xs text-gray-500 font-medium mt-1 max-w-3xl leading-relaxed">
                        {subtitle}
                    </p>
                )}
            </div>

            {actions && (
                <div className="flex items-center gap-2.5 flex-wrap shrink-0 self-start sm:self-center">
                    {actions}
                </div>
            )}
        </div>
    );
};

export default AdminPageHeader;
