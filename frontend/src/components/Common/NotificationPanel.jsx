/**
 * NotificationPanel – shared notification widget used on every UniHub dashboard.
 *
 * Features:
 *  - Unread indicator (red dot) per notification row
 *  - Mark as read / mark as unread (icon button per row)
 *  - Delete / dismiss (icon button per row)
 *  - "Mark all as read" header action
 *  - "Delete all" header action with confirmation dialog
 *  - Loading, empty, and error states
 *  - Contextual deep-link navigation preserved for each notification type
 *  - Compact ERP-style layout consistent with UniHub design language
 *  - Full accessibility (aria-labels + tooltips on all icon buttons)
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useNotifications from '../../hooks/useNotifications';
import {
    FaBell, FaCheck, FaTrashAlt, FaUndo, FaExclamationTriangle,
    FaRedo, FaChevronRight, FaHospital, FaMoneyBillWave,
    FaCalendarAlt, FaClipboardList, FaBookOpen, FaBus, FaUserShield,
    FaUniversity, FaCog, FaUser, FaIdCard
} from 'react-icons/fa';

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Derive a contextual navigation target for a notification based on its
 * explicit metadata and content — preserving target IDs, context, and role authorization.
 */
const getNotificationLink = (notif, user) => {
    const userRole = user?.role || 'student';
    const staffPos = user?.staffPosition || '';

    const titleLower = (notif.title || '').toLowerCase();
    const msgLower = (notif.message || '').toLowerCase();
    const src = (notif.source || '').toLowerCase();
    const targetType = (notif.targetType || '').toLowerCase();
    const targetId = notif.targetId || '';

    // If explicit actionUrl is provided and valid, prioritize it
    if (notif.actionUrl && notif.actionUrl.startsWith('/')) {
        return { path: notif.actionUrl, label: notif.actionLabel || 'View Details' };
    }

    // 1. Profile Correction Request (PCR)
    if (targetType === 'profile_request' || src === 'profile_request' || titleLower.includes('profile correction') || titleLower.includes('pcr-')) {
        const pcrMatch = (notif.title + ' ' + notif.message).match(/PCR-\d+/i);
        const pcrId = targetId || (pcrMatch ? pcrMatch[0] : '');

        if (userRole === 'admin') {
            return {
                path: `/admin/notifications?tab=requests${pcrId ? `&requestId=${pcrId}` : ''}`,
                label: notif.actionLabel || 'Review Request'
            };
        }
        if (userRole === 'staff') {
            if (staffPos === 'Administrative Officer') {
                return {
                    path: `/staff/verification${pcrId ? `&requestId=${pcrId}` : ''}`,
                    label: notif.actionLabel || 'View Documents'
                };
            }
            if (staffPos === 'Registrar') {
                return {
                    path: `/staff/document-verification${pcrId ? `&requestId=${pcrId}` : ''}`,
                    label: notif.actionLabel || 'Verify Request'
                };
            }
        }
        // Requester or other user viewing their own profile
        return {
            isModalAction: true,
            label: notif.actionLabel || 'View Profile'
        };
    }

    // 2. Personal Profile / User Profile
    if (targetType === 'profile' || src === 'profile' || titleLower.includes('profile')) {
        return {
            isModalAction: true,
            label: notif.actionLabel || 'View Profile'
        };
    }

    // 3. Academic Calendar & Events
    if (targetType === 'academic_calendar' || src === 'calendar' || titleLower.includes('calendar') || titleLower.includes('academic calendar') || titleLower.includes('new event')) {
        if (userRole === 'admin') {
            return { path: '/admin/academic-calendar', label: notif.actionLabel || 'Open Calendar' };
        }
        if (userRole === 'faculty') {
            return { path: '/faculty/calendar', label: notif.actionLabel || 'Open Calendar' };
        }
        if (userRole === 'staff') {
            return { path: '/staff/calendar', label: notif.actionLabel || 'Open Calendar' };
        }
        return { path: '/student/calendar', label: notif.actionLabel || 'Open Calendar' };
    }

    // 4. Exams & Results
    if (targetType === 'exam' || src === 'exam' || titleLower.includes('exam') || msgLower.includes('exam')) {
        if (userRole === 'student') return { path: '/student/exams', label: notif.actionLabel || 'Exam Schedule' };
        if (userRole === 'faculty') return { path: '/faculty/exams', label: notif.actionLabel || 'Exam Panel' };
        if (userRole === 'staff') {
            if (staffPos === 'Examination Officer') return { path: '/staff/exam-timetable', label: notif.actionLabel || 'Exam Timetable' };
            return { path: '/staff/exam-schedule', label: notif.actionLabel || 'Exam Schedule' };
        }
        return { path: '/admin/notifications', label: notif.actionLabel || 'View Notices' };
    }

    // 5. Finance & Fees
    if (targetType === 'finance' || src === 'finance' || titleLower.includes('fee') || msgLower.includes('fee') || titleLower.includes('payment')) {
        if (userRole === 'student') return { path: '/student/fees', label: notif.actionLabel || 'View Fees' };
        if (userRole === 'staff' && staffPos === 'Finance Officer') return { path: '/staff/fees', label: notif.actionLabel || 'Manage Fees' };
        return { path: `/${userRole}`, label: notif.actionLabel || 'Dashboard' };
    }

    // 6. Hostel
    if (notif.hostelOnly || targetType === 'hostel' || src === 'hostel' || titleLower.includes('hostel') || msgLower.includes('hostel')) {
        if (userRole === 'student') return { path: '/student/hostel', label: notif.actionLabel || 'Open Hostel' };
        if (userRole === 'staff') {
            if (staffPos === 'Hostel Warden') return { path: '/staff/hostel-students', label: notif.actionLabel || 'Hostel Students' };
            if (staffPos === 'Administrative Officer') return { path: '/staff/hostel-infrastructure', label: notif.actionLabel || 'Hostel Admin' };
        }
        return { path: `/${userRole}`, label: notif.actionLabel || 'Dashboard' };
    }

    // 7. Coursework & Assignments
    if (targetType === 'assignment' || titleLower.includes('assignment') || msgLower.includes('assignment') || titleLower.includes('coursework')) {
        if (userRole === 'student') return { path: '/student/coursework', label: notif.actionLabel || 'Open Coursework' };
        if (userRole === 'faculty') return { path: '/faculty/assignments', label: notif.actionLabel || 'Assignments' };
    }

    // 8. Library
    if (targetType === 'library' || titleLower.includes('library') || msgLower.includes('book')) {
        if (userRole === 'student') return { path: '/student/library', label: notif.actionLabel || 'Open Library' };
        if (userRole === 'faculty') return { path: '/faculty/library', label: notif.actionLabel || 'Open Library' };
        if (userRole === 'staff' && staffPos === 'Librarian') return { path: '/staff/library-inventory', label: notif.actionLabel || 'Library Catalog' };
    }

    // 9. Transport
    if (targetType === 'transport' || src === 'transport' || titleLower.includes('transport') || titleLower.includes('bus')) {
        if (userRole === 'student') return { path: '/student/transport', label: notif.actionLabel || 'Open Transport' };
        if (userRole === 'faculty') return { path: '/faculty/transport-request', label: notif.actionLabel || 'Transport Request' };
        if (userRole === 'staff') {
            if (staffPos === 'Transport Manager') return { path: '/staff/vehicles', label: notif.actionLabel || 'Transport Vehicles' };
            return { path: '/staff/transport-request', label: notif.actionLabel || 'Transport Request' };
        }
    }

    // 10. Placement
    if (targetType === 'placement' || titleLower.includes('placement') || msgLower.includes('placement')) {
        if (userRole === 'student') return { path: '/student/placement', label: notif.actionLabel || 'Placement Portal' };
        if (userRole === 'staff' && staffPos === 'Placement Officer') return { path: '/staff/recruitment', label: notif.actionLabel || 'Placement Portal' };
    }

    // 11. Security
    if (targetType === 'security' || src === 'security' || titleLower.includes('security') || titleLower.includes('safety')) {
        if (userRole === 'staff' && staffPos === 'Security Officer') return { path: '/staff/alerts', label: notif.actionLabel || 'Security Alerts' };
    }

    // 12. Documents & Verification
    if (targetType === 'document' || src === 'document' || titleLower.includes('document') || titleLower.includes('verification')) {
        if (userRole === 'student') return { path: '/student/documents', label: notif.actionLabel || 'View Documents' };
        if (userRole === 'staff') {
            if (staffPos === 'Administrative Officer') return { path: '/staff/verification', label: notif.actionLabel || 'Verify Documents' };
            if (staffPos === 'Registrar') return { path: '/staff/document-verification', label: notif.actionLabel || 'Document Verification' };
        }
        if (userRole === 'admin') return { path: '/admin/staff-verification', label: notif.actionLabel || 'Staff Verification' };
    }

    // 13. Complaints
    if (targetType === 'complaint' || src === 'complaint' || titleLower.includes('complaint')) {
        if (userRole === 'student') return { path: '/student/complaints', label: notif.actionLabel || 'View Complaint' };
        if (userRole === 'faculty') return { path: '/faculty/complaints', label: notif.actionLabel || 'View Complaints' };
        if (userRole === 'admin') return { path: '/admin/complaints', label: notif.actionLabel || 'View Complaints' };
        if (userRole === 'staff' && staffPos === 'Hostel Warden') return { path: '/staff/hostel-complaints', label: notif.actionLabel || 'Hostel Complaints' };
    }

    // 14. Timetable
    if (targetType === 'timetable' || titleLower.includes('timetable')) {
        if (userRole === 'student') return { path: '/student/timetable', label: notif.actionLabel || 'My Timetable' };
        if (userRole === 'faculty') return { path: '/faculty/my-timetable', label: notif.actionLabel || 'Faculty Timetable' };
        if (userRole === 'admin') return { path: '/admin/timetable', label: notif.actionLabel || 'Timetable View' };
    }

    return null;
};

