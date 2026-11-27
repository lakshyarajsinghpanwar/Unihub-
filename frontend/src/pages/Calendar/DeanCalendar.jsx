import React, { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaGavel, FaCheck, FaTimes, FaEye, FaUndo,
    FaSpinner, FaCheckCircle, FaExclamationTriangle,
    FaArrowLeft, FaCalendarAlt, FaBuilding, FaUserTie,
    FaClock, FaRedo
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { getCategoryStyle } from '../../components/Calendar/calendarConstants';

const API = `${API_BASE_URL}/api/calendar`;

function StatusBadge({ status }) {
    let classes = 'bg-slate-100 text-slate-700 border-slate-200';
    if (status === 'Under Review' || status === 'Pending Review' || status === 'Draft') {
        classes = 'bg-amber-50 text-amber-800 border-amber-200';
    } else if (status === 'Published' || status === 'Approved') {
        classes = 'bg-emerald-50 text-emerald-800 border-emerald-200';
    } else if (status === 'Rejected') {
        classes = 'bg-rose-50 text-rose-800 border-rose-200';
    } else if (status === 'Changes Requested' || status === 'Revision Requested') {
        classes = 'bg-orange-50 text-orange-800 border-orange-200';
    }

    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border ${classes}`}>
            {status}
        </span>
    );
}

export default function DeanCalendar() {
    const { user } = useAuth();

    // View state: 'list' or 'preview'
    const [viewMode, setViewMode] = useState('list');
    const [selectedPlan, setSelectedPlan] = useState(null);
    const [previewEvents, setPreviewEvents] = useState([]);

    // Data lists
    const [data, setData] = useState({ pending: [], published: [], rejected: [], total: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Modal state: { type: 'approve' | 'reject' | 'request', plan }
    const [actionModal, setActionModal] = useState(null);
    const [comment, setComment] = useState('');
    const [processing, setProcessing] = useState(false);

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const deanRes = await axios.get(`${API}/events/dean`);
            setData(deanRes.data.data || { pending: [], published: [], rejected: [], total: 0 });
        } catch (err) {
            console.error('Failed to load Dean calendar approvals:', err);
            setError(err.response?.data?.message || 'Unable to load academic calendar approvals.');
            toast.error('Failed to load academic calendar approvals');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // Load preview events for a semester
    const loadPreviewEvents = async (plan) => {
        setLoading(true);
        try {
            const deptQuery = plan.department ? `&department=${encodeURIComponent(plan.department)}` : '';
            const res = await axios.get(`${API}/events/preview?academicYear=${plan.academicYearLabel}&semester=${plan.semesterName}${deptQuery}`);
            setPreviewEvents(res.data.data || []);
            setSelectedPlan(plan);
            setViewMode('preview');
        } catch (err) {
            toast.error('Failed to load calendar events preview');
        } finally {
            setLoading(false);
        }
    };

    const handleAction = async () => {
        if (!actionModal) return;
        setProcessing(true);
        try {
            const { type, plan } = actionModal;
            const endpoints = {
                approve: 'approve',
                reject: 'reject',
                request: 'request-changes'
            };
            const payload = {
                academicYear: plan.academicYearLabel,
                semesterName: plan.semesterName,
                department: plan.department,
                reason: comment.trim(),
                comment: comment.trim()
            };

            await axios.post(`${API}/semesters/${endpoints[type]}`, payload);

            toast.success(
                type === 'approve' ? 'Calendar plan approved & published' :
                type === 'reject' ? 'Calendar plan rejected' :
                'Revision request sent to HOD'
            );

            setActionModal(null);
            setComment('');
            if (viewMode === 'preview') setViewMode('list');
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <div className="w-full max-w-7xl mx-auto space-y-4 pb-16">
            {/* ─── LIST VIEW ─── */}
            {viewMode === 'list' && (
                <>
                    {/* Header */}
                    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-md bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shrink-0">
                                <FaGavel size={16} />
                            </div>
                            <div>
                                <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-tight">
                                    Academic Calendar Approvals
                                </h1>
                                <p className="text-xs text-slate-500 font-medium">
                                    Dean Office · {user?.name || 'Dean'} {user?.department ? `· ${user.department}` : ''}
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={fetchData}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition cursor-pointer shadow-2xs self-start sm:self-auto"
                        >
                            <FaRedo size={10} /> Refresh
                        </button>
                    </div>

                    {/* Error State */}
                    {error && (
                        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-center justify-between">
                            <div className="flex items-center gap-2 font-semibold">
                                <FaExclamationTriangle size={14} className="text-rose-600" />
                                {error}
                            </div>
                            <button
                                type="button"
                                onClick={fetchData}
                                className="px-2.5 py-1 bg-rose-600 text-white rounded font-bold hover:bg-rose-700 transition"
                            >
                                Retry
                            </button>
                        </div>
                    )}

                    {/* Loading State */}
                    {loading ? (
                        <div className="bg-white border border-slate-200 rounded-lg p-16 text-center shadow-xs">
                            <FaSpinner className="animate-spin text-blue-600 text-2xl mx-auto mb-2.5" />
                            <p className="text-xs font-semibold text-slate-600">
                                Loading academic calendar approvals…
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* PENDING FOR REVIEW SECTION */}
                            <div className="space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                            Pending For Review
                                        </h2>
                                        <span className="px-2 py-0.2 rounded-full text-[10px] font-black bg-blue-100 text-blue-800 border border-blue-200">
                                            {data.pending?.length || 0}
                                        </span>
                                    </div>
                                </div>

                                {data.pending?.length === 0 ? (
                                    <div className="p-8 text-center bg-white border border-slate-200 rounded-lg shadow-xs">
                                        <FaCheckCircle className="text-emerald-500 text-2xl mx-auto mb-2" />
                                        <div className="text-sm font-bold text-slate-800">
                                            All caught up! No pending academic calendars.
                                        </div>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            Department calendars submitted by HODs will appear here for formal review and approval.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-2.5">
                                        {data.pending.map((p, idx) => (
                                            <div
                                                key={idx}
                                                className="p-4 bg-white border border-slate-200 rounded-lg shadow-xs hover:border-slate-300 transition flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                                            >
                                                {/* Left: Department, Year & Semester */}
                                                <div className="flex items-center gap-3 min-w-[220px]">
                                                    <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0 text-base">
                                                        <FaBuilding />
                                                    </div>
                                                    <div>
                                                        <h3 className="font-bold text-sm text-slate-900 leading-tight">
                                                            {p.department || 'Department Calendar'}
                                                        </h3>
                                                        <div className="text-xs text-slate-500 font-medium mt-0.5 flex items-center gap-1.5">
                                                            <span>{p.academicYearLabel}</span>
                                                            <span className="text-slate-300">•</span>
                                                            <span className="text-blue-700 font-semibold">{p.semesterName}</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Middle: Submitted By, Submitted On, Event Count */}
                                                <div className="grid grid-cols-3 gap-4 border-y lg:border-y-0 lg:border-x border-slate-100 py-3 lg:py-0 lg:px-6 flex-1 text-xs">
                                                    <div>
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                                            Submitted By
                                                        </span>
                                                        <div className="flex items-center gap-1.5 font-semibold text-slate-800 mt-0.5 truncate">
                                                            <FaUserTie size={10} className="text-slate-400 shrink-0" />
                                                            <span className="truncate">{p.submittedByName || 'HOD'}</span>
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                                            Submitted On
                                                        </span>
                                                        <div className="flex items-center gap-1.5 font-semibold text-slate-700 mt-0.5">
                                                            <FaClock size={10} className="text-slate-400 shrink-0" />
                                                            <span>
                                                                {p.submittedAt ? new Date(p.submittedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                                            Events
                                                        </span>
                                                        <div className="flex items-center gap-1.5 font-bold text-slate-900 mt-0.5">
                                                            <FaCalendarAlt size={10} className="text-blue-600 shrink-0" />
                                                            <span>{p.totalEvents || 0} scheduled</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Right: Status & Action Buttons */}
                                                <div className="flex items-center justify-between lg:justify-end gap-2.5 shrink-0">
                                                    <StatusBadge status={p.status} />

                                                    <div className="flex items-center gap-1.5">
                                                        {/* View / Review: Eye icon ONLY */}
                                                        <button
                                                            type="button"
                                                            onClick={() => loadPreviewEvents(p)}
                                                            title="Review Calendar"
                                                            aria-label="Review Calendar"
                                                            className="p-2 text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition cursor-pointer"
                                                        >
                                                            <FaEye size={13} />
                                                        </button>

                                                        {/* Approve */}
                                                        <button
                                                            type="button"
                                                            onClick={() => setActionModal({ type: 'approve', plan: p })}
                                                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md transition shadow-2xs cursor-pointer"
                                                        >
                                                            <FaCheck size={10} /> Approve
                                                        </button>

                                                        {/* Send Back */}
                                                        <button
                                                            type="button"
                                                            onClick={() => setActionModal({ type: 'request', plan: p })}
                                                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-md transition cursor-pointer"
                                                        >
                                                            <FaUndo size={10} /> Send Back
                                                        </button>

                                                        {/* Reject */}
                                                        <button
                                                            type="button"
                                                            onClick={() => setActionModal({ type: 'reject', plan: p })}
                                                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md transition cursor-pointer"
                                                        >
                                                            <FaTimes size={10} /> Reject
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* DECISION HISTORY SECTION */}
                            <div className="space-y-2.5 pt-4">
                                <div className="flex items-center justify-between">
                                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                        Decision History
                                    </h2>
                                </div>

                                <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-xs">
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse text-xs">
                                            <thead>
                                                <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                                                    <th className="p-3">Department</th>
                                                    <th className="p-3">Academic Period</th>
                                                    <th className="p-3">Status</th>
                                                    <th className="p-3">Decision / Notes</th>
                                                    <th className="p-3">Date</th>
                                                    <th className="p-3 text-right">Action</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {[...(data.published || []), ...(data.rejected || [])].length === 0 ? (
                                                    <tr>
                                                        <td colSpan={6} className="p-6 text-center text-slate-400">
                                                            No decision history recorded yet.
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    [...(data.published || []), ...(data.rejected || [])].map((p, idx) => (
                                                        <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                                                            <td className="p-3 font-bold text-slate-900">
                                                                <div className="flex items-center gap-2">
                                                                    <FaBuilding size={11} className="text-blue-600 shrink-0" />
                                                                    <span>{p.department || 'Department'}</span>
                                                                </div>
                                                            </td>
                                                            <td className="p-3 font-semibold text-slate-700">
                                                                {p.academicYearLabel} · {p.semesterName}
                                                                <span className="text-[10px] text-slate-400 font-normal ml-1">
                                                                    ({p.totalEvents} events)
                                                                </span>
                                                            </td>
                                                            <td className="p-3">
                                                                <StatusBadge status={p.status} />
                                                            </td>
                                                            <td className="p-3 max-w-xs truncate text-slate-600">
                                                                {p.approvedByName ? `Approved by ${p.approvedByName}` : ''}
                                                                {p.rejectionReason && <span className="text-rose-600 font-medium">Reason: {p.rejectionReason}</span>}
                                                                {p.changesRequested && <span className="text-amber-700 font-medium">Notes: {p.changesRequested}</span>}
                                                                {!p.approvedByName && !p.rejectionReason && !p.changesRequested ? '—' : ''}
                                                            </td>
                                                            <td className="p-3 text-slate-500 font-mono">
                                                                {p.approvedAt ? new Date(p.approvedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) :
                                                                 p.submittedAt ? new Date(p.submittedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                                                            </td>
                                                            <td className="p-3 text-right">
                                                                {/* View action: Eye icon ONLY */}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => loadPreviewEvents(p)}
                                                                    title="View Details"
                                                                    aria-label="View Details"
                                                                    className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                                                                >
                                                                    <FaEye size={12} />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </>
                    )}
                </>
            )}

            {/* ─── PREVIEW & REVIEW DECISION VIEW ─── */}
            {viewMode === 'preview' && selectedPlan && (
                <div className="space-y-4">
                    {/* Header */}
                    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => setViewMode('list')}
                                className="p-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md text-slate-600 hover:text-slate-900 transition cursor-pointer"
                                title="Back to Approvals List"
                            >
                                <FaArrowLeft size={13} />
                            </button>
                            <div>
                                <h2 className="text-base font-bold text-slate-900">
                                    {selectedPlan.department || 'Department'} · {selectedPlan.academicYearLabel} · {selectedPlan.semesterName}
                                </h2>
                                <p className="text-xs text-slate-500 font-medium mt-0.5 flex items-center gap-2">
                                    <span>Submitted by {selectedPlan.submittedByName || 'HOD'}</span>
                                    <span className="text-slate-300">•</span>
                                    <StatusBadge status={selectedPlan.status} />
                                </p>
                            </div>
                        </div>

                        {/* Decision actions if under review */}
                        {selectedPlan.status === 'Under Review' && (
                            <div className="flex items-center gap-2 self-start sm:self-auto">
                                <button
                                    type="button"
                                    onClick={() => setActionModal({ type: 'approve', plan: selectedPlan })}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-md transition shadow-2xs cursor-pointer"
                                >
                                    <FaCheck size={11} /> Approve & Publish
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActionModal({ type: 'request', plan: selectedPlan })}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold rounded-md transition cursor-pointer"
                                >
                                    <FaUndo size={10} /> Send Back
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActionModal({ type: 'reject', plan: selectedPlan })}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-md transition cursor-pointer"
                                >
                                    <FaTimes size={10} /> Reject
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Preview Events List */}
                    <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
                        <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                Scheduled Events ({previewEvents.length})
                            </h3>
                        </div>

                        {previewEvents.length === 0 ? (
                            <div className="p-8 text-center text-slate-400 text-xs">
                                No events scheduled in this academic calendar.
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {previewEvents.map((evt) => {
                                    const style = getCategoryStyle(evt.eventCategory);
                                    return (
                                        <div
                                            key={evt._id}
                                            className={`p-3 rounded-md border flex items-center gap-3 ${
                                                style.bg
                                            } ${style.border} ${style.borderLeft} border-l-[3px]`}
                                        >
                                            <div className="px-2.5 py-1 rounded bg-white font-mono font-bold text-xs text-slate-800 border border-slate-200 shrink-0 min-w-[70px] text-center">
                                                {new Date(evt.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="text-xs font-bold text-slate-900 truncate">
                                                    {evt.title}
                                                </div>
                                                <div className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">
                                                    <span className={`font-semibold ${style.text}`}>{evt.eventCategory}</span>
                                                    {evt.eventType ? ` • ${evt.eventType}` : ''}
                                                    {evt.venue ? ` • 📍 ${evt.venue}` : ''}
                                                    {evt.description ? ` • ${evt.description}` : ''}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ─── ACTION REASON CONFIRMATION MODAL ─── */}
            {actionModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
                    onClick={() => setActionModal(null)}
                    role="dialog"
                    aria-modal="true"
                >
                    <div
                        className="bg-white w-full max-w-md rounded-xl shadow-xl border border-slate-200 p-5 space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">
                                {actionModal.type === 'approve' && 'Approve Academic Calendar'}
                                {actionModal.type === 'reject' && 'Reject Academic Calendar'}
                                {actionModal.type === 'request' && 'Send Back for Revision'}
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                {actionModal.plan.department || 'Department'} · {actionModal.plan.academicYearLabel} · {actionModal.plan.semesterName}
                            </p>
                        </div>

                        {actionModal.type === 'approve' ? (
                            <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-md text-emerald-900 text-xs leading-relaxed font-medium">
                                <strong>Publication Confirmation:</strong> Approving this calendar will officially publish all scheduled events across faculty, students, and staff timetables.
                            </div>
                        ) : (
                            <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-md text-amber-900 text-xs leading-relaxed font-medium">
                                {actionModal.type === 'request'
                                    ? 'Specify revision instructions for the HOD so they can make required corrections and resubmit.'
                                    : 'Please provide a clear justification for rejecting this department calendar submission.'}
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                {actionModal.type === 'approve' ? 'Comments (Optional)' : 'Instructions / Justification *'}
                            </label>
                            <textarea
                                value={comment}
                                onChange={(e) => setComment(e.target.value)}
                                placeholder={actionModal.type === 'approve' ? 'Optional remarks for HOD...' : 'Enter explanation...'}
                                rows={3}
                                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => {
                                    setActionModal(null);
                                    setComment('');
                                }}
                                className="px-3.5 py-1.5 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-md hover:bg-slate-100 transition cursor-pointer"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                onClick={handleAction}
                                disabled={processing || (actionModal.type !== 'approve' && !comment.trim())}
                                className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white rounded-md transition shadow-2xs cursor-pointer disabled:opacity-50 ${
                                    actionModal.type === 'approve' ? 'bg-emerald-600 hover:bg-emerald-700' :
                                    actionModal.type === 'reject' ? 'bg-rose-600 hover:bg-rose-700' :
                                    'bg-amber-600 hover:bg-amber-700'
                                }`}
                            >
                                {processing && <FaSpinner size={10} className="animate-spin" />}
                                Confirm Decision
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
