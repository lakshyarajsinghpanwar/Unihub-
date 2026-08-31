import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaChartBar, FaUserGraduate, FaUserTie, FaCalendarCheck,
    FaFileAlt, FaFileCsv, FaSyncAlt, FaExclamationTriangle,
    FaLayerGroup, FaCheckCircle
} from 'react-icons/fa';

const API_BASE = 'http://localhost:5001/api/academic';

const AcademicReports = () => {
    const [reportData, setReportData] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchReports = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API_BASE}/faculty/reports`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setReportData(res.data || null);
        } catch (error) {
            console.error('Error fetching academic reports:', error);
            toast.error(error.response?.data?.message || 'Failed to load academic reports');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReports();
    }, []);

    const handleExportCSV = () => {
        if (!reportData) {
            toast.info('No data to export');
            return;
        }

        const summaryRows = [
            ['Metric', 'Value'],
            ['Total Students', reportData.summary?.totalStudents || 0],
            ['Total Faculty', reportData.summary?.totalFaculty || 0],
            ['Average Attendance Rate', `${reportData.summary?.avgAttendance || 0}%`],
            ['Students with Attendance < 75%', reportData.summary?.studentsBelow75Pct || 0],
            ['Total Assignments', reportData.summary?.totalAssignments || 0],
            ['Total Submissions', reportData.summary?.totalSubmissions || 0],
            ['Submission Rate', `${reportData.summary?.submissionRate || 0}%`],
            [],
            ['--- DIVISION BREAKDOWN ---'],
            ['Division', 'Student Count', 'Average Attendance %'],
            ...(reportData.divisionBreakdown || []).map(d => [
                d.division,
                d.studentCount,
                `${d.avgAttendance}%`
            ]),
            [],
            ['--- FACULTY WORKLOAD SUMMARY ---'],
            ['Faculty Name', 'Position', 'Weekly Classes', 'Assigned Subjects', 'Assigned Divisions'],
            ...(reportData.facultyWorkloadSummary || []).map(f => [
                `"${f.name}"`,
                `"${f.position}"`,
                f.weeklyClasses,
                `"${(f.subjects || []).join('; ')}"`,
                `"${(f.divisions || []).join('; ')}"`
            ])
        ];

        const csvContent = summaryRows.map(row => (Array.isArray(row) ? row.join(',') : row)).join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `Academic_Report_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success('Academic report exported successfully');
    };

    const summary = reportData?.summary || {};
    const divisions = reportData?.divisionBreakdown || [];
    const facultyWorkload = reportData?.facultyWorkloadSummary || [];

    return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6 bg-gray-50/50">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 text-2xl shadow-sm">
                        <FaChartBar />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-gray-900">Academic Reports</h1>
                        <p className="text-xs text-gray-500 font-medium mt-1">
                            Department performance analytics, attendance compliance, coursework completion, and teaching distribution
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={fetchReports}
                        className="p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 transition-colors shadow-sm"
                        title="Refresh Data"
                    >
                        <FaSyncAlt className={loading ? 'animate-spin' : ''} />
                    </button>
                    <button
                        onClick={handleExportCSV}
                        disabled={!reportData}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold shadow-sm shadow-indigo-200 transition-all text-xs"
                    >
                        <FaFileCsv className="text-sm" />
                        Export Report
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="bg-white rounded-3xl p-16 text-center border border-gray-100 shadow-sm">
                    <div className="inline-block animate-spin text-3xl text-indigo-600 mb-3">
                        <FaSyncAlt />
                    </div>
                    <p className="text-gray-500 font-medium text-sm">Generating comprehensive department reports...</p>
                </div>
            ) : !reportData ? (
                <div className="bg-white rounded-3xl p-16 text-center border border-gray-100 shadow-sm">
                    <div className="w-16 h-16 bg-gray-50 text-gray-400 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
                        <FaChartBar />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-1">No Data Available</h3>
                    <p className="text-xs text-gray-500 max-w-md mx-auto">
                        No report data recorded yet for your department.
                    </p>
                </div>
            ) : (
                <>
                    {/* Summary KPI Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Department Students</span>
                                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-sm shadow-sm">
                                    <FaUserGraduate />
                                </div>
                            </div>
                            <h3 className="text-2xl font-black text-gray-900 mt-2">{summary.totalStudents || 0}</h3>
                            <p className="text-[11px] text-gray-400 mt-1">Enrolled across active divisions</p>
                        </div>

                        <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Teaching Staff</span>
                                <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-sm shadow-sm">
                                    <FaUserTie />
                                </div>
                            </div>
                            <h3 className="text-2xl font-black text-gray-900 mt-2">{summary.totalFaculty || 0}</h3>
                            <p className="text-[11px] text-gray-400 mt-1">Faculty & instructors</p>
                        </div>

                        <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Avg Attendance</span>
                                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-sm shadow-sm">
                                    <FaCalendarCheck />
                                </div>
                            </div>
                            <div className="flex items-baseline gap-2 mt-2">
                                <h3 className="text-2xl font-black text-emerald-600">{summary.avgAttendance || 0}%</h3>
                            </div>
                            <p className="text-[11px] text-rose-500 font-semibold mt-1 flex items-center gap-1">
                                {summary.studentsBelow75Pct > 0 && <FaExclamationTriangle className="text-[10px]" />}
                                {summary.studentsBelow75Pct} students &lt; 75% attendance
                            </p>
                        </div>

                        <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Assignments & Tasks</span>
                                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-sm shadow-sm">
                                    <FaFileAlt />
                                </div>
                            </div>
                            <h3 className="text-2xl font-black text-gray-900 mt-2">{summary.totalAssignments || 0}</h3>
                            <p className="text-[11px] text-gray-400 mt-1">{summary.totalSubmissions || 0} total submissions ({summary.submissionRate || 0}%)</p>
                        </div>
                    </div>

                    {/* Division Breakdown Section */}
                    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <FaLayerGroup className="text-indigo-600" />
                                <h2 className="text-sm font-black text-gray-900">Division Attendance Performance</h2>
                            </div>
                            <span className="text-xs text-gray-400 font-semibold">{divisions.length} Divisions</span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-gray-600">
                                <thead className="bg-gray-50/80 text-gray-400 uppercase text-[10px] font-bold tracking-wider border-b border-gray-100">
                                    <tr>
                                        <th className="px-6 py-3.5">Division</th>
                                        <th className="px-6 py-3.5">Enrolled Students</th>
                                        <th className="px-6 py-3.5">Average Attendance</th>
                                        <th className="px-6 py-3.5">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 font-medium">
                                    {divisions.length === 0 ? (
                                        <tr>
                                            <td colSpan="4" className="px-6 py-8 text-center text-gray-400">No division attendance data recorded yet</td>
                                        </tr>
                                    ) : (
                                        divisions.map((d, i) => {
                                            const att = parseFloat(d.avgAttendance);
                                            const isGood = att >= 75;
                                            return (
                                                <tr key={i} className="hover:bg-gray-50/60 transition-colors">
                                                    <td className="px-6 py-3.5 font-bold text-gray-900">
                                                        Division {d.division}
                                                    </td>
                                                    <td className="px-6 py-3.5">{d.studentCount} students</td>
                                                    <td className="px-6 py-3.5">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-28 bg-gray-100 rounded-full h-2 overflow-hidden">
                                                                <div
                                                                    className={`h-full rounded-full ${att >= 85 ? 'bg-emerald-500' : att >= 75 ? 'bg-blue-500' : 'bg-rose-500'}`}
                                                                    style={{ width: `${Math.min(att, 100)}%` }}
                                                                />
                                                            </div>
                                                            <span className="font-bold text-gray-900">{d.avgAttendance}%</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-3.5">
                                                        {isGood ? (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                                                                <FaCheckCircle className="text-[10px]" /> Satisfactory
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-100">
                                                                <FaExclamationTriangle className="text-[10px]" /> Low Attendance
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Faculty Teaching Summary Section */}
                    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <FaUserTie className="text-indigo-600" />
                                <h2 className="text-sm font-black text-gray-900">Faculty Workload & Course Coverage</h2>
                            </div>
                            <span className="text-xs text-gray-400 font-semibold">{facultyWorkload.length} Faculty Members</span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-gray-600">
                                <thead className="bg-gray-50/80 text-gray-400 uppercase text-[10px] font-bold tracking-wider border-b border-gray-100">
                                    <tr>
                                        <th className="px-6 py-3.5">Faculty Member</th>
                                        <th className="px-6 py-3.5">Position</th>
                                        <th className="px-6 py-3.5">Weekly Classes</th>
                                        <th className="px-6 py-3.5">Assigned Subjects</th>
                                        <th className="px-6 py-3.5">Divisions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 font-medium">
                                    {facultyWorkload.length === 0 ? (
                                        <tr>
                                            <td colSpan="5" className="px-6 py-8 text-center text-gray-400">No faculty workload recorded in active timetables</td>
                                        </tr>
                                    ) : (
                                        facultyWorkload.map((f, i) => (
                                            <tr key={i} className="hover:bg-gray-50/60 transition-colors">
                                                <td className="px-6 py-3.5 font-bold text-gray-900">{f.name}</td>
                                                <td className="px-6 py-3.5">
                                                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">
                                                        {f.position}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-3.5 font-bold text-indigo-600">{f.weeklyClasses} hrs/wk</td>
                                                <td className="px-6 py-3.5">
                                                    <div className="flex flex-wrap gap-1">
                                                        {(f.subjects || []).map((s, si) => (
                                                            <span key={si} className="px-2 py-0.5 rounded text-xs bg-indigo-50 text-indigo-700 font-medium">
                                                                {s}
                                                            </span>
                                                        ))}
                                                        {(!f.subjects || f.subjects.length === 0) && <span className="text-gray-400 text-xs">—</span>}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-3.5">
                                                    <div className="flex flex-wrap gap-1">
                                                        {(f.divisions || []).map((div, di) => (
                                                            <span key={di} className="px-2 py-0.5 rounded text-xs bg-blue-50 text-blue-700 font-bold">
                                                                {div}
                                                            </span>
                                                        ))}
                                                        {(!f.divisions || f.divisions.length === 0) && <span className="text-gray-400 text-xs">—</span>}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default AcademicReports;
