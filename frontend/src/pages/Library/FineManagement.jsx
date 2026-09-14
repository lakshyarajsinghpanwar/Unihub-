import { useEffect, useState, useCallback, useMemo } from 'react';
import { toast } from 'react-toastify';
import { FaWallet, FaSearch, FaCheck, FaTimes, FaSpinner, FaFileInvoiceDollar, FaCheckCircle, FaHandHoldingUsd } from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, formatDate, userLabel,
    LibraryHeader, LibraryMetricStrip, inputCls, labelCls, btnPrimary, btnSuccess, btnGhost, EmptyRow, LoadingRow, modalBackdrop, modalPanel
} from './LibraryShared';

const FineManagement = () => {
    const config = useAuthConfig();
    const [fines, setFines] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [payTarget, setPayTarget] = useState(null);
    const [waiveTarget, setWaiveTarget] = useState(null);
    const [waiveReason, setWaiveReason] = useState('');
    const [processing, setProcessing] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (search.trim()) params.set('search', search.trim());
            if (statusFilter) params.set('status', statusFilter);
            const res = await fetch(`${LIBRARY_API}/fines?${params.toString()}`, config);
            const json = await res.json();
            setFines(Array.isArray(json) ? json : []);
        } catch (err) {
            toast.error(err.message || 'Failed to load fines');
        } finally {
            setLoading(false);
        }
    }, [config, search, statusFilter]);

    useEffect(() => {
        const t = setTimeout(load, 250);
        return () => clearTimeout(t);
    }, [load]);

    const handlePayConfirm = async () => {
        if (!payTarget) return;
        setProcessing(true);
        try {
            const res = await fetch(`${LIBRARY_API}/fines/${payTarget._id}/pay`, {
                method: 'POST', ...config,
                headers: { 'Content-Type': 'application/json', ...config.headers },
                body: JSON.stringify({})
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Payment processing failed');
            toast.success(`Fine of ₹${payTarget.amount} marked as paid successfully`);
            setPayTarget(null);
            load();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setProcessing(false);
        }
    };

    const handleWaiveConfirm = async () => {
        if (!waiveTarget) return;
        const cleanReason = waiveReason.trim();
        if (!cleanReason) {
            toast.error('A clear waiver reason is required');
            return;
        }
        setProcessing(true);
        try {
            const res = await fetch(`${LIBRARY_API}/fines/${waiveTarget._id}/waive`, {
                method: 'POST', ...config,
                headers: { 'Content-Type': 'application/json', ...config.headers },
                body: JSON.stringify({ reason: cleanReason })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Fine waiver failed');
            toast.success(`Fine of ₹${waiveTarget.amount} waived successfully`);
            setWaiveTarget(null);
            setWaiveReason('');
            load();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setProcessing(false);
        }
    };

    const outstanding = useMemo(() => {
        return fines.filter(f => f.status === 'Outstanding').reduce((s, f) => s + (f.amount || 0), 0);
    }, [fines]);

    const collected = useMemo(() => {
        return fines.filter(f => f.status === 'Paid').reduce((s, f) => s + (f.paidAmount || f.amount || 0), 0);
    }, [fines]);

    const waived = useMemo(() => {
        return fines.filter(f => f.status === 'Waived').reduce((s, f) => s + (f.amount || 0), 0);
    }, [fines]);

    const outstandingCount = fines.filter(f => f.status === 'Outstanding').length;

    const metricItems = [
        { label: 'Outstanding Dues', value: `₹${outstanding}`, color: outstanding > 0 ? 'text-amber-700' : 'text-gray-900', subtext: `${outstandingCount} pending` },
        { label: 'Total Collected', value: `₹${collected}`, color: 'text-emerald-700', subtext: 'cleared receipts' },
        { label: 'Total Waived', value: `₹${waived}`, color: 'text-blue-700', subtext: 'authorized waivers' },
        { label: 'Total Records', value: fines.length, color: 'text-gray-900', subtext: 'all recorded fines' }
    ];

    return (
        <div className="space-y-4">
            {/* Header */}
            <LibraryHeader
                title="Fine & Penalty Management"
                subtitle="Financial ledger of library fines generated from overdue loans, damaged copies, or lost books."
            />

            {/* Compact Metric Strip */}
            <LibraryMetricStrip items={metricItems} />

            {/* Filter Toolbar */}
            <div className="bg-white border border-gray-200/90 rounded-xl p-2.5 flex items-center justify-between gap-2.5 flex-wrap shadow-2xs">
                <div className="relative flex-1 min-w-[220px]">
                    <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                    <input
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search by member name, enrollment, email, or book title…"
                        className={`${inputCls} pl-8 py-1 text-xs`}
                    />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        className={`${inputCls} w-36 py-1 text-xs`}
                        aria-label="Filter fines by Status"
                    >
                        <option value="">All Statuses</option>
                        <option value="Outstanding">Outstanding</option>
                        <option value="Paid">Paid</option>
                        <option value="Waived">Waived</option>
                    </select>
                    {(search || statusFilter) && (
                        <button
                            onClick={() => { setSearch(''); setStatusFilter(''); }}
                            className="px-2 py-1 text-xs text-gray-500 hover:text-gray-800 transition-colors"
                            title="Reset filters"
                        >
                            Reset
                        </button>
                    )}
                </div>
            </div>

            {/* Fines Table */}
            <div className="bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-gray-50/75 border-b border-gray-200 text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                            <tr>
                                <th className="px-3.5 py-2.5">Member</th>
                                <th className="px-3.5 py-2.5">Book / Copy</th>
                                <th className="px-3.5 py-2.5">Violation Reason</th>
                                <th className="px-3.5 py-2.5 text-right">Fine Amount</th>
                                <th className="px-3.5 py-2.5">Assessed On</th>
                                <th className="px-3.5 py-2.5">Status</th>
                                <th className="px-3.5 py-2.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-gray-700">
                            {loading ? (
                                <LoadingRow colSpan={7} />
                            ) : fines.length === 0 ? (
                                <EmptyRow colSpan={7} message="No fine records found matching the criteria." />
                            ) : (
                                fines.map(f => (
                                    <tr key={f._id} className="hover:bg-blue-50/20 transition-colors">
                                        <td className="px-3.5 py-2 max-w-[160px]">
                                            <div className="font-semibold text-gray-900 truncate">
                                                {f.user ? f.user.name : '—'}
                                            </div>
                                            <div className="text-[10px] text-gray-400 truncate">
                                                {f.user?.enrollmentNo || f.user?.staffId || f.user?.email || ''}
                                            </div>
                                        </td>
                                        <td className="px-3.5 py-2 max-w-[180px]">
                                            <div className="font-semibold text-gray-900 truncate" title={f.book?.title}>
                                                {f.book ? f.book.title : '—'}
                                            </div>
                                            <div className="text-[10px] font-mono text-blue-700 truncate">
                                                {f.copy?.copyCode || ''}
                                            </div>
                                        </td>
                                        <td className="px-3.5 py-2 whitespace-nowrap">
                                            <StatusPill status={f.reason} />
                                            {f.daysOverdue > 0 && (
                                                <span className="text-[10px] text-gray-500 ml-1.5 font-medium">
                                                    ({f.daysOverdue}d overdue)
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-3.5 py-2 text-right font-bold text-gray-900 whitespace-nowrap">
                                            ₹{f.amount}
                                        </td>
                                        <td className="px-3.5 py-2 text-gray-500 whitespace-nowrap">
                                            {formatDate(f.createdAt)}
                                        </td>
                                        <td className="px-3.5 py-2 whitespace-nowrap">
                                            <StatusPill status={f.status} />
                                        </td>
                                        <td className="px-3.5 py-2 text-right whitespace-nowrap">
                                            {f.status === 'Outstanding' && (
                                                <div className="inline-flex items-center gap-1.5 justify-end">
                                                    <button
                                                        onClick={() => setPayTarget(f)}
                                                        className={`${btnSuccess} py-1 text-[11px] font-semibold`}
                                                        title="Collect payment for fine"
                                                    >
                                                        <FaCheck size={9} /> Pay
                                                    </button>
                                                    <button
                                                        onClick={() => { setWaiveTarget(f); setWaiveReason(''); }}
                                                        className={`${btnGhost} py-1 text-[11px] font-semibold`}
                                                        title="Authorize waiver for fine"
                                                    >
                                                        Waive
                                                    </button>
                                                </div>
                                            )}
                                            {f.status === 'Paid' && (
                                                <span className="text-[11px] text-emerald-700 font-medium flex items-center gap-1 justify-end">
                                                    <FaCheckCircle size={10} /> Paid {f.paidDate ? formatDate(f.paidDate) : ''}
                                                </span>
                                            )}
                                            {f.status === 'Waived' && (
                                                <div className="text-[11px] text-gray-500 text-right">
                                                    <span className="italic text-gray-600 block max-w-[140px] truncate" title={f.waiverReason}>
                                                        "{f.waiverReason || 'Waived'}"
                                                    </span>
                                                    {f.waivedBy?.name && (
                                                        <span className="text-[10px] text-gray-400 block">by {f.waivedBy.name}</span>
                                                    )}
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Pay Fine Confirmation Modal */}
            {payTarget && (
                <div className={modalBackdrop} onClick={() => setPayTarget(null)}>
                    <div className={`${modalPanel} max-w-sm`} onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-3">
                            <div className="flex items-center gap-2 text-emerald-700">
                                <FaFileInvoiceDollar size={15} />
                                <h3 className="text-sm font-bold text-gray-900">Collect Fine Payment</h3>
                            </div>
                            <button onClick={() => setPayTarget(null)} className="text-gray-400 hover:text-gray-600 p-1">
                                <FaTimes size={13} />
                            </button>
                        </div>

                        <div className="bg-gray-50 border border-gray-200/80 rounded-lg p-3 text-xs space-y-1 mb-4">
                            <div className="flex justify-between">
                                <span className="text-gray-400">Borrower:</span>
                                <span className="font-semibold text-gray-900">{payTarget.user?.name}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-400">Book Title:</span>
                                <span className="font-medium text-gray-800 truncate max-w-[180px]">{payTarget.book?.title}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-400">Reason:</span>
                                <span className="font-semibold text-gray-900">{payTarget.reason}</span>
                            </div>
                            <div className="flex justify-between pt-1 border-t border-gray-200/70">
                                <span className="text-gray-600 font-bold">Amount Due:</span>
                                <span className="font-bold text-emerald-700 text-sm">₹{payTarget.amount}</span>
                            </div>
                        </div>

                        <p className="text-xs text-gray-600 leading-relaxed mb-4">
                            Confirm that <span className="font-semibold text-gray-900">₹{payTarget.amount}</span> has been received from the borrower. This will mark the fine record as Paid.
                        </p>

                        <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                            <button className={btnGhost} onClick={() => setPayTarget(null)} disabled={processing}>Cancel</button>
                            <button className={btnSuccess} disabled={processing} onClick={handlePayConfirm}>
                                {processing ? <><FaSpinner className="animate-spin text-xs" /> Recording…</> : <><FaCheck size={10} /> Confirm Payment</>}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Waive Fine Modal */}
            {waiveTarget && (
                <div className={modalBackdrop} onClick={() => setWaiveTarget(null)}>
                    <div className={`${modalPanel} max-w-sm`} onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-3">
                            <div className="flex items-center gap-2 text-blue-700">
                                <FaHandHoldingUsd size={15} />
                                <h3 className="text-sm font-bold text-gray-900">Authorize Fine Waiver</h3>
                            </div>
                            <button onClick={() => setWaiveTarget(null)} className="text-gray-400 hover:text-gray-600 p-1">
                                <FaTimes size={13} />
                            </button>
                        </div>

                        <div className="bg-gray-50 border border-gray-200/80 rounded-lg p-3 text-xs space-y-1 mb-3">
                            <div className="flex justify-between">
                                <span className="text-gray-400">Borrower:</span>
                                <span className="font-semibold text-gray-900">{waiveTarget.user?.name}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-400">Amount to Waive:</span>
                                <span className="font-bold text-blue-700">₹{waiveTarget.amount}</span>
                            </div>
                        </div>

                        <div className="space-y-1.5 mb-4">
                            <label className={labelCls}>Waiver Justification / Reason *</label>
                            <textarea
                                className={inputCls}
                                rows="3"
                                value={waiveReason}
                                onChange={e => setWaiveReason(e.target.value)}
                                placeholder="State administrative reason (e.g. Medical emergency certificate provided, academic head approval)..."
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                            <button className={btnGhost} onClick={() => setWaiveTarget(null)} disabled={processing}>Cancel</button>
                            <button className={btnPrimary} disabled={processing || !waiveReason.trim()} onClick={handleWaiveConfirm}>
                                {processing ? <><FaSpinner className="animate-spin text-xs" /> Waiving…</> : 'Authorize Waiver'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FineManagement;