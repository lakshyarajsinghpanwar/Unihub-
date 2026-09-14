import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaPaperPlane, FaClock, FaExclamationTriangle, FaUsers } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { FINANCE_API, formatDate, OPTIONS_DEFAULTS } from './FinanceShared';

const FeeAlerts = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [options, setOptions] = useState(OPTIONS_DEFAULTS);
    const [students, setStudents] = useState([]);
    const [alerts, setAlerts] = useState([]);
    const [sending, setSending] = useState(false);
    const [form, setForm] = useState({ audience: 'pending', academicYear: '', semester: '', department: '', message: '', studentIds: [] });
    const [search, setSearch] = useState('');
    const [preview, setPreview] = useState([]);

    useEffect(() => {
        (async () => {
            try {
                const res = await axios.get(`${FINANCE_API}/options`, config);
                setOptions(prev => ({ ...OPTIONS_DEFAULTS, ...res.data }));
                setForm(f => ({ ...f, academicYear: f.academicYear || (res.data.academicYears[0] || '') }));
                const studentsRes = await axios.get(`${FINANCE_API}/students`, { params: { academicYear: res.data.academicYears[0] }, ...config });
                setStudents(studentsRes.data);
            } catch (err) {
                toast.error(err.response?.data?.message || 'Failed to load options');
            }
        })();
        loadAlerts();
    }, [config]);

    const loadAlerts = useCallback(async () => {
        try {
            const res = await axios.get(`${FINANCE_API}/alerts`, config);
            setAlerts(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load alert history');
        }
    }, [config]);

    const toggleStudent = (id) => {
        setForm(f => ({
            ...f,
            studentIds: f.studentIds.includes(id)
                ? f.studentIds.filter(s => s !== id)
                : [...f.studentIds, id]
        }));
    };

    // Previews how many students the current audience selection will reach
    useEffect(() => {
        let cancelled = false;
        if (form.audience === 'specific' || !form.academicYear) {
            setPreview([]);
            return () => { cancelled = true; };
        }
        axios.get(`${FINANCE_API}/students`, {
            params: { academicYear: form.academicYear, semester: form.semester || undefined, department: form.department || undefined },
            ...config
        }).then(res => { if (!cancelled) setPreview(res.data); })
          .catch(() => {});
        return () => { cancelled = true; };
    }, [form.audience, form.academicYear, form.semester, form.department, config]);

    const previewCount = form.audience === 'specific'
        ? form.studentIds.length
        : preview.filter(f => form.audience === 'overdue'
            ? f.status === 'Overdue'
            : ['Pending', 'Partially Paid'].includes(f.status)).length;

    const filteredStudents = students.filter(s =>
        !search || s.student?.name?.toLowerCase().includes(search.toLowerCase()) || s.student?.enrollmentNo?.toLowerCase().includes(search.toLowerCase())
    );

    const sendAlert = async (e) => {
        e.preventDefault();
        if (form.audience === 'specific' && form.studentIds.length === 0) {
            toast.error('Select at least one student');
            return;
        }
        if (previewCount === 0) {
            toast.error('No students match the selected alert audience');
            return;
        }
        if (!window.confirm(`This alert will be sent to ${previewCount} student(s). Continue?`)) return;
        setSending(true);
        try {
            const body = {
                audience: form.audience,
                academicYear: form.academicYear,
                semester: form.semester || undefined,
                department: form.department || undefined,
                message: form.message || undefined
            };
            if (form.audience === 'specific') body.studentIds = form.studentIds;
            const res = await axios.post(`${FINANCE_API}/alerts`, body, config);
            toast.success(res.data.message);
            setForm(f => ({ ...f, studentIds: [], message: '' }));
            loadAlerts();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to send fee alert');
        } finally {
            setSending(false);
        }
    };

    const audienceBadge = (a) => ({
        specific: { bg: 'bg-sky-50 text-sky-700 border-sky-200', label: 'Specific' },
        pending: { bg: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Pending / Partial' },
        overdue: { bg: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Overdue' },
    }[a] || { bg: 'bg-slate-100 text-slate-700 border-slate-200', label: a });

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-800">Fee Alerts</h1>
                <p className="text-sm text-slate-500">Send fee reminders to students; delivered through the notification centre ({user?.name || 'Finance Officer'})</p>
            </div>

            <div className="space-y-6">
                {/* Full-width Stacked Section 1: Compose Reminder */}
                <form onSubmit={sendAlert} className="bg-white border border-slate-200/90 rounded-xl p-5 space-y-4 shadow-2xs">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <h3 className="font-bold text-slate-800 text-sm">Compose Reminder</h3>
                        <span className="text-[11px] font-medium text-slate-400">Targeted Notification</span>
                    </div>

                    {/* ROW 1: Target Audience Options */}
                    <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Target Audience</label>
                        <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {[
                                { v: 'pending', l: 'Pending / Partial', i: <FaClock className="text-xs" /> },
                                { v: 'overdue', l: 'Overdue', i: <FaExclamationTriangle className="text-xs" /> },
                                { v: 'specific', l: 'Specific students', i: <FaUsers className="text-xs" /> }
                            ].map(o => (
                                <button
                                    type="button"
                                    key={o.v}
                                    onClick={() => setForm({ ...form, audience: o.v })}
                                    className={`flex items-center justify-center gap-2 border rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors ${
                                        form.audience === o.v
                                            ? 'bg-indigo-50 text-indigo-700 border-indigo-300 ring-1 ring-indigo-200 shadow-2xs font-bold'
                                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                    }`}
                                >
                                    {o.i}
                                    <span>{o.l}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* ROW 2: Scope Filters */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Academic Year</label>
                            <select
                                value={form.academicYear}
                                onChange={e => setForm({ ...form, academicYear: e.target.value })}
                                className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"
                            >
                                {options.academicYears.map(y => <option key={y} value={y}>{y}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Semester</label>
                            <select
                                value={form.semester}
                                onChange={e => setForm({ ...form, semester: e.target.value })}
                                className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"
                            >
                                <option value="">All Semesters</option>
                                {options.semesters.map(s => <option key={s} value={s}>Sem {s}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Department</label>
                            <select
                                value={form.department}
                                onChange={e => setForm({ ...form, department: e.target.value })}
                                className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"
                            >
                                <option value="">All Departments</option>
                                {options.departments?.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                        </div>
                    </div>

                    {/* ROW 3: Message Field */}
                    <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Message (optional)</label>
                        <textarea
                            value={form.message}
                            onChange={e => setForm({ ...form, message: e.target.value })}
                            rows={2}
                            placeholder="Leave blank for a personalized auto-generated reminder with due amount & due date"
                            className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"
                        />
                    </div>

                    {/* Specific Student Targeting */}
                    {form.audience === 'specific' && (
                        <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/50 space-y-2">
                            <label className="text-xs font-bold text-slate-600 uppercase tracking-wide block">Select Target Students ({form.studentIds.length} selected)</label>
                            <input
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search student by name or enrollment number…"
                                className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-slate-300"
                            />
                            <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-lg bg-white divide-y">
                                {filteredStudents.map(s => (
                                    <label key={s._id} className="flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-slate-50 transition-colors cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="rounded text-indigo-600"
                                            checked={form.studentIds.includes(s._id)}
                                            onChange={() => toggleStudent(s._id)}
                                        />
                                        <span className="font-semibold text-slate-800">{s.student?.name}</span>
                                        <span className="text-[11px] text-slate-400 ml-auto font-mono">{s.student?.enrollmentNo} · {s.status}</span>
                                    </label>
                                ))}
                                {filteredStudents.length === 0 && <p className="p-3 text-xs text-slate-400 text-center">No students found.</p>}
                            </div>
                        </div>
                    )}

                    {/* ROW 4: Action + Recipient Info */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                        <div>
                            {previewCount > 0 ? (
                                <p className="text-xs text-slate-600 font-medium">
                                    Targeting <span className="font-bold text-indigo-700">{previewCount} student{previewCount === 1 ? '' : 's'}</span> computed from live fee balances.
                                </p>
                            ) : (
                                <p className="text-xs text-slate-400">
                                    No students match the current criteria.
                                </p>
                            )}
                        </div>
                        <button
                            type="submit"
                            disabled={sending || previewCount === 0}
                            className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors shadow-2xs disabled:opacity-40"
                        >
                            <FaPaperPlane className="text-xs" />
                            {sending
                                ? 'Sending Alerts…'
                                : previewCount > 0
                                    ? `Send Alerts → ${previewCount} student${previewCount === 1 ? '' : 's'}`
                                    : 'No recipients match'}
                        </button>
                    </div>
                </form>

                {/* Full-width Stacked Section 2: Alert History */}
                <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                    <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-50/70">
                        <h3 className="font-bold text-slate-800 text-sm">Alert History ({alerts.length})</h3>
                        <span className="text-xs text-slate-500 font-medium">Logged notifications ledger</span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b bg-slate-50/80 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                                    <th className="px-4 py-3 min-w-[300px]">Title &amp; Message</th>
                                    <th className="px-3 py-3 w-36">Audience</th>
                                    <th className="px-3 py-3 w-28 text-center">Recipients</th>
                                    <th className="px-3 py-3 w-36">Sent By</th>
                                    <th className="px-4 py-3 w-36 text-right">Date</th>
                                </tr>
                            </thead>
                            <tbody>
                                {alerts.map(a => {
                                    const badge = audienceBadge(a.audience);
                                    return (
                                        <tr key={a._id} className="border-b hover:bg-slate-50/60 transition-colors align-top">
                                            <td className="px-4 py-3">
                                                <p className="font-semibold text-slate-800">{a.title}</p>
                                                <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{a.message}</p>
                                            </td>
                                            <td className="px-3 py-3">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.bg}`}>
                                                    {badge.label}
                                                </span>
                                            </td>
                                            <td className="px-3 py-3 font-bold text-slate-800 text-center">{a.recipientCount}</td>
                                            <td className="px-3 py-3 text-xs text-slate-600 font-medium">{a.createdBy?.name || 'Finance Officer'}</td>
                                            <td className="px-4 py-3 text-xs text-slate-500 text-right whitespace-nowrap">{formatDate(a.createdAt)}</td>
                                        </tr>
                                    );
                                })}
                                {alerts.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="px-4 py-8 text-center text-slate-400">No fee alerts sent yet.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default FeeAlerts;