/**
 * Derive a source/type icon for the notification.
 */
const NotificationTypeIcon = ({ notif }) => {
    const src = (notif.source || '').toLowerCase();
    const title = (notif.title || '').toLowerCase();

    const iconProps = { size: 11, className: '' };

    if (src === 'hostel' || notif.hostelOnly || title.includes('hostel')) {
        return <FaHospital {...iconProps} className="text-orange-500" />;
    }
    if (src === 'finance' || title.includes('fee') || title.includes('payment')) {
        return <FaMoneyBillWave {...iconProps} className="text-emerald-600" />;
    }
    if (src === 'exam' || title.includes('exam')) {
        return <FaClipboardList {...iconProps} className="text-indigo-600" />;
    }
    if (src === 'transport' || title.includes('transport') || title.includes('bus')) {
        return <FaBus {...iconProps} className="text-sky-600" />;
    }
    if (src === 'library' || title.includes('library') || title.includes('book')) {
        return <FaBookOpen {...iconProps} className="text-amber-600" />;
    }
    if (src === 'security' || title.includes('security')) {
        return <FaUserShield {...iconProps} className="text-rose-600" />;
    }
    if (src === 'placement' || title.includes('placement')) {
        return <FaIdCard {...iconProps} className="text-purple-600" />;
    }
    if (src === 'it' || title.includes('system') || title.includes('it admin')) {
        return <FaCog {...iconProps} className="text-gray-500" />;
    }
    if (title.includes('profile') || title.includes('correction')) {
        return <FaUser {...iconProps} className="text-teal-600" />;
    }
    if (notif.targetRole === 'all' || title.includes('university') || title.includes('announcement')) {
        return <FaUniversity {...iconProps} className="text-blue-600" />;
    }
    return <FaBell {...iconProps} className="text-blue-500" />;
};

