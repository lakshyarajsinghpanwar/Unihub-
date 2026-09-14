import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSearch, FaTimes, FaCheck, FaBan, FaCalendarAlt, FaPlaneDeparture
} from 'react-icons/fa';
import {
    HOSTEL_API,
    HostelPageHeader,
    HostelStatusPill,
    HostelEmptyState,
    HostelLoadingState,
    HostelErrorState,
    useAuthConfig,
    inputCls,
    labelCls,
    btnPrimary,
    btnSecondary,
    btnDanger,
    modalBackdrop,
    modalPanel
} from './HostelShared';

const LEAVE_STATUSES = ['All', 'Pending', 'Approved', 'Completed', 'Rejected', 'Cancelled'];

const HostelLeaves = () => {
    const [leaves, setLeaves] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [statusFilter, setStatusFilter] = useState('All');
    const [search, setSearch] = useState('');

    // Decision Modal State
    const [decisionModal, setDecisionModal] = useState(null); // { leave, action: 'approve' | 'reject' }
    const [decisionNote, setDecisionNote] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [completingId, setCompletingId] = useState(null);

    const config = useAuthConfig();

    const fetchLeaves = useCallback(async (isManual = false) => {
        if (isManual) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const params = {};
            if (statusFilter !== 'All') params.status = statusFilter;
            if (search.trim()) params.search = search.trim();

            const res = await axios.get(`${HOSTEL_API}/leaves`, { ...config, params });
            setLeaves(res.data || []);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load leave requests');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [statusFilter, search]);

    useEffect(() => {
        fetchLeaves();
    }, [fetchLeaves]);

    const openDecisionModal = (leave, action) => {
        setDecisionModal({ leave, action });
        setDecisionNote('');
    };

    const closeDecisionModal = () => {
        setDecisionModal(null);
        setDecisionNote('');
    };

    const handleSaveDecision = async (e) => {
        e.preventDefault();
        if (!decisionModal) return;
        setSubmitting(true);

        try {
            await axios.post(`${HOSTEL_API}/leaves/${decisionModal.leave._id}/decide`, {
                decision: decisionModal.action,
                note: decisionNote.trim()
            }, config);

            toast.success(`Leave request ${decisionModal.action === 'approve' ? 'approved' : 'rejected'}`);
            closeDecisionModal();
            fetchLeaves(false);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Decision failed');
        } finally {
            setSubmitting(false);
        }
    };

    const handleComplete = async (leaveId) => {
        if (completingId) return;
        setCompletingId(leaveId);
        try {
            await axios.post(`${HOSTEL_API}/leaves/${leaveId}/complete`, {}, config);
            toast.success('Leave marked complete — resident student returned');
            fetchLeaves(false);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not complete leave');
        } finally {
            setCompletingId(null);
        }
    };

    return (
        <div className="space-y-4">
            {/* Compact Header */}
            <HostelPageHeader
                title="Hostel Leave &amp; Outpass Requests"
                subtitle="Review, approve, or complete leave requests from students on your assigned floors."
                section="Hostel Management"
                onRefresh={() => fetchLeaves(true)}
                refreshing={refreshing}
            />

            {/* Filter Toolbar & Status Tabs */}
            <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-2xs space-y-3">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                    {/* Status Tabs */}
                    <div className="flex bg-gray-100 p-0.5 rounded-lg text-xs overflow-x-auto w-full sm:w-auto">
                        {LEAVE_STATUSES.map(s => (
                            <button
                                key={s}
                                onClick={() => setStatusFilter(s)}
                                className={`px-3 py-1.5 font-semibold rounded-md transition-colors whitespace-nowrap ${
                                    statusFilter === s
                                        ? 'bg-white text-gray-900 shadow-2xs font-bold'
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                {s}
                            </button>
                        ))}
                    </div>

                    {/* Search Input */}
                    <form
                        onSubmit={(e) => { e.preventDefault(); fetchLeaves(); }}
                        className="flex items-center gap-2 w-full sm:w-72"
                    >
                        <div className="relative flex-1">
                            <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                            <input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search name, enrollment, room..."
                                className={`${inputCls} pl-8`}
                            />
                        </div>
                        <button type="submit" className={btnPrimary}>
                            Search
                        </button>
                    </form>
                </div>
            </div>

            {/* Leaves List Panel */}
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                    <div>
                        <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                            Leave Requests ({leaves.length})
                        </h2>
                        <p className="text-[11px] text-gray-500">
                            Outpass permissions and overnight leave records
                        </p>
                    </div>
                </div>

                {loading ? (
                    <HostelLoadingState message="Loading hostel leave requests..." />
                ) : error ? (
                    <HostelErrorState message={error} onRetry={() => fetchLeaves(true)} />
                ) : leaves.length === 0 ? (
                    <HostelEmptyState
                        icon={<FaPlaneDeparture className="mx-auto text-3xl text-gray-300 mb-2" />}
                        title="No leave requests found"
                        message="No outpass or leave applications match this filter for your assigned floors."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/70 text-gray-600 font-semibold border-b border-gray-200">
                                    <th className="py-2.5 px-3">Resident</th>
                                    <th className="py-2.5 px-3">Enrollment</th>
                                    <th className="py-2.5 px-3">Type &amp; Reason</th>
                                    <th className="py-2.5 px-3">Duration (From → To)</th>
                                    <th className="py-2.5 px-3">Status</th>
                                    <th className="py-2.5 px-3 text-right">Workflow Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {leaves.map((l) => {
                                    const isPending = l.status === 'Pending';
                                    const isApproved = l.status === 'Approved';
                                    const isCompleting = completingId === l._id;
                                    return (
                                        <tr key={l._id} className="hover:bg-gray-50/80 transition-colors">
                                            <td className="py-2.5 px-3">
                                                <div className="font-semibold text-gray-900">{l.studentName || l.student?.name}</div>
                                                <div className="text-[11px] text-gray-500 font-normal">Room {l.roomNumber || '—'}</div>
                                            </td>
                                            <td className="py-2.5 px-3 font-mono font-bold text-blue-700">
                                                {l.enrollmentNo || l.student?.enrollmentNo || '—'}
                                            </td>
                                            <td className="py-2.5 px-3">
                                                <div className="font-semibold text-gray-800">{l.type}</div>
                                                <div className="text-[11px] text-gray-500 truncate max-w-xs">{l.reason}</div>
                                            </td>
                                            <td className="py-2.5 px-3 text-gray-700 whitespace-nowrap">
                                                <div className="flex items-center gap-1 font-medium">
                                                    <FaCalendarAlt className="text-gray-400 text-[10px]" />
                                                    <span>{new Date(l.fromDate).toLocaleDateString()} → {new Date(l.toDate).toLocaleDateString()}</span>
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-3">
                                                <HostelStatusPill status={l.status} />
                                            </td>
                                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                                {isPending ? (
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <button
                                                            onClick={() => openDecisionModal(l, 'approve')}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors"
                                                        >
                                                            <FaCheck className="text-[10px]" />
                                                            <span>Approve</span>
                                                        </button>
                                                        <button
                                                            onClick={() => openDecisionModal(l, 'reject')}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md transition-colors"
                                                        >
                                                            <FaBan className="text-[10px]" />
                                                            <span>Reject</span>
                                                        </button>
                                                    </div>
                                                ) : isApproved ? (
                                                    <button
                                                        onClick={() => handleComplete(l._id)}
                                                        disabled={isCompleting}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors disabled:opacity-50"
                                                    >
                                                        <span>{isCompleting ? 'Updating...' : 'Mark Returned'}</span>
                                                    </button>
                                                ) : (
                                                    <span className="text-[11px] text-gray-400">
                                                        {l.decidedBy ? `Decided by ${l.decidedBy.name}` : 'Closed'}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Decision Note Modal (Approve / Reject) */}
            {decisionModal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-gray-900">
                                    {decisionModal.action === 'approve' ? 'Approve Leave Request' : 'Reject Leave Request'}
                                </h3>
                                <p className="text-xs text-gray-500">
                                    {decisionModal.leave.studentName} ({decisionModal.leave.enrollmentNo})
                                </p>
                            </div>
                            <button
                                onClick={closeDecisionModal}
                                className="text-gray-400 hover:text-gray-600 p-1 rounded-md"
                            >
                                <FaTimes />
                            </button>
                        </div>

                        <form onSubmit={handleSaveDecision} className="p-5 space-y-4">
                            <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 text-xs text-gray-700 space-y-1">
                                <div><strong>Leave Type:</strong> {decisionModal.leave.type}</div>
                                <div><strong>Reason:</strong> {decisionModal.leave.reason}</div>
                                <div><strong>Duration:</strong> {new Date(decisionModal.leave.fromDate).toLocaleDateString()} to {new Date(decisionModal.leave.toDate).toLocaleDateString()}</div>
                            </div>

                            <div>
                                <label className={labelCls}>
                                    {decisionModal.action === 'approve' ? 'Approval Note (Optional)' : 'Rejection Reason *'}
                                </label>
                                <textarea
                                    rows={3}
                                    value={decisionNote}
                                    onChange={(e) => setDecisionNote(e.target.value)}
                                    placeholder={decisionModal.action === 'approve' ? 'e.g. Approved. Please report back before 8 PM.' : 'e.g. Insufficient attendance / Exam period'}
                                    className={inputCls}
                                    required={decisionModal.action === 'reject'}
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-200">
                                <button
                                    type="button"
                                    onClick={closeDecisionModal}
                                    className={btnSecondary}
                                    disabled={submitting}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className={decisionModal.action === 'approve' ? btnPrimary : btnDanger}
                                    disabled={submitting}
                                >
                                    {submitting
                                        ? 'Processing...'
                                        : decisionModal.action === 'approve'
                                        ? 'Confirm Approval'
                                        : 'Confirm Rejection'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default HostelLeaves;