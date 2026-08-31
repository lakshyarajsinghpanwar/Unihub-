import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaBuilding, FaBriefcase, FaLaptopCode, FaUsers, FaFileContract, FaHandshake,
    FaGraduationCap, FaSpinner, FaCheckCircle, FaCalendarAlt
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    PLACEMENT_API, APPLICATION_STATUSES, OFFER_STATUSES, StatusPill,
    formatDate, useAuthConfig, StatCard, EmptyState
} from './PlacementShared';

const STATUS_COLORS = {
    Applied: 'bg-blue-500',
    Shortlisted: 'bg-amber-500',
    Selected: 'bg-emerald-500',
    Rejected: 'bg-rose-500',
    Withdrawn: 'bg-gray-400',
    Pending: 'bg-amber-500',
    Offered: 'bg-purple-500',
    Accepted: 'bg-emerald-500',
    Declined: 'bg-rose-500'
};

const Bar = ({ label, value, color = 'bg-indigo-500', max }) => (
    <div className="flex items-center gap-3">
        <div className="w-28 text-right text-sm font-medium text-gray-600 truncate">{label}</div>
        <div className="flex-1 h-5 bg-gray-100 rounded-full overflow-hidden">
            <div className={`h-full rounded-full ${color}`} style={{ width: `${max > 0 ? (value / max) * 100 : 0}%` }} title={`${value}`} />
        </div>
        <div className="w-10 text-sm font-bold text-gray-800">{value}</div>
    </div>
);

