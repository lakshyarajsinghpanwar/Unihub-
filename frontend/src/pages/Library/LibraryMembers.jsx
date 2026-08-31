import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { FaUsers, FaSearch, FaUserGraduate, FaUserTie, FaFileAlt, FaBook, FaBookmark, FaWallet, FaSpinner } from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, formatDate, StatCard, userLabel,
    inputCls, btnPrimary, btnSuccess, btnGhost, EmptyRow, LoadingRow, modalBackdrop, modalPanel
} from './LibraryShared';

const MEMBER_STATUSES = ['Active', 'Inactive', 'Suspended'];

const LibraryMembers = () => {
    const config = useAuthConfig();
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('');
    const [detail, setDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [updating, setUpdating] = useState(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (search.trim()) params.set('search', search.trim());
            if (status) params.set('status', status);
            const res = await fetch(`${LIBRARY_API}/members?${params.toString()}`, config);
            const json = await res.json();
            setRows(Array.isArray(json) ? json : []);
        } catch (err) {
            toast.error(err.message || 'Failed to load members');
        } finally {
            setLoading(false);
        }
    }, [config, search, status]);

    useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);

    const openDetail = async (memberId) => {
        setDetailLoading(true);
        setDetail({ _id: memberId });
        try {
            const res = await fetch(`${LIBRARY_API}/members/${memberId}`, config);
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Failed to load member');
            setDetail(json);
        } catch (err) {
            setDetail(null);
            toast.error(err.message);
        } finally {
            setDetailLoading(false);
        }
    };

    const updateMemberStatus = async (row, next, maxLoansOverride = null) => {
        if (!row.membership) return;
        setUpdating(row.membership._id);
        try {
            const res = await fetch(`${LIBRARY_API}/members/${row.membership._id}`, {
                method: 'PATCH', ...config,
                headers: { 'Content-Type': 'application/json', ...config.headers },
                body: JSON.stringify({ status: next, maxLoansOverride })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Update failed');
            toast.success(`Membership set to ${next}`);
            load();
        } catch (err) { toast.error(err.message); } finally { setUpdating(null); }
    };

    const activeCount = rows.filter(r => r.membership && r.membership.status === 'Active').length;
    const suspendedCount = rows.filter(r => r.membership && r.membership.status === 'Suspended').length;

    return (
        <div>
            <h1 className="text-3xl font-bold mb-6 flex items-center gap-3"><FaUsers className="text-primary" /> Library Members</h1>
            <p className="text-sm text-gray-500 mb-4">Reuses existing UniHub user accounts (students, teaching staff and staff). Users become library members automatically on their first issue or reservation.</p>

            <div className="grid grid-cols-3 gap-4 mb-6">
                <StatCard label="Shown Users" value={rows.length} icon={<FaUsers />} tone="bg-indigo-50 text-indigo-600" />
                <StatCard label="Active Members" value={activeCount} icon={<FaUserGraduate />} tone="bg-emerald-50 text-emerald-600" />
                <StatCard label="Suspended" value={suspendedCount} icon={<FaUserTie />} tone="bg-rose-50 text-rose-600" />
            </div>

            <div className="flex items-center gap-2 mb-4 flex-wrap">
                <div className="relative">
                    <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email, enrollment no, staff id…" className={inputCls + ' pl-9 w-80'} />
                </div>
                <select value={status} onChange={e => setStatus(e.target.value)} className={inputCls + ' w-48'}>
                    <option value="">All</option>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="Suspended">Suspended</option>
                    <option value="none">No Membership</option>
                </select>
            </div>

            <div className="bg-white rounded-xl shadow-md overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                            <tr>
                                <th className="px-4 py-3">User</th>
                                <th className="px-4 py-3">Role</th>
                                <th className="px-4 py-3">Department</th>
                                <th className="px-4 py-3">Membership</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? <LoadingRow colSpan={5} /> : rows.length === 0 ? <EmptyRow colSpan={5} message="No users found." /> :
                                rows.map(r => (
                                    <tr key={r._id} className="hover:bg-gray-50">
                                        <td className="px-4 py-3">
                                            <div className="font-semibold">{r.name}</div>
                                            <div className="text-xs text-gray-500">{r.email}</div>
                                        </td>
                                        <td className="px-4 py-3 capitalize">{r.role}{r.facultyPosition ? ` · ${r.facultyPosition}` : r.staffPosition ? ` · ${r.staffPosition}` : ''}</td>
                                        <td className="px-4 py-3">{r.department || '—'}</td>
                                        <td className="px-4 py-3">
                                            {r.membership
                                                ? <StatusPill status={r.membership.status} />
                                                : <StatusPill status="none" />}
                                        </td>
                                        <td className="px-4 py-3 text-right whitespace-nowrap">
                                            {r.membership ? (
                                                <button className={btnPrimary} onClick={() => openDetail(r.membership._id)}>
                                                    <FaFileAlt /> View
                                                </button>
                                            ) : (
                                                <button className={btnGhost} onClick={() => toast.info('A membership is created automatically on the user\u2019s first issue or reservation.')}>
                                                    No membership
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {detail && (
                <div className={modalBackdrop} onClick={() => setDetail(null)}>
                    <div className={modalPanel} onClick={e => e.stopPropagation()}>
                        {detailLoading ? <LoadingRow colSpan={1} /> : detail.user ? (
                            <>
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <h2 className="text-xl font-bold">{detail.user.name}</h2>
                                        <p className="text-sm text-gray-600">{detail.user.email}</p>
                                        <p className="text-xs text-gray-500 mt-1">
                                            {detail.user.enrollmentNo || detail.user.staffId} · {detail.user.department || ''} · {detail.user.role}
                                        </p>
                                    </div>
                                    <StatusPill status={detail.member.status} />
                                </div>

                                {detail.outstanding > 0 && (
                                    <div className="bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-lg p-3 mt-4">
                                        Outstanding fines: <b>₹{detail.outstanding}</b>
                                    </div>
                                )}

                                <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                                    <div className="bg-gray-50 rounded-lg p-2">
                                        <div className="text-lg font-black">{detail.activeLoans.length}</div>
                                        <div className="text-[10px] uppercase font-semibold text-gray-500">Active Loans</div>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-2">
                                        <div className="text-lg font-black">{detail.limits.effective}/{detail.limits.role}</div>
                                        <div className="text-[10px] uppercase font-semibold text-gray-500">Loan Limit</div>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-2">
                                        <div className="text-lg font-black">{detail.reservations.length}</div>
                                        <div className="text-[10px] uppercase font-semibold text-gray-500">Active Reservations</div>
                                    </div>
                                </div>

                                {detail.member.status !== 'Active' ? (
                                    <button className={btnSuccess + ' mt-4 w-full justify-center'} onClick={() => { updateMemberStatus({ membership: detail.member }, 'Active'); setDetail(null); }}>
                                        Activate Membership
                                    </button>
                                ) : (
                                    <div className="flex gap-2 mt-4">
                                        <button className="w-full justify-center inline-flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-sm font-semibold"
                                            onClick={() => { updateMemberStatus({ membership: detail.member }, 'Suspended'); setDetail(null); }}>
                                            Suspend
                                        </button>
                                        <button className={btnGhost + ' flex-1'} onClick={() => { updateMemberStatus({ membership: detail.member }, 'Inactive'); setDetail(null); }}>
                                            Mark Inactive
                                        </button>
                                    </div>
                                )}

                                <div className="mt-5 space-y-4">
                                    <div>
                                        <h3 className="text-sm font-bold uppercase text-gray-500 mb-2"><FaBook className="mr-1" /> Active Loans</h3>
                                        {detail.activeLoans.length === 0 ? <p className="text-xs text-gray-400">None</p> : (
                                            <table className="w-full text-xs">
                                                <thead className="bg-gray-50 text-left text-gray-500 uppercase">
                                                    <tr><th className="p-2">Book</th><th className="p-2">Copy</th><th className="p-2">Due</th><th className="p-2">Status</th></tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100">
                                                    {detail.activeLoans.map(l => (
                                                        <tr key={l._id}>
                                                            <td className="p-2">{l.book ? l.book.title : '—'}</td>
                                                            <td className="p-2 font-mono">{l.copy ? l.copy.copyCode : ''}</td>
                                                            <td className="p-2">{formatDate(l.dueDate)}</td>
                                                            <td className="p-2">{l.overdue ? <StatusPill status="Overdue" /> : <StatusPill status="Active" />}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-bold uppercase text-gray-500 mb-2"><FaBookmark className="mr-1" /> Reservations</h3>
                                        {detail.reservations.length === 0 ? <p className="text-xs text-gray-400">None</p> : (
                                            <table className="w-full text-xs">
                                                <thead className="bg-gray-50 text-left text-gray-500 uppercase">
                                                    <tr><th className="p-2">Book</th><th className="p-2">Status</th></tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100">
                                                    {detail.reservations.map(r => (
                                                        <tr key={r._id}><td className="p-2">{r.book ? r.book.title : '—'}</td><td className="p-2"><StatusPill status={r.status} /></td></tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-bold uppercase text-gray-500 mb-2"><FaWallet className="mr-1" /> Outstanding Fines</h3>
                                        {detail.fines.length === 0 ? <p className="text-xs text-gray-400">None</p> : (
                                            <table className="w-full text-xs">
                                                <thead className="bg-gray-50 text-left text-gray-500 uppercase">
                                                    <tr><th className="p-2">Book</th><th className="p-2">Reason</th><th className="p-2 text-right">Amount</th></tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100">
                                                    {detail.fines.map(f => (
                                                        <tr key={f._id}><td className="p-2">{f.book ? f.book.title : '—'}</td><td className="p-2">{f.reason}</td><td className="p-2 text-right font-bold">₹{f.amount}</td></tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                </div>
                            </>
                        ) : <p className="text-sm text-gray-500 py-4">Failed to load member details.</p>}
                    </div>
                </div>
            )}
        </div>
    );
};

export default LibraryMembers;