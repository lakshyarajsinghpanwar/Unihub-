import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaCalendarAlt, FaClock, FaMapMarkerAlt, FaSearch, FaFilePdf, FaPrint, FaFileExcel,
    FaBookOpen, FaClipboardList, FaTrophy, FaExclamationTriangle, FaChevronRight,
    FaTimes, FaEye, FaSpinner, FaFilter, FaGraduationCap, FaStar, FaHourglassHalf
} from 'react-icons/fa';

const API = 'http://localhost:5001/api/exams';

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
        <div key={exam._id} className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all p-5 cursor-pointer group" onClick={() => setSelectedExam(exam)}>
            <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                        <FaBookOpen className="text-gray-300" size={12} />
                        <h4 className="font-bold text-gray-900 text-sm">{exam.subject}</h4>
                    </div>
                    <StatusBadge type={exam.examType} />
                </div>
                <FaChevronRight className="text-gray-200 group-hover:text-emerald-500 transition-colors mt-1" size={12} />
            </div>
            <div className="space-y-1.5 mt-3">
                <div className="flex items-center gap-2 text-xs text-gray-500">
                    <FaCalendarAlt size={10} className="text-gray-300" />
                    <span className="font-medium">{formatDate(exam.examDate)}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-500">
                    <FaClock size={10} className="text-gray-300" />
                    <span className="font-medium">{formatTime(exam.startTime)} - {formatTime(exam.endTime)}</span>
                </div>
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
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl md:text-4xl font-black text-gray-900 flex items-center gap-3">
                        <span className="p-3 bg-gradient-to-br from-indigo-600 to-indigo-500 rounded-2xl shadow-lg shadow-indigo-200">
                            <FaClipboardList className="text-white" size={22} />
                        </span>
                        Exam Schedule
                    </h1>
                    <p className="text-gray-400 mt-2 ml-1 font-medium text-sm">View your upcoming and completed examinations.</p>
                </div>
                <div className="flex gap-2">
                    <button onClick={handleExportCSV} className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 text-gray-600 rounded-xl font-bold text-xs hover:bg-gray-200 transition-all"><FaFileExcel size={13} /> CSV</button>
                    <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 text-gray-600 rounded-xl font-bold text-xs hover:bg-gray-200 transition-all"><FaPrint size={13} /> Print</button>
                </div>
            </div>

            {stats && (
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Total Exams</p>
                        <p className="text-2xl font-black text-gray-900 mt-1">{stats.total}</p>
                        <p className="text-[11px] text-gray-400 mt-1">{stats.totalSubjects} subjects</p>
                    </div>
                    <div className="bg-indigo-50 rounded-2xl p-5 border border-indigo-100 shadow-sm">
                        <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">Upcoming</p>
                        <p className="text-2xl font-black text-indigo-700 mt-1">{stats.upcoming}</p>
                        <p className="text-[11px] text-indigo-400 mt-1">exams ahead</p>
                    </div>
                    <div className="bg-emerald-50 rounded-2xl p-5 border border-emerald-100 shadow-sm">
                        <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Completed</p>
                        <p className="text-2xl font-black text-emerald-700 mt-1">{stats.completed}</p>
                        <p className="text-[11px] text-emerald-400 mt-1">exams done</p>
                    </div>
                    <div className="bg-amber-50 rounded-2xl p-5 border border-amber-100 shadow-sm">
                        <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">Next Exam</p>
                        <p className="text-xl font-black text-amber-700 mt-1 truncate">{stats.nextExam?.subject || '—'}</p>
                        <p className="text-[11px] text-amber-400 mt-1">{stats.nextExam ? formatDate(stats.nextExam.examDate) : 'No upcoming'}</p>
                    </div>
                    <div className="bg-rose-50 rounded-2xl p-5 border border-rose-100 shadow-sm">
                        <p className="text-[10px] font-bold text-rose-600 uppercase tracking-wider">Countdown</p>
                        {countdownLive ? (
                            <div className="mt-1">
                                <p className="text-xl font-black text-rose-700">
                                    {countdownLive.days > 0 ? `${countdownLive.days}d ` : ''}
                                    {String(countdownLive.hours).padStart(2, '0')}:
                                    {String(countdownLive.minutes).padStart(2, '0')}:
                                    {String(countdownLive.seconds).padStart(2, '0')}
                                </p>
                            </div>
                        ) : (
                            <p className="text-2xl font-black text-rose-700 mt-1">{stats.countdown !== null ? `${stats.countdown}d` : '—'}</p>
                        )}
                        <p className="text-[11px] text-rose-400 mt-1">until next exam</p>
                    </div>
                </div>
            )}

            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                    <div className="relative lg:col-span-2">
                        <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-300" size={12} />
                        <input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search subject, type..." className="w-full pl-9 pr-3 py-2.5 bg-gray-50 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 ring-1 ring-gray-100 transition" />
                    </div>
                    <select value={filterSemester} onChange={e => setFilterSemester(e.target.value)} className="px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-indigo-500 transition">
                        <option value="">All Semesters</option>
                        {semesters.map(s => <option key={s} value={s}>Sem {s}</option>)}
                    </select>
                    <select value={filterSubject} onChange={e => setFilterSubject(e.target.value)} className="px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-indigo-500 transition">
                        <option value="">All Subjects</option>
                        {subjects.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select value={filterType} onChange={e => setFilterType(e.target.value)} className="px-3 py-2.5 bg-gray-50 rounded-xl text-sm font-bold ring-1 ring-gray-100 outline-none focus:ring-2 focus:ring-indigo-500 transition">
                        <option value="">All Types</option>
                        {types.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <div className="flex gap-1 bg-gray-50 rounded-xl p-1 ring-1 ring-gray-100">
                        {['list', 'agenda'].map(v => (
                            <button key={v} onClick={() => setViewMode(v)} className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === v ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}>
                                {v === 'list' ? 'List' : 'Agenda'}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {exams.length === 0 ? (
                <div className="bg-white rounded-3xl border border-gray-100 shadow-sm flex flex-col items-center justify-center py-24 gap-4">
                    <FaClipboardList className="text-gray-200" size={56} />
                    <h3 className="text-xl font-bold text-gray-400">No exams scheduled</h3>
                    <p className="text-sm text-gray-300">Your exam schedule will appear here once published.</p>
                </div>
            ) : (
                <div className="space-y-8">
                    {viewMode === 'list' ? (
                        <>
                            {upcoming.length > 0 && (
                                <div>
                                    <h3 className="text-lg font-black text-gray-800 mb-4 flex items-center gap-2">
                                        <FaStar className="text-indigo-500" size={16} /> Upcoming Exams ({upcoming.length})
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{upcoming.map(renderExamCard)}</div>
                                </div>
                            )}
                            {completed.length > 0 && (
                                <div>
                                    <h3 className="text-lg font-black text-gray-800 mb-4 flex items-center gap-2">
                                        <FaTrophy className="text-emerald-500" size={16} /> Completed Exams ({completed.length})
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{completed.map(renderExamCard)}</div>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="relative">
                            <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-gray-100" />
                            <div className="space-y-0">
                                {filtered.sort((a, b) => new Date(a.examDate) - new Date(b.examDate)).map((exam, i) => (
                                    <div key={exam._id} className="relative flex items-start gap-5 pb-8 cursor-pointer group" onClick={() => setSelectedExam(exam)}>
                                        <div className="relative z-10 w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-indigo-600 flex items-center justify-center flex-shrink-0 shadow-sm group-hover:shadow-md transition-all">
                                            <FaBookOpen className="text-white" size={14} />
                                        </div>
                                        <div className="flex-1 bg-white rounded-xl border border-gray-100 p-4 shadow-sm group-hover:shadow-md transition-all">
                                            <div className="flex items-start justify-between">
                                                <div>
                                                    <h4 className="font-bold text-gray-900 text-sm">{exam.subject}</h4>
                                                    <p className="text-xs text-gray-400 mt-0.5">{formatDate(exam.examDate)} · {formatTime(exam.startTime)} - {formatTime(exam.endTime)}</p>
                                                </div>
                                                <StatusBadge type={exam.examType} />
                                            </div>
                                            <div className="flex items-center gap-4 mt-2 text-[11px] text-gray-400">
                                                <span className="flex items-center gap-1"><FaClock size={9} /> {exam.duration || '—'} min</span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {selectedExam && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedExam(null)}>
                    <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
                        <div className="bg-gradient-to-br from-indigo-700 via-indigo-600 to-indigo-500 px-6 py-6">
                            <div className="flex justify-between items-start">
                                <div>
                                    <h2 className="text-xl font-black text-white">{selectedExam.subject}</h2>
                                    {selectedExam.subjectCode && <p className="text-indigo-200 text-xs mt-1 font-mono">{selectedExam.subjectCode}</p>}
                                    <div className="mt-2"><StatusBadge type={selectedExam.examType} /></div>
                                </div>
                                <button onClick={() => setSelectedExam(null)} className="p-1.5 bg-white/10 rounded-xl hover:bg-white/20 transition-all text-white"><FaTimes size={14} /></button>
                            </div>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    { label: 'Date', value: formatDate(selectedExam.examDate), icon: FaCalendarAlt },
                                    { label: 'Time', value: `${formatTime(selectedExam.startTime)} - ${formatTime(selectedExam.endTime)}`, icon: FaClock },
                                    { label: 'Duration', value: selectedExam.duration ? `${selectedExam.duration} min` : '—', icon: FaHourglassHalf },
                                    { label: 'Max Marks', value: selectedExam.maxMarks || '—', icon: FaStar },
                                    { label: 'Passing Marks', value: selectedExam.passingMarks || '—', icon: FaTrophy },
                                ].map(f => {
                                    const Icon = f.icon;
                                    return (
                                        <div key={f.label} className="bg-gray-50 rounded-xl p-3">
                                            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1"><Icon size={9} /> {f.label}</p>
                                            <p className="text-sm font-bold text-gray-900 mt-0.5">{f.value}</p>
                                        </div>
                                    );
                                })}
                            </div>
                            {selectedExam.instructions && (
                                <div className="bg-amber-50 rounded-xl p-4 border border-amber-100">
                                    <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider mb-1">Instructions</p>
                                    <p className="text-sm text-gray-700">{selectedExam.instructions}</p>
                                </div>
                            )}
                            <div className="flex gap-2 pt-2">
                                <button onClick={() => window.print()} className="flex-1 py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-xs hover:bg-indigo-700 transition-all flex items-center justify-center gap-2"><FaPrint size={12} /> Print</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentExamSchedule;
