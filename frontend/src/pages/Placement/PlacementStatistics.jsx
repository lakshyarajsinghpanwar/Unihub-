import { useEffect, useState, useCallback, useMemo } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaBuilding, FaBriefcase, FaUsers, FaFileContract, FaHandshake,
    FaGraduationCap, FaSpinner, FaCheckCircle, FaCalendarAlt, FaRedo,
    FaFilter, FaChartLine, FaArrowRight, FaDollarSign, FaInfoCircle,
    FaExclamationCircle, FaUserGraduate, FaLayerGroup
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    PLACEMENT_API, APPLICATION_STATUSES, OFFER_STATUSES, StatusPill,
    formatDate, useAuthConfig, StatCard, btnGhost, btnPrimary, EmptyState
} from './PlacementShared';

const STATUS_PILL_STYLES = {
    Applied: 'bg-blue-50 text-blue-700 border-blue-200',
    Shortlisted: 'bg-amber-50 text-amber-700 border-amber-200',
    Selected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    Withdrawn: 'bg-slate-100 text-slate-500 border-slate-200',
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    Offered: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Declined: 'bg-rose-50 text-rose-700 border-rose-200'
};

const CompactBar = ({ label, value, max, color = 'bg-blue-500' }) => {
    const percentage = max > 0 ? Math.round((value / max) * 100) : 0;
    return (
        <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">{label}</span>
                <span className="font-bold text-slate-800">{value} <span className="text-[10px] text-slate-400 font-normal">({percentage}%)</span></span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                    className={`h-full rounded-full transition-all duration-300 ${color}`}
                    style={{ width: `${percentage}%` }}
                />
            </div>
        </div>
    );
};

