import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaDownload, FaPrint, FaLock, FaCheckCircle } from 'react-icons/fa';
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
            'UniHub University — Fee Payment Receipt',
            '--------------------------------------',
            `Receipt No       : ${receipt.number || '—'}`,
            `Student          : ${user?.name || '—'}`,
            `Enrollment No    : ${user?.enrollmentNo || '—'}`,
            `Academic Year    : ${receipt.fee ? `${receipt.fee.academicYear} · Semester ${receipt.fee.semester}` : '—'}`,
            `Payment Date     : ${formatDate(t.paymentDate)}`,
            `Payment Mode     : ${t.paymentMode || '—'}`,
            `Channel          : ${t.channel === 'online' ? 'Online' : 'Offline'}`,
            `Reference        : ${t.referenceId || '—'}`,
            '--------------------------------------',
            `Amount Received  : ₹${Number(t.amount || 0).toLocaleString('en-IN')}`,
            'Status           : Successful — Paid in full'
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
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">My Fees</h1>
                    <p className="text-sm text-gray-500">Fee accounts maintained by the university Finance office ({user?.name || ''})</p>
                </div>
                <button onClick={exportOwn} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg">
                    <FaDownload /> Export Transactions
                </button>
            </div>

            {loading && <p className="text-sm text-gray-400">Loading fee account…</p>}
            {!loading && fees.length === 0 && (
                <div className="bg-white border rounded-xl p-10 text-center text-gray-400 text-sm">
                    No fee account has been created for you yet. Contact the Finance office.
                </div>
            )}

            {fees.map(f => (
                <div key={f._id} className={`bg-white border rounded-xl ${f.status === 'Overdue' ? 'border-rose-300' : ''} overflow-hidden`}>
                    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b bg-gray-50">
                        <div>
                            <h3 className="font-bold text-gray-800">{f.academicYear} · Semester {f.semester}</h3>
                            <p className="text-xs text-gray-500">
                                {f.program || 'UG'} · {f.course} · {f.department} · <span className="font-semibold text-indigo-700">{f.specialization || 'Core'}</span> {f.division && `· Division ${f.division}`}
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <StatusPill status={f.status} />
                            {f.dueAmount > 0 && !f.waived && (
                                <button onClick={() => openPay(f)} className="px-4 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm">
                                    Pay Fees
                                </button>
                            )}
                            {f.dueAmount === 0 && f.status === 'Paid' && (
                                <>
                                    <span className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-100 rounded-lg">
                                        <FaCheckCircle /> Paid in Full
                                    </span>
                                    <button onClick={() => openLatestReceipt(f)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg">
                                        <FaPrint /> View Receipt
                                    </button>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="grid md:grid-cols-4 gap-4 px-5 py-4">
                        <div className="bg-indigo-50 rounded-xl p-3">
                            <p className="text-xs text-gray-500">Total Fees</p>
                            <p className="text-lg font-bold text-indigo-700">{formatMoney(f.totalFees)}</p>
                        </div>
                        <div className="bg-emerald-50 rounded-xl p-3">
                            <p className="text-xs text-gray-500">Paid</p>
                            <p className="text-lg font-bold text-emerald-700">{formatMoney(f.paidAmount)}</p>
                        </div>
                        <div className="bg-rose-50 rounded-xl p-3">
                            <p className="text-xs text-gray-500">Due</p>
                            <p className="text-lg font-bold text-rose-700">{formatMoney(f.dueAmount)}</p>
                        </div>
                        <div className="bg-gray-50 rounded-xl p-3">
                            <p className="text-xs text-gray-500">Due Date</p>
                            <p className="text-lg font-bold text-gray-800">{formatDate(f.dueDate)}</p>
                        </div>
                    </div>

                    <div className="px-5 pb-4">
                        <h4 className="text-xs font-bold uppercase tracking-wide text-gray-400 mb-2">Fee Breakdown</h4>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b text-left text-xs text-gray-400 uppercase font-semibold">
                                        <th className="py-2">Component</th><th className="py-2">Total</th>
                                        <th className="py-2">Paid</th><th className="py-2">Balance</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(f.components || []).map((c, i) => (
                                        <tr key={i} className="border-b">
                                            <td className="py-2 font-medium text-gray-800">{c.name}</td>
                                            <td className="py-2">{formatMoney(c.amount)}</td>
                                            <td className="py-2 text-emerald-600">{formatMoney(c.paidAmount)}</td>
                                            <td className="py-2 font-semibold">{formatMoney(Math.max(0, c.amount - c.paidAmount))}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {(f.transactions || []).length > 0 && (
                            <>
                                <h4 className="text-xs font-bold uppercase tracking-wide text-gray-400 mt-5 mb-2">Payments</h4>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="border-b text-left text-xs text-gray-400 uppercase font-semibold">
                                                <th className="py-2">Date</th><th className="py-2">Amount</th><th className="py-2">Mode</th>
                                                <th className="py-2">Channel</th><th className="py-2">Reference</th><th className="py-2">Status</th><th className="py-2">Receipt</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {f.transactions.map(t => (
                                                <tr key={t._id} className="border-b">
                                                    <td className="py-2 text-xs">{formatDate(t.paymentDate)}</td>
                                                    <td className="py-2 font-semibold">{formatMoney(t.amount)}</td>
                                                    <td className="py-2 text-xs"><span className={`inline-block px-1.5 py-0.5 rounded ${paymentModeColor[t.paymentMode] || 'bg-gray-100'}`}>{t.paymentMode}</span></td>
                                                    <td className="py-2 text-xs">{channelPill(t.channel)}</td>
                                                    <td className="py-2 text-xs text-gray-500">{t.referenceId}</td>
                                                    <td className="py-2 text-xs"><StatusPill status={t.status} map={txnStatusConfig} /></td>
                                                    <td className="py-2">
                                                        {t.receiptNumber ? (
                                                            <button onClick={() => setReceipt({ number: t.receiptNumber, transaction: t, fee: f })} className="flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline">
                                                                <FaPrint /> {t.receiptNumber}
                                                            </button>
                                                        ) : <span className="text-xs text-gray-300">—</span>}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            ))}

            {payFee && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
                        <div className="px-6 py-4 border-b">
                            <h2 className="text-lg font-bold text-gray-800">Pay {payFee.academicYear} · Sem {payFee.semester}</h2>
                            <p className="text-xs text-gray-500">Outstanding {formatMoney(payFee.dueAmount)} · Paid through secure sandbox gateway</p>
                        </div>
                        <div className="px-6 py-4 space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 mb-1">Amount (₹)</label>
                                <input
                                    type="number" min="1" max={payFee.dueAmount} value={amount} disabled={!!pendingTxn}
                                    onChange={e => setAmount(e.target.value)}
                                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 mb-1">Payment Method</label>
                                <select value={mode} onChange={e => setMode(e.target.value)} disabled={!!pendingTxn}
                                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400">
                                    {ONLINE_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                                </select>
                            </div>
                            {pendingTxn && (
                                <div className="bg-sky-50 border border-sky-200 rounded-lg p-3 text-xs text-sky-800">
                                    <b>Payment #{pendingTxn.referenceId}</b> is initiated and waiting for confirmation.
                                    <label className="flex items-center gap-2 mt-2 cursor-pointer">
                                        <input type="checkbox" checked={simulateFail} onChange={e => setSimulateFail(e.target.checked)} />
                                        Simulate gateway failure (sandbox test only)
                                    </label>
                                </div>
                            )}
                            <p className="flex items-center gap-1.5 text-[11px] text-gray-400">
                                <FaLock /> Test mode — no real money is moved.
                            </p>
                        </div>
                        <div className="flex justify-end gap-2 px-6 pb-5">
                            <button onClick={() => setPayFee(null)} className="px-4 py-2 text-sm border rounded-lg text-gray-600">Close</button>
                            {pendingTxn ? (
                                <button onClick={execute} disabled={submitting}
                                    className={`px-4 py-2 text-sm rounded-lg font-semibold text-white ${simulateFail ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}>
                                    {submitting ? 'Processing…' : simulateFail ? 'Mark as Failed' : 'Confirm Payment'}
                                </button>
                            ) : (
                                <button onClick={initiate} disabled={submitting}
                                    className="px-4 py-2 text-sm rounded-lg font-semibold text-white bg-sky-600 hover:bg-sky-700">
                                    {submitting ? 'Initiating…' : 'Proceed to Pay'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {receipt && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
                        <div className="p-8">
                            <div className="text-center border-b-2 border-dashed pb-4">
                                <h2 className="text-2xl font-bold text-gray-800 tracking-wide">UniHub University</h2>
                                <p className="text-sm text-gray-500">Fee Payment Receipt</p>
                            </div>
                            <div className="py-4 space-y-2 text-sm">
                                <div className="flex justify-between"><span className="text-gray-500">Receipt No</span><b>{receipt.number}</b></div>
                                <div className="flex justify-between"><span className="text-gray-500">Student</span><b>{user?.name}</b></div>
                                <div className="flex justify-between"><span className="text-gray-500">Enrollment No</span><b>{user?.enrollmentNo}</b></div>
                                <div className="flex justify-between"><span className="text-gray-500">Academic Year</span><b>{receipt.transaction ? `${receipt.fee?.academicYear} · Semester ${receipt.fee?.semester}` : '—'}</b></div>
                                <div className="flex justify-between"><span className="text-gray-500">Payment Date</span><b>{formatDate(receipt.transaction?.paymentDate)}</b></div>
                                <div className="flex justify-between"><span className="text-gray-500">Payment Mode</span><b>{receipt.transaction?.paymentMode}</b></div>
                                <div className="flex justify-between"><span className="text-gray-500">Channel</span><b>{receipt.transaction?.channel === 'online' ? 'Online' : 'Offline'}</b></div>
                                <div className="flex justify-between"><span className="text-gray-500">Reference</span><b>{receipt.transaction?.referenceId}</b></div>
                            </div>
                            <div className="border-t-2 border-dashed pt-4 flex justify-between items-center">
                                <span className="text-gray-500 text-sm">Amount Received</span>
                                <span className="text-2xl font-bold text-gray-900">{formatMoney(receipt.transaction?.amount)}</span>
                            </div>
                            <p className="text-center text-xs text-gray-400 mt-5">Successful · Paid in full for the above</p>
                        </div>
                        <div className="flex justify-end gap-2 px-6 pb-6 bg-gray-50 rounded-b-2xl">
                            <button onClick={() => setReceipt(null)} className="px-4 py-2 text-sm border rounded-lg text-gray-600">Close</button>
                            <button onClick={downloadReceipt} className="flex items-center gap-1.5 px-4 py-2 text-sm border border-indigo-200 text-indigo-600 bg-white hover:bg-indigo-50 rounded-lg font-semibold">
                                <FaDownload /> Download
                            </button>
                            <button onClick={() => window.print()} className="flex items-center gap-1.5 px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold">
                                <FaPrint /> Print
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentFeesView;