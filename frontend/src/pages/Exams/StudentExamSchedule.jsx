import { useState, useEffect, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaCalendarAlt, FaClock, FaMapMarkerAlt, FaSearch, FaFilePdf, FaPrint, FaFileExcel,
    FaBookOpen, FaClipboardList, FaTrophy, FaExclamationTriangle, FaChevronRight,
    FaTimes, FaEye, FaSpinner, FaFilter, FaGraduationCap, FaStar, FaHourglassHalf
} from 'react-icons/fa';

const API = `${API_BASE_URL}/api/exams`;

const typeColors = {
    'Mid Semester': 'bg-blue-50 text-blue-700 border-blue-100',
    'End Semester': 'bg-red-50 text-red-700 border-red-100',
    'Practical': 'bg-purple-50 text-purple-700 border-purple-100',
    'Viva': 'bg-amber-50 text-amber-700 border-amber-100',
    'Backlog': 'bg-rose-50 text-rose-700 border-rose-100',
    'Improvement': 'bg-emerald-50 text-emerald-700 border-emerald-100',
    'Department Test': 'bg-indigo-50 text-indigo-700 border-indigo-100',
    'Lab Examination': 'bg-pink-50 text-pink-700 border-pink-100',
    'Internal Viva': 'bg-cyan-50 text-cyan-700 border-cyan-100',
    'Department Assessment': 'bg-teal-50 text-teal-700 border-teal-100',
};

