import { useEffect, useState, useCallback, useMemo } from 'react';
import { toast } from 'react-toastify';
import { FaUndo, FaSearch, FaSpinner, FaCheckCircle, FaExclamationTriangle, FaTimes, FaHistory, FaBook } from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, formatDate, LibraryHeader, LibraryMetricStrip,
    btnPrimary, btnDanger, btnGhost, inputCls, labelCls, EmptyRow, LoadingRow, modalBackdrop, modalPanel
} from './LibraryShared';

const BookReturns = () => {
    const config = useAuthConfig();
    const [loans, setLoans] = useState([]);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState('active'); // 'active' | 'history'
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
            
            // Filter history locally if search term exists
            let histList = Array.isArray(hist) ? hist : [];
            if (search.trim()) {
                const s = search.trim().toLowerCase();
                histList = histList.filter(l =>
                    (l.user?.name && l.user.name.toLowerCase().includes(s)) ||
                    (l.user?.enrollmentNo && l.user.enrollmentNo.toLowerCase().includes(s)) ||
                    (l.user?.staffId && l.user.staffId.toLowerCase().includes(s)) ||
                    (l.book?.title && l.book.title.toLowerCase().includes(s)) ||
                    (l.copy?.copyCode && l.copy.copyCode.toLowerCase().includes(s))
                );
            }
            setHistory(histList);
        } catch (err) {
            toast.error(err.message || 'Failed to load loans');
        } finally {
            setLoading(false);
        }
    }, [config, search]);

    useEffect(() => {
        const t = setTimeout(load, 250);
        return () => clearTimeout(t);
    }, [load]);

    const openReturn = (loan) => {
        setSelected(loan);
        setReturnCondition('Good');
        setReturnNotes('');
    };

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
                ? ` Fine recorded: ₹${json.fines.reduce((s, f) => s + f.amount, 0)} (${json.fines.map(f => f.reason).join(', ')})`
                : '';
            toast.success(`Book return confirmed successfully.${fineMsg}`);
            setSelected(null);
            load();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    const overdueCount = loans.filter(l => l.overdue).length;

    const metricItems = [
        { label: 'Awaiting Return', value: loans.length, color: 'text-gray-900', subtext: 'active loans' },
        { label: 'Overdue Returns', value: overdueCount, color: overdueCount > 0 ? 'text-rose-700' : 'text-gray-900', subtext: 'fines applicable' },
        { label: 'Total Returned', value: history.length, color: 'text-emerald-700', subtext: 'archive history' }
    ];

    return (
        <div className="space-y-4">
            {/* Header */}
            <LibraryHeader
                title="Book Returns & Circulation History"
                subtitle="Check-in returned physical copies, inspect condition, assess overdue fines, and archive loan records."
            />

            {/* Metric Strip */}
            <LibraryMetricStrip items={metricItems} />

            {/* Toolbar with Tabs and Search */}
            <div className="bg-white border border-gray-200/90 rounded-xl p-2.5 flex items-center justify-between gap-3 flex-wrap shadow-2xs">
                {/* Clean Segmented Tabs */}
                <div className="inline-flex bg-gray-100 p-0.5 rounded-lg border border-gray-200/70">
                    <button
                        onClick={() => setTab('active')}
                        className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                            tab === 'active' 
                                ? 'bg-white text-blue-700 shadow-2xs' 
                                : 'text-gray-600 hover:text-gray-900'
                        }`}
                    >
                        Active Loans ({loans.length})
                    </button>
                    <button
                        onClick={() => setTab('history')}
                        className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                            tab === 'history' 
                                ? 'bg-white text-blue-700 shadow-2xs' 
                                : 'text-gray-600 hover:text-gray-900'
                        }`}
                    >
                        Return History ({history.length})
                    </button>
                </div>

                {/* Search */}
                <div className="relative flex-1 max-w-xs min-w-[200px]">
                    <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                    <input 
                        value={search} 
                        onChange={e => setSearch(e.target.value)} 
                        placeholder="Search borrower, book, or copy code…" 
                        className={`${inputCls} pl-8 py-1 text-xs`} 
                    />
                </div>
            </div>

            {/* Main Table */}
            <div className="bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-gray-50/75 border-b border-gray-200 text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                            <tr>
                                <th className="px-3.5 py-2.5">Member</th>
                                <th className="px-3.5 py-2.5">Book Title / Copy Code</th>
                                <th className="px-3.5 py-2.5">Issue Date</th>
                                <th className="px-3.5 py-2.5">{tab === 'active' ? 'Due Date' : 'Returned On'}</th>
                                {tab === 'history' && <th className="px-3.5 py-2.5">Condition</th>}
                                {tab === 'history' && <th className="px-3.5 py-2.5">Processed By</th>}
                                <th className="px-3.5 py-2.5">Status</th>
                                {tab === 'active' && <th className="px-3.5 py-2.5 text-right">Action</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-gray-700">
                            {loading ? (
                                <LoadingRow colSpan={tab === 'active' ? 6 : 7} />
                            ) : (tab === 'active' ? loans : history).length === 0 ? (
                                <EmptyRow 
                                    colSpan={tab === 'active' ? 6 : 7} 
                                    message={tab === 'active' ? 'No active loans awaiting return.' : 'No return history recorded yet.'} 
                                />
                            ) : (
                                (tab === 'active' ? loans : history).map(l => (
                                    <tr key={l._id} className="hover:bg-blue-50/20 transition-colors">
                                        <td className="px-3.5 py-2 max-w-[150px]">
                                            <div className="font-semibold text-gray-900 truncate">
                                                {l.user ? l.user.name : '—'}
                                            </div>
                                            <div className="text-[10px] text-gray-400 truncate">
                                                {l.user?.enrollmentNo || l.user?.staffId || l.user?.email || ''}
                                            </div>
                                        </td>
                                        <td className="px-3.5 py-2 max-w-[200px]">
                                            <div className="font-semibold text-gray-900 truncate" title={l.book?.title}>
                                                {l.book ? l.book.title : '—'}
                                            </div>
                                            <div className="text-[10px] font-mono text-blue-700 truncate">
                                                {l.copy?.copyCode || ''}
                                            </div>
                                        </td>
                                        <td className="px-3.5 py-2 text-gray-500 whitespace-nowrap">
                                            {formatDate(l.issueDate)}
                                        </td>
                                        <td className="px-3.5 py-2 whitespace-nowrap">
                                            {tab === 'active' ? (
                                                <span className={l.overdue ? 'text-rose-700 font-bold' : 'text-gray-700 font-medium'}>
                                                    {formatDate(l.dueDate)}
                                                    {l.overdue && (
                                                        <span className="ml-1 text-[10px] font-bold text-rose-600">
                                                            (+{l.overdueDays}d)
                                                        </span>
                                                    )}
                                                </span>
                                            ) : (
                                                <span className="text-gray-700 font-medium">
                                                    {formatDate(l.returnedDate)}
                                                </span>
                                            )}
                                        </td>
                                        {tab === 'history' && (
                                            <td className="px-3.5 py-2 whitespace-nowrap">
                                                <StatusPill status={l.returnCondition || 'Good'} />
                                            </td>
                                        )}
                                        {tab === 'history' && (
                                            <td className="px-3.5 py-2 whitespace-nowrap text-gray-600">
                                                {l.returnedBy?.name || 'Librarian'}
                                            </td>
                                        )}
                                        <td className="px-3.5 py-2 whitespace-nowrap">
                                            {tab === 'active' ? (
                                                l.overdue ? <StatusPill status="Overdue" /> : <StatusPill status="Active" />
                                            ) : (
                                                <StatusPill status={l.returnCondition === 'Lost' ? 'Lost' : 'Returned'} />
                                            )}
                                        </td>
                                        {tab === 'active' && (
                                            <td className="px-3.5 py-2 text-right whitespace-nowrap">
                                                <button
                                                    onClick={() => openReturn(l)}
                                                    className={`${btnPrimary} py-1 text-[11px] font-semibold`}
                                                >
                                                    <FaUndo size={9} /> Record Return
                                                </button>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Record Return Modal */}
            {selected && (
                <div className={modalBackdrop} onClick={() => setSelected(null)}>
                    <div className={`${modalPanel} max-w-md`} onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-3">
                            <div className="flex items-center gap-2 text-blue-700">
                                <FaUndo size={14} />
                                <h2 className="text-sm font-bold text-gray-900">Check-in Book Return</h2>
                            </div>
                            <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-600 p-1" aria-label="Close modal">
                                <FaTimes size={13} />
                            </button>
                        </div>

                        <div className="bg-gray-50 border border-gray-200/80 rounded-lg p-3 text-xs mb-3 space-y-1">
                            <div className="flex justify-between">
                                <span className="text-gray-400 font-medium">Borrower:</span>
                                <span className="font-semibold text-gray-900">{selected.user?.name}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-400 font-medium">Book Title:</span>
                                <span className="font-semibold text-gray-900 max-w-[220px] truncate text-right">{selected.book?.title}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-400 font-medium">Physical Copy:</span>
                                <span className="font-mono font-semibold text-blue-700">{selected.copy?.copyCode}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-400 font-medium">Scheduled Due:</span>
                                <span className={selected.overdue ? 'text-rose-700 font-bold' : 'text-gray-700'}>
                                    {formatDate(selected.dueDate)} {selected.overdue ? `(Overdue by ${selected.overdueDays} days)` : ''}
                                </span>
                            </div>
                        </div>

                        {selected.overdue && (
                            <div className="bg-rose-50 border border-rose-200 text-rose-800 text-[11px] rounded-lg p-2.5 mb-3 flex items-start gap-2">
                                <FaExclamationTriangle className="text-rose-600 shrink-0 mt-0.5" />
                                <div>
                                    <span className="font-bold">Overdue Return:</span> An overdue fine of ₹5/day will be calculated automatically and recorded against the borrower.
                                </div>
                            </div>
                        )}

                        <div className="space-y-3 text-xs">
                            <div>
                                <label className={labelCls}>Returned Physical Condition *</label>
                                <select 
                                    className={inputCls} 
                                    value={returnCondition} 
                                    onChange={e => setReturnCondition(e.target.value)}
                                >
                                    <option value="Good">Good — Ready to re-shelve as Available</option>
                                    <option value="Damaged">Damaged — Needs repair (Damage fine will be assessed)</option>
                                    <option value="Lost">Lost — Unrecovered (Lost book fine will be assessed)</option>
                                </select>
                                {returnCondition !== 'Good' && (
                                    <p className="text-[11px] text-amber-700 mt-1 font-medium">
                                        {returnCondition === 'Damaged' 
                                            ? 'A standard damage assessment fee will be added to the fine record.' 
                                            : 'A book replacement fine will be charged to the member.'}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className={labelCls}>Check-in Notes</label>
                                <input 
                                    className={inputCls} 
                                    value={returnNotes} 
                                    onChange={e => setReturnNotes(e.target.value)} 
                                    placeholder="Optional condition or check-in comment" 
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-gray-100">
                            <button className={btnGhost} onClick={() => setSelected(null)} disabled={saving}>Cancel</button>
                            <button className={btnPrimary} disabled={saving} onClick={doReturn}>
                                {saving ? <><FaSpinner className="animate-spin text-xs" /> Processing…</> : <><FaCheckCircle size={11} /> Confirm Return</>}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BookReturns;