import { useState, useEffect } from 'react';
import axios from 'axios';
import { FaCommentDots, FaStar, FaChevronLeft, FaRegClock, FaCheckCircle } from 'react-icons/fa';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';

const StudentFeedback = () => {
    const [subjects, setSubjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedSubject, setSelectedSubject] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [ratings, setRatings] = useState({
        teachingQuality: { clarity: 5, preparation: 5, participation: 5 },
        subjectUnderstanding: { support: 5, pace: 5 },
        interaction: { responsiveness: 5, environment: 5 },
        overall: 5
    });
    const [remarks, setRemarks] = useState('');
    const { user } = useAuth();

    const questions = [
        { section: 'teachingQuality', key: 'clarity', text: 'The teacher explains concepts clearly.' },
        { section: 'teachingQuality', key: 'preparation', text: 'The teacher is well prepared for the class.' },
        { section: 'teachingQuality', key: 'participation', text: 'The teacher encourages student participation.' },
        { section: 'subjectUnderstanding', key: 'support', text: 'The teacher helps students understand difficult topics.' },
        { section: 'subjectUnderstanding', key: 'pace', text: 'The pace of teaching is appropriate.' },
        { section: 'interaction', key: 'responsiveness', text: 'The teacher responds to student questions.' },
        { section: 'interaction', key: 'environment', text: 'The teacher maintains a good classroom environment.' },
        { section: 'overall', key: null, text: 'Overall teaching effectiveness of the faculty.' }
    ];

    useEffect(() => {
        fetchEligibleSubjects();
    }, []);

    const fetchEligibleSubjects = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/feedback/eligible');
            setSubjects(res.data);
            setLoading(false);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to fetch subjects');
            setLoading(false);
        }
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
        try {
            await axios.post('http://localhost:5001/api/feedback/submit', {
                facultyId: selectedSubject.facultyId,
                subject: selectedSubject.subject,
                ratings,
                remarks
            });
            toast.success('Feedback submitted successfully!');
            setShowForm(false);
            fetchEligibleSubjects();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Submission failed');
        }
    };

    if (loading) return <div className="flex justify-center p-12">Loading...</div>;

    if (showForm) {
        return (
            <div className="max-w-4xl mx-auto">
                <button 
                    onClick={() => setShowForm(false)}
                    className="flex items-center text-gray-500 hover:text-blue-600 mb-6 transition-colors"
                >
                    <FaChevronLeft className="mr-2" /> Back to Subjects
                </button>

                <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-100">
                    <div className="bg-blue-600 p-8 text-white">
                        <h2 className="text-2xl font-black">{selectedSubject.subject}</h2>
                        <p className="opacity-90 mt-1 uppercase text-xs tracking-widest font-bold">Feedback for Prof. {selectedSubject.facultyName}</p>
                    </div>

                    <form onSubmit={handleSubmit} className="p-8 space-y-8">
                        {questions.map((q, idx) => {
                            const currentVal = q.key === null ? ratings.overall : ratings[q.section][q.key];
                            return (
                                <div key={idx} className="space-y-4">
                                    <div className="flex justify-between items-start">
                                        <p className="font-bold text-gray-800 leading-tight pr-4">
                                            <span className="text-blue-600 mr-2">{idx + 1}.</span>
                                            {q.text}
                                        </p>
                                        <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest ${
                                            currentVal >= 4 ? 'bg-green-100 text-green-700' : 
                                            currentVal >= 3 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'
                                        }`}>
                                            {currentVal === 5 ? 'Excellent' : currentVal === 4 ? 'Good' : currentVal === 3 ? 'Average' : currentVal === 2 ? 'Poor' : 'Very Poor'}
                                        </span>
                                    </div>
                                    <div className="flex gap-4">
                                        {[1, 2, 3, 4, 5].map(star => (
                                            <button
                                                key={star}
                                                type="button"
                                                onClick={() => handleRatingChange(q.section, q.key, star)}
                                                className={`flex-1 py-3 rounded-2xl border-2 transition-all flex flex-col items-center gap-1 ${
                                                    currentVal === star 
                                                    ? 'border-blue-600 bg-blue-50 text-blue-600 shadow-lg shadow-blue-200/50' 
                                                    : 'border-gray-100 bg-white text-gray-300 hover:border-gray-300'
                                                }`}
                                            >
                                                <FaStar size={20} />
                                                <span className="text-[10px] font-black">{star}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}

                        <div className="space-y-4">
                            <p className="font-bold text-gray-800">Additional Remarks (Optional)</p>
                            <textarea
                                value={remarks}
                                onChange={(e) => setRemarks(e.target.value)}
                                placeholder="Any specific comments about teaching methodology, materials, or general interaction..."
                                className="w-full p-4 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:border-blue-500 outline-none transition-all h-32 resize-none"
                            />
                        </div>

                        <button
                            type="submit"
                            className="w-full py-5 bg-blue-600 text-white font-black rounded-[24px] hover:bg-blue-700 transition-all shadow-xl shadow-blue-500/30 flex items-center justify-center gap-3 active:scale-[0.98]"
                        >
                            Submit Monthly Feedback
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-6xl mx-auto">
            <div className="flex justify-between items-end mb-10">
                <div>
                    <h1 className="text-4xl font-black text-gray-900 tracking-tight">Monthly Feedback</h1>
                    <p className="text-gray-500 mt-2 font-medium">Share your experience with the teaching staff for your current subjects.</p>
                </div>
                <div className="px-5 py-3 bg-blue-50 text-blue-700 rounded-2xl flex items-center gap-3 border border-blue-100">
                    <FaRegClock className="animate-pulse" />
                    <span className="text-sm font-black uppercase tracking-widest">March 2026 Cycle</span>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {subjects.map((item, idx) => (
                    <div 
                        key={idx} 
                        className={`group bg-white p-8 rounded-[32px] shadow-xl transition-all border border-gray-100 flex flex-col justify-between ${
                            item.isSubmitted ? 'opacity-75 grayscale-[0.5]' : 'hover:scale-[1.02] hover:shadow-2xl hover:shadow-blue-500/10'
                        }`}
                    >
                        <div>
                            <div className="flex justify-between items-start mb-6">
                                <div className={`p-4 rounded-3xl ${item.isSubmitted ? 'bg-gray-100 text-gray-400' : 'bg-blue-50 text-blue-600'}`}>
                                    <FaCommentDots size={28} />
                                </div>
                                {item.isSubmitted && (
                                    <span className="px-4 py-1.5 bg-green-100 text-green-700 text-[10px] font-black uppercase tracking-widest rounded-full flex items-center gap-2">
                                        <FaCheckCircle /> Submitted
                                    </span>
                                )}
                            </div>
                            <h3 className="text-2xl font-black text-gray-900 mb-2">{item.subject}</h3>
                            <p className="text-gray-400 font-bold uppercase text-[10px] tracking-widest flex items-center gap-2 mb-6">
                                <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                                Prof. {item.facultyName}
                            </p>
                        </div>

                        {item.isSubmitted ? (
                            <div className="p-4 bg-gray-50 rounded-2xl text-center border-2 border-dashed border-gray-200">
                                <p className="text-gray-400 text-xs font-medium">Feedback already submitted for this subject this month.</p>
                            </div>
                        ) : (
                            <button
                                onClick={() => {
                                    setSelectedSubject(item);
                                    setShowForm(true);
                                }}
                                className="w-full py-4 bg-gray-900 text-white rounded-[20px] font-black text-sm uppercase tracking-widest hover:bg-blue-600 transition-all active:scale-[0.98] shadow-lg shadow-gray-900/10"
                            >
                                Give Feedback
                            </button>
                        )}
                    </div>
                ))}
            </div>

            {subjects.length === 0 && (
                <div className="text-center py-20 bg-gray-50 rounded-[40px] border-2 border-dashed border-gray-200">
                    <p className="text-gray-400 font-bold">No eligible subjects found for feedback.</p>
                </div>
            )}
        </div>
    );
};

export default StudentFeedback;
