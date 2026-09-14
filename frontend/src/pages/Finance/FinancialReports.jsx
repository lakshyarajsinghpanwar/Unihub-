import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaDownload, FaWallet, FaCoins, FaClock, FaExclamationTriangle, FaUserCheck, FaChartPie } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { FINANCE_API, formatMoney, exportCsv, OPTIONS_DEFAULTS } from './FinanceShared';

const FinancialReports = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [options, setOptions] = useState(OPTIONS_DEFAULTS);
    const [filters, setFilters] = useState({ academicYear: '', semester: '', department: '', course: '', from: '', to: '' });
    const [data, setData] = useState(null);
    const [txns, setTxns] = useState([]);
    const [tab, setTab] = useState('summary');
    const [loading, setLoading] = useState(true);

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (filters.academicYear) params.academicYear = filters.academicYear;
            if (filters.semester) params.semester = filters.semester;
            if (filters.department) params.department = filters.department;
            if (filters.course) params.course = filters.course;
            if (filters.from) params.from = filters.from;
            if (filters.to) params.to = filters.to;
            const [statsRes, txnRes] = await Promise.all([
                axios.get(`${FINANCE_API}/statistics`, { params, ...config }),
                axios.get(`${FINANCE_API}/transactions`, { params: { ...params, search: undefined }, ...config }),
            ]);
            setData(statsRes.data);
            setTxns(txnRes.data.filter(t => t.status === 'success'));
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load financial reports');
        } finally {
            setLoading(false);
        }
    }, [filters, config]);

    useEffect(() => {
        axios.get(`${FINANCE_API}/options`, config).then(res => {
            setOptions(prev => ({ ...OPTIONS_DEFAULTS, ...res.data }));
            setFilters(f => ({ ...f, academicYear: f.academicYear || (res.data.academicYears[0] || '') }));
        }).catch(() => toast.error('Failed to load options'));
    }, [config]);
    useEffect(() => { loadData(); }, [loadData]);

    const exportReport = (rows, name) => {
        if (!exportCsv(rows, name)) toast.error('Nothing to export');
    };

    const toRows = (bucket) => Object.entries(bucket).map(([k, v]) => ({ Key: k, 'Billed (₹)': v.billed, 'Collected (₹)': v.collected, 'Pending (₹)': v.pending, 'Overdue (₹)': v.overdue, 'Collection %': v.billed ? Number(((v.collected / v.billed) * 100).toFixed(2)) : 0 }));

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

    const breakdownTable = () => {
        const map = {
            department: { title: 'Department-wise', rows: toRows(data.byDepartment || {}), name: 'department-report.csv' },
            course: { title: 'Course-wise', rows: toRows(data.byCourse || {}), name: 'course-report.csv' },
            semester: { title: 'Semester-wise', rows: toRows(data.bySemester || {}), name: 'semester-report.csv' },
            feeType: { title: 'Fee Type (billed)', rows: Object.entries(data.byFeeType || {}).map(([k, v]) => ({ 'Fee Component': k, 'Billed (₹)': v.billed })), name: 'fee-type-report.csv' },
        };
        const cfg = map[tab] || map.department;
        return (
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-x-auto shadow-2xs">
                <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-50/70">
                    <h3 className="font-bold text-slate-800 text-sm">{cfg.title}</h3>
                    <button onClick={() => exportReport(cfg.rows, cfg.name)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg shadow-2xs transition-colors">
                        <FaDownload /> Export CSV
                    </button>
                </div>
                <table className="w-full text-sm">
                    <thead>
                        <tr className="border-b bg-slate-50/80 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                            {Object.keys(cfg.rows[0] || {}).map(k => <th key={k} className="px-4 py-3">{k}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {cfg.rows.map((r, i) => (
                            <tr key={i} className="border-b hover:bg-slate-50/60 transition-colors">
                                {Object.values(r).map((v, j) => <td key={j} className={`px-4 py-3 ${j === 0 ? 'font-semibold text-slate-800' : 'text-slate-600'}`}>{typeof v === 'string' ? v : Number(v).toLocaleString('en-IN')}</td>)}
                            </tr>
                        ))}
                        {cfg.rows.length === 0 && <tr><td colSpan={Object.keys(cfg.rows[0] || {}).length || 1} className="px-4 py-8 text-center text-slate-400">No data for the selected scope.</td></tr>}
                    </tbody>
                </table>
            </div>
        );
    };

    const transactionsTable = () => (
        <div className="bg-white border border-slate-200/90 rounded-xl overflow-x-auto shadow-2xs">
            <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-50/70">
                <h3 className="font-bold text-slate-800 text-sm">Successful Collections ({txns.length})</h3>
                <button onClick={() => exportReport(txns.map(t => ({
                    Date: new Date(t.paymentDate).toLocaleDateString('en-IN'), Student: t.student?.name, 'Enrollment No': t.student?.enrollmentNo,
                    'Year/Sem': `${t.academicYear} / ${t.semester}`, Amount: t.amount, Mode: t.paymentMode, Reference: t.referenceId, Receipt: t.receiptNumber || ''
                })), 'collections.csv')} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg shadow-2xs transition-colors">
                    <FaDownload /> Export CSV
                </button>
            </div>
            <table className="w-full text-sm">
                <thead>
                    <tr className="border-b bg-slate-50/80 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                        <th className="px-4 py-3">Date</th><th className="px-4 py-3">Student</th><th className="px-4 py-3">Year/Sem</th>
                        <th className="px-4 py-3">Amount</th><th className="px-4 py-3">Mode</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Receipt</th>
                    </tr>
                </thead>
                <tbody>
                    {txns.map(t => (
                        <tr key={t._id} className="border-b hover:bg-slate-50/60 transition-colors">
                            <td className="px-4 py-3 text-xs text-slate-600 font-medium">{new Date(t.paymentDate).toLocaleDateString('en-IN')}</td>
                            <td className="px-4 py-3">
                                <p className="font-semibold text-slate-800">{t.student?.name}</p>
                                <p className="text-xs text-slate-400 mt-0.5">{t.student?.enrollmentNo}</p>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600">{t.academicYear} · Sem {t.semester}</td>
                            <td className="px-4 py-3 font-bold text-slate-800">{formatMoney(t.amount)}</td>
                            <td className="px-4 py-3 text-xs text-slate-600">{t.paymentMode}</td>
                            <td className="px-4 py-3 text-xs text-slate-500 font-mono">{t.referenceId}</td>
                            <td className="px-4 py-3 text-xs font-mono">{t.receiptNumber ? <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">{t.receiptNumber}</span> : '—'}</td>
                        </tr>
                    ))}
                    {txns.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No successful collections in the selected scope.</td></tr>}
                </tbody>
            </table>
        </div>
    );

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-800">Financial Reports</h1>
                <p className="text-sm text-slate-500">Fees, collections and outstanding computed from real financial records ({user?.name || 'Finance Officer'})</p>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end shadow-2xs">
                <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Academic Year</label>
                    <select value={filters.academicYear} onChange={e => setFilters({ ...filters, academicYear: e.target.value })}
                        className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300">
                        {options.academicYears.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Semester</label>
                    <select value={filters.semester} onChange={e => setFilters({ ...filters, semester: e.target.value })}
                        className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300">
                        <option value="">All</option>
                        {options.semesters.map(s => <option key={s} value={s}>Sem {s}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Department</label>
                    <select value={filters.department} onChange={e => setFilters({ ...filters, department: e.target.value })}
                        className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300">
                        <option value="">All</option>
                        {options.departments.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Programme / Course</label>
                    <select value={filters.course} onChange={e => setFilters({ ...filters, course: e.target.value })}
                        className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300">
                        <option value="">All</option>
                        {options.courses.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">From Date</label>
                    <input type="date" value={filters.from} onChange={e => setFilters({ ...filters, from: e.target.value })}
                        className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
                </div>
                <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">To Date</label>
                    <input type="date" value={filters.to} onChange={e => setFilters({ ...filters, to: e.target.value })}
                        className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
                </div>
            </div>

            {data && (
                <>
                    {/* Balanced 5 + 5 Responsive Metric-Card Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        {statCard('Total Billed', formatMoney(data.summary.totalBilled), <FaWallet />, 'text-indigo-600', 'bg-indigo-50', 'border-indigo-100/80', 'Gross billed amount')}
                        {statCard('Total Collected', formatMoney(data.summary.totalCollected), <FaCoins />, 'text-emerald-600', 'bg-emerald-50', 'border-emerald-100/80', `${data.summary.collectionPercentage}% collected`)}
                        {statCard('Pending', formatMoney(data.summary.totalPending), <FaClock />, 'text-amber-600', 'bg-amber-50', 'border-amber-100/80', 'Current balance')}
                        {statCard('Overdue', formatMoney(data.summary.totalOverdue), <FaExclamationTriangle />, 'text-rose-600', 'bg-rose-50', 'border-rose-100/80', `${data.summary.overdueStudents} student(s)`)}
                        {statCard('Collection Rate', `${data.summary.collectionPercentage}%`, <FaChartPie />, 'text-teal-600', 'bg-teal-50', 'border-teal-100/80', 'Target performance')}
                        {statCard('Paid Students', data.summary.paidStudents, <FaUserCheck />, 'text-sky-600', 'bg-sky-50', 'border-sky-100/80', '100% cleared fees')}
                        {statCard('Partially Paid', data.summary.partiallyPaidStudents, <FaUserCheck />, 'text-amber-600', 'bg-amber-50', 'border-amber-100/80', 'Partial settlements')}
                        {statCard('Pending Students', data.summary.pendingStudents, <FaUserCheck />, 'text-amber-600', 'bg-amber-50', 'border-amber-100/80', 'Zero paid')}
                        {statCard('Not Fully Paid', data.summary.partialPendingStudents, <FaUserCheck />, 'text-slate-600', 'bg-slate-100', 'border-slate-200', 'Total with balance')}
                        {statCard('Overdue Students', data.summary.overdueStudents, <FaExclamationTriangle />, 'text-rose-600', 'bg-rose-50', 'border-rose-100/80', 'Past due date')}
                    </div>

                    {/* Report Navigation Segmented Tabs */}
                    <div className="flex flex-wrap bg-slate-100 p-1 border border-slate-200 rounded-xl w-fit text-xs font-semibold">
                        {['summary', 'department', 'course', 'semester', 'feeType', 'collections'].map(t => (
                            <button key={t} onClick={() => setTab(t)}
                                className={`px-3.5 py-1.5 rounded-lg capitalize transition-all ${
                                    tab === t
                                        ? 'bg-white text-indigo-700 shadow-xs border border-slate-200/80 font-bold'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}>
                                {t === 'summary' ? 'Summary' : t === 'feeType' ? 'Fee Type' : t}
                            </button>
                        ))}
                    </div>

                    {/* Section B: Structured Two-Column Collection Summary */}
                    {tab === 'summary' && (
                        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-2xs">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                                <div>
                                    <h3 className="font-bold text-slate-800 text-sm">Collection &amp; Clearance Summary</h3>
                                    <p className="text-xs text-slate-500">Live financial statement for the selected scope</p>
                                </div>
                                <span className="text-[11px] font-semibold text-slate-400 font-mono">Real Ledger</span>
                            </div>
                            <div className="grid md:grid-cols-2 gap-6">
                                {/* LEFT: Financial amounts */}
                                <div className="border border-slate-100 rounded-xl p-4 bg-slate-50/40 space-y-3">
                                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/70 pb-2">Financial Summary</h4>
                                    <div className="space-y-2.5 text-sm">
                                        <div className="flex justify-between items-center"><span className="text-slate-600">Total Billed</span><b className="text-slate-800 font-bold">{formatMoney(data.summary.totalBilled)}</b></div>
                                        <div className="flex justify-between items-center"><span className="text-slate-600">Total Collected</span><b className="text-emerald-700 font-bold">{formatMoney(data.summary.totalCollected)}</b></div>
                                        <div className="flex justify-between items-center"><span className="text-slate-600">Total Pending</span><b className="text-amber-700 font-bold">{formatMoney(data.summary.totalPending)}</b></div>
                                        <div className="flex justify-between items-center"><span className="text-slate-600">Total Overdue</span><b className="text-rose-700 font-bold">{formatMoney(data.summary.totalOverdue)}</b></div>
                                    </div>
                                </div>

                                {/* RIGHT: Student & Collection Status */}
                                <div className="border border-slate-100 rounded-xl p-4 bg-slate-50/40 space-y-3">
                                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/70 pb-2">Student &amp; Collection Status</h4>
                                    <div className="space-y-2.5 text-sm">
                                        <div className="flex justify-between items-center"><span className="text-slate-600">Collection Rate</span><b className="text-teal-700 font-bold">{data.summary.collectionPercentage}%</b></div>
                                        <div className="flex justify-between items-center"><span className="text-slate-600">Paid Students</span><b className="text-slate-800 font-bold">{data.summary.paidStudents}</b></div>
                                        <div className="flex justify-between items-center"><span className="text-slate-600">Partially Paid Students</span><b className="text-slate-800 font-bold">{data.summary.partiallyPaidStudents}</b></div>
                                        <div className="flex justify-between items-center"><span className="text-slate-600">Pending Students</span><b className="text-slate-800 font-bold">{data.summary.pendingStudents}</b></div>
                                        <div className="flex justify-between items-center"><span className="text-slate-600">Not Fully Paid (Total)</span><b className="text-slate-800 font-bold">{data.summary.partialPendingStudents}</b></div>
                                        <div className="flex justify-between items-center"><span className="text-slate-600">Overdue Students</span><b className="text-rose-700 font-bold">{data.summary.overdueStudents}</b></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                    {['department', 'course', 'semester', 'feeType'].includes(tab) && breakdownTable()}
                    {tab === 'collections' && transactionsTable()}
                </>
            )}
            {!data && !loading && <p className="text-sm text-slate-400">No financial data available.</p>}
        </div>
    );
};

export default FinancialReports;