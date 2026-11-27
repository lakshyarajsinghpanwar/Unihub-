import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { 
    FaCommentDots, FaStar, FaRegClock, FaCheckCircle, 
    FaTimes, FaUserTie, FaGraduationCap, FaPaperPlane 
} from 'react-icons/fa';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';

const StudentFeedback = () => {
    const [subjects, setSubjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedSubject, setSelectedSubject] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [ratings, setRatings] = useState({
        teachingQuality: { clarity: 5, preparation: 5, participation: 5 },
        subjectUnderstanding: { support: 5, pace: 5 },
        interaction: { responsiveness: 5, environment: 5 },
        overall: 5
    });
    const [remarks, setRemarks] = useState('');
    const { user } = useAuth();

    const questions = [
        { section: 'teachingQuality', key: 'clarity', label: 'Clarity of Concepts', text: 'Explains concepts clearly with real-world examples.' },
        { section: 'teachingQuality', key: 'preparation', label: 'Class Preparation', text: 'Well-prepared and organized for the class.' },
        { section: 'teachingQuality', key: 'participation', label: 'Student Engagement', text: 'Encourages questions and active participation.' },
        { section: 'subjectUnderstanding', key: 'support', label: 'Doubt Resolution', text: 'Provides timely support for difficult topics.' },
        { section: 'subjectUnderstanding', key: 'pace', label: 'Teaching Pace', text: 'Maintains an appropriate and comprehensible pace.' },
        { section: 'interaction', key: 'responsiveness', label: 'Responsiveness', text: 'Receptive and approachable inside and outside class.' },
        { section: 'interaction', key: 'environment', label: 'Classroom Conduct', text: 'Maintains a supportive, positive learning environment.' },
        { section: 'overall', key: null, label: 'Overall Effectiveness', text: 'Overall rating of the faculty member\'s course delivery.' }
    ];

    useEffect(() => {
        fetchEligibleSubjects();
    }, []);

    const fetchEligibleSubjects = async () => {
        try {
            const res = await axios.get(`${API_BASE_URL}/api/feedback/eligible`);
            setSubjects(res.data);
            setLoading(false);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to fetch eligible feedback subjects');
            setLoading(false);
        }
    };

    const handleOpenFeedback = (item) => {
        setSelectedSubject(item);
        setRatings({
            teachingQuality: { clarity: 5, preparation: 5, participation: 5 },
            subjectUnderstanding: { support: 5, pace: 5 },
            interaction: { responsiveness: 5, environment: 5 },
            overall: 5
        });
        setRemarks('');
        setShowModal(true);
    };

    const handleRatingChange = (section, key, val) => {
        if (key === null) {
            setRatings(prev => ({ ...prev, overall: val }));
        } else {
            setRatings(prev => ({
                ...prev,
                [section]: { ...prev[section], [key]: val }
            }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!selectedSubject) return;
        setSubmitting(true);
        try {
            await axios.post(`${API_BASE_URL}/api/feedback/submit`, {
                facultyId: selectedSubject.facultyId,
                subject: selectedSubject.subject,
                ratings,
                remarks
            });
            toast.success('Feedback submitted successfully!');
            setShowModal(false);
            fetchEligibleSubjects();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Submission failed');
        } finally {
            setSubmitting(false);
        }
    };

    const currentCycleString = new Date().toLocaleString('default', { month: 'long', year: 'numeric' }) + ' Cycle';

    const getScoreLabel = (score) => {
        switch (score) {
            case 5: return { text: 'Excellent', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
            case 4: return { text: 'Good', color: 'bg-blue-50 text-blue-700 border-blue-200' };
            case 3: return { text: 'Average', color: 'bg-amber-50 text-amber-700 border-amber-200' };
            case 2: return { text: 'Fair', color: 'bg-orange-50 text-orange-700 border-orange-200' };
            default: return { text: 'Poor', color: 'bg-rose-50 text-rose-700 border-rose-200' };
        }
    };

    const submittedCount = subjects.filter(s => s.isSubmitted).length;
    const pendingCount = subjects.filter(s => !s.isSubmitted).length;

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center py-24">
                <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                <p className="mt-4 text-xs font-bold text-gray-400 uppercase tracking-widest">Loading Feedback Portal...</p>
            </div>
        );
    }

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            {/* Header with Stats */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                <div>
                    <h1 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
                        <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                            <FaCommentDots size={20} />
                        </div>
                        Monthly Faculty Feedback
                    </h1>
                    <p className="text-gray-500 text-xs font-medium mt-1">
                        Provide confidential ratings and constructive feedback for each course faculty.
                    </p>
                </div>
                
                <div className="flex items-center gap-3">
                    <div className="px-3.5 py-1.5 bg-blue-50 text-blue-700 rounded-xl flex items-center gap-2 border border-blue-100 text-xs font-bold">
                        <FaRegClock className="text-blue-500" />
                        <span>{currentCycleString}</span>
                    </div>
                    <div className="px-3 py-1.5 bg-gray-50 text-gray-600 rounded-xl text-xs font-bold border border-gray-200/60">
                        <span className="text-blue-600 font-extrabold">{submittedCount}</span>
                        <span className="text-gray-400">/{subjects.length} Submitted</span>
                    </div>
                </div>
            </div>

            {/* Subjects Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {subjects.map((item, idx) => (
                    <div 
                        key={idx} 
                        className={`bg-white rounded-2xl p-5 border transition-all duration-200 flex flex-col justify-between ${
                            item.isSubmitted 
                                ? 'border-gray-200 bg-gray-50/40 opacity-80' 
                                : 'border-gray-100 shadow-sm hover:border-blue-300 hover:shadow-md'
                        }`}
                    >
                        <div>
                            {/* Card Top: Subject badge & status */}
                            <div className="flex items-center justify-between gap-2 mb-3">
                                <span className="px-2.5 py-1 bg-blue-50 text-blue-700 text-[10px] font-black uppercase tracking-wider rounded-lg border border-blue-100/80">
                                    Course
                                </span>
                                {item.isSubmitted ? (
                                    <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase tracking-wider rounded-lg border border-emerald-100 flex items-center gap-1">
                                        <FaCheckCircle size={10} /> Submitted
                                    </span>
                                ) : (
                                    <span className="px-2.5 py-1 bg-amber-50 text-amber-700 text-[10px] font-bold uppercase tracking-wider rounded-lg border border-amber-100">
                                        Pending
                                    </span>
                                )}
                            </div>

                            {/* Subject Title */}
                            <h3 className="text-base font-bold text-gray-900 leading-snug mb-1 line-clamp-2">
                                {item.subject}
                            </h3>

                            {/* Faculty Name */}
                            <div className="flex items-center gap-2 text-gray-500 text-xs font-medium mb-4">
                                <FaUserTie className="text-blue-500 flex-shrink-0" size={12} />
                                <span className="truncate">Prof. {item.facultyName}</span>
                            </div>
                        </div>

                        {/* Card Bottom CTA */}
                        <div className="pt-3 border-t border-gray-100/80 mt-2">
                            {item.isSubmitted ? (
                                <div className="py-2 text-center text-xs font-bold text-gray-400 bg-gray-100/60 rounded-xl">
                                    Completed for this cycle
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => handleOpenFeedback(item)}
                                    className="w-full py-2.5 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs shadow-md shadow-blue-500/15 hover:shadow-lg hover:shadow-blue-500/25 transition-all duration-200 flex items-center justify-center gap-2 active:scale-[0.98]"
                                >
                                    <FaCommentDots size={12} />
                                    <span>Give Feedback</span>
                                </button>
                            )}
                        </div>
                    </div>
                ))}

                {subjects.length === 0 && (
                    <div className="col-span-full text-center py-16 bg-white rounded-2xl border-2 border-dashed border-gray-200 p-8">
                        <FaGraduationCap size={36} className="text-gray-300 mx-auto mb-3" />
                        <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider">No Eligible Subjects</h3>
                        <p className="text-gray-400 text-xs mt-1">There are currently no course feedback cycles open for your enrolled subjects.</p>
                    </div>
                )}
            </div>

            {/* Feedback Modal */}
            {showModal && selectedSubject && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-gray-100 flex flex-col max-h-[90vh] overflow-hidden">
                        {/* Modal Header */}
                        <div className="px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex items-center justify-between">
                            <div>
                                <div className="text-[10px] uppercase font-black tracking-widest text-blue-200">
                                    {currentCycleString} Feedback
                                </div>
                                <h2 className="text-lg font-bold leading-tight">{selectedSubject.subject}</h2>
                                <p className="text-xs text-blue-100 mt-0.5">Faculty: Prof. {selectedSubject.facultyName}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
                            >
                                <FaTimes size={16} />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1 divide-y divide-gray-100">
                            <div className="pb-2">
                                <p className="text-xs font-semibold text-gray-500">
                                    Rate each metric from 1 (Poor) to 5 (Excellent). Your evaluation is recorded confidentially.
                                </p>
                            </div>

                            {questions.map((q, idx) => {
                                const currentVal = q.key === null ? ratings.overall : ratings[q.section][q.key];
                                const scoreInfo = getScoreLabel(currentVal);
                                return (
                                    <div key={idx} className="pt-4 first:pt-0">
                                        <div className="flex items-center justify-between mb-1.5 gap-2">
                                            <div>
                                                <span className="text-xs font-bold text-gray-900">{idx + 1}. {q.label}</span>
                                                <p className="text-[11px] text-gray-500 leading-tight">{q.text}</p>
                                            </div>
                                            <span className={`px-2 py-0.5 text-[10px] font-extrabold uppercase rounded-md border shrink-0 ${scoreInfo.color}`}>
                                                {scoreInfo.text} ({currentVal}/5)
                                            </span>
                                        </div>

                                        {/* 5-Star Row */}
                                        <div className="flex items-center gap-2 mt-2">
                                            {[1, 2, 3, 4, 5].map(star => {
                                                const isSelected = currentVal >= star;
                                                return (
                                                    <button
                                                        key={star}
                                                        type="button"
                                                        onClick={() => handleRatingChange(q.section, q.key, star)}
                                                        className={`flex-1 py-2 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                                                            currentVal === star
                                                                ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-sm ring-2 ring-blue-500/20'
                                                                : isSelected
                                                                ? 'border-blue-200 bg-blue-50/40 text-blue-600'
                                                                : 'border-gray-200 bg-gray-50/50 text-gray-400 hover:border-gray-300 hover:bg-white'
                                                        }`}
                                                    >
                                                        <FaStar size={12} className={isSelected ? 'text-amber-400' : 'text-gray-300'} />
                                                        <span>{star}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}

                            {/* Remarks */}
                            <div className="pt-4">
                                <label className="block text-xs font-bold text-gray-900 mb-1.5">
                                    Additional Remarks (Optional)
                                </label>
                                <textarea
                                    value={remarks}
                                    onChange={(e) => setRemarks(e.target.value)}
                                    placeholder="Share constructive feedback or specific suggestions..."
                                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 placeholder-gray-400 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all h-20 resize-none"
                                />
                            </div>

                            {/* Modal Footer */}
                            <div className="pt-4 flex items-center justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-500/20 transition-all flex items-center gap-2 active:scale-95 disabled:opacity-50"
                                >
                                    {submitting ? (
                                        <>
                                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                            <span>Submitting...</span>
                                        </>
                                    ) : (
                                        <>
                                            <FaPaperPlane size={11} />
                                            <span>Submit Feedback</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentFeedback;
