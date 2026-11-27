import { useState, useEffect, useRef } from 'react';
import API_BASE_URL from '../../config/api.js';
import {
    FaBullhorn, FaPlus, FaSearch, FaEye, FaTrash, FaTimes,
    FaSpinner, FaExclamationCircle, FaCheckCircle, FaInfoCircle,
    FaUsers, FaUserGraduate, FaBuilding, FaSync
} from 'react-icons/fa';
import axios from 'axios';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';

const API_BASE = `${API_BASE_URL}/api/notifications`;

// ─── Helper: format date compactly ───────────────────────────────────────────
const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

// ─── Helper: derive audience label from a notification record ────────────────
const getAudienceLabel = (item) => {
    if (item.targetDivision) return `Division ${item.targetDivision}`;
    if (item.targetDepartment) return item.targetDepartment;
    if (item.targetPosition) return `${item.targetPosition}s`;
    return 'All Students';
};

// ─── SUBCOMPONENT: AnnouncementHeader ────────────────────────────────────────
const AnnouncementHeader = ({ user, onNewClick }) => (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center flex-shrink-0">
                <FaBullhorn size={17} />
            </div>
            <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">Announcements</h1>
                <p className="text-xs text-slate-500 font-medium">
                    Manage announcements for your authorized students
                </p>
            </div>
        </div>
        <div className="flex items-center gap-3">
            {user?.name && (
                <div className="hidden sm:flex flex-col items-end">
                    <span className="text-xs font-semibold text-slate-800">{user.name}</span>
                    <span className="text-[11px] text-slate-400">{user.facultyPosition} • {user.department}</span>
                </div>
            )}
            <button
                type="button"
                onClick={onNewClick}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm transition-colors"
            >
                <FaPlus size={11} /> New Announcement
            </button>
        </div>
    </div>
);

// ─── SUBCOMPONENT: AnnouncementToolbar ───────────────────────────────────────
const AnnouncementToolbar = ({ total, searchTerm, setSearchTerm, onRefresh, loading }) => (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 border-b border-slate-200 bg-slate-50/60">
        <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Sent Announcements</span>
            <span className="px-2 py-0.5 bg-slate-200 text-slate-700 text-[11px] font-bold rounded-full">{total}</span>
        </div>
        <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-56">
                <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={11} />
                <input
                    type="text"
                    placeholder="Search announcements..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="w-full h-8 pl-7 pr-2.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors"
                />
            </div>
            <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-500 hover:text-blue-600 hover:border-blue-400 transition-colors disabled:opacity-50"
                title="Refresh"
            >
                <FaSync size={11} className={loading ? 'animate-spin' : ''} />
            </button>
        </div>
    </div>
);

// ─── SUBCOMPONENT: AnnouncementRow ───────────────────────────────────────────
const AnnouncementRow = ({ item, isEven, onView, onDelete, canDelete }) => {
    const audienceLabel = getAudienceLabel(item);
    const isDivision = !!item.targetDivision;
    const isDept = !!item.targetDepartment;

    return (
        <tr className={`group transition-colors hover:bg-slate-50/80 ${isEven ? 'bg-white' : 'bg-slate-50/30'}`}>
            <td className="py-2.5 px-4">
                <div className="font-semibold text-xs text-slate-900 truncate max-w-[220px]" title={item.title}>
                    {item.title}
                </div>
                <div className="text-[11px] text-slate-400 truncate max-w-[220px] mt-0.5" title={item.message}>
                    {item.message}
                </div>
            </td>
            <td className="py-2.5 px-4">
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                    isDivision
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : isDept
                            ? 'bg-violet-50 text-violet-700 border-violet-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}>
                    {isDivision
                        ? <FaUserGraduate size={9} />
                        : isDept
                            ? <FaBuilding size={9} />
                            : <FaUsers size={9} />
                    }
                    {audienceLabel}
                </span>
            </td>
            <td className="py-2.5 px-4 text-[11px] text-slate-500 whitespace-nowrap">
                {formatDate(item.createdAt)}
            </td>
            <td className="py-2.5 px-4">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <FaCheckCircle size={9} /> Sent
                </span>
            </td>
            <td className="py-2.5 px-4">
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={() => onView(item)}
                        className="h-7 w-7 flex items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300 transition-colors"
                        title="View Announcement"
                        aria-label="View Announcement"
                    >
                        <FaEye size={11} />
                    </button>
                    {canDelete && (
                        <button
                            type="button"
                            onClick={() => onDelete(item)}
                            className="h-7 w-7 flex items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-300 transition-colors"
                            title="Delete Announcement"
                            aria-label="Delete Announcement"
                        >
                            <FaTrash size={10} />
                        </button>
                    )}
                </div>
            </td>
        </tr>
    );
};

