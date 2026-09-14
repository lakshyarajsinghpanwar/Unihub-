import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaHistory, FaPlusCircle, FaSearch, FaDownload, FaMoneyBillWave } from 'react-icons/fa';
import {
    FINANCE_API, StatusPill, formatDate, formatMoney, exportCsv,
    txnStatusConfig, PAYMENT_MODES, channelPill, paymentModeColor
} from './FinanceShared';

const DEFAULT_FILTERS = { status: '', channel: '', paymentMode: '', search: '' };

const PaymentManagement = () => {
    const token = localStorage.getItem('token');
    const auth = { headers: { Authorization: `Bearer ${token}` } };

    const [tab, setTab] = useState('transactions');
    const [txns, setTxns] = useState([]);
    const [loadingTxns, setLoadingTxns] = useState(false);
    const [filters, setFilters] = useState(DEFAULT_FILTERS);

    // Offline payment recording
    const [search, setSearch] = useState('');
    const [candidates, setCandidates] = useState([]);
    const [selected, setSelected] = useState(null);
    const [detail, setDetail] = useState(null);
    const [form, setForm] = useState({ studentId: '', academicYear: '', semester: '', amount: '', paymentMode: 'Cash', paymentDate: '', referenceId: '', note: '' });
    const [saving, setSaving] = useState(false);

    const loadTxns = async (overrides = {}) => {
        setLoadingTxns(true);
        try {
            const params = new URLSearchParams();
            [['status', 'status'], ['channel', 'channel'], ['paymentMode', 'paymentMode'], ['search', 'search']].forEach(([k, f]) => {
                if (filters[f] || overrides[f]) params.set(k, overrides[f] || filters[f]);
            });
            const res = await axios.get(`${FINANCE_API}/transactions?${params}`, auth);
            setTxns(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load transactions');
        } finally {
            setLoadingTxns(false);
        }
    };

    useEffect(() => { loadTxns(); }, []);

    const searchStudents = async (ev) => {
        ev.preventDefault();
        if (!search.trim()) return;
        try {
            const res = await axios.get(`${FINANCE_API}/students?search=${encodeURIComponent(search.trim())}`, auth);
            setCandidates(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Search failed');
        }
    };

    const pickStudent = async (student) => {
        setSelected(student);
        setCandidates([]);
        try {
            const res = await axios.get(`${FINANCE_API}/students/${student._id}`, auth);
            setDetail(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load student fee accounts');
        }
    };

    const pickFee = (fee) => {
        setForm(f => ({ ...f, studentId: selected._id, academicYear: fee.academicYear, semester: String(fee.semester), amount: String(fee.dueAmount) }));
    };

    const record = async (ev) => {
        ev.preventDefault();
        setSaving(true);
        try {
            const res = await axios.post(`${FINANCE_API}/payments`, {
                studentId: form.studentId,
                academicYear: form.academicYear,
                semester: form.semester,
                amount: Number(form.amount),
                paymentMode: form.paymentMode,
                paymentDate: form.paymentDate || undefined,
                referenceId: form.referenceId || undefined,
                note: form.note || undefined
            }, auth);
            toast.success(`Payment recorded (${res.data.transaction.referenceId})`);
            setForm({ studentId: '', academicYear: '', semester: '', amount: '', paymentMode: 'Cash', paymentDate: '', referenceId: '', note: '' });
            if (detail) {
                const ref = await axios.get(`${FINANCE_API}/students/${selected._id}`, auth);
                setDetail(ref.data);
            }
            loadTxns();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to record payment');
        } finally {
            setSaving(false);
        }
    };

    const exportTxns = () => {
        const rows = txns.map(t => ({
            Student: t.student?.name, 'Enrollment No': t.student?.enrollmentNo, 'Academic Year': t.academicYear,
            Semester: t.semester, Date: formatDate(t.paymentDate), Amount: t.amount, Mode: t.paymentMode,
            Channel: t.channel === 'online' ? 'Online' : 'Offline', Reference: t.referenceId,
            Status: t.status === 'success' ? 'Successful' : t.status, Receipt: t.receiptNumber || ''
        }));
        if (!exportCsv(rows, 'transactions.csv')) toast.error('Nothing to export');
    };

    const selectedFees = (detail?.fees || []);

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Payment Management</h1>
                    <p className="text-sm text-gray-500">Online &amp; offline payment ledger — record collections and track every transaction</p>
                </div>
                <div className="flex bg-slate-100 p-1 border border-slate-200 rounded-xl text-sm font-semibold">
                    <button onClick={() => setTab('transactions')}
                        className={`px-4 py-2 flex items-center gap-1.5 rounded-lg transition-all ${tab === 'transactions' ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80 font-bold' : 'text-slate-600 hover:text-slate-900'}`}>
                        <FaHistory /> Transactions
                    </button>
                    <button onClick={() => setTab('record')}
                        className={`px-4 py-2 flex items-center gap-1.5 rounded-lg transition-all ${tab === 'record' ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80 font-bold' : 'text-slate-600 hover:text-slate-900'}`}>
                        <FaPlusCircle /> Record Offline Payment
                    </button>
                </div>
            </div>

            {tab === 'transactions' && (
                <>
                    <div className="bg-white border rounded-xl p-4 grid md:grid-cols-5 gap-3">
                        <input value={filters.search} onChange={e => setFilters({ ...filters, search: e.target.value })}
                            placeholder="Search student / enrollment…" className="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400" />
                        <select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })} className="border rounded-lg px-3 py-2 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-slate-400">
                            <option value="">All statuses</option>
                            {Object.entries(txnStatusConfig).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                        <select value={filters.channel} onChange={e => setFilters({ ...filters, channel: e.target.value })} className="border rounded-lg px-3 py-2 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-slate-400">
                            <option value="">All channels</option>
                            <option value="online">Online</option>
                            <option value="offline">Offline</option>
                        </select>
                        <select value={filters.paymentMode} onChange={e => setFilters({ ...filters, paymentMode: e.target.value })} className="border rounded-lg px-3 py-2 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-slate-400">
                            <option value="">All modes</option>
                            {[...PAYMENT_MODES, 'Net Banking'].map(m => <option key={m} value={m}>{m}</option>)}
                        </select>
                        <button onClick={loadTxns} className="flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg shadow-2xs transition-colors">
                            <FaSearch /> Apply
                        </button>
                    </div>

                    <div className="bg-white border rounded-xl overflow-hidden shadow-xs">
                        <div className="flex items-center justify-between px-5 py-3 border-b bg-slate-50/50">
                            <p className="text-sm font-semibold text-slate-800">All Transactions ({txns.length})</p>
                            <button onClick={exportTxns} className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg shadow-xs transition-colors"><FaDownload /> Export CSV</button>
                        </div>
                        {loadingTxns && <p className="p-5 text-sm text-gray-400">Loading…</p>}
                        {!loadingTxns && txns.length === 0 && <p className="p-10 text-center text-sm text-gray-400">No transactions match the filters.</p>}
                        {!loadingTxns && txns.length > 0 && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b bg-slate-50/80 text-left text-xs text-slate-500 uppercase font-semibold">
                                            <th className="py-2.5 px-4">Student</th><th className="py-2.5">Academic Year / Sem</th><th className="py-2.5">Date</th>
                                            <th className="py-2.5">Amount</th><th className="py-2.5">Mode</th><th className="py-2.5">Channel</th>
                                            <th className="py-2.5">Reference</th><th className="py-2.5">Status</th><th className="py-2.5">Receipt</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {txns.map(t => (
                                            <tr key={t._id} className="border-b hover:bg-slate-50/60 transition-colors">
                                                <td className="py-2 px-4">
                                                    <p className="font-semibold text-slate-800">{t.student?.name}</p>
                                                    <p className="text-xs text-slate-400">{t.student?.enrollmentNo}</p>
                                                </td>
                                                <td className="py-2 text-xs text-slate-600">{t.academicYear} · Sem {t.semester}</td>
                                                <td className="py-2 text-xs text-slate-600">{formatDate(t.paymentDate)}</td>
                                                <td className="py-2 font-bold text-slate-900">{formatMoney(t.amount)}</td>
                                                <td className="py-2 text-xs"><span className={`inline-block px-2 py-0.5 rounded font-medium ${paymentModeColor[t.paymentMode] || 'bg-gray-100'}`}>{t.paymentMode}</span></td>
                                                <td className="py-2 text-xs">{channelPill(t.channel)}</td>
                                                <td className="py-2 text-xs text-slate-500 font-mono">{t.referenceId}</td>
                                                <td className="py-2 text-xs"><StatusPill status={t.status} map={txnStatusConfig} /></td>
                                                <td className="py-2 text-xs text-slate-500 font-mono">{t.receiptNumber || '—'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            )}

            {tab === 'record' && (
                <div className="grid lg:grid-cols-2 gap-6">
                    <div className="bg-white border rounded-xl p-5 space-y-4">
                        <div>
                            <h3 className="font-bold text-slate-800">1 · Find the student</h3>
                            <form onSubmit={searchStudents} className="flex gap-2 mt-2">
                                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Name or enrollment number…"
                                    className="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400" />
                                <button type="submit" className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg shadow-2xs transition-colors">
                                    <FaSearch />
                                </button>
                            </form>
                        </div>
                        {candidates.length > 0 && (
                            <div className="border rounded-lg overflow-hidden max-h-64 overflow-y-auto divide-y">
                                {candidates.map(c => (
                                    <button key={c._id} onClick={() => pickStudent(c)} className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors">
                                        <p className="text-sm font-semibold text-slate-800">{c.student.name} <span className="text-xs font-normal text-slate-400">· {c.student.enrollmentNo}</span></p>
                                        <p className="text-xs text-slate-500">{c.department} · {c.course} {c.semester && `· Sem ${c.semester}`}</p>
                                    </button>
                                ))}
                            </div>
                        )}
                        {selected && (
                            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm">
                                <b className="text-slate-800">{selected.name}</b>
                                <p className="text-xs text-slate-500 mt-0.5">{selected.enrollmentNo} · {selected.department} ({selected.course})</p>
                            </div>
                        )}

                        {selectedFees.length > 0 && (
                            <div>
                                <h3 className="font-bold text-slate-800 mt-2">2 · Pick the fee account</h3>
                                <div className="space-y-2 mt-2">
                                    {selectedFees.map(fr => (
                                        <button key={fr.fee._id} onClick={() => pickFee(fr.fee)}
                                            className={`w-full text-left border rounded-lg px-4 py-3 hover:bg-slate-50 transition-all ${form.studentId === selected._id && form.academicYear === fr.fee.academicYear && Number(form.semester) === fr.fee.semester ? 'ring-2 ring-slate-800 bg-slate-50/80 border-slate-300' : 'border-slate-200'}`}>
                                            <div className="flex items-center justify-between">
                                                <p className="text-sm font-semibold text-slate-800">{fr.fee.academicYear} · Semester {fr.fee.semester}</p>
                                                <StatusPill status={fr.fee.status} />
                                            </div>
                                            <p className="text-xs text-slate-500 mt-1">Total {formatMoney(fr.fee.totalFees)} · Paid {formatMoney(fr.fee.paidAmount)} · <span className="font-bold text-slate-700">Due {formatMoney(fr.fee.dueAmount)}</span></p>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    <form onSubmit={record} className="bg-white border rounded-xl p-5 space-y-4 h-fit shadow-xs">
                        <h3 className="font-bold text-slate-800">3 · Payment details</h3>
                        <div className="grid md:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">Amount (₹)</label>
                                <input type="number" min="1" required value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">Mode</label>
                                <select value={form.paymentMode} onChange={e => setForm({ ...form, paymentMode: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400">
                                    {PAYMENT_MODES.map(m => <option key={m}>{m}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Date</label>
                                <input type="date" value={form.paymentDate} onChange={e => setForm({ ...form, paymentDate: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">Reference (optional)</label>
                                <input value={form.referenceId} onChange={e => setForm({ ...form, referenceId: e.target.value })} placeholder="Cheque no / UTR…" className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400" />
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">Note (optional)</label>
                            <input value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400" />
                        </div>
                        {!form.studentId && <p className="text-xs text-amber-600">Select a student and fee account first.</p>}
                        <button type="submit" disabled={!form.studentId || saving || !Number(form.amount)}
                            className="flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg disabled:opacity-40 shadow-2xs transition-colors">
                            <FaMoneyBillWave /> {saving ? 'Recording…' : 'Record Offline Payment'}
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
};

export default PaymentManagement;