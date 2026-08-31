import React, { useEffect, useMemo, useState, useRef } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaCalendarAlt, FaPlus, FaEdit, FaTimes, FaCheck, FaChevronLeft, FaChevronRight, FaPaperPlane, FaCopy, FaArchive } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { EXAMS_API, CAL_API, FACILITIES_API, statusConfig, StatusPill, TypeBadge, formatDate, formatTime, formatDateInput, EXAM_TYPES } from './ExamShared';

const defaultForm = {
    academicYear: '', semester: '', department: '', division: '', subject: '',
    subjectCode: '', credits: '', examType: '', examDate: '', startTime: '10:00', endTime: '13:00',
    venue: '', room: '', duration: '', maxMarks: 100, passingMarks: 40, instructions: '', priority: 'Normal',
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

    const [searchTerm, setSearchTerm] = useState('');
    const [filterDepartment, setFilterDepartment] = useState('');
    const [filterSemester, setFilterSemester] = useState('');
    const [filterType, setFilterType] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [view, setView] = useState('timetable');

    const [month, setMonth] = useState(() => {
        const d = new Date();
        return new Date(d.getFullYear(), d.getMonth(), 1);
    });
    const [loading, setLoading] = useState(true);

    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(defaultForm);
    const [submitting, setSubmitting] = useState(false);
    const [classSubjects, setClassSubjects] = useState([]);

    const [confirmAction, setConfirmAction] = useState(null);
    const [confirmExam, setConfirmExam] = useState(null);

    const calRef = useRef();

    const loadData = async () => {
        setLoading(true);
        try {
            const [examsRes, statsRes] = await Promise.all([
                axios.get(EXAMS_API, config),
                axios.get(`${EXAMS_API}/stats/officer`, config),
            ]);
            setExams(examsRes.data);
            setStats(statsRes.data);
        } catch (err) {
            toast.error('Failed to load exam data');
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
            } catch (e) { /* dropdowns optional */ }
        })();
    }, []);

    // ── Month grid for timetable view ──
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
        exams.forEach(e => {
            if (!e.examDate) return;
            const key = new Date(e.examDate).toDateString();
            if (!map[key]) map[key] = [];
            map[key].push(e);
        });
        return map;
    }, [exams]);

    const filtered = useMemo(() => {
        const term = searchTerm.toLowerCase();
        return exams.filter(e =>
            (!searchTerm ||
                e.subject?.toLowerCase().includes(term) ||
                e.subjectCode?.toLowerCase().includes(term) ||
                e.division?.toLowerCase().includes(term) ||
                e.venue?.toLowerCase().includes(term)) &&
            (!filterDepartment || e.department === filterDepartment) &&
            (!filterSemester || e.semester === Number(filterSemester)) &&
            (!filterType || e.examType === filterType) &&
            (!filterStatus || e.status === filterStatus)
        );
    }, [exams, searchTerm, filterDepartment, filterSemester, filterType, filterStatus]);

    const upcomingOnDay = (dayKey) => (examsByDate[dayKey] || []).sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

    const changeMonth = (delta) => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));

    const openCreate = () => {
        setEditingId(null);
        const defaultYear = academicYears.find(y => y.isActive)?.label || academicYears[0]?.label || '2026-2027';
        setForm({
            ...defaultForm,
            academicYear: defaultYear,
            department: departments[0] || 'Computer Science & Engineering',
            examType: 'Mid Semester',
            examDate: formatDateInput(new Date()),
        });
        setShowModal(true);
    };

    const openEdit = (exam) => {
        setEditingId(exam._id);
        setForm({
            academicYear: exam.academicYear, semester: exam.semester, department: exam.department,
            division: exam.division, subject: exam.subject, subjectCode: exam.subjectCode || '',
            credits: exam.credits || '', examType: exam.examType,
            examDate: formatDateInput(exam.examDate), startTime: exam.startTime, endTime: exam.endTime,
            venue: exam.venue || '', room: exam.room?._id || exam.room || '',
            duration: exam.duration || '', maxMarks: exam.maxMarks, passingMarks: exam.passingMarks,
            instructions: exam.instructions || '', priority: exam.priority || 'Normal',
        });
        setShowModal(true);
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm(prev => {
            const next = { ...prev, [name]: value };
            // Auto-fill subject code / credits from the real course allocation when a subject is picked
            if (name === 'subject') {
                const match = classSubjects.find(s => s.subject.toLowerCase() === value.toLowerCase());
                if (match) {
                    next.subjectCode = match.subjectCode || '';
                    next.credits = match.credits != null ? match.credits : '';
                }
            }
            return next;
        });
    };

    // Real-data dropdowns for the form: divisions (dept+academicYear+semester) and offered subjects
    useEffect(() => {
        if (!form.department || !form.semester) return;
        (async () => {
            try {
                const [divRes, subRes] = await Promise.all([
                    axios.get(`${EXAMS_API}/dropdowns/divisions`, { ...config, params: { department: form.department, semester: form.semester, academicYear: form.academicYear || undefined } }),
                    axios.get(`${EXAMS_API}/dropdowns/subjects`, { ...config, params: { department: form.department, semester: form.semester, division: form.division || undefined } }),
                ]);
                if (Array.isArray(divRes.data)) setDivisions(divRes.data);
                setClassSubjects(subRes.data || []);
            } catch (e) { /* optional dropdowns */ }
        })();
    }, [form.department, form.semester, form.academicYear, form.division, showModal]);

    // Auto-calculated duration (min) from start/end when the officer did not enter one
    const autoDuration = useMemo(() => {
        if (form.duration) return form.duration;
        if (!form.startTime || !form.endTime) return '';
        const [sh, sm] = form.startTime.split(':').map(Number);
        const [eh, em] = form.endTime.split(':').map(Number);
        const mins = (eh * 60 + em) - (sh * 60 + sm);
        return mins > 0 ? mins : '';
    }, [form.startTime, form.endTime, form.duration]);

    const submitSingle = async () => {
        if (!form.subject || !form.examDate || !form.department || !form.division || !form.examType) {
            toast.error('Subject, Department, Division, Exam Type and Date are required');
            return;
        }
        if (form.startTime >= form.endTime) {
            toast.error('Start time must be before end time');
            return;
        }
        if (Number(form.maxMarks) <= 0 || Number(form.passingMarks) > Number(form.maxMarks) || Number(form.passingMarks) <= 0) {
            toast.error(`Passing marks must be between 1 and max marks (${form.maxMarks})`);
            return;
        }
        setSubmitting(true);
        const payload = {
            ...form,
            semester: Number(form.semester || 1),
            maxMarks: Number(form.maxMarks),
            passingMarks: Number(form.passingMarks),
            room: form.room || null,
            credits: form.credits ? Number(form.credits) : null,
            duration: form.duration ? Number(form.duration) : undefined,
        };
        try {
            if (editingId) {
                const res = await axios.put(`${EXAMS_API}/${editingId}`, payload, config);
                toast.success('Timetable entry updated');
                setExams(prev => prev.map(e => (e._id === editingId ? { ...e, ...res.data } : e)));
            } else {
                const res = await axios.post(EXAMS_API, payload, config);
                toast.success('Timetable entry created as draft');
                setExams(prev => [...prev, res.data]);
            }
            setShowModal(false);
            loadData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save timetable entry');
        } finally {
            setSubmitting(false);
        }
    };

    const runAction = async (exam, action) => {
        try {
            let res;
            if (action === 'publish') res = await axios.put(`${EXAMS_API}/${exam._id}/publish`, {}, config);
            if (action === 'cancel') res = await axios.post(`${EXAMS_API}/${exam._id}/cancel`, { reason: 'Cancelled by Examination Officer' }, config);
            if (action === 'sendToRegistrar') res = await axios.put(`${EXAMS_API}/${exam._id}/send-to-registrar`, {}, config);
            if (action === 'sendForApproval') res = await axios.put(`${EXAMS_API}/${exam._id}/send-for-approval`, {}, config);
            if (action === 'archive') res = await axios.put(`${EXAMS_API}/${exam._id}/archive`, {}, config);
            if (action === 'duplicate') res = await axios.post(`${EXAMS_API}/${exam._id}/duplicate`, { academicYear: exam.academicYear }, config);
            toast.success(res.data?.message || 'Action completed');
            loadData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
        setConfirmAction(null);
    };

    const canEdit = (exam) => ['draft', 'rejected', 'pending_registrar'].includes(exam.status);
    const canPublish = (exam) => exam.status === 'approved';
    const canCancel = (exam) => !['archived', 'cancelled'].includes(exam.status);

    // ── Summary cards ──
    const todayKey = new Date().toDateString();
    const todayCount = (examsByDate[todayKey] || []).length;
    const upcomingCount = exams.filter(e => e.status !== 'cancelled' && e.status !== 'archived' && new Date(e.examDate) >= new Date(todayKey)).length;
    const completedCount = exams.filter(e => new Date(e.examDate) < new Date(todayKey)).length;

    const modal = (
        <div className="fixed inset-0 bg-black/40 flex items-start justify-center z-50 overflow-y-auto py-8">
            <div className="bg-white rounded-xl shadow-2xl w-[640px] p-6 max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-lg font-bold text-gray-800">{editingId ? 'Edit Timetable Entry' : 'Create Timetable Entry'}</h2>
                    <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><FaTimes /></button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-semibold text-gray-600">Academic Year
                        <select name="academicYear" value={form.academicYear} onChange={handleChange} className="mt-1 w-full border rounded-lg p-2 text-sm">
                            {(academicYears.length ? academicYears.map(y => y.label) : ['2026-2027', '2025-2026']).map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                    </label>
                    <label className="text-xs font-semibold text-gray-600">Semester
                        <select name="semester" value={form.semester} onChange={handleChange} className="mt-1 w-full border rounded-lg p-2 text-sm">
                            {[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </label>
                    <label className="text-xs font-semibold text-gray-600">Department
                        <select name="department" value={form.department} onChange={handleChange} className="mt-1 w-full border rounded-lg p-2 text-sm">
                            {departments.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </label>
                    <label className="text-xs font-semibold text-gray-600">Division
                        <select name="division" value={form.division} onChange={handleChange} className="mt-1 w-full border rounded-lg p-2 text-sm">
                            <option value="">Select division</option>
                            {divisions.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </label>
                    <label className="text-xs font-semibold text-gray-600">Subject
                        <input list="classSubjects" name="subject" value={form.subject} onChange={handleChange} placeholder="Select an allocated subject" className="mt-1 w-full border rounded-lg p-2 text-sm" />
                        <datalist id="classSubjects">
                            {classSubjects.map(s => <option key={s.subjectCode || s.subject} value={s.subject}>{s.subjectCode} · Sem {form.semester} · {s.subjectType}</option>)}
                        </datalist>
                    </label>
                    <label className="text-xs font-semibold text-gray-600">Subject Code
                        <input name="subjectCode" value={form.subjectCode} onChange={handleChange} placeholder="auto-filled" disabled className="mt-1 w-full border rounded-lg p-2 text-sm bg-gray-50 text-gray-500" />
                    </label>
                    <label className="text-xs font-semibold text-gray-600">Exam Type
                        <select name="examType" value={form.examType} onChange={handleChange} className="mt-1 w-full border rounded-lg p-2 text-sm">
                            {EXAM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                    </label>
                    <label className="text-xs font-semibold text-gray-600">Exam Date
                        <input type="date" name="examDate" value={form.examDate} onChange={handleChange} className="mt-1 w-full border rounded-lg p-2 text-sm" />
                    </label>
                    <label className="text-xs font-semibold text-gray-600">Start Time
                        <input type="time" name="startTime" value={form.startTime} onChange={handleChange} className="mt-1 w-full border rounded-lg p-2 text-sm" />
                    </label>
                    <label className="text-xs font-semibold text-gray-600">End Time
                        <input type="time" name="endTime" value={form.endTime} onChange={handleChange} className="mt-1 w-full border rounded-lg p-2 text-sm" />
                    </label>
                    <label className="text-xs font-semibold text-gray-600">Exam Hall (Room)
                        <select name="room" value={form.room} onChange={handleChange} className="mt-1 w-full border rounded-lg p-2 text-sm">
                            <option value="">No hall assigned</option>
                            {rooms.filter(r => r.status === 'Active').map(r => <option key={r._id} value={r._id}>{r.roomNumber} (Cap {r.capacity})</option>)}
                        </select>
                    </label>
                    <label className="text-xs font-semibold text-gray-600">Max Marks
                        <input type="number" name="maxMarks" value={form.maxMarks} onChange={handleChange} className="mt-1 w-full border rounded-lg p-2 text-sm" />
                    </label>
                    <label className="text-xs font-semibold text-gray-600">Passing Marks
                        <input type="number" name="passingMarks" value={form.passingMarks} onChange={handleChange} className="mt-1 w-full border rounded-lg p-2 text-sm" />
                    </label>
                    <label className="text-xs font-semibold text-gray-600">Duration (min)
                        <input type="number" name="duration" value={autoDuration} onChange={handleChange} placeholder="auto" className="mt-1 w-full border rounded-lg p-2 text-sm" />
                    </label>
                    <label className="text-xs font-semibold text-gray-600">Priority
                        <select name="priority" value={form.priority} onChange={handleChange} className="mt-1 w-full border rounded-lg p-2 text-sm">
                            {['Normal', 'High', 'Urgent'].map(p => <option key={p} value={p}>{p}</option>)}
                        </select>
                    </label>
                    <label className="col-span-2 text-xs font-semibold text-gray-600">Instructions
                        <textarea name="instructions" value={form.instructions} onChange={handleChange} rows="2" className="mt-1 w-full border rounded-lg p-2 text-sm" />
                    </label>
                </div>
                <div className="flex justify-end gap-2 mt-5">
                    <button onClick={() => setShowModal(false)} className="px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg">Cancel</button>
                    <button onClick={submitSingle} disabled={submitting} className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-50">
                        {submitting ? 'Saving...' : editingId ? 'Save Changes' : 'Create Entry'}
                    </button>
                </div>
            </div>
        </div>
    );

    const confirmModal = confirmExam && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-2xl w-[420px] p-6">
                <h3 className="text-base font-bold text-gray-800 mb-2">Confirm {confirmAction === 'cancel' ? 'Cancel' : confirmAction} Exam</h3>
                <p className="text-sm text-gray-600 mb-4">
                    {confirmAction === 'cancel'
                        ? `Cancel ${confirmExam.subject} (${confirmExam.division}) on ${formatDate(confirmExam.examDate)}? This cannot be undone.`
                        : confirmAction === 'archive'
                            ? `Archive ${confirmExam.subject} (${confirmExam.division})?`
                            : confirmAction === 'duplicate'
                                ? `Create a draft copy of ${confirmExam.subject} (${confirmExam.division}) for ${confirmExam.academicYear}?`
                                : `Publish ${confirmExam.subject} (${confirmExam.division}) to students and the academic calendar?`}
                </p>
                <div className="flex justify-end gap-2">
                    <button onClick={() => setConfirmAction(null)} className="px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg">Close</button>
                    <button onClick={() => runAction(confirmExam, confirmAction)} className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg">Confirm</button>
                </div>
            </div>
        </div>
    );

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap justify-between items-center gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Exam Timetable</h1>
                    <p className="text-sm text-gray-500">Manage the final examination timetable for {user?.name || ''}</p>
                </div>
                <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg">
                    <FaPlus /> New Timetable Entry
                </button>
            </div>

            {/* Summary cards */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                {[
                    { label: 'Total Exams', value: exams.length, color: 'text-slate-700 bg-slate-50 border-slate-200' },
                    { label: 'Today', value: todayCount, color: 'text-sky-700 bg-sky-50 border-sky-200' },
                    { label: 'Upcoming', value: upcomingCount, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
                    { label: 'Completed', value: completedCount, color: 'text-gray-600 bg-gray-100 border-gray-200' },
                    { label: 'Cancelled', value: exams.filter(e => e.status === 'cancelled').length, color: 'text-red-700 bg-red-50 border-red-200' },
                ].map(card => (
                    <div key={card.label} className={`border rounded-xl p-4 ${card.color}`}>
                        <div className="text-xs font-semibold uppercase tracking-wide opacity-70">{card.label}</div>
                        <div className="text-3xl font-bold mt-1">{card.value}</div>
                    </div>
                ))}
                {stats?.countdown ? (
                    <div className="border rounded-xl p-4 bg-indigo-50 border-indigo-200 text-indigo-700">
                        <div className="text-xs font-semibold uppercase tracking-wide opacity-70">Next Exam in</div>
                        <div className="text-3xl font-bold mt-1">{stats.countdown} days</div>
                    </div>
                ) : null}
            </div>

            {/* Toolbar */}
            <div className="flex flex-wrap items-center gap-3 bg-white border rounded-xl p-4">
                <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search subject / code / division / venue" className="border rounded-lg px-3 py-2 text-sm flex-1 min-w-[220px]" />
                <select value={filterDepartment} onChange={e => setFilterDepartment(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
                    <option value="">All Departments</option>
                    {departments.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
                <select value={filterSemester} onChange={e => setFilterSemester(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
                    <option value="">All Semesters</option>
                    {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>Sem {s}</option>)}
                </select>
                <select value={filterType} onChange={e => setFilterType(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
                    <option value="">All Types</option>
                    {EXAM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
                    <option value="">All Statuses</option>
                    {Object.keys(statusConfig).map(s => <option key={s} value={s}>{statusConfig[s].label}</option>)}
                </select>
                <div className="border rounded-lg overflow-hidden flex">
                    {['timetable', 'list'].map(v => (
                        <button key={v} onClick={() => setView(v)} className={`px-4 py-2 text-sm font-semibold ${view === v ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
                            {v === 'timetable' ? 'Timetable' : 'List'}
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <div className="flex justify-center py-16"><p className="text-sm text-gray-500">Loading timetable…</p></div>
            ) : filtered.length === 0 ? (
                <div className="bg-white border rounded-xl p-10 text-center text-gray-500 text-sm">
                    No exams match the current view. Use "New Timetable Entry" to schedule examinations.
                </div>
            ) : view === 'timetable' ? (
                <div className="bg-white border rounded-xl">
                    <div className="flex items-center justify-between px-4 py-3 border-b">
                        <button onClick={() => changeMonth(-1)} className="p-2 hover:bg-gray-100 rounded-lg"><FaChevronLeft /></button>
                        <h3 className="font-bold text-gray-800">{month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</h3>
                        <button onClick={() => changeMonth(1)} className="p-2 hover:bg-gray-100 rounded-lg"><FaChevronRight /></button>
                    </div>
                    {/* Day columns for the month with exams */}
                    <div className="grid gap-2 p-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {monthDays.filter(Boolean).map(day => {
                            const key = day.toDateString();
                            const dayExams = upcomingOnDay(key);
                            if (dayExams.length === 0) return null;
                            return (
                                <div key={key} className={`border rounded-lg p-3 ${key === todayKey ? 'bg-indigo-50 border-indigo-300' : 'bg-gray-50'}`}>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-bold text-gray-700">{formatDate(day)}</span>
                                        <span className="text-[10px] font-semibold text-indigo-600">{dayExams.length} exam(s)</span>
                                    </div>
                                    <div className="space-y-2">
                                        {dayExams.map(exam => (
                                            <div key={exam._id} className="bg-white border rounded-lg p-2.5">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-bold text-gray-800">{formatTime(exam.startTime)} - {formatTime(exam.endTime)}</span>
                                                    <button onClick={() => openEdit(exam)} className="text-indigo-600 hover:text-indigo-800 text-xs"><FaEdit /></button>
                                                </div>
                                                <div className="mt-1 flex items-center gap-2">
                                                    <TypeBadge type={exam.examType} />
                                                    <StatusPill status={exam.status} />
                                                </div>
                                                <p className="mt-1 text-sm font-semibold text-gray-800">{exam.subject} <span className="text-gray-400 text-xs">({exam.subjectCode})</span></p>
                                                <p className="text-xs text-gray-500">{exam.department} · {exam.division} · Sem {exam.semester}</p>
                                                <p className="text-xs text-gray-500">{exam.venue || 'No hall assigned'}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            ) : (
                <div className="bg-white border rounded-xl overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b bg-gray-50 text-left text-xs font-bold uppercase tracking-wide text-gray-500">
                                <th className="px-4 py-3">Date</th>
                                <th className="px-4 py-3">Time</th>
                                <th className="px-4 py-3">Type</th>
                                <th className="px-4 py-3">Subject</th>
                                <th className="px-4 py-3">Class</th>
                                <th className="px-4 py-3">Venue</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map(exam => (
                                <tr key={exam._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(exam.examDate)}</td>
                                    <td className="px-4 py-3 whitespace-nowrap">{formatTime(exam.startTime)}</td>
                                    <td className="px-4 py-3"><TypeBadge type={exam.examType} /></td>
                                    <td className="px-4 py-3">
                                        <span className="font-semibold text-gray-800">{exam.subject}</span>
                                        <span className="text-xs text-gray-400"> ({exam.subjectCode})</span>
                                    </td>
                                    <td className="px-4 py-3">{exam.division} · Sem {exam.semester}</td>
                                    <td className="px-4 py-3">{exam.venue || '—'}</td>
                                    <td className="px-4 py-3"><StatusPill status={exam.status} /></td>
                                    <td className="px-4 py-3 text-right">
                                        <div className="inline-flex gap-1">
                                            {canEdit(exam) && <button onClick={() => openEdit(exam)} title="Edit" className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded"><FaEdit /></button>}
                                            {canPublish(exam) && <button onClick={() => { setConfirmExam(exam); setConfirmAction('publish'); }} title="Publish" className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded"><FaCheck /></button>}
                                            {canEdit(exam) && <button onClick={() => { setConfirmExam(exam); setConfirmAction('sendToRegistrar'); }} title="Send to Registrar" className="p-1.5 text-amber-600 hover:bg-amber-50 rounded"><FaPaperPlane /></button>}
                                            {canEdit(exam) && <button onClick={() => { setConfirmExam(exam); setConfirmAction('sendForApproval'); }} title="Send for Approval" className="p-1.5 text-sky-600 hover:bg-sky-50 rounded"><FaCalendarAlt /></button>}
                                            {canCancel(exam) && <button onClick={() => { setConfirmExam(exam); setConfirmAction('cancel'); }} title="Cancel" className="p-1.5 text-red-600 hover:bg-red-50 rounded"><FaTimes /></button>}
                                            {(exam.status === 'published' || exam.status === 'archived') && <button onClick={() => { setConfirmExam(exam); setConfirmAction('duplicate'); }} title="Duplicate" className="p-1.5 text-gray-600 hover:bg-gray-100 rounded"><FaCopy /></button>}
                                            {canEdit(exam) && <button onClick={() => { setConfirmExam(exam); setConfirmAction('archive'); }} title="Archive" className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"><FaArchive /></button>}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {showModal && modal}
            {confirmModal}
        </div>
    );
};

export default ExamTimetable;