const StatusBadge = ({ type }) => {
    const c = typeColors[type] || 'bg-gray-50 text-gray-700 border-gray-100';
    return <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${c}`}>{type}</span>;
};

const StudentExamSchedule = () => {
    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const [exams, setExams] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterSubject, setFilterSubject] = useState('');
    const [filterType, setFilterType] = useState('');
    const [filterSemester, setFilterSemester] = useState('');
    const [viewMode, setViewMode] = useState('list');
    const [selectedExam, setSelectedExam] = useState(null);
    const [countdownDisplay, setCountdownDisplay] = useState(null);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const [examsRes, statsRes] = await Promise.all([
                    axios.get(`${API}/student`, config),
                    axios.get(`${API}/student/stats`, config)
                ]);
                setExams(examsRes.data);
                setStats(statsRes.data);
            } catch (err) {
                toast.error('Failed to load exam schedule');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    useEffect(() => {
        if (!stats?.nextExam) return;
        const nextDate = new Date(stats.nextExam.examDate);
        const tick = () => {
            const now = new Date();
            const diff = nextDate - now;
            if (diff <= 0) {
                setCountdownLive({ days: 0, hours: 0, minutes: 0, seconds: 0 });
                return;
            }
            const days = Math.floor(diff / (1000 * 60 * 60 * 24));
            const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((diff % (1000 * 60)) / 1000);
            setCountdownLive({ days, hours, minutes, seconds });
        };
        tick();
        const interval = setInterval(tick, 1000);
        return () => clearInterval(interval);
    }, [stats?.nextExam]);

    const [countdownLive, setCountdownLive] = useState(null);

    const semesters = useMemo(() => [...new Set(exams.map(e => e.semester))].sort((a, b) => a - b), [exams]);
    const subjects = useMemo(() => [...new Set(exams.map(e => e.subject))].sort(), [exams]);
    const types = useMemo(() => [...new Set(exams.map(e => e.examType))].sort(), [exams]);

    const filtered = exams.filter(e => {
        const term = searchTerm.toLowerCase();
        return (!searchTerm || e.subject.toLowerCase().includes(term) || e.examType.toLowerCase().includes(term)) &&
            (!filterSubject || e.subject === filterSubject) &&
            (!filterType || e.examType === filterType) &&
            (!filterSemester || e.semester === Number(filterSemester));
    });

    const upcoming = filtered.filter(e => new Date(e.examDate) >= new Date(new Date().toDateString())).sort((a, b) => new Date(a.examDate) - new Date(b.examDate) || a.startTime.localeCompare(b.startTime));
    const completed = filtered.filter(e => new Date(e.examDate) < new Date(new Date().toDateString()));

    const formatDate = (d) => new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    const formatTime = (t) => {
        const [h, m] = t.split(':');
        const hour = parseInt(h);
        return `${hour > 12 ? hour - 12 : hour || 12}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;
    };

    const handleExportCSV = () => {
        const headers = ['Subject', 'Exam Type', 'Date', 'Start Time', 'End Time', 'Duration', 'Max Marks'];
        const rows = filtered.map(e => [
            e.subject, e.examType, formatDate(e.examDate), e.startTime, e.endTime, e.duration || '', e.maxMarks || ''
        ]);
        const csv = [headers.join(','), ...rows.map(r => r.map(v => `"${v}"`).join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `my-exams-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('CSV exported');
    };

    const renderExamCard = (exam) => (
        <div
            key={exam._id}
            className="bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all p-4 cursor-pointer group flex flex-col justify-between"
            onClick={() => setSelectedExam(exam)}
        >
            <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-1 text-slate-400">
                            <FaBookOpen size={11} className="text-indigo-500 shrink-0" />
                            {exam.subjectCode && (
                                <span className="text-[10px] font-mono font-bold px-1 py-0.2 bg-slate-100 text-slate-600 rounded">
                                    {exam.subjectCode}
                                </span>
                            )}
                            <span className="text-[11px] font-semibold text-slate-400">Sem {exam.semester}</span>
                        </div>
                        <h4 className="font-bold text-slate-900 text-sm group-hover:text-indigo-600 transition-colors line-clamp-2 leading-snug">
                            {exam.subject}
                        </h4>
                    </div>
                    <StatusBadge type={exam.examType} />
                </div>
                <div className="space-y-1.5 mt-3 pt-2.5 border-t border-slate-100">
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                        <FaCalendarAlt size={11} className="text-slate-400 shrink-0" />
                        <span className="font-medium">{formatDate(exam.examDate)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                        <FaClock size={11} className="text-slate-400 shrink-0" />
                        <span className="font-medium">{formatTime(exam.startTime)} – {formatTime(exam.endTime)}</span>
                    </div>
                    {exam.venue && (
                        <div className="flex items-center gap-2 text-xs text-indigo-700">
                            <FaMapMarkerAlt size={11} className="shrink-0" />
                            <span className="font-semibold truncate">{exam.venue}</span>
                        </div>
                    )}
                </div>
            </div>

            <div className="flex items-center justify-between mt-3.5 pt-2 border-t border-slate-50 text-[11px]">
                <span className="text-slate-400 font-medium">
                    {exam.maxMarks ? `${exam.maxMarks} Marks` : (exam.duration ? `${exam.duration}m` : '')}
                </span>
                <span className="font-bold text-indigo-600 group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
                    Details <FaChevronRight size={9} />
                </span>
            </div>
        </div>
    );

    if (loading) return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen">
            <div className="w-64 h-10 bg-gray-200 rounded-xl animate-pulse mb-4" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                {[...Array(4)].map((_, i) => <div key={i} className="bg-white rounded-2xl p-5 border border-gray-100"><div className="w-16 h-3 bg-gray-100 rounded animate-pulse mb-3" /><div className="w-12 h-8 bg-gray-200 rounded animate-pulse" /></div>)}
            </div>
            <div className="bg-white rounded-3xl border border-gray-100 p-6">
                {[...Array(3)].map((_, i) => <div key={i} className="h-20 bg-gray-50 rounded-xl mb-3 animate-pulse" />)}
            </div>
        </div>
    );

    return (
        <div className="p-4 sm:p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-black text-slate-900 flex items-center gap-2.5">
                        <span className="p-2.5 bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-xl shadow-md shadow-indigo-100">
                            <FaClipboardList size={20} />
                        </span>
                        Exam Schedule
                    </h1>
                    <p className="text-slate-500 mt-1 text-xs sm:text-sm font-medium">
                        View upcoming examination dates, timings, venues, and hall tickets.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={handleExportCSV}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold text-xs hover:bg-slate-50 shadow-sm transition"
                    >
                        <FaFileExcel className="text-emerald-600" size={13} /> Export CSV
                    </button>
                    <button
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold text-xs hover:bg-slate-50 shadow-sm transition"
                    >
                        <FaPrint className="text-slate-500" size={12} /> Print
                    </button>
                </div>
            </div>

            {stats && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                    <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
                        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Exams</p>
                        <p className="text-2xl font-black text-slate-900 mt-1">{stats.total}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{stats.totalSubjects} subjects enrolled</p>
                    </div>
                    <div className="bg-gradient-to-br from-indigo-50/70 to-blue-50/50 rounded-2xl p-4 border border-indigo-100 shadow-sm">
                        <p className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider">Upcoming</p>
                        <p className="text-2xl font-black text-indigo-900 mt-1">{stats.upcoming}</p>
                        <p className="text-xs text-indigo-600 mt-0.5">scheduled ahead</p>
                    </div>
                    <div className="bg-gradient-to-br from-emerald-50/70 to-teal-50/50 rounded-2xl p-4 border border-emerald-100 shadow-sm">
                        <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Completed</p>
                        <p className="text-2xl font-black text-emerald-900 mt-1">{stats.completed}</p>
                        <p className="text-xs text-emerald-600 mt-0.5">exams finished</p>
                    </div>
                    <div className="bg-gradient-to-br from-amber-50/70 to-yellow-50/50 rounded-2xl p-4 border border-amber-100 shadow-sm">
                        <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">Next Exam</p>
                        <p className="text-base font-extrabold text-amber-950 mt-1 line-clamp-1" title={stats.nextExam?.subject || ''}>
                            {stats.nextExam?.subject || '—'}
                        </p>
                        <p className="text-xs text-amber-700 mt-0.5 font-medium">
                            {stats.nextExam ? formatDate(stats.nextExam.examDate) : 'No upcoming exams'}
                        </p>
                    </div>
                    <div className="bg-gradient-to-br from-rose-50/70 to-pink-50/50 rounded-2xl p-4 border border-rose-100 shadow-sm col-span-2 sm:col-span-1">
                        <div className="flex items-center justify-between">
                            <p className="text-[11px] font-bold text-rose-700 uppercase tracking-wider">Countdown</p>
                            {countdownLive && <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />}
                        </div>
                        {countdownLive ? (
                            <div className="mt-1">
                                <p className="text-lg font-black text-rose-950 font-mono tracking-tight">
                                    {countdownLive.days > 0 ? `${countdownLive.days}d ` : ''}
                                    {String(countdownLive.hours).padStart(2, '0')}:
                                    {String(countdownLive.minutes).padStart(2, '0')}:
                                    {String(countdownLive.seconds).padStart(2, '0')}
                                </p>
                            </div>
                        ) : (
                            <p className="text-2xl font-black text-rose-950 mt-1">{stats.countdown !== null ? `${stats.countdown}d` : '—'}</p>
                        )}
                        <p className="text-xs text-rose-600 mt-0.5 font-medium">remaining</p>
                    </div>
                </div>
            )}

            <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200/80">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                    <div className="relative lg:col-span-2">
                        <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            placeholder="Search by subject or exam type..."
                            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                        />
                    </div>
                    <select
                        value={filterSemester}
                        onChange={e => setFilterSemester(e.target.value)}
                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition"
                    >
                        <option value="">All Semesters</option>
                        {semesters.map(s => <option key={s} value={s}>Semester {s}</option>)}
                    </select>
                    <select
                        value={filterSubject}
                        onChange={e => setFilterSubject(e.target.value)}
                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition"
                    >
                        <option value="">All Subjects</option>
                        {subjects.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select
                        value={filterType}
                        onChange={e => setFilterType(e.target.value)}
                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition"
                    >
                        <option value="">All Types</option>
                        {types.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                        {['list', 'agenda'].map(v => (
                            <button
                                key={v}
                                onClick={() => setViewMode(v)}
                                className={`flex-1 py-1.5 rounded-lg text-xs font-bold capitalize transition-all ${viewMode === v ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                            >
                                {v}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {exams.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm flex flex-col items-center justify-center py-20 gap-3">
                    <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center">
                        <FaClipboardList size={26} />
                    </div>
                    <h3 className="text-lg font-bold text-slate-700">No exams scheduled</h3>
                    <p className="text-xs text-slate-500">Your upcoming exam timetables will appear here once published by the university.</p>
                </div>
            ) : (
                <div className="space-y-7">
                    {viewMode === 'list' ? (
                        <>
                            {upcoming.length > 0 && (
                                <section>
                                    <div className="flex items-center justify-between mb-3.5">
                                        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
                                            Upcoming Examinations
                                            <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold border border-indigo-100">
                                                {upcoming.length}
                                            </span>
                                        </h3>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {upcoming.map(renderExamCard)}
                                    </div>
                                </section>
                            )}
                            {completed.length > 0 && (
                                <section>
                                    <div className="flex items-center justify-between mb-3.5">
                                        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                                            Completed Examinations
                                            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-100">
                                                {completed.length}
                                            </span>
                                        </h3>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {completed.map(renderExamCard)}
                                    </div>
                                </section>
                            )}
                            {filtered.length === 0 && (
                                <div className="bg-white rounded-2xl p-8 text-center border border-slate-200/80">
                                    <p className="text-sm font-semibold text-slate-600">No exams match your selected filters.</p>
                                    <button
                                        onClick={() => { setSearchTerm(''); setFilterSubject(''); setFilterType(''); setFilterSemester(''); }}
                                        className="mt-2 text-xs font-bold text-indigo-600 hover:text-indigo-800"
                                    >
                                        Reset Filters
                                    </button>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="relative pl-6 sm:pl-8 space-y-4 before:absolute before:left-3 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
                            {filtered.sort((a, b) => new Date(a.examDate) - new Date(b.examDate)).map((exam) => (
                                <div
                                    key={exam._id}
                                    onClick={() => setSelectedExam(exam)}
                                    className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white rounded-2xl border border-slate-200/80 hover:border-indigo-200 hover:shadow-md transition-all cursor-pointer group"
                                >
                                    <div className="absolute -left-6 sm:-left-8 top-5 w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-sm text-[11px] font-bold">
                                        <FaBookOpen size={10} />
                                    </div>
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h4 className="font-bold text-slate-900 text-sm group-hover:text-indigo-600 transition-colors">
                                                {exam.subject}
                                            </h4>
                                            {exam.subjectCode && (
                                                <span className="text-[11px] font-mono px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">
                                                    {exam.subjectCode}
                                                </span>
                                            )}
                                            <StatusBadge type={exam.examType} />
                                        </div>
                                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 font-medium">
                                            <span className="flex items-center gap-1.5">
                                                <FaCalendarAlt size={11} className="text-slate-400" />
                                                {formatDate(exam.examDate)}
                                            </span>
                                            <span className="flex items-center gap-1.5">
                                                <FaClock size={11} className="text-slate-400" />
                                                {formatTime(exam.startTime)} – {formatTime(exam.endTime)}
                                            </span>
                                            {exam.venue && (
                                                <span className="flex items-center gap-1.5 text-indigo-600">
                                                    <FaMapMarkerAlt size={11} />
                                                    {exam.venue}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 self-end sm:self-center">
                                        {exam.duration && (
                                            <span className="text-xs font-semibold text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                                                {exam.duration} mins
                                            </span>
                                        )}
                                        <button className="text-xs font-bold text-indigo-600 group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
                                            View <FaChevronRight size={10} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {selectedExam && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn" onClick={() => setSelectedExam(null)}>
                    <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden border border-slate-100" onClick={e => e.stopPropagation()}>
                        <div className="bg-gradient-to-r from-blue-700 via-indigo-600 to-indigo-700 px-6 py-5 text-white">
                            <div className="flex justify-between items-start">
                                <div>
                                    <span className="text-[10px] uppercase tracking-wider font-extrabold text-blue-200">Exam Details</span>
                                    <h2 className="text-lg font-black text-white mt-0.5">{selectedExam.subject}</h2>
                                    {selectedExam.subjectCode && (
                                        <p className="text-indigo-200 text-xs font-mono mt-0.5">{selectedExam.subjectCode}</p>
                                    )}
                                    <div className="mt-2.5">
                                        <StatusBadge type={selectedExam.examType} />
                                    </div>
                                </div>
                                <button
                                    onClick={() => setSelectedExam(null)}
                                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
                                >
                                    <FaTimes size={13} />
                                </button>
                            </div>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    { label: 'Exam Date', value: formatDate(selectedExam.examDate), icon: FaCalendarAlt },
                                    { label: 'Time Window', value: `${formatTime(selectedExam.startTime)} - ${formatTime(selectedExam.endTime)}`, icon: FaClock },
                                    { label: 'Duration', value: selectedExam.duration ? `${selectedExam.duration} Minutes` : '—', icon: FaHourglassHalf },
                                    { label: 'Venue / Hall', value: selectedExam.venue || 'To be announced', icon: FaMapMarkerAlt },
                                    { label: 'Maximum Marks', value: selectedExam.maxMarks ? `${selectedExam.maxMarks} Marks` : '—', icon: FaStar },
                                    { label: 'Passing Marks', value: selectedExam.passingMarks ? `${selectedExam.passingMarks} Marks` : '—', icon: FaTrophy },
                                ].map(f => {
                                    const Icon = f.icon;
                                    return (
                                        <div key={f.label} className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                                                <Icon size={10} className="text-indigo-500" /> {f.label}
                                            </p>
                                            <p className="text-xs sm:text-sm font-bold text-slate-800 mt-1">{f.value}</p>
                                        </div>
                                    );
                                })}
                            </div>
                            {selectedExam.instructions && (
                                <div className="bg-amber-50/70 rounded-xl p-3.5 border border-amber-200/80">
                                    <p className="text-[10px] font-bold text-amber-800 uppercase tracking-wider mb-1 flex items-center gap-1">
                                        <FaExclamationTriangle size={10} /> Important Instructions
                                    </p>
                                    <p className="text-xs text-amber-950 leading-relaxed">{selectedExam.instructions}</p>
                                </div>
                            )}
                            <div className="flex gap-2 pt-2">
                                <button
                                    onClick={() => window.print()}
                                    className="flex-1 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-bold text-xs hover:from-blue-700 hover:to-indigo-700 shadow-md shadow-indigo-200 transition flex items-center justify-center gap-2"
                                >
                                    <FaPrint size={12} /> Print Exam Hall Ticket / Pass
                                </button>
                                <button
                                    onClick={() => setSelectedExam(null)}
                                    className="px-4 py-2.5 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-xl font-bold text-xs transition"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentExamSchedule;
