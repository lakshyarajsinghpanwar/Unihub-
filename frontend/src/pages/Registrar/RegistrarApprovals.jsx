import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaClipboardCheck, FaSearch, FaSync, FaCheck, FaTimes, FaEye,
    FaExclamationTriangle, FaFileCsv, FaHourglassHalf, FaUserGraduate, FaBook
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const STATUS_META = {
    submitted: { label: 'Pending', cls: 'bg-yellow-100 text-yellow-700' },
    approved: { label: 'Approved', cls: 'bg-green-100 text-green-700' },
    rejected: { label: 'Rejected', cls: 'bg-red-100 text-red-700' },
};

const TABS = [
    { key: 'submitted', label: 'Pending', color: 'yellow' },
    { key: 'approved', label: 'Approved', color: 'green' },
    { key: 'rejected', label: 'Rejected', color: 'red' },
    { key: '', label: 'All', color: 'gray' },
];

const TAB_ACTIVE = {
    submitted: 'bg-yellow-100 text-yellow-700 border-yellow-300',
    approved: 'bg-green-100 text-green-700 border-green-300',
    rejected: 'bg-red-100 text-red-700 border-red-300',
    '': 'bg-gray-100 text-gray-700 border-gray-300',
};

const RegistrarApprovals = () => {
    const [registrations, setRegistrations] = useState([]);
    const [pendingCount, setPendingCount] = useState(0);
    const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0, total: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [unauthorized, setUnauthorized] = useState(false);

    // Status tab (single source of truth for the status filter; default = Pending)
    const [activeTab, setActiveTab] = useState('submitted');

    // Filters
    const [search, setSearch] = useState('');
    const [appliedSearch, setAppliedSearch] = useState('');
    const [academicYear, setAcademicYear] = useState('');
    const [semester, setSemester] = useState('');
    const [program, setProgram] = useState('');
    const [course, setCourse] = useState('');
    const [department, setDepartment] = useState('');
    const [academicYears, setAcademicYears] = useState([]);

    // Academic structure options (DB-backed, dependent)
    const [programsList, setProgramsList] = useState([]);
    const [coursesList, setCoursesList] = useState([]);
    const [departmentsList, setDepartmentsList] = useState([]);

    // Detail + reject modals
    const [selected, setSelected] = useState(null);
    const [reviewOpen, setReviewOpen] = useState(false);
    const [rejectOpen, setRejectOpen] = useState(false);
    const [rejectReason, setRejectReason] = useState('');
    const [acting, setActing] = useState(false);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const loadAcademicYears = useCallback(async () => {
        try {
            const res = await axios.get(`${API}/api/calendar/years`, config);
            setAcademicYears((res.data || []).map((y) => y.label).filter(Boolean));
        } catch (e) {
            setAcademicYears([]);
        }
    }, []);

    const loadPrograms = useCallback(async () => {
        try {
            const res = await axios.get(`${API}/api/academic-master/programs`, config);
            setProgramsList(res.data || []);
        } catch (e) {
            setProgramsList([]);
        }
    }, []);

    const loadCourses = useCallback(async () => {
        try {
            const res = await axios.get(`${API}/api/academic-master/courses`, {
                ...config, params: program ? { program } : {},
            });
            setCoursesList(res.data || []);
        } catch (e) {
            setCoursesList([]);
        }
    }, [program]);

    const loadDepartments = useCallback(async () => {
        try {
            const res = await axios.get(`${API}/api/academic-master/departments`, {
                ...config, params: course ? { course } : {},
            });
            setDepartmentsList(res.data || []);
        } catch (e) {
            setDepartmentsList([]);
        }
    }, [course]);

    useEffect(() => {
        loadAcademicYears();
        loadPrograms();
    }, [loadAcademicYears, loadPrograms]);

    useEffect(() => { loadCourses(); }, [loadCourses]);
    useEffect(() => { loadDepartments(); }, [loadDepartments]);

    const fetchRegistrations = useCallback(async () => {
        setLoading(true);
        setError(null);
        setUnauthorized(false);
        try {
            const params = {};
            if (activeTab) params.status = activeTab;
            if (appliedSearch.trim()) params.search = appliedSearch.trim();
            if (academicYear) params.academicYear = academicYear;
            if (semester) params.semester = semester;
            if (program) params.program = program;
            if (course) params.course = course;
            if (department) params.department = department;
            const res = await axios.get(`${API}/api/registrar/registrations`, { ...config, params });
            setRegistrations(res.data.registrations || []);
            setPendingCount(res.data.pendingCount || 0);
            setCounts(res.data.counts || { pending: 0, approved: 0, rejected: 0, total: 0 });
        } catch (e) {
            if (e.response?.status === 403) setUnauthorized(true);
            setError(e.response?.data?.message || 'Failed to load registrations.');
        } finally {
            setLoading(false);
        }
    }, [activeTab, appliedSearch, academicYear, semester, program, course, department]);

    useEffect(() => {
        fetchRegistrations();
    }, [fetchRegistrations]);

    // Changing a higher-level filter clears lower-level dependent selections
    useEffect(() => {
        setCourse('');
        setDepartment('');
    }, [program]);
    useEffect(() => {
        setDepartment('');
    }, [course]);

    const applyFilters = (e) => {
        if (e) e.preventDefault();
        setAppliedSearch(search.trim());
        fetchRegistrations();
    };

    const resetFilters = () => {
        setSearch('');
        setAppliedSearch('');
        setAcademicYear('');
        setSemester('');
        setProgram('');
        setCourse('');
        setDepartment('');
        fetchRegistrations();
    };

    const selectTab = (key) => {
        setActiveTab(key);
    };

    const openReview = (reg) => {
        setSelected(reg);
        setRejectReason('');
        setReviewOpen(true);
    };

    const handleApprove = async () => {
        if (!selected) return;
        setActing(true);
        try {
            await axios.post(`${API}/api/registrar/registrations/${selected._id}/approve`, {}, config);
            toast.success('Registration approved');
            setReviewOpen(false);
            fetchRegistrations();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to approve registration');
        } finally {
            setActing(false);
        }
    };

    const handleReject = async (e) => {
        e.preventDefault();
        if (!selected) return;
        if (!rejectReason.trim()) {
            toast.error('A rejection reason is required');
            return;
        }
        setActing(true);
        try {
            await axios.post(`${API}/api/registrar/registrations/${selected._id}/reject`, { reason: rejectReason.trim() }, config);
            toast.success('Registration rejected');
            setRejectOpen(false);
            setReviewOpen(false);
            fetchRegistrations();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to reject registration');
        } finally {
            setActing(false);
        }
    };

    const handleExportCSV = () => {
        if (!registrations.length) {
            toast.info('No data to export for the current filter');
            return;
        }
        const rows = [
            ['Registration ID', 'Student Name', 'Enrollment No', 'Program', 'Course', 'Department', 'Specialization', 'Year', 'Semester', 'Academic Year', 'Subjects', 'Submitted At', 'Status', 'Rejection Reason'],
            ...registrations.map((r) => [
                r._id,
                `"${r.student?.name || ''}"`,
                r.student?.enrollmentNo || '',
                r.program || '',
                r.course || '',
                r.department || '',
                r.specialization || '',
                r.year || '',
                r.semester || '',
                r.academicYear || '',
                `"${(r.subjects || []).map((s) => `${s.subjectCode} ${s.subjectName}`).join('; ')}"`,
                r.submittedAt ? new Date(r.submittedAt).toLocaleString() : '',
                r.status || '',
                `"${r.rejectionReason || ''}"`,
            ]),
        ];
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
        return <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${meta.cls}`}>{meta.label}</span>;
    };

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-blue-200">Registrar Office</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Approve Registrations</h1>
                        <p className="text-blue-100 text-sm mt-1">This page is for reviewing submitted student semester registrations. Review each submission, then approve or reject it.</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button onClick={handleExportCSV} className="flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl text-sm font-bold transition-all">
                            <FaFileCsv /> Export
                        </button>
                        <button onClick={fetchRegistrations} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl text-sm font-bold transition-all">
                            <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                        </button>
                    </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <div className={`bg-white/10 backdrop-blur-md rounded-2xl p-4 ${activeTab === 'submitted' ? 'ring-2 ring-yellow-300' : ''}`}>
                        <p className="text-xs font-bold text-yellow-200 uppercase tracking-wider flex items-center gap-1"><FaHourglassHalf /> Pending</p>
                        <p className="text-2xl font-black mt-1">{counts.pending}</p>
                    </div>
                    <div className={`bg-white/10 backdrop-blur-md rounded-2xl p-4 ${activeTab === 'approved' ? 'ring-2 ring-green-300' : ''}`}>
                        <p className="text-xs font-bold text-green-200 uppercase tracking-wider flex items-center gap-1"><FaCheck /> Approved</p>
                        <p className="text-2xl font-black mt-1">{counts.approved}</p>
                    </div>
                    <div className={`bg-white/10 backdrop-blur-md rounded-2xl p-4 ${activeTab === 'rejected' ? 'ring-2 ring-red-300' : ''}`}>
                        <p className="text-xs font-bold text-red-200 uppercase tracking-wider flex items-center gap-1"><FaTimes /> Rejected</p>
                        <p className="text-2xl font-black mt-1">{counts.rejected}</p>
                    </div>
                    <div className={`bg-white/10 backdrop-blur-md rounded-2xl p-4 ${activeTab === '' ? 'ring-2 ring-gray-200' : ''}`}>
                        <p className="text-xs font-bold text-gray-200 uppercase tracking-wider">Total</p>
                        <p className="text-2xl font-black mt-1">{counts.total}</p>
                    </div>
                </div>
            </div>

            {unauthorized ? (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-12 text-center">
                    <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                    <h3 className="text-xl font-bold text-red-800">Access Forbidden</h3>
                    <p className="text-sm text-red-600 mt-1">You are not authorized to review registrations (403).</p>
                </div>
            ) : (
                <>
                    {/* Status tabs */}
                    <div className="flex flex-wrap items-center gap-2">
                        {TABS.map((tab) => (
                            <button
                                key={tab.key || 'all'}
                                onClick={() => selectTab(tab.key)}
                                className={`px-4 py-2 rounded-xl border text-sm font-bold transition-all ${
                                    activeTab === tab.key ? TAB_ACTIVE[tab.key] : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* Search + filters (Apply only filters; it never changes status) */}
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
                        <div className="flex flex-col md:flex-row gap-3">
                            <div className="relative flex-1">
                                <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') applyFilters(e); }}
                                    placeholder="Search by student name or enrollment number..."
                                    className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
                                />
                            </div>
                            <button onClick={applyFilters} className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition-all">Apply Filters</button>
                            <button onClick={resetFilters} className="px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-bold transition-all">Reset</button>
                        </div>
                        <p className="text-[11px] text-gray-400 -mt-1">Apply filters the list below; it does not change any registration status.</p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 pt-2 border-t border-gray-50">
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Academic Year</label>
                                <select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                    <option value="">All</option>
                                    {academicYears.map((y) => <option key={y} value={y}>{y}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Semester</label>
                                <select value={semester} onChange={(e) => setSemester(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                    <option value="">All</option>
                                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Program</label>
                                <select value={program} onChange={(e) => setProgram(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                    <option value="">All</option>
                                    {programsList.map((p) => <option key={p._id || p.name} value={p.name}>{p.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Course</label>
                                <select value={course} onChange={(e) => setCourse(e.target.value)} disabled={!program} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 disabled:opacity-50">
                                    <option value="">All</option>
                                    {coursesList.map((c) => <option key={c._id || c.name} value={c.name}>{c.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Department</label>
                                <select value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                    <option value="">All</option>
                                    {departmentsList.map((d) => <option key={d._id || d.name} value={d.name}>{d.name}</option>)}
                                </select>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                            <h2 className="text-base font-black text-gray-900">Student Registrations ({registrations.length})</h2>
                            <span className="text-xs font-bold text-gray-400">{TABS.find((t) => t.key === activeTab)?.label} tab</span>
                        </div>
                        {loading ? (
                            <div className="p-16 flex flex-col items-center justify-center text-gray-400">
                                <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
                                <p className="text-sm font-bold">Loading Registrations...</p>
                            </div>
                        ) : error ? (
                            <div className="p-16 text-center">
                                <FaExclamationTriangle className="mx-auto text-4xl mb-3 text-red-300" />
                                <p className="text-base font-bold text-red-600">{error}</p>
                            </div>
                        ) : registrations.length === 0 ? (
                            <div className="p-16 text-center text-gray-400">
                                <FaClipboardCheck className="mx-auto text-4xl mb-3 text-gray-300" />
                                <p className="text-base font-bold text-gray-700">
                                    {activeTab === 'submitted'
                                        ? 'No Pending Registrations'
                                        : activeTab === 'approved'
                                            ? 'No Approved Registrations'
                                            : activeTab === 'rejected'
                                                ? 'No Rejected Registrations'
                                                : 'No Registrations Found'}
                                </p>
                                <p className="text-xs text-gray-400 mt-1">
                                    {activeTab === 'submitted'
                                        ? 'All submitted registrations have been reviewed. New submissions will appear here.'
                                        : 'Try adjusting your search or filters.'}
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-gray-50/80 text-gray-500 font-black uppercase tracking-wider text-[10px] border-b border-gray-100">
                                            <th className="py-3.5 px-4">Student</th>
                                            <th className="py-3.5 px-4">Enrollment</th>
                                            <th className="py-3.5 px-4">Program / Course</th>
                                            <th className="py-3.5 px-4">Department</th>
                                            <th className="py-3.5 px-4">Year / Sem</th>
                                            <th className="py-3.5 px-4">Academic Year</th>
                                            <th className="py-3.5 px-4">Subjects</th>
                                            <th className="py-3.5 px-4">Submitted</th>
                                            <th className="py-3.5 px-4">Status</th>
                                            <th className="py-3.5 px-4 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                        {registrations.map((r) => (
                                            <tr key={r._id} className="hover:bg-blue-50/50 transition-colors">
                                                <td className="py-3.5 px-4 font-bold text-gray-900">{r.student?.name || 'N/A'}</td>
                                                <td className="py-3.5 px-4 font-mono font-bold text-blue-600">{r.student?.enrollmentNo || 'N/A'}</td>
                                                <td className="py-3.5 px-4">
                                                    <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 font-bold rounded-md text-[10px] mr-1">{r.program || 'UG'}</span>
                                                    <span className="font-semibold">{r.course || 'N/A'}</span>
                                                </td>
                                                <td className="py-3.5 px-4 font-semibold">{r.department || 'N/A'}</td>
                                                <td className="py-3.5 px-4">Y{r.year || '-'} / S{r.semester || '-'}</td>
                                                <td className="py-3.5 px-4">{r.academicYear || '-'}</td>
                                                <td className="py-3.5 px-4 text-gray-500">{(r.subjects || []).length} subjects</td>
                                                <td className="py-3.5 px-4 text-gray-500">{r.submittedAt ? new Date(r.submittedAt).toLocaleDateString() : '-'}</td>
                                                <td className="py-3.5 px-4">{statusBadge(r.status)}</td>
                                                <td className="py-3.5 px-4 text-center">
                                                    <button 
                                                        onClick={() => openReview(r)} 
                                                        className="p-1.5 bg-white border border-gray-200 hover:border-blue-300 hover:bg-blue-50 text-blue-600 rounded-lg transition-all inline-flex items-center justify-center"
                                                        title="Review submission details"
                                                        aria-label="Review submission details"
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
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden">
                        <div className="p-6 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex justify-between items-start">
                            <div>
                                <span className="px-2.5 py-1 bg-white/20 rounded-full text-[10px] font-black uppercase tracking-widest text-blue-100">Registration Review</span>
                                <h3 className="text-xl font-black mt-1">{selected.student?.name}</h3>
                                <p className="text-blue-100 text-xs font-mono mt-0.5">{selected.student?.enrollmentNo} · {selected.student?.email}</p>
                            </div>
                            <button onClick={() => setReviewOpen(false)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-all"><FaTimes size={18} /></button>
                        </div>
                        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto bg-gray-50/50">
                            <div className="flex items-center gap-3">
                                <span className="text-[10px] font-bold uppercase text-gray-400">Status:</span>
                                {statusBadge(selected.status)}
                                <span className="text-[10px] text-gray-400 font-medium">Submitted {selected.submittedAt ? new Date(selected.submittedAt).toLocaleString() : '-'}</span>
                            </div>
                            {selected.rejectionReason && (
                                <div className="p-3 bg-red-50 border border-red-100 rounded-xl">
                                    <p className="text-[10px] font-bold uppercase text-red-400">Rejection Reason</p>
                                    <p className="text-xs text-red-700 mt-0.5">{selected.rejectionReason}</p>
                                </div>
                            )}
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                <div className="p-3 bg-white rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Academic Year</p>
                                    <p className="text-sm font-bold text-gray-800 mt-0.5">{selected.academicYear || '-'}</p>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Program</p>
                                    <p className="text-sm font-bold text-gray-800 mt-0.5">{selected.program || 'UG'}</p>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Course</p>
                                    <p className="text-sm font-bold text-gray-800 mt-0.5">{selected.course || 'N/A'}</p>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Department</p>
                                    <p className="text-sm font-bold text-gray-800 mt-0.5">{selected.department || 'N/A'}</p>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Specialization</p>
                                    <p className="text-sm font-bold text-purple-700 mt-0.5">{selected.specialization || 'Core'}</p>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Year / Semester</p>
                                    <p className="text-sm font-bold text-gray-800 mt-0.5">Year {selected.year || '-'} / Sem {selected.semester || '-'}</p>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-gray-100 col-span-2 sm:col-span-3">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Division</p>
                                    <p className="text-sm font-bold text-gray-800 mt-0.5">{selected.division || 'N/A'}</p>
                                </div>
                            </div>
                            <div className="p-3 bg-white rounded-xl border border-gray-100">
                                <p className="text-[10px] font-bold uppercase text-gray-400 flex items-center gap-1"><FaBook /> Selected Subjects ({selected.subjects?.length || 0})</p>
                                <div className="flex flex-wrap gap-2 mt-2">
                                    {selected.subjects?.length ? selected.subjects.map((s, i) => (
                                        <span key={i} className="px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-100 rounded-lg text-[11px] font-bold">
                                            {s.subjectCode} · {s.subjectName}
                                        </span>
                                    )) : <p className="text-xs text-gray-400">No subjects selected</p>}
                                </div>
                            </div>
                            <div className="p-3 bg-white rounded-xl border border-gray-100">
                                <p className="text-[10px] font-bold uppercase text-gray-400">Student Academic Status</p>
                                <p className="text-sm font-bold text-gray-800 mt-0.5">{selected.student?.studentStatus || 'Active'}</p>
                            </div>
                        </div>
                        <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-2">
                            {selected.status === 'submitted' && (
                                <>
                                    <button onClick={() => setRejectOpen(true)} className="flex items-center gap-2 px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all">
                                        <FaTimes size={12} /> Reject
                                    </button>
                                    <button onClick={handleApprove} disabled={acting} className="flex items-center gap-2 px-5 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all">
                                        <FaCheck size={12} /> {acting ? 'Approving...' : 'Approve Registration'}
                                    </button>
                                </>
                            )}
                            <button onClick={() => setReviewOpen(false)} className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold transition-all">Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Reject Modal */}
            {rejectOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden">
                        <div className="p-5 bg-red-600 text-white flex justify-between items-center">
                            <div>
                                <h3 className="text-lg font-black">Reject Registration</h3>
                                <p className="text-red-100 text-[11px] mt-0.5">{selected.student?.name}</p>
                            </div>
                            <button onClick={() => setRejectOpen(false)} className="p-2 text-white/80 hover:text-white rounded-xl transition-all"><FaTimes size={16} /></button>
                        </div>
                        <form onSubmit={handleReject} className="p-6 space-y-4">
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Rejection Reason <span className="text-red-500">*</span></label>
                                <textarea
                                    value={rejectReason}
                                    onChange={(e) => setRejectReason(e.target.value)}
                                    rows={4}
                                    placeholder="Explain why this registration is being rejected..."
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-red-400 focus:ring-2 focus:ring-red-100 transition-all"
                                />
                            </div>
                            <p className="text-[11px] text-gray-400">The student will be notified with this reason.</p>
                            <div className="flex justify-end gap-2">
                                <button type="button" onClick={() => setRejectOpen(false)} className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold transition-all">Cancel</button>
                                <button type="submit" disabled={acting} className="flex items-center gap-2 px-5 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all">
                                    <FaTimes size={12} /> {acting ? 'Rejecting...' : 'Confirm Reject'}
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
