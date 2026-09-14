import React, { useEffect } from 'react';
import { FaTimes } from 'react-icons/fa';

/**
 * AdminModal - Standardized, clean modal dialog following the UniHub Admin design system.
 * 
 * Sizing:
 * - 'sm': max-w-md
 * - 'md': max-w-lg
 * - 'lg': max-w-xl
 * - 'xl': max-w-2xl
 * - '2xl': max-w-3xl
 * - '3xl': max-w-4xl
 * - '4xl': max-w-5xl
 * - '5xl': max-w-6xl
 */
const sizeClasses = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-xl',
    xl: 'max-w-2xl',
    '2xl': 'max-w-3xl',
    '3xl': 'max-w-4xl',
    '4xl': 'max-w-5xl',
    '5xl': 'max-w-6xl',
    full: 'max-w-[95vw]'
};

export const AdminModal = ({
    isOpen,
    onClose,
    title,
    subtitle,
    category,
    icon,
    size = 'md',
    maxWidth,
    style,
    children,
    footer,
    className = '',
    contentClassName = '',
    closeOnBackdrop = true,
    showCloseButton = true
}) => {
    // Close on escape key
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') onClose?.();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const maxW = maxWidth || sizeClasses[size] || sizeClasses.md;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-150"
                onClick={closeOnBackdrop ? onClose : undefined}
                aria-hidden="true"
            />

            {/* Modal Dialog Card */}
            <div
                className={`relative bg-white w-full ${maxW} rounded-2xl sm:rounded-3xl border border-gray-200/80 shadow-2xl overflow-hidden z-10 my-auto flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150 ${className}`}
                style={style}
                role="dialog"
                aria-modal="true"
            >
                {/* Standard Header (if title or custom header provided) */}
                {(title || category || icon) && (
                    <div className="px-5 sm:px-6 py-4 sm:py-5 border-b border-gray-100 flex items-start justify-between gap-4 bg-white shrink-0">
                        <div className="min-w-0">
                            {(category || icon) && (
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-blue-50 text-blue-700 text-[11px] font-bold rounded-md border border-blue-100 mb-1.5">
                                    {icon && <span className="shrink-0">{icon}</span>}
                                    {category && <span>{category}</span>}
                                </div>
                            )}
                            {title && (
                                <h3 className="text-lg sm:text-xl font-black text-gray-900 tracking-tight truncate">
                                    {title}
                                </h3>
                            )}
                            {subtitle && (
                                <p className="text-xs text-gray-500 font-medium mt-0.5 leading-relaxed">
                                    {subtitle}
                                </p>
                            )}
                        </div>

                        {showCloseButton && (
                            <button
                                type="button"
                                onClick={onClose}
                                className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-colors shrink-0 -mr-1"
                                aria-label="Close dialog"
                            >
                                <FaTimes size={15} />
                            </button>
                        )}
                    </div>
                )}

                {/* Scrollable Body Content */}
                <div className={`p-5 sm:p-6 overflow-y-auto flex-1 min-h-0 ${contentClassName}`}>
                    {children}
                </div>

                {/* Optional Standard Footer */}
                {footer && (
                    <div className="px-5 sm:px-6 py-4 bg-gray-50/80 border-t border-gray-100 flex items-center justify-end gap-2.5 shrink-0">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
};

export const AdminModalHeader = ({ title, subtitle, category, icon, onClose, showCloseButton = true }) => (
    <div className="px-5 sm:px-6 py-4 sm:py-5 border-b border-gray-100 flex items-start justify-between gap-4 bg-white shrink-0">
        <div className="min-w-0">
            {(category || icon) && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-blue-50 text-blue-700 text-[11px] font-bold rounded-md border border-blue-100 mb-1.5">
                    {icon && <span className="shrink-0">{icon}</span>}
                    {category && <span>{category}</span>}
                </div>
            )}
            {title && (
                <h3 className="text-lg sm:text-xl font-black text-gray-900 tracking-tight truncate">
                    {title}
                </h3>
            )}
            {subtitle && (
                <p className="text-xs text-gray-500 font-medium mt-0.5 leading-relaxed">
                    {subtitle}
                </p>
            )}
        </div>
        {showCloseButton && (
            <button
                type="button"
                onClick={onClose}
                className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-colors shrink-0 -mr-1"
                aria-label="Close dialog"
            >
                <FaTimes size={15} />
            </button>
        )}
    </div>
);

export const AdminModalBody = ({ children, className = '' }) => (
    <div className={`p-5 sm:p-6 overflow-y-auto flex-1 min-h-0 ${className}`}>
        {children}
    </div>
);

export const AdminModalFooter = ({ children, className = '' }) => (
    <div className={`px-5 sm:px-6 py-4 bg-gray-50/80 border-t border-gray-100 flex items-center justify-end gap-2.5 shrink-0 ${className}`}>
        {children}
    </div>
);

AdminModal.Header = AdminModalHeader;
AdminModal.Body = AdminModalBody;
AdminModal.Footer = AdminModalFooter;

export default AdminModal;
