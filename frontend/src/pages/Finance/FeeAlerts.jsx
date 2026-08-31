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
        specific: { bg: 'bg-blue-50 text-blue-700 border-blue-200', label: 'Specific' },
        pending: { bg: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Pending / Partial' },
        overdue: { bg: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Overdue' },
    }[a] || { bg: 'bg-gray-100 text-gray-700 border-gray-200', label: a });

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">Fee Alerts</h1>
                <p className="text-sm text-gray-500">Send payment reminders to students; delivered through the notification centre ({user?.name || ''})</p>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
                <form onSubmit={sendAlert} className="bg-white border rounded-xl p-5 space-y-4">
                    <h3 className="font-bold text-gray-800 text-sm">Compose (pending / overdue / specific)</h3>
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase">Audience</label>
                        <div className="mt-1.5 grid grid-cols-3 gap-2">
                            {[{ v: 'pending', l: 'Pending / Partial', i: <FaClock /> }, { v: 'overdue', l: 'Overdue', i: <FaExclamationTriangle /> }, { v: 'specific', l: 'Specific students', i: <FaUsers /> }].map(o => (
                                <button type="button" key={o.v} onClick={() => setForm({ ...form, audience: o.v })}
                                    className={`flex flex-col items-center gap-1 border rounded-lg px-2 py-2.5 text-xs font-semibold ${form.audience === o.v ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
                                    <span className="text-base">{o.i}</span>{o.l}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase">Academic Year</label>
                            <select value={form.academicYear} onChange={e => setForm({ ...form, academicYear: e.target.value })}
                                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                {options.academicYears.map(y => <option key={y} value={y}>{y}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase">Semester</label>
                            <select value={form.semester} onChange={e => setForm({ ...form, semester: e.target.value })}
                                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                <option value="">All</option>
                                {options.semesters.map(s => <option key={s} value={s}>Sem {s}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase">Department</label>
                            <select value={form.department} onChange={e => setForm({ ...form, department: e.target.value })}
                                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                <option value="">All</option>
                                {options.departments?.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase">Message (optional)</label>
                        <textarea value={form.message} onChange={e => setForm({ ...form, message: e.target.value })}
                            rows={2} placeholder="Leave blank for a personalized auto-generated reminder"
                            className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
                    </div>

                    {form.audience === 'specific' && (
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase">Select students ({form.studentIds.length} selected)</label>
                            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name / enrollment…"
                                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
                            <div className="mt-2 max-h-48 overflow-y-auto border rounded-lg">
                                {filteredStudents.map(s => (
                                    <label key={s._id} className="flex items-center gap-2 px-3 py-2 border-b text-sm hover:bg-gray-50">
                                        <input type="checkbox" checked={form.studentIds.includes(s._id)} onChange={() => toggleStudent(s._id)} />
                                        <span className="font-medium text-gray-700">{s.student?.name}</span>
                                        <span className="text-xs text-gray-400 ml-auto">{s.student?.enrollmentNo} · {s.status}</span>
                                    </label>
                                ))}
                                {filteredStudents.length === 0 && <p className="p-3 text-xs text-gray-400">No students found.</p>}
                            </div>
                        </div>
                    )}

                    <button type="submit" disabled={sending || previewCount === 0}
                        className="w-full flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg px-3 py-2.5 text-sm font-semibold">
                        <FaPaperPlane /> {sending
                            ? 'Sending…'
                            : previewCount > 0
                                ? `Send Alerts → ${previewCount} student${previewCount === 1 ? '' : 's'}`
                                : 'No recipients match'}
                    </button>
                    {previewCount > 0 && (
                        <p className="text-center text-[11px] text-gray-400">Live recipient preview based on the current fee status.</p>
                    )}
                </form>

                <div className="bg-white border rounded-xl overflow-x-auto">
                    <div className="px-4 py-3 border-b bg-gray-50">
                        <h3 className="font-bold text-gray-800 text-sm">Alert History ({alerts.length})</h3>
                    </div>
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b bg-gray-50 text-left text-xs font-bold uppercase tracking-wide text-gray-500">
                                <th className="px-4 py-3">Title</th><th className="px-4 py-3">Audience</th>
                                <th className="px-4 py-3">Recipients</th><th className="px-4 py-3">Sent By</th><th className="px-4 py-3">When</th>
                            </tr>
                        </thead>
                        <tbody>
                            {alerts.map(a => {
                                const badge = audienceBadge(a.audience);
                                return (
                                    <tr key={a._id} className="border-b hover:bg-gray-50 align-top">
                                        <td className="px-4 py-3">
                                            <p className="font-semibold text-gray-800">{a.title}</p>
                                            <p className="text-xs text-gray-500 mt-0.5">{a.message}</p>
                                        </td>
                                        <td className="px-4 py-3"><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.bg}`}>{badge.label}</span></td>
                                        <td className="px-4 py-3 font-semibold">{a.recipientCount}</td>
                                        <td className="px-4 py-3 text-xs text-gray-500">{a.createdBy?.name || '—'}</td>
                                        <td className="px-4 py-3 text-xs text-gray-500">{formatDate(a.createdAt)}</td>
                                    </tr>
                                );
                            })}
                            {alerts.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400">No fee alerts sent yet.</td></tr>}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default FeeAlerts;