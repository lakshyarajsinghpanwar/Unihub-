import { useState, useEffect, useCallback, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaUsers, FaBed, FaBuilding, FaClock, FaFileAlt, FaBullhorn,
    FaCalendarAlt, FaSync, FaCheckCircle, FaExclamationTriangle,
    FaFilter, FaArrowRight, FaChartBar, FaUserCheck, FaUserTimes,
    FaDoorOpen, FaLayerGroup, FaCheck, FaTimes
} from 'react-icons/fa';

import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';

const API = `${API_BASE_URL}`;

const FILTERABLE_TABS = ['leave', 'documents', 'circulars', 'meetings'];
const DEPT_FILTER_TABS = ['leave', 'documents'];

const SECTIONS = [
    { id: 'staff', label: 'Staff', icon: FaUsers, path: '/staff/staff-mgmt' },
    { id: 'hostel', label: 'Hostel', icon: FaBed, path: '/staff/hostel-allocation' },
    { id: 'facilities', label: 'Campus Facilities', icon: FaBuilding, path: '/staff/campus-facilities' },
    { id: 'leave', label: 'Leave', icon: FaClock, path: '/staff/leave' },
    { id: 'documents', label: 'Documents', icon: FaFileAlt, path: '/staff/verification' },
    { id: 'circulars', label: 'Circulars & Notices', icon: FaBullhorn, path: '/staff/notices' },
    { id: 'meetings', label: 'Meetings', icon: FaCalendarAlt, path: '/staff/meetings' }
];

