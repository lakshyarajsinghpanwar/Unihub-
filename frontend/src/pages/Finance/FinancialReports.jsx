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

    const statCard = (label, value, icon, color) => (
        <div className="bg-white border rounded-xl p-4 flex items-center gap-3">
            <div className={`text-2xl ${color}`}>{icon}</div>
            <div>
                <div className="text-xl font-bold text-gray-800">{value}</div>
                <div className="text-xs uppercase tracking-wide text-gray-500">{label}</div>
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
            <div className="bg-white border rounded-xl overflow-x-auto">
                <div className="flex items-center justify-between px-4 py-3 border-b bg-gray-50">
                    <h3 className="font-bold text-gray-800 text-sm">{cfg.title}</h3>
                    <button onClick={() => exportReport(cfg.rows, cfg.name)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg">
                        <FaDownload /> Export CSV
                    </button>
                </div>
                <table className="w-full text-sm">
                    <thead>
                        <tr className="border-b bg-gray-50 text-left text-xs font-bold uppercase tracking-wide text-gray-500">
                            {Object.keys(cfg.rows[0] || {}).map(k => <th key={k} className="px-4 py-3">{k}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {cfg.rows.map((r, i) => (
                            <tr key={i} className="border-b hover:bg-gray-50">
                                {Object.values(r).map((v, j) => <td key={j} className={`px-4 py-3 ${j === 0 ? 'font-semibold text-gray-800' : ''}`}>{typeof v === 'string' ? v : Number(v).toLocaleString('en-IN')}</td>)}
                            </tr>
                        ))}
                        {cfg.rows.length === 0 && <tr><td className="px-4 py-8 text-center text-gray-400">No data for the selected scope.</td></tr>}
                    </tbody>
                </table>
            </div>
        );
    };

    const transactionsTable = () => (
        <div className="bg-white border rounded-xl overflow-x-auto">
            <div className="flex items-center justify-between px-4 py-3 border-b bg-gray-50">
                <h3 className="font-bold text-gray-800 text-sm">Successful Collections ({txns.length})</h3>
                <button onClick={() => exportReport(txns.map(t => ({
                    Date: new Date(t.paymentDate).toLocaleDateString('en-IN'), Student: t.student?.name, 'Enrollment No': t.student?.enrollmentNo,
                    'Year/Sem': `${t.academicYear} / ${t.semester}`, Amount: t.amount, Mode: t.paymentMode, Reference: t.referenceId, Receipt: t.receiptNumber || ''
                })), 'collections.csv')} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg">
                    <FaDownload /> Export CSV
                </button>
            </div>
            <table className="w-full text-sm">
                <thead>
                    <tr className="border-b bg-gray-50 text-left text-xs font-bold uppercase tracking-wide text-gray-500">
                        <th className="px-4 py-3">Date</th><th className="px-4 py-3">Student</th><th className="px-4 py-3">Year/Sem</th>
                        <th className="px-4 py-3">Amount</th><th className="px-4 py-3">Mode</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Receipt</th>
                    </tr>
                </thead>
                <tbody>
                    {txns.map(t => (
                        <tr key={t._id} className="border-b hover:bg-gray-50">
                            <td className="px-4 py-3 text-xs">{new Date(t.paymentDate).toLocaleDateString('en-IN')}</td>
                            <td className="px-4 py-3">
                                <p className="font-semibold text-gray-800">{t.student?.name}</p>
                                <p className="text-xs text-gray-400">{t.student?.enrollmentNo}</p>
                            </td>
                            <td className="px-4 py-3 text-xs">{t.academicYear} · {t.semester}</td>
                            <td className="px-4 py-3 font-semibold">{formatMoney(t.amount)}</td>
                            <td className="px-4 py-3 text-xs">{t.paymentMode}</td>
                            <td className="px-4 py-3 text-xs text-gray-500">{t.referenceId}</td>
                            <td className="px-4 py-3 text-xs">{t.receiptNumber || '—'}</td>
                        </tr>
                    ))}
                    {txns.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400">No successful collections in the selected scope.</td></tr>}
                </tbody>
            </table>
        </div>
    );

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">Financial Reports</h1>
                <p className="text-sm text-gray-500">Fees, collections and outstanding computed from real financial records ({user?.name || ''})</p>
            </div>

            <div className="bg-white border rounded-xl p-4 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 items-end">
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
                    <label className="text-xs font-bold text-gray-500 uppercase">Programme / Course</label>
                    <select value={filters.course} onChange={e => setFilters({ ...filters, course: e.target.value })}
                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                        <option value="">All</option>
                        {options.courses.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase">From</label>
                    <input type="date" value={filters.from} onChange={e => setFilters({ ...filters, from: e.target.value })}
                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
                </div>
                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase">To</label>
                    <input type="date" value={filters.to} onChange={e => setFilters({ ...filters, to: e.target.value })}
                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
                </div>
            </div>

            {data && (
                <>
                    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
                        {statCard('Total Billed', formatMoney(data.summary.totalBilled), <FaWallet />, 'text-indigo-600')}
                        {statCard('Total Collected', formatMoney(data.summary.totalCollected), <FaCoins />, 'text-emerald-600')}
                        {statCard('Pending', formatMoney(data.summary.totalPending), <FaClock />, 'text-amber-600')}
                        {statCard('Overdue', formatMoney(data.summary.totalOverdue), <FaExclamationTriangle />, 'text-rose-600')}
                        {statCard('Collection Rate', `${data.summary.collectionPercentage}%`, <FaChartPie />, 'text-teal-600')}
                        {statCard('Paid Students', data.summary.paidStudents, <FaUserCheck />, 'text-sky-600')}
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {statCard('Partially Paid', data.summary.partiallyPaidStudents, <FaUserCheck />, 'text-sky-700')}
                        {statCard('Pending Students', data.summary.pendingStudents, <FaUserCheck />, 'text-amber-700')}
                        {statCard('Not Fully Paid', data.summary.partialPendingStudents, <FaUserCheck />, 'text-slate-700')}
                        {statCard('Overdue Students', data.summary.overdueStudents, <FaExclamationTriangle />, 'text-rose-700')}
                    </div>

                    <div className="flex gap-1.5 border rounded-lg overflow-hidden w-fit">
                        {['summary', 'department', 'course', 'semester', 'feeType', 'collections'].map(t => (
                            <button key={t} onClick={() => setTab(t)}
                                className={`px-3.5 py-2 text-xs font-semibold capitalize ${tab === t ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
                                {t === 'summary' ? 'Summary' : t === 'feeType' ? 'Fee Type' : t}
                            </button>
                        ))}
                    </div>

                    {tab === 'summary' && (
                        <div className="bg-white border rounded-xl p-5">
                            <h3 className="font-bold text-gray-800 text-sm mb-3">Collection Summary</h3>
                            <div className="grid md:grid-cols-2 gap-4 text-sm">
                                <div className="space-y-2">
                                    <p className="flex justify-between"><span className="text-gray-500">Total billed</span><b>{formatMoney(data.summary.totalBilled)}</b></p>
                                    <p className="flex justify-between"><span className="text-gray-500">Total collected</span><b className="text-emerald-600">{formatMoney(data.summary.totalCollected)}</b></p>
                                    <p className="flex justify-between"><span className="text-gray-500">Total pending</span><b className="text-amber-600">{formatMoney(data.summary.totalPending)}</b></p>
                                    <p className="flex justify-between"><span className="text-gray-500">Total overdue</span><b className="text-rose-600">{formatMoney(data.summary.totalOverdue)}</b></p>
                                </div>
                                <div className="space-y-2">
                                    <p className="flex justify-between"><span className="text-gray-500">Collection percentage</span><b>{data.summary.collectionPercentage}%</b></p>
                                    <p className="flex justify-between"><span className="text-gray-500">Paid students</span><b>{data.summary.paidStudents}</b></p>
                                    <p className="flex justify-between"><span className="text-gray-500">Partially paid students</span><b>{data.summary.partiallyPaidStudents}</b></p>
                                    <p className="flex justify-between"><span className="text-gray-500">Pending students</span><b>{data.summary.pendingStudents}</b></p>
                                    <p className="flex justify-between"><span className="text-gray-500">Not fully paid (total)</span><b>{data.summary.partialPendingStudents}</b></p>
                                    <p className="flex justify-between"><span className="text-gray-500">Overdue students</span><b>{data.summary.overdueStudents}</b></p>
                                </div>
                            </div>
                        </div>
                    )}
                    {['department', 'course', 'semester', 'feeType'].includes(tab) && breakdownTable()}
                    {tab === 'collections' && transactionsTable()}
                </>
            )}
            {!data && !loading && <p className="text-sm text-gray-400">No financial data available.</p>}
        </div>
    );
};

export default FinancialReports;