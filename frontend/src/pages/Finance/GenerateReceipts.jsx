import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaDownload, FaFileInvoiceDollar, FaPrint, FaRedo } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { FINANCE_API, StatusPill, formatDate, formatMoney, exportCsv, OPTIONS_DEFAULTS } from './FinanceShared';

const GenerateReceipts = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [options, setOptions] = useState(OPTIONS_DEFAULTS);
    const [filters, setFilters] = useState({ academicYear: '', semester: '', search: '' });
    const [txns, setTxns] = useState([]);
    const [receiptDocs, setReceiptDocs] = useState([]);
    const [viewing, setViewing] = useState(null);
    const [loading, setLoading] = useState(true);

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (filters.academicYear) params.academicYear = filters.academicYear;
            if (filters.semester) params.semester = filters.semester;
            if (filters.search) params.search = filters.search;
            const [txnRes, recRes] = await Promise.all([
                axios.get(`${FINANCE_API}/transactions`, { params, ...config }),
                axios.get(`${FINANCE_API}/receipts`, { params, ...config }),
            ]);
            setTxns(txnRes.data);
            setReceiptDocs(recRes.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load transactions');
        } finally {
            setLoading(false);
        }
    }, [filters, config]);

    useEffect(() => {
        (async () => {
            try {
                const res = await axios.get(`${FINANCE_API}/options`, config);
                setOptions(prev => ({ ...OPTIONS_DEFAULTS, ...res.data }));
                setFilters(f => ({ ...f, academicYear: f.academicYear || (res.data.academicYears[0] || '') }));
            } catch (err) {
                toast.error(err.response?.data?.message || 'Failed to load options');
            }
        })();
    }, [config]);
    useEffect(() => { loadData(); }, [loadData]);

    const generateReceipt = async (txn) => {
        try {
            const res = await axios.post(`${FINANCE_API}/receipts`, { transactionId: txn._id }, config);
            toast.success(res.data.reprint ? 'Receipt reprinted (already issued)' : 'Receipt generated');
            setViewing({ receipt: res.data.receipt });
            loadData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to generate receipt');
        }
    };

    const viewReceipt = async (receipt) => {
        try {
            const res = await axios.get(`${FINANCE_API}/receipts/${receipt.transactionId}`, config);
            setViewing(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load receipt');
        }
    };

    const statusFor = (txn) => (txn.receiptNumber ? 'issued' : 'pending');

    const exportIssued = () => {
        const ok = exportCsv(receiptDocs.map(r => ({
            'Receipt No': r.receiptNumber, 'Student': r.student?.name, 'Enrollment No': r.student?.enrollmentNo,
            'Year': r.academicYear, 'Semester': r.semester, 'Amount': r.amount, 'Mode': r.paymentMode,
            'Reference': r.referenceId, 'Date': formatDate(r.paymentDate), 'Issued At': formatDate(r.receiptIssuedAt)
        })), 'receipts.csv');
        if (!ok) toast.error('Nothing to export');
    };

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Generate Receipts</h1>
                    <p className="text-sm text-gray-500">Issue official receipts for successful payments ({user?.name || ''})</p>
                </div>
                <button onClick={exportIssued} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg shadow-2xs transition-colors">
                    <FaDownload /> Export Receipts
                </button>
            </div>

            <div className="bg-white border rounded-xl p-4 grid grid-cols-2 md:grid-cols-3 gap-3 items-end">
                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase">Academic Year</label>
                    <select value={filters.academicYear} onChange={e => setFilters({ ...filters, academicYear: e.target.value })}
                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                        {options.academicYears.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase">Semester</label>
                    <select value={filters.semester} onChange={e => setFilters({ ...filters, semester: e.target.value })}
                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                        <option value="">All</option>
                        {options.semesters.map(s => <option key={s} value={s}>Sem {s}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase">Search</label>
                    <input value={filters.search} onChange={e => setFilters({ ...filters, search: e.target.value })}
                        placeholder="Student / Receipt No" className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
                </div>
            </div>

            <div className="bg-white border rounded-xl overflow-x-auto shadow-2xs">
                <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-50/70">
                    <h3 className="font-bold text-slate-800 text-sm">Successful Transactions ({txns.length})</h3>
                    <span className="text-xs text-slate-500 font-medium">Official payment receipt ledger · Generate new receipts or reprint issued receipts</span>
                </div>
                <table className="w-full text-sm">
                    <thead>
                        <tr className="border-b bg-slate-50/80 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                            <th className="px-4 py-3">Date</th><th className="px-4 py-3">Student</th><th className="px-4 py-3">Amount</th>
                            <th className="px-4 py-3">Mode</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Receipt</th>
                            <th className="px-4 py-3">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">Loading…</td></tr>}
                        {txns.filter(t => t.status === 'success').length === 0 && !loading && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No successful transactions found.</td></tr>}
                        {txns.filter(t => t.status === 'success').map(t => {
                            const issued = statusFor(t) === 'issued';
                            return (
                                <tr key={t._id} className="border-b hover:bg-slate-50/60 transition-colors">
                                    <td className="px-4 py-3 text-xs text-slate-600 font-medium">{formatDate(t.paymentDate)}</td>
                                    <td className="px-4 py-3">
                                        <p className="font-semibold text-slate-800">{t.student?.name}</p>
                                        <p className="text-xs text-slate-400 mt-0.5">{t.student?.enrollmentNo} · {t.academicYear} Sem {t.semester}</p>
                                    </td>
                                    <td className="px-4 py-3 font-bold text-slate-800">{formatMoney(t.amount)}</td>
                                    <td className="px-4 py-3 text-xs text-slate-600">{t.paymentMode}</td>
                                    <td className="px-4 py-3 text-xs text-slate-500 font-mono">{t.referenceId}</td>
                                    <td className="px-4 py-3">
                                        {issued
                                            ? <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">{t.receiptNumber}</span>
                                            : <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">Pending</span>}
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-1.5">
                                            {issued ? (
                                                <button onClick={() => viewReceipt({ transactionId: t._id })} className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg shadow-2xs transition-colors">
                                                    <FaRedo /> Reprint
                                                </button>
                                            ) : (
                                                <button onClick={() => generateReceipt(t)} className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg shadow-2xs transition-colors">
                                                    <FaFileInvoiceDollar /> Generate
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {viewing && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
                        <div id="receipt-card" className="p-8">
                            <div className="text-center border-b-2 border-dashed pb-4">
                                <h2 className="text-2xl font-bold text-gray-800 tracking-wide">UniHub University</h2>
                                <p className="text-sm text-gray-500">Fee Payment Receipt</p>
                            </div>
                            <div className="py-4 space-y-2 text-sm">
                                <div className="flex justify-between"><span className="text-gray-500">Receipt No</span><b className="text-gray-800">{viewing.receipt?.receiptNumber}</b></div>
                                <div className="flex justify-between"><span className="text-gray-500">Student</span><b className="text-gray-800">{viewing.receipt?.student?.name}</b></div>
                                <div className="flex justify-between"><span className="text-gray-500">Enrollment No</span><b className="text-gray-800">{viewing.receipt?.student?.enrollmentNo}</b></div>
                                <div className="flex justify-between"><span className="text-gray-500">Programme</span><b className="text-gray-800">{viewing.receipt?.student?.department} ({viewing.receipt?.student?.course})</b></div>
                                <div className="flex justify-between"><span className="text-gray-500">Academic Year</span><b className="text-gray-800">{viewing.receipt?.academicYear} · Semester {viewing.receipt?.semester}</b></div>
                                <div className="flex justify-between"><span className="text-gray-500">Payment Date</span><b className="text-gray-800">{formatDate(viewing.receipt?.paymentDate)}</b></div>
                                <div className="flex justify-between"><span className="text-gray-500">Payment Mode</span><b className="text-gray-800">{viewing.receipt?.paymentMode}</b></div>
                                <div className="flex justify-between"><span className="text-gray-500">Reference</span><b className="text-gray-800">{viewing.receipt?.referenceId}</b></div>
                                {viewing.receipt?.receivedBy?.name && (
                                    <div className="flex justify-between"><span className="text-gray-500">Received By</span><b className="text-gray-800">{viewing.receipt.receivedBy.name}{viewing.receipt.receivedBy.position ? ` (${viewing.receipt.receivedBy.position})` : ''}</b></div>
                                )}
                            </div>
                            <div className="border-t-2 border-dashed pt-4 flex justify-between items-center">
                                <span className="text-gray-500 text-sm">Amount Received</span>
                                <span className="text-2xl font-bold text-gray-900">{formatMoney(viewing.receipt?.amount)}</span>
                            </div>
                            <div className="mt-6 flex justify-between items-end">
                                <p className="text-center text-xs text-gray-400">{viewing.receipt?.paymentStatus} · Issued {formatDate(viewing.receipt?.receiptIssuedAt)}</p>
                                {viewing.receipt?.receivedBy?.name && (
                                    <div className="text-right">
                                        <p className="text-xs text-gray-500 mb-1">Authorized Signatory</p>
                                        <p className="font-semibold text-gray-800 text-sm border-t border-gray-300 pt-1">{viewing.receipt.receivedBy.name}{viewing.receipt.receivedBy.staffId ? ` · ${viewing.receipt.receivedBy.staffId}` : ''}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 px-6 pb-6 bg-gray-50 rounded-b-2xl">
                            <button onClick={() => setViewing(null)} className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors">Close</button>
                            <button onClick={() => window.print()} className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors shadow-2xs">
                                <FaPrint /> Print
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default GenerateReceipts;