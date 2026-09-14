import React, { useEffect, useMemo, useState, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaPaperPlane,
    FaUnlock,
    FaTimes,
    FaEye,
    FaSearch,
    FaSync,
    FaClipboardCheck,
    FaUsers,
    FaCheckCircle,
    FaExclamationCircle,
    FaClock
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import {
    RESULTS_API,
    resultStatusConfig,
    StatusPill,
    formatDate,
    gradeColor
} from './ExamShared';

const PublishResults = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [sheets, setSheets] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [filterYear, setFilterYear] = useState('');
    const [filterSemester, setFilterSemester] = useState('');
    const [filterDepartment, setFilterDepartment] = useState('');
    const [filterStatus, setFilterStatus] = useState('');

    // Detail Modal (Read-only)
    const [viewingSheet, setViewingSheet] = useState(null);
    const [detailedResult, setDetailedResult] = useState(null);
    const [loadingDetail, setLoadingDetail] = useState(false);

    // Publish Confirmation Modal
    const [publishFor, setPublishFor] = useState(null);
    const [note, setNote] = useState('');
    const [publishing, setPublishing] = useState(false);

    // Reopen Confirmation Modal
    const [reopenTarget, setReopenTarget] = useState(null);
    const [reopening, setReopening] = useState(false);

    const loadSheets = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(RESULTS_API, config);
            setSheets(Array.isArray(res.data.results) ? res.data.results : []);
        } catch {
            toast.error('Failed to load result sheets');
            setSheets([]);
        } finally {
            setLoading(false);
        }
    }, [config]);

    useEffect(() => {
        loadSheets();
    }, [loadSheets]);

    // View Details Modal (Read-Only)
    const openViewModal = async (sheet) => {
        setViewingSheet(sheet);
        setLoadingDetail(true);
        try {
            const res = await axios.get(`${RESULTS_API}/${sheet._id}`, config);
            setDetailedResult(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load detailed result marks');
        } finally {
            setLoadingDetail(false);
        }
    };

    const closeViewModal = () => {
        setViewingSheet(null);
        setDetailedResult(null);
    };

    // Publish confirmation
    const handleConfirmPublish = async () => {
        if (!publishFor) return;
        setPublishing(true);
        try {
            const res = await axios.post(`${RESULTS_API}/${publishFor._id}/publish`, { note }, config);
            toast.success(`Results for ${res.data.subject} published successfully to students`);
            setPublishFor(null);
            setNote('');
            await loadSheets();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Publishing failed');
        } finally {
            setPublishing(false);
        }
    };

    // Reopen confirmation
    const handleConfirmReopen = async () => {
        if (!reopenTarget) return;
        setReopening(true);
        try {
            await axios.post(`${RESULTS_API}/${reopenTarget._id}/unfinalize`, {}, config);
            toast.success(`Result sheet for ${reopenTarget.subject} reopened for corrections`);
            setReopenTarget(null);
            await loadSheets();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to reopen result sheet');
        } finally {
            setReopening(false);
        }
    };

    // Extract dynamic dropdown options
    const departments = useMemo(() => [...new Set(sheets.map(s => s.department).filter(Boolean))].sort(), [sheets]);
    const academicYears = useMemo(() => [...new Set(sheets.map(s => s.academicYear).filter(Boolean))].sort(), [sheets]);

    // Filtered sheets
    const filteredSheets = useMemo(() => {
        return sheets.filter(s => {
            if (filterYear && s.academicYear !== filterYear) return false;
            if (filterSemester && String(s.semester) !== String(filterSemester)) return false;
            if (filterDepartment && s.department !== filterDepartment) return false;
            if (filterStatus) {
                if (filterStatus === 'ready' && s.status !== 'finalized') return false;
                if (filterStatus === 'published' && s.status !== 'published') return false;
                if (filterStatus === 'reopened' && s.status !== 'reopened') return false;
                if (filterStatus === 'in_progress' && !['prepared', 'under_review'].includes(s.status)) return false;
            }

            if (searchTerm.trim()) {
                const q = searchTerm.toLowerCase();
                const matchSubject = (s.subject || '').toLowerCase().includes(q);
                const matchCode = (s.subjectCode || '').toLowerCase().includes(q);
                const matchDiv = (s.division || '').toLowerCase().includes(q);
                const matchDept = (s.department || '').toLowerCase().includes(q);
                if (!matchSubject && !matchCode && !matchDiv && !matchDept) return false;
            }
            return true;
        });
    }, [sheets, filterYear, filterSemester, filterDepartment, filterStatus, searchTerm]);

    // KPI Metrics
    const metrics = useMemo(() => {
        const total = sheets.length;
        const ready = sheets.filter(s => s.status === 'finalized').length;
        const published = sheets.filter(s => s.status === 'published').length;
        const reopened = sheets.filter(s => s.status === 'reopened').length;
        return { ready, published, reopened, total };
    }, [sheets]);

    const resetFilters = () => {
        setSearchTerm('');
        setFilterYear('');
        setFilterSemester('');
        setFilterDepartment('');
        setFilterStatus('');
    };

    return (
        <div className="p-4 sm:p-6 space-y-5 max-w-7xl mx-auto bg-slate-50/50 min-h-screen">
            {/* Header */}
            <AdminPageHeader
                category="EXAMINATION OFFICER"
                title="Publish Results"
                description="Review finalized results and publish them to students."
                actions={
                    <button
                        type="button"
                        onClick={loadSheets}
                        disabled={loading}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50"
                    >
                        <FaSync className={loading ? 'animate-spin' : ''} />
                        <span>Refresh</span>
                    </button>
                }
            />

            {/* Compact Metric Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-blue-700 uppercase tracking-wide">Ready to Publish</span>
                        <span className="p-1.5 rounded-lg bg-blue-50 text-blue-700"><FaPaperPlane className="w-3.5 h-3.5" /></span>
                    </div>
                    <div className="mt-2 text-2xl font-bold text-blue-700">{metrics.ready}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Finalized & awaiting release</div>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-emerald-700 uppercase tracking-wide">Published</span>
                        <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700"><FaCheckCircle className="w-3.5 h-3.5" /></span>
                    </div>
                    <div className="mt-2 text-2xl font-bold text-emerald-700">{metrics.published}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Visible to students</div>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-amber-700 uppercase tracking-wide">Reopened</span>
                        <span className="p-1.5 rounded-lg bg-amber-50 text-amber-700"><FaClock className="w-3.5 h-3.5" /></span>
                    </div>
                    <div className="mt-2 text-2xl font-bold text-amber-700">{metrics.reopened}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Under correction / rework</div>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-600 uppercase tracking-wide">Total Result Sheets</span>
                        <span className="p-1.5 rounded-lg bg-slate-100 text-slate-600"><FaUsers className="w-3.5 h-3.5" /></span>
                    </div>
                    <div className="mt-2 text-2xl font-bold text-slate-800">{metrics.total}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">All course sheets</div>
                </div>
            </div>

            {/* Compact Toolbar */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                    {/* Search */}
                    <div className="relative lg:col-span-2">
                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                        <input
                            type="text"
                            placeholder="Search Subject / Code / Division..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-800 placeholder-slate-400"
                        />
                    </div>

                    {/* Academic Year */}
                    <div>
                        <select
                            value={filterYear}
                            onChange={(e) => setFilterYear(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-50/50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="">All Academic Years</option>
                            {academicYears.map(yr => (
                                <option key={yr} value={yr}>{yr}</option>
                            ))}
                        </select>
                    </div>

                    {/* Semester */}
                    <div>
                        <select
                            value={filterSemester}
                            onChange={(e) => setFilterSemester(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-50/50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="">All Semesters</option>
                            {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                                <option key={s} value={s}>Semester {s}</option>
                            ))}
                        </select>
                    </div>

                    {/* Department */}
                    <div>
                        <select
                            value={filterDepartment}
                            onChange={(e) => setFilterDepartment(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-50/50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 truncate"
                        >
                            <option value="">All Departments</option>
                            {departments.map(dept => (
                                <option key={dept} value={dept}>{dept}</option>
                            ))}
                        </select>
                    </div>

                    {/* Status */}
                    <div>
                        <select
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-50/50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="">All Statuses</option>
                            <option value="ready">Ready to Publish</option>
                            <option value="published">Published</option>
                            <option value="reopened">Reopened</option>
                            <option value="in_progress">In Progress (Not Ready)</option>
                        </select>
                    </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs text-slate-500">
                    <span>
                        Showing <span className="font-semibold text-slate-800">{filteredSheets.length}</span> result sheets
                    </span>
                    <button
                        type="button"
                        onClick={resetFilters}
                        className="px-2.5 py-1 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                    >
                        Reset Filters
                    </button>
                </div>
            </div>

            {/* Publish Results Table */}
            <div className="bg-white border border-slate-200/80 rounded-xl shadow-sm overflow-hidden">
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                        <FaSync className="w-5 h-5 animate-spin mb-2" />
                        <span className="text-xs">Loading result sheets...</span>
                    </div>
                ) : filteredSheets.length === 0 ? (
                    <div className="py-14 text-center text-slate-500 text-xs">
                        No result sheets found matching filters. Finalize result sheets in Results Management to publish them.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                                    <th className="px-4 py-3">Subject & Code</th>
                                    <th className="px-3 py-3">Division</th>
                                    <th className="px-3 py-3">Semester</th>
                                    <th className="px-3 py-3">Academic Year</th>
                                    <th className="px-3 py-3 text-center">Students</th>
                                    <th className="px-3 py-3 text-center">Pass Rate</th>
                                    <th className="px-3 py-3">Status</th>
                                    <th className="px-3 py-3">Published Date</th>
                                    <th className="px-4 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredSheets.map(s => {
                                    const isReady = s.status === 'finalized';
                                    const isPublished = s.status === 'published';

                                    return (
                                        <tr key={s._id} className="hover:bg-slate-50/60 transition-colors">
                                            {/* Subject & Code */}
                                            <td className="px-4 py-2.5">
                                                <div className="font-semibold text-slate-800">
                                                    {s.subject}
                                                </div>
                                                <div className="text-[11px] text-slate-400 font-mono">
                                                    {s.subjectCode || '—'} · {s.department}
                                                </div>
                                            </td>

                                            {/* Division */}
                                            <td className="px-3 py-2.5 font-medium text-slate-700">
                                                {s.division}
                                            </td>

                                            {/* Semester */}
                                            <td className="px-3 py-2.5 text-slate-600">
                                                Sem {s.semester}
                                            </td>

                                            {/* Academic Year */}
                                            <td className="px-3 py-2.5 text-slate-600">
                                                {s.academicYear}
                                            </td>

                                            {/* Students */}
                                            <td className="px-3 py-2.5 text-center">
                                                <div className="font-semibold text-slate-800">{s.totalStudents}</div>
                                                <div className="text-[10px] text-slate-400">
                                                    <span className="text-emerald-600 font-medium">{s.pass}P</span> / <span className="text-rose-600 font-medium">{s.fail}F</span>
                                                </div>
                                            </td>

                                            {/* Pass Rate */}
                                            <td className="px-3 py-2.5 text-center font-bold text-slate-700">
                                                {s.passRate}%
                                            </td>

                                            {/* Status */}
                                            <td className="px-3 py-2.5">
                                                <StatusPill status={s.status} map={resultStatusConfig} />
                                            </td>

                                            {/* Published Date */}
                                            <td className="px-3 py-2.5 text-slate-500 font-mono text-[11px]">
                                                {s.publishedAt ? formatDate(s.publishedAt) : '—'}
                                            </td>

                                            {/* Action */}
                                            <td className="px-4 py-2.5 text-right">
                                                <div className="inline-flex items-center justify-end gap-1.5">
                                                    {/* View Eye Icon */}
                                                    <button
                                                        type="button"
                                                        onClick={() => openViewModal(s)}
                                                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                        title="View finalized result sheet"
                                                    >
                                                        <FaEye className="w-3.5 h-3.5" />
                                                    </button>

                                                    {/* Publish button ONLY for Ready to Publish */}
                                                    {isReady ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setPublishFor(s);
                                                                setNote('');
                                                            }}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors shadow-xs"
                                                            title="Publish results to eligible students"
                                                        >
                                                            <FaPaperPlane className="w-2.5 h-2.5" />
                                                            <span>Publish</span>
                                                        </button>
                                                    ) : isPublished ? (
                                                        /* Reopen for Published sheets */
                                                        <button
                                                            type="button"
                                                            onClick={() => setReopenTarget(s)}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md transition-colors"
                                                            title="Reopen for correction"
                                                        >
                                                            <FaUnlock className="w-2.5 h-2.5" />
                                                            <span>Reopen</span>
                                                        </button>
                                                    ) : (
                                                        <span className="text-[11px] text-slate-400 font-medium italic">
                                                            Not ready
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Read-Only Result Details Modal */}
            {viewingSheet && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                        {/* Header */}
                        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
                                    <FaClipboardCheck className="text-blue-600" />
                                    <span>{viewingSheet.subject}</span>
                                    <span className="font-mono text-xs text-slate-500 font-normal">({viewingSheet.subjectCode || '—'})</span>
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {viewingSheet.department} · {viewingSheet.division} · Semester {viewingSheet.semester} ({viewingSheet.academicYear})
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closeViewModal}
                                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                            >
                                <FaTimes className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Summary Strip */}
                        <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200/80 grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs">
                            <div>
                                <span className="text-[10px] font-bold text-slate-400 block uppercase">Status</span>
                                <StatusPill status={viewingSheet.status} map={resultStatusConfig} />
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-slate-400 block uppercase">Students</span>
                                <span className="font-bold text-slate-800">{viewingSheet.totalStudents}</span>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-slate-400 block uppercase">Passed</span>
                                <span className="font-bold text-emerald-700">{viewingSheet.pass}</span>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-slate-400 block uppercase">Failed</span>
                                <span className="font-bold text-rose-600">{viewingSheet.fail}</span>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-slate-400 block uppercase">Pass Rate</span>
                                <span className="font-bold text-blue-700">{viewingSheet.passRate}%</span>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-slate-400 block uppercase">Average Score</span>
                                <span className="font-bold text-slate-800">{viewingSheet.average}</span>
                            </div>
                        </div>

                        {/* Student Marks Table */}
                        <div className="p-5 overflow-y-auto flex-1">
                            {loadingDetail ? (
                                <div className="py-12 text-center text-slate-400">
                                    <FaSync className="w-5 h-5 animate-spin mx-auto mb-2" />
                                    <span className="text-xs">Loading student roster and marks...</span>
                                </div>
                            ) : (!detailedResult?.entries || detailedResult.entries.length === 0) ? (
                                <p className="text-xs text-slate-400 italic text-center py-8">No student mark entries recorded.</p>
                            ) : (
                                <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase">
                                            <th className="px-3.5 py-2.5">Roll No</th>
                                            <th className="px-3.5 py-2.5">Student</th>
                                            <th className="px-3.5 py-2.5 text-center">Internal</th>
                                            <th className="px-3.5 py-2.5 text-center">Exam</th>
                                            <th className="px-3.5 py-2.5 text-center">Total</th>
                                            <th className="px-3.5 py-2.5 text-center">Grade</th>
                                            <th className="px-3.5 py-2.5 text-center">Result</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {detailedResult.entries.map((entry, idx) => (
                                            <tr key={entry.student || idx} className="hover:bg-slate-50/70">
                                                <td className="px-3.5 py-2 font-mono text-slate-600">
                                                    {entry.studentDetails?.rollNumber || entry.rollNumber || '—'}
                                                </td>
                                                <td className="px-3.5 py-2 font-medium text-slate-800">
                                                    {entry.studentDetails?.name || entry.studentName}
                                                </td>
                                                <td className="px-3.5 py-2 text-center text-slate-700">
                                                    {entry.internalMarks != null ? `${entry.internalMarks} / ${entry.internalMax || 25}` : <span className="text-slate-400 italic">Not entered</span>}
                                                </td>
                                                <td className="px-3.5 py-2 text-center font-semibold text-slate-700">
                                                    {entry.examMarks != null ? `${entry.examMarks} / ${entry.examMax || 100}` : <span className="text-slate-400 italic">Not entered</span>}
                                                </td>
                                                <td className="px-3.5 py-2 text-center font-bold text-slate-800">
                                                    {entry.examMarks != null ? `${entry.total} / ${entry.outOf}` : '—'}
                                                </td>
                                                <td className="px-3.5 py-2 text-center font-bold text-blue-700">
                                                    {entry.grade || '—'}
                                                </td>
                                                <td className="px-3.5 py-2 text-center">
                                                    <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                                                        entry.result === 'PASS'
                                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                                                    }`}>
                                                        {entry.result}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/50 flex justify-end">
                            <button
                                type="button"
                                onClick={closeViewModal}
                                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors shadow-sm"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Publish Confirmation Modal */}
            {publishFor && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-200 p-5 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                                <FaPaperPlane className="text-blue-600" />
                                <span>Publish Result</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setPublishFor(null)}
                                className="text-slate-400 hover:text-slate-600 p-1"
                            >
                                <FaTimes className="w-3.5 h-3.5" />
                            </button>
                        </div>

                        <div className="bg-slate-50 rounded-lg p-3.5 text-xs text-slate-700 space-y-1.5 mb-3 border border-slate-200/80">
                            <div className="font-bold text-sm text-slate-900">{publishFor.subject}</div>
                            <div className="font-mono text-slate-500">{publishFor.subjectCode || '—'}</div>
                            <div className="text-slate-600">{publishFor.division} · Semester {publishFor.semester} ({publishFor.academicYear})</div>
                            <div className="pt-2 border-t border-slate-200/80 grid grid-cols-4 gap-2 text-center text-[11px]">
                                <div>
                                    <span className="text-slate-400 block text-[10px]">Students</span>
                                    <span className="font-bold text-slate-800">{publishFor.totalStudents}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-[10px]">Passed</span>
                                    <span className="font-bold text-emerald-700">{publishFor.pass}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-[10px]">Failed</span>
                                    <span className="font-bold text-rose-600">{publishFor.fail}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-[10px]">Pass Rate</span>
                                    <span className="font-bold text-blue-700">{publishFor.passRate}%</span>
                                </div>
                            </div>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed mb-3">
                            Publishing will make these results visible to eligible students on their student dashboards.
                        </p>

                        <div className="mb-4">
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Publication Note (Optional)
                            </label>
                            <textarea
                                rows={2}
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                placeholder="e.g. Official result published. Revaluation requests open for 7 days."
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50/50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => setPublishFor(null)}
                                className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmPublish}
                                disabled={publishing}
                                className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-sm disabled:opacity-50"
                            >
                                {publishing ? 'Publishing...' : 'Publish Results'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Reopen Confirmation Modal */}
            {reopenTarget && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-200 p-5 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                                <FaUnlock className="text-amber-600" />
                                <span>Reopen Result Sheet</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setReopenTarget(null)}
                                className="text-slate-400 hover:text-slate-600 p-1"
                            >
                                <FaTimes className="w-3.5 h-3.5" />
                            </button>
                        </div>

                        <div className="bg-amber-50/60 rounded-lg p-3 text-xs text-amber-900 space-y-1 mb-3 border border-amber-200/80">
                            <div><b>Course:</b> {reopenTarget.subject} ({reopenTarget.subjectCode || '—'})</div>
                            <div><b>Class:</b> {reopenTarget.division} · Semester {reopenTarget.semester}</div>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed mb-4">
                            Reopening will withdraw this sheet from published visibility so that corrections can be reviewed and edited in Results Management before republishing.
                        </p>

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => setReopenTarget(null)}
                                className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmReopen}
                                disabled={reopening}
                                className="px-4 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors shadow-sm disabled:opacity-50"
                            >
                                {reopening ? 'Reopening...' : 'Reopen for Correction'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PublishResults;