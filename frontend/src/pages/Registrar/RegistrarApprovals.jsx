import { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSearch, FaSync, FaCheck, FaTimes, FaExclamationTriangle,
    FaClipboardCheck, FaBook, FaFileCsv, FaEye, FaHourglassHalf
} from 'react-icons/fa';

const API = `${API_BASE_URL}`;

const STATUS_META = {
    submitted: { label: 'Pending', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    approved: { label: 'Approved', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    rejected: { label: 'Rejected', cls: 'bg-red-50 text-red-700 border-red-200' },
};

const RegistrarApprovals = () => {
    const [registrations, setRegistrations] = useState([]);
    const [counts, setCounts] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [unauthorized, setUnauthorized] = useState(false);

    // Filters
    const [activeTab, setActiveTab] = useState('submitted');
    const [search, setSearch] = useState('');
    const [academicYear, setAcademicYear] = useState('');
    const [semester, setSemester] = useState('');
    const [program, setProgram] = useState('');
    const [course, setCourse] = useState('');
    const [department, setDepartment] = useState('');

    // Filter lists
    const [programsList, setProgramsList] = useState([]);
    const [coursesList, setCoursesList] = useState([]);
    const [departmentsList, setDepartmentsList] = useState([]);
    const [academicYears, setAcademicYears] = useState([]);

    // Review Modal
    const [selected, setSelected] = useState(null);
    const [reviewOpen, setReviewOpen] = useState(false);
    const [rejectOpen, setRejectOpen] = useState(false);
    const [rejectReason, setRejectReason] = useState('');
    const [acting, setActing] = useState(false);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchFilterOptions = useCallback(async () => {
        try {
            const [progRes, courseRes, deptRes] = await Promise.all([
                axios.get(`${API}/api/academic-master/programs`, config).catch(() => ({ data: [] })),
                axios.get(`${API}/api/academic-master/courses`, config).catch(() => ({ data: [] })),
                axios.get(`${API}/api/academic-master/departments`, config).catch(() => ({ data: [] })),
            ]);
            setProgramsList(progRes.data || []);
            setCoursesList(courseRes.data || []);
            setDepartmentsList(deptRes.data || []);
            try {
                const yearDocRes = await axios.get(`${API}/api/calendar/years`, config);
                const labels = (yearDocRes.data || []).map((y) => y.label).filter(Boolean);
                setAcademicYears(labels);
            } catch (e) {
                setAcademicYears([]);
            }
        } catch (e) {
            console.error('Error loading filter options', e);
        }
    }, []);

    const fetchRegistrations = useCallback(async () => {
        setLoading(true);
        setError(null);
        setUnauthorized(false);
        try {
            const params = {};
            if (activeTab) params.status = activeTab;
            if (search.trim()) params.search = search.trim();
            if (academicYear) params.academicYear = academicYear;
            if (semester) params.semester = semester;
            if (program) params.program = program;
            if (course) params.course = course;
            if (department) params.department = department;

            const res = await axios.get(`${API}/api/registrar/registrations`, { ...config, params });
            const data = res.data || {};
            setRegistrations(data.registrations || []);
            setCounts(data.counts || { total: 0, pending: 0, approved: 0, rejected: 0 });
        } catch (e) {
            if (e.response?.status === 403) {
                setUnauthorized(true);
                setError('You are not authorized to view or approve registrations.');
            } else {
                setError(e.response?.data?.message || 'Failed to load registrations.');
            }
        } finally {
            setLoading(false);
        }
    }, [activeTab, search, academicYear, semester, program, course, department]);

    useEffect(() => {
        fetchFilterOptions();
        fetchRegistrations();
    }, [fetchFilterOptions, fetchRegistrations]);

    const selectTab = (tabKey) => {
        setActiveTab(tabKey);
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchRegistrations();
    };

    const handleReset = () => {
        setSearch('');
        setAcademicYear('');
        setSemester('');
        setProgram('');
        setCourse('');
        setDepartment('');
        setTimeout(() => fetchRegistrations(), 50);
    };

    const openReview = (reg) => {
        setSelected(reg);
        setReviewOpen(true);
    };

    const handleApprove = async () => {
        if (!selected) return;
        setActing(true);
        try {
            const res = await axios.post(`${API}/api/registrar/registrations/${selected._id}/approve`, {}, config);
            toast.success(res.data?.message || 'Registration approved');
            setReviewOpen(false);
            setSelected(null);
            fetchRegistrations();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to approve registration');
        } finally {
            setActing(false);
        }
    };

    const handleReject = async (e) => {
        e.preventDefault();
        if (!selected) return;
        if (!rejectReason.trim()) {
            toast.error('Please enter a rejection reason');
            return;
        }
        setActing(true);
        try {
            const res = await axios.post(`${API}/api/registrar/registrations/${selected._id}/reject`, { rejectionReason: rejectReason }, config);
            toast.success(res.data?.message || 'Registration rejected');
            setRejectOpen(false);
            setReviewOpen(false);
            setSelected(null);
            setRejectReason('');
            fetchRegistrations();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to reject registration');
        } finally {
            setActing(false);
        }
    };

    const handleExportCSV = () => {
        if (!registrations.length) {
            toast.info('No registrations to export');
            return;
        }
        const headers = ['Student Name', 'Enrollment No', 'Email', 'Program', 'Course', 'Department', 'Year', 'Semester', 'Division', 'Academic Year', 'Subjects Count', 'Status', 'Submitted At'];
        const rows = [headers];
        registrations.forEach((r) => {
            rows.push([
                `"${r.student?.name || ''}"`,
                `"${r.student?.enrollmentNo || ''}"`,
                `"${r.student?.email || ''}"`,
                `"${r.program || ''}"`,
                `"${r.course || ''}"`,
                `"${r.department || ''}"`,
                r.year || '',
                r.semester || '',
                `"${r.division || ''}"`,
                `"${r.academicYear || ''}"`,
                (r.subjects || []).length,
                r.status || '',
                r.submittedAt ? new Date(r.submittedAt).toISOString() : '',
            ]);
        });
        const csv = rows.map((row) => row.join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `Registrations_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success('Registration records exported');
    };

    const statusBadge = (s) => {
        const meta = STATUS_META[s] || STATUS_META.submitted;
        return <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${meta.cls}`}>{meta.label}</span>;
    };

    const filterActive = Boolean(search || academicYear || semester || program || course || department);

    return (
        <div className="space-y-4">
            {/* Compact Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-200">
                <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Registrar Office</div>
                    <h1 className="text-xl font-bold text-gray-900 tracking-tight mt-0.5">Approve Registrations</h1>
                    <p className="text-gray-500 text-xs mt-0.5">Review, verify, and approve or reject student semester registrations.</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={handleExportCSV}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-md text-xs font-semibold shadow-xs transition-colors"
                    >
                        <FaFileCsv className="text-emerald-600" size={12} /> Export
                    </button>
                    <button
                        onClick={fetchRegistrations}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-md text-xs font-semibold shadow-xs transition-colors"
                    >
                        <FaSync className={loading ? 'animate-spin text-blue-600' : 'text-gray-500'} size={11} /> Refresh
                    </button>
                </div>
            </div>

            {unauthorized ? (
                <div className="bg-red-50 border border-red-200 rounded-lg p-8 text-center">
                    <FaExclamationTriangle className="mx-auto text-3xl text-red-400 mb-2" />
                    <h3 className="text-base font-bold text-red-800">Access Forbidden</h3>
                    <p className="text-xs text-red-600 mt-1">You are not authorized to review registrations (403).</p>
                </div>
            ) : (
                <>
                    {/* Compact Status Summary Tabs */}
                    <div className="flex flex-wrap gap-2">
                        {[
                            { key: 'submitted', label: 'Pending Review', count: counts.pending, activeCls: 'bg-amber-600 text-white border-amber-600', inactiveCls: 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50' },
                            { key: 'approved', label: 'Approved', count: counts.approved, activeCls: 'bg-emerald-600 text-white border-emerald-600', inactiveCls: 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50' },
                            { key: 'rejected', label: 'Rejected', count: counts.rejected, activeCls: 'bg-red-600 text-white border-red-600', inactiveCls: 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50' },
                            { key: '', label: 'All Registrations', count: counts.total, activeCls: 'bg-gray-800 text-white border-gray-800', inactiveCls: 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50' },
                        ].map((tab) => (
                            <button
                                key={tab.key || 'all'}
                                onClick={() => selectTab(tab.key)}
                                className={`px-3 py-1.5 rounded-md border text-xs font-semibold transition-all inline-flex items-center gap-2 shadow-xs ${
                                    activeTab === tab.key ? tab.activeCls : tab.inactiveCls
                                }`}
                            >
                                <span>{tab.label}</span>
                                <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${activeTab === tab.key ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'}`}>
                                    {tab.count}
                                </span>
                            </button>
                        ))}
                    </div>

                    {/* Compact Filter Toolbar */}
                    <div className="bg-white rounded-lg p-3 border border-gray-200 shadow-xs space-y-2.5">
                        <form onSubmit={handleSearchSubmit} className="flex gap-2">
                            <div className="relative flex-1">
                                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={12} />
                                <input
                                    type="text"
                                    placeholder="Search by student name, enrollment number, or email..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="w-full pl-9 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-md text-xs font-medium focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition"
                                />
                            </div>
                            <button
                                type="submit"
                                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-semibold transition shadow-xs"
                            >
                                Search
                            </button>
                            {filterActive && (
                                <button
                                    type="button"
                                    onClick={handleReset}
                                    className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md text-xs font-semibold transition"
                                >
                                    Reset
                                </button>
                            )}
                        </form>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 pt-2 border-t border-gray-100">
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Academic Year</label>
                                <select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded text-xs font-medium text-gray-700 outline-none">
                                    <option value="">All</option>
                                    {academicYears.map((y) => <option key={y} value={y}>{y}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Semester</label>
                                <select value={semester} onChange={(e) => setSemester(e.target.value)} className="w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded text-xs font-medium text-gray-700 outline-none">
                                    <option value="">All</option>
                                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Sem {s}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Program</label>
                                <select value={program} onChange={(e) => setProgram(e.target.value)} className="w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded text-xs font-medium text-gray-700 outline-none">
                                    <option value="">All</option>
                                    {programsList.map((p) => <option key={p._id || p.name} value={p.name}>{p.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Course</label>
                                <select value={course} onChange={(e) => setCourse(e.target.value)} className="w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded text-xs font-medium text-gray-700 outline-none">
                                    <option value="">All</option>
                                    {coursesList.map((c) => <option key={c._id || c.name} value={c.name}>{c.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Department</label>
                                <select value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded text-xs font-medium text-gray-700 outline-none">
                                    <option value="">All</option>
                                    {departmentsList.map((d) => <option key={d._id || d.name} value={d.name}>{d.name}</option>)}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Dense Registrations Table */}
                    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-xs">
                        <div className="px-4 py-2.5 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                            <span className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                                Registrations ({registrations.length})
                            </span>
                            <span className="text-[11px] text-gray-400">
                                Click the view icon to review submission
                            </span>
                        </div>

                        {loading ? (
                            <div className="p-12 flex flex-col items-center justify-center text-gray-400">
                                <div className="w-7 h-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-2" />
                                <p className="text-xs font-medium">Loading registrations...</p>
                            </div>
                        ) : error ? (
                            <div className="p-10 text-center text-gray-500">
                                <FaExclamationTriangle className="mx-auto text-3xl mb-2 text-red-400" />
                                <p className="text-xs font-semibold text-red-600">{error}</p>
                            </div>
                        ) : registrations.length === 0 ? (
                            <div className="p-12 text-center text-gray-400">
                                <FaClipboardCheck className="mx-auto text-3xl mb-2 text-gray-300" />
                                <p className="text-xs font-semibold text-gray-700">No Registrations Found</p>
                                <p className="text-[11px] text-gray-400 mt-0.5">
                                    {activeTab === 'submitted'
                                        ? 'All submitted registrations have been reviewed.'
                                        : 'Try adjusting your search or filters.'}
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-gray-50/80 text-gray-600 font-bold uppercase tracking-wider text-[10px] border-b border-gray-200">
                                            <th className="py-2.5 px-3">Student</th>
                                            <th className="py-2.5 px-3">Enrollment</th>
                                            <th className="py-2.5 px-3">Program / Course</th>
                                            <th className="py-2.5 px-3">Department</th>
                                            <th className="py-2.5 px-3">Year / Sem</th>
                                            <th className="py-2.5 px-3">Academic Year</th>
                                            <th className="py-2.5 px-3">Subjects</th>
                                            <th className="py-2.5 px-3">Submitted</th>
                                            <th className="py-2.5 px-3">Status</th>
                                            <th className="py-2.5 px-3 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 text-gray-700">
                                        {registrations.map((r) => (
                                            <tr key={r._id} className="hover:bg-blue-50/40 transition-colors">
                                                <td className="py-2.5 px-3 font-semibold text-gray-900">{r.student?.name || 'Not assigned'}</td>
                                                <td className="py-2.5 px-3 font-mono font-semibold text-blue-700">{r.student?.enrollmentNo || 'Pending'}</td>
                                                <td className="py-2.5 px-3">
                                                    <span className="px-1.5 py-0.2 bg-gray-100 text-gray-700 font-bold rounded text-[10px] mr-1">{r.program || 'UG'}</span>
                                                    <span className="font-medium">{r.course || 'B.Tech'}</span>
                                                </td>
                                                <td className="py-2.5 px-3 font-medium">{r.department || 'Not assigned'}</td>
                                                <td className="py-2.5 px-3 text-[11px]">Y{r.year || '-'} / S{r.semester || '-'}</td>
                                                <td className="py-2.5 px-3 text-[11px]">{r.academicYear || '-'}</td>
                                                <td className="py-2.5 px-3 text-gray-500">{(r.subjects || []).length} subjects</td>
                                                <td className="py-2.5 px-3 text-gray-500 text-[11px]">{r.submittedAt ? new Date(r.submittedAt).toLocaleDateString() : '-'}</td>
                                                <td className="py-2.5 px-3">{statusBadge(r.status)}</td>
                                                <td className="py-2.5 px-3 text-center">
                                                    <button 
                                                        onClick={() => openReview(r)} 
                                                        className="p-1.5 bg-white border border-gray-200 hover:border-blue-400 hover:bg-blue-50 text-blue-600 rounded-md transition-colors inline-flex items-center justify-center shadow-xs"
                                                        title="View details"
                                                        aria-label="View details"
                                                    >
                                                        <FaEye size={13} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* Review Modal */}
            {reviewOpen && selected && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-xs">
                    <div className="bg-white w-full max-w-2xl rounded-xl shadow-xl overflow-hidden border border-gray-200 flex flex-col">
                        <div className="p-4 bg-white border-b border-gray-200 flex justify-between items-start">
                            <div>
                                <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Semester Registration Review</div>
                                <h3 className="text-base font-bold text-gray-900 mt-0.5">{selected.student?.name}</h3>
                                <p className="text-gray-500 text-xs font-mono mt-0.5">{selected.student?.enrollmentNo} · {selected.student?.email}</p>
                            </div>
                            <button onClick={() => setReviewOpen(false)} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition"><FaTimes size={14} /></button>
                        </div>
                        <div className="p-4 space-y-3 max-h-[65vh] overflow-y-auto bg-gray-50/40 text-xs">
                            <div className="flex items-center justify-between p-2.5 bg-white rounded-lg border border-gray-200">
                                <span className="text-gray-500 font-medium">Submission Status</span>
                                <div className="flex items-center gap-2">
                                    {statusBadge(selected.status)}
                                    <span className="text-[10px] text-gray-400">
                                        Submitted {selected.submittedAt ? new Date(selected.submittedAt).toLocaleDateString() : '-'}
                                    </span>
                                </div>
                            </div>

                            {selected.rejectionReason && (
                                <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg">
                                    <div className="text-[10px] font-bold uppercase text-red-600">Rejection Reason</div>
                                    <p className="text-xs text-red-700 mt-0.5">{selected.rejectionReason}</p>
                                </div>
                            )}

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                <div className="p-2.5 bg-white rounded-lg border border-gray-200">
                                    <div className="text-[10px] font-bold uppercase text-gray-400">Academic Year</div>
                                    <div className="text-xs font-semibold text-gray-800 mt-0.5">{selected.academicYear || '-'}</div>
                                </div>
                                <div className="p-2.5 bg-white rounded-lg border border-gray-200">
                                    <div className="text-[10px] font-bold uppercase text-gray-400">Program / Course</div>
                                    <div className="text-xs font-semibold text-gray-800 mt-0.5">{selected.program || 'UG'} · {selected.course || 'N/A'}</div>
                                </div>
                                <div className="p-2.5 bg-white rounded-lg border border-gray-200">
                                    <div className="text-[10px] font-bold uppercase text-gray-400">Department</div>
                                    <div className="text-xs font-semibold text-gray-800 mt-0.5">{selected.department || 'Not assigned'}</div>
                                </div>
                                <div className="p-2.5 bg-white rounded-lg border border-gray-200">
                                    <div className="text-[10px] font-bold uppercase text-gray-400">Specialization</div>
                                    <div className="text-xs font-semibold text-purple-700 mt-0.5">{selected.specialization || 'Core'}</div>
                                </div>
                                <div className="p-2.5 bg-white rounded-lg border border-gray-200">
                                    <div className="text-[10px] font-bold uppercase text-gray-400">Year / Semester</div>
                                    <div className="text-xs font-semibold text-gray-800 mt-0.5">Year {selected.year || '-'} / Sem {selected.semester || '-'}</div>
                                </div>
                                <div className="p-2.5 bg-white rounded-lg border border-gray-200">
                                    <div className="text-[10px] font-bold uppercase text-gray-400">Division</div>
                                    <div className="text-xs font-semibold text-gray-800 mt-0.5">{selected.division || 'Not assigned'}</div>
                                </div>
                            </div>

                            <div className="p-2.5 bg-white rounded-lg border border-gray-200">
                                <div className="text-[10px] font-bold uppercase text-gray-500 mb-1.5 flex items-center gap-1">
                                    <FaBook className="text-blue-600" /> Selected Subjects ({selected.subjects?.length || 0})
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {selected.subjects?.length ? selected.subjects.map((s, i) => (
                                        <span key={i} className="px-2 py-0.5 bg-blue-50 text-blue-800 border border-blue-100 rounded text-[11px] font-medium">
                                            {s.subjectCode} · {s.subjectName}
                                        </span>
                                    )) : <span className="text-xs text-gray-400 italic">No subjects selected</span>}
                                </div>
                            </div>
                        </div>

                        <div className="p-3 bg-white border-t border-gray-200 flex justify-end gap-2">
                            {selected.status === 'submitted' && (
                                <>
                                    <button
                                        onClick={() => setRejectOpen(true)}
                                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-red-50 border border-red-200 hover:bg-red-100 text-red-700 rounded-md text-xs font-semibold transition"
                                    >
                                        <FaTimes size={11} /> Reject
                                    </button>
                                    <button
                                        onClick={handleApprove}
                                        disabled={acting}
                                        className="flex items-center gap-1.5 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-md text-xs font-semibold transition shadow-xs"
                                    >
                                        <FaCheck size={11} /> {acting ? 'Approving...' : 'Approve Registration'}
                                    </button>
                                </>
                            )}
                            <button
                                onClick={() => setReviewOpen(false)}
                                className="px-3.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md text-xs font-semibold transition"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Reject Modal */}
            {rejectOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-xs">
                    <div className="bg-white w-full max-w-md rounded-xl shadow-xl overflow-hidden border border-gray-200 flex flex-col">
                        <div className="p-4 bg-white border-b border-gray-200 flex justify-between items-center">
                            <div>
                                <h3 className="text-sm font-bold text-red-700">Reject Registration</h3>
                                <p className="text-gray-500 text-[11px] mt-0.5">{selected.student?.name}</p>
                            </div>
                            <button onClick={() => setRejectOpen(false)} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition"><FaTimes size={14} /></button>
                        </div>
                        <form onSubmit={handleReject} className="p-4 space-y-3 text-xs">
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
                                    Rejection Reason <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    value={rejectReason}
                                    onChange={(e) => setRejectReason(e.target.value)}
                                    rows={3}
                                    placeholder="Explain why this registration is being rejected..."
                                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-md text-xs outline-none focus:bg-white focus:border-red-400 transition"
                                />
                            </div>
                            <p className="text-[11px] text-gray-400">The student will be notified with this reason.</p>
                            <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                                <button type="button" onClick={() => setRejectOpen(false)} className="px-3.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md text-xs font-semibold transition">Cancel</button>
                                <button type="submit" disabled={acting} className="flex items-center gap-1.5 px-4 py-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white rounded-md text-xs font-semibold transition shadow-xs">
                                    <FaTimes size={11} /> {acting ? 'Rejecting...' : 'Confirm Reject'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RegistrarApprovals;
