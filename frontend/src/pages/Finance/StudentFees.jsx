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

            {/* Full-width Stacked Section 1: Active Components */}
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-50/70">
                    <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-800 text-sm">Active Components</h3>
                        <span className="text-xs text-slate-500 font-medium">
                            {filters.academicYear && filters.semester ? `(${filters.academicYear} · Sem ${filters.semester})` : `(${structures.length} components)`}
                        </span>
                    </div>
                    <button
                        onClick={() => navigate('/staff/fee-structures')}
                        className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors shadow-2xs"
                    >
                        <FaCog className="text-[11px]" /> Manage Components
                    </button>
                </div>

                {/* Full-width Compact Component List */}
                <div className="overflow-x-auto">
                    {structures.length === 0 ? (
                        <div className="p-4 text-center text-sm text-slate-400">
                            No active fee components found for this selection. Configure components in Fee Structure Management.
                        </div>
                    ) : (
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b bg-slate-50/50 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                                    <th className="px-4 py-2.5">Component</th>
                                    <th className="px-4 py-2.5">Department</th>
                                    <th className="px-4 py-2.5">Semester</th>
                                    <th className="px-4 py-2.5">Status</th>
                                    <th className="px-4 py-2.5 text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {structures.map(s => (
                                    <tr key={s._id} className="hover:bg-slate-50/50 transition-colors">
                                        <td className="px-4 py-2 font-semibold text-slate-800">{s.name}</td>
                                        <td className="px-4 py-2 text-xs text-slate-600">{s.department || 'All Departments'}</td>
                                        <td className="px-4 py-2 text-xs text-slate-600">Sem {s.semester}</td>
                                        <td className="px-4 py-2">
                                            {s.isActive !== false ? (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Active</span>
                                            ) : (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">Inactive</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-2 text-right font-bold text-slate-800">{formatMoney(s.amount)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Section Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t bg-slate-50/60">
                    <p className="text-xs text-slate-500">
                        Bills every student of the selected academic year & semester based on active components.
                    </p>
                    <button
                        onClick={generateFees}
                        className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg shadow-2xs transition-colors"
                    >
                        <FaSyncAlt className="text-[11px]" /> Generate Fee Accounts
                    </button>
                </div>
            </div>

            {/* Full-width Stacked Section 2: Student Fee Accounts */}
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-50/70">
                    <h3 className="font-bold text-slate-800 text-sm">Student Fee Accounts ({fees.length})</h3>
                    <span className="text-xs text-slate-500 font-medium">Status automatically recomputed from successful transactions</span>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b bg-slate-50/80 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                                <th className="px-4 py-3">Student</th>
                                <th className="px-4 py-3">Total</th>
                                <th className="px-4 py-3">Paid</th>
                                <th className="px-4 py-3">Due</th>
                                <th className="px-4 py-3">Due Date</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">Loading fee records…</td></tr>}
                            {!loading && fees.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No fee accounts found. Generate fee accounts above to begin.</td></tr>}
                            {fees.map(f => (
                                <tr key={f._id} className="border-b hover:bg-slate-50/60 transition-colors">
                                    <td className="px-4 py-3">
                                        <p className="font-semibold text-slate-800">{f.student?.name}</p>
                                        <p className="text-xs text-slate-400 mt-0.5">{f.student?.enrollmentNo} · Sem {f.semester} {f.division && `· Div ${f.division}`}</p>
                                    </td>
                                    <td className="px-4 py-3 font-bold text-slate-800">{formatMoney(f.totalFees)}</td>
                                    <td className="px-4 py-3 text-emerald-700 font-bold">{formatMoney(f.paidAmount)}</td>
                                    <td className="px-4 py-3 text-rose-700 font-bold">{formatMoney(f.dueAmount)}</td>
                                    <td className="px-4 py-3 text-xs text-slate-600 font-medium">{formatDate(f.dueDate)}</td>
                                    <td className="px-4 py-3"><StatusPill status={f.status} /></td>
                                    <td className="px-4 py-3 text-right">
                                        <div className="flex items-center justify-end gap-1.5">
                                            {!f.waived && (
                                                <button onClick={() => openPay(f)} title="Record payment" aria-label="Record payment"
                                                    className="px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg shadow-2xs transition-colors">
                                                    <FaCreditCard />
                                                </button>
                                            )}
                                            <button onClick={() => setDueDate(f)} title="Set due date" aria-label="Set due date"
                                                className="px-2.5 py-1.5 text-[11px] font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg shadow-2xs transition-colors">
                                                <FaCalendarAlt />
                                            </button>
                                            {!f.waived && f.dueAmount > 0 && (
                                                <button onClick={() => waiveFee(f)} title="Waive fee" aria-label="Waive fee"
                                                    className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg shadow-2xs transition-colors">
                                                    <FaBan />
                                                </button>
                                            )}
                                            <button onClick={() => viewDetail(f)} title="View fee account" aria-label="View fee account"
                                                className="px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg shadow-2xs transition-colors">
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
                                <button type="button" onClick={() => setPaying(null)} className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors">Cancel</button>
                                <button type="submit" className="px-4 py-2 text-sm font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors">Record Payment</button>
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