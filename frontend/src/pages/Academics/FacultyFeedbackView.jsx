import { useState, useEffect } from 'react';
import axios from 'axios';
import { FaCommentDots, FaStar, FaUsers, FaBook, FaCalendarAlt, FaChartBar, FaSyncAlt } from 'react-icons/fa';
import { toast } from 'react-toastify';

const API_BASE = 'http://localhost:5001/api/feedback';

const FacultyFeedbackView = () => {
    const [feedbackData, setFeedbackData] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchFeedback = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API_BASE}/faculty`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setFeedbackData(Array.isArray(res.data) ? res.data : []);
        } catch (error) {
            console.error('Failed to fetch faculty feedback:', error);
            toast.error(error.response?.data?.message || 'Failed to fetch feedback');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchFeedback();
    }, []);

    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
            <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-400 font-bold text-xs uppercase tracking-wider animate-pulse">Loading Student Evaluations...</p>
        </div>
    );

    return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl shadow-xs">
                        <FaCommentDots />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-gray-900">Student Feedback</h1>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">
                            Aggregated anonymous evaluations from enrolled students across your taught courses
                        </p>
                    </div>
                </div>

                <button
                    onClick={fetchFeedback}
                    className="p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 transition-colors shadow-xs self-end sm:self-auto cursor-pointer"
                    title="Refresh Feedback"
                >
                    <FaSyncAlt size={12} />
                </button>
            </div>

            {feedbackData.length === 0 ? (
                <div className="bg-white rounded-3xl p-16 text-center border border-gray-100 shadow-sm">
                    <div className="w-14 h-14 bg-gray-50 text-gray-300 rounded-full flex items-center justify-center mx-auto mb-3 text-2xl">
                        <FaCommentDots />
                    </div>
                    <h3 className="text-base font-bold text-gray-800">No Student Feedback Recorded</h3>
                    <p className="text-xs text-gray-400 max-w-sm mx-auto mt-1">
                        Anonymous feedback evaluations will appear here once students submit their course appraisals for active academic cycles.
                    </p>
                </div>
            ) : (
                <div className="space-y-6">
                    {feedbackData.map((report, idx) => (
                        <div key={idx} className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                            {/* Course Banner */}
                            <div className="bg-gradient-to-r from-gray-900 via-indigo-950 to-gray-900 p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div>
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="px-2.5 py-0.5 bg-indigo-500/20 text-indigo-200 border border-indigo-400/30 rounded text-[10px] font-bold uppercase tracking-wider">
                                            Academic Cycle 2026
                                        </span>
                                        <span className="px-2.5 py-0.5 bg-white/10 text-white/90 border border-white/10 rounded text-[10px] font-bold uppercase tracking-wider">
                                            {report.totalSubmissions} Evaluation{report.totalSubmissions === 1 ? '' : 's'}
                                        </span>
                                    </div>
                                    <h2 className="text-2xl font-black">{report.subject}</h2>
                                    <div className="flex items-center gap-3 mt-1 text-indigo-200 text-xs font-semibold">
                                        <span className="flex items-center gap-1.5"><FaUsers size={11} /> Division {report.division}</span>
                                        <span>•</span>
                                        <span className="flex items-center gap-1.5"><FaBook size={11} /> Academic Course</span>
                                    </div>
                                </div>

                                <div className="bg-white/10 backdrop-blur-md px-5 py-3 rounded-2xl border border-white/15 text-center min-w-[120px] self-start sm:self-auto">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/70 block mb-0.5">Overall Rating</span>
                                    <div className="text-2xl font-black flex items-center justify-center gap-1.5 text-white">
                                        {report.averages.overall}
                                        <FaStar className="text-amber-400 text-lg" />
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-gray-100">
                                {/* Performance Metrics */}
                                <div className="p-6 bg-gray-50/40">
                                    <h3 className="text-xs font-black uppercase tracking-wider text-gray-500 mb-5 flex items-center gap-2">
                                        <FaChartBar className="text-indigo-600" /> Instructional Quality Scores
                                    </h3>
                                    <div className="space-y-4">
                                        {[
                                            { label: 'Concept Clarity', val: report.averages.clarity },
                                            { label: 'Classroom Preparation', val: report.averages.preparation },
                                            { label: 'Student Engagement', val: report.averages.participation },
                                            { label: 'Academic Support', val: report.averages.support },
                                            { label: 'Teaching Pace', val: report.averages.pace },
                                            { label: 'Query Responsiveness', val: report.averages.responsiveness },
                                            { label: 'Learning Environment', val: report.averages.environment }
                                        ].map((metric, i) => {
                                            const score = parseFloat(metric.val) || 0;
                                            const pct = Math.min(100, (score / 5) * 100);
                                            return (
                                                <div key={i} className="space-y-1.5">
                                                    <div className="flex justify-between text-xs font-bold">
                                                        <span className="text-gray-700">{metric.label}</span>
                                                        <span className="text-indigo-600 font-mono">{metric.val} / 5</span>
                                                    </div>
                                                    <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full transition-all duration-700 ${
                                                                score >= 4.5 ? 'bg-emerald-500' :
                                                                score >= 4.0 ? 'bg-blue-500' :
                                                                score >= 3.0 ? 'bg-amber-500' :
                                                                'bg-rose-500'
                                                            }`}
                                                            style={{ width: `${pct}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Anonymous Remarks */}
                                <div className="p-6 flex flex-col h-[400px]">
                                    <h3 className="text-xs font-black uppercase tracking-wider text-gray-500 mb-5 flex items-center gap-2">
                                        <FaCommentDots className="text-purple-600" /> Anonymous Student Comments
                                    </h3>
                                    <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                                        {(!report.remarks || report.remarks.length === 0) ? (
                                            <div className="h-full flex flex-col items-center justify-center text-center p-6">
                                                <div className="w-10 h-10 bg-gray-50 text-gray-300 rounded-full flex items-center justify-center mb-2">
                                                    <FaCommentDots size={18} />
                                                </div>
                                                <p className="text-xs font-bold text-gray-500">No written remarks submitted</p>
                                                <p className="text-[11px] text-gray-400 mt-0.5">Students submitted rating metrics without additional textual commentary.</p>
                                            </div>
                                        ) : (
                                            report.remarks.map((rem, ri) => (
                                                <div key={ri} className="p-3.5 bg-white border border-gray-100 rounded-2xl shadow-2xs">
                                                    <p className="text-gray-700 text-xs leading-relaxed italic mb-2">&ldquo;{rem.text}&rdquo;</p>
                                                    <div className="flex items-center gap-1.5 text-[10px] font-semibold text-gray-400">
                                                        <FaCalendarAlt size={9} /> {new Date(rem.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default FacultyFeedbackView;
