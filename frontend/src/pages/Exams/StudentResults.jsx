import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaGraduationCap, FaAward, FaTimesCircle, FaCheckCircle, FaFileAlt, FaPrint, FaBookOpen } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { RESULTS_API, gradeColor, formatDate } from './ExamShared';

const StudentResults = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [data, setData] = useState({ results: [], stats: { total: 0, passed: 0, failed: 0 } });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        (async () => {
            try {
                const res = await axios.get(`${RESULTS_API}/student/mine`, config);
                setData(res.data);
            } catch (err) {
                setError(err.response?.data?.message || 'Failed to load results');
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const avgPercentage = useMemo(() => {
        if (!data.results.length) return 0;
        const validScores = data.results.filter(r => r.entry && typeof r.entry.percentage === 'number');
        if (!validScores.length) return 0;
        return validScores.reduce((acc, r) => acc + r.entry.percentage, 0) / validScores.length;
    }, [data.results]);

    return (
        <div className="p-4 sm:p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-black text-slate-900 flex items-center gap-2.5">
                        <span className="p-2.5 bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-xl shadow-md shadow-indigo-100">
                            <FaGraduationCap size={20} />
                        </span>
                        My Academic Results
                    </h1>
                    <p className="text-slate-500 mt-1 text-xs sm:text-sm font-medium">
                        Official published grades and evaluation sheets for {user?.name || 'Student'} {user?.rollNumber ? `(${user.rollNumber})` : ''}
                    </p>
                </div>
                {data.results.length > 0 && (
                    <button
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold text-xs hover:bg-slate-50 shadow-sm transition"
                    >
                        <FaPrint className="text-slate-500" size={12} /> Print Marks Statement
                    </button>
                )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Published Sheets</div>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{data.stats.total}</div>
                    <div className="text-xs text-slate-400 mt-0.5 font-medium">Evaluations published</div>
                </div>
                <div className="bg-gradient-to-br from-emerald-50/70 to-teal-50/50 rounded-2xl p-4 border border-emerald-100 shadow-sm">
                    <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Passed Subjects</div>
                    <div className="text-2xl sm:text-3xl font-black text-emerald-900 mt-1">{data.stats.passed}</div>
                    <div className="text-xs text-emerald-600 mt-0.5 font-medium">Cleared examinations</div>
                </div>
                <div className="bg-gradient-to-br from-amber-50/70 to-yellow-50/50 rounded-2xl p-4 border border-amber-100 shadow-sm">
                    <div className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">Backlog / Needs Improvement</div>
                    <div className="text-2xl sm:text-3xl font-black text-amber-900 mt-1">{data.stats.failed}</div>
                    <div className="text-xs text-amber-700 mt-0.5 font-medium">Subjects pending clearance</div>
                </div>
                <div className="bg-gradient-to-br from-indigo-50/70 to-blue-50/50 rounded-2xl p-4 border border-indigo-100 shadow-sm">
                    <div className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider">Aggregate Score</div>
                    <div className="text-2xl sm:text-3xl font-black text-indigo-900 mt-1">
                        {avgPercentage ? `${avgPercentage.toFixed(1)}%` : '—'}
                    </div>
                    <div className="text-xs text-indigo-600 mt-0.5 font-medium">Average across results</div>
                </div>
            </div>

            {loading ? (
                <div className="p-8 max-w-4xl mx-auto text-center space-y-3">
                    <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs font-semibold text-slate-500">Loading academic results...</p>
                </div>
            ) : error ? (
                <div className="bg-white border border-red-200 rounded-2xl p-10 text-center text-sm font-semibold text-red-600 shadow-sm">
                    {error}
                </div>
            ) : data.results.length === 0 ? (
                <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center shadow-sm">
                    <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center mx-auto mb-3">
                        <FaGraduationCap size={28} />
                    </div>
                    <h3 className="text-base font-bold text-slate-800">No published results yet</h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                        Once examinations are concluded and the Examination Officer verifies and publishes results, your scorecards will appear here.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {data.results.map(r => {
                        const hasInternal = r.entry?.internalMax && r.entry.internalMax > 0;
                        const hasExam = r.entry?.examMax && r.entry.examMax > 0;

                        return (
                            <div key={r._id} className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-sm hover:shadow-md hover:border-indigo-100 transition-all">
                                <div className="flex flex-wrap items-center justify-between px-5 py-3.5 bg-slate-50/80 border-b border-slate-100 gap-2">
                                    <div className="space-y-0.5">
                                        <div className="flex items-center gap-2">
                                            <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                                                {r.subject}
                                            </h3>
                                            {r.subjectCode && (
                                                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-slate-200/70 text-slate-700 rounded">
                                                    {r.subjectCode}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-slate-500 font-medium">
                                            Published {formatDate(r.publishedAt)} · Division {r.division} · Semester {r.semester} · Academic Year {r.academicYear}
                                        </p>
                                    </div>
                                    <div>
                                        {r.entry?.result === 'PASS' ? (
                                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1">
                                                <FaCheckCircle size={11} /> PASS
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-full px-3 py-1">
                                                <FaTimesCircle size={11} /> NEEDS IMPROVEMENT
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-slate-100 bg-white">
                                    <Cell
                                        label="Internal Assessment"
                                        value={hasInternal ? `${r.entry.internalMarks || 0} / ${r.entry.internalMax}` : 'Not Recorded'}
                                        subtitle={hasInternal ? 'Midterms & assignments' : 'No separate internal'}
                                        muted={!hasInternal}
                                    />
                                    <Cell
                                        label="End Semester Exam"
                                        value={hasExam ? `${r.entry.examMarks || 0} / ${r.entry.examMax}` : '—'}
                                        subtitle={hasExam ? 'Theory / practical' : 'Exam component'}
                                    />
                                    <Cell
                                        label="Total Marks"
                                        value={`${r.entry?.total || 0} / ${r.entry?.outOf || 0}`}
                                        subtitle="Combined score"
                                        bold
                                    />
                                    <Cell
                                        label="Percentage"
                                        value={`${r.entry?.percentage !== undefined ? Number(r.entry.percentage).toFixed(1) : 0}%`}
                                        subtitle="Normalized score"
                                    />
                                    <div className="p-4 flex flex-col justify-center">
                                        <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Awarded Grade</div>
                                        <div className={`text-2xl font-black mt-0.5 ${gradeColor(r.entry?.grade)}`}>
                                            {r.entry?.grade || '—'}
                                        </div>
                                    </div>
                                </div>
                                {r.entry?.remarks ? (
                                    <p className="px-5 py-2.5 text-xs text-amber-800 bg-amber-50/60 border-t border-amber-100 flex items-center gap-2">
                                        <FaFileAlt className="text-amber-500 shrink-0" />
                                        <span className="font-semibold">Instructor Remarks:</span> {r.entry.remarks}
                                    </p>
                                ) : null}
                                {r.entry === null && (
                                    <p className="px-5 py-2.5 text-xs text-slate-400 border-t border-slate-100">
                                        You are not enrolled in this evaluated sheet.
                                    </p>
                                )}
                            </div>
                        );
                    })}
                    {data.results[0]?.gradingScale && (
                        <p className="text-xs text-slate-400 px-1 font-medium">
                            Grading Standard: {data.results[0].gradingScale}
                        </p>
                    )}
                </div>
            )}
        </div>
    );
};

const Cell = ({ label, value, subtitle, bold, muted }) => (
    <div className="p-4">
        <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400">{label}</div>
        <div className={`text-base sm:text-lg mt-0.5 ${bold ? 'font-black text-slate-900' : muted ? 'font-semibold text-slate-400 text-sm' : 'font-bold text-slate-800'}`}>
            {value}
        </div>
        {subtitle && <div className="text-[10px] text-slate-400 mt-0.5">{subtitle}</div>}
    </div>
);

export default StudentResults;