import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { FaWallet, FaSearch, FaCheck, FaHandPeace } from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, formatDate, userLabel,
    inputCls, btnPrimary, btnSuccess, btnGhost, EmptyRow, LoadingRow, modalBackdrop, modalPanel, labelCls
} from './LibraryShared';

const FineManagement = () => {
    const config = useAuthConfig();
    const [fines, setFines] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('');
    const [waiveTarget, setWaiveTarget] = useState(null);
    const [waiveReason, setWaiveReason] = useState('');
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (search.trim()) params.set('search', search.trim());
            if (status) params.set('status', status);
            const res = await fetch(`${LIBRARY_API}/fines?${params.toString()}`, config);
            const json = await res.json();
            setFines(Array.isArray(json) ? json : []);
        } catch (err) {
            toast.error(err.message || 'Failed to load fines');
        } finally {
            setLoading(false);
        }
    }, [config, search, status]);

    useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);

    const pay = async (id) => {
        try {
            const res = await fetch(`${LIBRARY_API}/fines/${id}/pay`, {
                method: 'POST', ...config, headers: { 'Content-Type': 'application/json', ...config.headers },
                body: JSON.stringify({})
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Payment failed');
            toast.success('Fine marked as paid');
            load();
        } catch (err) { toast.error(err.message); }
    };

    const waive = async () => {
        if (!waiveReason.trim()) { toast.error('A waiver reason is required'); return; }
        setSaving(true);
        try {
            const res = await fetch(`${LIBRARY_API}/fines/${waiveTarget._id}/waive`, {
                method: 'POST', ...config, headers: { 'Content-Type': 'application/json', ...config.headers },
                body: JSON.stringify({ reason: waiveReason })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Waive failed');
            toast.success('Fine waived');
            setWaiveTarget(null);
            load();
        } catch (err) { toast.error(err.message); } finally { setSaving(false); }
    };

    const outstanding = fines.filter(f => f.status === 'Outstanding').reduce((s, f) => s + f.amount, 0);
    const paidTotal = fines.filter(f => f.status === 'Paid').reduce((s, f) => s + (f.paidAmount || f.amount), 0);
    const waivedTotal = fines.filter(f => f.status === 'Waived').reduce((s, f) => s + f.amount, 0);

    return (
        <div>
            <h1 className="text-3xl font-bold mb-6 flex items-center gap-3"><FaWallet className="text-primary" /> Fine Management</h1>
            <p className="text-sm text-gray-500 mb-4">Fines are calculated automatically by the backend from actual loan/return records (overdue, damage and lost).</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="bg-white border rounded-xl p-4 shadow-sm"><div className="text-2xl font-black text-amber-600">₹{outstanding}</div><div className="text-xs font-semibold text-gray-500 uppercase">Outstanding</div></div>
                <div className="bg-white border rounded-xl p-4 shadow-sm"><div className="text-2xl font-black text-emerald-600">₹{paidTotal}</div><div className="text-xs font-semibold text-gray-500 uppercase">Collected</div></div>
                <div className="bg-white border rounded-xl p-4 shadow-sm"><div className="text-2xl font-black text-sky-600">₹{waivedTotal}</div><div className="text-xs font-semibold text-gray-500 uppercase">Waived</div></div>
            </div>

            <div className="flex items-center gap-2 mb-4 flex-wrap">
                <div className="relative">
                    <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search member or book…" className={inputCls + ' pl-9 w-72'} />
                </div>
                <select value={status} onChange={e => setStatus(e.target.value)} className={inputCls + ' w-40'}>
                    <option value="">All Statuses</option>
                    <option value="Outstanding">Outstanding</option>
                    <option value="Paid">Paid</option>
                    <option value="Waived">Waived</option>
                </select>
            </div>

            <div className="bg-white rounded-xl shadow-md overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                            <tr>
                                <th className="px-4 py-3">Member</th>
                                <th className="px-4 py-3">Book</th>
                                <th className="px-4 py-3">Reason</th>
                                <th className="px-4 py-3 text-right">Amount</th>
                                <th className="px-4 py-3">Date</th>
                                <th className="px-4 py-3">Status</th>
                                {status === 'Paid' ? <th className="px-4 py-3">Paid</th> : <th className="px-4 py-3 text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? <LoadingRow colSpan={7} /> : fines.length === 0 ? <EmptyRow colSpan={7} message="No fines found." /> :
                                fines.map(f => (
                                    <tr key={f._id} className="hover:bg-gray-50">
                                        <td className="px-4 py-3">
                                            <div className="font-semibold">{f.user ? f.user.name : '—'}</div>
                                            <div className="text-xs text-gray-500">{f.user ? (f.user.email || f.user.enrollmentNo || f.user.staffId) : ''}</div>
                                        </td>
                                        <td className="px-4 py-3">{f.book ? f.book.title : '—'}</td>
                                        <td className="px-4 py-3">
                                            <StatusPill status={f.reason} />
                                            {f.daysOverdue > 0 && <span className="text-xs text-gray-500 ml-1">({f.daysOverdue}d)</span>}
                                        </td>
                                        <td className="px-4 py-3 text-right font-bold">₹{f.amount}</td>
                                        <td className="px-4 py-3">{formatDate(f.createdAt)}</td>
                                        <td className="px-4 py-3"><StatusPill status={f.status} /></td>
                                        {status === 'Paid'
                                            ? <td className="px-4 py-3">{formatDate(f.paidDate)}{f.waivedBy ? ` by ${f.waivedBy.name || 'librarian'}` : ''}</td>
                                            : (
                                                <td className="px-4 py-3 text-right whitespace-nowrap">
                                                    {f.status === 'Outstanding' && <>
                                                        <button className={btnSuccess + ' mr-2'} onClick={() => pay(f._id)}><FaCheck /> Pay</button>
                                                        <button className={btnGhost} onClick={() => { setWaiveTarget(f); setWaiveReason(''); }}>Waive</button>
                                                    </>}
                                                    {f.status === 'Waived' && <span className="text-xs text-gray-500">{f.waiverReason || '—'}</span>}
                                                </td>
                                            )}
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {waiveTarget && (
                <div className={modalBackdrop} onClick={() => setWaiveTarget(null)}>
                    <div className={modalPanel} onClick={e => e.stopPropagation()}>
                        <h2 className="text-xl font-bold mb-2">Waive Fine — ₹{waiveTarget.amount}</h2>
                        <p className="text-sm text-gray-600 mb-4">{userLabel(waiveTarget.user)} · {waiveTarget.book ? waiveTarget.book.title : ''}</p>
                        <div>
                            <label className={labelCls}>Waiver Reason *</label>
                            <input className={inputCls} value={waiveReason} onChange={e => setWaiveReason(e.target.value)} placeholder="e.g. Book returned in good condition, administrative decision" />
                        </div>
                        <div className="flex justify-end gap-2 mt-5">
                            <button className={btnGhost} onClick={() => setWaiveTarget(null)}>Cancel</button>
                            <button className={btnGhost} disabled={saving} onClick={waive}><FaHandPeace className="mr-1" /> Confirm Waive</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FineManagement;