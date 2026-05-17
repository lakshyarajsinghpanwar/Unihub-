import { useState, useEffect } from 'react';
import axios from 'axios';
import { FaCommentDots, FaStar, FaUsers, FaBook, FaCalendarAlt, FaChartBar } from 'react-icons/fa';
import { toast } from 'react-toastify';

const FacultyFeedbackView = () => {
    const [feedbackData, setFeedbackData] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchFeedback();
    }, []);

    const fetchFeedback = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/feedback/faculty');
            setFeedbackData(res.data);
            setLoading(false);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to fetch feedback');
            setLoading(false);
        }
    };

    if (loading) return <div className="flex justify-center p-12">Loading Feedback...</div>;

    return (
        <div className="max-w-7xl mx-auto pb-20">
            <div className="mb-12">
                <h1 className="text-4xl font-black text-gray-900 tracking-tight">Faculty Feedback</h1>
                <p className="text-gray-500 mt-2 font-medium">Aggregated anonymous feedback from students across your taught subjects.</p>
            </div>

            {feedbackData.length === 0 ? (
                <div className="text-center py-20 bg-white rounded-[40px] shadow-xl border border-gray-100">
                    <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6">
                        <FaCommentDots className="text-gray-300" size={32} />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900">No Feedback Available</h3>
                    <p className="text-gray-400 mt-2 max-w-sm mx-auto">Feedback reports will appear here once students start submitting their monthly evaluations.</p>
                </div>
            ) : (
                <div className="space-y-12">
                    {feedbackData.map((report, idx) => (
                        <div key={idx} className="bg-white rounded-[40px] shadow-2xl shadow-gray-200/50 overflow-hidden border border-gray-50">
                            {/* Header Section */}
                            <div className="bg-gradient-to-r from-gray-900 to-blue-900 p-8 md:p-10 text-white">
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                    <div>
                                        <div className="flex items-center gap-3 mb-4">
                                            <span className="px-4 py-1.5 bg-blue-500/20 backdrop-blur-md rounded-full text-[10px] font-black uppercase tracking-widest border border-blue-400/30">
                                                Session: March 2026
                                            </span>
                                            <span className="px-4 py-1.5 bg-white/10 backdrop-blur-md rounded-full text-[10px] font-black uppercase tracking-widest border border-white/10">
                                                {report.totalSubmissions} Submissions
                                            </span>
                                        </div>
                                        <h2 className="text-3xl md:text-4xl font-black">{report.subject}</h2>
                                        <div className="flex items-center gap-4 mt-3 text-blue-200 font-bold uppercase text-[10px] tracking-widest">
                                            <span className="flex items-center gap-2"><FaUsers /> {report.division}</span>
                                            <span className="w-1 h-1 rounded-full bg-white/30"></span>
                                            <span className="flex items-center gap-2"><FaBook /> Department Elective</span>
                                        </div>
                                    </div>
                                    <div className="bg-white/10 backdrop-blur-xl p-6 rounded-3xl border border-white/10 text-center min-w-[140px]">
                                        <p className="text-[10px] font-black uppercase tracking-widest opacity-60 mb-1">Overall Rating</p>
                                        <div className="text-4xl font-black flex items-center justify-center gap-2">
                                            {report.averages.overall}
                                            <FaStar className="text-yellow-400 text-2xl" />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2">
                                {/* Metrics Grid */}
                                <div className="p-8 md:p-10 border-r border-gray-50 bg-gray-50/30">
                                    <h3 className="text-lg font-black text-gray-900 mb-8 flex items-center gap-3">
                                        <FaChartBar className="text-blue-600" />
                                        Performance Metrics
                                    </h3>
                                    <div className="space-y-6">
                                        {[
                                            { label: 'Concept Clarity', val: report.averages.clarity },
                                            { label: 'Class Preparation', val: report.averages.preparation },
                                            { label: 'Student Participation', val: report.averages.participation },
                                            { label: 'Subject Support', val: report.averages.support },
                                            { label: 'Teaching Pace', val: report.averages.pace },
                                            { label: 'Responsiveness', val: report.averages.responsiveness },
                                            { label: 'Class Environment', val: report.averages.environment }
                                        ].map((metric, i) => (
                                            <div key={i} className="space-y-2">
                                                <div className="flex justify-between text-sm">
                                                    <span className="font-bold text-gray-700">{metric.label}</span>
                                                    <span className="font-black text-blue-600">{metric.val} / 5</span>
                                                </div>
                                                <div className="h-3 bg-gray-100 rounded-full overflow-hidden flex shadow-inner">
                                                    <div 
                                                        className={`h-full rounded-full transition-all duration-1000 ${
                                                            metric.val >= 4.5 ? 'bg-gradient-to-r from-emerald-400 to-emerald-600' :
                                                            metric.val >= 4.0 ? 'bg-gradient-to-r from-blue-400 to-blue-600' :
                                                            metric.val >= 3.0 ? 'bg-gradient-to-r from-yellow-400 to-yellow-600' :
                                                            'bg-gradient-to-r from-red-400 to-red-600'
                                                        }`}
                                                        style={{ width: `${(metric.val / 5) * 100}%` }}
                                                    ></div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Remarks Section */}
                                <div className="p-8 md:p-10 flex flex-col h-[600px]">
                                    <h3 className="text-lg font-black text-gray-900 mb-8 flex items-center gap-3">
                                        <FaCommentDots className="text-purple-600" />
                                        Anonymous Remarks
                                    </h3>
                                    <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                                        {report.remarks.length === 0 ? (
                                            <div className="h-full flex flex-col items-center justify-center opacity-40">
                                                <FaCommentDots size={40} className="mb-4" />
                                                <p className="font-bold uppercase text-[10px] tracking-widest">No remarks provided</p>
                                            </div>
                                        ) : (
                                            report.remarks.map((rem, ri) => (
                                                <div key={ri} className="p-5 bg-white border border-gray-100 rounded-2xl shadow-sm hover:border-purple-200 transition-colors">
                                                    <p className="text-gray-600 text-sm leading-relaxed italic mb-3">"{rem.text}"</p>
                                                    <div className="flex items-center gap-2 text-[10px] font-black text-gray-300 uppercase tracking-widest">
                                                        <FaCalendarAlt /> {new Date(rem.date).toLocaleDateString()}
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
