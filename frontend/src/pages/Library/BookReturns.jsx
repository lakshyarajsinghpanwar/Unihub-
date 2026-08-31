import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { FaUndo, FaSearch, FaSpinner } from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, formatDate, btnPrimary, btnDanger,
    inputCls, labelCls, EmptyRow, LoadingRow, modalBackdrop, modalPanel
} from './LibraryShared';

const BookReturns = () => {
    const config = useAuthConfig();
    const [loans, setLoans] = useState([]);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState('active');
    const [search, setSearch] = useState('');
    const [selected, setSelected] = useState(null);
    const [returnNotes, setReturnNotes] = useState('');
    const [returnCondition, setReturnCondition] = useState('Good');
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (search.trim()) params.set('search', search.trim());
            const [activeRes, historyRes] = await Promise.all([
                fetch(`${LIBRARY_API}/loans?status=Active&${params.toString()}`, config),
                fetch(`${LIBRARY_API}/loans/history`, config)
            ]);
            const [active, hist] = await Promise.all([activeRes.json(), historyRes.json()]);
            setLoans(Array.isArray(active) ? active : []);
            setHistory(Array.isArray(hist) ? hist : []);
        } catch (err) {
            toast.error(err.message || 'Failed to load loans');
        } finally {
            setLoading(false);
        }
    }, [config, search]);

    useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);

    const effectiveList = tab === 'active' ? loans : history;

    const openReturn = (loan) => { setSelected(loan); setReturnCondition('Good'); setReturnNotes(''); };

    const doReturn = async () => {
        if (!selected) return;
        setSaving(true);
        try {
            const res = await fetch(`${LIBRARY_API}/loans/${selected._id}/return`, {
                method: 'POST', ...config,
                headers: { 'Content-Type': 'application/json', ...config.headers },
                body: JSON.stringify({ returnCondition, notes: returnNotes })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Return failed');
            const fineMsg = (json.fines && json.fines.length)
                ? ` Fine: ₹${json.fines.reduce((s, f) => s + f.amount, 0)} (${json.fines.map(f => f.reason).join(', ')})`
                : '';
            toast.success(`Book returned.${fineMsg}`);
            setSelected(null);
            load();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div>
            <h1 className="text-3xl font-bold mb-6 flex items-center gap-3"><FaUndo className="text-primary" /> Book Returns</h1>

            <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
                <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
                    {['active', 'history'].map(t => (
                        <button key={t} onClick={() => setTab(t)}
                            className={`px-4 py-1.5 rounded-md text-sm font-semibold ${tab === t ? 'bg-white shadow text-primary' : 'text-gray-600'}`}>
                            {t === 'active' ? `Active Loans (${loans.length})` : `Return History (${history.length})`}
                        </button>
                    ))}
                </div>
                <div className="relative">
                    <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search user or book…" className={inputCls + ' pl-9 w-64'} />
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-md overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                            <tr>
                                <th className="px-4 py-3">Member</th>
                                <th className="px-4 py-3">Book / Copy</th>
                                <th className="px-4 py-3">Issued</th>
                                <th className="px-4 py-3">Due</th>
                                {tab === 'history' && <th className="px-4 py-3">Returned</th>}
                                {tab === 'history' && <th className="px-4 py-3">Condition</th>}
                                <th className="px-4 py-3">Status</th>
                                {tab === 'active' && <th className="px-4 py-3 text-right">Action</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? <LoadingRow colSpan={tab === 'active' ? 7 : 7} /> : effectiveList.length === 0 ?
                                <EmptyRow colSpan={7} message={tab === 'active' ? 'No active loans to return.' : 'No return history yet.'} /> :
                                effectiveList.map(l => (
                                    <tr key={l._id} className="hover:bg-gray-50">
                                        <td className="px-4 py-3">
                                            <div className="font-semibold">{l.user ? l.user.name : '—'}</div>
                                            <div className="text-xs text-gray-500">{l.user ? (l.user.email || l.user.enrollmentNo || l.user.staffId) : ''}</div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="font-semibold">{l.book ? l.book.title : '—'}</div>
                                            <div className="text-xs font-mono text-gray-500">{l.copy ? l.copy.copyCode : ''}</div>
                                        </td>
                                        <td className="px-4 py-3">{formatDate(l.issueDate)}</td>
                                        <td className="px-4 py-3"><span className={tab === 'active' && l.overdue ? 'text-rose-600 font-semibold' : ''}>{formatDate(l.dueDate)}</span></td>
                                        {tab === 'history' && <td className="px-4 py-3">{formatDate(l.returnedDate)}</td>}
                                        {tab === 'history' && <td className="px-4 py-3"><StatusPill status={l.returnCondition || 'Good'} /></td>}
                                        <td className="px-4 py-3">
                                            {tab === 'active'
                                                ? (l.overdue ? <StatusPill status="Overdue" /> : <StatusPill status="Active" />)
                                                : <StatusPill status={l.returnCondition === 'Lost' ? 'Lost' : 'Returned'} />}
                                        </td>
                                        {tab === 'active' && (
                                            <td className="px-4 py-3 text-right">
                                                <button className={btnPrimary} onClick={() => openReturn(l)}>Record Return</button>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {selected && (
                <div className={modalBackdrop} onClick={() => setSelected(null)}>
                    <div className={modalPanel} onClick={e => e.stopPropagation()}>
                        <h2 className="text-xl font-bold mb-1">Record Return</h2>
                        <p className="text-sm text-gray-600 mb-4">
                            <span className="font-semibold">{selected.user ? selected.user.name : ''}</span> · {selected.book ? selected.book.title : ''} ({selected.copy ? selected.copy.copyCode : ''})
                        </p>
                        {selected.overdue && (
                            <div className="bg-amber-50 border border-amber-200 text-amber-700 text-sm rounded-lg p-3 mb-4">
                                This loan is <b>{selected.overdueDays}d overdue</b>. An overdue fine will be calculated automatically on return.
                            </div>
                        )}
                        <div>
                            <label className={labelCls}>Returned Condition *</label>
                            <select className={inputCls} value={returnCondition} onChange={e => setReturnCondition(e.target.value)}>
                                <option value="Good">Good</option>
                                <option value="Damaged">Damaged</option>
                                <option value="Lost">Lost</option>
                            </select>
                            {returnCondition !== 'Good' && (
                                <p className="text-xs text-amber-600 mt-1">
                                    {returnCondition === 'Damaged' ? 'A damage fine will be applied from the configured fine rules.' : 'A lost-copy fine will be applied from the configured fine rules.'}
                                </p>
                            )}
                        </div>
                        <div className="mt-3">
                            <label className={labelCls}>Notes</label>
                            <textarea className={inputCls} rows="2" value={returnNotes} onChange={e => setReturnNotes(e.target.value)} placeholder="Optional remarks" />
                        </div>
                        <div className="flex justify-end gap-2 mt-5">
                            <button className={btnPrimary} onClick={() => setSelected(null)}>Cancel</button>
                            <button className={btnDanger} disabled={saving} onClick={doReturn}>
                                {saving ? <><FaSpinner className="animate-spin" /> Processing…</> : 'Confirm Return'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BookReturns;