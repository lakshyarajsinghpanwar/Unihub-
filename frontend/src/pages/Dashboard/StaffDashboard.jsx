import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    FaBed, FaUtensils, FaTools, FaBell, FaExclamationCircle,
    FaShieldAlt, FaUserFriends, FaExchangeAlt, FaBroadcastTower,
    FaHardHat, FaBoxOpen, FaFileAlt, FaUserGraduate, FaClipboardCheck,
    FaCalendarAlt, FaTasks, FaCheckCircle, FaClock,
    FaBus, FaRoute, FaIdCard, FaExclamationTriangle,
    FaDoorOpen, FaSignInAlt, FaBuilding, FaUsers, FaUserCheck, FaUserSlash,
    FaDatabase, FaHistory, FaCogs, FaKey, FaServer
} from 'react-icons/fa';
import axios from 'axios';
import useAuth from '../../hooks/useAuth';
import useNotifications from '../../hooks/useNotifications';
import NotificationPanel from '../../components/Common/NotificationPanel';
import DashboardModuleGrid from '../../components/Dashboard/DashboardModuleGrid';

const StaffDashboard = () => {
    const { user } = useAuth();
    const notifHook = useNotifications('staff');
    const [securityStats, setSecurityStats] = useState(null);
    const [registrarStats, setRegistrarStats] = useState(null);
    const [transportStats, setTransportStats] = useState(null);
    const [hostelStats, setHostelStats] = useState(null);
    const [itStats, setItStats] = useState(null);
    const [loadingStats, setLoadingStats] = useState(false);

    const isSecurityOfficer = user?.staffPosition === 'Security Officer';
    const isRegistrar = user?.staffPosition === 'Registrar';
    const isTransportManager = user?.staffPosition === 'Transport Manager';
    const isHostelWarden = user?.staffPosition === 'Hostel Warden';
    const isITAdmin = user?.staffPosition === 'IT Administrator';

    useEffect(() => {
        const token = localStorage.getItem('token');
        const config = { headers: { Authorization: `Bearer ${token}` } };

        const fetchSecurityStats = async () => {
            if (!isSecurityOfficer) return;
            try {
                const res = await axios.get('http://localhost:5001/api/security/stats', config);
                setSecurityStats(res.data);
            } catch (error) {
                console.error('Failed to fetch security stats', error);
            }
        };

        const fetchRegistrarStats = async () => {
            if (!isRegistrar) return;
            setLoadingStats(true);
            try {
                const [docsRes, regsRes, studentsRes] = await Promise.all([
                    axios.get('http://localhost:5001/api/documents/registrar/queue', config).catch(() => ({ data: {} })),
                    axios.get('http://localhost:5001/api/registrar/registrations', config).catch(() => ({ data: {} })),
                    axios.get('http://localhost:5001/api/registrar/students?limit=1', config).catch(() => ({ data: [] }))
                ]);

                setRegistrarStats({
                    pendingDocs: docsRes.data?.counts?.pendingReview ?? 0,
                    approvedDocs: docsRes.data?.counts?.approved ?? 0,
                    overdueDocs: docsRes.data?.counts?.overdue ?? 0,
                    pendingRegs: regsRes.data?.counts?.pending ?? (regsRes.data?.pendingCount ?? 0),
                    approvedRegs: regsRes.data?.counts?.approved ?? 0,
                    totalEnrolled: Array.isArray(studentsRes.data) ? studentsRes.data.length : (studentsRes.data?.pagination?.total ?? 0)
                });
            } catch (error) {
                console.error('Failed to fetch registrar stats', error);
            } finally {
                setLoadingStats(false);
            }
        };

        const fetchTransportStats = async () => {
            if (!isTransportManager) return;
            setLoadingStats(true);
            try {
                const [sumRes, schRes, vehRes, drvRes] = await Promise.all([
                    axios.get('http://localhost:5001/api/transport/summary', config).catch(() => ({ data: null })),
                    axios.get('http://localhost:5001/api/transport/schedules', config).catch(() => ({ data: [] })),
                    axios.get('http://localhost:5001/api/transport/vehicles', config).catch(() => ({ data: [] })),
                    axios.get('http://localhost:5001/api/transport/drivers', config).catch(() => ({ data: [] }))
                ]);

                const summary = sumRes.data;
                const schedules = Array.isArray(schRes.data) ? schRes.data : [];
                const vehicles = Array.isArray(vehRes.data) ? vehRes.data : [];
                const drivers = Array.isArray(drvRes.data) ? drvRes.data : [];

                const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                const todayName = daysOfWeek[new Date().getDay()];
                const todayYMD = new Date().toISOString().slice(0, 10);

                const todayTripsList = schedules.filter(s => {
                    if (s.status !== 'Scheduled') return false;
                    if (s.date && String(s.date).slice(0, 10) === todayYMD) return true;
                    if (!s.date && s.day === todayName) return true;
                    return false;
                });

                // Generate real operational alerts
                const now = new Date();
                const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
                const alerts = [];

                // Driver licence checks
                drivers.forEach(d => {
                    if (d.licenseExpiry) {
                        const exp = new Date(d.licenseExpiry);
                        if (exp < now) {
                            alerts.push({
                                type: 'danger',
                                title: `Driver Licence Expired: ${d.name}`,
                                detail: `Licence ${d.licenseNumber || ''} expired on ${exp.toLocaleDateString('en-IN')}`,
                                link: '/staff/drivers'
                            });
                        } else if (exp <= in30Days) {
                            alerts.push({
                                type: 'warning',
                                title: `Licence Expiring Soon: ${d.name}`,
                                detail: `Expires on ${exp.toLocaleDateString('en-IN')}`,
                                link: '/staff/drivers'
                            });
                        }
                    }
                });

                // Vehicle doc checks
                vehicles.forEach(v => {
                    if (v.status === 'In Maintenance') {
                        alerts.push({
                            type: 'warning',
                            title: `Vehicle in Maintenance: ${v.registrationNumber}`,
                            detail: `${v.modelName || v.type} is undergoing service/repairs`,
                            link: '/staff/bus-maintenance'
                        });
                    }
                    ['insuranceExpiry', 'fitnessExpiry', 'permitExpiry'].forEach(field => {
                        if (v[field]) {
                            const exp = new Date(v[field]);
                            const label = field.replace('Expiry', '').toUpperCase();
                            if (exp < now) {
                                alerts.push({
                                    type: 'danger',
                                    title: `${label} Expired: ${v.registrationNumber}`,
                                    detail: `${label} expired on ${exp.toLocaleDateString('en-IN')}`,
                                    link: '/staff/vehicles'
                                });
                            } else if (exp <= in30Days) {
                                alerts.push({
                                    type: 'warning',
                                    title: `${label} Expiring: ${v.registrationNumber}`,
                                    detail: `Expires on ${exp.toLocaleDateString('en-IN')}`,
                                    link: '/staff/vehicles'
                                });
                            }
                        }
                    });
                });

                setTransportStats({
                    summary,
                    todayTrips: todayTripsList,
                    alerts
                });
            } catch (error) {
                console.error('Failed to fetch transport stats', error);
            } finally {
                setLoadingStats(false);
            }
        };

        const fetchHostelStats = async () => {
            if (!isHostelWarden) return;
            setLoadingStats(true);
            try {
                const [scopeRes, studentsRes, availRes, compRes, visRes, leaveRes] = await Promise.all([
                    axios.get('http://localhost:5001/api/hostel/scope', config).catch(() => ({ data: {} })),
                    axios.get('http://localhost:5001/api/hostel/students', config).catch(() => ({ data: { students: [], total: 0 } })),
                    axios.get('http://localhost:5001/api/hostel/availability', config).catch(() => ({ data: { totalBeds: 0, occupied: 0, available: 0, floors: [] } })),
                    axios.get('http://localhost:5001/api/hostel/complaints', config).catch(() => ({ data: [] })),
                    axios.get('http://localhost:5001/api/hostel/visitors', config).catch(() => ({ data: [] })),
                    axios.get('http://localhost:5001/api/hostel/leaves', config).catch(() => ({ data: [] }))
                ]);

                setHostelStats({
                    scope: scopeRes.data?.scope,
                    hostels: scopeRes.data?.hostels,
                    students: studentsRes.data?.students || [],
                    totalStudents: studentsRes.data?.total || studentsRes.data?.students?.length || 0,
                    availability: availRes.data || {},
                    complaints: Array.isArray(compRes.data) ? compRes.data : [],
                    visitors: Array.isArray(visRes.data) ? visRes.data : [],
                    leaves: Array.isArray(leaveRes.data) ? leaveRes.data : []
                });
            } catch (error) {
                console.error('Failed to fetch hostel stats', error);
            } finally {
                setLoadingStats(false);
            }
        };

        const fetchITStats = async () => {
            if (!isITAdmin) return;
            setLoadingStats(true);
            try {
                const res = await axios.get('http://localhost:5001/api/it-admin/stats', config);
                setItStats(res.data);
            } catch (error) {
                console.error('Failed to fetch IT admin stats', error);
            } finally {
                setLoadingStats(false);
            }
        };

        fetchSecurityStats();
        fetchRegistrarStats();
        fetchTransportStats();
        fetchHostelStats();
        fetchITStats();
    }, [isSecurityOfficer, isRegistrar, isTransportManager, isHostelWarden, isITAdmin]);

    return (
        <div className="space-y-6">
            {/* Compact Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-gray-200">
                <div>
                    <h1 className="text-xl font-bold text-gray-900 tracking-tight">
                        {user?.staffPosition || 'Staff'} Dashboard
                    </h1>
                    <p className="text-gray-500 text-xs mt-0.5">
                        Operational overview of {user?.staffPosition ? user.staffPosition.toLowerCase() : 'staff'} activities.
                    </p>
                </div>
                <div className="text-xs text-gray-500">
                    Staff Member: <span className="font-semibold text-gray-800">{user?.name || 'Staff User'}</span>
                </div>
            </div>

            {/* Registrar Operational Summary Strip */}
            {isRegistrar && registrarStats && (
                <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-xs">
                    <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-3">
                        Operational Summary
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        <Link to="/staff/document-verification" className="p-3 bg-blue-50/50 rounded-md border border-blue-100 hover:bg-blue-50 transition-colors">
                            <div className="text-[11px] font-medium text-blue-700">Pending Doc Verification</div>
                            <div className="text-xl font-bold text-blue-900 mt-1">{registrarStats.pendingDocs}</div>
                        </Link>
                        <Link to="/staff/document-verification" className="p-3 bg-emerald-50/50 rounded-md border border-emerald-100 hover:bg-emerald-50 transition-colors">
                            <div className="text-[11px] font-medium text-emerald-700">Verified Documents</div>
                            <div className="text-xl font-bold text-emerald-900 mt-1">{registrarStats.approvedDocs}</div>
                        </Link>
                        <Link to="/staff/approvals" className="p-3 bg-amber-50/50 rounded-md border border-amber-100 hover:bg-amber-50 transition-colors">
                            <div className="text-[11px] font-medium text-amber-700">Pending Registrations</div>
                            <div className="text-xl font-bold text-amber-900 mt-1">{registrarStats.pendingRegs}</div>
                        </Link>
                        <Link to="/staff/approvals" className="p-3 bg-teal-50/50 rounded-md border border-teal-100 hover:bg-teal-50 transition-colors">
                            <div className="text-[11px] font-medium text-teal-700">Approved Registrations</div>
                            <div className="text-xl font-bold text-teal-900 mt-1">{registrarStats.approvedRegs}</div>
                        </Link>
                        <Link to="/staff/students" className="p-3 bg-indigo-50/50 rounded-md border border-indigo-100 hover:bg-indigo-50 transition-colors">
                            <div className="text-[11px] font-medium text-indigo-700">Enrolled Students</div>
                            <div className="text-xl font-bold text-indigo-900 mt-1">{registrarStats.totalEnrolled}</div>
                        </Link>
                    </div>
                </div>
            )}

            {/* Security Officer Operational KPI Strip */}
            {isSecurityOfficer && securityStats && (
                <div className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        <Link to="/staff/incidents" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Open Incidents</span>
                                <span className="text-red-500 text-xs"><FaShieldAlt /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{securityStats.openIncidents || 0}</div>
                            <div className="text-[10px] text-red-600 font-medium">Require action</div>
                        </Link>

                        <Link to="/staff/visitor-mgmt" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Active Visitors</span>
                                <span className="text-blue-500 text-xs"><FaUserFriends /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{securityStats.activeVisitors || 0}</div>
                            <div className="text-[10px] text-blue-600 font-medium">On campus now</div>
                        </Link>

                        <Link to="/staff/gate-logs" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Today's Traffic</span>
                                <span className="text-indigo-500 text-xs"><FaExchangeAlt /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{securityStats.todayGateActivity || 0}</div>
                            <div className="text-[10px] text-indigo-600 font-medium">{securityStats.todayGateEntries || 0} In / {securityStats.todayGateExits || 0} Out</div>
                        </Link>

                        <Link to="/staff/alerts" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Active Alerts</span>
                                <span className="text-amber-500 text-xs"><FaBroadcastTower /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{securityStats.activeAlerts || 0}</div>
                            <div className="text-[10px] text-amber-600 font-medium">Broadcasted</div>
                        </Link>

                        <Link to="/staff/safety-reports" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Open Hazards</span>
                                <span className="text-yellow-600 text-xs"><FaHardHat /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{securityStats.openSafetyReports || 0}</div>
                            <div className="text-[10px] text-yellow-600 font-medium">Pending inspection</div>
                        </Link>

                        <Link to="/staff/lost-found" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Held In Custody</span>
                                <span className="text-teal-600 text-xs"><FaBoxOpen /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{securityStats.pendingLostFound || 0}</div>
                            <div className="text-[10px] text-teal-600 font-medium">Lost & Found items</div>
                        </Link>
                    </div>

                    {/* Security Command Center: Recent Incidents & Visitor Stream */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        {/* Recent Incidents Panel */}
                        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 overflow-hidden shadow-2xs">
                            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                                <div>
                                    <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide flex items-center gap-1.5">
                                        <FaShieldAlt className="text-red-500" /> Security Incidents Feed
                                    </h3>
                                    <p className="text-[11px] text-gray-500">Latest campus security occurrences and status</p>
                                </div>
                                <Link to="/staff/incidents" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
                                    All Incidents →
                                </Link>
                            </div>
                            <div className="divide-y divide-gray-100">
                                {!securityStats.recentIncidents || securityStats.recentIncidents.length === 0 ? (
                                    <div className="p-8 text-center text-gray-400 text-xs">
                                        No security incidents recorded.
                                    </div>
                                ) : (
                                    securityStats.recentIncidents.map(inc => {
                                        const isResolved = inc.status === 'Resolved' || inc.status === 'Closed';
                                        const isEscalated = inc.status === 'Escalated';
                                        return (
                                            <div key={inc._id} className="p-3 hover:bg-gray-50 transition-colors flex items-center justify-between text-xs gap-3">
                                                <div className="min-w-0 flex-1">
                                                    <div className="font-semibold text-gray-900 flex items-center gap-2">
                                                        <span className="font-mono text-[11px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100">
                                                            {inc.incidentNumber}
                                                        </span>
                                                        <span className="truncate">{inc.title}</span>
                                                    </div>
                                                    <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-2">
                                                        <span className="text-gray-700 font-medium">{inc.incidentType}</span>
                                                        <span>•</span>
                                                        <span className="truncate">{inc.location}</span>
                                                        <span>•</span>
                                                        <span>{new Date(inc.incidentDate || inc.createdAt).toLocaleDateString()}</span>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                                                        inc.severity === 'Critical' ? 'bg-red-50 text-red-700 border border-red-200' :
                                                        inc.severity === 'High' ? 'bg-orange-50 text-orange-700 border border-orange-200' :
                                                        inc.severity === 'Medium' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                                                        'bg-gray-50 text-gray-700 border border-gray-200'
                                                    }`}>
                                                        {inc.severity}
                                                    </span>
                                                    <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                                                        isResolved ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                                        isEscalated ? 'bg-red-50 text-red-700 border border-red-200' :
                                                        'bg-amber-50 text-amber-700 border border-amber-200'
                                                    }`}>
                                                        {inc.status}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>

                        {/* Recent Visitors Panel */}
                        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-2xs flex flex-col">
                            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide flex items-center gap-1.5">
                                    <FaUserFriends className="text-blue-500" /> Campus Visitors
                                </h3>
                                <Link to="/staff/visitor-mgmt" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
                                    Manage →
                                </Link>
                            </div>
                            <div className="p-3 flex-1 overflow-y-auto max-h-[320px] space-y-2">
                                {!securityStats.recentVisitors || securityStats.recentVisitors.length === 0 ? (
                                    <div className="py-8 text-center text-gray-400 text-xs">
                                        No visitor access logs recorded.
                                    </div>
                                ) : (
                                    securityStats.recentVisitors.map(vis => (
                                        <div
                                            key={vis._id}
                                            className="p-2.5 rounded-lg border border-gray-100 hover:border-gray-200 bg-gray-50/50 hover:bg-gray-50 transition-colors text-xs"
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="font-semibold text-gray-900">{vis.visitorName}</div>
                                                <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                                                    vis.status === 'Checked In'
                                                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                                        : 'bg-gray-100 text-gray-600 border border-gray-200'
                                                }`}>
                                                    {vis.status}
                                                </span>
                                            </div>
                                            <div className="text-[11px] text-gray-500 mt-1 flex items-center justify-between">
                                                <span>Badge: <strong className="font-mono text-gray-700">{vis.badgeNumber}</strong></span>
                                                <span className="truncate max-w-[130px]">{vis.hostDepartment || vis.personToVisit}</span>
                                            </div>
                                            <div className="text-[10px] text-gray-400 mt-0.5">
                                                {new Date(vis.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {vis.purpose}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Transport Manager Operational Summary & Widgets */}
            {isTransportManager && transportStats && (
                <div className="space-y-4">
                    {/* Operational KPI Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        <Link to="/staff/vehicles" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Active Fleet</span>
                                <span className="text-blue-600 text-xs"><FaBus /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">
                                {transportStats.summary?.vehicles?.active ?? 0}
                                <span className="text-xs font-normal text-gray-400 ml-1">/ {transportStats.summary?.vehicles?.total ?? 0}</span>
                            </div>
                            <div className="text-[10px] text-blue-600 font-medium">Vehicles on road</div>
                        </Link>

                        <Link to="/staff/bus-maintenance" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">In Maintenance</span>
                                <span className="text-amber-600 text-xs"><FaTools /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{transportStats.summary?.vehicles?.inMaintenance ?? 0}</div>
                            <div className="text-[10px] text-amber-600 font-medium">Under service</div>
                        </Link>

                        <Link to="/staff/bus-routes" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Active Routes</span>
                                <span className="text-emerald-600 text-xs"><FaRoute /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">
                                {transportStats.summary?.routes?.active ?? 0}
                                <span className="text-xs font-normal text-gray-400 ml-1">/ {transportStats.summary?.routes?.total ?? 0}</span>
                            </div>
                            <div className="text-[10px] text-emerald-600 font-medium">Operational lines</div>
                        </Link>

                        <Link to="/staff/bus-schedule" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Today's Trips</span>
                                <span className="text-indigo-600 text-xs"><FaClock /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{transportStats.todayTrips?.length ?? 0}</div>
                            <div className="text-[10px] text-indigo-600 font-medium">Scheduled runs</div>
                        </Link>

                        <Link to="/staff/drivers" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Active Drivers</span>
                                <span className="text-teal-600 text-xs"><FaIdCard /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">
                                {transportStats.summary?.drivers?.active ?? 0}
                                <span className="text-xs font-normal text-gray-400 ml-1">/ {transportStats.summary?.drivers?.total ?? 0}</span>
                            </div>
                            <div className="text-[10px] text-teal-600 font-medium">Drivers available</div>
                        </Link>

                        <Link to="/staff/bus-reg" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Pending Regs</span>
                                <span className="text-amber-600 text-xs"><FaClipboardCheck /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{transportStats.summary?.pendingRegistrations ?? 0}</div>
                            <div className="text-[10px] text-amber-600 font-medium">Awaiting review</div>
                        </Link>
                    </div>

                    {/* Today's Operations & Operational Alerts split */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        {/* Today's Operations */}
                        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 overflow-hidden shadow-2xs">
                            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                                <div>
                                    <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide">Today's Operations</h3>
                                    <p className="text-[11px] text-gray-500">Transit trips scheduled for today</p>
                                </div>
                                <Link to="/staff/bus-schedule" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
                                    Full Schedule →
                                </Link>
                            </div>
                            <div className="divide-y divide-gray-100">
                                {transportStats.todayTrips?.length === 0 ? (
                                    <div className="p-8 text-center text-gray-400 text-xs">
                                        No transit runs scheduled for today.
                                    </div>
                                ) : (
                                    transportStats.todayTrips?.slice(0, 5).map(s => (
                                        <div key={s._id} className="p-3 hover:bg-gray-50 transition-colors flex items-center justify-between text-xs gap-3">
                                            <div className="min-w-0 flex-1">
                                                <div className="font-semibold text-gray-900 flex items-center gap-1.5">
                                                    <span>{s.route?.routeNumber || 'Route'}</span>
                                                    <span className="text-gray-400 font-normal">·</span>
                                                    <span className="text-gray-600 font-normal truncate">{s.route?.origin} → {s.route?.destination}</span>
                                                </div>
                                                <div className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-2">
                                                    <span>Bus: {s.vehicle?.registrationNumber || 'Unassigned'}</span>
                                                    <span>•</span>
                                                    <span>Driver: {s.driver?.name || 'Unassigned'}</span>
                                                </div>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <div className="font-mono font-bold text-gray-800">{s.departureTime} – {s.arrivalTime}</div>
                                                <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                                                    {s.tripType}
                                                </span>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Operational Alerts */}
                        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-2xs flex flex-col">
                            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide flex items-center gap-1.5">
                                    <FaExclamationTriangle className="text-amber-500" /> Compliance &amp; Alerts
                                </h3>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                                    {transportStats.alerts?.length || 0}
                                </span>
                            </div>
                            <div className="p-3 flex-1 overflow-y-auto max-h-[280px] space-y-2">
                                {transportStats.alerts?.length === 0 ? (
                                    <div className="py-8 text-center text-gray-400 text-xs">
                                        All vehicles and driver licences in good standing.
                                    </div>
                                ) : (
                                    transportStats.alerts.map((al, idx) => (
                                        <Link
                                            key={idx}
                                            to={al.link}
                                            className={`block p-2.5 rounded-lg border text-xs transition-colors ${
                                                al.type === 'danger'
                                                    ? 'bg-rose-50/70 border-rose-200 hover:bg-rose-100/70'
                                                    : 'bg-amber-50/70 border-amber-200 hover:bg-amber-100/70'
                                            }`}
                                        >
                                            <div className={`font-semibold ${al.type === 'danger' ? 'text-rose-800' : 'text-amber-900'}`}>
                                                {al.title}
                                            </div>
                                            <div className={`text-[11px] mt-0.5 ${al.type === 'danger' ? 'text-rose-600' : 'text-amber-700'}`}>
                                                {al.detail}
                                            </div>
                                        </Link>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Hostel Warden Operational KPI Strip & Command Center */}
            {isHostelWarden && hostelStats && (
                <div className="space-y-4">
                    {/* Operational KPI Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        <Link to="/staff/hostel-students" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Residents</span>
                                <span className="text-blue-600 text-xs"><FaUserGraduate /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{hostelStats.totalStudents || 0}</div>
                            <div className="text-[10px] text-blue-600 font-medium">Assigned students</div>
                        </Link>

                        <Link to="/staff/hostel-status" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Present</span>
                                <span className="text-emerald-600 text-xs"><FaSignInAlt /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">
                                {hostelStats.students?.filter(s => s.hostelStatus === 'CheckedIn').length || 0}
                            </div>
                            <div className="text-[10px] text-emerald-600 font-medium">Checked in now</div>
                        </Link>

                        <Link to="/staff/hostel-avail" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Total Beds</span>
                                <span className="text-indigo-600 text-xs"><FaBed /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">
                                {hostelStats.availability?.totalBeds || 0}
                            </div>
                            <div className="text-[10px] text-indigo-600 font-medium">
                                {hostelStats.availability?.available || 0} available
                            </div>
                        </Link>

                        <Link to="/staff/hostel-avail" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Occupancy</span>
                                <span className="text-purple-600 text-xs"><FaBuilding /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">
                                {hostelStats.availability?.totalBeds ? Math.round(((hostelStats.availability?.occupied || 0) / hostelStats.availability.totalBeds) * 100) : 0}%
                            </div>
                            <div className="text-[10px] text-purple-600 font-medium">{hostelStats.availability?.occupied || 0} beds filled</div>
                        </Link>

                        <Link to="/staff/hostel-complaints" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Complaints</span>
                                <span className="text-amber-600 text-xs"><FaExclamationCircle /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">
                                {hostelStats.complaints?.filter(c => c.status !== 'Resolved' && c.status !== 'Rejected').length || 0}
                            </div>
                            <div className="text-[10px] text-amber-600 font-medium">Pending action</div>
                        </Link>

                        <Link to="/staff/visitors" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Active Visitors</span>
                                <span className="text-teal-600 text-xs"><FaUserFriends /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">
                                {hostelStats.visitors?.filter(v => v.status === 'Checked In').length || 0}
                            </div>
                            <div className="text-[10px] text-teal-600 font-medium">On premise now</div>
                        </Link>
                    </div>

                    {/* Dual Command Center Panels */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        {/* Recent Complaints Feed (col-span-2) */}
                        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 overflow-hidden shadow-2xs">
                            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                                <div>
                                    <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide flex items-center gap-1.5">
                                        <FaExclamationCircle className="text-amber-500" /> Resident Complaints &amp; Issues
                                    </h3>
                                    <p className="text-[11px] text-gray-500">Unresolved maintenance and floor requests</p>
                                </div>
                                <Link to="/staff/hostel-complaints" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
                                    All Complaints →
                                </Link>
                            </div>
                            <div className="divide-y divide-gray-100">
                                {!hostelStats.complaints || hostelStats.complaints.length === 0 ? (
                                    <div className="p-8 text-center text-gray-400 text-xs">
                                        No resident complaints logged.
                                    </div>
                                ) : (
                                    hostelStats.complaints.slice(0, 5).map(c => (
                                        <div key={c._id} className="p-3 hover:bg-gray-50 transition-colors flex items-center justify-between text-xs gap-3">
                                            <div className="min-w-0 flex-1">
                                                <div className="font-semibold text-gray-900 flex items-center gap-2">
                                                    <span className="truncate">{c.subject}</span>
                                                    <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold border ${
                                                        c.priority === 'High' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                                        c.priority === 'Medium' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                                        'bg-gray-50 text-gray-700 border-gray-200'
                                                    }`}>
                                                        {c.priority}
                                                    </span>
                                                </div>
                                                <div className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-2">
                                                    <span>{c.studentName || c.student?.name}</span>
                                                    <span>•</span>
                                                    <span>Room {c.roomNumber || c.student?.roomNumber || '—'}</span>
                                                    <span>•</span>
                                                    <span>{c.category}</span>
                                                </div>
                                            </div>
                                            <div className="shrink-0 text-right">
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                                    c.status === 'Resolved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                    c.status === 'In Progress' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                                                    'bg-amber-50 text-amber-700 border-amber-200'
                                                }`}>
                                                    {c.status}
                                                </span>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Assigned Floors Live Occupancy (col-span-1) */}
                        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-2xs flex flex-col">
                            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide flex items-center gap-1.5">
                                    <FaDoorOpen className="text-blue-500" /> Assigned Floors Occupancy
                                </h3>
                                <Link to="/staff/hostel-avail" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
                                    Details →
                                </Link>
                            </div>
                            <div className="p-3 flex-1 overflow-y-auto max-h-[320px] space-y-2.5">
                                {!hostelStats.availability?.floors || hostelStats.availability.floors.length === 0 ? (
                                    <div className="py-8 text-center text-gray-400 text-xs">
                                        No assigned floor data available.
                                    </div>
                                ) : (
                                    hostelStats.availability.floors.map(f => {
                                        const floorPct = f.totalBeds ? Math.round((f.occupied / f.totalBeds) * 100) : 0;
                                        return (
                                            <div key={f.floorNumber} className="p-2.5 rounded-lg border border-gray-100 bg-gray-50/60 text-xs">
                                                <div className="flex items-center justify-between font-semibold text-gray-800">
                                                    <span>Floor {f.floorNumber} {f.floorName ? `· ${f.floorName}` : ''}</span>
                                                    <span className="font-mono text-blue-700 font-bold">{f.occupied} / {f.totalBeds} beds</span>
                                                </div>
                                                <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden mt-1.5">
                                                    <div
                                                        className="h-full bg-blue-600 rounded-full"
                                                        style={{ width: `${floorPct}%` }}
                                                    />
                                                </div>
                                                <div className="flex items-center justify-between text-[10px] text-gray-500 mt-1">
                                                    <span>{f.available} available</span>
                                                    <span>{floorPct}% filled</span>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* IT Administrator Operational KPI Strip & Infrastructure Center */}
            {isITAdmin && itStats && (
                <div className="space-y-4">
                    {/* Operational KPI Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        <Link to="/staff/manage-users" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Total Users</span>
                                <span className="text-blue-600 text-xs"><FaUsers /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{itStats.totalUsers || 0}</div>
                            <div className="text-[10px] text-blue-600 font-medium">All accounts</div>
                        </Link>

                        <Link to="/staff/manage-users" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Active Users</span>
                                <span className="text-emerald-600 text-xs"><FaUserCheck /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{itStats.activeUsers || 0}</div>
                            <div className="text-[10px] text-emerald-600 font-medium">Good standing</div>
                        </Link>

                        <Link to="/staff/manage-users" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Locked / Flagged</span>
                                <span className="text-rose-600 text-xs"><FaUserSlash /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{itStats.lockedCount || 0}</div>
                            <div className="text-[10px] text-rose-600 font-medium">{itStats.lockedCount > 0 ? 'Requires unlock' : 'No lockouts'}</div>
                        </Link>

                        <Link to="/staff/backup" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Database</span>
                                <span className="text-purple-600 text-xs"><FaDatabase /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{itStats.dbStats?.connected ? 'Online' : 'Offline'}</div>
                            <div className="text-[10px] text-purple-600 font-medium">{itStats.dbStats?.collections || 0} collections</div>
                        </Link>

                        <Link to="/staff/monitor" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Recent Audits</span>
                                <span className="text-amber-600 text-xs"><FaHistory /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{itStats.recentAuditsCount || 0}</div>
                            <div className="text-[10px] text-amber-600 font-medium">Last 24 hours</div>
                        </Link>

                        <Link to="/staff/logs" className="bg-white p-3 rounded-lg border border-gray-200 hover:border-blue-400 transition-colors shadow-2xs">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-500 uppercase">System Logs</span>
                                <span className="text-indigo-600 text-xs"><FaServer /></span>
                            </div>
                            <div className="text-lg font-black text-gray-900 mt-1">{itStats.systemLogsCount || 0}</div>
                            <div className="text-[10px] text-indigo-600 font-medium">Diagnostic stream</div>
                        </Link>
                    </div>

                    {/* Dual Command Center */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        {/* Infrastructure Quick Actions (col-span-1) */}
                        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-2xs flex flex-col">
                            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide flex items-center gap-1.5">
                                    <FaCogs className="text-blue-600" /> Infrastructure Control
                                </h3>
                                <span className="text-[10px] text-gray-400 font-medium">Operations</span>
                            </div>
                            <div className="p-3 space-y-2 text-xs flex-1">
                                <Link to="/staff/manage-users" className="flex items-center justify-between p-2.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
                                    <div className="flex items-center gap-2">
                                        <div className="w-7 h-7 rounded bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
                                            <FaUsers size={12} />
                                        </div>
                                        <div>
                                            <div className="font-semibold text-gray-900">Manage Users</div>
                                            <div className="text-[10px] text-gray-500">View user directory & status</div>
                                        </div>
                                    </div>
                                    <span className="text-[10px] font-bold text-blue-600">Open &rarr;</span>
                                </Link>

                                <Link to="/staff/reset-passwords" className="flex items-center justify-between p-2.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
                                    <div className="flex items-center gap-2">
                                        <div className="w-7 h-7 rounded bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
                                            <FaKey size={12} />
                                        </div>
                                        <div>
                                            <div className="font-semibold text-gray-900">Reset Passwords</div>
                                            <div className="text-[10px] text-gray-500">Credential recovery & unlock</div>
                                        </div>
                                    </div>
                                    <span className="text-[10px] font-bold text-purple-600">Open &rarr;</span>
                                </Link>

                                <Link to="/staff/backup" className="flex items-center justify-between p-2.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
                                    <div className="flex items-center gap-2">
                                        <div className="w-7 h-7 rounded bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                                            <FaDatabase size={12} />
                                        </div>
                                        <div>
                                            <div className="font-semibold text-gray-900">Data Backup</div>
                                            <div className="text-[10px] text-gray-500">Snapshots & database health</div>
                                        </div>
                                    </div>
                                    <span className="text-[10px] font-bold text-emerald-600">Open &rarr;</span>
                                </Link>

                                <Link to="/staff/settings" className="flex items-center justify-between p-2.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
                                    <div className="flex items-center gap-2">
                                        <div className="w-7 h-7 rounded bg-amber-50 text-amber-700 flex items-center justify-center font-bold">
                                            <FaCogs size={12} />
                                        </div>
                                        <div>
                                            <div className="font-semibold text-gray-900">Platform Settings</div>
                                            <div className="text-[10px] text-gray-500">Security thresholds & maintenance</div>
                                        </div>
                                    </div>
                                    <span className="text-[10px] font-bold text-amber-600">Open &rarr;</span>
                                </Link>
                            </div>
                        </div>

                        {/* Database Health Overview (col-span-2) */}
                        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 overflow-hidden shadow-2xs flex flex-col">
                            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide flex items-center gap-1.5">
                                    <FaServer className="text-indigo-600" /> Database &amp; System Health Status
                                </h3>
                                <Link to="/staff/backup" className="text-xs font-semibold text-blue-600 hover:text-blue-800">
                                    View Details &rarr;
                                </Link>
                            </div>
                            <div className="p-4 space-y-3 flex-1 text-xs">
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                    <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-100">
                                        <span className="text-[10px] text-gray-400 font-bold uppercase block">Cluster Name</span>
                                        <span className="font-bold text-gray-900 mt-0.5 block">{itStats.dbStats?.databaseName || 'Unihub'}</span>
                                    </div>
                                    <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-100">
                                        <span className="text-[10px] text-gray-400 font-bold uppercase block">Collections</span>
                                        <span className="font-bold text-gray-900 mt-0.5 block">{itStats.dbStats?.collections || 0}</span>
                                    </div>
                                    <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-100">
                                        <span className="text-[10px] text-gray-400 font-bold uppercase block">Total Objects</span>
                                        <span className="font-bold text-gray-900 mt-0.5 block">{itStats.dbStats?.objects ? itStats.dbStats.objects.toLocaleString() : '0'}</span>
                                    </div>
                                    <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-100">
                                        <span className="text-[10px] text-gray-400 font-bold uppercase block">Data Size</span>
                                        <span className="font-bold text-gray-900 mt-0.5 block">
                                            {itStats.dbStats?.dataSize ? (itStats.dbStats.dataSize / (1024 * 1024)).toFixed(2) + ' MB' : '0 MB'}
                                        </span>
                                    </div>
                                </div>

                                <div className="p-3 bg-blue-50/60 rounded-lg border border-blue-100 flex items-center justify-between text-xs">
                                    <div>
                                        <span className="font-bold text-blue-950">Active Users by Role Scope</span>
                                        <div className="text-[11px] text-blue-700 mt-0.5 flex items-center gap-3">
                                            <span>Students: <strong>{itStats.roleCounts?.students || 0}</strong></span>
                                            <span>•</span>
                                            <span>Faculty: <strong>{itStats.roleCounts?.faculty || 0}</strong></span>
                                            <span>•</span>
                                            <span>Staff: <strong>{itStats.roleCounts?.staff || 0}</strong></span>
                                            <span>•</span>
                                            <span>Admins: <strong>{itStats.roleCounts?.admins || 0}</strong></span>
                                        </div>
                                    </div>
                                    <Link to="/staff/manage-users" className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold">
                                        View Users
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Authorized Modules Section */}
            <DashboardModuleGrid title="Authorized Modules" />

            {/* Recent Notifications */}
            <div id="notifications-section" className="outline-none focus:outline-none focus:ring-0 ring-0">
                <NotificationPanel
                    {...notifHook}
                    userRole="staff"
                    maxVisible={6}
                />
            </div>
        </div>
    );
};

export default StaffDashboard;
