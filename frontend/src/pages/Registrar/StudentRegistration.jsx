import { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaClipboardCheck, FaExclamationTriangle, FaPaperPlane, FaSyncAlt,
    FaBook, FaCheckCircle, FaTimesCircle, FaHourglassHalf
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const API = `${API_BASE_URL}`;

const STATUS_META = {
    submitted: { label: 'Pending / Submitted', cls: 'bg-yellow-100 text-yellow-700', icon: <FaHourglassHalf /> },
    approved: { label: 'Approved', cls: 'bg-green-100 text-green-700', icon: <FaCheckCircle /> },
    rejected: { label: 'Rejected', cls: 'bg-red-100 text-red-700', icon: <FaTimesCircle /> },
};

const StudentRegistration = () => {
    const { user } = useAuth();
    const [registrations, setRegistrations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [subjects, setSubjects] = useState([]);
    const [selectedSubjects, setSelectedSubjects] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [subjectsLoading, setSubjectsLoading] = useState(false);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchMyRegistrations = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await axios.get(`${API}/api/registrations/my`, config);
            setRegistrations(res.data || []);
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load your registrations.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchMyRegistrations();
    }, [fetchMyRegistrations]);

    // Load subjects valid for the student's academic context
    const loadSubjects = async () => {
        setSubjectsLoading(true);
        try {
            const params = {
                program: user?.programs,
                course: user?.course,
                department: user?.department,
                year: user?.year,
                semester: user?.semester,
            };
            const res = await axios.get(`${API}/api/subjects`, { ...config, params });
            setSubjects(res.data || []);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to load subjects');
            setSubjects([]);
        } finally {
            setSubjectsLoading(false);
        }
    };

    const toggleSubject = (code) => {
        setSelectedSubjects((prev) =>
            prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
        );
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!selectedSubjects.length) {
            toast.error('Please select at least one subject');
            return;
        }
        setSubmitting(true);
        try {
            await axios.post(`${API}/api/registrations/my`, { subjects: selectedSubjects }, config);
            toast.success('Registration submitted successfully');
            setSelectedSubjects([]);
            fetchMyRegistrations();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to submit registration');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                <span className="text-xs font-black uppercase tracking-widest text-blue-200">Student Portal</span>
                <h1 className="text-3xl font-black tracking-tight mt-1">Semester Registration</h1>
                <p className="text-blue-100 text-sm mt-1">Submit your semester registration and track approval status.</p>
            </div>

            {error ? (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-12 text-center">
                    <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                    <p className="text-base font-bold text-red-700">{error}</p>
                </div>
            ) : (
                <>
                    {/* Existing registrations */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                            <h2 className="text-base font-black text-gray-900">My Registrations ({registrations.length})</h2>
                            <button onClick={fetchMyRegistrations} className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"><FaSyncAlt /> Refresh</button>
                        </div>
                        {loading ? (
                            <div className="p-16 flex flex-col items-center justify-center text-gray-400">
                                <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
                                <p className="text-sm font-bold">Loading...</p>
                            </div>
                        ) : registrations.length === 0 ? (
                            <div className="p-12 text-center text-gray-400">
                                <FaClipboardCheck className="mx-auto text-4xl mb-3 text-gray-300" />
                                <p className="text-base font-bold text-gray-700">No registrations yet</p>
                                <p className="text-xs text-gray-400 mt-1">Submit a new registration using the form below.</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-100">
                                {registrations.map((r) => (
                                    <div key={r._id} className="p-5">
                                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs text-gray-400 font-medium">{r.academicYear} · Semester {r.semester}</span>
                                                </div>
                                                <div className="flex flex-wrap gap-1.5 mt-2">
                                                    {(r.subjects || []).map((s, i) => (
                                                        <span key={i} className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-100 rounded-md text-[10px] font-bold">
                                                            {s.subjectCode} · {s.subjectName}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="flex flex-col items-start md:items-end gap-2">
                                                {(() => {
                                                    const meta = STATUS_META[r.status] || STATUS_META.submitted;
                                                    return (
                                                        <span className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${meta.cls}`}>
                                                            {meta.icon} {meta.label}
                                                        </span>
                                                    );
                                                })()}
                                                {r.rejectionReason && (
                                                    <p className="text-[11px] text-red-600 max-w-sm text-right">Reason: {r.rejectionReason}</p>
                                                )}
                                                <p className="text-[10px] text-gray-400">Submitted {r.submittedAt ? new Date(r.submittedAt).toLocaleString() : '-'}</p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* New submission form */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-5 border-b border-gray-100">
                            <h2 className="text-base font-black text-gray-900">Submit New Registration</h2>
                            <p className="text-xs text-gray-500 mt-0.5">
                                {user?.programs || 'UG'} · {user?.course || 'B.Tech'} · {user?.department || '—'} · Year {user?.year || 1} Sem {user?.semester || 1}
                            </p>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <label className="block text-[11px] font-bold uppercase text-gray-400">Select Subjects ({selectedSubjects.length})</label>
                                <button type="button" onClick={loadSubjects} className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"><FaSyncAlt className={subjectsLoading ? 'animate-spin' : ''} /> Load Subjects</button>
                            </div>
                            {subjectsLoading ? (
                                <div className="p-8 text-center text-gray-400 text-sm font-bold">Loading subjects...</div>
                            ) : subjects.length === 0 ? (
                                <div className="p-8 text-center bg-gray-50 rounded-xl">
                                    <FaBook className="mx-auto text-3xl mb-2 text-gray-300" />
                                    <p className="text-xs text-gray-500">No subjects found for your academic context. Click "Load Subjects" or contact the Registrar.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                    {subjects.map((s) => {
                                        const checked = selectedSubjects.includes(s.subjectCode);
                                        return (
                                            <label key={s._id} className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer transition-all text-xs font-bold ${checked ? 'bg-blue-50 border-blue-300 text-blue-700' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-blue-50/50'}`}>
                                                <input type="checkbox" checked={checked} onChange={() => toggleSubject(s.subjectCode)} className="accent-blue-600" />
                                                <span className="font-mono">{s.subjectCode}</span>
                                                <span className="truncate">{s.subjectName}</span>
                                                {s.credits > 0 && <span className="ml-auto text-[10px] text-gray-400">{s.credits} cr</span>}
                                            </label>
                                        );
                                    })}
                                </div>
                            )}
                            <div className="flex justify-end">
                                <button type="submit" disabled={submitting || !selectedSubjects.length} className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-sm font-bold transition-all shadow-md shadow-blue-500/20">
                                    <FaPaperPlane size={12} /> {submitting ? 'Submitting...' : 'Submit Registration'}
                                </button>
                            </div>
                        </form>
                    </div>
                </>
            )}
        </div>
    );
};

export default StudentRegistration;
