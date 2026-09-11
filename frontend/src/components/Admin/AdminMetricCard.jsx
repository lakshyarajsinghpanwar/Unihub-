import React from 'react';

/**
 * AdminMetricCard - Compact metric card matching the Student UI design tokens.
 *
 * @param {string|number} value - Primary metric value
 * @param {string} label - Uppercase/secondary descriptor
 * @param {React.ReactNode} icon - Icon element
 * @param {string} [iconColorClass] - Icon background & text classes (default: bg-blue-50 text-blue-600)
 * @param {string} [subtext] - Optional footer note or breakdown
 * @param {React.ReactNode} [badge] - Optional status badge element
 * @param {boolean} [selected] - If true, displays active outline/shadow
 * @param {function} [onClick] - Optional click handler for filtering/selection
 */
const AdminMetricCard = ({
    value,
    label,
    title,
    icon,
    iconColorClass = 'bg-blue-50 text-blue-600',
    subtext,
    subtitle,
    badge,
    selected = false,
    onClick
}) => {
    const isClickable = typeof onClick === 'function';
    const displayLabel = label || title;
    const displaySubtext = subtext || subtitle;

    const renderIcon = () => {
        if (!icon) return null;
        if (React.isValidElement(icon)) return icon;
        if (typeof icon === 'function') {
            const IconComp = icon;
            return <IconComp size={18} />;
        }
        return icon;
    };

    const renderedIcon = renderIcon();

    return (
        <div
            onClick={onClick}
            role={isClickable ? 'button' : undefined}
            tabIndex={isClickable ? 0 : undefined}
            className={`bg-white rounded-2xl p-4 sm:p-5 border transition-all ${
                selected
                    ? 'border-blue-500 shadow-md ring-2 ring-blue-500/20'
                    : 'border-gray-200/80 shadow-xs hover:border-gray-300'
            } ${isClickable ? 'cursor-pointer hover:shadow-sm' : ''} flex flex-col justify-between`}
        >
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    {displayLabel && (
                        <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider truncate mb-1">
                            {displayLabel}
                        </p>
                    )}
                    <p className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                        {value}
                    </p>
                </div>
                {renderedIcon && (
                    <div className={`p-3 rounded-xl shrink-0 flex items-center justify-center ${iconColorClass}`}>
                        {renderedIcon}
                    </div>
                )}
            </div>

            {(displaySubtext || badge) && (
                <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-[11px] font-medium text-gray-500">
                    {displaySubtext && <span className="truncate">{displaySubtext}</span>}
                    {badge && <span className="shrink-0">{badge}</span>}
                </div>
            )}
        </div>
    );
};

export default AdminMetricCard;
