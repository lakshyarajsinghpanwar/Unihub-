import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { FaBookmark, FaSearch, FaCheck, FaTimes, FaBan, FaBook, FaSpinner } from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, formatDate, userLabel,
    inputCls, btnPrimary, btnGhost, btnSuccess, btnDanger, EmptyRow, LoadingRow, modalBackdrop, modalPanel, labelCls
} from './LibraryShared';

const BookReservations = () => {
    const config = useAuthConfig();
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState('');
    const [search, setSearch] = useState('');
    const [actionId, setActionId] = useState(null);
    const [rejectTarget, setRejectTarget] = useState(null);
    const [rejectReason, setRejectReason] = useState('');
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (status) params.set('status', status);
            if (search.trim()) params.set('search', search.trim());
            const res = await fetch(`${LIBRARY_API}/reservations?${params.toString()}`, config);
            const json = await res.json();
            setRows(Array.isArray(json) ? json : []);
        } catch (err) {
            toast.error(err.message || 'Failed to load reservations');
        } finally {
            setLoading(false);
        }
    }, [config, status, search]);

    useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);

    const post = async (url, body = {}) => {
        const res = await fetch(url, {
            method: 'POST', ...config,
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
            toast.success('Reservation approved');
            load();
        } catch (err) { toast.error(err.message); } finally { setActionId(null); }
    };

    const issue = async (r) => {
        setActionId(r._id);
        try {
            await post(`${LIBRARY_API}/reservations/${r._id}/issue`);
            toast.success('Book issued from reservation');
            load();
        } catch (err) { toast.error(err.message); } finally { setActionId(null); }
    };

    const cancel = async (r) => {
        setActionId(r._id);
        try {
            await post(`${LIBRARY_API}/reservations/${r._id}/cancel`);
            toast.success('Reservation cancelled');
            load();
        } catch (err) { toast.error(err.message); } finally { setActionId(null); }
    };

    const doReject = async () => {
        if (!rejectTarget) return;
        setSaving(true);
        try {
            await post(`${LIBRARY_API}/reservations/${rejectTarget._id}/reject`, { reason: rejectReason });
            toast.success('Reservation rejected');
            setRejectTarget(null);
            load();
        } catch (err) { toast.error(err.message); } finally { setSaving(false); }
    };

    const counts = {
        all: rows.length,
        pending: rows.filter(r => r.status === 'Pending').length,
        approved: rows.filter(r => r.status === 'Approved').length
    };

    return (
        <div>
            <h1 className="text-3xl font-bold mb-6 flex items-center gap-3"><FaBookmark className="text-primary" /> Book Reservations</h1>
            <p className="text-sm text-gray-500 mb-4">Students and teaching staff reserve books when no copy is available. Approve to place a copy on hold, or reject the request.</p>

            <div className="flex items-center gap-2 mb-4 flex-wrap">
                <select value={status} onChange={e => setStatus(e.target.value)} className={inputCls + ' w-44'}>
                    <option value="">All Statuses ({counts.all})</option>
                    <option value="Pending">Pending ({counts.pending})</option>
                    <option value="Approved">Approved ({counts.approved})</option>
                    <option value="Issued">Issued</option>
                    <option value="Cancelled">Cancelled</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Expired">Expired</option>
                </select>
                <div className="relative">
                    <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search member or book…" className={inputCls + ' pl-9 w-72'} />
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-md overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                            <tr>
                                <th className="px-4 py-3">Book</th>
                                <th className="px-4 py-3">Member</th>
                                <th className="px-4 py-3">Requested</th>
                                <th className="px-4 py-3 text-center">Queue</th>
                                <th className="px-4 py-3">Copy</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? <LoadingRow colSpan={7} /> : rows.length === 0 ? <EmptyRow colSpan={7} message="No reservations found." /> :
                                rows.map(r => (
                                    <tr key={r._id} className="hover:bg-gray-50">
                                        <td className="px-4 py-3">
                                            <div className="font-semibold">{r.book ? r.book.title : '—'}</div>
                                            <div className="text-xs text-gray-500">{r.book ? r.book.bookId : ''} {r.book && r.book.category ? `· ${r.book.category}` : ''}</div>
                                        </td>
                                        <td className="px-4 py-3">{userLabel(r.user)}</td>
                                        <td className="px-4 py-3">{formatDate(r.createdAt)}</td>
                                        <td className="px-4 py-3 text-center">
                                            {r.queuePosition ? <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-indigo-50 text-indigo-600 text-xs font-bold">{r.queuePosition}</span> : '—'}
                                        </td>
                                        <td className="px-4 py-3 font-mono text-xs">{r.copy ? r.copy.copyCode : '—'}</td>
                                        <td className="px-4 py-3"><StatusPill status={r.status} /></td>
                                        <td className="px-4 py-3 text-right whitespace-nowrap">
                                            {r.status === 'Pending' && (
                                                <>
                                                    <button className={btnSuccess + ' mr-2'} disabled={actionId === r._id} onClick={() => approve(r)}>
                                                        {actionId === r._id ? <FaSpinner className="animate-spin" /> : <><FaCheck /> Approve</>}
                                                    </button>
                                                    <button className={btnGhost} disabled={actionId === r._id} onClick={() => { setRejectTarget(r); setRejectReason(''); }}>
                                                        <FaTimes className="mr-1" /> Reject
                                                    </button>
                                                </>
                                            )}
                                            {r.status === 'Approved' && (
                                                <>
                                                    <button className={btnPrimary + ' mr-2'} disabled={actionId === r._id || !r.copy} onClick={() => issue(r)}>
                                                        {actionId === r._id ? <FaSpinner className="animate-spin" /> : <><FaBook /> Issue</>}
                                                    </button>
                                                    <button className={btnGhost} disabled={actionId === r._id} onClick={() => cancel(r)}>
                                                        <FaBan className="mr-1" /> Cancel
                                                    </button>
                                                </>
                                            )}
                                            {(r.status === 'Issued' || r.status === 'Cancelled' || r.status === 'Expired') &&
                                                <span className="text-xs text-gray-400">{r.resolvedDate ? formatDate(r.resolvedDate) : ''}</span>}
                                            {r.status === 'Rejected' && <span className="text-xs text-gray-400">{r.cancelReason || 'Rejected'}</span>}
                                        </td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {rejectTarget && (
                <div className={modalBackdrop} onClick={() => setRejectTarget(null)}>
                    <div className={modalPanel} onClick={e => e.stopPropagation()}>
                        <h2 className="text-xl font-bold mb-2">Reject Reservation</h2>
                        <p className="text-sm text-gray-600 mb-4">{rejectTarget.book ? rejectTarget.book.title : ''} · {userLabel(rejectTarget.user)}</p>
                        <div>
                            <label className={labelCls}>Reason</label>
                            <textarea className={inputCls} rows="2" value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="Optional reason shown to the member" />
                        </div>
                        <div className="flex justify-end gap-2 mt-5">
                            <button className={btnGhost} onClick={() => setRejectTarget(null)}>Cancel</button>
                            <button className={btnDanger} disabled={saving} onClick={doReject}>
                                {saving ? <FaSpinner className="animate-spin" /> : 'Confirm Reject'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BookReservations;