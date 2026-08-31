import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaGraduationCap, FaAward, FaTimesCircle, FaCheckCircle, FaFileAlt } from 'react-icons/fa';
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

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">My Results</h1>
                <p className="text-sm text-gray-500">Published examination results for {user?.name || ''} ({user?.rollNumber || user?.enrollmentNumber || ''})</p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                    { label: 'Published Sheets', value: data.stats.total, color: 'text-slate-700 bg-slate-50 border-slate-200' },
                    { label: 'Passed', value: data.stats.passed, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
                    { label: 'To Improve', value: data.stats.failed, color: 'text-amber-700 bg-amber-50 border-amber-200' },
                    { label: 'CGPA Base', value: data.results.length ? data.results.reduce((a, r) => a + (r.entry?.percentage || 0), 0) / data.results.length : 0, suffix: '%', color: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
                ].map(card => (
                    <div key={card.label} className={`border rounded-xl p-4 ${card.color}`}>
                        <div className="text-xs font-semibold uppercase tracking-wide opacity-70">{card.label}</div>
                        <div className="text-3xl font-bold mt-1">{typeof card.value === 'number' ? card.value.toFixed(1) : card.value}</div>
                    </div>
                ))}
            </div>

            {loading ? (
                <div className="flex justify-center py-16"><p className="text-sm text-gray-500">Loading results…</p></div>
            ) : error ? (
                <div className="bg-white border rounded-xl p-10 text-center text-sm text-gray-500">{error}</div>
            ) : data.results.length === 0 ? (
                <div className="bg-white border border-dashed rounded-xl p-12 text-center">
                    <FaGraduationCap className="mx-auto text-4xl text-gray-300 mb-3" />
                    <p className="text-gray-500 text-sm">No published results yet. Once the Examination Officer publishes results, they will appear here.</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {data.results.map(r => (
                        <div key={r._id} className="bg-white border rounded-xl overflow-hidden">
                            <div className="flex flex-wrap items-center justify-between px-4 py-3 bg-gray-50 border-b">
                                <div>
                                    <h3 className="font-bold text-gray-800">{r.subject} <span className="text-xs text-gray-400">({r.subjectCode})</span></h3>
                                    <p className="text-xs text-gray-500">Published {formatDate(r.publishedAt)} · {r.division} · Sem {r.semester} · {r.academicYear}</p>
                                </div>
                                {r.entry?.result === 'PASS'
                                    ? <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1.5"><FaCheckCircle /> PASS</span>
                                    : <span className="flex items-center gap-1.5 text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-full px-3 py-1.5"><FaTimesCircle /> FAIL</span>}
                            </div>
                            <div className="grid md:grid-cols-5 divide-x divide-y md:divide-y-0 bg-white">
                                <Cell label="Internal" value={`${r.entry?.internalMarks || 0} / ${r.entry?.internalMax || 0}`} />
                                <Cell label="Exam Marks" value={`${r.entry?.examMarks || 0} / ${r.entry?.examMax || 0}`} />
                                <Cell label="Total" value={`${r.entry?.total || 0} / ${r.entry?.outOf || 0}`} bold />
                                <Cell label="Percentage" value={`${r.entry?.percentage || 0}%`} />
                                <div className="p-4">
                                    <div className="text-[10px] uppercase tracking-wide text-gray-500">Grade</div>
                                    <div className={`text-2xl font-bold ${gradeColor(r.entry?.grade)}`}>{r.entry?.grade || '—'}</div>
                                </div>
                            </div>
                            {r.entry?.remarks ? (
                                <p className="px-4 py-2 text-xs text-amber-700 bg-amber-50 border-t flex items-center gap-1.5"><FaFileAlt /> {r.entry.remarks}</p>
                            ) : null}
                            {r.entry === null && <p className="px-4 py-2 text-xs text-gray-400 border-t">You are not listed in this result sheet.</p>}
                        </div>
                    ))}
                    <p className="text-[11px] text-gray-400 px-1">{data.results[0]?.gradingScale ? `Grading: ${data.results[0].gradingScale}` : ''}</p>
                </div>
            )}
        </div>
    );
};

const Cell = ({ label, value, bold }) => (
    <div className="p-4">
        <div className="text-[10px] uppercase tracking-wide text-gray-500">{label}</div>
        <div className={`text-lg ${bold ? 'font-bold text-gray-800' : 'text-gray-700'}`}>{value}</div>
    </div>
);

export default StudentResults;