const PlacementStatistics = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Filters
    const [deptFilter, setDeptFilter] = useState('');
    const [semFilter, setSemFilter] = useState('');
    const [yearFilter, setYearFilter] = useState('');

    const fetchStats = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const params = {};
            if (deptFilter) params.department = deptFilter;
            if (semFilter) params.semester = semFilter;
            if (yearFilter) params.academicYear = yearFilter;

            const res = await axios.get(`${PLACEMENT_API}/stats`, { ...config, params });
            setStats(res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Unable to load placement statistics');
            toast.error(err.response?.data?.message || 'Failed to load placement analytics');
        } finally {
            setLoading(false);
        }
    }, [config, deptFilter, semFilter, yearFilter]);

    useEffect(() => {
        fetchStats();
    }, [fetchStats]);

    const resetFilters = () => {
        setDeptFilter('');
        setSemFilter('');
        setYearFilter('');
    };

    const hasActiveFilters = Boolean(deptFilter || semFilter || yearFilter);

    // Calculations & calculations safeguards
    const maxAppStatus = useMemo(() => {
        if (!stats?.applicationsByStatus) return 1;
        return Math.max(1, ...Object.values(stats.applicationsByStatus));
    }, [stats]);

    const maxOfferStatus = useMemo(() => {
        if (!stats?.offersByStatus) return 1;
        return Math.max(1, ...Object.values(stats.offersByStatus));
    }, [stats]);

    return (
        <div className="p-6 space-y-6 max-w-7xl mx-auto">
            {/* Page Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Placement Statistics</h1>
                    <p className="text-xs text-slate-500 mt-0.5">Placement analytics, student outcomes, and corporate recruiting performance</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={fetchStats}
                        disabled={loading}
                        className={btnGhost}
                        title="Refresh placement analytics"
                    >
                        <FaRedo className={`text-xs ${loading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                </div>
            </div>

            {/* Filter Toolbar */}
            <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-600 uppercase tracking-wider">
                        <FaFilter className="text-blue-600 text-xs" /> Cohort Filters
                    </div>
                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={resetFilters}
                            className="text-xs font-semibold text-blue-700 hover:underline"
                        >
                            Reset all filters
                        </button>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                    <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Academic Year</label>
                        <select
                            value={yearFilter}
                            onChange={e => setYearFilter(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-700"
                        >
                            <option value="">All Academic Years</option>
                            {(stats?.filterOptions?.academicYears || []).map(y => (
                                <option key={y} value={y}>Year {y}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Semester</label>
                        <select
                            value={semFilter}
                            onChange={e => setSemFilter(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-700"
                        >
                            <option value="">All Semesters</option>
                            {(stats?.filterOptions?.semesters || [1, 2, 3, 4, 5, 6, 7, 8]).map(s => (
                                <option key={s} value={s}>Semester {s}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Department</label>
                        <select
                            value={deptFilter}
                            onChange={e => setDeptFilter(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-700"
                        >
                            <option value="">All Departments</option>
                            {(stats?.filterOptions?.departments || []).map(d => (
                                <option key={d} value={d}>{d}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* Error State */}
            {error && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-center text-rose-700 space-y-2">
                    <FaExclamationCircle className="mx-auto text-2xl text-rose-500" />
                    <div className="font-bold text-sm">Unable to load placement statistics</div>
                    <p className="text-xs text-rose-600">{error}</p>
                    <button onClick={fetchStats} className={btnGhost}>Try Again</button>
                </div>
            )}

            {/* Loading State */}
            {loading && !stats && (
                <div className="py-20 text-center text-slate-400 space-y-3">
                    <FaSpinner className="animate-spin text-3xl mx-auto text-blue-500" />
                    <div className="font-semibold text-slate-600 text-sm">Loading placement analytics…</div>
                    <p className="text-xs text-slate-400">Computing real-time cohort KPIs and outcomes</p>
                </div>
            )}

            {/* Content when loaded */}
            {stats && (
                <div className="space-y-6">
                    {/* KEY KPI ROW */}
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                        <StatCard
                            label="Eligible Students"
                            value={stats.eligibleStudents ?? 0}
                            icon={<FaGraduationCap />}
                            tone="bg-blue-50 text-blue-700 border-blue-200"
                        />
                        <StatCard
                            label="Students Placed"
                            value={stats.placedStudents ?? 0}
                            icon={<FaCheckCircle />}
                            tone="bg-emerald-50 text-emerald-700 border-emerald-200"
                        />
                        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-2xs flex flex-col justify-between min-h-[88px]">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Placement Rate</span>
                                <div className="w-8 h-8 rounded-lg flex items-center justify-center text-sm border bg-emerald-50 text-emerald-700 border-emerald-200" title="Placed Eligible Students / Eligible Students × 100">
                                    <FaHandshake />
                                </div>
                            </div>
                            <div className="mt-1">
                                <div className="text-2xl font-black text-slate-800 tracking-tight">
                                    {stats.eligibleStudents > 0 ? `${stats.placementRate}%` : '—'}
                                </div>
                                <div className="text-[10px] text-slate-400 font-medium">
                                    {stats.placedStudents} placed / {stats.eligibleStudents} eligible
                                </div>
                            </div>
                        </div>
                        <StatCard
                            label="Total Applications"
                            value={stats.totalApplications ?? 0}
                            icon={<FaFileContract />}
                            tone="bg-sky-50 text-sky-700 border-sky-200"
                        />
                        <StatCard
                            label="Offers Received"
                            value={stats.totalOffers ?? 0}
                            icon={<FaBriefcase />}
                            tone="bg-indigo-50 text-indigo-700 border-indigo-200"
                        />
                        <StatCard
                            label="Accepted Offers"
                            value={stats.acceptedOffers ?? 0}
                            icon={<FaCheckCircle />}
                            tone="bg-teal-50 text-teal-700 border-teal-200"
                        />
                    </div>

                    {/* SECTION 2: Application Analytics & Funnel */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Applications by Status */}
                        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-2xs space-y-4">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                <div>
                                    <h3 className="font-bold text-slate-800 text-sm">Application Status Breakdown</h3>
                                    <p className="text-[11px] text-slate-400">Total submitted applications ({stats.totalApplications})</p>
                                </div>
                                <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                                    {stats.totalApplications} total
                                </span>
                            </div>

                            {stats.totalApplications === 0 ? (
                                <div className="py-8 text-center text-slate-400 text-xs">
                                    No applications recorded for the selected cohort.
                                </div>
                            ) : (
                                <div className="space-y-3.5">
                                    {APPLICATION_STATUSES.map(s => {
                                        const count = stats.applicationsByStatus?.[s] || 0;
                                        const color = s === 'Applied' ? 'bg-blue-500' :
                                                      s === 'Shortlisted' ? 'bg-amber-500' :
                                                      s === 'Selected' ? 'bg-emerald-500' :
                                                      s === 'Rejected' ? 'bg-rose-500' : 'bg-slate-400';
                                        return (
                                            <CompactBar
                                                key={s}
                                                label={s}
                                                value={count}
                                                max={stats.totalApplications}
                                                color={color}
                                            />
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Application Funnel */}
                        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-2xs space-y-4">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                <div>
                                    <h3 className="font-bold text-slate-800 text-sm">Hiring Conversion Funnel</h3>
                                    <p className="text-[11px] text-slate-400">Progression from registration to accepted offers</p>
                                </div>
                                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                    {stats.applicationFunnel?.accepted || 0} Placed
                                </span>
                            </div>

                            <div className="space-y-2.5 pt-1">
                                {[
                                    { stage: '1. Applied Candidates', count: stats.applicationFunnel?.applied || 0, color: 'bg-blue-50 border-blue-200 text-blue-800' },
                                    { stage: '2. Shortlisted for Rounds', count: stats.applicationFunnel?.shortlisted || 0, color: 'bg-amber-50 border-amber-200 text-amber-800' },
                                    { stage: '3. Selected in Drives', count: stats.applicationFunnel?.selected || 0, color: 'bg-sky-50 border-sky-200 text-sky-800' },
                                    { stage: '4. Corporate Offers Issued', count: stats.applicationFunnel?.offered || 0, color: 'bg-indigo-50 border-indigo-200 text-indigo-800' },
                                    { stage: '5. Accepted Placements', count: stats.applicationFunnel?.accepted || 0, color: 'bg-emerald-50 border-emerald-200 text-emerald-800' }
                                ].map((step, idx) => (
                                    <div key={idx} className={`p-3 rounded-lg border flex items-center justify-between text-xs ${step.color}`}>
                                        <div className="flex items-center gap-2">
                                            <span className="font-semibold">{step.stage}</span>
                                        </div>
                                        <div className="font-black text-sm">
                                            {step.count}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* SECTION 3: Offers Analytics & Package Metrics */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Offers Status Breakdown */}
                        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-2xs space-y-4">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                <div>
                                    <h3 className="font-bold text-slate-800 text-sm">Corporate Offers Ledger</h3>
                                    <p className="text-[11px] text-slate-400">Distribution of issued candidate offers</p>
                                </div>
                                <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                                    {stats.totalOffers} offers
                                </span>
                            </div>

                            {stats.totalOffers === 0 ? (
                                <div className="py-8 text-center text-slate-400 text-xs">
                                    No corporate offers recorded for this cohort yet.
                                </div>
                            ) : (
                                <div className="space-y-3.5">
                                    {OFFER_STATUSES.map(s => {
                                        const count = stats.offersByStatus?.[s] || 0;
                                        const color = s === 'Pending' ? 'bg-amber-500' :
                                                      s === 'Offered' ? 'bg-indigo-500' :
                                                      s === 'Accepted' ? 'bg-emerald-500' : 'bg-rose-500';
                                        return (
                                            <CompactBar
                                                key={s}
                                                label={s}
                                                value={count}
                                                max={stats.totalOffers}
                                                color={color}
                                            />
                                        );
                                    })}
                                </div>
                            )}

                            <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                                <div className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-lg">
                                    <span className="text-[10px] uppercase font-bold text-slate-400">Offer Acceptance Rate</span>
                                    <div className="font-bold text-emerald-700 text-base mt-0.5">
                                        {stats.totalOffers > 0 ? `${stats.acceptanceRate}%` : '—'}
                                    </div>
                                </div>
                                <div className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-lg">
                                    <span className="text-[10px] uppercase font-bold text-slate-400">Pending Decisions</span>
                                    <div className="font-bold text-amber-700 text-base mt-0.5">
                                        {stats.pendingOffers}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Package & Compensation Analytics */}
                        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-2xs space-y-4">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                <div>
                                    <h3 className="font-bold text-slate-800 text-sm">Salary &amp; Compensation Analytics</h3>
                                    <p className="text-[11px] text-slate-400">Calculated from verified corporate postings and offers</p>
                                </div>
                                <div className="w-6 h-6 rounded-md bg-blue-50 text-blue-700 flex items-center justify-center text-xs">
                                    <FaDollarSign />
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-3 pt-2">
                                <div className="p-3.5 bg-blue-50/60 border border-blue-200/70 rounded-xl text-center">
                                    <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider">Highest CTC</span>
                                    <div className="text-xl font-black text-blue-900 mt-1">
                                        ₹{stats.packageStats?.highest || 0} <span className="text-xs font-normal">LPA</span>
                                    </div>
                                </div>
                                <div className="p-3.5 bg-emerald-50/60 border border-emerald-200/70 rounded-xl text-center">
                                    <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Average CTC</span>
                                    <div className="text-xl font-black text-emerald-900 mt-1">
                                        ₹{stats.packageStats?.average || 0} <span className="text-xs font-normal">LPA</span>
                                    </div>
                                </div>
                                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-center">
                                    <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">Median CTC</span>
                                    <div className="text-xl font-black text-slate-800 mt-1">
                                        ₹{stats.packageStats?.median || 0} <span className="text-xs font-normal">LPA</span>
                                    </div>
                                </div>
                            </div>

                            <div className="p-3 bg-slate-50/80 border border-slate-200/70 rounded-lg text-xs text-slate-600 space-y-1.5 mt-4">
                                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                                    <FaInfoCircle className="text-blue-600 text-xs" />
                                    <span>Outcome Benchmarks</span>
                                </div>
                                <p className="text-[11px] leading-relaxed">
                                    Compensation metrics reflect verified numeric packages in LPA across all campus recruitment partners.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* SECTION 4: Top Recruiting Companies */}
                    <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
                            <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                                Top Recruiting Partners ({stats.topCompanies?.length || 0})
                            </span>
                            <span className="text-[11px] text-slate-400 font-medium">Ranked by placements &amp; applications</span>
                        </div>

                        {(!stats.topCompanies || stats.topCompanies.length === 0) ? (
                            <div className="px-4 py-8 text-center text-slate-400 text-xs">
                                No recruiting companies active for this cohort.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs text-left">
                                    <thead className="text-[11px] text-slate-500 uppercase bg-slate-50/80 border-b border-slate-200 font-bold">
                                        <tr>
                                            <th className="px-4 py-3">Company Name</th>
                                            <th className="px-4 py-3">Location</th>
                                            <th className="px-4 py-3 text-center">Applications Received</th>
                                            <th className="px-4 py-3 text-center">Offers Extended</th>
                                            <th className="px-4 py-3 text-center">Placements Confirmed</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {stats.topCompanies.map(c => (
                                            <tr key={c._id} className="hover:bg-slate-50/70 transition-colors">
                                                <td className="px-4 py-3 font-semibold text-slate-800">{c.name}</td>
                                                <td className="px-4 py-3 text-slate-500">{c.location || '—'}</td>
                                                <td className="px-4 py-3 text-center font-semibold text-slate-700">{c.applicationsCount}</td>
                                                <td className="px-4 py-3 text-center font-semibold text-slate-700">{c.offersCount}</td>
                                                <td className="px-4 py-3 text-center">
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                        {c.placementsCount}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {/* SECTION 5: Department-wise Placement Analytics */}
                    <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
                            <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                                Department-wise Placement Performance
                            </span>
                            <span className="text-[11px] text-slate-400 font-medium">Academic department outcomes</span>
                        </div>

                        {(!stats.departmentBreakdown || stats.departmentBreakdown.length === 0) ? (
                            <div className="px-4 py-8 text-center text-slate-400 text-xs">
                                No department data available.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs text-left">
                                    <thead className="text-[11px] text-slate-500 uppercase bg-slate-50/80 border-b border-slate-200 font-bold">
                                        <tr>
                                            <th className="px-4 py-3">Academic Department</th>
                                            <th className="px-4 py-3 text-center">Total Students</th>
                                            <th className="px-4 py-3 text-center">Eligible Students</th>
                                            <th className="px-4 py-3 text-center">Applications</th>
                                            <th className="px-4 py-3 text-center">Placed</th>
                                            <th className="px-4 py-3 text-center">Placement Rate</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {stats.departmentBreakdown.map(d => (
                                            <tr key={d.department} className="hover:bg-slate-50/70 transition-colors">
                                                <td className="px-4 py-3 font-semibold text-slate-800">{d.department}</td>
                                                <td className="px-4 py-3 text-center text-slate-600">{d.totalStudents}</td>
                                                <td className="px-4 py-3 text-center font-semibold text-slate-700">{d.eligible}</td>
                                                <td className="px-4 py-3 text-center text-slate-600">{d.applications}</td>
                                                <td className="px-4 py-3 text-center font-bold text-emerald-700">{d.placed}</td>
                                                <td className="px-4 py-3 text-center">
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                                        {d.eligible > 0 ? `${d.placementRate}%` : '—'}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {/* SECTION 6: Upcoming Drives & Upcoming Visits */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Upcoming Drives */}
                        <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/50 font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-2">
                                <FaCalendarAlt className="text-blue-600" /> Upcoming Placement Drives ({stats.upcomingDrives?.length || 0})
                            </div>
                            {(!stats.upcomingDrives || stats.upcomingDrives.length === 0) ? (
                                <div className="p-6 text-center text-slate-400 text-xs">No upcoming placement drives scheduled.</div>
                            ) : (
                                <table className="w-full text-xs text-left">
                                    <thead className="text-[10px] text-slate-500 uppercase bg-slate-50/80 border-b border-slate-200 font-bold">
                                        <tr>
                                            <th className="px-4 py-2.5">Drive Title</th>
                                            <th className="px-4 py-2.5">Company</th>
                                            <th className="px-4 py-2.5">Date</th>
                                            <th className="px-4 py-2.5">Venue</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {stats.upcomingDrives.map(d => (
                                            <tr key={d._id} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-2.5 font-semibold text-slate-800">{d.title}</td>
                                                <td className="px-4 py-2.5 text-slate-600">{d.company?.name || '—'}</td>
                                                <td className="px-4 py-2.5 text-slate-600">{formatDate(d.driveDate)}</td>
                                                <td className="px-4 py-2.5 text-slate-600">{d.venue || '—'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        {/* Upcoming Visits */}
                        <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/50 font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-2">
                                <FaHandshake className="text-emerald-600" /> Upcoming Company Visits ({stats.upcomingVisits?.length || 0})
                            </div>
                            {(!stats.upcomingVisits || stats.upcomingVisits.length === 0) ? (
                                <div className="p-6 text-center text-slate-400 text-xs">No upcoming company visits scheduled.</div>
                            ) : (
                                <table className="w-full text-xs text-left">
                                    <thead className="text-[10px] text-slate-500 uppercase bg-slate-50/80 border-b border-slate-200 font-bold">
                                        <tr>
                                            <th className="px-4 py-2.5">Company</th>
                                            <th className="px-4 py-2.5">Date</th>
                                            <th className="px-4 py-2.5">Venue</th>
                                            <th className="px-4 py-2.5">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {stats.upcomingVisits.map(v => (
                                            <tr key={v._id} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-2.5 font-semibold text-slate-800">{v.company?.name || '—'}</td>
                                                <td className="px-4 py-2.5 text-slate-600">{formatDate(v.visitDate)}</td>
                                                <td className="px-4 py-2.5 text-slate-600">{v.venue || '—'}</td>
                                                <td className="px-4 py-2.5"><StatusPill status={v.status} /></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>

                    {/* SECTION 7: Recent Applications Ledger */}
                    <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
                            <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                                Recent Student Applications Ledger
                            </span>
                            <span className="text-[11px] text-slate-400 font-medium">Real-time submissions</span>
                        </div>

                        {(!stats.recentApplications || stats.recentApplications.length === 0) ? (
                            <div className="px-4 py-8 text-center text-slate-400 text-xs">
                                No applications logged for this selection.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs text-left">
                                    <thead className="text-[11px] text-slate-500 uppercase bg-slate-50/80 border-b border-slate-200 font-bold">
                                        <tr>
                                            <th className="px-4 py-3">Applicant Student</th>
                                            <th className="px-4 py-3">Enrollment No.</th>
                                            <th className="px-4 py-3">Company</th>
                                            <th className="px-4 py-3">Opportunity Type</th>
                                            <th className="px-4 py-3">Applied Date</th>
                                            <th className="px-4 py-3 text-right">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {stats.recentApplications.map(app => (
                                            <tr key={app._id} className="hover:bg-slate-50/70 transition-colors">
                                                <td className="px-4 py-3">
                                                    <div className="font-semibold text-slate-800">{app.student?.name || 'Student'}</div>
                                                    <div className="text-[11px] text-slate-400">{app.student?.department || ''}</div>
                                                </td>
                                                <td className="px-4 py-3 font-mono text-slate-600">{app.student?.enrollmentNo || '—'}</td>
                                                <td className="px-4 py-3 font-medium text-slate-700">{app.company?.name || '—'}</td>
                                                <td className="px-4 py-3">
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 uppercase">
                                                        {app.postingType || 'recruitment'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-slate-600">{formatDate(app.createdAt || app.appliedAt)}</td>
                                                <td className="px-4 py-3 text-right">
                                                    <StatusPill status={app.status} />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default PlacementStatistics;