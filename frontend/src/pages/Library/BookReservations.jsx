import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { FaBookmark, FaSearch, FaCheck, FaTimes, FaBan, FaBook, FaSpinner, FaEye } from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, formatDate, userLabel, LibraryHeader, LibraryMetricStrip,
    inputCls, labelCls, btnPrimary, btnGhost, btnSuccess, btnDanger, btnIcon, EmptyRow, LoadingRow,
    modalBackdrop, modalPanel, LibraryErrorState
} from './LibraryShared';

const BookReservations = () => {
    const config = useAuthConfig();
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [status, setStatus] = useState('');
    const [search, setSearch] = useState('');
    const [actionId, setActionId] = useState(null);
    const [rejectTarget, setRejectTarget] = useState(null);
    const [rejectReason, setRejectReason] = useState('');
    const [detailTarget, setDetailTarget] = useState(null);
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams();
            if (status) params.set('status', status);
            if (search.trim()) params.set('search', search.trim());
            const res = await fetch(`${LIBRARY_API}/reservations?${params.toString()}`, config);
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Failed to load reservations');
            setRows(Array.isArray(json) ? json : []);
        } catch (err) {
            setError(err.message || 'Failed to load reservations');
            toast.error(err.message || 'Failed to load reservations');
        } finally {
            setLoading(false);
        }
    }, [config, status, search]);

    useEffect(() => {
        const t = setTimeout(load, 300);
        return () => clearTimeout(t);
    }, [load]);

    const post = async (url, body = {}) => {
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...config.headers },
            body: JSON.stringify(body)
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.message || 'Request failed');
        return json;
    };

    const approve = async (r) => {
        setActionId(r._id);
        try {
            await post(`${LIBRARY_API}/reservations/${r._id}/approve`);
            toast.success('Reservation approved and copy placed on hold');
            load();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setActionId(null);
        }
    };

    const issue = async (r) => {
        setActionId(r._id);
        try {
            await post(`${LIBRARY_API}/reservations/${r._id}/issue`);
            toast.success('Book successfully issued from reservation');
            load();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setActionId(null);
        }
    };

    const cancel = async (r) => {
        if (!window.confirm('Are you sure you want to cancel this approved reservation and release any assigned copy?')) {
            return;
        }
        setActionId(r._id);
        try {
            await post(`${LIBRARY_API}/reservations/${r._id}/cancel`, { reason: 'Cancelled by librarian' });
            toast.success('Reservation cancelled');
            load();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setActionId(null);
        }
    };

    const doReject = async () => {
        if (!rejectTarget) return;
        setSaving(true);
        try {
            await post(`${LIBRARY_API}/reservations/${rejectTarget._id}/reject`, { reason: rejectReason || 'Rejected by librarian' });
            toast.success('Reservation rejected');
            setRejectTarget(null);
            load();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    const counts = {
        all: rows.length,
        pending: rows.filter(r => r.status === 'Pending').length,
        approved: rows.filter(r => r.status === 'Approved').length,
        issued: rows.filter(r => r.status === 'Issued').length,
        other: rows.filter(r => ['Cancelled', 'Rejected', 'Expired'].includes(r.status)).length
    };

    const metricItems = [
        { label: 'Total Reservations', value: counts.all, color: 'text-gray-900', subtext: 'records' },
        { label: 'Pending Approval', value: counts.pending, color: 'text-amber-700', subtext: 'requires review' },
        { label: 'Approved (Hold)', value: counts.approved, color: 'text-sky-700', subtext: 'awaiting issue' },
        { label: 'Issued to Member', value: counts.issued, color: 'text-emerald-700', subtext: 'fulfilled' },
        { label: 'Resolved / Cancelled', value: counts.other, color: 'text-gray-500', subtext: 'history' }
    ];

    return (
        <div className="space-y-4">
            {/* Header */}
            <LibraryHeader
                title="Book Reservations"
                subtitle="Manage hold requests submitted by students and faculty when titles are out on loan."
            />

            {/* Compact Metric Strip */}
            <LibraryMetricStrip items={metricItems} />

            {/* Compact Filter Toolbar */}
            <div className="bg-white border border-gray-200/90 rounded-xl p-2.5 flex items-center justify-between gap-2.5 flex-wrap shadow-2xs">
                <div className="relative flex-1 min-w-[240px]">
                    <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                    <input
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search member name, enrollment, book title, ID…"
                        className={`${inputCls} pl-8 py-1 text-xs`}
                    />
                </div>

                <select
                    value={status}
                    onChange={e => setStatus(e.target.value)}
                    className={`${inputCls} w-48 py-1 text-xs`}
                >
                    <option value="">All Statuses ({counts.all})</option>
                    <option value="Pending">Pending ({counts.pending})</option>
                    <option value="Approved">Approved ({counts.approved})</option>
                    <option value="Issued">Issued ({counts.issued})</option>
                    <option value="Cancelled">Cancelled</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Expired">Expired</option>
                </select>
            </div>

            {/* Error State */}
            {error && <LibraryErrorState message={error} onRetry={load} />}

            {/* Reservations Table */}
            <div className="bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                        <thead className="bg-gray-50/80 text-gray-500 font-semibold border-b border-gray-200 uppercase tracking-wider text-[10px]">
                            <tr>
                                <th className="px-3.5 py-2.5">Book Title & Identification</th>
                                <th className="px-3.5 py-2.5">Member</th>
                                <th className="px-3.5 py-2.5">Requested Date</th>
                                <th className="px-2.5 py-2.5 text-center">Queue</th>
                                <th className="px-3 py-2.5">Assigned Copy</th>
                                <th className="px-3 py-2.5">Status</th>
                                <th className="px-3.5 py-2.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <LoadingRow colSpan={7} />
                            ) : rows.length === 0 ? (
                                <EmptyRow colSpan={7} message="No book reservations found matching the filters." />
                            ) : (
                                rows.map(r => (
                                    <tr key={r._id} className="hover:bg-gray-50/50 transition-colors">
                                        <td className="px-3.5 py-2.5">
                                            <div className="font-semibold text-gray-900 truncate max-w-[240px]" title={r.book?.title}>
                                                {r.book?.title || '—'}
                                            </div>
                                            <div className="text-[11px] text-gray-500 font-mono mt-0.5">
                                                {r.book?.bookId || ''} {r.book?.category ? `· ${r.book.category}` : ''}
                                            </div>
                                        </td>
                                        <td className="px-3.5 py-2.5">
                                            <div className="font-medium text-gray-900">{r.user?.name || '—'}</div>
                                            <div className="text-[11px] text-gray-500 font-mono">
                                                {[r.user?.enrollmentNo || r.user?.staffId, r.user?.role].filter(Boolean).join(' · ')}
                                            </div>
                                        </td>
                                        <td className="px-3.5 py-2.5 text-gray-600">
                                            {formatDate(r.createdAt)}
                                        </td>
                                        <td className="px-2.5 py-2.5 text-center">
                                            {r.queuePosition ? (
                                                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold">
                                                    #{r.queuePosition}
                                                </span>
                                            ) : (
                                                <span className="text-gray-400">—</span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2.5 font-mono text-[11px]">
                                            {r.copy?.copyCode ? (
                                                <span className="bg-gray-100 px-1.5 py-0.5 rounded text-gray-800 font-medium">
                                                    {r.copy.copyCode}
                                                </span>
                                            ) : (
                                                <span className="text-gray-400">—</span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2.5">
                                            <StatusPill status={r.status} />
                                        </td>
                                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5 justify-end">
                                                {/* Context-aware buttons */}
                                                {r.status === 'Pending' && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            disabled={actionId === r._id}
                                                            onClick={() => approve(r)}
                                                            className={btnSuccess}
                                                            title="Approve Reservation"
                                                        >
                                                            {actionId === r._id ? (
                                                                <FaSpinner className="animate-spin text-xs" />
                                                            ) : (
                                                                <><FaCheck className="text-[10px]" /> Approve</>
                                                            )}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={actionId === r._id}
                                                            onClick={() => { setRejectTarget(r); setRejectReason(''); }}
                                                            className={btnGhost}
                                                            title="Reject Reservation"
                                                        >
                                                            <FaTimes className="text-[10px] text-rose-500" /> Reject
                                                        </button>
                                                    </>
                                                )}

                                                {r.status === 'Approved' && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            disabled={actionId === r._id || !r.copy}
                                                            onClick={() => issue(r)}
                                                            className={btnPrimary}
                                                            title={r.copy ? 'Issue reserved copy to member' : 'Awaiting available copy'}
                                                        >
                                                            {actionId === r._id ? (
                                                                <FaSpinner className="animate-spin text-xs" />
                                                            ) : (
                                                                <><FaBook className="text-[10px]" /> Issue</>
                                                            )}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={actionId === r._id}
                                                            onClick={() => cancel(r)}
                                                            className={btnGhost}
                                                            title="Cancel reservation hold"
                                                        >
                                                            <FaBan className="text-[10px] text-gray-500" /> Cancel
                                                        </button>
                                                    </>
                                                )}

                                                {r.status === 'Issued' && (
                                                    <span className="text-[11px] text-gray-400 font-medium mr-1">
                                                        {r.resolvedDate ? `Issued ${formatDate(r.resolvedDate)}` : 'Issued'}
                                                    </span>
                                                )}

                                                {r.status === 'Rejected' && (
                                                    <span className="text-[11px] text-rose-600 font-medium max-w-[120px] truncate mr-1" title={r.cancelReason || 'Rejected'}>
                                                        {r.cancelReason || 'Rejected'}
                                                    </span>
                                                )}

                                                {['Cancelled', 'Expired'].includes(r.status) && (
                                                    <span className="text-[11px] text-gray-400 mr-1">
                                                        {r.resolvedDate ? formatDate(r.resolvedDate) : r.status}
                                                    </span>
                                                )}

                                                {/* View Action Rule: Eye icon exclusively */}
                                                <button
                                                    type="button"
                                                    onClick={() => setDetailTarget(r)}
                                                    className={btnIcon}
                                                    title="View Reservation Details"
                                                    aria-label="View reservation details"
                                                >
                                                    <FaEye className="text-xs" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* View Details Modal (Enforcing View Action Rule) */}
            {detailTarget && (
                <div className={modalBackdrop} onClick={() => setDetailTarget(null)}>
                    <div
                        className={`${modalPanel} max-w-lg`}
                        onClick={e => e.stopPropagation()}
                        role="dialog"
                        aria-labelledby="reservation-detail-title"
                    >
                        <div className="flex items-start justify-between gap-3 pb-3 border-b border-gray-200">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2 id="reservation-detail-title" className="text-base font-bold text-gray-900 tracking-tight">
                                        Reservation Lifecycle Details
                                    </h2>
                                    <StatusPill status={detailTarget.status} />
                                </div>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    Request ID: <span className="font-mono">{detailTarget._id}</span>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDetailTarget(null)}
                                className="text-gray-400 hover:text-gray-600 p-1 rounded-md transition-colors cursor-pointer"
                                aria-label="Close details"
                            >
                                <FaTimes className="text-sm" />
                            </button>
                        </div>

                        <div className="space-y-3.5 my-3.5 text-xs">
                            {/* Book Info */}
                            <div className="bg-gray-50/80 border border-gray-200/80 rounded-xl p-3">
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Book Information</span>
                                <div className="font-semibold text-gray-900 text-sm">{detailTarget.book?.title || '—'}</div>
                                <div className="text-gray-500 font-mono mt-0.5">
                                    {detailTarget.book?.bookId} {detailTarget.book?.category ? `· ${detailTarget.book.category}` : ''}
                                </div>
                            </div>

                            {/* Member Info */}
                            <div className="bg-gray-50/80 border border-gray-200/80 rounded-xl p-3 grid grid-cols-2 gap-2">
                                <div>
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Member</span>
                                    <span className="font-semibold text-gray-900">{detailTarget.user?.name || '—'}</span>
                                    <span className="text-gray-500 block">{detailTarget.user?.email}</span>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Identifier / Role</span>
                                    <span className="font-mono text-gray-800">{detailTarget.user?.enrollmentNo || detailTarget.user?.staffId || '—'}</span>
                                    <span className="text-gray-500 capitalize block">{detailTarget.user?.role} {detailTarget.user?.department ? `· ${detailTarget.user.department}` : ''}</span>
                                </div>
                            </div>

                            {/* Timeline & Copy Info */}
                            <div className="bg-gray-50/80 border border-gray-200/80 rounded-xl p-3 grid grid-cols-2 gap-2.5">
                                <div>
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Requested On</span>
                                    <span className="text-gray-800 font-medium">{formatDate(detailTarget.createdAt)}</span>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Queue Position</span>
                                    <span className="text-gray-800 font-medium">{detailTarget.queuePosition ? `#${detailTarget.queuePosition}` : '—'}</span>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Assigned Physical Copy</span>
                                    <span className="font-mono font-medium text-gray-800">
                                        {detailTarget.copy?.copyCode || 'None assigned yet'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Handled By</span>
                                    <span className="text-gray-800 font-medium">{detailTarget.handledBy?.name || 'Automated / System'}</span>
                                </div>
                                {detailTarget.approvedDate && (
                                    <div>
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Approved On</span>
                                        <span className="text-gray-800 font-medium">{formatDate(detailTarget.approvedDate)}</span>
                                    </div>
                                )}
                                {detailTarget.expiryDate && (
                                    <div>
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Hold Expiry</span>
                                        <span className="text-gray-800 font-medium">{formatDate(detailTarget.expiryDate)}</span>
                                    </div>
                                )}
                                {detailTarget.resolvedDate && (
                                    <div className="col-span-2 pt-1 border-t border-gray-200/60">
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Resolved On</span>
                                        <span className="text-gray-800 font-medium">{formatDate(detailTarget.resolvedDate)}</span>
                                    </div>
                                )}
                                {detailTarget.cancelReason && (
                                    <div className="col-span-2">
                                        <span className="text-[10px] font-bold text-rose-600 uppercase tracking-wider block">Resolution Reason</span>
                                        <p className="text-rose-700 mt-0.5">{detailTarget.cancelReason}</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex justify-end pt-2 border-t border-gray-200">
                            <button
                                type="button"
                                onClick={() => setDetailTarget(null)}
                                className={btnGhost}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Reject Confirmation Modal */}
            {rejectTarget && (
                <div className={modalBackdrop} onClick={() => setRejectTarget(null)}>
                    <div
                        className={`${modalPanel} max-w-md`}
                        onClick={e => e.stopPropagation()}
                        role="dialog"
                        aria-labelledby="reject-modal-title"
                    >
                        <div className="flex items-start justify-between gap-3 pb-3 border-b border-gray-200">
                            <div>
                                <h2 id="reject-modal-title" className="text-base font-bold text-gray-900 tracking-tight">
                                    Reject Book Reservation
                                </h2>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    {rejectTarget.book?.title} · {rejectTarget.user?.name}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setRejectTarget(null)}
                                className="text-gray-400 hover:text-gray-600 p-1 rounded-md transition-colors cursor-pointer"
                                aria-label="Cancel rejection"
                            >
                                <FaTimes className="text-sm" />
                            </button>
                        </div>

                        <div className="my-3.5 space-y-2">
                            <label className={labelCls}>Rejection Justification</label>
                            <textarea
                                className={`${inputCls} min-h-[70px] resize-none`}
                                value={rejectReason}
                                onChange={e => setRejectReason(e.target.value)}
                                placeholder="Explain why the reservation request is being rejected (visible to member)…"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-gray-200">
                            <button
                                type="button"
                                className={btnGhost}
                                onClick={() => setRejectTarget(null)}
                                disabled={saving}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className={btnDanger}
                                disabled={saving}
                                onClick={doReject}
                            >
                                {saving ? (
                                    <><FaSpinner className="animate-spin text-xs" /> Rejecting…</>
                                ) : (
                                    'Confirm Rejection'
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BookReservations;