/**
 * Scope/category badge label derived from notification metadata.
 */
const getScopeBadge = (notif) => {
    if (notif.targetPosition) return notif.targetPosition;
    const src = (notif.source || '').toLowerCase();
    if (src === 'hostel' || notif.hostelOnly) return 'Hostel';
    if (src === 'transport') return 'Transport';
    if (src === 'finance') return 'Finance';
    if (src === 'exam') return 'Exams';
    if (src === 'library') return 'Library';
    if (src === 'placement') return 'Placement';
    if (src === 'security') return 'Security';
    if (src === 'it') return 'IT';
    const roleMap = { all: 'University', student: 'Students', faculty: 'Faculty', staff: 'Staff', admin: 'Admin' };
    return roleMap[notif.targetRole] || 'General';
};

const formatTimestamp = (iso) => {
    const d = new Date(iso);
    const pad = n => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} at ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// ─── Delete-All Confirmation Dialog ─────────────────────────────────────────

const DeleteAllDialog = ({ onConfirm, onCancel }) => (
    <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-label="Confirm delete all notifications"
    >
        <div className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-sm mx-4 p-6">
            <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                    <FaTrashAlt size={15} />
                </div>
                <h2 className="text-sm font-black text-gray-900">Delete all notifications?</h2>
            </div>
            <p className="text-xs text-gray-500 leading-relaxed mb-5">
                This will remove all notifications from your list. Other users&apos; notifications will
                not be affected. This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2">
                <button
                    onClick={onCancel}
                    className="px-4 py-2 text-xs font-bold text-gray-700 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl transition cursor-pointer"
                >
                    Cancel
                </button>
                <button
                    onClick={onConfirm}
                    className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition cursor-pointer"
                >
                    Delete all
                </button>
            </div>
        </div>
    </div>
);