// ─── SUBCOMPONENT: AnnouncementTable ─────────────────────────────────────────
const AnnouncementTable = ({ notifications, onView, onDelete, canDelete }) => (
    <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
            <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-2.5 px-4">Announcement</th>
                    <th className="py-2.5 px-4">Audience</th>
                    <th className="py-2.5 px-4">Created</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 w-20">Actions</th>
                </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
                {notifications.map((item, idx) => (
                    <AnnouncementRow
                        key={item._id}
                        item={item}
                        isEven={idx % 2 === 0}
                        onView={onView}
                        onDelete={onDelete}
                        canDelete={canDelete}
                    />
                ))}
            </tbody>
        </table>
    </div>
);

// ─── SUBCOMPONENT: AnnouncementDetailModal ───────────────────────────────────
const AnnouncementDetailModal = ({ item, onClose }) => {
    if (!item) return null;
    return (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
            <div
                className="bg-white rounded-xl w-full max-w-lg shadow-2xl overflow-hidden"
                onClick={e => e.stopPropagation()}
            >
                {/* Modal Header */}
                <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50/60">
                    <div className="flex items-center gap-2.5">
                        <FaBullhorn className="text-blue-600" size={15} />
                        <h2 className="text-sm font-bold text-slate-900">Announcement Details</h2>
                    </div>
                    <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 transition-colors">
                        <FaTimes size={16} />
                    </button>
                </div>

                {/* Content */}
                <div className="px-5 py-4 space-y-4">
                    <div>
                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Title</p>
                        <p className="text-sm font-bold text-slate-900">{item.title}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Audience</p>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                {getAudienceLabel(item)}
                            </span>
                        </div>
                        <div>
                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Status</p>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <FaCheckCircle size={10} /> Sent
                            </span>
                        </div>
                        {item.createdBy && (
                            <div>
                                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Sent by</p>
                                <p className="text-xs font-semibold text-slate-800">{item.createdBy.name || '—'}</p>
                            </div>
                        )}
                        <div>
                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Created on</p>
                            <p className="text-xs text-slate-700">{formatDate(item.createdAt)}</p>
                        </div>
                    </div>
                    <div>
                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Message</p>
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-800 leading-relaxed whitespace-pre-wrap max-h-48 overflow-y-auto">
                            {item.message}
                        </div>
                    </div>
                </div>

                <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/60 flex justify-end">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

// ─── SUBCOMPONENT: DeleteConfirmModal ────────────────────────────────────────
const DeleteConfirmModal = ({ item, onConfirm, onCancel, isDeleting }) => {
    if (!item) return null;
    return (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onCancel}>
            <div
                className="bg-white rounded-xl w-full max-w-sm shadow-2xl overflow-hidden"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-200 bg-rose-50/60">
                    <FaExclamationCircle className="text-rose-600" size={15} />
                    <h2 className="text-sm font-bold text-slate-900">Delete Announcement</h2>
                </div>
                <div className="px-5 py-4">
                    <p className="text-xs text-slate-700">
                        Are you sure you want to delete{' '}
                        <span className="font-bold">"{item.title}"</span>?
                        This action cannot be undone.
                    </p>
                </div>
                <div className="px-5 py-3 border-t border-slate-200 flex justify-end gap-2">
                    <button type="button" onClick={onCancel}
                        className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">
                        Cancel
                    </button>
                    <button type="button" onClick={onConfirm} disabled={isDeleting}
                        className="flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors">
                        {isDeleting ? <FaSpinner className="animate-spin" size={11} /> : <FaTrash size={10} />}
                        {isDeleting ? 'Deleting...' : 'Delete'}
                    </button>
                </div>
            </div>
        </div>
    );
};

// ─── SUBCOMPONENT: AnnouncementComposer (Modal) ───────────────────────────────
const AnnouncementComposer = ({ user, onClose, onSuccess }) => {
    const token = localStorage.getItem('token');
    const auth = { headers: { Authorization: `Bearer ${token}` } };

    const [step, setStep] = useState('compose'); // 'compose' | 'confirm'
    const [sending, setSending] = useState(false);
    const [errors, setErrors] = useState({});
    const [form, setForm] = useState({ title: '', targetDivision: '', message: '' });

    const messageRef = useRef(null);

    // Build audience options from user context
    const audienceOptions = [];

    // Divisions the user is assigned to
    const userDivisions = user?.divisions || [];
    if (userDivisions.length > 0) {
        userDivisions.forEach(div => {
            audienceOptions.push({ value: div, label: `Division ${div}`, type: 'division' });
        });
    }

    // "All My Students" option — only if user has at least one division
    if (userDivisions.length > 0) {
        audienceOptions.unshift({ value: 'all', label: 'All My Students', type: 'all' });
    }

    // HOD/Dean: can target department
    if (['HOD', 'Dean'].includes(user?.facultyPosition) && user?.department) {
        audienceOptions.unshift({ value: '__dept__', label: `All Students — ${user.department}`, type: 'dept' });
    }

    const validate = () => {
        const errs = {};
        if (!form.title.trim()) errs.title = 'Title is required';
        if (!form.targetDivision) errs.targetDivision = 'Please select an audience';
        if (!form.message.trim()) errs.message = 'Message is required';
        if (form.message.trim().length < 10) errs.message = 'Message must be at least 10 characters';
        return errs;
    };

    const handleProceedToConfirm = () => {
        const errs = validate();
        if (Object.keys(errs).length > 0) { setErrors(errs); return; }
        setErrors({});
        setStep('confirm');
    };

    const handleSend = async () => {
        setSending(true);
        try {
            const selectedOpt = audienceOptions.find(o => o.value === form.targetDivision);
            const payload = {
                title: form.title.trim(),
                message: form.message.trim(),
                targetRole: 'student',
            };

            if (selectedOpt?.type === 'division') {
                payload.targetDivision = form.targetDivision;
                if (user?.department) payload.targetDepartment = user.department;
            } else if (selectedOpt?.type === 'dept') {
                payload.targetDepartment = user.department;
            }
            // 'all' sends to all students in user's authorized scope (no extra filter)

            await axios.post(API_BASE, payload, auth);
            toast.success('Announcement sent successfully');
            onSuccess();
            onClose();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to send announcement');
        } finally {
            setSending(false);
        }
    };

    const selectedOpt = audienceOptions.find(o => o.value === form.targetDivision);
    const charCount = form.message.length;

    return (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
            <div
                className="bg-white rounded-xl w-full max-w-lg shadow-2xl overflow-hidden"
                onClick={e => e.stopPropagation()}
            >
                {/* Modal Header */}
                <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50/60">
                    <div className="flex items-center gap-2.5">
                        <FaBullhorn className="text-blue-600" size={15} />
                        <div>
                            <h2 className="text-sm font-bold text-slate-900">
                                {step === 'confirm' ? 'Confirm & Broadcast' : 'New Announcement'}
                            </h2>
                            <p className="text-[11px] text-slate-400">
                                {step === 'confirm'
                                    ? 'Review before publishing'
                                    : 'Communicate with your authorized students'}
                            </p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 transition-colors">
                        <FaTimes size={16} />
                    </button>
                </div>

                {/* COMPOSE STEP */}
                {step === 'compose' && (
                    <form
                        onSubmit={e => { e.preventDefault(); handleProceedToConfirm(); }}
                        className="px-5 py-4 space-y-4"
                    >
                        {/* Title */}
                        <div>
                            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                                Title <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                placeholder="e.g., Exam Schedule Change"
                                maxLength={120}
                                value={form.title}
                                onChange={e => { setForm(p => ({ ...p, title: e.target.value })); setErrors(p => ({ ...p, title: '' })); }}
                                className={`w-full h-9 px-3 bg-white border rounded-lg text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors ${errors.title ? 'border-rose-400 bg-rose-50/30' : 'border-slate-300'}`}
                            />
                            {errors.title && (
                                <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1">
                                    <FaExclamationCircle size={10} /> {errors.title}
                                </p>
                            )}
                        </div>

                        {/* Audience */}
                        <div>
                            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                                Audience <span className="text-rose-500">*</span>
                            </label>
                            {audienceOptions.length === 0 ? (
                                <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                                    <FaInfoCircle className="text-amber-600 flex-shrink-0" size={12} />
                                    No authorized audiences found. You may not have divisions assigned yet.
                                </div>
                            ) : (
                                <select
                                    value={form.targetDivision}
                                    onChange={e => { setForm(p => ({ ...p, targetDivision: e.target.value })); setErrors(p => ({ ...p, targetDivision: '' })); }}
                                    className={`w-full h-9 px-3 bg-white border rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors ${errors.targetDivision ? 'border-rose-400 bg-rose-50/30' : 'border-slate-300'}`}
                                >
                                    <option value="">— Select audience —</option>
                                    {audienceOptions.map(opt => (
                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                    ))}
                                </select>
                            )}
                            {errors.targetDivision && (
                                <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1">
                                    <FaExclamationCircle size={10} /> {errors.targetDivision}
                                </p>
                            )}
                            {selectedOpt && (
                                <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1.5">
                                    <FaInfoCircle className="text-blue-500" size={10} />
                                    Targeting: <strong className="text-slate-700">{selectedOpt.label}</strong>
                                </p>
                            )}
                        </div>

                        {/* Message */}
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                                    Message <span className="text-rose-500">*</span>
                                </label>
                                <span className={`text-[11px] ${charCount > 1000 ? 'text-rose-500' : 'text-slate-400'}`}>
                                    {charCount}/1000
                                </span>
                            </div>
                            <textarea
                                ref={messageRef}
                                placeholder="Enter the announcement details for your students..."
                                maxLength={1000}
                                rows={5}
                                value={form.message}
                                onChange={e => { setForm(p => ({ ...p, message: e.target.value })); setErrors(p => ({ ...p, message: '' })); }}
                                className={`w-full px-3 py-2.5 bg-white border rounded-lg text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors resize-none ${errors.message ? 'border-rose-400 bg-rose-50/30' : 'border-slate-300'}`}
                            />
                            {errors.message && (
                                <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1">
                                    <FaExclamationCircle size={10} /> {errors.message}
                                </p>
                            )}
                        </div>

                        {/* Actions */}
                        <div className="flex justify-end gap-2 pt-1">
                            <button type="button" onClick={onClose}
                                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={audienceOptions.length === 0}
                                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg transition-colors"
                            >
                                Review & Confirm
                            </button>
                        </div>
                    </form>
                )}

                {/* CONFIRM STEP */}
                {step === 'confirm' && (
                    <div className="px-5 py-4 space-y-4">
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800 flex items-start gap-2">
                            <FaInfoCircle className="text-amber-600 flex-shrink-0 mt-0.5" size={12} />
                            This announcement will be delivered to all students in the selected audience. Please review before broadcasting.
                        </div>

                        <div className="space-y-3">
                            <div className="flex justify-between items-start border-b border-slate-100 pb-2.5">
                                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Title</span>
                                <span className="text-xs font-bold text-slate-900 text-right max-w-[65%]">{form.title}</span>
                            </div>
                            <div className="flex justify-between items-start border-b border-slate-100 pb-2.5">
                                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Audience</span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                    {selectedOpt?.label}
                                </span>
                            </div>
                            <div className="flex justify-between items-start border-b border-slate-100 pb-2.5">
                                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Sent by</span>
                                <span className="text-xs text-slate-700">{user?.name} • {user?.facultyPosition}</span>
                            </div>
                        </div>

                        <div>
                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Message</p>
                            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-800 leading-relaxed whitespace-pre-wrap max-h-36 overflow-y-auto">
                                {form.message}
                            </div>
                        </div>

                        <div className="flex justify-between gap-2 pt-1">
                            <button type="button" onClick={() => setStep('compose')}
                                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">
                                ← Edit
                            </button>
                            <div className="flex gap-2">
                                <button type="button" onClick={onClose}
                                    className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSend}
                                    disabled={sending}
                                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors"
                                >
                                    {sending ? <FaSpinner className="animate-spin" size={11} /> : <FaBullhorn size={11} />}
                                    {sending ? 'Broadcasting...' : 'Confirm & Broadcast'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

// ─── MAIN COMPONENT: FacultyAnnouncements ────────────────────────────────────
const FacultyAnnouncements = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');

    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');

    // Modal state
    const [showComposer, setShowComposer] = useState(false);
    const [viewItem, setViewItem] = useState(null);
    const [deleteItem, setDeleteItem] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Faculty positions that can delete their own notifications
    const ADMIN_POSITIONS = ['HOD', 'Dean'];
    const canDelete = ADMIN_POSITIONS.includes(user?.facultyPosition) || user?.role === 'admin';

    useEffect(() => {
        fetchNotifications();
    }, []);

    const fetchNotifications = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await axios.get(`${API_BASE}/sent`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setNotifications(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error('Failed to fetch notifications:', err);
            setError('Failed to load announcements. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteItem) return;
        setIsDeleting(true);
        try {
            await axios.delete(`${API_BASE}/${deleteItem._id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            toast.success('Announcement deleted');
            setNotifications(prev => prev.filter(n => n._id !== deleteItem._id));
            setDeleteItem(null);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to delete announcement');
        } finally {
            setIsDeleting(false);
        }
    };

    // Client-side search filter (title and message text)
    const filtered = notifications.filter(n =>
        n.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        n.message?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        getAudienceLabel(n).toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="max-w-6xl mx-auto py-6 px-4 pb-24 font-sans text-slate-800">
            {/* Header */}
            <AnnouncementHeader user={user} onNewClick={() => setShowComposer(true)} />

            {/* Main Content Card */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                {/* Toolbar */}
                <AnnouncementToolbar
                    total={notifications.length}
                    searchTerm={searchTerm}
                    setSearchTerm={setSearchTerm}
                    onRefresh={fetchNotifications}
                    loading={loading}
                />

                {/* Body */}
                {loading ? (
                    /* Loading skeleton */
                    <div className="p-4 space-y-2.5">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="animate-pulse flex items-center gap-4">
                                <div className="h-8 bg-slate-100 rounded flex-1" />
                                <div className="h-8 bg-slate-100 rounded w-28" />
                                <div className="h-8 bg-slate-100 rounded w-20" />
                                <div className="h-8 bg-slate-100 rounded w-16" />
                                <div className="h-8 bg-slate-100 rounded w-14" />
                            </div>
                        ))}
                    </div>
                ) : error ? (
                    /* Error state */
                    <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
                        <FaExclamationCircle className="text-rose-400" size={24} />
                        <div>
                            <p className="text-sm font-semibold text-slate-700">Failed to load announcements</p>
                            <p className="text-xs text-slate-400 mt-0.5">{error}</p>
                        </div>
                        <button
                            type="button"
                            onClick={fetchNotifications}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold transition-colors"
                        >
                            <FaSync size={10} /> Retry
                        </button>
                    </div>
                ) : filtered.length === 0 ? (
                    /* Empty state */
                    <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
                        <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center">
                            <FaBullhorn className="text-slate-400" size={18} />
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-slate-700">
                                {searchTerm ? 'No announcements match your search' : 'No announcements yet'}
                            </p>
                            <p className="text-xs text-slate-400 mt-0.5 max-w-xs">
                                {searchTerm
                                    ? 'Try a different search term or clear the filter.'
                                    : 'Create your first announcement to communicate with your students.'}
                            </p>
                        </div>
                        {!searchTerm && (
                            <button
                                type="button"
                                onClick={() => setShowComposer(true)}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors"
                            >
                                <FaPlus size={10} /> New Announcement
                            </button>
                        )}
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm('')}
                                className="text-xs text-blue-600 hover:underline font-medium"
                            >
                                Clear search
                            </button>
                        )}
                    </div>
                ) : (
                    /* Announcement table */
                    <AnnouncementTable
                        notifications={filtered}
                        onView={setViewItem}
                        onDelete={setDeleteItem}
                        canDelete={canDelete}
                    />
                )}
            </div>

            {/* Modals */}
            {showComposer && (
                <AnnouncementComposer
                    user={user}
                    onClose={() => setShowComposer(false)}
                    onSuccess={fetchNotifications}
                />
            )}

            {viewItem && (
                <AnnouncementDetailModal
                    item={viewItem}
                    onClose={() => setViewItem(null)}
                />
            )}

            {deleteItem && (
                <DeleteConfirmModal
                    item={deleteItem}
                    onConfirm={handleDelete}
                    onCancel={() => setDeleteItem(null)}
                    isDeleting={isDeleting}
                />
            )}
        </div>
    );
};

export default FacultyAnnouncements;