const PlacementStatistics = () => {
    const { user } = useAuth();
    const config = useAuthConfig();
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            try {
                const res = await axios.get(`${PLACEMENT_API}/stats`, config);
                setStats(res.data);
            } catch (err) {
                toast.error(err.response?.data?.message || 'Failed to load placement statistics');
            } finally {
                setLoading(false);
            }
        })();
    }, [config]);

    if (loading) return <div className="p-6 text-center text-gray-400"><FaSpinner className="animate-spin mx-auto text-2xl" /></div>;
    if (!stats) return null;

    const appMax = Math.max(1, ...Object.values(stats.applicationsByStatus || {}));
    const offerMax = Math.max(1, ...Object.values(stats.offersByStatus || {}));
    const placedRate = stats.totalStudents > 0 ? Math.round((stats.placedStudents / stats.totalStudents) * 100) : 0;

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">Placement Statistics</h1>
                <p className="text-sm text-gray-500">Snapshot of the placement module ({user?.name || ''})</p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Companies" value={stats.totalCompanies} icon={<FaBuilding />} />
                <StatCard label="Recruitments" value={stats.totalRecruitments} icon={<FaBriefcase />} tone="bg-emerald-50 text-emerald-600" />
                <StatCard label="Internships" value={stats.totalInternships} icon={<FaLaptopCode />} tone="bg-sky-50 text-sky-600" />
                <StatCard label="Students" value={stats.totalStudents} icon={<FaUsers />} tone="bg-amber-50 text-amber-600" />
                <StatCard label="Applications" value={stats.totalApplications} icon={<FaFileContract />} />
                <StatCard label="Placed Students" value={stats.placedStudents} icon={<FaCheckCircle />} tone="bg-emerald-50 text-emerald-600" />
                <StatCard label="Eligible Candidates" value={stats.eligibleStudents} icon={<FaGraduationCap />} tone="bg-sky-50 text-sky-600" />
                <StatCard label="Placement Rate" value={`${placedRate}%`} icon={<FaHandshake />} tone="bg-purple-50 text-purple-600" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border rounded-xl p-5">
                    <div className="font-bold text-gray-800 text-sm mb-4">Applications by Status</div>
                    <div className="space-y-3">
                        {APPLICATION_STATUSES.map(s => (
                            <Bar key={s} label={s} value={stats.applicationsByStatus[s] || 0} color={STATUS_COLORS[s]} max={appMax} />
                        ))}
                    </div>
                </div>

                <div className="bg-white border rounded-xl p-5">
                    <div className="font-bold text-gray-800 text-sm mb-4">Offers by Status</div>
                    <div className="space-y-3">
                        {OFFER_STATUSES.map(s => (
                            <Bar key={s} label={s} value={stats.offersByStatus[s] || 0} color={STATUS_COLORS[s]} max={offerMax} />
                        ))}
                    </div>
                    <div className="mt-5 pt-4 border-t flex items-center justify-between text-sm">
                        <span className="font-semibold text-gray-600">Pending Offers</span>
                        <span className="font-black text-lg text-amber-600">{stats.pendingOffers}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-sm">
                        <span className="font-semibold text-gray-600">Accepted Offers</span>
                        <span className="font-black text-lg text-emerald-600">{stats.offersByStatus.Accepted || 0}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-sm">
                        <span className="font-semibold text-gray-600">Announcements Sent</span>
                        <span className="font-black text-lg text-indigo-600">{stats.totalAnnouncements}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-sm">
                        <span className="font-semibold text-gray-600">Resumes in Database</span>
                        <span className="font-black text-lg text-sky-600">{stats.totalResumes}</span>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border rounded-xl overflow-hidden">
                    <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm flex items-center gap-2"><FaCalendarAlt className="text-indigo-500" /> Upcoming Placement Drives</div>
                    {(stats.upcomingDrives || []).length === 0 ? (
                        <EmptyState icon={FaCalendarAlt} title="No upcoming drives" />
                    ) : (
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                    <th className="px-4 py-3">Drive</th>
                                    <th className="px-4 py-3">Company</th>
                                    <th className="px-4 py-3">Date</th>
                                    <th className="px-4 py-3">Venue</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(stats.upcomingDrives || []).map(d => (
                                    <tr key={d._id} className="border-b hover:bg-gray-50">
                                        <td className="px-4 py-3 font-semibold text-gray-800">{d.title}</td>
                                        <td className="px-4 py-3">{d.company?.name || '—'}</td>
                                        <td className="px-4 py-3">{formatDate(d.driveDate)}</td>
                                        <td className="px-4 py-3">{d.venue || '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                <div className="bg-white border rounded-xl overflow-hidden">
                    <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm flex items-center gap-2"><FaHandshake className="text-emerald-500" /> Upcoming Company Visits</div>
                    {(stats.upcomingVisits || []).length === 0 ? (
                        <EmptyState icon={FaHandshake} title="No upcoming visits" />
                    ) : (
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                    <th className="px-4 py-3">Company</th>
                                    <th className="px-4 py-3">Date</th>
                                    <th className="px-4 py-3">Venue</th>
                                    <th className="px-4 py-3">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(stats.upcomingVisits || []).map(v => (
                                    <tr key={v._id} className="border-b hover:bg-gray-50">
                                        <td className="px-4 py-3 font-semibold text-gray-800">{v.company?.name || '—'}</td>
                                        <td className="px-4 py-3">{formatDate(v.visitDate)}</td>
                                        <td className="px-4 py-3">{v.venue || '—'}</td>
                                        <td className="px-4 py-3"><StatusPill status={v.status} /></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            <div className="bg-white border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm flex items-center gap-2"><FaFileContract className="text-purple-500" /> Recent Applications</div>
                {(stats.recentApplications || []).length === 0 ? (
                    <EmptyState icon={FaFileContract} title="No applications yet" sub="Students applying to recruitments and internships show up here." />
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                <th className="px-4 py-3">Student</th>
                                <th className="px-4 py-3">Company</th>
                                <th className="px-4 py-3">Type</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Applied</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(stats.recentApplications || []).map(a => (
                                <tr key={a._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-gray-800">{a.student?.name || '—'}</div>
                                        <div className="text-xs text-gray-400">{a.student?.enrollmentNo || ''} · {a.student?.department || ''}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="font-medium text-gray-700 text-xs">{a.company?.name || '—'}</div>
                                        <div className="text-xs text-gray-400">{a.recruitment?.roleTitle || a.internship?.internTitle || ''}</div>
                                    </td>
                                    <td className="px-4 py-3 capitalize text-gray-600">{a.postingType || '—'}</td>
                                    <td className="px-4 py-3"><StatusPill status={a.status} /></td>
                                    <td className="px-4 py-3 text-gray-500">{formatDate(a.createdAt)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
};

export default PlacementStatistics;