// ─── Main Component ──────────────────────────────────────────────────────────

/**
 * @param {object}   props
 * @param {Array}    props.notifications   – notification array from useNotifications
 * @param {number}   props.unreadCount     – unread count from useNotifications
 * @param {boolean}  props.loading         – loading state
 * @param {string}   props.error           – error message or null
 * @param {function} props.refresh         – reload the list
 * @param {function} props.markAsRead      – (id) => void
 * @param {function} props.markAsUnread    – (id) => void
 * @param {function} props.markAllAsRead   – () => void
 * @param {function} props.dismiss         – (id) => void
 * @param {function} props.dismissAll      – () => void
 * @param {string}   props.userRole        – 'student' | 'faculty' | 'staff' | 'admin'
 * @param {number}   [props.maxVisible=6]  – max rows before scroll
 */
const NotificationPanel = ({
    notifications: propNotifications,
    unreadCount: propUnreadCount,
    loading: propLoading,
    error: propError,
    refresh: propRefresh,
    markAsRead: propMarkAsRead,
    markAsUnread: propMarkAsUnread,
    markAllAsRead: propMarkAllAsRead,
    dismiss: propDismiss,
    dismissAll: propDismissAll,
    userRole: propUserRole,
    maxVisible = 6
}) => {
    const navigate = useNavigate();
    const { user: authUser } = useAuth();
    const sharedNotif = useNotifications();

    const notifications = propNotifications ?? sharedNotif.notifications;
    const unreadCount = propUnreadCount ?? sharedNotif.unreadCount;
    const loading = propLoading ?? sharedNotif.loading;
    const error = propError ?? sharedNotif.error;
    const refresh = propRefresh ?? sharedNotif.refresh;
    const markAsRead = propMarkAsRead ?? sharedNotif.markAsRead;
    const markAsUnread = propMarkAsUnread ?? sharedNotif.markAsUnread;
    const markAllAsRead = propMarkAllAsRead ?? sharedNotif.markAllAsRead;
    const dismiss = propDismiss ?? sharedNotif.dismiss;
    const dismissAll = propDismissAll ?? sharedNotif.dismissAll;

    const user = authUser || { role: propUserRole || 'student' };

    const [showDeleteAllDialog, setShowDeleteAllDialog] = useState(false);

    const handleDeleteAll = async () => {
        setShowDeleteAllDialog(false);
        await dismissAll();
    };

    const handleActionClick = (e, link, notif, isRead) => {
        e.preventDefault();
        // Mark as read immediately when user clicks the action
        if (!isRead) {
            markAsRead(notif._id);
        }
        if (link.isModalAction) {
            window.dispatchEvent(new CustomEvent('unihub:open-profile', { detail: notif }));
            return;
        }
        if (link.path) {
            navigate(link.path);
        }
    };

    return (
        <>
            {showDeleteAllDialog && (
                <DeleteAllDialog
                    onConfirm={handleDeleteAll}
                    onCancel={() => setShowDeleteAllDialog(false)}
                />
            )}

            <div className="bg-white rounded-lg border border-gray-200 shadow-xs overflow-hidden outline-none focus:outline-none focus:ring-0 ring-0">
                {/* ── Header ── */}
                <div className="px-4 py-3 border-b border-gray-100 bg-gray-50/70">
                    <div className="flex items-center justify-between gap-2 mb-2">
                        {/* Title + unread badge */}
                        <div className="flex items-center gap-2">
                            <FaBell size={13} className="text-blue-600 shrink-0" />
                            <span className="text-xs font-black text-gray-900">Recent Notifications</span>
                            {unreadCount > 0 && (
                                <span
                                    className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-black text-white bg-red-600 rounded-full"
                                    aria-label={`${unreadCount} unread notifications`}
                                >
                                    {unreadCount > 99 ? '99+' : unreadCount}
                                </span>
                            )}
                        </div>
                        {/* Unread label */}
                        <span className="text-[10px] text-gray-400 font-semibold shrink-0">
                            {loading ? '—' : `${unreadCount} unread`}
                        </span>
                    </div>

                    {/* Action row */}
                    {!loading && !error && notifications.length > 0 && (
                        <div className="flex items-center justify-end gap-2">
                            <button
                                onClick={markAllAsRead}
                                disabled={unreadCount === 0}
                                className="text-[10px] font-bold text-blue-600 hover:text-blue-700 disabled:text-gray-300 disabled:cursor-not-allowed transition cursor-pointer flex items-center gap-1"
                                title="Mark all notifications as read"
                                aria-label="Mark all notifications as read"
                            >
                                <FaCheck size={9} />
                                Mark all as read
                            </button>
                            <span className="text-gray-200 select-none">|</span>
                            <button
                                onClick={() => setShowDeleteAllDialog(true)}
                                className="text-[10px] font-bold text-rose-500 hover:text-rose-700 transition cursor-pointer flex items-center gap-1"
                                title="Delete all notifications"
                                aria-label="Delete all notifications"
                            >
                                <FaTrashAlt size={9} />
                                Delete all
                            </button>
                        </div>
                    )}
                </div>

                {/* ── Body ── */}
                {loading ? (
                    <div className="divide-y divide-gray-100 animate-pulse">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="p-3.5 flex items-start gap-2">
                                <div className="w-2 h-2 rounded-full bg-gray-200 mt-1.5 shrink-0" />
                                <div className="flex-1 space-y-1.5">
                                    <div className="h-3 bg-gray-100 rounded w-2/3" />
                                    <div className="h-2.5 bg-gray-100 rounded w-full" />
                                    <div className="h-2 bg-gray-100 rounded w-1/3" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : error ? (
                    <div className="p-6 text-center space-y-2">
                        <FaExclamationTriangle size={20} className="text-amber-400 mx-auto" />
                        <p className="text-xs font-semibold text-gray-600">Failed to load notifications</p>
                        <button
                            onClick={refresh}
                            className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 mx-auto cursor-pointer"
                            aria-label="Retry loading notifications"
                        >
                            <FaRedo size={10} /> Retry
                        </button>
                    </div>
                ) : notifications.length === 0 ? (
                    <div className="p-6 text-center space-y-1">
                        <FaBell size={20} className="text-gray-300 mx-auto mb-2" />
                        <p className="text-xs font-semibold text-gray-600">No notifications</p>
                        <p className="text-[11px] text-gray-400">You are all caught up.</p>
                    </div>
                ) : (
                    <div
                        className="divide-y divide-gray-100 overflow-y-auto"
                        style={{ maxHeight: `${maxVisible * 88}px` }}
                    >
                        {notifications.map(notif => {
                            const link = getNotificationLink(notif, user);
                            const badge = getScopeBadge(notif);
                            const isRead = notif.isRead;

                            return (
                                <div
                                    key={notif._id}
                                    className={`p-3.5 transition-colors group ${isRead ? 'bg-white hover:bg-gray-50/60' : 'bg-blue-50/20 hover:bg-blue-50/40'}`}
                                >
                                    {/* Row top: indicator + title + actions */}
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-start gap-2 min-w-0 flex-1">
                                            {/* Unread red dot */}
                                            <span
                                                className={`w-2 h-2 rounded-full shrink-0 mt-1.5 transition-colors ${isRead ? 'bg-transparent' : 'bg-red-500'}`}
                                                aria-label={isRead ? 'Read notification' : 'Unread notification'}
                                                role="img"
                                            />
                                            {/* Type icon */}
                                            <span className="shrink-0 mt-1">
                                                <NotificationTypeIcon notif={notif} />
                                            </span>
                                            {/* Title */}
                                            <h4 className={`text-xs font-semibold truncate leading-tight ${isRead ? 'text-gray-700' : 'text-gray-900 font-bold'}`}>
                                                {notif.title}
                                            </h4>
                                        </div>

                                        {/* Per-row action buttons (visible on hover) */}
                                        <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                            {/* Mark read / unread toggle */}
                                            {isRead ? (
                                                <button
                                                    onClick={() => markAsUnread(notif._id)}
                                                    className="p-1 rounded text-gray-400 hover:text-amber-600 hover:bg-amber-50 transition cursor-pointer"
                                                    title="Mark as unread"
                                                    aria-label="Mark notification as unread"
                                                >
                                                    <FaUndo size={10} />
                                                </button>
                                            ) : (
                                                <button
                                                    onClick={() => markAsRead(notif._id)}
                                                    className="p-1 rounded text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                                                    title="Mark as read"
                                                    aria-label="Mark notification as read"
                                                >
                                                    <FaCheck size={10} />
                                                </button>
                                            )}
                                            {/* Delete */}
                                            <button
                                                onClick={() => dismiss(notif._id)}
                                                className="p-1 rounded text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                                title="Delete notification"
                                                aria-label="Delete notification"
                                            >
                                                <FaTrashAlt size={10} />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Message body */}
                                    <p className="text-[11px] text-gray-500 leading-relaxed line-clamp-2 pl-[28px] mt-0.5">
                                        {notif.message}
                                    </p>

                                    {/* Footer: timestamp + badge + deep-link */}
                                    <div className="flex items-center justify-between pl-[28px] mt-1.5 gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span className="text-[10px] text-gray-400 shrink-0">
                                                {formatTimestamp(notif.createdAt)}
                                            </span>
                                            <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded shrink-0">
                                                {badge}
                                            </span>
                                        </div>
                                        {link && (
                                            <button
                                                type="button"
                                                onClick={(e) => handleActionClick(e, link, notif, isRead)}
                                                className="text-[10px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 shrink-0 cursor-pointer bg-transparent border-none p-0 focus:outline-hidden"
                                                title={`Navigate to ${link.label}`}
                                            >
                                                <span>{link.label}</span>
                                                <FaChevronRight size={7} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </>
    );
};

export default NotificationPanel;
