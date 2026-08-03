import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaCalendarAlt, FaClock, FaMapMarkerAlt, FaSearch, FaFilePdf, FaFileExcel,
    FaBookOpen, FaClipboardList, FaCheckCircle, FaTimes, FaEye,
    FaChevronRight, FaCheck, FaBan, FaExclamationTriangle, FaUserGraduate, FaStar,
    FaPlus, FaSpinner, FaHistory
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const API = 'http://localhost:5001/api/exams';
const CAL_API = 'http://localhost:5001/api/calendar';
const SUB_API = 'http://localhost:5001/api/subjects';

const typeColors = {
    'Mid Semester': 'bg-blue-50 text-blue-700 border-blue-100',
    'End Semester': 'bg-red-50 text-red-700 border-red-100',
    'Practical': 'bg-purple-50 text-purple-700 border-purple-100',
    'Viva': 'bg-amber-50 text-amber-700 border-amber-100',
    'Backlog': 'bg-rose-50 text-rose-700 border-rose-100',
    'Improvement': 'bg-emerald-50 text-emerald-700 border-emerald-100',
    'Department Test': 'bg-indigo-50 text-indigo-700 border-indigo-100',
    'Lab Examination': 'bg-pink-50 text-pink-700 border-pink-100',
};

const statusConfig = {
    'draft': { bg: 'bg-gray-50 text-gray-600 border-gray-100' },
    'pending_registrar': { bg: 'bg-orange-50 text-orange-700 border-orange-100' },
    'pending_approval': { bg: 'bg-amber-50 text-amber-700 border-amber-100' },
    'approved': { bg: 'bg-blue-50 text-blue-700 border-blue-100' },
    'rejected': { bg: 'bg-rose-50 text-rose-700 border-rose-100' },
    'published': { bg: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
    'archived': { bg: 'bg-gray-50 text-gray-400 border-gray-100' },
};

const StatusPill = ({ status }) => {
    const c = statusConfig[status] || statusConfig.draft;
    return <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${c.bg}`}>{status.replace('_', ' ')}</span>;
};

const TypeBadge = ({ type }) => {
    const c = typeColors[type] || 'bg-gray-50 text-gray-700 border-gray-100';
    return <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${c}`}>{type}</span>;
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

    // ── HOD create exam state ──
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [form, setForm] = useState(defaultForm);
    const [submitting, setSubmitting] = useState(false);
    const [academicYears, setAcademicYears] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [divisions, setDivisions] = useState([]);
    const [subjects, setSubjects] = useState([]);
    const [loadingDivisions, setLoadingDivisions] = useState(false);
    const [loadingSubjects, setLoadingSubjects] = useState(false);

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
            const res = await axios.get(`${API}/dropdowns/departments`, config);
            setDepartments(res.data || []);
            if (user?.department) {
                setForm(prev => ({ ...prev, department: user.department }));
            }
        } catch {}
    };

    const loadDivisions = async (dept, sem) => {
        if (!dept || !sem) return;
        setLoadingDivisions(true);
        try {
            const res = await axios.get(`${API}/dropdowns/divisions?department=${encodeURIComponent(dept)}&semester=${sem}`, config);
            setDivisions(res.data || []);
        } catch { setDivisions([]); }
        finally { setLoadingDivisions(false); }
    };

    const loadSubjects = async (dept, sem) => {
        if (!dept || !sem) return;
        setLoadingSubjects(true);
        try {
            const res = await axios.get(`${SUB_API}?department=${encodeURIComponent(dept)}&semester=${sem}`, config);
            setSubjects(res.data || []);
        } catch { setSubjects([]); }
        finally { setLoadingSubjects(false); }
    };

    const subjectsList = useMemo(() => [...new Set(exams.map(e => e.subject))].sort(), [exams]);
    const types = useMemo(() => [...new Set(exams.map(e => e.examType))].sort(), [exams]);
    const divisionsList = useMemo(() => [...new Set(exams.map(e => e.division))].sort(), [exams]);

    const filtered = exams.filter(e => {
        const term = searchTerm.toLowerCase();
        return (!searchTerm || e.subject?.toLowerCase().includes(term) || e.venue?.toLowerCase().includes(term)) &&
            (!filterSubject || e.subject === filterSubject) &&
            (!filterType || e.examType === filterType) &&
            (!filterDivision || e.division === filterDivision) &&
            (!filterStatus || e.status === filterStatus);
    });

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const upcoming = filtered.filter(e => new Date(e.examDate) >= todayStart).sort((a, b) => new Date(a.examDate) - new Date(b.examDate) || a.startTime?.localeCompare(b.startTime));
    const completed = filtered.filter(e => new Date(e.examDate) < todayStart);
    const allPublished = exams.filter(e => e.status === 'published');

    const handleApprove = async (id) => {
        try {
            await axios.put(`${API}/${id}/approve`, {}, config);
            toast.success('Exam approved successfully');
            setPendingExams(prev => prev.filter(e => e._id !== id));
            setSelectedExam(null);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to approve');
        }
    };

    const handleReject = async () => {
        if (!rejectTarget) return;
        try {
            await axios.put(`${API}/${rejectTarget}/reject`, { reason: rejectionReason }, config);
            toast.success('Exam rejected');
            setPendingExams(prev => prev.filter(e => e._id !== rejectTarget));
            setShowRejectModal(false);
            setRejectTarget(null);
            setRejectionReason('');
            setSelectedExam(null);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to reject');
        }
    };

    const openRejectModal = (id) => {
        setRejectTarget(id);
        setRejectionReason('');
        setShowRejectModal(true);
    };

    const calcDuration = (start, end) => {
        if (!start || !end) return '';
        const [sh, sm] = start.split(':').map(Number);
        const [eh, em] = end.split(':').map(Number);
        const diff = (eh * 60 + em) - (sh * 60 + sm);
        return diff > 0 ? diff : '';
    };

    const handleFormChange = (e) => {
        const { name, value } = e.target;
        setForm(prev => {
            const next = { ...prev, [name]: value };
            if (name === 'department' || name === 'semester') {
                next.division = '';
                next.subject = '';
                next.subjectCode = '';
                next.credits = '';
            }
            if (name === 'subject' && value) {
                const found = subjects.find(s =>
                    s.subjectName?.toLowerCase() === value.toLowerCase()
                );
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
            toast.success('Department exam created');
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
        const headers = ['Subject', 'Type', 'Division', 'Date', 'Time', 'Status'];
        const rows = filtered.map(e => [
            e.subject, e.examType, e.division,
            formatDate(e.examDate), `${e.startTime}-${e.endTime}`, e.status
        ]);
        const csv = [headers.join(','), ...rows.map(r => r.map(v => `"${v}"`).join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `faculty-exams-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('CSV exported');
    };

    const tabs = [];
    if (isDean) tabs.push({ key: 'pending', label: 'Pending Approvals', count: pendingExams.length });
    tabs.push({ key: 'upcoming', label: 'Upcoming', count: upcoming.length });
    tabs.push({ key: 'completed', label: 'Completed', count: completed.length });
    if (isHOD) tabs.push({ key: 'all', label: 'All Dept Exams', count: exams.length });

    const renderExamRow = (exam, showActions = false) => (
        <tr key={exam._id} className="hover:bg-gray-50/30 transition-colors cursor-pointer" onClick={() => setSelectedExam(exam)}>
            <td className="px-4 py-3 text-sm font-bold text-gray-900">{exam.subject}</td>
            <td className="px-4 py-3"><TypeBadge type={exam.examType} /></td>
            <td className="px-4 py-3 text-xs text-gray-500">{exam.division}</td>
            <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap">{formatDate(exam.examDate)}</td>
            <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{formatTime(exam.startTime)} - {formatTime(exam.endTime)}</td>
            {isDean && <td className="px-4 py-3"><StatusPill status={exam.status} /></td>}
            <td className="px-4 py-3">
                <button onClick={e => { e.stopPropagation(); setSelectedExam(exam); }} className="p-1.5 bg-gray-50 text-gray-400 rounded-lg hover:bg-indigo-50 hover:text-indigo-600 transition-all" title="View"><FaEye size={12} /></button>
                {showActions && exam.status === 'pending_approval' && isDean && (
                    <div className="flex gap-1 mt-1">
                        <button onClick={e => { e.stopPropagation(); handleApprove(exam._id); }} className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100 transition-all" title="Approve"><FaCheck size={11} /></button>
                        <button onClick={e => { e.stopPropagation(); openRejectModal(exam._id); }} className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-100 transition-all" title="Reject"><FaBan size={11} /></button>
                    </div>
                )}
            </td>
        </tr>
    );

    if (loading) return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen">
            <div className="w-64 h-10 bg-gray-200 rounded-xl animate-pulse mb-4" />
            <div className="bg-white rounded-3xl border border-gray-100 p-6">
                {[...Array(5)].map((_, i) => <div key={i} className="h-12 bg-gray-50 rounded-xl mb-2 animate-pulse" />)}
            </div>
        </div>
    );

    return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl md:text-4xl font-black text-gray-900 flex items-center gap-3">
                        <span className="p-3 bg-gradient-to-br from-red-600 to-red-500 rounded-2xl shadow-lg shadow-red-200">
                            <FaCalendarAlt className="text-white" size={22} />
                        </span>
                        Exam Schedule
                    </h1>
                    <p className="text-gray-400 mt-2 ml-1 font-medium text-sm">
                        {isDean ? 'Review and approve university exam schedules.' : isHOD ? 'Manage department examination schedules.' : 'View exams assigned to your subjects.'}
                    </p>
                </div>
                <div className="flex gap-2">
                    <button onClick={handleExportCSV} className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 text-gray-600 rounded-xl font-bold text-xs hover:bg-gray-200 transition-all"><FaFileExcel size={13} /> CSV</button>
                    <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 text-gray-600 rounded-xl font-bold text-xs hover:bg-gray-200 transition-all"><FaFilePdf size={13} /> Print</button>
                    {isHOD && (
                        <button onClick={() => setShowCreateForm(true)} className="flex items-center gap-2 px-5 py-2.5 bg-red-600 text-white rounded-xl font-bold text-xs hover:bg-red-700 transition-all shadow-sm shadow-red-200">
                            <FaPlus size={12} /> Create Dept Exam
                        </button>
                    )}
                </div>
            </div>

            {isDean && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-amber-50 rounded-2xl p-5 border border-amber-100 shadow-sm">
                        <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">Pending</p>
                        <p className="text-2xl font-black text-amber-700 mt-1">{pendingExams.length}</p>
                    </div>
                    <div className="bg-blue-50 rounded-2xl p-5 border border-blue-100 shadow-sm">
                        <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Approved</p>
                        <p className="text-2xl font-black text-blue-700 mt-1">{exams.filter(e => e.status === 'approved').length}</p>
                    </div>
                    <div className="bg-emerald-50 rounded-2xl p-5 border border-emerald-100 shadow-sm">
                        <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Published</p>
                        <p className="text-2xl font-black text-emerald-700 mt-1">{allPublished.length}</p>
                    </div>
                    <div className="bg-rose-50 rounded-2xl p-5 border border-rose-100 shadow-sm">
                        <p className="text-[10px] font-bold text-rose-600 uppercase tracking-wider">Rejected</p>
                        <p className="text-2xl font-black text-rose-700 mt-1">{exams.filter(e => e.status === 'rejected').length}</p>
                    </div>
                </div>
            )}

            {isHOD && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Total</p>
                        <p className="text-2xl font-black text-gray-900 mt-1">{exams.length}</p>
                    </div>
                    <div className="bg-amber-50 rounded-2xl p-5 border border-amber-100 shadow-sm">
                        <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">Pending</p>
                        <p className="text-2xl font-black text-amber-700 mt-1">{exams.filter(e => e.status === 'pending_approval').length}</p>
                    </div>
                    <div className="bg-emerald-50 rounded-2xl p-5 border border-emerald-100 shadow-sm">
                        <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Published</p>
                        <p className="text-2xl font-black text-emerald-700 mt-1">{allPublished.length}</p>
                    </div>
                    <div className="bg-indigo-50 rounded-2xl p-5 border border-indigo-100 shadow-sm">
                        <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">Upcoming</p>
                        <p className="text-2xl font-black text-indigo-700 mt-1">{upcoming.length}</p>
                    </div>
                </div>
            )}

            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                    <div className="relative lg:col-span-2">
                        <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-300" size={12} />
                        <input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search subject, venue..." className="w-full pl-9 pr-3 py-2.5 bg-gray-50 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-red-500 ring-1 ring-gray-100 transition" />
                    </div>
                    <select value={filterDivision} onChange={e => setFilterDivision(e.target.value)} className="px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-red-500 transition">
                        <option value="">Division</option>
                        {divisionsList.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                    <select value={filterSubject} onChange={e => setFilterSubject(e.target.value)} className="px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-red-500 transition">
                        <option value="">Subject</option>
                        {subjectsList.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select value={filterType} onChange={e => setFilterType(e.target.value)} className="px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-red-500 transition">
                        <option value="">Type</option>
                        {types.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                    {isDean && (
                        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-red-500 transition">
                            <option value="">Status</option>
                            {Object.keys(statusConfig).map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                        </select>
                    )}
                </div>
            </div>

            <div className="flex border-b border-gray-100 gap-1">
                {tabs.map(tab => (
                    <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                        className={`px-4 py-3 text-xs font-bold border-b-2 transition-all whitespace-nowrap flex items-center gap-2 ${activeTab === tab.key ? 'text-red-700 border-red-600' : 'text-gray-400 border-transparent hover:text-gray-600'}`}>
                        {tab.label} {tab.count > 0 && <span className="px-1.5 py-0.5 rounded-full bg-red-50 text-red-600 text-[9px]">{tab.count}</span>}
                    </button>
                ))}
            </div>

            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="bg-gray-50/50 border-b border-gray-100">
                                <th className="px-4 py-3.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider text-left">Subject</th>
                                <th className="px-4 py-3.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider text-left">Type</th>
                                <th className="px-4 py-3.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider text-left">Div</th>
                                <th className="px-4 py-3.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider text-left">Date</th>
                                <th className="px-4 py-3.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider text-left">Time</th>
                                {isDean && <th className="px-4 py-3.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider text-left">Status</th>}
                                <th className="px-4 py-3.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider text-left">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {filtered.length === 0 ? (
                                <tr><td colSpan={isDean ? 7 : 6} className="text-center py-16 text-gray-300 font-bold text-sm">No exams found</td></tr>
                            ) : (
                                (activeTab === 'pending' ? pendingExams : activeTab === 'upcoming' ? upcoming : activeTab === 'completed' ? completed : filtered).map(exam => renderExamRow(exam, activeTab === 'pending'))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {showCreateForm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowCreateForm(false)}>
                    <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="bg-gradient-to-br from-red-700 to-red-600 px-6 py-5">
                            <div className="flex justify-between items-center">
                                <h2 className="text-xl font-black text-white">Create Department Exam</h2>
                                <button onClick={() => setShowCreateForm(false)} className="p-1.5 bg-white/10 rounded-xl hover:bg-white/20 transition-all text-white"><FaTimes size={14} /></button>
                            </div>
                        </div>
                        <form onSubmit={handleCreateExam} className="p-6 space-y-5">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Academic Year</label>
                                    <select name="academicYear" value={form.academicYear} onChange={handleFormChange} className="w-full mt-1 px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-red-500">
                                        {academicYears.map(y => <option key={y._id} value={y.label}>{y.label}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Semester *</label>
                                    <select name="semester" value={form.semester} onChange={handleFormChange} className="w-full mt-1 px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-red-500">
                                        <option value="">Select</option>
                                        {[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>Sem {s}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Department</label>
                                    <select name="department" value={form.department} onChange={handleFormChange} className="w-full mt-1 px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-red-500">
                                        {departments.map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Division *</label>
                                    <select name="division" value={form.division} onChange={handleFormChange} disabled={!form.department || !form.semester} className="w-full mt-1 px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50">
                                        <option value="">{loadingDivisions ? 'Loading…' : 'Select'}</option>
                                        {divisions.map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Subject *</label>
                                    <select name="subject" value={form.subject} onChange={handleFormChange} disabled={!form.department || !form.semester} className="w-full mt-1 px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50">
                                        <option value="">{loadingSubjects ? 'Loading…' : 'Select'}</option>
                                        {subjects.map(s => <option key={s._id || s.subjectName} value={s.subjectName}>{s.subjectName}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Exam Type *</label>
                                    <select name="examType" value={form.examType} onChange={handleFormChange} className="w-full mt-1 px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-red-500">
                                        <option value="">Select</option>
                                        {HOD_DEPT_EXAM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Exam Date *</label>
                                    <input type="date" name="examDate" value={form.examDate} onChange={handleFormChange} className="w-full mt-1 px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-red-500" />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Start Time *</label>
                                    <input type="time" name="startTime" value={form.startTime} onChange={handleFormChange} className="w-full mt-1 px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-red-500" />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">End Time *</label>
                                    <input type="time" name="endTime" value={form.endTime} onChange={handleFormChange} className="w-full mt-1 px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-red-500" />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Duration (min)</label>
                                    <input type="number" name="duration" value={form.duration} readOnly className="w-full mt-1 px-3 py-2.5 bg-gray-100 rounded-xl text-sm font-bold text-gray-500 ring-1 ring-gray-100 outline-none cursor-not-allowed" placeholder="Auto" />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Max Marks</label>
                                    <input type="number" name="maxMarks" value={form.maxMarks} onChange={handleFormChange} className="w-full mt-1 px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-red-500" />
                                </div>
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => setShowCreateForm(false)} className="flex-1 py-2.5 bg-gray-100 text-gray-600 rounded-xl font-bold text-xs hover:bg-gray-200 transition-all">Cancel</button>
                                <button type="submit" disabled={submitting} className="flex-1 py-2.5 bg-red-600 text-white rounded-xl font-bold text-xs hover:bg-red-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                                    {submitting ? <><FaSpinner className="animate-spin" size={12} /> Creating...</> : 'Create Exam'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {selectedExam && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedExam(null)}>
                    <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="bg-gradient-to-br from-red-700 via-red-600 to-red-500 px-6 py-6">
                            <div className="flex justify-between items-start">
                                <div>
                                    <h2 className="text-xl font-black text-white">{selectedExam.subject}</h2>
                                    <div className="flex gap-2 mt-2">
                                        <TypeBadge type={selectedExam.examType} />
                                        <StatusPill status={selectedExam.status} />
                                    </div>
                                </div>
                                <button onClick={() => setSelectedExam(null)} className="p-1.5 bg-white/10 rounded-xl hover:bg-white/20 transition-all text-white"><FaTimes size={14} /></button>
                            </div>
                        </div>
                        <div className="p-6 space-y-5">
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                {[
                                    { label: 'Division', value: selectedExam.division, icon: FaUserGraduate },
                                    { label: 'Semester', value: selectedExam.semester, icon: FaStar },
                                    { label: 'Date', value: formatDate(selectedExam.examDate), icon: FaCalendarAlt },
                                    { label: 'Time', value: `${formatTime(selectedExam.startTime)} - ${formatTime(selectedExam.endTime)}`, icon: FaClock },
                                    { label: 'Duration', value: selectedExam.duration ? `${selectedExam.duration} min` : '—', icon: FaClock },
                                    { label: 'Max Marks', value: selectedExam.maxMarks || '—', icon: FaStar },
                                    { label: 'Passing Marks', value: selectedExam.passingMarks || '—', icon: FaCheckCircle },
                                    { label: 'Subject Code', value: selectedExam.subjectCode || '—', icon: FaBookOpen },
                                    { label: 'Priority', value: selectedExam.priority || 'Normal', icon: FaExclamationTriangle },
                                ].map(f => {
                                    const Icon = f.icon;
                                    return <div key={f.label} className="bg-gray-50 rounded-xl p-3"><p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1"><Icon size={9} /> {f.label}</p><p className="text-sm font-bold text-gray-900 mt-0.5">{f.value}</p></div>;
                                })}
                            </div>
                            {selectedExam.instructions && (
                                <div className="bg-amber-50 rounded-xl p-4 border border-amber-100">
                                    <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider mb-1">Instructions</p>
                                    <p className="text-sm text-gray-700">{selectedExam.instructions}</p>
                                </div>
                            )}
                            {selectedExam.rejectionReason && (
                                <div className="bg-rose-50 rounded-xl p-4 border border-rose-100">
                                    <p className="text-[10px] font-bold text-rose-600 uppercase tracking-wider mb-1">Rejection Reason</p>
                                    <p className="text-sm text-gray-700">{selectedExam.rejectionReason}</p>
                                </div>
                            )}
                            {selectedExam.auditLog?.length > 0 && (
                                <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1"><FaHistory size={9} /> Audit Trail</p>
                                    <div className="space-y-1.5">
                                        {selectedExam.auditLog.slice(-5).map((entry, i) => (
                                            <div key={i} className="flex items-start gap-2 text-[11px]">
                                                <span className="w-2 h-2 rounded-full bg-gray-300 mt-1.5 flex-shrink-0" />
                                                <div>
                                                    <span className="font-bold text-gray-700">{entry.action}</span>
                                                    <span className="text-gray-400"> by {entry.performedByName || 'Unknown'}</span>
                                                    <span className="text-gray-300"> · {new Date(entry.performedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {isDean && selectedExam.status === 'pending_approval' && (
                                <div className="flex gap-3 pt-2">
                                    <button onClick={() => handleApprove(selectedExam._id)} className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-xs hover:bg-emerald-700 transition-all flex items-center justify-center gap-2"><FaCheck size={12} /> Approve</button>
                                    <button onClick={() => openRejectModal(selectedExam._id)} className="flex-1 py-2.5 bg-rose-600 text-white rounded-xl font-bold text-xs hover:bg-rose-700 transition-all flex items-center justify-center gap-2"><FaBan size={12} /> Reject</button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {showRejectModal && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowRejectModal(false)}>
                    <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl p-6" onClick={e => e.stopPropagation()}>
                        <h3 className="text-lg font-black text-gray-900 mb-2">Reject Exam</h3>
                        <p className="text-sm text-gray-500 mb-4">Provide a reason for rejecting this exam schedule.</p>
                        <textarea value={rejectionReason} onChange={e => setRejectionReason(e.target.value)} rows={4} placeholder="Enter rejection reason..." className="w-full p-3 bg-gray-50 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500 ring-1 ring-gray-100" />
                        <div className="flex gap-3 mt-4">
                            <button onClick={() => setShowRejectModal(false)} className="flex-1 py-2.5 bg-gray-100 text-gray-600 rounded-xl font-bold text-xs hover:bg-gray-200 transition-all">Cancel</button>
                            <button onClick={handleReject} disabled={!rejectionReason.trim()} className="flex-1 py-2.5 bg-rose-600 text-white rounded-xl font-bold text-xs hover:bg-rose-700 transition-all disabled:opacity-50">Reject</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FacultyExamSchedule;
