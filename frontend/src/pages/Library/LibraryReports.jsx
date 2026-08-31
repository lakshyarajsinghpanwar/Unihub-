import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { FaChartBar, FaBook, FaLayerGroup, FaUserGraduate, FaClock, FaTrophy, FaHeartBroken, FaWallet } from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatCard, StatusPill,
    inputCls, labelCls, btnPrimary, EmptyRow, LoadingRow
} from './LibraryShared';

const LibraryReports = () => {
    const config = useAuthConfig();
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [department, setDepartment] = useState('');
    const [userCategory, setUserCategory] = useState('');
    const [category, setCategory] = useState('');
    const [departments, setDepartments] = useState([]);
    const [bookCategories, setBookCategories] = useState([]);
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (from) params.set('from', from);
            if (to) params.set('to', to);
            if (department) params.set('department', department);
            if (userCategory) params.set('userCategory', userCategory);
            if (category) params.set('category', category);
            const res = await fetch(`${LIBRARY_API}/reports?${params.toString()}`, config);
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Failed to load report');
            setReport(json);
            setDepartments(json.filters.departments || []);
            setBookCategories(json.filters.bookCategories || []);
        } catch (err) {
            toast.error(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

    const fineStats = report?.counts?.fineStats || [];
    const fineTotal = fineStats.reduce((s, f) => s + (f.paidAmount || 0) + (f.waivedAmount || 0) + (f.outstandingAmount || 0), 0);

    return (
        <div>
            <h1 className="text-3xl font-bold mb-6 flex items-center gap-3"><FaChartBar className="text-primary" /> Library Reports</h1>

            <div className="bg-white rounded-xl shadow-md p-5 mb-6">
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
                    <div><label className={labelCls}>From</label><input type="date" className={inputCls} value={from} onChange={e => setFrom(e.target.value)} /></div>
                    <div><label className={labelCls}>To</label><input type="date" className={inputCls} value={to} onChange={e => setTo(e.target.value)} /></div>
                    <div>
                        <label className={labelCls}>Department</label>
                        <select className={inputCls} value={department} onChange={e => setDepartment(e.target.value)}>
                            <option value="">All</option>
                            {departments.map(d => <option key={d} value={d}>{d || '(none)'}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className={labelCls}>Category</label>
                        <select className={inputCls} value={userCategory} onChange={e => setUserCategory(e.target.value)}>
                            <option value="">All</option>
                            <option value="student">Student</option>
                            <option value="faculty">Faculty</option>
                        </select>
                    </div>
                    <div>
                        <label className={labelCls}>Book Category</label>
                        <select className={inputCls} value={category} onChange={e => setCategory(e.target.value)}>
                            <option value="">All</option>
                            {bookCategories.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </div>
                </div>
                <div className="flex justify-end mt-4">
                    <button className={btnPrimary} onClick={load} disabled={loading}>{loading ? 'Loading…' : 'Generate Report'}</button>
                </div>
            </div>

            {loading ? <LoadingRow colSpan={6} /> : report ? (
                <div className="space-y-6">
                    <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                        <StatCard label="Book Titles" value={report.counts.books} icon={<FaBook />} tone="bg-indigo-50 text-indigo-600" />
                        <StatCard label="Total Copies" value={report.counts.total} icon={<FaLayerGroup />} tone="bg-sky-50 text-sky-600" />
                        <StatCard label="Available" value={report.counts.available} icon={<FaLayerGroup />} tone="bg-emerald-50 text-emerald-600" />
                        <StatCard label="Issued" value={report.counts.issued} icon={<FaLayerGroup />} tone="bg-amber-50 text-amber-600" />
                        <StatCard label="Overdue Loans" value={report.counts.overdueLoans} icon={<FaClock />} tone="bg-rose-50 text-rose-600" />
                        <StatCard label="Active Members" value={report.counts.activeMembers} icon={<FaUserGraduate />} tone="bg-violet-50 text-violet-600" />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="bg-white rounded-xl shadow-md p-5">
                            <h2 className="font-bold mb-3 flex items-center gap-2"><FaTrophy className="text-amber-500" /> Most Borrowed Books</h2>
                            {(report.mostBorrowed || []).length === 0 ? <p className="text-sm text-gray-400">No borrowing data in this range.</p> : (
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                        <tr><th className="p-2">#</th><th className="p-2">Book</th><th className="p-2 text-right">Issues</th></tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {report.mostBorrowed.map((r, i) => (
                                            <tr key={i}><td className="p-2">{i + 1}</td><td className="p-2">{r.book ? r.book.title : '—'}</td><td className="p-2 text-right font-bold">{r.count}</td></tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        <div className="bg-white rounded-xl shadow-md p-5">
                            <h2 className="font-bold mb-3 flex items-center gap-2"><FaWallet className="text-primary" /> Fine Collection</h2>
                            <div className="grid grid-cols-3 gap-3 text-center">
                                <div className="bg-amber-50 rounded-lg p-3"><div className="text-2xl font-black text-amber-600">₹{(fineStats.find(f => f._id === 'Outstanding')?.outstandingAmount) || 0}</div><div className="text-xs font-semibold text-gray-500 mt-1">Outstanding</div></div>
                                <div className="bg-emerald-50 rounded-lg p-3"><div className="text-2xl font-black text-emerald-600">₹{(fineStats.find(f => f._id === 'Paid')?.paidAmount) || 0}</div><div className="text-xs font-semibold text-gray-500 mt-1">Collected</div></div>
                                <div className="bg-sky-50 rounded-lg p-3"><div className="text-2xl font-black text-sky-600">₹{(fineStats.find(f => f._id === 'Waived')?.waivedAmount) || 0}</div><div className="text-xs font-semibold text-gray-500 mt-1">Waived</div></div>
                            </div>
                            {(report.monthlyIssues || []).length > 0 && (
                                <>
                                    <h3 className="font-bold mt-5 mb-2 text-sm">Issues by Month</h3>
                                    <div className="flex items-end gap-1 h-24">
                                        {(() => {
                                            const mon = [...report.monthlyIssues].reverse();
                                            const max = Math.max(1, ...mon.map(m => m.count));
                                            return mon.map((m) => (
                                                <div key={m._id} title={`${m._id}: ${m.count}`} className="flex-1 flex flex-col justify-end items-center gap-1">
                                                    <span className="text-[10px] text-gray-500">{m.count}</span>
                                                    <div className="w-full bg-indigo-500 rounded-t" style={{ height: `${(m.count / max) * 80}%` }} />
                                                </div>
                                            ));
                                        })()}
                                    </div>
                                </>
                            )}
                        </div>

                        <div className="bg-white rounded-xl shadow-md p-5">
                            <h2 className="font-bold mb-3">Issues by Department</h2>
                            {(report.byDepartment || []).length === 0 ? <p className="text-sm text-gray-400">No data.</p> : (
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                        <tr><th className="p-2">Department</th><th className="p-2 text-right">Issues</th></tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {report.byDepartment.map((r, i) => (
                                            <tr key={i}><td className="p-2">{r._id || '(none)'}</td><td className="p-2 text-right font-bold">{r.count}</td></tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        <div className="bg-white rounded-xl shadow-md p-5">
                            <h2 className="font-bold mb-3 flex items-center gap-2"><FaHeartBroken className="text-rose-500" /> Damaged / Lost Copies</h2>
                            {(report.copyHealth || []).length === 0 ? <p className="text-sm text-gray-400">No damaged or lost copies.</p> : (
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                        <tr><th className="p-2">Copy</th><th className="p-2">Book</th><th className="p-2">Status</th></tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {report.copyHealth.map((c, i) => (
                                            <tr key={i}><td className="p-2 font-mono">{c.copyCode}</td><td className="p-2">{c.title || '—'}</td><td className="p-2"><StatusPill status={c.status} /></td></tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>

                    <div className="bg-white rounded-xl shadow-md p-5">
                        <h2 className="font-bold mb-3">Copy Health Summary</h2>
                        <div className="grid grid-cols-3 md:grid-cols-6 gap-3 text-center">
                            {[['Available', report.counts.available, 'text-emerald-600'], ['Issued', report.counts.issued, 'text-amber-600'], ['Reserved', report.counts.reserved, 'text-violet-600'], ['Damaged', report.counts.damaged, 'text-rose-600'], ['Lost', report.counts.lost, 'text-gray-700'], ['Total', report.counts.total, 'text-indigo-600']].map(([label, value, color]) => (
                                <div key={label} className="bg-gray-50 rounded-lg p-3">
                                    <div className={`text-2xl font-black ${color}`}>{value ?? 0}</div>
                                    <div className="text-xs font-semibold text-gray-500 mt-1">{label}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            ) : <EmptyRow colSpan={6} message="No report data yet." />}
        </div>
    );
};

export default LibraryReports;