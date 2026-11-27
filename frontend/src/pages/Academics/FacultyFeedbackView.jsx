import { useState, useEffect, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import {
    FaCommentDots, FaStar, FaUsers, FaBook, FaCalendarAlt,
    FaChartBar, FaSyncAlt, FaLayerGroup, FaCheckCircle
} from 'react-icons/fa';
import { toast } from 'react-toastify';

const API_BASE = `${API_BASE_URL}/api/feedback`;

const METRIC_DEFINITIONS = [
    { key: 'clarity', label: 'Concept Clarity', desc: 'Subject explanation & transparency' },
    { key: 'preparation', label: 'Classroom Preparation', desc: 'Syllabus alignment & readiness' },
    { key: 'participation', label: 'Student Engagement', desc: 'Interactivity & class participation' },
    { key: 'support', label: 'Academic Support', desc: 'Helpfulness with coursework doubts' },
    { key: 'pace', label: 'Teaching Pace', desc: 'Appropriateness of delivery speed' },
    { key: 'responsiveness', label: 'Query Responsiveness', desc: 'Timely feedback & problem resolution' },
    { key: 'environment', label: 'Learning Environment', desc: 'Respectful, encouraging classroom climate' }
];

const getScoreDescriptor = (score) => {
    const val = parseFloat(score);
    if (isNaN(val) || val <= 0) return { label: 'Not Rated', color: 'text-slate-400', barBg: 'bg-slate-300' };
    if (val >= 4.5) return { label: 'Excellent', color: 'text-emerald-700', barBg: 'bg-emerald-600' };
    if (val >= 4.0) return { label: 'Very Good', color: 'text-blue-700', barBg: 'bg-blue-600' };
    if (val >= 3.0) return { label: 'Good', color: 'text-amber-700', barBg: 'bg-amber-500' };
    return { label: 'Needs Attention', color: 'text-rose-700', barBg: 'bg-rose-500' };
};

const FacultyFeedbackView = () => {
    const [feedbackData, setFeedbackData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const fetchFeedback = async (isManual = false) => {
        if (isManual) setRefreshing(true);
        else setLoading(true);

        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API_BASE}/faculty`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setFeedbackData(Array.isArray(res.data) ? res.data : []);
            if (isManual) {
                toast.success('Feedback evaluations updated');
            }
        } catch (error) {
            console.error('Failed to fetch faculty feedback:', error);
            toast.error(error.response?.data?.message || 'Failed to fetch student feedback');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchFeedback();
    }, []);

    // Summary statistics across all assigned courses
    const summaryStats = useMemo(() => {
        if (!feedbackData.length) return null;

        const totalCourses = feedbackData.length;
        const totalSubmissions = feedbackData.reduce((acc, curr) => acc + (curr.totalSubmissions || 0), 0);
        const totalRemarks = feedbackData.reduce((acc, curr) => acc + (curr.remarks?.length || 0), 0);

        let weightedOverallSum = 0;
        feedbackData.forEach(item => {
            const score = parseFloat(item.averages?.overall) || 0;
            const count = item.totalSubmissions || 1;
            weightedOverallSum += score * count;
        });

        const compositeScore = totalSubmissions > 0
            ? (weightedOverallSum / totalSubmissions).toFixed(1)
            : '0.0';

        return {
            totalCourses,
            totalSubmissions,
            totalRemarks,
            compositeScore
        };
    }, [feedbackData]);

    if (loading) {
        return (
            <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
                <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex items-center justify-between animate-pulse">
                    <div className="space-y-2">
                        <div className="h-4 w-40 bg-slate-200 rounded" />
                        <div className="h-3 w-64 bg-slate-100 rounded" />
                    </div>
                    <div className="h-8 w-24 bg-slate-100 rounded" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs h-18 animate-pulse bg-slate-50/50" />
                    ))}
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-12 text-center shadow-2xs">
                    <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <span className="text-xs font-semibold text-slate-600">Loading student evaluations...</span>
                </div>
            </div>
        );
    }

    return (
        <div className="p-3 sm:p-5 max-w-7xl mx-auto space-y-4 pb-12">
            {/* ── Institutional Header ── */}
            <div className="bg-white border border-slate-200 rounded-lg p-3 sm:p-4 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0 border border-blue-100">
                        <FaCommentDots size={16} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                                Faculty Feedback
                            </h1>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                Anonymous Student Appraisals
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Aggregated instructional evaluations and student ratings for your active teaching assignments
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => fetchFeedback(true)}
                    disabled={refreshing}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-md shadow-2xs transition cursor-pointer disabled:opacity-60 self-end sm:self-auto"
                    title="Refresh student feedback evaluations"
                >
                    <FaSyncAlt size={10} className={refreshing ? 'animate-spin text-blue-600' : 'text-slate-500'} />
                    <span>{refreshing ? 'Updating...' : 'Refresh'}</span>
                </button>
            </div>

            {/* ── Summary KPI Metric Strip ── */}
            {summaryStats && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
                        <span className="text-[11px] font-medium text-slate-500 block">Course Sections</span>
                        <div className="flex items-baseline justify-between mt-1">
                            <span className="text-xl font-bold text-slate-900 font-mono">{summaryStats.totalCourses}</span>
                            <span className="text-[10px] text-slate-400 font-medium">Assigned</span>
                        </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
                        <span className="text-[11px] font-medium text-slate-500 block">Evaluations Received</span>
                        <div className="flex items-baseline justify-between mt-1">
                            <span className="text-xl font-bold text-slate-900 font-mono">{summaryStats.totalSubmissions}</span>
                            <span className="text-[10px] text-slate-400 font-medium">Submissions</span>
                        </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
                        <span className="text-[11px] font-medium text-slate-500 block">Composite Rating</span>
                        <div className="flex items-baseline justify-between mt-1">
                            <div className="flex items-center gap-1 text-xl font-bold text-slate-900 font-mono">
                                <span>{summaryStats.compositeScore}</span>
                                <FaStar size={13} className="text-amber-400 fill-amber-400" />
                            </div>
                            <span className="text-[10px] text-slate-400 font-medium">Scale / 5.0</span>
                        </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
                        <span className="text-[11px] font-medium text-slate-500 block">Student Remarks</span>
                        <div className="flex items-baseline justify-between mt-1">
                            <span className="text-xl font-bold text-slate-900 font-mono">{summaryStats.totalRemarks}</span>
                            <span className="text-[10px] text-slate-400 font-medium">Written</span>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Feedback Content / Course Reports ── */}
            {feedbackData.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-lg p-12 text-center shadow-2xs">
                    <div className="w-12 h-12 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-3 border border-slate-200">
                        <FaCommentDots size={20} />
                    </div>
                    <h3 className="text-sm font-bold text-slate-800">No Student Feedback Recorded</h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                        Anonymous course evaluations will appear here once enrolled students complete their appraisal submissions for active academic cycles.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {feedbackData.map((report, idx) => {
                        const overallScore = parseFloat(report.averages?.overall) || 0;
                        const descriptor = getScoreDescriptor(overallScore);

                        return (
                            <div
                                key={`${report.subject}-${report.division}-${idx}`}
                                className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden"
                            >
                                {/* ── Clean Institutional Course Header ── */}
                                <div className="bg-slate-50/70 border-b border-slate-200 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div>
                                        <div className="flex items-center gap-2 flex-wrap mb-1">
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 uppercase tracking-wide">
                                                Active Academic Term
                                            </span>
                                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                                {report.totalSubmissions} Student Evaluation{report.totalSubmissions === 1 ? '' : 's'}
                                            </span>
                                        </div>

                                        <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                                            {report.subject}
                                        </h2>

                                        <div className="flex items-center gap-2.5 mt-1 text-xs text-slate-600 font-medium flex-wrap">
                                            <span className="inline-flex items-center gap-1">
                                                <FaUsers size={11} className="text-slate-400" />
                                                <span>Division {report.division}</span>
                                            </span>
                                            <span className="text-slate-300">•</span>
                                            <span className="inline-flex items-center gap-1">
                                                <FaBook size={11} className="text-slate-400" />
                                                <span>Theory & Practical Curriculum</span>
                                            </span>
                                        </div>
                                    </div>

                                    {/* Overall Rating Block */}
                                    <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-md px-3 py-2 shadow-2xs self-start sm:self-auto">
                                        <div className="text-right">
                                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                                                Overall Rating
                                            </span>
                                            <span className={`text-[11px] font-bold ${descriptor.color}`}>
                                                {descriptor.label}
                                            </span>
                                        </div>
                                        <div className="h-7 w-px bg-slate-200" />
                                        <div className="flex items-center gap-1 font-mono font-bold text-base text-slate-900">
                                            <span>{report.averages.overall}</span>
                                            <FaStar size={13} className="text-amber-400 fill-amber-400" />
                                            <span className="text-[10px] text-slate-400 font-normal">/ 5</span>
                                        </div>
                                    </div>
                                </div>

                                {/* ── Two-Column Metrics & Remarks ── */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
                                    {/* Column 1: Instructional Quality Scores */}
                                    <div className="p-3.5 sm:p-5 space-y-3">
                                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                                                <FaChartBar size={12} className="text-blue-600" />
                                                <span>Instructional Quality Scores</span>
                                            </div>
                                            <span className="text-[10px] font-medium text-slate-400">
                                                Scale: 1.0 (Low) – 5.0 (High)
                                            </span>
                                        </div>

                                        <div className="space-y-2.5 pt-1">
                                            {METRIC_DEFINITIONS.map(metric => {
                                                const scoreVal = report.averages?.[metric.key] || '0.0';
                                                const scoreNum = parseFloat(scoreVal) || 0;
                                                const pct = Math.min(100, Math.max(0, (scoreNum / 5) * 100));
                                                const metricDesc = getScoreDescriptor(scoreNum);

                                                return (
                                                    <div key={metric.key} className="space-y-1">
                                                        <div className="flex items-baseline justify-between text-xs">
                                                            <div className="truncate pr-2">
                                                                <span className="font-semibold text-slate-700 block">
                                                                    {metric.label}
                                                                </span>
                                                                <span className="text-[10px] text-slate-400 block -mt-0.5">
                                                                    {metric.desc}
                                                                </span>
                                                            </div>
                                                            <div className="flex items-baseline gap-1 shrink-0 font-mono text-xs">
                                                                <span className="font-bold text-slate-900">{scoreVal}</span>
                                                                <span className="text-[10px] text-slate-400">/ 5</span>
                                                            </div>
                                                        </div>

                                                        {/* Sleek, restrained progress bar */}
                                                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                                            <div
                                                                className={`h-full rounded-full transition-all duration-500 ${metricDesc.barBg}`}
                                                                style={{ width: `${pct}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Column 2: Anonymous Student Comments */}
                                    <div className="p-3.5 sm:p-5 flex flex-col justify-between">
                                        <div>
                                            <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-3">
                                                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                                                    <FaCommentDots size={12} className="text-blue-600" />
                                                    <span>Anonymous Student Comments</span>
                                                </div>
                                                <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                                                    {report.remarks?.length || 0} {report.remarks?.length === 1 ? 'Remark' : 'Remarks'}
                                                </span>
                                            </div>

                                            <div className="max-h-[340px] overflow-y-auto space-y-2 pr-1 table-scrollbar">
                                                {(!report.remarks || report.remarks.length === 0) ? (
                                                    <div className="h-48 border border-dashed border-slate-200 rounded-md flex flex-col items-center justify-center text-center p-4 bg-slate-50/40">
                                                        <FaCommentDots size={20} className="text-slate-300 mb-2" />
                                                        <p className="text-xs font-semibold text-slate-700">No written remarks submitted</p>
                                                        <p className="text-[11px] text-slate-400 mt-0.5 max-w-xs leading-relaxed">
                                                            Students provided numerical appraisal ratings without additional textual comments for this section.
                                                        </p>
                                                    </div>
                                                ) : (
                                                    report.remarks.map((rem, ri) => (
                                                        <div
                                                            key={ri}
                                                            className="p-3 bg-slate-50/80 border border-slate-200/90 rounded-md text-xs leading-relaxed text-slate-700 shadow-2xs"
                                                        >
                                                            <p className="italic text-slate-800 mb-1.5">
                                                                &ldquo;{rem.text}&rdquo;
                                                            </p>
                                                            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-200/50">
                                                                <span className="flex items-center gap-1 font-medium">
                                                                    <FaCalendarAlt size={9} />
                                                                    {rem.date ? new Date(rem.date).toLocaleDateString('en-IN', {
                                                                        month: 'short',
                                                                        day: 'numeric',
                                                                        year: 'numeric'
                                                                    }) : 'Active Cycle'}
                                                                </span>
                                                                <span className="text-slate-400 text-[10px]">Verified Student</span>
                                                            </div>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        </div>

                                        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                                            <span className="inline-flex items-center gap-1">
                                                <FaCheckCircle size={10} className="text-emerald-500" />
                                                <span>Privacy Protection Enforced</span>
                                            </span>
                                            <span>Submissions are strictly anonymized</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default FacultyFeedbackView;
