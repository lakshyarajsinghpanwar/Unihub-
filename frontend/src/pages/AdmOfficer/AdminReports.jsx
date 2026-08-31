import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaUsers, FaBed, FaBuilding, FaClock, FaFileAlt, FaBullhorn, FaCalendarAlt,
    FaSync, FaCheckCircle, FaExclamationTriangle, FaFilter
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const FILTERABLE_TABS = ['leave', 'documents', 'circulars', 'meetings'];
const DEPT_FILTER_TABS = ['leave', 'documents'];

const AdminReports = () => {
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeSection, setActiveSection] = useState('staff');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [department, setDepartment] = useState('');

    const buildParams = () => {
        const params = new URLSearchParams();
        if (from) params.set('from', from);
        if (to) params.set('to', to);
        if (department) params.set('department', department);
        return params.toString();
    };

    // NOTE: the token is read from localStorage inside the call and the callback
    // only depends on primitive filter values. This guarantees the effect runs
    // exactly once per filter change (never an endless re-fetch loop).
    const fetchReport = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                setError('Not authenticated. Please log in again.');
                setLoading(false);
                return;
            }
            const res = await axios.get(`${API}/api/admin-officer/reports/full${buildParams() ? `?${buildParams()}` : ''}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setReport(res.data);
        } catch (e) {
            setError(e.response?.data?.message || e.message || 'Failed to load reports');
            setReport(null);
        } finally {
            setLoading(false);
        }
    }, [from, to, department]);

    useEffect(() => { fetchReport(); }, [fetchReport]);

    const showFilters = FILTERABLE_TABS.includes(activeSection);
    const showDeptFilter = DEPT_FILTER_TABS.includes(activeSection);
    const hasFilters = from || to || department;

    const clearFilters = () => { setFrom(''); setTo(''); setDepartment(''); };

    if (error) {
        return (
            <div className="p-6">
                <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm">
                    <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4">
                        <FaExclamationTriangle size={28} />
                    </div>
                    <h3 className="text-lg font-black text-gray-800">Could not load reports</h3>
                    <p className="text-gray-500 text-sm mt-1 max-w-md mx-auto">{error}</p>
                    <button
                        onClick={fetchReport}
                        className="inline-flex items-center gap-2 mt-5 px-6 py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-2xl text-sm font-black shadow-lg transition-all"
                    >
                        <FaSync /> Retry
                    </button>
                </div>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="p-6">
                <div className="flex justify-center items-center py-32">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-amber-600 border-t-transparent"></div>
                </div>
            </div>
        );
    }

    const maxVal = (obj) => Math.max(1, ...Object.values(obj || {}));

    // ── Derived, never hard-coded, values from the full aggregated report ──
    const teachingStatus = report?.staff?.teaching?.byStatus || {};
    const nonTeachingStatus = report?.staff?.nonTeaching?.byStatus || {};
    const activeStaff = (teachingStatus.Active || 0) + (nonTeachingStatus.Active || 0);
    const inactiveStaff = Math.max((report?.staff?.totalStaff || 0) - activeStaff, 0);

    const staffByDepartment = mergeByKey(report?.staff?.teaching?.byDepartment, report?.staff?.nonTeaching?.byDepartment);
    const nonTeachingByPosition = report?.staff?.nonTeaching?.byPosition || {};

    const hostel = report?.hostel || {};
    const facilities = report?.facilities || {};
    const leave = report?.leave || {};
    const docs = report?.documents || {};
    const circulars = report?.circulars || {};
    const meetings = report?.meetings || {};

    const circularStatus = circulars.byStatus && Object.keys(circulars.byStatus).length > 0
        ? circulars.byStatus
        : null;
    const circularBadges = [
        { key: 'Draft', color: 'bg-gray-100 text-gray-600' },
        { key: 'Published', color: 'bg-emerald-50 text-emerald-700' },
        { key: 'Expired', color: 'bg-amber-50 text-amber-700' },
        { key: 'Archived', color: 'bg-violet-50 text-violet-700' }
    ];

    const sections = [
        { id: 'staff', label: 'Staff', icon: <FaUsers /> },
        { id: 'hostel', label: 'Hostel', icon: <FaBed /> },
        { id: 'facilities', label: 'Campus Facilities', icon: <FaBuilding /> },
        { id: 'leave', label: 'Leave', icon: <FaClock /> },
        { id: 'documents', label: 'Documents', icon: <FaFileAlt /> },
        { id: 'circulars', label: 'Circulars & Notices', icon: <FaBullhorn /> },
        { id: 'meetings', label: 'Meetings', icon: <FaCalendarAlt /> }
    ];

    return (
        <div className="p-6 space-y-6">
            <div className="bg-gradient-to-r from-amber-600 via-yellow-600 to-orange-700 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-amber-200">Administrative Officer</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Admin Reports</h1>
                        <p className="text-amber-100 text-sm mt-1">Live aggregated view of staff, hostel, campus facilities, leave, document verification, circulars, and meetings.</p>
                    </div>
                    <button onClick={fetchReport} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl text-sm font-bold transition-all">
                        <FaSync /> Refresh
                    </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mt-6 pt-6 border-t border-white/10">
                    <KPI icon={<FaUsers />} label="Total Staff" value={report?.staff?.totalStaff ?? 0} />
                    <KPI icon={<FaBed />} label="Hostel Occupancy" value={`${Number(hostel.occupancyRate) || 0}%`} />
                    <KPI icon={<FaBuilding />} label="Active Facility Rooms" value={facilities.activeRooms ?? 0} />
                    <KPI icon={<FaFileAlt />} label="Docs Awaiting" value={docs.pending ?? 0} />
                    <KPI icon={<FaBullhorn />} label="Circulars" value={circulars.total ?? 0} />
                    <KPI icon={<FaCalendarAlt />} label="Upcoming Meetings" value={meetings.upcoming ?? 0} />
                </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-2 flex gap-1 overflow-x-auto">
                {sections.map(s => (
                    <button key={s.id} onClick={() => setActiveSection(s.id)} className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${activeSection === s.id ? 'bg-amber-600 text-white shadow-md shadow-amber-500/20' : 'text-gray-600 hover:bg-gray-100'}`}>
                        {s.icon} {s.label}
                    </button>
                ))}
            </div>

            {showFilters && (
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex flex-wrap items-end gap-3">
                    <div className="flex items-center gap-2 mr-1 text-xs font-black uppercase text-gray-400">
                        <FaFilter className="text-amber-600" /> Filters
                    </div>
                    <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">From</label>
                        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:border-amber-400 outline-none" />
                    </div>
                    <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">To</label>
                        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:border-amber-400 outline-none" />
                    </div>
                    {showDeptFilter && (
                        <div>
                            <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">Department</label>
                            <input type="text" value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="e.g. Administration" className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:border-amber-400 outline-none w-48" />
                        </div>
                    )}
                    {hasFilters && (
                        <button onClick={clearFilters} className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl text-xs font-bold transition-all">Clear</button>
                    )}
                </div>
            )}

            {activeSection === 'staff' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Panel title="Staff Overview" subtitle="Teaching + Non-Teaching (real user records)">
                        <div className="grid grid-cols-3 gap-3 mb-4">
                            <CountTile label="Total Teaching" value={report?.staff?.totalTeaching ?? 0} color="text-blue-600" />
                            <CountTile label="Total Non-Teaching" value={report?.staff?.totalNonTeaching ?? 0} color="text-green-600" />
                            <CountTile label="Total Staff" value={report?.staff?.totalStaff ?? 0} color="text-amber-600" />
                        </div>
                        <div className="grid grid-cols-2 gap-3 mb-4">
                            <CountTile label="Active" value={activeStaff} color="text-emerald-600" />
                            <CountTile label="Inactive / On Leave" value={inactiveStaff} color="text-rose-600" />
                        </div>
                        <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-400 mb-3">By Employment Status</h4>
                        <Bars data={mergeByKey(teachingStatus, nonTeachingStatus)} maxVal={maxVal(mergeByKey(teachingStatus, nonTeachingStatus))} color="bg-amber-500" emptyText="No staff employment records found." />
                    </Panel>
                    <div className="space-y-6">
                        <Panel title="Department-wise Staff Strength">
                            <Bars data={staffByDepartment} maxVal={maxVal(staffByDepartment)} color="bg-blue-500" emptyText="No department data available." />
                        </Panel>
                        <Panel title="Non-Teaching Staff by Position">
                            <Bars data={nonTeachingByPosition} maxVal={maxVal(nonTeachingByPosition)} color="bg-green-500" emptyText="No non-teaching staff records found." />
                        </Panel>
                    </div>
                </div>
            )}

            {activeSection === 'hostel' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                        <StatCard label="Total Hostels" value={hostel.hostels ?? 0} />
                        <StatCard label="Total Blocks" value={hostel.blocks ?? 0} />
                        <StatCard label="Total Floors" value={hostel.floors ?? 0} />
                        <StatCard label="Total Rooms" value={hostel.rooms ?? 0} />
                        <StatCard label="Total Beds" value={hostel.beds ?? 0} />
                        <StatCard label="Occupied Beds" value={hostel.occupiedBeds ?? 0} />
                        <StatCard label="Available Beds" value={hostel.activeBeds ?? 0} />
                        <StatCard label="Occupancy Rate" value={`${Number(hostel.occupancyRate) || 0}%`} />
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <Panel title="Bed Occupancy (Source: active hostel allocations)">
                            <Bars data={hostel.bedsByStatus || {}} maxVal={maxVal(hostel.bedsByStatus)} color="bg-emerald-500" emptyText="No bed status data available." />
                            <div className="mt-4 pt-4 border-t border-gray-100 flex justify-between">
                                <span className="text-xs font-bold text-gray-400">Active Allocations</span>
                                <span className="text-lg font-black text-gray-800">{hostel.activeAllocations ?? 0}</span>
                            </div>
                        </Panel>
                        <Panel title="Hostel-wise Breakdown">
                            {(hostel.byHostel || []).length === 0 ? (
                                <EmptyBox text="No hostels found in the database." />
                            ) : (
                                <div className="space-y-3">
                                    {hostel.byHostel.map(h => (
                                        <div key={h.code || h.name} className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                                            <div className="flex items-center justify-between mb-2">
                                                <p className="font-black text-gray-800 text-sm">{h.name}</p>
                                                <span className="text-xs font-black text-gray-500">{h.code}</span>
                                            </div>
                                            <div className="grid grid-cols-5 gap-2 text-center">
                                                <MiniStat label="Blocks" value={h.blocks} />
                                                <MiniStat label="Floors" value={h.floors} />
                                                <MiniStat label="Rooms" value={h.rooms} />
                                                <MiniStat label="Beds" value={h.beds} />
                                                <MiniStat label="Occupied" value={h.occupied} />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Panel>
                    </div>
                </div>
            )}

            {activeSection === 'facilities' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                        <StatCard label="Buildings" value={facilities.buildings ?? 0} />
                        <StatCard label="Active Buildings" value={facilities.activeBuildings ?? 0} />
                        <StatCard label="Floors" value={facilities.floors ?? 0} />
                        <StatCard label="Rooms" value={facilities.rooms ?? 0} />
                        <StatCard label="Active Rooms" value={facilities.activeRooms ?? 0} />
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <Panel title={`Facility Rooms by Type (Total: ${facilities.activeRooms ?? 0} active)`}>
                            {(facilities.roomsByType || []).length === 0 ? (
                                <EmptyBox text="No facility rooms found in the database." />
                            ) : (
                                <div className="space-y-3">
                                    {facilities.roomsByType.map(r => (
                                        <div key={r._id} className="flex items-center justify-between bg-gray-50 rounded-2xl p-4 border border-gray-100">
                                            <div>
                                                <p className="font-black text-gray-800 text-sm">{String(r._id || 'Unlabelled').replace(/_/g, ' ')}</p>
                                                <p className="text-[10px] text-gray-400 font-bold mt-0.5">Capacity across rooms: {r.totalCapacity ?? 0}</p>
                                            </div>
                                            <span className="px-3 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-full text-xs font-black">{r.count} room{r.count > 1 ? 's' : ''}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Panel>
                        <Panel title="Total Active Capacity">
                            <div className="text-center py-10">
                                <p className="text-6xl font-black text-amber-600">{facilities.totalActiveCapacity ?? 0}</p>
                                <p className="text-xs font-bold text-gray-400 mt-2">combined seats of all active campus facility rooms</p>
                            </div>
                        </Panel>
                    </div>
                </div>
            )}

            {activeSection === 'leave' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Panel title="Leave Status Distribution">
                        {leave.total === 0 ? (
                            <EmptyBox text="No leave applications found for the selected period." />
                        ) : (
                            <>
                                <BreakdownBar label="Pending" value={leave.pending} total={leave.total} color="bg-amber-500" />
                                <BreakdownBar label="Approved" value={leave.approved} total={leave.total} color="bg-emerald-500" />
                                <BreakdownBar label="Rejected" value={leave.rejected} total={leave.total} color="bg-rose-500" />
                                <BreakdownBar label="Cancelled" value={leave.cancelled} total={leave.total} color="bg-gray-400" />
                                <div className="mt-5 pt-4 border-t border-gray-100 flex justify-between">
                                    <span className="text-xs font-bold text-gray-400">Total Requests</span>
                                    <span className="text-lg font-black text-gray-800">{leave.total}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-xs font-bold text-gray-400">Total Days Requested</span>
                                    <span className="text-lg font-black text-gray-800">{leave.daysRequested ?? 0}</span>
                                </div>
                            </>
                        )}
                    </Panel>
                    <div className="space-y-6">
                        <Panel title="By Leave Type">
                            <Bars data={leave.byType || {}} maxVal={maxVal(leave.byType)} color="bg-blue-500" emptyText="No leave records for the selected period." />
                        </Panel>
                        <Panel title="By Department">
                            <Bars data={leave.byDepartment || {}} maxVal={maxVal(leave.byDepartment)} color="bg-green-500" emptyText="No department data for the selected period." />
                        </Panel>
                    </div>
                </div>
            )}

            {activeSection === 'documents' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Panel title="Document Verification Workflow">
                        {docs.total === 0 ? (
                            <EmptyBox text="No documents found for the selected period." />
                        ) : (
                            <>
                                <BreakdownBar label="Pending Queue" value={docs.pending} total={docs.total} color="bg-amber-500" />
                                <BreakdownBar label="Verified" value={docs.verified} total={docs.total} color="bg-emerald-500" />
                                <BreakdownBar label="Correction Required" value={docs.correctionRequired} total={docs.total} color="bg-orange-500" />
                                <BreakdownBar label="Rejected" value={docs.rejected} total={docs.total} color="bg-rose-500" />
                            </>
                        )}
                    </Panel>
                    <div className="space-y-6">
                        <Panel title="By Document Type">
                            <Bars data={docs.byType || {}} maxVal={maxVal(docs.byType)} color="bg-blue-500" emptyText="No document records for the selected period." />
                        </Panel>
                        <Panel title="By Submission Source">
                            <Bars data={docs.bySource || {}} maxVal={maxVal(docs.bySource)} color="bg-green-500" emptyText="No source data for the selected period." />
                            <div className="mt-4 pt-4 border-t border-gray-100 flex items-center gap-2 text-xs text-gray-500">
                                <FaCheckCircle className="text-emerald-500" /> Sources: AO registration vs student self-submission.
                            </div>
                        </Panel>
                    </div>
                </div>
            )}

            {activeSection === 'circulars' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Panel title="Circulars & Notices by Lifecycle Status">
                        {circularStatus ? (
                            <div className="space-y-3">
                                {circularBadges.map(b => {
                                    const count = circularStatus[b.key] || 0;
                                    return (
                                        <div key={b.key} className="flex items-center justify-between bg-gray-50 rounded-2xl p-4 border border-gray-100">
                                            <span className={`px-3 py-1.5 rounded-full text-xs font-black border ${b.color}`}>{b.key}</span>
                                            <span className="text-2xl font-black text-gray-800">{count}</span>
                                        </div>
                                    );
                                })}
                                {(circularStatus.Draft !== undefined || circularStatus.Published !== undefined) && (
                                    <p className="text-[10px] text-gray-400 font-bold mt-2">Statuses computed from actual circular database records.</p>
                                )}
                            </div>
                        ) : (
                            <EmptyBox text="No circulars found for the selected period." />
                        )}
                    </Panel>
                    <Panel title="Total Circulars">
                        <div className="text-center py-10">
                            <p className="text-6xl font-black text-amber-600">{circulars.total ?? 0}</p>
                            <p className="text-xs font-bold text-gray-400 mt-2">circulars, notices, announcements &amp; memos</p>
                        </div>
                    </Panel>
                </div>
            )}

            {activeSection === 'meetings' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Panel title="Meeting Schedule by Status">
                        {meetings.total === 0 ? (
                            <EmptyBox text="No meetings found for the selected period." />
                        ) : (
                            <>
                                <BreakdownBar label="Scheduled" value={meetings.scheduled} total={meetings.total} color="bg-sky-500" />
                                <BreakdownBar label="Completed" value={meetings.completed} total={meetings.total} color="bg-emerald-500" />
                                <BreakdownBar label="Cancelled" value={meetings.cancelled} total={meetings.total} color="bg-rose-500" />
                                <BreakdownBar label="Rescheduled" value={meetings.rescheduled} total={meetings.total} color="bg-amber-500" />
                                <div className="mt-5 pt-4 border-t border-gray-100 flex justify-between">
                                    <span className="text-xs font-bold text-gray-400">Upcoming (scheduled, future date)</span>
                                    <span className="text-lg font-black text-sky-600">{meetings.upcoming ?? 0}</span>
                                </div>
                            </>
                        )}
                    </Panel>
                    <Panel title="Meetings by Month">
                        {(meetings.byMonth && Object.keys(meetings.byMonth).length > 0)
                            ? <Bars data={meetings.byMonth} maxVal={maxVal(meetings.byMonth)} color="bg-cyan-500" emptyText="No meetings for the selected period." />
                            : <EmptyBox text="No meeting history for the selected period." />}
                    </Panel>
                </div>
            )}
        </div>
    );
};

const mergeByKey = (a = {}, b = {}) => {
    const merged = { ...a };
    Object.entries(b || {}).forEach(([k, v]) => { merged[k] = (merged[k] || 0) + v; });
    return merged;
};

const KPI = ({ icon, label, value }) => (
    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
        <div className="text-amber-200 text-lg mb-1">{icon}</div>
        <p className="text-2xl font-black">{value}</p>
        <p className="text-[10px] font-bold uppercase tracking-wider text-amber-100 mt-0.5">{label}</p>
    </div>
);

const StatCard = ({ label, value }) => (
    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
        <p className="text-[10px] font-black uppercase tracking-wider text-gray-400">{label}</p>
        <p className="text-3xl font-black text-gray-800 mt-1">{value}</p>
    </div>
);

const CountTile = ({ label, value, color }) => (
    <div className="bg-gray-50 border border-gray-100 rounded-2xl p-3 text-center">
        <p className={`text-xl font-black ${color}`}>{value}</p>
        <p className="text-[9px] font-black uppercase tracking-wider text-gray-400 mt-0.5">{label}</p>
    </div>
);

const MiniStat = ({ label, value }) => (
    <div>
        <p className="text-sm font-black text-gray-800">{value ?? 0}</p>
        <p className="text-[9px] font-bold uppercase text-gray-400">{label}</p>
    </div>
);

const Panel = ({ title, subtitle, children }) => (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <div className="mb-4">
            <h3 className="font-black text-gray-800 text-sm uppercase tracking-wider">{title}</h3>
            {subtitle && <p className="text-[11px] text-gray-400 font-semibold mt-0.5">{subtitle}</p>}
        </div>
        {children}
    </div>
);

const EmptyBox = ({ text }) => (
    <div className="py-10 text-center">
        <FaExclamationTriangle className="mx-auto text-gray-300 text-2xl mb-2" />
        <p className="text-sm text-gray-400 font-semibold">{text}</p>
    </div>
);

const BreakdownBar = ({ label, value, total, color }) => {
    const pct = total ? Math.round((value / total) * 100) : 0;
    return (
        <div className="mb-4">
            <div className="flex justify-between text-xs font-bold mb-1.5">
                <span className="text-gray-600">{label}</span>
                <span className="text-gray-800">{value} <span className="text-gray-400 font-semibold">({pct}%)</span></span>
            </div>
            <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }}></div>
            </div>
        </div>
    );
};

const Bars = ({ data, maxVal, color, emptyText = 'No data available.' }) => (
    <div className="space-y-3">
        {Object.keys(data || {}).length === 0 ? (
            <EmptyBox text={emptyText} />
        ) : (
            Object.entries(data).map(([key, val]) => (
                <div key={key}>
                    <div className="flex justify-between text-xs font-bold mb-1">
                        <span className="text-gray-600">{key}</span>
                        <span className="text-gray-800">{val}</span>
                    </div>
                    <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className={`h-full ${color} rounded-full`} style={{ width: `${Math.max(4, Math.round((val / maxVal) * 100))}%` }}></div>
                    </div>
                </div>
            ))
        )}
    </div>
);

export default AdminReports;