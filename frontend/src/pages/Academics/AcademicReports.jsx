import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaChartBar, FaUserGraduate, FaUserTie, FaCalendarCheck,
    FaFileAlt, FaFileCsv, FaSyncAlt, FaExclamationTriangle,
    FaLayerGroup, FaCheckCircle, FaBookOpen, FaUniversity, FaPercentage
} from 'react-icons/fa';

const API_BASE = `${API_BASE_URL}/api/academic`;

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
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl shadow-xs">
                        <FaChartBar />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-gray-900">Academic Analytics & Reports</h1>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">
                            Department performance diagnostics, attendance compliance, coursework completion, and teaching distribution
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2.5 self-end sm:self-auto">
                    <button
                        onClick={fetchReports}
                        className="p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 transition-colors shadow-xs"
                        title="Refresh Reports"
                    >
                        <FaSyncAlt className={loading ? 'animate-spin' : ''} size={12} />
                    </button>
                    <button
                        onClick={handleExportCSV}
                        disabled={!reportData}
                        className="inline-flex items-center gap-2 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl font-bold text-xs transition-colors shadow-xs shadow-indigo-200"
                    >
                        <FaFileCsv size={13} /> Export Report
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4">
                    <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                    <p className="text-gray-400 font-bold text-xs uppercase tracking-wider animate-pulse">Aggregating Department Reports...</p>
                </div>
            ) : !reportData ? (
                <div className="bg-white rounded-3xl p-16 text-center border border-gray-100 shadow-sm">
                    <div className="w-14 h-14 bg-gray-50 text-gray-300 rounded-full flex items-center justify-center mx-auto mb-3 text-2xl">
                        <FaChartBar />
                    </div>
                    <h3 className="text-base font-bold text-gray-800">No Department Report Available</h3>
                    <p className="text-xs text-gray-400 max-w-sm mx-auto mt-1">
                        Report metrics will populate automatically once course timetables and attendance logs are recorded.
                    </p>
                </div>
            ) : (
                <>
                    {/* Summary KPI Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs flex flex-col justify-between">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Department Students</span>
                                <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xs">
                                    <FaUserGraduate />
                                </div>
                            </div>
                            <div className="mt-3">
                                <span className="text-2xl font-black text-gray-900">{summary.totalStudents || 0}</span>
                                <p className="text-[11px] text-gray-400 mt-0.5">Enrolled across active divisions</p>
                            </div>
                        </div>

                        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs flex flex-col justify-between">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Teaching Faculty</span>
                                <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-xs">
                                    <FaUserTie />
                                </div>
                            </div>
                            <div className="mt-3">
                                <span className="text-2xl font-black text-gray-900">{summary.totalFaculty || 0}</span>
                                <p className="text-[11px] text-gray-400 mt-0.5">Professors, lecturers & staff</p>
                            </div>
                        </div>

                        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs flex flex-col justify-between">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Average Attendance</span>
                                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xs">
                                    <FaCalendarCheck />
                                </div>
                            </div>
                            <div className="mt-3">
                                <span className="text-2xl font-black text-emerald-600">{summary.avgAttendance || 0}%</span>
                                <p className="text-[11px] text-gray-500 font-medium mt-0.5 flex items-center gap-1">
                                    {summary.studentsBelow75Pct > 0 ? (
                                        <span className="text-rose-600 font-bold flex items-center gap-1">
                                            <FaExclamationTriangle className="text-[10px]" /> {summary.studentsBelow75Pct} students &lt; 75%
                                        </span>
                                    ) : (
                                        <span className="text-emerald-600 font-semibold flex items-center gap-1">
                                            <FaCheckCircle className="text-[10px]" /> Full attendance compliance
                                        </span>
                                    )}
                                </p>
                            </div>
                        </div>

                        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs flex flex-col justify-between">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Coursework Tasks</span>
                                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xs">
                                    <FaFileAlt />
                                </div>
                            </div>
                            <div className="mt-3">
                                <span className="text-2xl font-black text-gray-900">{summary.totalAssignments || 0}</span>
                                <p className="text-[11px] text-gray-400 mt-0.5">
                                    {summary.totalSubmissions || 0} submissions ({summary.submissionRate || 0}% rate)
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Division Breakdown Section */}
                    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <FaLayerGroup className="text-blue-600" size={14} />
                                <h2 className="text-sm font-black text-gray-900">Division Attendance Breakdown</h2>
                            </div>
                            <span className="text-xs text-gray-400 font-bold">{divisions.length} Cohort Divisions</span>
                        </div>

                        <div className="w-full overflow-x-auto">
                            <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                    <tr className="bg-gray-50/80 border-b border-gray-200/80 text-gray-400 uppercase text-[10px] font-bold tracking-wider">
                                        <th className="px-6 py-3.5 w-[28%]">Division</th>
                                        <th className="px-6 py-3.5 w-[16%]">Enrolled</th>
                                        <th className="px-6 py-3.5 w-[36%]">Average Attendance</th>
                                        <th className="px-6 py-3.5 w-[20%] text-left">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 font-medium">
                                    {divisions.length === 0 ? (
                                        <tr>
                                            <td colSpan="4" className="px-6 py-8 text-center text-gray-400">
                                                No division attendance logs recorded in active terms.
                                            </td>
                                        </tr>
                                    ) : (
                                        divisions.map((d, i) => {
                                            const att = parseFloat(d.avgAttendance);
                                            const isGood = att >= 75;
                                            return (
                                                <tr key={i} className="hover:bg-blue-50/20 transition-colors">
                                                    <td className="px-6 py-3.5 font-bold text-gray-900 w-[28%]">
                                                        Division {d.division}
                                                    </td>
                                                    <td className="px-6 py-3.5 text-gray-600 font-medium w-[16%]">
                                                        {d.studentCount} Students
                                                    </td>
                                                    <td className="px-6 py-3.5 w-[36%]">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-48 sm:w-56 bg-gray-100 rounded-full h-2 overflow-hidden shrink-0">
                                                                <div
                                                                    className={`h-full rounded-full transition-all duration-500 ${
                                                                        att >= 85 ? 'bg-emerald-500' : att >= 75 ? 'bg-blue-500' : 'bg-rose-500'
                                                                    }`}
                                                                    style={{ width: `${Math.min(att, 100)}%` }}
                                                                />
                                                            </div>
                                                            <span className="font-bold text-gray-800 font-mono text-xs">{d.avgAttendance}%</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-3.5 text-left w-[20%]">
                                                        {isGood ? (
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                                <FaCheckCircle size={9} /> Satisfactory
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                                                <FaExclamationTriangle size={9} /> Low Attendance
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

                    {/* Faculty Workload & Course Coverage Section */}
                    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <FaUserTie className="text-blue-600" size={14} />
                                <h2 className="text-sm font-black text-gray-900">Faculty Teaching & Course Coverage</h2>
                            </div>
                            <span className="text-xs text-gray-400 font-bold">{facultyWorkload.length} Faculty Members</span>
                        </div>

                        <div className="w-full overflow-x-auto">
                            <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                    <tr className="bg-gray-50/80 border-b border-gray-200/80 text-gray-400 uppercase text-[10px] font-bold tracking-wider">
                                        <th className="px-6 py-3.5 min-w-[200px]">Faculty Member</th>
                                        <th className="px-6 py-3.5 w-44">Position</th>
                                        <th className="px-6 py-3.5 w-32 text-center">Weekly Classes</th>
                                        <th className="px-6 py-3.5 min-w-[260px]">Assigned Subjects</th>
                                        <th className="px-6 py-3.5 w-44">Divisions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 font-medium">
                                    {facultyWorkload.length === 0 ? (
                                        <tr>
                                            <td colSpan="5" className="px-6 py-8 text-center text-gray-400">
                                                No faculty workload recorded in published timetables.
                                            </td>
                                        </tr>
                                    ) : (
                                        facultyWorkload.map((f, i) => (
                                            <tr key={i} className="hover:bg-blue-50/20 transition-colors">
                                                <td className="px-6 py-3.5 font-bold text-gray-900">
                                                    {f.name}
                                                </td>
                                                <td className="px-6 py-3.5 text-gray-600 font-semibold">
                                                    {f.position}
                                                </td>
                                                <td className="px-6 py-3.5 text-center">
                                                    <span className="inline-flex items-center px-2 py-0.5 bg-blue-50 text-blue-700 rounded-md font-bold">
                                                        {f.weeklyClasses} slots
                                                    </span>
                                                </td>
                                                <td className="px-6 py-3.5">
                                                    <div className="flex flex-wrap gap-1.5 max-w-[360px]">
                                                        {(f.subjects || []).map((s, si) => (
                                                            <span key={si} className="text-[11px] font-medium text-gray-700 bg-gray-100 border border-gray-200/60 px-2 py-0.5 rounded-md whitespace-normal leading-tight">
                                                                {s}
                                                            </span>
                                                        ))}
                                                        {(!f.subjects || f.subjects.length === 0) && (
                                                            <span className="text-gray-400 text-xs italic">None</span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-3.5">
                                                    <div className="flex flex-wrap gap-1">
                                                        {(f.divisions || []).map((d, di) => (
                                                            <span key={di} className="px-1.5 py-0.5 bg-gray-100 text-gray-700 rounded text-[10px] font-bold">
                                                                {d}
                                                            </span>
                                                        ))}
                                                        {(!f.divisions || f.divisions.length === 0) && (
                                                            <span className="text-gray-400 text-xs">—</span>
                                                        )}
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
