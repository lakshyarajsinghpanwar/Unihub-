import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaDownload, FaPrint, FaLock, FaCheckCircle, FaMoneyCheckAlt,
    FaCalendarAlt, FaCreditCard, FaReceipt, FaTimes, FaHistory, FaInfoCircle
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    FINANCE_API, StatusPill, formatDate, formatMoney, exportCsv,
    txnStatusConfig, ONLINE_MODES, channelPill, paymentModeColor
} from './FinanceShared';

const StudentFeesView = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const [fees, setFees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [receipt, setReceipt] = useState(null);

    // Online payment modal state
    const [payFee, setPayFee] = useState(null);
    const [amount, setAmount] = useState('');
    const [mode, setMode] = useState('UPI');
    const [simulateFail, setSimulateFail] = useState(false);
    const [pendingTxn, setPendingTxn] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    const loadFees = async () => {
        const res = await axios.get(`${FINANCE_API}/me`, { headers: { Authorization: `Bearer ${token}` } });
        setFees(res.data);
    };

    useEffect(() => {
        (async () => {
            try {
                await loadFees();
            } catch (err) {
                toast.error(err.response?.data?.message || 'Failed to load your fee account');
            } finally {
                setLoading(false);
            }
        })();
    }, [token]);

    const openPay = (fee) => {
        setPayFee(fee);
        setAmount(fee.dueAmount > 0 ? String(fee.dueAmount) : '');
        setMode('UPI');
        setSimulateFail(false);
        setPendingTxn(null);
    };

    const initiate = async () => {
        const amt = Number(amount);
        if (!(amt > 0)) return toast.error('Enter a valid amount');
        if (amt > payFee.dueAmount) return toast.error(`Amount cannot exceed the outstanding balance (${formatMoney(payFee.dueAmount)})`);
        setSubmitting(true);
        try {
            const res = await axios.post(`${FINANCE_API}/me/payments/initiate`, {
                studentFeeId: payFee._id, amount: amt, paymentMode: mode
            }, { headers: { Authorization: `Bearer ${token}` } });
            setPendingTxn(res.data.transaction);
            toast.success('Payment initiated — you can now confirm it');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to initiate payment');
        } finally {
            setSubmitting(false);
        }
    };

    const execute = async () => {
        setSubmitting(true);
        try {
            const res = await axios.post(`${FINANCE_API}/me/payments/${pendingTxn._id}/execute`, {
                simulate: simulateFail
            }, { headers: { Authorization: `Bearer ${token}` } });
            const txn = res.data.transaction || res.data;
            if (txn.status === 'success') {
                toast.success('Payment successful');
                await loadFees();
                if (txn.receiptNumber) {
                    const f = fees.find(x => x._id === payFee._id);
                    setReceipt({ number: txn.receiptNumber, transaction: { ...txn, paymentMode: mode }, fee: f });
                }
                setPendingTxn(null);
                setPayFee(null);
            } else {
                toast.error(txn.reason || 'Payment failed. Your balance was not charged.');
                setPendingTxn(null);
                setPayFee(null);
                await loadFees();
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to execute payment');
        } finally {
            setSubmitting(false);
        }
    };

    const exportOwn = () => {
        const rows = [];
        fees.forEach(f => {
            (f.transactions || []).forEach(t => {
                rows.push({
                    'Academic Year': f.academicYear, 'Semester': f.semester, 'Transaction Date': formatDate(t.paymentDate),
                    'Amount': t.amount, 'Mode': t.paymentMode, 'Channel': t.channel === 'online' ? 'Online' : 'Offline', 'Reference': t.referenceId,
                    'Status': t.status === 'success' ? 'Successful' : t.status, 'Receipt': t.receiptNumber || ''
                });
            });
        });
        if (!exportCsv(rows, 'my-fee-transactions.csv')) toast.error('Nothing to export');
    };

    const openLatestReceipt = (f) => {
        const successful = (f.transactions || []).filter(t => t.status === 'success');
        if (successful.length === 0) return toast.error('No successful payment receipts found');
        setReceipt({ number: successful[0].receiptNumber, transaction: successful[0], fee: f });
    };

    const downloadReceipt = () => {
        if (!receipt) return;
        const t = receipt.transaction || {};
        const lines = [
            'UniHub University — Official Fee Payment Receipt',
            '================================================',
            `Receipt No       : ${receipt.number || '—'}`,
            `Student          : ${user?.name || '—'}`,
            `Enrollment No    : ${user?.enrollmentNo || user?.rollNumber || '—'}`,
            `Academic Year    : ${receipt.fee ? `${receipt.fee.academicYear} · Semester ${receipt.fee.semester}` : '—'}`,
            `Payment Date     : ${formatDate(t.paymentDate)}`,
            `Payment Mode     : ${t.paymentMode || '—'}`,
            `Channel          : ${t.channel === 'online' ? 'Online Gateway' : 'Offline Counter'}`,
            `Reference ID     : ${t.referenceId || '—'}`,
            '------------------------------------------------',
            `Amount Received  : ₹${Number(t.amount || 0).toLocaleString('en-IN')}`,
            'Status           : SUCCESSFUL / VERIFIED',
            '================================================',
            'This is a digitally generated university document.'
        ];
        const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `receipt-${(receipt.number || 'download').replace(/[^A-Za-z0-9-]/g, '')}.txt`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="p-4 sm:p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-black text-slate-900 flex items-center gap-2.5">
                        <span className="p-2.5 bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-xl shadow-md shadow-indigo-100">
                            <FaMoneyCheckAlt size={20} />
                        </span>
                        My Fee Account
                    </h1>
                    <p className="text-slate-500 mt-1 text-xs sm:text-sm font-medium">
                        View academic fees, outstanding dues, payment histories, and download receipts.
                    </p>
                </div>
                <button
                    onClick={exportOwn}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold text-xs hover:bg-slate-50 shadow-sm transition"
                >
                    <FaDownload className="text-indigo-600" size={11} /> Export Transactions
                </button>
            </div>

            {loading && (
                <div className="p-12 max-w-4xl mx-auto text-center space-y-3">
                    <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs font-semibold text-slate-500">Loading fee account details...</p>
                </div>
            )}

            {!loading && fees.length === 0 && (
                <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center shadow-sm">
                    <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center mx-auto mb-3">
                        <FaReceipt size={26} />
                    </div>
                    <h3 className="text-base font-bold text-slate-800">No Fee Accounts Found</h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                        No fee ledger has been linked to your student ID. Please contact the University Finance Department for enrollment invoices.
                    </p>
                </div>
            )}

            {fees.map(f => (
                <div
                    key={f._id}
                    className={`bg-white border ${f.status === 'Overdue' ? 'border-rose-200 ring-1 ring-rose-100' : 'border-slate-200/80'} rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all`}
                >
                    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 bg-slate-50/70">
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="font-extrabold text-slate-900 text-base">
                                    {f.academicYear} · Semester {f.semester}
                                </h3>
                                <StatusPill status={f.status} />
                            </div>
                            <p className="text-xs text-slate-500 font-medium mt-0.5">
                                {f.program || 'Undergraduate'} · {f.course} · {f.department}
                                {f.specialization && <span className="font-semibold text-indigo-600"> · {f.specialization}</span>}
                                {f.division && <span> · Division {f.division}</span>}
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            {f.dueAmount > 0 && !f.waived && (
                                <button
                                    onClick={() => openPay(f)}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 rounded-xl shadow-md shadow-indigo-100 transition"
                                >
                                    <FaCreditCard size={11} /> Pay Due ({formatMoney(f.dueAmount)})
                                </button>
                            )}
                            {f.dueAmount === 0 && f.status === 'Paid' && (
                                <>
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full">
                                        <FaCheckCircle size={11} /> Fully Settled
                                    </span>
                                    <button
                                        onClick={() => openLatestReceipt(f)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition"
                                    >
                                        <FaPrint size={11} /> View Receipt
                                    </button>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 p-5">
                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5">
                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Scheduled</p>
                            <p className="text-xl font-black text-slate-900 mt-0.5">{formatMoney(f.totalFees)}</p>
                            <p className="text-[11px] text-slate-400 mt-0.5">Total semester fees</p>
                        </div>
                        <div className="bg-gradient-to-br from-emerald-50/70 to-teal-50/50 border border-emerald-100 rounded-xl p-3.5">
                            <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Amount Paid</p>
                            <p className="text-xl font-black text-emerald-900 mt-0.5">{formatMoney(f.paidAmount)}</p>
                            <p className="text-[11px] text-emerald-600 mt-0.5">Cleared payments</p>
                        </div>
                        <div className={`rounded-xl p-3.5 border ${f.dueAmount > 0 ? 'bg-gradient-to-br from-rose-50/70 to-pink-50/50 border-rose-100' : 'bg-slate-50 border-slate-100'}`}>
                            <p className={`text-[11px] font-bold uppercase tracking-wider ${f.dueAmount > 0 ? 'text-rose-700' : 'text-slate-400'}`}>
                                Outstanding Due
                            </p>
                            <p className={`text-xl font-black mt-0.5 ${f.dueAmount > 0 ? 'text-rose-900' : 'text-slate-900'}`}>
                                {formatMoney(f.dueAmount)}
                            </p>
                            <p className={`text-[11px] mt-0.5 ${f.dueAmount > 0 ? 'text-rose-600 font-medium' : 'text-slate-400'}`}>
                                {f.dueAmount > 0 ? 'Payment required' : 'Zero balance'}
                            </p>
                        </div>
                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5">
                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Due Date</p>
                            <p className="text-base sm:text-lg font-bold text-slate-800 mt-0.5">{formatDate(f.dueDate)}</p>
                            <p className="text-[11px] text-slate-400 mt-0.5">Scheduled deadline</p>
                        </div>
                    </div>

                    <div className="px-5 pb-5 space-y-5">
                        <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
                                <FaReceipt size={11} className="text-indigo-500" /> Fee Breakdown
                            </h4>
                            <div className="overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full text-xs sm:text-sm">
                                    <thead className="bg-slate-50 text-slate-500 text-[11px] uppercase font-bold border-b border-slate-200">
                                        <tr>
                                            <th className="py-2.5 px-3 text-left">Fee Component</th>
                                            <th className="py-2.5 px-3 text-right">Total Amount</th>
                                            <th className="py-2.5 px-3 text-right">Paid Amount</th>
                                            <th className="py-2.5 px-3 text-right">Remaining Balance</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {(f.components || []).map((c, i) => (
                                            <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                                                <td className="py-2.5 px-3 font-semibold text-slate-800">{c.name}</td>
                                                <td className="py-2.5 px-3 text-right text-slate-600 font-medium">{formatMoney(c.amount)}</td>
                                                <td className="py-2.5 px-3 text-right text-emerald-600 font-semibold">{formatMoney(c.paidAmount)}</td>
                                                <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                                                    {formatMoney(Math.max(0, c.amount - c.paidAmount))}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {(f.transactions || []).length > 0 && (
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
                                    <FaHistory size={11} className="text-indigo-500" /> Payment & Transaction History
                                </h4>
                                <div className="overflow-x-auto rounded-xl border border-slate-200">
                                    <table className="w-full text-xs sm:text-sm">
                                        <thead className="bg-slate-50 text-slate-500 text-[11px] uppercase font-bold border-b border-slate-200">
                                            <tr>
                                                <th className="py-2.5 px-3 text-left">Date</th>
                                                <th className="py-2.5 px-3 text-right">Amount</th>
                                                <th className="py-2.5 px-3 text-center">Mode</th>
                                                <th className="py-2.5 px-3 text-center">Channel</th>
                                                <th className="py-2.5 px-3 text-left">Reference</th>
                                                <th className="py-2.5 px-3 text-center">Status</th>
                                                <th className="py-2.5 px-3 text-center">Receipt</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {f.transactions.map(t => (
                                                <tr key={t._id} className="hover:bg-slate-50/50 transition-colors">
                                                    <td className="py-2.5 px-3 text-xs text-slate-600 font-medium">{formatDate(t.paymentDate)}</td>
                                                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">{formatMoney(t.amount)}</td>
                                                    <td className="py-2.5 px-3 text-center text-xs">
                                                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${paymentModeColor[t.paymentMode] || 'bg-slate-100 text-slate-700'}`}>
                                                            {t.paymentMode}
                                                        </span>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-center text-xs">{channelPill(t.channel)}</td>
                                                    <td className="py-2.5 px-3 text-xs font-mono text-slate-500">{t.referenceId}</td>
                                                    <td className="py-2.5 px-3 text-center text-xs">
                                                        <StatusPill status={t.status} map={txnStatusConfig} />
                                                    </td>
                                                    <td className="py-2.5 px-3 text-center">
                                                        {t.receiptNumber ? (
                                                            <button
                                                                onClick={() => setReceipt({ number: t.receiptNumber, transaction: t, fee: f })}
                                                                className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 transition"
                                                            >
                                                                <FaPrint size={10} /> {t.receiptNumber}
                                                            </button>
                                                        ) : (
                                                            <span className="text-xs text-slate-300">—</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            ))}

            {payFee && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100" onClick={e => e.stopPropagation()}>
                        <div className="bg-gradient-to-r from-blue-700 via-indigo-600 to-indigo-700 px-6 py-5 text-white">
                            <div className="flex justify-between items-start">
                                <div>
                                    <span className="text-[10px] uppercase tracking-wider font-extrabold text-blue-200">Fee Payment</span>
                                    <h2 className="text-lg font-black text-white mt-0.5">
                                        Pay {payFee.academicYear} · Sem {payFee.semester}
                                    </h2>
                                    <p className="text-indigo-200 text-xs mt-0.5">
                                        Outstanding balance: <span className="font-bold text-white">{formatMoney(payFee.dueAmount)}</span>
                                    </p>
                                </div>
                                <button
                                    onClick={() => setPayFee(null)}
                                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
                                >
                                    <FaTimes size={13} />
                                </button>
                            </div>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-600 mb-1.5">Amount to Pay (₹)</label>
                                <input
                                    type="number"
                                    min="1"
                                    max={payFee.dueAmount}
                                    value={amount}
                                    disabled={!!pendingTxn}
                                    onChange={e => setAmount(e.target.value)}
                                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-600 mb-1.5">Payment Method</label>
                                <select
                                    value={mode}
                                    onChange={e => setMode(e.target.value)}
                                    disabled={!!pendingTxn}
                                    className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                                >
                                    {ONLINE_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                                </select>
                            </div>
                            {pendingTxn && (
                                <div className="bg-indigo-50/80 border border-indigo-100 rounded-xl p-3.5 text-xs text-indigo-900">
                                    <p className="font-bold">Payment Session Active: #{pendingTxn.referenceId}</p>
                                    <p className="text-indigo-700 mt-1">Ready to process through payment gateway test sandbox.</p>
                                    <label className="flex items-center gap-2 mt-2.5 cursor-pointer font-medium text-slate-700">
                                        <input
                                            type="checkbox"
                                            checked={simulateFail}
                                            onChange={e => setSimulateFail(e.target.checked)}
                                            className="rounded text-indigo-600 focus:ring-indigo-500"
                                        />
                                        Simulate gateway failure (sandbox verification)
                                    </label>
                                </div>
                            )}
                            <p className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
                                <FaLock size={11} /> 256-bit encrypted simulated university gateway.
                            </p>
                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                                <button
                                    onClick={() => setPayFee(null)}
                                    className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                                >
                                    Cancel
                                </button>
                                {pendingTxn ? (
                                    <button
                                        onClick={execute}
                                        disabled={submitting}
                                        className={`px-5 py-2.5 text-xs font-bold rounded-xl text-white shadow-md transition ${simulateFail ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-200' : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200'}`}
                                    >
                                        {submitting ? 'Processing…' : simulateFail ? 'Simulate Failure' : 'Confirm & Authorize'}
                                    </button>
                                ) : (
                                    <button
                                        onClick={initiate}
                                        disabled={submitting}
                                        className="px-5 py-2.5 text-xs font-bold rounded-xl text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md shadow-indigo-200 transition"
                                    >
                                        {submitting ? 'Initiating…' : 'Proceed to Payment'}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {receipt && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn" onClick={() => setReceipt(null)}>
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-hidden border border-slate-100" onClick={e => e.stopPropagation()}>
                        <div className="bg-gradient-to-r from-blue-700 via-indigo-600 to-indigo-700 px-6 py-5 text-white">
                            <div className="flex justify-between items-start">
                                <div>
                                    <span className="text-[10px] uppercase tracking-wider font-extrabold text-blue-200">Official Receipt</span>
                                    <h2 className="text-lg font-black text-white mt-0.5">UniHub University</h2>
                                    <p className="text-indigo-200 text-xs">Transaction & Fee Settlement Voucher</p>
                                </div>
                                <button
                                    onClick={() => setReceipt(null)}
                                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
                                >
                                    <FaTimes size={13} />
                                </button>
                            </div>
                        </div>
                        <div className="p-6 overflow-y-auto max-h-[60vh] space-y-4">
                            <div className="grid grid-cols-2 gap-3 text-xs">
                                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                    <span className="text-[10px] uppercase font-bold text-slate-400">Receipt No</span>
                                    <p className="font-bold text-slate-800 mt-0.5 font-mono">{receipt.number}</p>
                                </div>
                                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                    <span className="text-[10px] uppercase font-bold text-slate-400">Payment Date</span>
                                    <p className="font-bold text-slate-800 mt-0.5">{formatDate(receipt.transaction?.paymentDate)}</p>
                                </div>
                                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                    <span className="text-[10px] uppercase font-bold text-slate-400">Student Name</span>
                                    <p className="font-bold text-slate-800 mt-0.5">{user?.name || '—'}</p>
                                </div>
                                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                    <span className="text-[10px] uppercase font-bold text-slate-400">Enrollment / Roll No</span>
                                    <p className="font-bold text-slate-800 mt-0.5 font-mono">{user?.enrollmentNo || user?.rollNumber || '—'}</p>
                                </div>
                                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                    <span className="text-[10px] uppercase font-bold text-slate-400">Payment Mode</span>
                                    <p className="font-bold text-slate-800 mt-0.5">{receipt.transaction?.paymentMode || '—'}</p>
                                </div>
                                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                    <span className="text-[10px] uppercase font-bold text-slate-400">Transaction Ref</span>
                                    <p className="font-bold text-slate-800 mt-0.5 font-mono truncate">{receipt.transaction?.referenceId || '—'}</p>
                                </div>
                            </div>
                            <div className="bg-emerald-50/70 border border-emerald-100 p-4 rounded-2xl flex items-center justify-between">
                                <div>
                                    <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Amount Paid</span>
                                    <p className="text-2xl font-black text-emerald-950 mt-0.5">{formatMoney(receipt.transaction?.amount)}</p>
                                </div>
                                <span className="px-3 py-1 bg-emerald-100 text-emerald-800 font-bold text-xs rounded-full border border-emerald-200">
                                    Confirmed
                                </span>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 px-6 py-4 bg-slate-50 border-t border-slate-100">
                            <button
                                onClick={() => setReceipt(null)}
                                className="px-4 py-2 text-xs font-bold border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-100 transition"
                            >
                                Close
                            </button>
                            <button
                                onClick={downloadReceipt}
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold border border-indigo-200 text-indigo-600 bg-white hover:bg-indigo-50 rounded-xl shadow-sm transition"
                            >
                                <FaDownload size={11} /> Download
                            </button>
                            <button
                                onClick={() => window.print()}
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 shadow-md shadow-indigo-100 transition"
                            >
                                <FaPrint size={11} /> Print
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentFeesView;