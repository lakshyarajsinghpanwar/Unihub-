import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaCalendarAlt, FaList, FaPlus, FaEdit, FaTimes, FaCheck,
    FaChevronLeft, FaChevronRight, FaPaperPlane, FaCopy, FaArchive,
    FaEye, FaSearch, FaSync, FaClock, FaMapMarkerAlt, FaCheckCircle,
    FaBuilding, FaBan, FaInfoCircle
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';
import AdminModal from '../../components/Admin/AdminModal';
import {
    EXAMS_API, CAL_API, FACILITIES_API, statusConfig, StatusPill,
    TypeBadge, formatDate, formatTime, formatDateInput, EXAM_TYPES
} from './ExamShared';

const defaultForm = {
    academicYear: '',
    semester: '',
    department: '',
    division: '',
    subject: '',
    subjectCode: '',
    credits: '',
    examType: 'Mid Semester',
    examDate: '',
    startTime: '10:00',
    endTime: '13:00',
    venue: '',
    room: '',
    duration: '3 hours',
    maxMarks: 100,
    passingMarks: 40,
    instructions: '',
    priority: 'Normal',
};

const calculateDuration = (start, end) => {
    if (!start || !end) return '';
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    const totalMinutes = (eh * 60 + em) - (sh * 60 + sm);
    if (totalMinutes <= 0) return 'Invalid';
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours > 0 && minutes > 0) return `${hours} hr ${minutes} min`;
    if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''}`;
    return `${minutes} minutes`;
};

const ExamTimetable = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [exams, setExams] = useState([]);
    const [stats, setStats] = useState(null);
    const [departments, setDepartments] = useState([]);
    const [divisions, setDivisions] = useState([]);
    const [rooms, setRooms] = useState([]);
    const [academicYears, setAcademicYears] = useState([]);

    // Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [filterDepartment, setFilterDepartment] = useState('');
    const [filterSemester, setFilterSemester] = useState('');
    const [filterType, setFilterType] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [view, setView] = useState('list'); // Default is 'list' as requested

    // Calendar month
    const [month, setMonth] = useState(() => {
        const d = new Date();
        return new Date(d.getFullYear(), d.getMonth(), 1);
    });
    const [loading, setLoading] = useState(true);

    // Modals
    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [viewingExam, setViewingExam] = useState(null);
    const [form, setForm] = useState(defaultForm);
    const [submitting, setSubmitting] = useState(false);
    const [classSubjects, setClassSubjects] = useState([]);
    const [loadingSubjects, setLoadingSubjects] = useState(false);

    const [confirmAction, setConfirmAction] = useState(null);
    const [confirmExam, setConfirmExam] = useState(null);

    const loadData = async () => {
        setLoading(true);
        try {
            const [examsRes, statsRes] = await Promise.all([
                axios.get(EXAMS_API, config),
                axios.get(`${EXAMS_API}/stats/officer`, config),
            ]);
            setExams(Array.isArray(examsRes.data) ? examsRes.data : []);
            setStats(statsRes.data);
        } catch (err) {
            toast.error('Failed to load exam timetable data');
            setExams([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
        (async () => {
            try {
                const [deptRes, divRes, roomsRes, yrRes] = await Promise.all([
                    axios.get(`${EXAMS_API}/dropdowns/departments`, config),
                    axios.get(`${EXAMS_API}/dropdowns/divisions`, config),
                    axios.get(`${FACILITIES_API}/rooms`, config),
                    axios.get(`${CAL_API}/years`, config),
                ]);
                setDepartments(deptRes.data || []);
                setDivisions(divRes.data || []);
                setRooms(roomsRes.data || []);
                const years = yrRes.data?.data || yrRes.data || [];
                setAcademicYears(years);
            } catch (e) {
                // Dropdowns optional fallback
            }
        })();
    }, []);

    // Dynamically fetch allocated subjects when department, semester, academicYear, or division change
    useEffect(() => {
        if (!form.department || !form.semester) {
            setClassSubjects([]);
            return;
        }

        const fetchSubjectsForClass = async () => {
            setLoadingSubjects(true);
            try {
                const params = new URLSearchParams({
                    department: form.department,
                    semester: form.semester,
                });
                if (form.division) params.set('division', form.division);
                if (form.academicYear) params.set('academicYear', form.academicYear);

                const res = await axios.get(`${EXAMS_API}/dropdowns/subjects?${params.toString()}`, config);
                setClassSubjects(Array.isArray(res.data) ? res.data : []);
            } catch (err) {
                setClassSubjects([]);
            } finally {
                setLoadingSubjects(false);
            }
        };

        fetchSubjectsForClass();
    }, [form.department, form.semester, form.division, form.academicYear, config]);

    // Handle subject selection to automatically populate subjectCode and credits
    const handleSubjectChange = (e) => {
        const selectedSubName = e.target.value;
        const matched = classSubjects.find(s => s.subject === selectedSubName);
        if (matched) {
            setForm(prev => ({
                ...prev,
                subject: matched.subject,
                subjectCode: matched.subjectCode || '',
                credits: matched.credits || '',
            }));
        } else {
            setForm(prev => ({ ...prev, subject: selectedSubName }));
        }
    };

    // Auto-update duration when start or end time change
    const handleTimeChange = (field, val) => {
        const newForm = { ...form, [field]: val };
        const dur = calculateDuration(newForm.startTime, newForm.endTime);
        newForm.duration = dur === 'Invalid' ? '' : dur;
        setForm(newForm);
    };

    const handleRoomChange = (roomId) => {
        const selectedRoom = rooms.find(r => r._id === roomId);
        setForm(prev => ({
            ...prev,
            room: roomId,
            venue: selectedRoom ? `${selectedRoom.roomNumber} (${selectedRoom.building?.name || 'Main'})` : prev.venue
        }));
    };

    const openCreateModal = () => {
        setEditingId(null);
        setForm({
            ...defaultForm,
            academicYear: academicYears[0]?.label || '',
            department: departments[0] || '',
            semester: '1',
            division: divisions[0] || '',
        });
        setShowModal(true);
    };

    const openEditModal = (exam) => {
        setEditingId(exam._id);
        setForm({
            academicYear: exam.academicYear || '',
            semester: String(exam.semester || ''),
            department: exam.department || '',
            division: exam.division || '',
            subject: exam.subject || '',
            subjectCode: exam.subjectCode || '',
            credits: exam.credits || '',
            examType: exam.examType || 'Mid Semester',
            examDate: formatDateInput(exam.examDate),
            startTime: exam.startTime || '10:00',
            endTime: exam.endTime || '13:00',
            venue: exam.venue || '',
            room: exam.room?._id || exam.room || '',
            duration: exam.duration || calculateDuration(exam.startTime, exam.endTime),
            maxMarks: exam.maxMarks || 100,
            passingMarks: exam.passingMarks || 40,
            instructions: exam.instructions || '',
            priority: exam.priority || 'Normal',
        });
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.subject.trim() || !form.examDate || !form.startTime || !form.endTime) {
            toast.error('Subject, exam date, start time, and end time are required');
            return;
        }

        const [sh, sm] = form.startTime.split(':').map(Number);
        const [eh, em] = form.endTime.split(':').map(Number);
        if ((eh * 60 + em) <= (sh * 60 + sm)) {
            toast.error('End time must be after start time');
            return;
        }

        setSubmitting(true);
        try {
            if (editingId) {
                await axios.put(`${EXAMS_API}/${editingId}`, form, config);
                toast.success('Exam schedule updated successfully');
            } else {
                await axios.post(EXAMS_API, form, config);
                toast.success('Exam timetable entry created as draft');
            }
            setShowModal(false);
            loadData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save exam schedule');
        } finally {
            setSubmitting(false);
        }
    };

    const handleAction = async (action, exam) => {
        try {
            if (action === 'send-to-registrar') {
                await axios.put(`${EXAMS_API}/${exam._id}/send-to-registrar`, {}, config);
                toast.success('Submitted to Registrar for approval');
            } else if (action === 'publish') {
                await axios.put(`${EXAMS_API}/${exam._id}/publish`, {}, config);
                toast.success('Exam timetable published to students & faculty');
            } else if (action === 'cancel') {
                await axios.post(`${EXAMS_API}/${exam._id}/cancel`, { cancellationReason: 'Cancelled by Examination Officer' }, config);
                toast.success('Exam cancelled');
            }
            loadData();
            setConfirmAction(null);
            setConfirmExam(null);
        } catch (err) {
            toast.error(err.response?.data?.message || `Action ${action} failed`);
        }
    };

    // Filtered exams
    const filteredExams = useMemo(() => {
        return exams.filter(e => {
            if (filterDepartment && e.department !== filterDepartment) return false;
            if (filterSemester && String(e.semester) !== String(filterSemester)) return false;
            if (filterType && e.examType !== filterType) return false;
            if (filterStatus && e.status !== filterStatus) return false;

            if (searchTerm.trim()) {
                const q = searchTerm.toLowerCase();
                const matchSubject = (e.subject || '').toLowerCase().includes(q);
                const matchCode = (e.subjectCode || '').toLowerCase().includes(q);
                const matchDiv = (e.division || '').toLowerCase().includes(q);
                const matchVenue = (e.venue || '').toLowerCase().includes(q);
                const matchDept = (e.department || '').toLowerCase().includes(q);
                if (!matchSubject && !matchCode && !matchDiv && !matchVenue && !matchDept) return false;
            }
            return true;
        });
    }, [exams, filterDepartment, filterSemester, filterType, filterStatus, searchTerm]);

    // KPI Metrics
    const metrics = useMemo(() => {
        const todayStr = new Date().toISOString().split('T')[0];
        const now = new Date();
        const total = exams.length;
        const today = exams.filter(e => formatDateInput(e.examDate) === todayStr).length;
        const upcoming = exams.filter(e => new Date(e.examDate) >= now && e.status !== 'cancelled').length;
        const published = exams.filter(e => e.status === 'published').length;
        const drafts = exams.filter(e => e.status === 'draft').length;
        return { total, today, upcoming, published, drafts };
    }, [exams]);

    // Calendar month days calculation
    const monthDays = useMemo(() => {
        const year = month.getFullYear();
        const m = month.getMonth();
        const first = new Date(year, m, 1);
        const startOffset = first.getDay();
        const daysInMonth = new Date(year, m + 1, 0).getDate();
        const days = [];
        for (let i = 0; i < startOffset; i++) days.push(null);
        for (let d = 1; d <= daysInMonth; d++) days.push(new Date(year, m, d));
        return days;
    }, [month]);

    const examsByDate = useMemo(() => {
        const map = {};
        filteredExams.forEach(e => {
            const key = formatDateInput(e.examDate);
            if (!map[key]) map[key] = [];
            map[key].push(e);
        });
        return map;
    }, [filteredExams]);

    return (
        <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto bg-slate-50/50 min-h-screen">
            {/* Standard ERP Header */}
            <AdminPageHeader
                category="EXAMINATION OFFICER"
                title="Exam Timetable"
                description="Manage examination schedules, dates, times, halls, and academic divisions."
                actions={
                    <>
                        <button
                            type="button"
                            onClick={loadData}
                            disabled={loading}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50"
                        >
                            <FaSync className={loading ? 'animate-spin' : ''} />
                            <span>Refresh</span>
                        </button>
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors"
                        >
                            <FaPlus />
                            <span>New Timetable Entry</span>
                        </button>
                    </>
                }
            />

            {/* Compact KPI Statistics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
                <AdminMetricCard
                    title="Total Exams"
                    value={metrics.total}
                    subtitle="Recorded schedules"
                    icon={FaCalendarAlt}
                />
                <AdminMetricCard
                    title="Today's Exams"
                    value={metrics.today}
                    subtitle="Conducting today"
                    icon={FaClock}
                    accentColor="text-blue-700"
                />
                <AdminMetricCard
                    title="Upcoming"
                    value={metrics.upcoming}
                    subtitle="Future dates"
                    icon={FaCalendarAlt}
                    accentColor="text-sky-700"
                />
                <AdminMetricCard
                    title="Published"
                    value={metrics.published}
                    subtitle="Visible to students"
                    icon={FaCheckCircle}
                    accentColor="text-emerald-700"
                />
                <AdminMetricCard
                    title="Drafts"
                    value={metrics.drafts}
                    subtitle="Awaiting final review"
                    icon={FaInfoCircle}
                    accentColor="text-slate-600"
                />
            </div>

            {/* Compact Filter Toolbar & View Switcher */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                <div className="flex flex-1 flex-col sm:flex-row gap-2.5 items-center">
                    <div className="relative w-full sm:w-64">
                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                        <input
                            type="text"
                            placeholder="Search subject, code, division, hall..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-800 placeholder-slate-400"
                        />
                    </div>

                    <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                        <select
                            value={filterDepartment}
                            onChange={(e) => setFilterDepartment(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="">All Departments</option>
                            {departments.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>

                        <select
                            value={filterSemester}
                            onChange={(e) => setFilterSemester(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="">All Semesters</option>
                            {[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>Semester {s}</option>)}
                        </select>

                        <select
                            value={filterType}
                            onChange={(e) => setFilterType(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="">All Types</option>
                            {EXAM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>

                        <select
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="">All Status</option>
                            <option value="draft">Draft</option>
                            <option value="pending_registrar">Pending Registrar</option>
                            <option value="published">Published</option>
                            <option value="cancelled">Cancelled</option>
                        </select>
                    </div>
                </div>

                {/* View Switcher: Schedule / List vs Calendar */}
                <div className="flex items-center gap-2 self-end md:self-center">
                    <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                        <button
                            type="button"
                            onClick={() => setView('list')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                                view === 'list' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            <FaList className="text-[11px]" />
                            <span>Schedule / List</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setView('calendar')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                                view === 'calendar' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            <FaCalendarAlt className="text-[11px]" />
                            <span>Calendar</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* VIEW 1: Primary Data Table (Default) */}
            {view === 'list' && (
                <div className="bg-white border border-slate-200/80 rounded-xl shadow-sm overflow-hidden">
                    {loading ? (
                        <div className="p-12 text-center text-slate-500">
                            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                            <p className="text-xs font-semibold">Loading exam schedules...</p>
                        </div>
                    ) : filteredExams.length === 0 ? (
                        <div className="p-12 text-center text-slate-500">
                            <FaCalendarAlt className="mx-auto text-3xl text-slate-300 mb-2" />
                            <p className="text-sm font-semibold text-slate-700">No examination schedules match your filters</p>
                            <p className="text-xs text-slate-400 mt-0.5">Try resetting search criteria or create a new timetable entry.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                    <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                        <th className="py-3 px-4">Date</th>
                                        <th className="py-3 px-3">Time</th>
                                        <th className="py-3 px-4">Subject & Code</th>
                                        <th className="py-3 px-3">Division</th>
                                        <th className="py-3 px-3">Semester</th>
                                        <th className="py-3 px-3">Exam Type</th>
                                        <th className="py-3 px-3">Exam Hall</th>
                                        <th className="py-3 px-3">Status</th>
                                        <th className="py-3 px-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredExams.map(exam => {
                                        const dateStr = formatDate(exam.examDate);
                                        const timeStr = `${formatTime(exam.startTime)} – ${formatTime(exam.endTime)}`;
                                        const isEditable = ['draft', 'rejected', 'pending_registrar'].includes(exam.status);

                                        return (
                                            <tr key={exam._id} className="hover:bg-slate-50/70 transition-colors">
                                                {/* Date */}
                                                <td className="py-3 px-4 whitespace-nowrap font-bold text-slate-800">
                                                    {dateStr}
                                                </td>

                                                {/* Time */}
                                                <td className="py-3 px-3 whitespace-nowrap text-slate-600 text-[11px]">
                                                    {timeStr}
                                                    {exam.duration && (
                                                        <div className="text-[10px] text-slate-400 font-normal">
                                                            {exam.duration}
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Subject & Code */}
                                                <td className="py-3 px-4 max-w-xs">
                                                    <div className="font-bold text-slate-800 text-sm leading-snug">
                                                        {exam.subject}
                                                    </div>
                                                    <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                                                        {exam.subjectCode || '—'} {exam.credits ? `• ${exam.credits} cr` : ''}
                                                    </div>
                                                </td>

                                                {/* Division */}
                                                <td className="py-3 px-3 whitespace-nowrap font-semibold text-slate-700">
                                                    {exam.division}
                                                </td>

                                                {/* Semester */}
                                                <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                                                    Sem {exam.semester}
                                                </td>

                                                {/* Exam Type */}
                                                <td className="py-3 px-3 whitespace-nowrap">
                                                    <TypeBadge type={exam.examType} />
                                                </td>

                                                {/* Hall */}
                                                <td className="py-3 px-3 whitespace-nowrap text-slate-600 text-[11px]">
                                                    {exam.venue || exam.room?.roomNumber ? (
                                                        <span className="flex items-center gap-1 text-slate-700 font-medium">
                                                            <FaMapMarkerAlt className="text-slate-400 text-[10px]" />
                                                            {exam.venue || exam.room?.roomNumber}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400 italic">No hall assigned</span>
                                                    )}
                                                </td>

                                                {/* Status */}
                                                <td className="py-3 px-3 whitespace-nowrap">
                                                    <StatusPill status={exam.status} />
                                                </td>

                                                {/* Actions */}
                                                <td className="py-3 px-4 whitespace-nowrap text-right">
                                                    <div className="inline-flex items-center gap-1">
                                                        {/* Eye Icon Only for View Details */}
                                                        <button
                                                            type="button"
                                                            onClick={() => setViewingExam(exam)}
                                                            title="View exam details"
                                                            aria-label="View exam details"
                                                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                                        >
                                                            <FaEye className="text-xs" />
                                                        </button>

                                                        {/* Edit action */}
                                                        {isEditable && (
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditModal(exam)}
                                                                title="Edit timetable entry"
                                                                aria-label="Edit timetable entry"
                                                                className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-md transition-colors"
                                                            >
                                                                <FaEdit className="text-xs" />
                                                            </button>
                                                        )}

                                                        {/* Contextual actions */}
                                                        {exam.status === 'draft' && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleAction('send-to-registrar', exam)}
                                                                title="Send to Registrar for approval"
                                                                aria-label="Submit for approval"
                                                                className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-md transition-colors"
                                                            >
                                                                <FaPaperPlane className="text-[9px]" />
                                                                <span>Submit</span>
                                                            </button>
                                                        )}

                                                        {exam.status === 'approved' && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleAction('publish', exam)}
                                                                title="Publish exam schedule"
                                                                aria-label="Publish exam schedule"
                                                                className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-md transition-colors"
                                                            >
                                                                <FaCheckCircle className="text-[9px]" />
                                                                <span>Publish</span>
                                                            </button>
                                                        )}

                                                        {['draft', 'pending_registrar'].includes(exam.status) && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setConfirmAction('cancel');
                                                                    setConfirmExam(exam);
                                                                }}
                                                                title="Cancel examination"
                                                                aria-label="Cancel examination"
                                                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                                                            >
                                                                <FaBan className="text-xs" />
                                                            </button>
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
            )}

            {/* VIEW 2: Compact Calendar View */}
            {view === 'calendar' && (
                <div className="bg-white border border-slate-200/80 rounded-xl shadow-sm p-4 space-y-3">
                    {/* Calendar Month Controls */}
                    <div className="flex items-center justify-between">
                        <h3 className="font-bold text-slate-800 text-sm">
                            {month.toLocaleString('default', { month: 'long', year: 'numeric' })}
                        </h3>
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
                            >
                                <FaChevronLeft className="text-xs" />
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const d = new Date();
                                    setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                                }}
                                className="px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                            >
                                Today
                            </button>
                            <button
                                type="button"
                                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
                            >
                                <FaChevronRight className="text-xs" />
                            </button>
                        </div>
                    </div>

                    {/* Weekday headers */}
                    <div className="grid grid-cols-7 gap-1 text-center font-bold text-[11px] text-slate-500 uppercase tracking-wider py-1 border-b border-slate-100">
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                            <div key={d}>{d}</div>
                        ))}
                    </div>

                    {/* Day cells */}
                    <div className="grid grid-cols-7 gap-1.5">
                        {monthDays.map((d, i) => {
                            if (!d) return <div key={`empty-${i}`} className="min-h-[90px] bg-slate-50/40 rounded-lg" />;
                            const key = formatDateInput(d);
                            const dayExams = examsByDate[key] || [];
                            const isToday = formatDateInput(d) === formatDateInput(new Date());

                            return (
                                <div
                                    key={key}
                                    className={`min-h-[90px] p-2 rounded-lg border transition-colors flex flex-col ${
                                        isToday
                                            ? 'bg-blue-50/40 border-blue-300'
                                            : dayExams.length > 0
                                                ? 'bg-white border-slate-200/90'
                                                : 'bg-white/60 border-slate-200/50'
                                    }`}
                                >
                                    <div className="flex items-center justify-between text-xs mb-1">
                                        <span className={`font-bold ${isToday ? 'text-blue-700' : 'text-slate-700'}`}>
                                            {d.getDate()}
                                        </span>
                                        {dayExams.length > 0 && (
                                            <span className="text-[10px] font-semibold text-slate-500">
                                                {dayExams.length} exam{dayExams.length > 1 ? 's' : ''}
                                            </span>
                                        )}
                                    </div>

                                    <div className="space-y-1 overflow-y-auto max-h-24">
                                        {dayExams.map(ex => (
                                            <button
                                                key={ex._id}
                                                type="button"
                                                onClick={() => setViewingExam(ex)}
                                                className="w-full text-left p-1 rounded bg-slate-50 hover:bg-blue-50 border border-slate-200/80 text-[10px] leading-tight transition-colors truncate block"
                                            >
                                                <div className="font-bold text-slate-800 truncate">{ex.subject}</div>
                                                <div className="text-slate-500 font-normal truncate">
                                                    {ex.division} • {formatTime(ex.startTime)}
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Read-Only Exam Details Modal */}
            <AdminModal
                isOpen={!!viewingExam}
                onClose={() => setViewingExam(null)}
                title={viewingExam?.subject || 'Exam Details'}
                subtitle={`${viewingExam?.subjectCode || '—'} • ${viewingExam?.examType || 'Examination'}`}
                icon={FaCalendarAlt}
                maxWidth="max-w-2xl"
                footer={
                    <div className="flex items-center justify-between w-full">
                        <div className="flex items-center gap-2">
                            {viewingExam && ['draft', 'rejected'].includes(viewingExam.status) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const toEdit = viewingExam;
                                        setViewingExam(null);
                                        openEditModal(toEdit);
                                    }}
                                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 shadow-sm"
                                >
                                    Edit Schedule
                                </button>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => setViewingExam(null)}
                            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-lg shadow-sm"
                        >
                            Close
                        </button>
                    </div>
                }
            >
                {viewingExam && (
                    <div className="space-y-4">
                        {/* Meta Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200/80 text-xs">
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Department</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewingExam.department}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Semester & Division</div>
                                <div className="font-semibold text-slate-800 mt-0.5">Sem {viewingExam.semester} • Div {viewingExam.division}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Academic Year</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewingExam.academicYear}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Status</div>
                                <div className="mt-0.5"><StatusPill status={viewingExam.status} /></div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Date</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{formatDate(viewingExam.examDate)}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Timing</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{formatTime(viewingExam.startTime)} – {formatTime(viewingExam.endTime)}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Duration</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewingExam.duration || '—'}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Exam Hall / Venue</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewingExam.venue || viewingExam.room?.roomNumber || 'None'}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Max Marks</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewingExam.maxMarks}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Passing Marks</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewingExam.passingMarks}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Credits</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewingExam.credits || '—'}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Priority</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewingExam.priority || 'Normal'}</div>
                            </div>
                        </div>

                        {/* Instructions */}
                        {viewingExam.instructions && (
                            <div>
                                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1 block">Instructions & Guidelines</label>
                                <div className="bg-white p-3 rounded-lg border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap leading-relaxed shadow-xs">
                                    {viewingExam.instructions}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </AdminModal>

            {/* Create / Edit Timetable Modal (5 Structured Sections) */}
            <AdminModal
                isOpen={showModal}
                onClose={() => setShowModal(false)}
                title={editingId ? 'Edit Exam Timetable Entry' : 'Create New Timetable Entry'}
                subtitle="Specify academic context, subject, timing, hall assignment, and evaluation criteria."
                icon={FaCalendarAlt}
                maxWidth="max-w-2xl"
                footer={
                    <div className="flex items-center justify-end gap-2 w-full">
                        <button
                            type="button"
                            onClick={() => setShowModal(false)}
                            className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleSubmit}
                            disabled={submitting}
                            className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors disabled:opacity-50"
                        >
                            {submitting ? 'Saving...' : editingId ? 'Update Timetable Entry' : 'Save Timetable Entry'}
                        </button>
                    </div>
                }
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* SECTION 1: Academic Context */}
                    <div className="space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1 pb-1 border-b border-slate-100">
                            <span>1. Academic Context</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Academic Year</label>
                                <select
                                    value={form.academicYear}
                                    onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                    <option value="">Select Year</option>
                                    {academicYears.map(y => <option key={y._id || y.label} value={y.label}>{y.label}</option>)}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Semester</label>
                                <select
                                    value={form.semester}
                                    onChange={(e) => setForm({ ...form, semester: e.target.value })}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                    {[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>Semester {s}</option>)}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Department</label>
                                <select
                                    value={form.department}
                                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                    <option value="">Select Dept</option>
                                    {departments.map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Division</label>
                                <select
                                    value={form.division}
                                    onChange={(e) => setForm({ ...form, division: e.target.value })}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                    <option value="">Select Division</option>
                                    {divisions.map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* SECTION 2: Examination & Subject */}
                    <div className="space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1 pb-1 border-b border-slate-100">
                            <span>2. Examination Details</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-2">
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Subject <span className="text-rose-500">*</span>
                                    {loadingSubjects && <span className="ml-2 text-[10px] text-blue-600">loading subjects...</span>}
                                </label>
                                {classSubjects.length > 0 ? (
                                    <select
                                        value={form.subject}
                                        onChange={handleSubjectChange}
                                        className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                    >
                                        <option value="">Select Allocated Subject</option>
                                        {classSubjects.map(s => (
                                            <option key={s.subjectCode || s.subject} value={s.subject}>
                                                {s.subject} ({s.subjectCode}) {s.credits ? `• ${s.credits} cr` : ''}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        type="text"
                                        value={form.subject}
                                        onChange={(e) => setForm({ ...form, subject: e.target.value })}
                                        placeholder="e.g. Programming Fundamentals"
                                        className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                    />
                                )}
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Subject Code
                                </label>
                                <input
                                    type="text"
                                    value={form.subjectCode}
                                    onChange={(e) => setForm({ ...form, subjectCode: e.target.value })}
                                    placeholder="e.g. CSE101"
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Exam Type
                                </label>
                                <select
                                    value={form.examType}
                                    onChange={(e) => setForm({ ...form, examType: e.target.value })}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                    {EXAM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                            </div>

                            <div className="sm:col-span-2">
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Exam Date <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="date"
                                    value={form.examDate}
                                    onChange={(e) => setForm({ ...form, examDate: e.target.value })}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                />
                            </div>
                        </div>
                    </div>

                    {/* SECTION 3: Schedule */}
                    <div className="space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1 pb-1 border-b border-slate-100">
                            <span>3. Time Schedule & Duration</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Start Time <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="time"
                                    value={form.startTime}
                                    onChange={(e) => handleTimeChange('startTime', e.target.value)}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    End Time <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="time"
                                    value={form.endTime}
                                    onChange={(e) => handleTimeChange('endTime', e.target.value)}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Duration
                                </label>
                                <input
                                    type="text"
                                    value={form.duration}
                                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                                    placeholder="e.g. 3 hours"
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                />
                            </div>
                        </div>
                    </div>

                    {/* SECTION 4: Hall & Marks */}
                    <div className="space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1 pb-1 border-b border-slate-100">
                            <span>4. Hall Allocation & Grading Criteria</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                            <div className="sm:col-span-2">
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Assigned Hall / Venue
                                </label>
                                <select
                                    value={form.room}
                                    onChange={(e) => handleRoomChange(e.target.value)}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                    <option value="">Select Active Hall</option>
                                    {rooms.map(r => (
                                        <option key={r._id} value={r._id}>
                                            {r.roomNumber} ({r.building?.name || 'Main'}) • Capacity: {r.capacity}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Max Marks
                                </label>
                                <input
                                    type="number"
                                    value={form.maxMarks}
                                    onChange={(e) => setForm({ ...form, maxMarks: Number(e.target.value) })}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Passing Marks
                                </label>
                                <input
                                    type="number"
                                    value={form.passingMarks}
                                    onChange={(e) => setForm({ ...form, passingMarks: Number(e.target.value) })}
                                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                />
                            </div>
                        </div>
                    </div>

                    {/* SECTION 5: Instructions */}
                    <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            5. Examination Instructions
                        </label>
                        <textarea
                            rows={2}
                            value={form.instructions}
                            onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                            placeholder="e.g. Non-programmable calculators allowed. Reporting time 15 minutes before exam."
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                    </div>
                </form>
            </AdminModal>

            {/* Cancel Confirmation Modal */}
            <AdminModal
                isOpen={!!confirmAction}
                onClose={() => setConfirmAction(null)}
                title="Cancel Examination"
                subtitle={`Confirm cancellation of ${confirmExam?.subject || 'this exam'}`}
                icon={FaBan}
                maxWidth="max-w-md"
                footer={
                    <div className="flex items-center justify-end gap-2 w-full">
                        <button
                            type="button"
                            onClick={() => setConfirmAction(null)}
                            className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                        >
                            Back
                        </button>
                        <button
                            type="button"
                            onClick={() => handleAction('cancel', confirmExam)}
                            className="px-4 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-sm"
                        >
                            Confirm Cancellation
                        </button>
                    </div>
                }
            >
                <p className="text-xs text-slate-600 leading-relaxed">
                    Are you sure you want to cancel the scheduled exam for <b>{confirmExam?.subject}</b> ({confirmExam?.division}) on {formatDate(confirmExam?.examDate)}? Students and faculty will be notified of this cancellation.
                </p>
            </AdminModal>
        </div>
    );
};

export default ExamTimetable;