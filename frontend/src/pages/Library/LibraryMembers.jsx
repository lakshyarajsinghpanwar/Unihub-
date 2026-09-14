import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import {
    FaUsers, FaSearch, FaUserGraduate, FaUserTie, FaEye, FaBook,
    FaBookmark, FaWallet, FaSpinner, FaTimes, FaCheck, FaBan, FaHistory
} from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, formatDate, LibraryHeader, LibraryMetricStrip,
    inputCls, btnPrimary, btnSuccess, btnGhost, btnDanger, btnIcon, EmptyRow, LoadingRow,
    modalBackdrop, modalPanel, LibraryErrorState
} from './LibraryShared';

const LibraryMembers = () => {
    const config = useAuthConfig();
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('');
    const [role, setRole] = useState('');
    const [detail, setDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [updatingId, setUpdatingId] = useState(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams();
            if (search.trim()) params.set('search', search.trim());
            if (status) params.set('status', status);
            if (role) params.set('role', role);
            const res = await fetch(`${LIBRARY_API}/members?${params.toString()}`, config);
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Failed to load library members');
            setRows(Array.isArray(json) ? json : []);
        } catch (err) {
            setError(err.message || 'Failed to load library members');
            toast.error(err.message || 'Failed to load library members');
        } finally {
            setLoading(false);
        }
    }, [config, search, status, role]);

    useEffect(() => {
        const t = setTimeout(load, 300);
        return () => clearTimeout(t);
    }, [load]);

    const openDetail = async (row) => {
        if (!row.membership) {
            toast.info('This user has not borrowed or reserved titles yet. Membership is created automatically on their first transaction, or you can activate it below.');
        }
        setDetailLoading(true);
        setDetail({ user: row, member: row.membership });
        try {
            if (row.membership?._id) {
                const res = await fetch(`${LIBRARY_API}/members/${row.membership._id}`, config);
                const json = await res.json();
                if (!res.ok) throw new Error(json.message || 'Failed to load member profile');
                setDetail(json);
            }
        } catch (err) {
            toast.error(err.message);
        } finally {
            setDetailLoading(false);
        }
    };

    const updateMemberStatus = async (memberId, nextStatus, maxLoansOverride = null) => {
        if (!memberId) return;
        setUpdatingId(memberId);
        try {
            const res = await fetch(`${LIBRARY_API}/members/${memberId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', ...config.headers },
                body: JSON.stringify({ status: nextStatus, maxLoansOverride })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Failed to update membership status');
            toast.success(`Membership status updated to ${nextStatus}`);
            load();
            if (detail?.member?._id === memberId) {
                setDetail(prev => prev ? { ...prev, member: json } : null);
            }
        } catch (err) {
            toast.error(err.message);
        } finally {
            setUpdatingId(null);
        }
    };

    const activeCount = rows.filter(r => r.membership?.status === 'Active').length;
    const inactiveCount = rows.filter(r => r.membership?.status === 'Inactive').length;
    const suspendedCount = rows.filter(r => r.membership?.status === 'Suspended').length;
    const noMembershipCount = rows.filter(r => !r.membership).length;

    const metricItems = [
        { label: 'Shown Users', value: rows.length, color: 'text-gray-900', subtext: 'in view' },
        { label: 'Active Members', value: activeCount, color: 'text-emerald-700', subtext: 'borrowing eligible' },
        { label: 'Inactive Members', value: inactiveCount, color: 'text-gray-500', subtext: 'inactive accounts' },
        { label: 'Suspended Accounts', value: suspendedCount, color: 'text-rose-700', subtext: 'privileges on hold' }
    ];

    return (
        <div className="space-y-4">
            {/* Header */}
            <LibraryHeader
                title="Library Members"
                subtitle="University member directory, borrowing eligibility, loan limits, and suspension controls."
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
                        placeholder="Search name, email, enrollment no, staff ID…"
                        className={`${inputCls} pl-8 py-1 text-xs`}
                    />
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <select
                        value={role}
                        onChange={e => setRole(e.target.value)}
                        className={`${inputCls} w-36 py-1 text-xs`}
                    >
                        <option value="">All Roles</option>
                        <option value="student">Student</option>
                        <option value="faculty">Faculty</option>
                        <option value="staff">Staff</option>
                    </select>

                    <select
                        value={status}
                        onChange={e => setStatus(e.target.value)}
                        className={`${inputCls} w-44 py-1 text-xs`}
                    >
                        <option value="">All Statuses ({rows.length})</option>
                        <option value="Active">Active ({activeCount})</option>
                        <option value="Inactive">Inactive ({inactiveCount})</option>
                        <option value="Suspended">Suspended ({suspendedCount})</option>
                        <option value="none">No Membership ({noMembershipCount})</option>
                    </select>
                </div>
            </div>

            {/* Error State */}
            {error && <LibraryErrorState message={error} onRetry={load} />}

            {/* Members Table */}
            <div className="bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                        <thead className="bg-gray-50/80 text-gray-500 font-semibold border-b border-gray-200 uppercase tracking-wider text-[10px]">
                            <tr>
                                <th className="px-3.5 py-2.5">User Information</th>
                                <th className="px-3.5 py-2.5">Role / Position</th>
                                <th className="px-3.5 py-2.5">Department</th>
                                <th className="px-3 py-2.5">Membership</th>
                                <th className="px-2.5 py-2.5 text-center">Active Loans</th>
                                <th className="px-3 py-2.5 text-right">Outstanding Fine</th>
                                <th className="px-3.5 py-2.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <LoadingRow colSpan={7} />
                            ) : rows.length === 0 ? (
                                <EmptyRow colSpan={7} message="No university members found matching the criteria." />
                            ) : (
                                rows.map(r => (
                                    <tr key={r._id} className="hover:bg-gray-50/50 transition-colors">
                                        <td className="px-3.5 py-2.5">
                                            <div className="font-semibold text-gray-900">{r.name}</div>
                                            <div className="text-[11px] text-gray-500 font-mono">
                                                {r.email} {r.enrollmentNo ? `· ${r.enrollmentNo}` : r.staffId ? `· ${r.staffId}` : ''}
                                            </div>
                                        </td>
                                        <td className="px-3.5 py-2.5">
                                            <span className="capitalize font-medium text-gray-800">{r.role}</span>
                                            {(r.facultyPosition || r.staffPosition) && (
                                                <div className="text-[11px] text-gray-500">
                                                    {r.facultyPosition || r.staffPosition}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-3.5 py-2.5 text-gray-600">
                                            {r.department || '—'}
                                        </td>
                                        <td className="px-3 py-2.5">
                                            {r.membership ? (
                                                <StatusPill status={r.membership.status} />
                                            ) : (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border bg-gray-50 text-gray-400 border-gray-200">
                                                    None
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-2.5 py-2.5 text-center">
                                            <span className={`font-bold ${(r.activeLoans || 0) > 0 ? 'text-blue-600' : 'text-gray-400'}`}>
                                                {r.activeLoans || 0}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2.5 text-right font-mono">
                                            {(r.outstandingFine || 0) > 0 ? (
                                                <span className="font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded text-[11px]">
                                                    ₹{r.outstandingFine}
                                                </span>
                                            ) : (
                                                <span className="text-gray-400">₹0</span>
                                            )}
                                        </td>
                                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5 justify-end">
                                                {/* View Action Rule: Eye icon button exclusively */}
                                                <button
                                                    type="button"
                                                    onClick={() => openDetail(r)}
                                                    className={btnIcon}
                                                    title="View Member Details & Circulation Profile"
                                                    aria-label="View member details"
                                                >
                                                    <FaEye className="text-xs" />
                                                </button>

                                                {/* Context-aware membership status toggle buttons */}
                                                {r.membership?.status === 'Active' && (
                                                    <button
                                                        type="button"
                                                        disabled={updatingId === r.membership._id}
                                                        onClick={() => updateMemberStatus(r.membership._id, 'Suspended')}
                                                        className="px-2 py-1 text-[11px] font-semibold border border-amber-300 text-amber-700 bg-amber-50 hover:bg-amber-100 rounded transition-colors cursor-pointer shadow-2xs"
                                                        title="Suspend borrowing privileges"
                                                    >
                                                        {updatingId === r.membership._id ? (
                                                            <FaSpinner className="animate-spin text-[10px]" />
                                                        ) : (
                                                            'Suspend'
                                                        )}
                                                    </button>
                                                )}

                                                {['Suspended', 'Inactive'].includes(r.membership?.status) && (
                                                    <button
                                                        type="button"
                                                        disabled={updatingId === r.membership._id}
                                                        onClick={() => updateMemberStatus(r.membership._id, 'Active')}
                                                        className="px-2 py-1 text-[11px] font-semibold border border-emerald-300 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded transition-colors cursor-pointer shadow-2xs"
                                                        title="Activate borrowing privileges"
                                                    >
                                                        {updatingId === r.membership._id ? (
                                                            <FaSpinner className="animate-spin text-[10px]" />
                                                        ) : (
                                                            'Activate'
                                                        )}
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Member Details Modal */}
            {detail && (
                <div className={modalBackdrop} onClick={() => setDetail(null)}>
                    <div
                        className={`${modalPanel} max-w-xl`}
                        onClick={e => e.stopPropagation()}
                        role="dialog"
                        aria-labelledby="member-detail-title"
                    >
                        {detailLoading ? (
                            <div className="py-12 text-center text-xs text-gray-400 font-medium">
                                <span className="inline-flex items-center gap-2">
                                    <span className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                                    Loading member profile…
                                </span>
                            </div>
                        ) : detail.user ? (
                            <div className="space-y-4">
                                {/* Header */}
                                <div className="flex items-start justify-between gap-3 pb-3 border-b border-gray-200">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h2 id="member-detail-title" className="text-base font-bold text-gray-900 tracking-tight">
                                                {detail.user.name}
                                            </h2>
                                            {detail.member ? (
                                                <StatusPill status={detail.member.status} />
                                            ) : (
                                                <span className="px-2 py-0.5 rounded text-[11px] font-semibold border bg-gray-50 text-gray-400 border-gray-200">
                                                    No Membership
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-gray-500 mt-0.5">
                                            {detail.user.email} · {detail.user.enrollmentNo || detail.user.staffId || 'No ID'} · <span className="capitalize">{detail.user.role}</span>
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setDetail(null)}
                                        className="text-gray-400 hover:text-gray-600 p-1 rounded-md transition-colors cursor-pointer"
                                        aria-label="Close details"
                                    >
                                        <FaTimes className="text-sm" />
                                    </button>
                                </div>

                                {/* Outstanding Fine Banner if > 0 */}
                                {(detail.outstanding || 0) > 0 && (
                                    <div className="bg-rose-50/80 border border-rose-200 text-rose-700 text-xs rounded-xl p-3 flex items-center justify-between shadow-2xs">
                                        <div className="flex items-center gap-2">
                                            <FaWallet className="text-rose-600" />
                                            <span>Outstanding Unpaid Fines: <b className="font-mono">₹{detail.outstanding}</b></span>
                                        </div>
                                        <span className="text-[10px] uppercase font-bold text-rose-600 tracking-wider">Payment Pending</span>
                                    </div>
                                )}

                                {/* Metrics Summary */}
                                <div className="grid grid-cols-3 gap-2.5 text-center">
                                    <div className="bg-gray-50/80 border border-gray-200/80 rounded-lg p-2.5">
                                        <div className="text-base font-bold text-gray-900">
                                            {detail.activeLoans?.length ?? (detail.user.activeLoans || 0)}
                                        </div>
                                        <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-0.5">Active Loans</div>
                                    </div>
                                    <div className="bg-gray-50/80 border border-gray-200/80 rounded-lg p-2.5">
                                        <div className="text-base font-bold text-blue-700">
                                            {detail.limits ? `${detail.limits.effective} / ${detail.limits.role}` : '5 max'}
                                        </div>
                                        <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-0.5">Loan Limit</div>
                                    </div>
                                    <div className="bg-gray-50/80 border border-gray-200/80 rounded-lg p-2.5">
                                        <div className="text-base font-bold text-violet-700">
                                            {detail.reservations?.length ?? 0}
                                        </div>
                                        <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-0.5">Active Holds</div>
                                    </div>
                                </div>

                                {/* Status Toggle Toolbar */}
                                {detail.member && (
                                    <div className="flex items-center gap-2 pt-1">
                                        {detail.member.status !== 'Active' ? (
                                            <button
                                                type="button"
                                                disabled={updatingId === detail.member._id}
                                                onClick={() => updateMemberStatus(detail.member._id, 'Active')}
                                                className={`${btnSuccess} flex-1 justify-center`}
                                            >
                                                <FaCheck className="text-xs" /> Activate Membership
                                            </button>
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    disabled={updatingId === detail.member._id}
                                                    onClick={() => updateMemberStatus(detail.member._id, 'Suspended')}
                                                    className="flex-1 justify-center inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                                                >
                                                    <FaBan className="text-xs" /> Suspend Privileges
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={updatingId === detail.member._id}
                                                    onClick={() => updateMemberStatus(detail.member._id, 'Inactive')}
                                                    className={`${btnGhost} flex-1 justify-center`}
                                                >
                                                    Mark Inactive
                                                </button>
                                            </>
                                        )}
                                    </div>
                                )}

                                {/* Active Loans Table */}
                                <div>
                                    <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                                        <FaBook className="text-blue-600" /> Active Loans ({detail.activeLoans?.length || 0})
                                    </h3>
                                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                                        <table className="w-full text-xs text-left">
                                            <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-200 uppercase tracking-wider text-[10px]">
                                                <tr>
                                                    <th className="px-3 py-1.5">Book Title</th>
                                                    <th className="px-3 py-1.5">Copy Code</th>
                                                    <th className="px-3 py-1.5">Due Date</th>
                                                    <th className="px-3 py-1.5">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {Array.isArray(detail.activeLoans) && detail.activeLoans.length > 0 ? (
                                                    detail.activeLoans.map(l => (
                                                        <tr key={l._id}>
                                                            <td className="px-3 py-2 font-medium text-gray-900">{l.book?.title || '—'}</td>
                                                            <td className="px-3 py-2 font-mono text-[11px]">{l.copy?.copyCode || '—'}</td>
                                                            <td className="px-3 py-2 text-gray-600">{formatDate(l.dueDate)}</td>
                                                            <td className="px-3 py-2">
                                                                <StatusPill status={l.overdue ? 'Overdue' : 'Active'} />
                                                            </td>
                                                        </tr>
                                                    ))
                                                ) : (
                                                    <EmptyRow colSpan={4} message="No active loans currently borrowed." />
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {/* Active Reservations Table */}
                                <div>
                                    <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                                        <FaBookmark className="text-violet-600" /> Active Reservations ({detail.reservations?.length || 0})
                                    </h3>
                                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                                        <table className="w-full text-xs text-left">
                                            <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-200 uppercase tracking-wider text-[10px]">
                                                <tr>
                                                    <th className="px-3 py-1.5">Book Title</th>
                                                    <th className="px-3 py-1.5">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {Array.isArray(detail.reservations) && detail.reservations.length > 0 ? (
                                                    detail.reservations.map(r => (
                                                        <tr key={r._id}>
                                                            <td className="px-3 py-2 font-medium text-gray-900">{r.book?.title || '—'}</td>
                                                            <td className="px-3 py-2">
                                                                <StatusPill status={r.status} />
                                                            </td>
                                                        </tr>
                                                    ))
                                                ) : (
                                                    <EmptyRow colSpan={2} message="No active reservation holds." />
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {/* Outstanding Fines Table if present */}
                                {Array.isArray(detail.fines) && detail.fines.length > 0 && (
                                    <div>
                                        <h3 className="text-xs font-bold text-rose-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                                            <FaWallet className="text-rose-600" /> Outstanding Fines ({detail.fines.length})
                                        </h3>
                                        <div className="border border-rose-200 rounded-lg overflow-hidden">
                                            <table className="w-full text-xs text-left">
                                                <thead className="bg-rose-50/70 text-rose-700 font-semibold border-b border-rose-200 uppercase tracking-wider text-[10px]">
                                                    <tr>
                                                        <th className="px-3 py-1.5">Book</th>
                                                        <th className="px-3 py-1.5">Reason</th>
                                                        <th className="px-3 py-1.5 text-right">Amount</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-rose-100">
                                                    {detail.fines.map(f => (
                                                        <tr key={f._id}>
                                                            <td className="px-3 py-2 font-medium text-gray-900">{f.book?.title || '—'}</td>
                                                            <td className="px-3 py-2 text-gray-600">{f.reason}</td>
                                                            <td className="px-3 py-2 text-right font-mono font-bold text-rose-700">₹{f.amount}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}

                                {/* Modal Footer */}
                                <div className="flex justify-end pt-2 border-t border-gray-200">
                                    <button
                                        type="button"
                                        onClick={() => setDetail(null)}
                                        className={btnGhost}
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="py-8 text-center text-xs text-gray-500">
                                Failed to load member profile.
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default LibraryMembers;