const AdminReports = () => {
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeSection, setActiveSection] = useState('staff');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [department, setDepartment] = useState('');

    const buildParams = useCallback(() => {
        const params = new URLSearchParams();
        if (from) params.set('from', from);
        if (to) params.set('to', to);
        if (department) params.set('department', department);
        return params.toString();
    }, [from, to, department]);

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
            const qs = buildParams();
            const res = await axios.get(`${API}/api/admin-officer/reports/full${qs ? `?${qs}` : ''}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setReport(res.data);
        } catch (e) {
            setError(e.response?.data?.message || e.message || 'Failed to load reports');
            setReport(null);
        } finally {
            setLoading(false);
        }
    }, [buildParams]);

    useEffect(() => {
        fetchReport();
    }, [fetchReport]);

    const showFilters = FILTERABLE_TABS.includes(activeSection);
    const showDeptFilter = DEPT_FILTER_TABS.includes(activeSection);
    const hasFilters = Boolean(from || to || department);

    const clearFilters = () => {
        setFrom('');
        setTo('');
        setDepartment('');
    };

    const maxVal = (obj) => Math.max(1, ...Object.values(obj || {}));

    // Computed / derived datasets
    const teachingStatus = report?.staff?.teaching?.byStatus || {};
    const nonTeachingStatus = report?.staff?.nonTeaching?.byStatus || {};
    const activeStaff = (teachingStatus.Active || 0) + (nonTeachingStatus.Active || 0);
    const inactiveStaff = Math.max((report?.staff?.totalStaff || 0) - activeStaff, 0);

    const staffByDepartment = useMemo(() => {
        return mergeByKey(report?.staff?.teaching?.byDepartment, report?.staff?.nonTeaching?.byDepartment);
    }, [report]);

    const nonTeachingByPosition = report?.staff?.nonTeaching?.byPosition || {};
    const facultyByPosition = report?.staff?.teaching?.byPosition || {};

    const hostel = report?.hostel || {};
    const facilities = report?.facilities || {};
    const leave = report?.leave || {};
    const docs = report?.documents || {};
    const circulars = report?.circulars || {};
    const meetings = report?.meetings || {};

    const circularStatus = circulars.byStatus && Object.keys(circulars.byStatus).length > 0
        ? circulars.byStatus
        : null;

    if (error) {
        return (
            <div className="p-4 sm:p-6 max-w-7xl mx-auto min-h-screen bg-slate-50/50">
                <AdminPageHeader
                    category="ADMINISTRATIVE OFFICER"
                    title="Admin Reports"
                    description="Live aggregated view of administrative operations."
                />
                <div className="bg-white rounded-xl p-12 text-center border border-slate-200 shadow-sm mt-6">
                    <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-3">
                        <FaExclamationTriangle size={20} />
                    </div>
                    <h3 className="text-base font-bold text-slate-800">Could not load operational reports</h3>
                    <p className="text-slate-500 text-xs mt-1 max-w-md mx-auto">{error}</p>
                    <button
                        onClick={fetchReport}
                        className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
                    >
                        <FaSync /> Retry
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto min-h-screen bg-slate-50/50">
            {/* Standard ERP Header */}
            <AdminPageHeader
                category="ADMINISTRATIVE OFFICER"
                title="Admin Reports"
                description="Live aggregated view of staff strength, hostel occupancy, campus facilities, leave requests, document verification, circulars, and meetings."
                actions={
                    <button
                        type="button"
                        onClick={fetchReport}
                        disabled={loading}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50"
                    >
                        <FaSync className={loading ? 'animate-spin' : ''} />
                        <span>Refresh</span>
                    </button>
                }
            />

            {/* Global Aggregated KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                <AdminMetricCard
                    title="Total Staff"
                    value={report?.staff?.totalStaff ?? 0}
                    subtitle="Teaching + Staff"
                    icon={FaUsers}
                />
                <AdminMetricCard
                    title="Hostel Occupancy"
                    value={`${Number(hostel.occupancyRate) || 0}%`}
                    subtitle={`${hostel.occupiedBeds ?? 0} / ${hostel.activeBeds ?? 0} beds`}
                    icon={FaBed}
                    accentColor="text-blue-700"
                />
                <AdminMetricCard
                    title="Active Rooms"
                    value={facilities.activeRooms ?? 0}
                    subtitle="Facilities ready"
                    icon={FaBuilding}
                    accentColor="text-emerald-700"
                />
                <AdminMetricCard
                    title="Docs Awaiting"
                    value={docs.pending ?? 0}
                    subtitle="Pending queue"
                    icon={FaFileAlt}
                    accentColor="text-amber-700"
                />
                <AdminMetricCard
                    title="Circulars"
                    value={circulars.total ?? 0}
                    subtitle="Active notices"
                    icon={FaBullhorn}
                    accentColor="text-violet-700"
                />
                <AdminMetricCard
                    title="Upcoming Meetings"
                    value={meetings.upcoming ?? 0}
                    subtitle="Future sessions"
                    icon={FaCalendarAlt}
                    accentColor="text-sky-700"
                />
            </div>

            {/* Section Navigation Tabs */}
            <div className="bg-white rounded-xl border border-slate-200/80 p-1.5 shadow-sm flex gap-1 overflow-x-auto">
                {SECTIONS.map(s => {
                    const Icon = s.icon;
                    const isActive = activeSection === s.id;
                    return (
                        <button
                            key={s.id}
                            onClick={() => setActiveSection(s.id)}
                            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                                isActive
                                    ? 'bg-blue-600 text-white shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                            }`}
                        >
                            <Icon className={isActive ? 'text-white' : 'text-slate-400'} />
                            <span>{s.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Filter Toolbar (Tabs that support Date/Department Range) */}
            {showFilters && (
                <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-sm flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider mr-1">
                        <FaFilter className="text-blue-600 text-xs" />
                        <span>Filter Period</span>
                    </div>

                    <div className="flex items-center gap-2">
                        <label className="text-[11px] font-semibold text-slate-500">From:</label>
                        <input
                            type="date"
                            value={from}
                            onChange={(e) => setFrom(e.target.value)}
                            className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                    </div>

                    <div className="flex items-center gap-2">
                        <label className="text-[11px] font-semibold text-slate-500">To:</label>
                        <input
                            type="date"
                            value={to}
                            onChange={(e) => setTo(e.target.value)}
                            className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                    </div>

                    {showDeptFilter && (
                        <div className="flex items-center gap-2">
                            <label className="text-[11px] font-semibold text-slate-500">Dept:</label>
                            <input
                                type="text"
                                placeholder="e.g. Computer Science"
                                value={department}
                                onChange={(e) => setDepartment(e.target.value)}
                                className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 w-44"
                            />
                        </div>
                    )}

                    {hasFilters && (
                        <button
                            type="button"
                            onClick={clearFilters}
                            className="px-3 py-1 text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors ml-auto"
                        >
                            Reset Filters
                        </button>
                    )}
                </div>
            )}

            {/* Tab 1: Staff Report */}
            {activeSection === 'staff' && (
                <div className="space-y-5">
                    {/* Compact Summary Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        <SummaryTile label="Total Teaching" value={report?.staff?.totalTeaching ?? 0} color="text-blue-700" />
                        <SummaryTile label="Total Non-Teaching" value={report?.staff?.totalNonTeaching ?? 0} color="text-emerald-700" />
                        <SummaryTile label="Total Staff Strength" value={report?.staff?.totalStaff ?? 0} color="text-slate-800" />
                        <SummaryTile label="Active On Duty" value={activeStaff} color="text-emerald-700" />
                        <SummaryTile label="Inactive / On Leave" value={inactiveStaff} color="text-amber-700" />
                    </div>

                    {/* Balanced 2-Column Analytical Layout */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                        <div className="space-y-5">
                            <ReportCard
                                title="Department-wise Staff Strength"
                                subtitle="Distribution of faculty & administrative staff across departments"
                                actionLink="/staff/staff-mgmt"
                                actionText="Staff Directory"
                            >
                                <HorizontalBars
                                    data={staffByDepartment}
                                    maxVal={maxVal(staffByDepartment)}
                                    barColor="bg-blue-600"
                                    emptyText="No department staff records found."
                                />
                            </ReportCard>

                            <ReportCard
                                title="Staff Employment Status"
                                subtitle="Active vs Inactive or Leave status records"
                            >
                                <HorizontalBars
                                    data={mergeByKey(teachingStatus, nonTeachingStatus)}
                                    maxVal={maxVal(mergeByKey(teachingStatus, nonTeachingStatus))}
                                    barColor="bg-emerald-600"
                                    emptyText="No employment status data."
                                />
                            </ReportCard>
                        </div>

                        <div className="space-y-5">
                            <ReportCard
                                title="Non-Teaching Positions"
                                subtitle="Administrative and support roles"
                                actionLink="/staff/staff-mgmt"
                                actionText="Manage Staff"
                            >
                                <HorizontalBars
                                    data={nonTeachingByPosition}
                                    maxVal={maxVal(nonTeachingByPosition)}
                                    barColor="bg-indigo-600"
                                    emptyText="No non-teaching positions found."
                                />
                            </ReportCard>

                            <ReportCard
                                title="Faculty Positions"
                                subtitle="Teaching staff designations"
                            >
                                <HorizontalBars
                                    data={facultyByPosition}
                                    maxVal={maxVal(facultyByPosition)}
                                    barColor="bg-sky-600"
                                    emptyText="No faculty positions found."
                                />
                            </ReportCard>
                        </div>
                    </div>
                </div>
            )}

            {/* Tab 2: Hostel Report */}
            {activeSection === 'hostel' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                        <SummaryTile label="Hostels" value={hostel.hostels ?? 0} />
                        <SummaryTile label="Blocks" value={hostel.blocks ?? 0} />
                        <SummaryTile label="Floors" value={hostel.floors ?? 0} />
                        <SummaryTile label="Rooms" value={hostel.rooms ?? 0} />
                        <SummaryTile label="Total Beds" value={hostel.beds ?? 0} />
                        <SummaryTile label="Occupied" value={hostel.occupiedBeds ?? 0} color="text-blue-700" />
                        <SummaryTile label="Available" value={hostel.activeBeds ?? 0} color="text-emerald-700" />
                        <SummaryTile label="Occupancy %" value={`${Number(hostel.occupancyRate) || 0}%`} color="text-amber-700" />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                        <ReportCard
                            title="Bed Status Breakdown"
                            subtitle="Source: active allocations in database"
                            actionLink="/staff/hostel-allocation"
                            actionText="Manage Allocations"
                        >
                            <HorizontalBars
                                data={hostel.bedsByStatus || {}}
                                maxVal={maxVal(hostel.bedsByStatus)}
                                barColor="bg-emerald-600"
                                emptyText="No bed status records."
                            />
                            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                                <span className="font-semibold text-slate-500">Active Allocations</span>
                                <span className="font-bold text-slate-800">{hostel.activeAllocations ?? 0} students assigned</span>
                            </div>
                        </ReportCard>

                        <ReportCard
                            title="Hostel Infrastructure & Occupancy"
                            subtitle="Breakdown by individual hostel facility"
                            actionLink="/staff/hostel-infrastructure"
                            actionText="Hostel Infra"
                        >
                            {(hostel.byHostel || []).length === 0 ? (
                                <p className="text-xs text-slate-400 py-6 text-center">No hostels registered in the database.</p>
                            ) : (
                                <div className="space-y-2.5 max-h-96 overflow-y-auto">
                                    {hostel.byHostel.map(h => (
                                        <div key={h.code || h.name} className="p-3 bg-slate-50 rounded-lg border border-slate-200/70 text-xs">
                                            <div className="flex items-center justify-between mb-1.5">
                                                <span className="font-bold text-slate-800">{h.name}</span>
                                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white border border-slate-200 text-slate-600">{h.code}</span>
                                            </div>
                                            <div className="grid grid-cols-5 gap-2 text-center text-[11px] pt-1">
                                                <div><span className="text-slate-400 block text-[10px]">Blocks</span><span className="font-bold">{h.blocks}</span></div>
                                                <div><span className="text-slate-400 block text-[10px]">Floors</span><span className="font-bold">{h.floors}</span></div>
                                                <div><span className="text-slate-400 block text-[10px]">Rooms</span><span className="font-bold">{h.rooms}</span></div>
                                                <div><span className="text-slate-400 block text-[10px]">Beds</span><span className="font-bold">{h.beds}</span></div>
                                                <div><span className="text-slate-400 block text-[10px]">Occupied</span><span className="font-bold text-blue-700">{h.occupied}</span></div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </ReportCard>
                    </div>
                </div>
            )}

            {/* Tab 3: Campus Facilities Report */}
            {activeSection === 'facilities' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        <SummaryTile label="Total Buildings" value={facilities.buildings ?? 0} />
                        <SummaryTile label="Active Buildings" value={facilities.activeBuildings ?? 0} color="text-emerald-700" />
                        <SummaryTile label="Floors" value={facilities.floors ?? 0} />
                        <SummaryTile label="Total Rooms" value={facilities.rooms ?? 0} />
                        <SummaryTile label="Active Rooms" value={facilities.activeRooms ?? 0} color="text-blue-700" />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                        <ReportCard
                            title="Facility Rooms by Type"
                            subtitle={`${facilities.activeRooms ?? 0} active rooms categorized`}
                            actionLink="/staff/campus-facilities"
                            actionText="Facility Directory"
                        >
                            {(facilities.roomsByType || []).length === 0 ? (
                                <p className="text-xs text-slate-400 py-6 text-center">No facility rooms registered.</p>
                            ) : (
                                <div className="space-y-2 max-h-80 overflow-y-auto">
                                    {facilities.roomsByType.map(r => (
                                        <div key={r._id} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-200/70 text-xs">
                                            <div>
                                                <div className="font-bold text-slate-800">{String(r._id || 'Standard Room').replace(/_/g, ' ')}</div>
                                                <div className="text-[10px] text-slate-400">Total Seating Capacity: {r.totalCapacity ?? 0}</div>
                                            </div>
                                            <span className="px-2.5 py-1 bg-white border border-slate-200 rounded-md text-xs font-bold text-blue-700">
                                                {r.count} room{r.count > 1 ? 's' : ''}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </ReportCard>

                        <ReportCard
                            title="Campus Capacity Overview"
                            subtitle="Total seating and facility utilization metric"
                        >
                            <div className="p-6 text-center bg-slate-50 rounded-xl border border-slate-200/70">
                                <div className="text-4xl font-extrabold text-blue-600 mb-1">{facilities.totalActiveCapacity ?? 0}</div>
                                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Active Seats</div>
                                <p className="text-[11px] text-slate-400 mt-2 max-w-xs mx-auto">
                                    Combined seating capacity across active auditoriums, lecture halls, laboratories, and meeting rooms.
                                </p>
                            </div>
                        </ReportCard>
                    </div>
                </div>
            )}

            {/* Tab 4: Leave Report */}
            {activeSection === 'leave' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                        <SummaryTile label="Total Requests" value={leave.total ?? 0} />
                        <SummaryTile label="Pending" value={leave.pending ?? 0} color="text-amber-700" />
                        <SummaryTile label="Approved" value={leave.approved ?? 0} color="text-emerald-700" />
                        <SummaryTile label="Rejected" value={leave.rejected ?? 0} color="text-rose-700" />
                        <SummaryTile label="Cancelled" value={leave.cancelled ?? 0} color="text-slate-500" />
                        <SummaryTile label="Days Requested" value={leave.daysRequested ?? 0} color="text-blue-700" />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                        <ReportCard
                            title="Leave Status Distribution"
                            subtitle="Proportion of approved, pending, and rejected leaves"
                            actionLink="/staff/leave"
                            actionText="Review Leave"
                        >
                            {leave.total === 0 ? (
                                <p className="text-xs text-slate-400 py-6 text-center">No leave applications for this period.</p>
                            ) : (
                                <div className="space-y-3">
                                    <StatusBar label="Approved" count={leave.approved} total={leave.total} color="bg-emerald-600" />
                                    <StatusBar label="Pending" count={leave.pending} total={leave.total} color="bg-amber-500" />
                                    <StatusBar label="Rejected" count={leave.rejected} total={leave.total} color="bg-rose-600" />
                                    <StatusBar label="Cancelled" count={leave.cancelled} total={leave.total} color="bg-slate-400" />
                                </div>
                            )}
                        </ReportCard>

                        <div className="space-y-5">
                            <ReportCard
                                title="Leave by Type"
                                subtitle="Casual, medical, duty, earned leaves"
                            >
                                <HorizontalBars
                                    data={leave.byType || {}}
                                    maxVal={maxVal(leave.byType)}
                                    barColor="bg-blue-600"
                                    emptyText="No leave records for the selected period."
                                />
                            </ReportCard>

                            <ReportCard
                                title="Leave by Department"
                                subtitle="Departmental request volumes"
                            >
                                <HorizontalBars
                                    data={leave.byDepartment || {}}
                                    maxVal={maxVal(leave.byDepartment)}
                                    barColor="bg-indigo-600"
                                    emptyText="No departmental data for the selected period."
                                />
                            </ReportCard>
                        </div>
                    </div>
                </div>
            )}

            {/* Tab 5: Documents Report */}
            {activeSection === 'documents' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        <SummaryTile label="Total Documents" value={docs.total ?? 0} />
                        <SummaryTile label="Pending Queue" value={docs.pending ?? 0} color="text-blue-700" />
                        <SummaryTile label="Verified" value={docs.verified ?? 0} color="text-emerald-700" />
                        <SummaryTile label="Correction Required" value={docs.correctionRequired ?? 0} color="text-amber-700" />
                        <SummaryTile label="Rejected" value={docs.rejected ?? 0} color="text-rose-700" />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                        <ReportCard
                            title="Verification Workflow Status"
                            subtitle="Current state of certificates and credentials in queue"
                            actionLink="/staff/verification"
                            actionText="Document Queue"
                        >
                            {docs.total === 0 ? (
                                <p className="text-xs text-slate-400 py-6 text-center">No documents in the system for this period.</p>
                            ) : (
                                <div className="space-y-3">
                                    <StatusBar label="Verified" count={docs.verified} total={docs.total} color="bg-emerald-600" />
                                    <StatusBar label="Pending Verification" count={docs.pending} total={docs.total} color="bg-blue-600" />
                                    <StatusBar label="Correction Required" count={docs.correctionRequired} total={docs.total} color="bg-amber-500" />
                                    <StatusBar label="Rejected" count={docs.rejected} total={docs.total} color="bg-rose-600" />
                                </div>
                            )}
                        </ReportCard>

                        <div className="space-y-5">
                            <ReportCard
                                title="By Document Type"
                                subtitle="Certificates, identity proofs, marksheets"
                            >
                                <HorizontalBars
                                    data={docs.byType || {}}
                                    maxVal={maxVal(docs.byType)}
                                    barColor="bg-sky-600"
                                    emptyText="No document records found."
                                />
                            </ReportCard>

                            <ReportCard
                                title="By Submission Source"
                                subtitle="Direct AO registration vs student self-upload"
                            >
                                <HorizontalBars
                                    data={docs.bySource || {}}
                                    maxVal={maxVal(docs.bySource)}
                                    barColor="bg-emerald-600"
                                    emptyText="No source information available."
                                />
                            </ReportCard>
                        </div>
                    </div>
                </div>
            )}

            {/* Tab 6: Circulars Report */}
            {activeSection === 'circulars' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        <SummaryTile label="Total Circulars" value={circulars.total ?? 0} />
                        <SummaryTile label="Published" value={circularStatus?.Published ?? 0} color="text-emerald-700" />
                        <SummaryTile label="Draft" value={circularStatus?.Draft ?? 0} color="text-slate-600" />
                        <SummaryTile label="Expired" value={circularStatus?.Expired ?? 0} color="text-amber-700" />
                        <SummaryTile label="Archived" value={circularStatus?.Archived ?? 0} color="text-slate-400" />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                        <ReportCard
                            title="Circulars Lifecycle Distribution"
                            subtitle="Current status breakdown across institutional circulars"
                            actionLink="/staff/notices"
                            actionText="Manage Notices"
                        >
                            {circulars.total === 0 ? (
                                <p className="text-xs text-slate-400 py-6 text-center">No circulars recorded in this range.</p>
                            ) : (
                                <div className="space-y-3">
                                    <StatusBar label="Published" count={circularStatus?.Published || 0} total={circulars.total} color="bg-emerald-600" />
                                    <StatusBar label="Draft" count={circularStatus?.Draft || 0} total={circulars.total} color="bg-slate-500" />
                                    <StatusBar label="Expired" count={circularStatus?.Expired || 0} total={circulars.total} color="bg-amber-500" />
                                    <StatusBar label="Archived" count={circularStatus?.Archived || 0} total={circulars.total} color="bg-slate-400" />
                                </div>
                            )}
                        </ReportCard>

                        <ReportCard
                            title="Notices Operational Summary"
                            subtitle="Broadcast statistics"
                        >
                            <div className="p-6 text-center bg-slate-50 rounded-xl border border-slate-200/70">
                                <div className="text-4xl font-extrabold text-blue-600 mb-1">{circulars.total ?? 0}</div>
                                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Notices & Memos</div>
                                <p className="text-[11px] text-slate-400 mt-2 max-w-xs mx-auto">
                                    All announcements, circulars, and departmental memos published to students and faculty.
                                </p>
                            </div>
                        </ReportCard>
                    </div>
                </div>
            )}

            {/* Tab 7: Meetings Report */}
            {activeSection === 'meetings' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        <SummaryTile label="Total Meetings" value={meetings.total ?? 0} />
                        <SummaryTile label="Upcoming" value={meetings.upcoming ?? 0} color="text-blue-700" />
                        <SummaryTile label="Scheduled" value={meetings.scheduled ?? 0} color="text-sky-700" />
                        <SummaryTile label="Completed" value={meetings.completed ?? 0} color="text-emerald-700" />
                        <SummaryTile label="Cancelled" value={meetings.cancelled ?? 0} color="text-rose-700" />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                        <ReportCard
                            title="Meeting Status Distribution"
                            subtitle="Scheduled, completed, and cancelled council sessions"
                            actionLink="/staff/meetings"
                            actionText="Meeting Schedule"
                        >
                            {meetings.total === 0 ? (
                                <p className="text-xs text-slate-400 py-6 text-center">No meetings scheduled for this period.</p>
                            ) : (
                                <div className="space-y-3">
                                    <StatusBar label="Scheduled" count={meetings.scheduled} total={meetings.total} color="bg-sky-600" />
                                    <StatusBar label="Completed" count={meetings.completed} total={meetings.total} color="bg-emerald-600" />
                                    <StatusBar label="Cancelled" count={meetings.cancelled} total={meetings.total} color="bg-rose-600" />
                                    <StatusBar label="Rescheduled" count={meetings.rescheduled || 0} total={meetings.total} color="bg-amber-500" />
                                </div>
                            )}
                        </ReportCard>

                        <ReportCard
                            title="Meetings by Month"
                            subtitle="Frequency of recorded meetings"
                        >
                            <HorizontalBars
                                data={meetings.byMonth || {}}
                                maxVal={maxVal(meetings.byMonth)}
                                barColor="bg-blue-600"
                                emptyText="No meeting history for this period."
                            />
                        </ReportCard>
                    </div>
                </div>
            )}
        </div>
    );
};

const mergeByKey = (a = {}, b = {}) => {
    const merged = { ...a };
    Object.entries(b || {}).forEach(([k, v]) => {
        merged[k] = (merged[k] || 0) + v;
    });
    return merged;
};

const SummaryTile = ({ label, value, color = 'text-slate-800' }) => (
    <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-sm text-center">
        <div className={`text-xl font-black ${color}`}>{value}</div>
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">{label}</div>
    </div>
);

const ReportCard = ({ title, subtitle, actionLink, actionText, children }) => (
    <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200/80 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">{title}</h3>
                {subtitle && <p className="text-[11px] text-slate-400 font-medium mt-0.5">{subtitle}</p>}
            </div>
            {actionLink && (
                <Link
                    to={actionLink}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 hover:underline shrink-0"
                >
                    <span>{actionText || 'Open'}</span>
                    <FaArrowRight className="text-[9px]" />
                </Link>
            )}
        </div>
        <div>{children}</div>
    </div>
);

const StatusBar = ({ label, count = 0, total = 0, color = 'bg-blue-600' }) => {
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return (
        <div>
            <div className="flex items-center justify-between text-xs font-semibold mb-1">
                <span className="text-slate-700">{label}</span>
                <span className="text-slate-800">{count} <span className="text-[11px] text-slate-400 font-normal">({pct}%)</span></span>
            </div>
            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
            </div>
        </div>
    );
};

const HorizontalBars = ({ data = {}, maxVal = 1, barColor = 'bg-blue-600', emptyText = 'No data available.' }) => {
    const entries = Object.entries(data);
    if (entries.length === 0) {
        return <p className="text-xs text-slate-400 py-4 text-center">{emptyText}</p>;
    }

    return (
        <div className="space-y-2.5">
            {entries.map(([key, val]) => {
                const pct = Math.max(4, Math.round((val / maxVal) * 100));
                return (
                    <div key={key}>
                        <div className="flex items-center justify-between text-xs font-semibold mb-1">
                            <span className="text-slate-700 truncate pr-2">{key}</span>
                            <span className="text-slate-800 font-bold">{val}</span>
                        </div>
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                            <div className={`h-full ${barColor} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default AdminReports;