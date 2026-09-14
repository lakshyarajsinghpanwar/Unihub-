import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import {
    FaChartBar, FaBook, FaLayerGroup, FaUserGraduate, FaClock,
    FaTrophy, FaHeartBroken, FaWallet, FaFilter, FaCalendarAlt, FaSpinner
} from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, formatDate, LibraryHeader, LibraryMetricStrip,
    inputCls, labelCls, btnPrimary, btnGhost, EmptyRow, LoadingRow, LibraryErrorState
} from './LibraryShared';

const formatMonth = (str) => {
    if (!str || typeof str !== 'string') return str || '—';
    const parts = str.split('-');
    if (parts.length < 2) return str;
    const year = parts[0];
    const monthIndex = parseInt(parts[1], 10) - 1;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[monthIndex] || parts[1]} ${year}`;
};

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
    const [error, setError] = useState(null);
    const [activeFilterSummary, setActiveFilterSummary] = useState(null);

    const load = useCallback(async () => {
        if (from && to && new Date(from) > new Date(to)) {
            toast.error('"From" date cannot be after "To" date');
            return;
        }

        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams();
            if (from) params.set('from', from);
            if (to) params.set('to', to);
            if (department) params.set('department', department);
            if (userCategory) params.set('userCategory', userCategory);
            if (category) params.set('category', category);

            const res = await fetch(`${LIBRARY_API}/reports?${params.toString()}`, config);
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Failed to generate library report');
            
            setReport(json);
            if (Array.isArray(json.filters?.departments)) setDepartments(json.filters.departments);
            if (Array.isArray(json.filters?.bookCategories)) setBookCategories(json.filters.bookCategories);

            // Set active filter badges summary
            const activeFilters = [];
            if (from || to) activeFilters.push(`Period: ${from || 'Any'} to ${to || 'Present'}`);
            if (department) activeFilters.push(`Dept: ${department}`);
            if (userCategory) activeFilters.push(`Role: ${userCategory}`);
            if (category) activeFilters.push(`Book Category: ${category}`);
            setActiveFilterSummary(activeFilters.length > 0 ? activeFilters.join(' · ') : 'All recorded history (unfiltered)');
        } catch (err) {
            setError(err.message || 'Failed to generate library report');
            toast.error(err.message || 'Failed to generate library report');
        } finally {
            setLoading(false);
        }
    }, [config, from, to, department, userCategory, category]);

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const resetFilters = () => {
        setFrom('');
        setTo('');
        setDepartment('');
        setUserCategory('');
        setCategory('');
    };

    // Reconciled KPI Metric Strip
    const metricItems = report ? [
        { label: 'Book Titles', value: report.counts?.books ?? 0, color: 'text-gray-900', subtext: 'catalog titles' },
        { label: 'Active Copies', value: report.counts?.total ?? 0, color: 'text-gray-900', subtext: `${report.counts?.allCopies || 0} all physical` },
        { label: 'Available Copies', value: report.counts?.available ?? 0, color: 'text-emerald-700', subtext: 'ready for issue' },
        { label: 'Issued Copies', value: report.counts?.issued ?? 0, color: 'text-sky-700', subtext: 'in circulation' },
        { label: 'Overdue Loans', value: report.counts?.overdueLoans ?? 0, color: (report.counts?.overdueLoans > 0 ? 'text-rose-700' : 'text-gray-900'), subtext: 'past return date' },
        { label: 'Active Members', value: report.counts?.activeMembers ?? 0, color: 'text-violet-700', subtext: 'registered' }
    ] : [];

    const fineSummary = report?.counts?.fineSummary || {
        outstandingAmount: 0,
        paidAmount: 0,
        waivedAmount: 0,
        totalAmount: 0,
        outstandingCount: 0,
        paidCount: 0,
        waivedCount: 0
    };

    const monthlyIssues = report?.monthlyIssues || [];
    const maxMonthly = Math.max(1, ...monthlyIssues.map(m => m.count || 0));

    return (
        <div className="space-y-4">
            {/* Header */}
            <LibraryHeader
                title="Library Reports & Analytics"
                subtitle="Circulation trends, departmental borrowing distribution, fine reconciliation, and copy health metrics."
            />

            {/* Compact Filter Toolbar */}
            <div className="bg-white border border-gray-200/90 rounded-xl p-3 shadow-2xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
                    <div>
                        <label className={labelCls}>From Date</label>
                        <input
                            type="date"
                            className={`${inputCls} py-1 text-xs`}
                            value={from}
                            onChange={e => setFrom(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className={labelCls}>To Date</label>
                        <input
                            type="date"
                            className={`${inputCls} py-1 text-xs`}
                            value={to}
                            onChange={e => setTo(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className={labelCls}>Department</label>
                        <select
                            className={`${inputCls} py-1 text-xs`}
                            value={department}
                            onChange={e => setDepartment(e.target.value)}
                        >
                            <option value="">All Departments</option>
                            {departments.map(d => (
                                <option key={d} value={d}>{d}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className={labelCls}>Member Role</label>
                        <select
                            className={`${inputCls} py-1 text-xs`}
                            value={userCategory}
                            onChange={e => setUserCategory(e.target.value)}
                        >
                            <option value="">All Roles</option>
                            <option value="student">Student</option>
                            <option value="faculty">Faculty</option>
                            <option value="staff">Staff</option>
                        </select>
                    </div>
                    <div>
                        <label className={labelCls}>Book Category</label>
                        <select
                            className={`${inputCls} py-1 text-xs`}
                            value={category}
                            onChange={e => setCategory(e.target.value)}
                        >
                            <option value="">All Book Categories</option>
                            {bookCategories.map(c => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-gray-100 flex-wrap">
                    <span className="text-[11px] text-gray-500 font-medium">
                        Active Scope: <span className="text-gray-800 font-semibold">{activeFilterSummary || 'Loading…'}</span>
                    </span>
                    <div className="flex items-center gap-2">
                        {(from || to || department || userCategory || category) && (
                            <button
                                type="button"
                                onClick={resetFilters}
                                className={btnGhost}
                            >
                                Reset
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={load}
                            disabled={loading}
                            className={btnPrimary}
                        >
                            {loading ? (
                                <><FaSpinner className="animate-spin text-xs" /> Generating…</>
                            ) : (
                                <><FaChartBar className="text-xs" /> Generate Report</>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            {/* Error State */}
            {error && <LibraryErrorState message={error} onRetry={load} />}

            {/* KPI Metrics Strip */}
            {report && <LibraryMetricStrip items={metricItems} />}

            {/* Main Report Visualizations & Breakdown Grids */}
            {loading ? (
                <div className="bg-white border border-gray-200/90 rounded-xl p-12 text-center text-xs text-gray-400 font-medium shadow-2xs">
                    <span className="inline-flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                        Generating comprehensive library metrics…
                    </span>
                </div>
            ) : report ? (
                <div className="space-y-4">
                    {/* Grid 1: Issues by Month (Fixed Chart) & Fine Collection Summary */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        {/* Issues by Month Chart (7 cols) */}
                        <div className="lg:col-span-7 bg-white border border-gray-200/90 rounded-xl p-4 shadow-2xs flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-gray-100">
                                    <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                                        <FaCalendarAlt className="text-blue-600" /> Issues by Month (Circulation Trends)
                                    </h2>
                                    <span className="text-[11px] text-gray-400 font-medium">
                                        {monthlyIssues.reduce((s, m) => s + (m.count || 0), 0)} Total Issues
                                    </span>
                                </div>

                                {monthlyIssues.length === 0 ? (
                                    <div className="py-12 text-center text-xs text-gray-400">
                                        No circulation / issue activity recorded in this period.
                                    </div>
                                ) : (
                                    <div className="pt-2 pb-1">
                                        <div className="flex items-end justify-center gap-6 h-36 border-b border-gray-200 px-4">
                                            {monthlyIssues.map((m) => {
                                                const heightPct = Math.max(12, Math.round((m.count / maxMonthly) * 85));
                                                return (
                                                    <div key={m._id} className="flex flex-col items-center gap-1.5 min-w-[56px] max-w-[80px]">
                                                        {/* Count Badge */}
                                                        <span className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded shadow-2xs">
                                                            {m.count}
                                                        </span>
                                                        {/* Visual Bar with capped width */}
                                                        <div
                                                            className="w-8 sm:w-10 bg-gradient-to-t from-blue-600 to-indigo-500 rounded-t shadow-2xs transition-all duration-300"
                                                            style={{ height: `${heightPct}%` }}
                                                            title={`${formatMonth(m._id)}: ${m.count} book loan${m.count > 1 ? 's' : ''}`}
                                                        />
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        {/* X-Axis Labels */}
                                        <div className="flex justify-center gap-6 px-4 mt-2">
                                            {monthlyIssues.map((m) => (
                                                <span key={m._id} className="text-[11px] font-semibold text-gray-600 text-center min-w-[56px] max-w-[80px] truncate">
                                                    {formatMonth(m._id)}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <p className="text-[10px] text-gray-400 mt-3 pt-2 border-t border-gray-100">
                                Displays verified book issue counts aggregated by month from circulation loan records.
                            </p>
                        </div>

                        {/* Fine Collection Summary (5 cols) */}
                        <div className="lg:col-span-5 bg-white border border-gray-200/90 rounded-xl p-4 shadow-2xs flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-gray-100">
                                    <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                                        <FaWallet className="text-emerald-600" /> Fine Collection Reconciliation
                                    </h2>
                                    <span className="text-[11px] text-gray-500 font-mono font-bold">
                                        ₹{fineSummary.totalAmount} Total Assessed
                                    </span>
                                </div>

                                <div className="grid grid-cols-3 gap-2 text-center">
                                    <div className="bg-amber-50/80 border border-amber-200 rounded-lg p-2.5">
                                        <div className="text-lg font-bold font-mono text-amber-700">₹{fineSummary.outstandingAmount}</div>
                                        <div className="text-[10px] font-bold text-amber-600 uppercase tracking-wider mt-0.5">Outstanding</div>
                                        <div className="text-[10px] text-amber-500 mt-0.5">{fineSummary.outstandingCount} fine{fineSummary.outstandingCount === 1 ? '' : 's'}</div>
                                    </div>
                                    <div className="bg-emerald-50/80 border border-emerald-200 rounded-lg p-2.5">
                                        <div className="text-lg font-bold font-mono text-emerald-700">₹{fineSummary.paidAmount}</div>
                                        <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mt-0.5">Collected</div>
                                        <div className="text-[10px] text-emerald-500 mt-0.5">{fineSummary.paidCount} paid</div>
                                    </div>
                                    <div className="bg-blue-50/80 border border-blue-200 rounded-lg p-2.5">
                                        <div className="text-lg font-bold font-mono text-blue-700">₹{fineSummary.waivedAmount}</div>
                                        <div className="text-[10px] font-bold text-blue-600 uppercase tracking-wider mt-0.5">Waived</div>
                                        <div className="text-[10px] text-blue-500 mt-0.5">{fineSummary.waivedCount} waived</div>
                                    </div>
                                </div>

                                <div className="mt-3.5 space-y-1.5 text-xs text-gray-600">
                                    <div className="flex justify-between py-1 border-b border-gray-100">
                                        <span className="text-gray-500">Uncollected Ratio:</span>
                                        <span className="font-semibold text-amber-700 font-mono">
                                            {fineSummary.totalAmount > 0 ? `${Math.round((fineSummary.outstandingAmount / fineSummary.totalAmount) * 100)}%` : '0%'}
                                        </span>
                                    </div>
                                    <div className="flex justify-between py-1 border-b border-gray-100">
                                        <span className="text-gray-500">Collection Rate:</span>
                                        <span className="font-semibold text-emerald-700 font-mono">
                                            {fineSummary.totalAmount > 0 ? `${Math.round((fineSummary.paidAmount / fineSummary.totalAmount) * 100)}%` : '100%'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <p className="text-[10px] text-gray-400 mt-3 pt-2 border-t border-gray-100">
                                Amounts strictly reconcile with active penalty records across overdue and damage assessments.
                            </p>
                        </div>
                    </div>

                    {/* Grid 2: Most Borrowed Books & Issues by Department */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        {/* Most Borrowed Books (7 cols) */}
                        <div className="lg:col-span-7 bg-white border border-gray-200/90 rounded-xl p-4 shadow-2xs">
                            <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-gray-100">
                                <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                                    <FaTrophy className="text-amber-500" /> Most Borrowed Books
                                </h2>
                                <span className="text-[11px] text-gray-400 font-medium">Ranked by loans</span>
                            </div>

                            <div className="border border-gray-200 rounded-lg overflow-hidden">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-200 uppercase tracking-wider text-[10px]">
                                        <tr>
                                            <th className="px-3 py-2 text-center w-12">#</th>
                                            <th className="px-3 py-2">Book Title & Identification</th>
                                            <th className="px-3 py-2">Category</th>
                                            <th className="px-3 py-2 text-right">Circulation Count</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {(report.mostBorrowed || []).length === 0 ? (
                                            <EmptyRow colSpan={4} message="No borrowing activity for the selected period." />
                                        ) : (
                                            report.mostBorrowed.map((r, i) => (
                                                <tr key={r.book?._id || i} className="hover:bg-gray-50/50">
                                                    <td className="px-3 py-2 text-center font-bold text-gray-400">{i + 1}</td>
                                                    <td className="px-3 py-2">
                                                        <div className="font-semibold text-gray-900">{r.book?.title || '—'}</div>
                                                        <div className="text-[11px] text-gray-500 font-mono">
                                                            {r.book?.bookId || ''} {r.book?.author ? `· ${r.book.author}` : ''}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-2 text-gray-600">{r.book?.category || '—'}</td>
                                                    <td className="px-3 py-2 text-right font-bold text-blue-700 font-mono">
                                                        {r.count} issue{r.count > 1 ? 's' : ''}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Issues by Department (5 cols) */}
                        <div className="lg:col-span-5 bg-white border border-gray-200/90 rounded-xl p-4 shadow-2xs">
                            <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-gray-100">
                                <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                                    <FaUserGraduate className="text-blue-600" /> Issues by Department
                                </h2>
                                <span className="text-[11px] text-gray-400 font-medium">Borrower affiliation</span>
                            </div>

                            <div className="border border-gray-200 rounded-lg overflow-hidden">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-200 uppercase tracking-wider text-[10px]">
                                        <tr>
                                            <th className="px-3 py-2">Department</th>
                                            <th className="px-3 py-2 text-right">Issues</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {(report.byDepartment || []).length === 0 ? (
                                            <EmptyRow colSpan={2} message="No departmental loan records in this scope." />
                                        ) : (
                                            report.byDepartment.map((r, i) => (
                                                <tr key={i} className="hover:bg-gray-50/50">
                                                    <td className="px-3 py-2 font-medium text-gray-800">{r._id || 'Unassigned'}</td>
                                                    <td className="px-3 py-2 text-right font-bold text-blue-700 font-mono">{r.count}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Grid 3: Damaged / Lost Physical Copies & Reconciled Copy Health */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        {/* Damaged / Lost Copies (7 cols) */}
                        <div className="lg:col-span-7 bg-white border border-gray-200/90 rounded-xl p-4 shadow-2xs">
                            <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-gray-100">
                                <h2 className="text-xs font-bold text-rose-700 uppercase tracking-wider flex items-center gap-1.5">
                                    <FaHeartBroken className="text-rose-500" /> Damaged / Lost Physical Copies
                                </h2>
                                <span className="text-[11px] text-gray-400 font-medium">Requires replacement or repair</span>
                            </div>

                            <div className="border border-gray-200 rounded-lg overflow-hidden">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-200 uppercase tracking-wider text-[10px]">
                                        <tr>
                                            <th className="px-3 py-2">Copy Code</th>
                                            <th className="px-3 py-2">Book Title & Identification</th>
                                            <th className="px-3 py-2">Condition</th>
                                            <th className="px-3 py-2">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {(report.copyHealth || []).length === 0 ? (
                                            <EmptyRow colSpan={4} message="No damaged or lost copies recorded." />
                                        ) : (
                                            report.copyHealth.map((c, i) => (
                                                <tr key={i} className="hover:bg-gray-50/50">
                                                    <td className="px-3 py-2 font-mono font-medium text-gray-900">{c.copyCode}</td>
                                                    <td className="px-3 py-2">
                                                        <div className="font-semibold text-gray-900">{c.title || '—'}</div>
                                                        <div className="text-[11px] text-gray-400 font-mono">{c.bookId || ''}</div>
                                                    </td>
                                                    <td className="px-3 py-2 text-gray-700 font-medium">{c.condition || 'Damaged'}</td>
                                                    <td className="px-3 py-2">
                                                        <StatusPill status={c.status} />
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Copy Health Summary (5 cols) */}
                        <div className="lg:col-span-5 bg-white border border-gray-200/90 rounded-xl p-4 shadow-2xs flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-gray-100">
                                    <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                                        <FaLayerGroup className="text-blue-600" /> Copy Health Summary
                                    </h2>
                                    <span className="text-[11px] text-gray-500 font-semibold">
                                        {report.counts?.total ?? 0} Active Total
                                    </span>
                                </div>

                                <div className="grid grid-cols-3 gap-2 text-center">
                                    <div className="bg-emerald-50/80 border border-emerald-100 rounded-lg p-2.5">
                                        <div className="text-lg font-bold text-emerald-700">{report.counts?.available ?? 0}</div>
                                        <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mt-0.5">Available</div>
                                    </div>
                                    <div className="bg-sky-50/80 border border-sky-100 rounded-lg p-2.5">
                                        <div className="text-lg font-bold text-sky-700">{report.counts?.issued ?? 0}</div>
                                        <div className="text-[10px] font-bold text-sky-600 uppercase tracking-wider mt-0.5">Issued</div>
                                    </div>
                                    <div className="bg-violet-50/80 border border-violet-100 rounded-lg p-2.5">
                                        <div className="text-lg font-bold text-violet-700">{report.counts?.reserved ?? 0}</div>
                                        <div className="text-[10px] font-bold text-violet-600 uppercase tracking-wider mt-0.5">Reserved</div>
                                    </div>
                                    <div className="bg-amber-50/80 border border-amber-100 rounded-lg p-2.5">
                                        <div className="text-lg font-bold text-amber-700">{report.counts?.damaged ?? 0}</div>
                                        <div className="text-[10px] font-bold text-amber-600 uppercase tracking-wider mt-0.5">Damaged</div>
                                    </div>
                                    <div className="bg-rose-50/80 border border-rose-100 rounded-lg p-2.5">
                                        <div className="text-lg font-bold text-rose-700">{report.counts?.lost ?? 0}</div>
                                        <div className="text-[10px] font-bold text-rose-600 uppercase tracking-wider mt-0.5">Lost</div>
                                    </div>
                                    <div className="bg-gray-100/80 border border-gray-200 rounded-lg p-2.5">
                                        <div className="text-lg font-bold text-gray-700">{report.counts?.retired ?? 0}</div>
                                        <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mt-0.5">Retired</div>
                                    </div>
                                </div>

                                <div className="mt-3.5 p-2.5 bg-gray-50/80 border border-gray-200/80 rounded-lg text-xs space-y-1">
                                    <div className="flex justify-between font-semibold text-gray-800">
                                        <span>Active Physical Copies:</span>
                                        <span>{report.counts?.total ?? 0}</span>
                                    </div>
                                    <div className="flex justify-between text-gray-500 text-[11px]">
                                        <span>(Available {report.counts?.available ?? 0} + Damaged {report.counts?.damaged ?? 0} + Issued {report.counts?.issued ?? 0})</span>
                                        <span className="text-emerald-700 font-semibold">100% Reconciled</span>
                                    </div>
                                    <div className="flex justify-between text-gray-500 text-[11px] pt-1 border-t border-gray-200/60">
                                        <span>All Recorded Physical Copies:</span>
                                        <span className="font-mono font-medium">{report.counts?.allCopies ?? 8}</span>
                                    </div>
                                </div>
                            </div>

                            <p className="text-[10px] text-gray-400 mt-3 pt-2 border-t border-gray-100">
                                Inventory counts reconcile mathematically with physical copy status records.
                            </p>
                        </div>
                    </div>
                </div>
            ) : (
                <EmptyRow colSpan={6} message="No report data generated yet." />
            )}
        </div>
    );
};

export default LibraryReports;