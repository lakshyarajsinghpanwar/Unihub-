import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaDownload, FaCreditCard, FaBan, FaCalendarAlt, FaSyncAlt, FaEye, FaCog } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { FINANCE_API, StatusPill, formatDate, formatMoney, exportCsv, PAYMENT_MODES, OPTIONS_DEFAULTS } from './FinanceShared';

const StudentFees = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const navigate = useNavigate();
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [options, setOptions] = useState(OPTIONS_DEFAULTS);
    const [filters, setFilters] = useState({ academicYear: '', semester: '', department: '', status: '', search: '' });

    const [fees, setFees] = useState([]);
    const [structures, setStructures] = useState([]);
    const [loading, setLoading] = useState(true);

    const [paying, setPaying] = useState(null);
    const [payForm, setPayForm] = useState({ amount: '', paymentMode: 'UPI', referenceId: '', note: '' });

    const [detail, setDetail] = useState(null);

    const loadOptions = useCallback(async () => {
        const res = await axios.get(`${FINANCE_API}/options`, config);
        setOptions(prev => ({ ...OPTIONS_DEFAULTS, ...res.data }));
        setFilters(f => ({ ...f, academicYear: f.academicYear || (res.data.academicYears[0] || '') }));
    }, [config]);

    const loadFees = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (filters.academicYear) params.academicYear = filters.academicYear;
            if (filters.semester) params.semester = filters.semester;
            if (filters.department) params.department = filters.department;
            if (filters.status) params.status = filters.status;
            if (filters.search) params.search = filters.search;
            const res = await axios.get(`${FINANCE_API}/students`, { params, ...config });
            setFees(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load student fee records');
        } finally {
            setLoading(false);
        }
    }, [filters, config]);

    const loadStructures = useCallback(async () => {
        try {
            const params = {};
            if (filters.academicYear) params.academicYear = filters.academicYear;
            if (filters.semester) params.semester = filters.semester;
            if (filters.department) params.department = filters.department;
            const res = await axios.get(`${FINANCE_API}/fee-structures`, { params, ...config });
            setStructures(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load fee structures');
        }
    }, [filters, config]);

    useEffect(() => { loadOptions(); }, [loadOptions]);
    useEffect(() => { loadFees(); }, [loadFees]);
    useEffect(() => { loadStructures(); }, [loadStructures]);

    const generateFees = async () => {
        if (!filters.academicYear || !filters.semester) {
            toast.error('Select academic year and semester to generate fee accounts');
            return;
        }
        try {
            const res = await axios.post(`${FINANCE_API}/student-fees/generate`, {
                academicYear: filters.academicYear, semester: filters.semester,
                department: filters.department || undefined
            }, config);
            toast.success(res.data.message);
            loadFees();
            loadOptions();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to generate fee accounts');
        }
    };

    const openPay = (fee) => {
        setPayForm({ amount: fee.dueAmount, paymentMode: 'UPI', referenceId: '', note: '' });
        setPaying(fee);
    };

    const recordPayment = async (e) => {
        e.preventDefault();
        try {
            const res = await axios.post(`${FINANCE_API}/payments`, {
                studentId: paying.student._id,
                academicYear: paying.academicYear,
                semester: paying.semester,
                amount: payForm.amount,
                paymentMode: payForm.paymentMode,
                referenceId: payForm.referenceId || undefined,
                note: payForm.note,
                status: 'success'
            }, config);
            toast.success('Payment recorded');
            setPaying(null);
            loadFees();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to record payment');
        }
    };

    const setDueDate = async (fee) => {
        const dueDate = window.prompt('Set due date (YYYY-MM-DD):', fee.dueDate ? formatDate(fee.dueDate) : '');
        if (!dueDate) return;
        try {
            await axios.patch(`${FINANCE_API}/student-fees/${fee._id}`, { dueDate }, config);
            toast.success('Due date updated');
            loadFees();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update due date');
        }
    };

    const waiveFee = async (fee) => {
        if (!window.confirm(`Waive all pending fees for ${fee.student.name}?`)) return;
        try {
            await axios.post(`${FINANCE_API}/student-fees/${fee._id}/waive`, {}, config);
            toast.success('Fee waived');
            loadFees();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to waive fee');
        }
    };

    const viewDetail = async (fee) => {
        try {
            const res = await axios.get(`${FINANCE_API}/students/${fee.student._id}`, config);
            setDetail(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load student fee detail');
        }
    };

    const exportFees = () => {
        const ok = exportCsv(fees.map(f => ({
            'Enrollment No': f.student?.enrollmentNo,
            'Student': f.student?.name,
            'Academic Year': f.academicYear,
            'Semester': f.semester,
            'Department': f.department,
            'Division': f.division,
            'Total Fees': f.totalFees,
            'Paid': f.paidAmount,
            'Due': f.dueAmount,
            'Due Date': formatDate(f.dueDate),
            'Status': f.status
        })), 'student-fees.csv');
        if (!ok) toast.error('Nothing to export');
    };

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Student Fees</h1>
                    <p className="text-sm text-gray-500">Billing structure, fee accounts and payments ({user?.name || ''})</p>
                </div>
                <button onClick={exportFees} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg">
                    <FaDownload /> Export CSV
                </button>
            </div>

            {/* Filters */}
            <div className="bg-white border rounded-xl p-4 grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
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
                    <label className="text-xs font-bold text-gray-500 uppercase">Department</label>
                    <select value={filters.department} onChange={e => setFilters({ ...filters, department: e.target.value })}
                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                        <option value="">All</option>
                        {options.departments.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase">Status</label>
                    <select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}
                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                        <option value="">All</option>
                        {options.statuses.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase">Search</label>
                    <input value={filters.search} onChange={e => setFilters({ ...filters, search: e.target.value })}
                        placeholder="Name / Enrollment / Email"
                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
                </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
                {/* Fee structures (read-only summary; CRUD lives in Fee Structure Management) */}
                <div className="lg:col-span-1 bg-white border rounded-xl overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 border-b bg-gray-50">
                        <h3 className="font-bold text-gray-800 text-sm">Active Components {filters.academicYear && filters.semester && `· ${filters.academicYear} Sem ${filters.semester}`}</h3>
                        <button onClick={() => navigate('/staff/fee-structures')} className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg">
                            <FaCog /> Manage
                        </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                        {structures.length === 0 && (
                            <p className="p-4 text-sm text-gray-400">No active components for this class. Manage them in Fee Structure Management.</p>
                        )}
                        {structures.map(s => (
                            <div key={s._id} className="flex items-center justify-between px-4 py-2.5 border-b">
                                <div>
                                    <p className="text-sm font-semibold text-gray-800">{s.name}</p>
                                    <p className="text-xs text-gray-500">{s.department} · Sem {s.semester}{!s.isActive && <span className="text-red-500 font-semibold"> · Inactive</span>}</p>
                                </div>
                                <span className="text-sm font-bold">{formatMoney(s.amount)}</span>
                            </div>
                        ))}
                    </div>
                    <div className="p-3 border-t">
                        <button onClick={generateFees} className="w-full flex items-center justify-center gap-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg px-3 py-2.5 text-sm font-semibold">
                            <FaSyncAlt /> Generate Fee Accounts
                        </button>
                        <p className="text-[11px] text-gray-400 mt-2 text-center">Bills every student of the selected scope from active components</p>
                    </div>
                </div>

                {/* Student fee accounts */}
                <div className="lg:col-span-2 bg-white border rounded-xl overflow-x-auto">
                    <div className="flex items-center justify-between px-4 py-3 border-b bg-gray-50">
                        <h3 className="font-bold text-gray-800 text-sm">Student Fee Accounts ({fees.length})</h3>
                        <span className="text-xs text-gray-400">Status recomputed from successful transactions</span>
                    </div>
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b bg-gray-50 text-left text-xs font-bold uppercase tracking-wide text-gray-500">
                                <th className="px-3 py-2.5">Student</th>
                                <th className="px-3 py-2.5">Total</th>
                                <th className="px-3 py-2.5">Paid</th>
                                <th className="px-3 py-2.5">Due</th>
                                <th className="px-3 py-2.5">Due Date</th>
                                <th className="px-3 py-2.5">Status</th>
                                <th className="px-3 py-2.5">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && <tr><td colSpan={7} className="px-3 py-8 text-center text-gray-400">Loading fee records…</td></tr>}
                            {!loading && fees.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-gray-400">No fee accounts. Generate fee accounts to begin.</td></tr>}
                            {fees.map(f => (
                                <tr key={f._id} className="border-b hover:bg-gray-50">
                                    <td className="px-3 py-2.5">
                                        <p className="font-semibold text-gray-800">{f.student?.name}</p>
                                        <p className="text-xs text-gray-400">{f.student?.enrollmentNo} · Sem {f.semester} {f.division && ` · ${f.division}`}</p>
                                    </td>
                                    <td className="px-3 py-2.5 font-semibold">{formatMoney(f.totalFees)}</td>
                                    <td className="px-3 py-2.5 text-emerald-600 font-semibold">{formatMoney(f.paidAmount)}</td>
                                    <td className="px-3 py-2.5 text-rose-600 font-semibold">{formatMoney(f.dueAmount)}</td>
                                    <td className="px-3 py-2.5 text-xs">{formatDate(f.dueDate)}</td>
                                    <td className="px-3 py-2.5"><StatusPill status={f.status} /></td>
                                    <td className="px-3 py-2.5">
                                        <div className="flex items-center gap-1.5">
                                            {!f.waived && (
                                                <button onClick={() => openPay(f)} title="Record payment"
                                                    className="px-2 py-1 text-[11px] font-semibold text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md">
                                                    <FaCreditCard />
                                                </button>
                                            )}
                                            <button onClick={() => setDueDate(f)} title="Set due date"
                                                className="px-2 py-1 text-[11px] font-semibold text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md">
                                                <FaCalendarAlt />
                                            </button>
                                            {!f.waived && f.dueAmount > 0 && (
                                                <button onClick={() => waiveFee(f)} title="Waive fee"
                                                    className="px-2 py-1 text-[11px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md">
                                                    <FaBan />
                                                </button>
                                            )}
                                            <button onClick={() => viewDetail(f)} title="View transactions"
                                                className="px-2 py-1 text-[11px] font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md">
                                                <FaEye />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Record payment modal */}
            {paying && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
                        <h3 className="font-bold text-gray-800 text-lg">Record Payment</h3>
                        <p className="text-sm text-gray-500 mt-1">
                            {paying.student?.name} · {paying.academicYear} Sem {paying.semester} · Due {formatMoney(paying.dueAmount)} · Paid {formatMoney(paying.paidAmount)}
                        </p>
                        <form onSubmit={recordPayment} className="mt-4 space-y-3">
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase">Amount (₹)</label>
                                <input required type="number" min="1" value={payForm.amount} onChange={e => setPayForm({ ...payForm, amount: e.target.value })}
                                    className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase">Payment Mode</label>
                                <select value={payForm.paymentMode} onChange={e => setPayForm({ ...payForm, paymentMode: e.target.value })}
                                    className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                    {PAYMENT_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase">Reference ID (optional)</label>
                                <input value={payForm.referenceId} onChange={e => setPayForm({ ...payForm, referenceId: e.target.value })}
                                    placeholder="e.g. TXN-… / UTR"
                                    className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase">Note (optional)</label>
                                <input value={payForm.note} onChange={e => setPayForm({ ...payForm, note: e.target.value })}
                                    className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setPaying(null)} className="px-4 py-2 text-sm border rounded-lg text-gray-600">Cancel</button>
                                <button type="submit" className="px-4 py-2 text-sm bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold">Record Payment</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Detail modal */}
            {detail && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl p-6 max-h-[85vh] overflow-y-auto">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="font-bold text-gray-800 text-lg">{detail.student?.name}</h3>
                                <p className="text-sm text-gray-500">{detail.student?.enrollmentNo} · {detail.student?.department} ({detail.student?.course})</p>
                            </div>
                            <button onClick={() => setDetail(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <div className="mt-4 space-y-4">
                            {detail.fees.map(fp => (
                                <div key={fp.fee._id} className="border rounded-xl p-4">
                                    <div className="flex items-center justify-between">
                                        <h4 className="font-semibold text-sm text-gray-700">{fp.fee.academicYear} · Sem {fp.fee.semester}</h4>
                                        <StatusPill status={fp.fee.status} />
                                    </div>
                                    <div className="mt-2 grid grid-cols-3 gap-2 text-sm">
                                        <div className="bg-gray-50 rounded-lg p-2"><p className="text-xs text-gray-400">Total</p><b>{formatMoney(fp.fee.totalFees)}</b></div>
                                        <div className="bg-emerald-50 rounded-lg p-2"><p className="text-xs text-gray-400">Paid</p><b className="text-emerald-600">{formatMoney(fp.fee.paidAmount)}</b></div>
                                        <div className="bg-rose-50 rounded-lg p-2"><p className="text-xs text-gray-400">Due</p><b className="text-rose-600">{formatMoney(fp.fee.dueAmount)}</b></div>
                                    </div>
                                    {fp.transactions.length > 0 && (
                                        <table className="mt-3 w-full text-xs">
                                            <thead>
                                                <tr className="border-b text-left text-gray-400 font-semibold uppercase">
                                                    <th className="py-1.5">Date</th><th className="py-1.5">Mode</th>
                                                    <th className="py-1.5">Amount</th><th className="py-1.5">Reference</th><th className="py-1.5">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {fp.transactions.map(t => (
                                                    <tr key={t._id} className="border-b">
                                                        <td className="py-1.5">{formatDate(t.paymentDate)}</td>
                                                        <td className="py-1.5">{t.paymentMode}</td>
                                                        <td className="py-1.5 font-semibold">{formatMoney(t.amount)}</td>
                                                        <td className="py-1.5 text-gray-500">{t.referenceId}</td>
                                                        <td className="py-1.5">{t.status === 'success' ? 'Successful' : t.status}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentFees;