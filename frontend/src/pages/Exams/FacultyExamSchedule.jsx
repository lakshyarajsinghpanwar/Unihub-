import { useState, useEffect, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaCalendarAlt, FaClock, FaMapMarkerAlt, FaSearch, FaFilePdf, FaFileExcel,
    FaBookOpen, FaClipboardList, FaCheckCircle, FaTimes, FaEye,
    FaCheck, FaBan, FaExclamationTriangle, FaPlus, FaDoorOpen
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const API = `${API_BASE_URL}/api/exams`;
const CAL_API = `${API_BASE_URL}/api/calendar`;
const SUB_API = `${API_BASE_URL}/api/subjects`;

const typeColors = {
    'Mid Semester': 'bg-blue-50 text-blue-700 border-blue-200',
    'End Semester': 'bg-rose-50 text-rose-700 border-rose-200',
    'Practical': 'bg-purple-50 text-purple-700 border-purple-200',
    'Viva': 'bg-amber-50 text-amber-700 border-amber-200',
    'Backlog': 'bg-rose-50 text-rose-700 border-rose-200',
    'Improvement': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Department Test': 'bg-indigo-50 text-indigo-700 border-indigo-200',
    'Lab Examination': 'bg-pink-50 text-pink-700 border-pink-200',
};

const statusConfig = {
    'draft': { bg: 'bg-gray-50 text-gray-600 border-gray-200' },
    'pending_registrar': { bg: 'bg-orange-50 text-orange-700 border-orange-200' },
    'pending_approval': { bg: 'bg-amber-50 text-amber-700 border-amber-200' },
    'approved': { bg: 'bg-blue-50 text-blue-700 border-blue-200' },
    'rejected': { bg: 'bg-rose-50 text-rose-700 border-rose-200' },
    'published': { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    'archived': { bg: 'bg-gray-50 text-gray-400 border-gray-200' },
};

const StatusPill = ({ status }) => {
    const c = statusConfig[status] || statusConfig.draft;
    return (
        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${c.bg}`}>
            {(status || '').replace('_', ' ')}
        </span>
    );
};

const TypeBadge = ({ type }) => {
    const c = typeColors[type] || 'bg-gray-50 text-gray-700 border-gray-200';
    return <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${c}`}>{type}</span>;
};

const formatDate = (d) => new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const formatTime = (t) => {
    if (!t) return '—';
    const [h, m] = t.split(':');
    const hour = parseInt(h);
    return `${hour > 12 ? hour - 12 : hour || 12}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;
};

const HOD_DEPT_EXAM_TYPES = ['Department Test', 'Lab Examination', 'Internal Viva', 'Department Assessment', 'Practical', 'Viva'];

const defaultForm = {
    academicYear: '', semester: '', department: '', division: '', subject: '',
    subjectCode: '', credits: '', examType: '',
    examDate: '', startTime: '', endTime: '', venue: '',
    duration: '', maxMarks: 100, passingMarks: 40, instructions: '', priority: 'Normal',
};

const FacultyExamSchedule = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [exams, setExams] = useState([]);
    const [pendingExams, setPendingExams] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterSubject, setFilterSubject] = useState('');
    const [filterType, setFilterType] = useState('');
    const [filterDivision, setFilterDivision] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [activeTab, setActiveTab] = useState('upcoming');
    const [selectedExam, setSelectedExam] = useState(null);
    const [rejectionReason, setRejectionReason] = useState('');
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [rejectTarget, setRejectTarget] = useState(null);

    // HOD create exam state
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [form, setForm] = useState(defaultForm);
    const [submitting, setSubmitting] = useState(false);
    const [academicYears, setAcademicYears] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [divisions, setDivisions] = useState([]);
    const [subjects, setSubjects] = useState([]);

    const position = user?.facultyPosition;
    const isDean = position === 'Dean';
    const isHOD = position === 'HOD';

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const res = await axios.get(`${API}/faculty`, config);
                setExams(res.data.exams || []);
            } catch (err) {
                toast.error('Failed to load exam schedule');
            } finally {
                setLoading(false);
            }
        };
        load();
        if (isDean) {
            axios.get(`${API}`, { ...config, params: { status: 'pending_approval', approvalLevel: 'university' } })
                .then(r => setPendingExams(r.data)).catch(() => {});
        }
        if (isHOD) {
            loadAcademicYears();
            loadDepartments();
        }
    }, []);

    useEffect(() => {
        if (isHOD && form.department && form.semester) {
            loadDivisions(form.department, form.semester);
            loadSubjects(form.department, form.semester);
        } else {
            setDivisions([]);
            setSubjects([]);
        }
    }, [form.department, form.semester]);

    const loadAcademicYears = async () => {
        try {
            const res = await axios.get(`${CAL_API}/years`, config);
            const years = res.data?.data || res.data || [];
            setAcademicYears(years);
            if (years.length > 0) {
                const active = years.find(y => y.isActive) || years[0];
                setForm(prev => ({ ...prev, academicYear: active.label }));
            }
        } catch {}
    };

    const loadDepartments = async () => {
        try {
            const res = await axios.get(`${CAL_API}/departments`, config);
            const depts = res.data?.data || res.data || [];
            setDepartments(depts);
            if (user?.department) {
                setForm(prev => ({ ...prev, department: user.department }));
            }
        } catch {}
    };

    const loadDivisions = async (dept, sem) => {
        try {
            const res = await axios.get(`${API}/divisions`, { ...config, params: { department: dept, semester: sem } });
            setDivisions(res.data?.divisions || []);
        } catch {}
    };

    const loadSubjects = async (dept, sem) => {
        try {
            const res = await axios.get(`${SUB_API}/department-semester`, { ...config, params: { department: dept, semester: sem } });
            setSubjects(res.data || []);
        } catch {}
    };

    const handleApprove = async (id) => {
        try {
            await axios.put(`${API}/${id}/approve`, {}, config);
            toast.success('Exam approved successfully');
            setPendingExams(prev => prev.filter(e => e._id !== id));
            const res = await axios.get(`${API}/faculty`, config);
            setExams(res.data.exams || []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to approve');
        }
    };

    const openRejectModal = (id) => {
        setRejectTarget(id);
        setRejectionReason('');
        setShowRejectModal(true);
    };

    const handleReject = async () => {
        if (!rejectionReason.trim()) {
            toast.error('Rejection reason is required');
            return;
        }
        try {
            await axios.put(`${API}/${rejectTarget}/reject`, { reason: rejectionReason }, config);
            toast.success('Exam schedule rejected');
            setShowRejectModal(false);
            setPendingExams(prev => prev.filter(e => e._id !== rejectTarget));
            const res = await axios.get(`${API}/faculty`, config);
            setExams(res.data.exams || []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to reject');
        }
    };

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    const upcoming = useMemo(() => exams.filter(e => {
        const d = new Date(e.examDate).toISOString().split('T')[0];
        return d >= todayStr && e.status !== 'archived';
    }), [exams, todayStr]);

    const completed = useMemo(() => exams.filter(e => {
        const d = new Date(e.examDate).toISOString().split('T')[0];
        return d < todayStr && e.status !== 'archived';
    }), [exams, todayStr]);

    const allPublished = useMemo(() => exams.filter(e => e.status === 'published'), [exams]);

    const divisionsList = useMemo(() => [...new Set(exams.map(e => e.division).filter(Boolean))].sort(), [exams]);
    const subjectsList = useMemo(() => [...new Set(exams.map(e => e.subject).filter(Boolean))].sort(), [exams]);
    const types = useMemo(() => [...new Set(exams.map(e => e.examType).filter(Boolean))].sort(), [exams]);

    const filtered = useMemo(() => {
        return exams.filter(e => {
            const matchesSearch = !searchTerm ||
                e.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                e.venue?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                e.subjectCode?.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesDiv = !filterDivision || e.division === filterDivision;
            const matchesSub = !filterSubject || e.subject === filterSubject;
            const matchesType = !filterType || e.examType === filterType;
            const matchesStatus = !filterStatus || e.status === filterStatus;
            return matchesSearch && matchesDiv && matchesSub && matchesType && matchesStatus;
        });
    }, [exams, searchTerm, filterDivision, filterSubject, filterType, filterStatus]);

    const calcDuration = (start, end) => {
        if (!start || !end) return '';
        const [sh, sm] = start.split(':').map(Number);
        const [eh, em] = end.split(':').map(Number);
        const total = (eh * 60 + em) - (sh * 60 + sm);
        if (total <= 0) return '';
        const hrs = Math.floor(total / 60);
        const mins = total % 60;
        return hrs > 0 ? `${hrs}h ${mins > 0 ? mins + 'm' : ''}`.trim() : `${mins}m`;
    };

    const handleFormChange = (e) => {
        const { name, value } = e.target;
        setForm(prev => {
            const next = { ...prev, [name]: value };
            if (name === 'semester') {
                next.division = '';
                next.subject = '';
                next.subjectCode = '';
                next.credits = '';
            }
            if (name === 'subject' && value) {
                const found = subjects.find(s => s.subjectName?.toLowerCase() === value.toLowerCase());
                if (found) {
                    next.subjectCode = found.subjectCode || '';
                    next.credits = found.isLab ? 2 : 4;
                }
            }
            if (name === 'startTime' || name === 'endTime') {
                const start = name === 'startTime' ? value : prev.startTime;
                const end   = name === 'endTime'   ? value : prev.endTime;
                next.duration = calcDuration(start, end);
            }
            return next;
        });
    };

    const handleCreateExam = async (e) => {
        e.preventDefault();
        if (!form.semester || !form.division || !form.subject || !form.examType || !form.examDate || !form.startTime || !form.endTime) {
            toast.error('Please fill all required fields');
            return;
        }
        setSubmitting(true);
        try {
            const payload = { ...form, approvalLevel: 'department' };
            await axios.post(API, payload, config);
            toast.success('Department exam created successfully');
            setShowCreateForm(false);
            setForm(defaultForm);
            const res = await axios.get(`${API}/faculty`, config);
            setExams(res.data.exams || []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create exam');
        } finally {
            setSubmitting(false);
        }
    };

    const handleExportCSV = () => {
        const headers = ['Subject', 'Type', 'Division', 'Date', 'Time', 'Venue', 'Status'];
        const rows = filtered.map(e => [
            `"${e.subject}"`, `"${e.examType}"`, e.division,
            formatDate(e.examDate), `"${e.startTime}-${e.endTime}"`, `"${e.venue || ''}"`, e.status
        ]);
        const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `faculty-exams-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('Exam schedule exported');
    };

    const tabs = [];
    if (isDean) tabs.push({ key: 'pending', label: 'Pending Approvals', count: pendingExams.length });
    tabs.push({ key: 'upcoming', label: 'Upcoming Exams', count: upcoming.length });
    tabs.push({ key: 'completed', label: 'Completed', count: completed.length });
    if (isHOD) tabs.push({ key: 'all', label: 'All Department Exams', count: exams.length });

    const displayedExams = useMemo(() => {
        const source = activeTab === 'pending' ? pendingExams :
                       activeTab === 'upcoming' ? upcoming :
                       activeTab === 'completed' ? completed : filtered;
        return source.filter(e => {
            const matchesSearch = !searchTerm ||
                e.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                e.venue?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                e.subjectCode?.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesDiv = !filterDivision || e.division === filterDivision;
            const matchesSub = !filterSubject || e.subject === filterSubject;
            const matchesType = !filterType || e.examType === filterType;
            const matchesStatus = !filterStatus || e.status === filterStatus;
            return matchesSearch && matchesDiv && matchesSub && matchesType && matchesStatus;
        });
    }, [activeTab, pendingExams, upcoming, completed, filtered, searchTerm, filterDivision, filterSubject, filterType, filterStatus]);

    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
            <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-400 font-bold text-xs uppercase tracking-wider animate-pulse">Loading Examination Schedules...</p>
        </div>
    );

    return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl shadow-xs">
                        <FaCalendarAlt />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-gray-900">Examination Schedule</h1>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">
                            {isDean ? 'Review, audit, and approve university exam timetables.' :
                             isHOD ? 'Manage and schedule departmental assessments and examinations.' :
                             'View examination timetables and hall assignments for your courses.'}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2.5 self-end sm:self-auto">
                    <button
                        onClick={handleExportCSV}
                        className="inline-flex items-center gap-2 px-3.5 py-2 border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 rounded-xl font-bold text-xs transition-colors shadow-xs"
                    >
                        <FaFileExcel className="text-emerald-600" size={13} /> Export CSV
                    </button>
                    <button
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-2 px-3.5 py-2 border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 rounded-xl font-bold text-xs transition-colors shadow-xs"
                    >
                        <FaFilePdf className="text-rose-600" size={13} /> Print
                    </button>
                    {isHOD && (
                        <button
                            onClick={() => setShowCreateForm(true)}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs transition-colors shadow-xs shadow-indigo-200 cursor-pointer"
                        >
                            <FaPlus size={11} /> Create Dept Exam
                        </button>
                    )}
                </div>
            </div>

            {/* KPI Summary Cards */}
            {isDean && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                        <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block">Pending Approval</span>
                        <span className="text-xl font-black text-amber-700 mt-1 block">{pendingExams.length}</span>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                        <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">Approved</span>
                        <span className="text-xl font-black text-blue-700 mt-1 block">{exams.filter(e => e.status === 'approved').length}</span>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                        <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block">Published</span>
                        <span className="text-xl font-black text-emerald-700 mt-1 block">{allPublished.length}</span>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                        <span className="text-[10px] font-bold text-rose-600 uppercase tracking-wider block">Rejected</span>
                        <span className="text-xl font-black text-rose-700 mt-1 block">{exams.filter(e => e.status === 'rejected').length}</span>
                    </div>
                </div>
            )}

            {isHOD && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Total Department Exams</span>
                        <span className="text-xl font-black text-gray-900 mt-1 block">{exams.length}</span>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                        <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block">Pending Review</span>
                        <span className="text-xl font-black text-amber-700 mt-1 block">{exams.filter(e => e.status === 'pending_approval').length}</span>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                        <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block">Published</span>
                        <span className="text-xl font-black text-emerald-700 mt-1 block">{allPublished.length}</span>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                        <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider block">Upcoming Active</span>
                        <span className="text-xl font-black text-indigo-700 mt-1 block">{upcoming.length}</span>
                    </div>
                </div>
            )}

            {/* Filter & Search Bar */}
            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                    <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
                    <input
                        type="text"
                        placeholder="Search exam subject, code, or examination venue..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="w-full pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 placeholder:text-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    {searchTerm && (
                        <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                            <FaTimes size={12} />
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <select
                        value={filterDivision}
                        onChange={e => setFilterDivision(e.target.value)}
                        className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                    >
                        <option value="">All Divisions</option>
                        {divisionsList.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>

                    <select
                        value={filterSubject}
                        onChange={e => setFilterSubject(e.target.value)}
                        className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                    >
                        <option value="">All Subjects</option>
                        {subjectsList.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>

                    <select
                        value={filterType}
                        onChange={e => setFilterType(e.target.value)}
                        className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                    >
                        <option value="">All Types</option>
                        {types.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>

                    {isDean && (
                        <select
                            value={filterStatus}
                            onChange={e => setFilterStatus(e.target.value)}
                            className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                        >
                            <option value="">All Statuses</option>
                            {Object.keys(statusConfig).map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                        </select>
                    )}
                </div>
            </div>

            {/* Segmented Tabs */}
            <div className="flex items-center gap-1.5 border-b border-gray-100 pb-2">
                {tabs.map(tab => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                            activeTab === tab.key
                                ? 'bg-indigo-600 text-white shadow-xs'
                                : 'text-gray-500 hover:bg-gray-100'
                        }`}
                    >
                        <span>{tab.label}</span>
                        {tab.count > 0 && (
                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                                activeTab === tab.key ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-700'
                            }`}>
                                {tab.count}
                            </span>
                        )}
                    </button>
                ))}
            </div>

            {/* Exam Table */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="w-full overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="bg-gray-50/80 border-b border-gray-100 text-gray-400 uppercase text-[10px] font-bold tracking-wider">
                                <th className="px-5 py-3.5 min-w-[200px]">Course Subject</th>
                                <th className="px-5 py-3.5 w-36">Exam Type</th>
                                <th className="px-5 py-3.5 w-24">Div</th>
                                <th className="px-5 py-3.5 w-36">Date</th>
                                <th className="px-5 py-3.5 w-36">Slot Time</th>
                                {isDean && <th className="px-5 py-3.5 w-32">Status</th>}
                                <th className="px-5 py-3.5 w-28 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 font-medium">
                            {displayedExams.length === 0 ? (
                                <tr>
                                    <td colSpan={isDean ? 7 : 6} className="px-6 py-16 text-center text-gray-400">
                                        <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-2 text-gray-300">
                                            <FaCalendarAlt size={20} />
                                        </div>
                                        <p className="font-bold text-gray-500 text-xs">No examinations scheduled in this category</p>
                                    </td>
                                </tr>
                            ) : (
                                displayedExams.map((exam) => (
                                    <tr key={exam._id} className="hover:bg-indigo-50/20 transition-colors">
                                        <td className="px-5 py-3.5">
                                            <div className="font-bold text-gray-900 text-xs">{exam.subject}</div>
                                            {exam.venue && (
                                                <div className="text-[11px] text-gray-400 font-normal flex items-center gap-1 mt-0.5">
                                                    <FaDoorOpen size={10} /> Venue: {exam.venue}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <TypeBadge type={exam.examType} />
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <span className="px-2 py-0.5 bg-gray-100 rounded text-gray-700 font-bold text-[10px]">
                                                {exam.division || 'All'}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3.5 text-gray-700 font-semibold whitespace-nowrap">
                                            {formatDate(exam.examDate)}
                                        </td>
                                        <td className="px-5 py-3.5 text-gray-500 font-mono text-[11px] whitespace-nowrap">
                                            {formatTime(exam.startTime)} - {formatTime(exam.endTime)}
                                        </td>
                                        {isDean && (
                                            <td className="px-5 py-3.5">
                                                <StatusPill status={exam.status} />
                                            </td>
                                        )}
                                        <td className="px-5 py-3.5 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                    onClick={() => setSelectedExam(exam)}
                                                    className="p-1.5 rounded-lg text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                                                    title="View Exam Details"
                                                >
                                                    <FaEye size={12} />
                                                </button>
                                                {activeTab === 'pending' && exam.status === 'pending_approval' && isDean && (
                                                    <>
                                                        <button
                                                            onClick={() => handleApprove(exam._id)}
                                                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors cursor-pointer"
                                                            title="Approve"
                                                        >
                                                            <FaCheck size={11} />
                                                        </button>
                                                        <button
                                                            onClick={() => openRejectModal(exam._id)}
                                                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                                            title="Reject"
                                                        >
                                                            <FaBan size={11} />
                                                        </button>
                                                    </>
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

            {/* Exam Details Modal - Light Professional University Dossier */}
            {selectedExam && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col">
                        {/* Light Professional Header */}
                        <div className="px-6 py-4 bg-white border-b border-gray-100 flex justify-between items-start shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center text-sm font-black shrink-0">
                                    <FaCalendarAlt />
                                </div>
                                <div>
                                    <h3 className="text-base font-black text-gray-900">{selectedExam.subject}</h3>
                                    <p className="text-xs text-gray-500 font-medium mt-0.5 flex items-center gap-2">
                                        <span className="font-bold text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded text-[10px] uppercase">
                                            {selectedExam.examType}
                                        </span>
                                        <span className="text-gray-300">•</span>
                                        <span className="font-semibold text-gray-700">Division {selectedExam.division}</span>
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setSelectedExam(null)}
                                className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                                aria-label="Close modal"
                            >
                                <FaTimes size={15} />
                            </button>
                        </div>

                        {/* Clean Two-Column Key/Value Information Body */}
                        <div className="p-6 space-y-3 text-xs">
                            <div className="flex items-center justify-between py-2 border-b border-gray-100">
                                <span className="text-gray-400 font-bold uppercase tracking-wider text-[10px]">Exam Date</span>
                                <span className="font-bold text-gray-900">{formatDate(selectedExam.examDate)}</span>
                            </div>
                            <div className="flex items-center justify-between py-2 border-b border-gray-100">
                                <span className="text-gray-400 font-bold uppercase tracking-wider text-[10px]">Timing</span>
                                <span className="font-bold text-gray-900 font-mono">{formatTime(selectedExam.startTime)} – {formatTime(selectedExam.endTime)}</span>
                            </div>
                            <div className="flex items-center justify-between py-2 border-b border-gray-100">
                                <span className="text-gray-400 font-bold uppercase tracking-wider text-[10px]">Venue</span>
                                <span className="font-bold text-gray-900">{selectedExam.venue || 'To be announced'}</span>
                            </div>
                            <div className="flex items-center justify-between py-2 border-b border-gray-100">
                                <span className="text-gray-400 font-bold uppercase tracking-wider text-[10px]">Maximum Marks</span>
                                <span className="font-bold text-gray-900 font-mono">{selectedExam.maxMarks || 100}</span>
                            </div>
                            <div className="flex items-center justify-between py-2 border-b border-gray-100">
                                <span className="text-gray-400 font-bold uppercase tracking-wider text-[10px]">Passing Marks</span>
                                <span className="font-bold text-emerald-700 font-mono bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                                    {selectedExam.passingMarks || 40}
                                </span>
                            </div>
                            {selectedExam.instructions && (
                                <div className="pt-2">
                                    <span className="text-gray-400 font-bold uppercase tracking-wider text-[10px] block mb-1.5">Instructions</span>
                                    <p className="bg-gray-50/80 p-3.5 rounded-xl text-gray-700 leading-relaxed border border-gray-200/70">
                                        {selectedExam.instructions}
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-100 flex justify-end shrink-0">
                            <button
                                onClick={() => setSelectedExam(null)}
                                className="px-5 py-2 bg-white border border-gray-200 hover:bg-gray-100 rounded-xl text-xs font-bold text-gray-700 transition-colors cursor-pointer"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* HOD Create Exam Form Modal */}
            {showCreateForm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-xs">
                    <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between shrink-0">
                            <div>
                                <h3 className="text-lg font-black text-gray-900">Create Department Exam</h3>
                                <p className="text-xs text-gray-400 font-medium">Schedule internal assessments, tests, and lab examinations</p>
                            </div>
                            <button onClick={() => setShowCreateForm(false)} className="p-2 text-gray-400 hover:text-gray-600">
                                <FaTimes size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleCreateExam} className="p-6 space-y-4 overflow-y-auto flex-1">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[11px] font-bold text-gray-500 block mb-1">Academic Year</label>
                                    <select name="academicYear" value={form.academicYear} onChange={handleFormChange} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800">
                                        {academicYears.map(y => <option key={y._id} value={y.label}>{y.label}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[11px] font-bold text-gray-500 block mb-1">Semester *</label>
                                    <select name="semester" value={form.semester} onChange={handleFormChange} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800" required>
                                        <option value="">Select Semester</option>
                                        {[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>Semester {s}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[11px] font-bold text-gray-500 block mb-1">Cohort Division *</label>
                                    <select name="division" value={form.division} onChange={handleFormChange} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800" required>
                                        <option value="">Select Division</option>
                                        {divisions.map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[11px] font-bold text-gray-500 block mb-1">Exam Type *</label>
                                    <select name="examType" value={form.examType} onChange={handleFormChange} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800" required>
                                        <option value="">Select Exam Type</option>
                                        {HOD_DEPT_EXAM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="text-[11px] font-bold text-gray-500 block mb-1">Course Subject *</label>
                                <select name="subject" value={form.subject} onChange={handleFormChange} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800" required>
                                    <option value="">Select Subject</option>
                                    {subjects.map(s => <option key={s._id} value={s.subjectName}>{s.subjectName} ({s.subjectCode || 'No Code'})</option>)}
                                </select>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div>
                                    <label className="text-[11px] font-bold text-gray-500 block mb-1">Exam Date *</label>
                                    <input type="date" name="examDate" value={form.examDate} onChange={handleFormChange} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800" required />
                                </div>
                                <div>
                                    <label className="text-[11px] font-bold text-gray-500 block mb-1">Start Time *</label>
                                    <input type="time" name="startTime" value={form.startTime} onChange={handleFormChange} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800" required />
                                </div>
                                <div>
                                    <label className="text-[11px] font-bold text-gray-500 block mb-1">End Time *</label>
                                    <input type="time" name="endTime" value={form.endTime} onChange={handleFormChange} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800" required />
                                </div>
                            </div>

                            <div>
                                <label className="text-[11px] font-bold text-gray-500 block mb-1">Examination Venue / Room</label>
                                <input type="text" name="venue" placeholder="e.g. Hall 301, Academic Block B" value={form.venue} onChange={handleFormChange} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800" />
                            </div>

                            <div className="pt-4 border-t border-gray-100 flex justify-end gap-2.5">
                                <button type="button" onClick={() => setShowCreateForm(false)} className="px-4 py-2 border border-gray-200 text-gray-700 rounded-xl text-xs font-bold hover:bg-gray-50">
                                    Cancel
                                </button>
                                <button type="submit" disabled={submitting} className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs">
                                    {submitting ? 'Creating...' : 'Schedule Exam'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Rejection Modal */}
            {showRejectModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-xs">
                    <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-md p-6 space-y-4">
                        <h3 className="text-base font-black text-gray-900">Specify Rejection Reason</h3>
                        <textarea
                            value={rejectionReason}
                            onChange={e => setRejectionReason(e.target.value)}
                            placeholder="State reasons for timetable revision..."
                            rows={3}
                            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs"
                        />
                        <div className="flex justify-end gap-2">
                            <button onClick={() => setShowRejectModal(false)} className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-bold">Cancel</button>
                            <button onClick={handleReject} className="px-5 py-2 bg-rose-600 text-white rounded-xl text-xs font-bold">Confirm Rejection</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FacultyExamSchedule;
