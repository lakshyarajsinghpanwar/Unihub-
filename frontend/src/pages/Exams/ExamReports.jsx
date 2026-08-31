import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaChartBar, FaDownload, FaBuilding, FaClipboardCheck, FaGraduationCap, FaUserCheck } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { RESULTS_API, statusConfig, resultStatusConfig, StatusPill } from './ExamShared';

const ExamReports = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [overview, setOverview] = useState(null);
    const [performance, setPerformance] = useState(null);
    const [tab, setTab] = useState('overview');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            try {
                const [ovRes, perfRes] = await Promise.all([
                    axios.get(`${RESULTS_API}/reports/overview`, config),
                    axios.get(`${RESULTS_API}/reports/performance`, config),
                ]);
                setOverview(ovRes.data);
                setPerformance(perfRes.data);
            } catch (err) {
                toast.error('Failed to load exam reports');
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const exportCsv = (rows, filename) => {
        if (!rows || rows.length === 0) { toast.error('Nothing to export'); return; }
        const headers = Object.keys(rows[0]);
        const csv = [headers.join(','), ...rows.map(r => headers.map(h => `"${(r[h] ?? '').toString().replace(/"/g, '""')}"`).join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    };

    if (loading) {
        return <div className="p-6 flex justify-center py-16"><p className="text-sm text-gray-500">Loading reports…</p></div>;
    }

    const statCard = (label, value, icon, color) => (
        <div className="bg-white border rounded-xl p-4 flex items-center gap-3">
            <div className={`text-2xl ${color}`}>{icon}</div>
            <div>
                <div className="text-2xl font-bold text-gray-800">{value}</div>
                <div className="text-xs uppercase tracking-wide text-gray-500">{label}</div>
            </div>
        </div>
    );

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Exam Reports</h1>
                    <p className="text-sm text-gray-500">Live aggregates computed from real examination, seating, mark and result data ({user?.name || ''})</p>
                </div>
                <div className="flex gap-1.5 border rounded-lg overflow-hidden">
                    {['overview', 'subject', 'department', 'division'].map(t => (
                        <button key={t} onClick={() => setTab(t)}
                            className={`px-3 py-2 text-xs font-semibold capitalize ${tab === t ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
                            {t === 'overview' ? 'Overview' : `${t}-wise`}
                        </button>
                    ))}
                </div>
            </div>

            {/* Overview */}
            {tab === 'overview' && (
                <>
                    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
                        {statCard('Exam Entries', overview.examsTotal, <FaChartBar />, 'text-indigo-600')}
                        {statCard('Exam Halls', overview.facilities.rooms, <FaBuilding />, 'text-sky-600')}
                        {statCard('Total Hall Capacity', overview.facilities.totalCapacity, <FaUserCheck />, 'text-emerald-600')}
                        {statCard('Students Seated', overview.seating.allocated, <FaUserCheck />, 'text-teal-600')}
                        {statCard('Internal Mark Records', overview.internalMarks.records, <FaClipboardCheck />, 'text-amber-600')}
                        {statCard('Result Sheets', overview.results.total, <FaGraduationCap />, 'text-purple-600')}
                    </div>

                    <div className="grid md:grid-cols-3 gap-5">
                        <div className="bg-white border rounded-xl p-5">
                            <h3 className="font-bold text-gray-800 text-sm mb-3">Examinations by Status</h3>
                            <div className="space-y-2.5">
                                {Object.keys(statusConfig).map(st => (
                                    <div key={st} className="flex items-center justify-between">
                                        <StatusPill status={st} />
                                        <span className="text-sm font-bold text-gray-800">{overview.exams[st] || 0}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="bg-white border rounded-xl p-5">
                            <h3 className="font-bold text-gray-800 text-sm mb-3">Result Sheets by Status</h3>
                            <div className="space-y-2.5">
                                {Object.keys(overview.results.byStatus).map(st => (
                                    <div key={st} className="flex items-center justify-between">
                                        <StatusPill status={st} map={resultStatusConfig} />
                                        <span className="text-sm font-bold text-gray-800">{overview.results.byStatus[st]}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="mt-4 border-t pt-3 space-y-1.5 text-sm">
                                <p className="flex justify-between"><span className="text-gray-500">Published entries</span><b>{overview.results.publishedEntries}</b></p>
                                <p className="flex justify-between"><span className="text-gray-500">Pass rate</span><b className="text-emerald-600">{Math.round(overview.results.passRate * 100) / 100}%</b></p>
                                <p className="flex justify-between"><span className="text-gray-500">Average percentage</span><b className="text-gray-800">{overview.results.avgPct}%</b></p>
                            </div>
                        </div>
                        <div className="bg-white border rounded-xl p-5">
                            <h3 className="font-bold text-gray-800 text-sm mb-3">Internal Marks & Facilities</h3>
                            <div className="space-y-2.5 text-sm">
                                <p className="flex justify-between"><span className="text-gray-500">Records with mid-sem marks</span><b>{overview.internalMarks.records}</b></p>
                                <p className="flex justify-between"><span className="text-gray-500">Average mid-sem mark</span><b>{overview.internalMarks.average}</b></p>
                                <p className="flex justify-between"><span className="text-gray-500">Exam halls (rooms)</span><b>{overview.facilities.rooms}</b></p>
                                <p className="flex justify-between"><span className="text-gray-500">Combined capacity</span><b>{overview.facilities.totalCapacity}</b></p>
                                <p className="flex justify-between"><span className="text-gray-500">Seat allocations</span><b>{overview.seating.allocated}</b></p>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* Subject-wise */}
            {tab === 'subject' && (
                <div className="bg-white border rounded-xl overflow-x-auto">
                    <div className="flex items-center justify-between px-4 py-3 border-b bg-gray-50">
                        <h3 className="font-bold text-gray-800 text-sm">Subject-wise Performance (published results)</h3>
                        <button onClick={() => exportCsv(performance.subjectWise, 'subject-performance.csv')} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg">
                            <FaDownload /> Export CSV
                        </button>
                    </div>
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b bg-gray-50 text-left text-xs font-bold uppercase tracking-wide text-gray-500">
                                <th className="px-4 py-3">Subject</th><th className="px-4 py-3">Department</th><th className="px-4 py-3">Sheets</th>
                                <th className="px-4 py-3">Students</th><th className="px-4 py-3">Pass</th><th className="px-4 py-3">Fail</th>
                                <th className="px-4 py-3">Pass Rate</th>
                            </tr>
                        </thead>
                        <tbody>
                            {performance.subjectWise.map((s, i) => (
                                <tr key={i} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3 font-semibold text-gray-800">{s.subject} <span className="text-xs text-gray-400">({s.subjectCode})</span></td>
                                    <td className="px-4 py-3">{s.department}</td>
                                    <td className="px-4 py-3">{s.sheets}</td>
                                    <td className="px-4 py-3">{s.total}</td>
                                    <td className="px-4 py-3 text-emerald-600 font-semibold">{s.pass}</td>
                                    <td className="px-4 py-3 text-red-600 font-semibold">{s.fail}</td>
                                    <td className="px-4 py-3 font-bold">{s.passRate}%</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Department-wise */}
            {tab === 'department' && (
                <div className="bg-white border rounded-xl overflow-x-auto">
                    <div className="flex items-center justify-between px-4 py-3 border-b bg-gray-50">
                        <h3 className="font-bold text-gray-800 text-sm">Department-wise Performance (published results)</h3>
                        <button onClick={() => exportCsv(performance.deptWise, 'department-performance.csv')} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg">
                            <FaDownload /> Export CSV
                        </button>
                    </div>
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b bg-gray-50 text-left text-xs font-bold uppercase tracking-wide text-gray-500">
                                <th className="px-4 py-3">Department</th><th className="px-4 py-3">Sheets</th><th className="px-4 py-3">Students</th>
                                <th className="px-4 py-3">Pass</th><th className="px-4 py-3">Fail</th><th className="px-4 py-3">Pass Rate</th>
                            </tr>
                        </thead>
                        <tbody>
                            {performance.deptWise.map((d, i) => (
                                <tr key={i} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3 font-semibold text-gray-800">{d.department}</td>
                                    <td className="px-4 py-3">{d.sheets}</td>
                                    <td className="px-4 py-3">{d.total}</td>
                                    <td className="px-4 py-3 text-emerald-600 font-semibold">{d.pass}</td>
                                    <td className="px-4 py-3 text-red-600 font-semibold">{d.fail}</td>
                                    <td className="px-4 py-3 font-bold">{d.passRate}%</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Division-wise */}
            {tab === 'division' && (
                <div className="bg-white border rounded-xl overflow-x-auto">
                    <div className="flex items-center justify-between px-4 py-3 border-b bg-gray-50">
                        <h3 className="font-bold text-gray-800 text-sm">Division-wise Performance (published results)</h3>
                        <button onClick={() => exportCsv(performance.divisionWise, 'division-performance.csv')} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg">
                            <FaDownload /> Export CSV
                        </button>
                    </div>
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b bg-gray-50 text-left text-xs font-bold uppercase tracking-wide text-gray-500">
                                <th className="px-4 py-3">Department</th><th className="px-4 py-3">Division</th><th className="px-4 py-3">Sheets</th>
                                <th className="px-4 py-3">Students</th><th className="px-4 py-3">Pass</th><th className="px-4 py-3">Fail</th>
                                <th className="px-4 py-3">Pass Rate</th>
                            </tr>
                        </thead>
                        <tbody>
                            {performance.divisionWise.map((d, i) => (
                                <tr key={i} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3">{d.department}</td>
                                    <td className="px-4 py-3 font-semibold text-gray-800">{d.division}</td>
                                    <td className="px-4 py-3">{d.sheets}</td>
                                    <td className="px-4 py-3">{d.total}</td>
                                    <td className="px-4 py-3 text-emerald-600 font-semibold">{d.pass}</td>
                                    <td className="px-4 py-3 text-red-600 font-semibold">{d.fail}</td>
                                    <td className="px-4 py-3 font-bold">{d.passRate}%</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default ExamReports;