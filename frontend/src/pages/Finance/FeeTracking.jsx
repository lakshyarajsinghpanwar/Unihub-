import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaDownload, FaWallet, FaCoins, FaClock, FaExclamationTriangle, FaUserCheck } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { FINANCE_API, StatusPill, txnStatusConfig, formatDate, formatMoney, exportCsv, OPTIONS_DEFAULTS } from './FinanceShared';

const FeeTracking = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [options, setOptions] = useState(OPTIONS_DEFAULTS);
    const [filters, setFilters] = useState({ academicYear: '', semester: '', department: '', course: '', status: '', search: '' });
    const [stats, setStats] = useState(null);
    const [fees, setFees] = useState([]);
    const [txns, setTxns] = useState([]);
    const [tab, setTab] = useState('accounts');
    const [loading, setLoading] = useState(true);

    const loadOptions = useCallback(async () => {
        const res = await axios.get(`${FINANCE_API}/options`, config);
        setOptions(prev => ({ ...OPTIONS_DEFAULTS, ...res.data }));
        setFilters(f => ({ ...f, academicYear: f.academicYear || (res.data.academicYears[0] || '') }));
    }, [config]);

    const loadAll = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (filters.academicYear) params.academicYear = filters.academicYear;
            if (filters.semester) params.semester = filters.semester;
            const [statsRes, feesRes, txnRes] = await Promise.all([
                axios.get(`${FINANCE_API}/statistics`, { params: { ...params, department: filters.department, course: filters.course }, ...config }),
                axios.get(`${FINANCE_API}/students`, { params: { ...params, department: filters.department, course: filters.course, status: filters.status, search: filters.search }, ...config }),
                axios.get(`${FINANCE_API}/transactions`, { params: { ...params, department: filters.department, course: filters.course, status: filters.status === 'Pending' || filters.status === 'Partially Paid' || filters.status === 'Overdue' || filters.status === 'Waived' ? undefined : filters.status }, ...config }),
            ]);
            setStats(statsRes.data);
            setFees(feesRes.data);
            setTxns(txnRes.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load fee tracking data');
        } finally {
            setLoading(false);
        }
    }, [filters, config]);

    useEffect(() => { loadOptions(); }, [loadOptions]);
    useEffect(() => { loadAll(); }, [loadAll]);

    const exportRows = () => {
        const rows = tab === 'accounts'
            ? fees.map(f => ({
                'Enrollment No': f.student?.enrollmentNo, 'Student': f.student?.name, 'Year': f.academicYear,
                'Semester': f.semester, 'Department': f.department, 'Division': f.division,
                'Total': f.totalFees, 'Paid': f.paidAmount, 'Due': f.dueAmount, 'Due Date': formatDate(f.dueDate), 'Status': f.status
            }))
            : txns.map(t => ({
                'Date': formatDate(t.paymentDate), 'Student': t.student?.name, 'Enrollment No': t.student?.enrollmentNo,
                'Year': t.academicYear, 'Semester': t.semester, 'Amount': t.amount, 'Mode': t.paymentMode,
                'Reference': t.referenceId, 'Status': t.status === 'success' ? 'Successful' : t.status, 'Receipt': t.receiptNumber || ''
            }));
        if (!exportCsv(rows, 'fee-tracking.csv')) toast.error('Nothing to export');
    };

    const statCard = (label, value, icon, colorClass, bgClass, borderClass, sub) => (
        <div className={`bg-white border ${borderClass || 'border-slate-200/90'} rounded-xl p-3.5 flex flex-col justify-between min-h-[96px] shadow-2xs hover:border-slate-300 transition-all`}>
            <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider truncate">{label}</span>
                <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs shrink-0 ${bgClass} ${colorClass}`}>
                    {icon}
                </span>
            </div>
            <div>
                <div className="text-xl font-bold tracking-tight text-slate-800 truncate">{value}</div>
                {sub ? (
                    <div className="text-[10px] font-medium text-slate-400 mt-0.5 truncate">{sub}</div>
                ) : (
                    <div className="text-[10px] font-medium text-transparent mt-0.5 select-none">—</div>
                )}
            </div>
        </div>
    );

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Fee Tracking</h1>
                    <p className="text-sm text-gray-500">Live collection status computed from real transactions ({user?.name || ''})</p>
                </div>
                <button onClick={exportRows} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg">
                    <FaDownload /> Export CSV
                </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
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
                    <label className="text-xs font-bold text-gray-500 uppercase">Program / Course</label>
                    <select value={filters.course} onChange={e => setFilters({ ...filters, course: e.target.value })}
                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                        <option value="">All</option>
                        {options.courses.map(c => <option key={c} value={c}>{c}</option>)}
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
            </div>
            <div>
                <label className="text-xs font-bold text-gray-500 uppercase">Search</label>
                <input value={filters.search} onChange={e => setFilters({ ...filters, search: e.target.value })}
                    placeholder="Name / Enrollment No"
                    className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
            </div>

            {stats && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
                    {statCard('Total Billed', formatMoney(stats.summary.totalBilled), <FaWallet />, 'text-indigo-600', 'bg-indigo-50', 'border-indigo-100/80')}
                    {statCard('Collected', formatMoney(stats.summary.totalCollected), <FaCoins />, 'text-emerald-600', 'bg-emerald-50', 'border-emerald-100/80', `${stats.summary.collectionPercentage}% collected`)}
                    {statCard('Pending Amount', formatMoney(stats.summary.totalPending), <FaClock />, 'text-amber-600', 'bg-amber-50', 'border-amber-100/80', 'Outstanding balance')}
                    {statCard('Overdue', formatMoney(stats.summary.totalOverdue), <FaExclamationTriangle />, 'text-rose-600', 'bg-rose-50', 'border-rose-100/80', `${stats.summary.overdueStudents} student(s)`)}
                    {statCard('Paid Students', stats.summary.paidStudents, <FaUserCheck />, 'text-teal-600', 'bg-teal-50', 'border-teal-100/80', '100% cleared')}
                    {statCard('Partially Paid', stats.summary.partiallyPaidStudents, <FaUserCheck />, 'text-sky-600', 'bg-sky-50', 'border-sky-100/80', 'Partial payments')}
                    {statCard('Outstanding Students', stats.summary.pendingStudents, <FaUserCheck />, 'text-amber-600', 'bg-amber-50', 'border-amber-100/80', `${stats.summary.partialPendingStudents} not fully paid`)}
                </div>
            )}

            <div className="flex bg-slate-100 p-1 border border-slate-200 rounded-xl w-fit text-xs font-semibold">
                {['accounts', 'transactions'].map(t => (
                    <button key={t} onClick={() => setTab(t)}
                        className={`px-4 py-2 rounded-lg capitalize transition-all ${tab === t ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80 font-bold' : 'text-slate-600 hover:text-slate-900'}`}>
                        {t === 'accounts' ? `Fee Accounts (${fees.length})` : `Transactions (${txns.length})`}
                    </button>
                ))}
            </div>

            {tab === 'accounts' ? (
                <div className="bg-white border rounded-xl overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b bg-gray-50 text-left text-xs font-bold uppercase tracking-wide text-gray-500">
                                <th className="px-4 py-3">Student</th><th className="px-4 py-3">Year</th><th className="px-4 py-3">Sem</th>
                                <th className="px-4 py-3">Total</th><th className="px-4 py-3">Paid</th><th className="px-4 py-3">Due</th>
                                <th className="px-4 py-3">Due Date</th><th className="px-4 py-3">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-400">Loading…</td></tr>}
                            {!loading && fees.length === 0 && <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-400">No fee accounts match the filters.</td></tr>}
                            {fees.map(f => (
                                <tr key={f._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <p className="font-semibold text-gray-800">{f.student?.name}</p>
                                        <p className="text-xs text-gray-400">{f.student?.enrollmentNo}</p>
                                    </td>
                                    <td className="px-4 py-3 text-xs">{f.academicYear}</td>
                                    <td className="px-4 py-3">{f.semester}</td>
                                    <td className="px-4 py-3 font-semibold">{formatMoney(f.totalFees)}</td>
                                    <td className="px-4 py-3 text-emerald-600 font-semibold">{formatMoney(f.paidAmount)}</td>
                                    <td className="px-4 py-3 text-rose-600 font-semibold">{formatMoney(f.dueAmount)}</td>
                                    <td className="px-4 py-3 text-xs">{formatDate(f.dueDate)}</td>
                                    <td className="px-4 py-3"><StatusPill status={f.status} /></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="bg-white border rounded-xl overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b bg-gray-50 text-left text-xs font-bold uppercase tracking-wide text-gray-500">
                                <th className="px-4 py-3">Date</th><th className="px-4 py-3">Student</th><th className="px-4 py-3">Year/Sem</th>
                                <th className="px-4 py-3">Amount</th><th className="px-4 py-3">Mode</th><th className="px-4 py-3">Reference</th>
                                <th className="px-4 py-3">Receipt</th><th className="px-4 py-3">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {txns.map(t => (
                                <tr key={t._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3 text-xs">{formatDate(t.paymentDate)}</td>
                                    <td className="px-4 py-3">
                                        <p className="font-semibold text-gray-800">{t.student?.name}</p>
                                        <p className="text-xs text-gray-400">{t.student?.enrollmentNo}</p>
                                    </td>
                                    <td className="px-4 py-3 text-xs">{t.academicYear} · {t.semester}</td>
                                    <td className="px-4 py-3 font-semibold">{formatMoney(t.amount)}</td>
                                    <td className="px-4 py-3 text-xs">{t.paymentMode}</td>
                                    <td className="px-4 py-3 text-xs text-gray-500">{t.referenceId}</td>
                                    <td className="px-4 py-3 text-xs">{t.receiptNumber || '—'}</td>
                                    <td className="px-4 py-3"><StatusPill status={t.status} map={txnStatusConfig} /></td>
                                </tr>
                            ))}
                            {txns.length === 0 && <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-400">No transactions match the filters.</td></tr>}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default FeeTracking;