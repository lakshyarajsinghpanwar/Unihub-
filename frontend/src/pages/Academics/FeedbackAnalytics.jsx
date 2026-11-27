import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import {
    FaChartBar, FaUserTie, FaSearch, FaStar, FaBuilding, FaTimes,
    FaCommentDots, FaBook, FaUsers, FaSyncAlt, FaLayerGroup
} from 'react-icons/fa';
import { toast } from 'react-toastify';

const API = `${API_BASE_URL}/api/feedback`;

const RatingBar = ({ label, val }) => {
    const score = parseFloat(val) || 0;
    const pct = Math.min(100, (score / 5) * 100);
    const color =
        pct >= 90 ? 'bg-emerald-500' :
        pct >= 80 ? 'bg-blue-500' :
        pct >= 60 ? 'bg-amber-500' :
        'bg-rose-500';

    return (
        <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
                <span className="text-gray-600">{label}</span>
                <span className="font-bold text-gray-900 font-mono">{val} / 5</span>
            </div>
            <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${pct}%` }} />
            </div>
        </div>
    );
};

const FeedbackAnalytics = () => {
    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };

    const [analytics, setAnalytics] = useState([]);
    const [rawFeedbacks, setRawFeedbacks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    // Detail modal state
    const [detailFaculty, setDetailFaculty] = useState(null);
    const [detail, setDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);

    useEffect(() => {
        fetchAnalytics();
    }, []);

    const fetchAnalytics = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API}/analytics`, authConfig);
            setRawFeedbacks(Array.isArray(res.data) ? res.data : []);

            // Group by Faculty ID
            const facultyStats = {};
            (res.data || []).forEach(fb => {
                const fId = fb.faculty?._id;
                if (!fId) return;
                if (!facultyStats[fId]) {
                    facultyStats[fId] = {
                        _id: fId,
                        name: fb.faculty.name,
                        position: fb.faculty.facultyPosition || 'Faculty Member',
                        department: fb.faculty.department,
                        submissions: 0,
                        sums: {
                            clarity: 0, preparation: 0, participation: 0,
                            support: 0, pace: 0, responsiveness: 0,
                            environment: 0, overall: 0
                        }
                    };
                }
                const stats = facultyStats[fId];
                stats.submissions++;
                stats.sums.clarity        += fb.ratings?.teachingQuality?.clarity || 0;
                stats.sums.preparation    += fb.ratings?.teachingQuality?.preparation || 0;
                stats.sums.participation  += fb.ratings?.teachingQuality?.participation || 0;
                stats.sums.support        += fb.ratings?.subjectUnderstanding?.support || 0;
                stats.sums.pace           += fb.ratings?.subjectUnderstanding?.pace || 0;
                stats.sums.responsiveness += fb.ratings?.interaction?.responsiveness || 0;
                stats.sums.environment    += fb.ratings?.interaction?.environment || 0;
                stats.sums.overall        += fb.ratings?.overall || 0;
            });

            const processed = Object.values(facultyStats).map(f => ({
                ...f,
                overallAvg: (f.sums.overall / f.submissions).toFixed(1),
                clarityAvg: (f.sums.clarity / f.submissions).toFixed(1),
                prepAvg: (f.sums.preparation / f.submissions).toFixed(1),
                supportAvg: (f.sums.support / f.submissions).toFixed(1)
            })).sort((a, b) => b.overallAvg - a.overallAvg);

            setAnalytics(processed);
        } catch (error) {
            console.error('Feedback analytics error:', error);
            toast.error('Failed to load feedback analytics');
        } finally {
            setLoading(false);
        }
    };

    const openDetail = async (fac) => {
        setDetailFaculty(fac);
        setDetail(null);
        setDetailLoading(true);
        try {
            const res = await axios.get(`${API}/analytics/${fac._id}`, authConfig);
            setDetail(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load faculty feedback breakdown');
        } finally {
            setDetailLoading(false);
        }
    };

    const closeDetail = () => {
        setDetailFaculty(null);
        setDetail(null);
    };

    const filteredAnalytics = analytics.filter(f =>
        f.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (f.department || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (f.position || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    const totalSubmissionsCount = rawFeedbacks.length;
    const deptAvgOverall = analytics.length
        ? (analytics.reduce((s, a) => s + parseFloat(a.overallAvg), 0) / analytics.length).toFixed(1)
        : 0;

    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
            <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-400 font-bold text-xs uppercase tracking-wider animate-pulse">Analyzing Departmental Feedback...</p>
        </div>
    );

    return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl shadow-xs">
                        <FaChartBar />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-gray-900">Feedback Analytics</h1>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">
                            Comprehensive appraisal metrics and instructional quality evaluations across departmental faculty
                        </p>
                    </div>
                </div>

                <button
                    onClick={fetchAnalytics}
                    className="p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 transition-colors shadow-xs self-end sm:self-auto cursor-pointer"
                    title="Refresh Analytics"
                >
                    <FaSyncAlt size={12} />
                </button>
            </div>

            {/* Department Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">Evaluated Faculty</span>
                    <span className="text-2xl font-black text-gray-900 mt-1 block">{analytics.length} Members</span>
                    <p className="text-[11px] text-gray-400 mt-0.5">With active student ratings</p>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 block">Total Evaluations</span>
                    <span className="text-2xl font-black text-indigo-600 mt-1 block">{totalSubmissionsCount} Submissions</span>
                    <p className="text-[11px] text-gray-400 mt-0.5">Anonymous student appraisals</p>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 block">Average Department Score</span>
                    <div className="flex items-center gap-2 mt-1">
                        <span className="text-2xl font-black text-gray-900">{deptAvgOverall}</span>
                        <FaStar className="text-amber-400 text-lg" />
                        <span className="text-xs text-gray-400 font-bold">/ 5.0</span>
                    </div>
                    <p className="text-[11px] text-gray-400 mt-0.5">Aggregated rating across all metrics</p>
                </div>
            </div>

            {/* Search Bar */}
            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between gap-3">
                <div className="relative flex-1">
                    <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
                    <input
                        type="text"
                        placeholder="Filter by faculty name, designation, or department..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 placeholder:text-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    {searchTerm && (
                        <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                            <FaTimes size={12} />
                        </button>
                    )}
                </div>
                <span className="text-xs text-gray-400 font-bold shrink-0">
                    {filteredAnalytics.length} of {analytics.length} Faculty
                </span>
            </div>

            {/* Faculty Cards Grid */}
            {filteredAnalytics.length === 0 ? (
                <div className="bg-white rounded-3xl p-16 text-center border border-gray-100 shadow-sm">
                    <div className="w-14 h-14 bg-gray-50 text-gray-300 rounded-full flex items-center justify-center mx-auto mb-3 text-2xl">
                        <FaCommentDots />
                    </div>
                    <h3 className="text-base font-bold text-gray-800">
                        {analytics.length === 0 ? 'No Feedback Records in Department' : 'No Faculty Matching Your Filter'}
                    </h3>
                    <p className="text-xs text-gray-400 max-w-sm mx-auto mt-1">
                        {analytics.length === 0
                            ? 'Student evaluation submissions for your department will automatically appear here.'
                            : 'Try adjusting your search terms to inspect other faculty members.'}
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredAnalytics.map((fac) => (
                        <div key={fac._id} className="bg-white rounded-3xl border border-gray-100 shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between">
                            <div>
                                <div className="flex items-start justify-between gap-3 pb-3 border-b border-gray-100">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-sm shrink-0">
                                            {fac.name.charAt(0)}
                                        </div>
                                        <div>
                                            <h3 className="text-sm font-bold text-gray-900">{fac.name}</h3>
                                            <span className="text-[10px] text-gray-500 font-semibold">{fac.position}</span>
                                        </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <div className="flex items-center gap-1 font-black text-gray-900 text-sm">
                                            <span>{fac.overallAvg}</span>
                                            <FaStar className="text-amber-400 text-xs" />
                                        </div>
                                        <span className="text-[10px] text-gray-400 font-bold">{fac.submissions} reviews</span>
                                    </div>
                                </div>

                                <div className="py-4 space-y-2.5">
                                    <RatingBar label="Concept Clarity" val={fac.clarityAvg} />
                                    <RatingBar label="Class Preparation" val={fac.prepAvg} />
                                    <RatingBar label="Student Support" val={fac.supportAvg} />
                                </div>
                            </div>

                            <button
                                onClick={() => openDetail(fac)}
                                className="w-full mt-2 py-2 bg-gray-50 hover:bg-indigo-50 hover:text-indigo-600 text-gray-700 font-bold text-xs rounded-xl border border-gray-200 transition-colors cursor-pointer"
                            >
                                View Subject Breakdown
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {/* Drilldown Detail Modal */}
            {/* Drilldown Detail Modal - Light Professional University Dossier */}
            {detailFaculty && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                        {/* Light Professional Header */}
                        <div className="px-6 py-4 bg-white border-b border-gray-100 flex items-center justify-between shrink-0">
                            <div className="flex items-center gap-3.5">
                                <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 font-black text-lg border border-blue-100 flex items-center justify-center shrink-0">
                                    {detailFaculty.name.charAt(0)}
                                </div>
                                <div>
                                    <h2 className="text-base font-black text-gray-900">{detailFaculty.name}</h2>
                                    <p className="text-xs text-gray-500 font-medium mt-0.5 flex items-center gap-2">
                                        <span className="font-bold text-gray-700">{detailFaculty.position}</span>
                                        <span className="text-gray-300">•</span>
                                        <span className="text-blue-600 font-semibold">{detailFaculty.department}</span>
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={closeDetail}
                                className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                                aria-label="Close modal"
                            >
                                <FaTimes size={15} />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="p-6 overflow-y-auto space-y-6 flex-1">
                            {detailLoading ? (
                                <div className="py-16 text-center">
                                    <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                                    <p className="text-xs font-bold text-gray-400">Loading appraisal breakdown...</p>
                                </div>
                            ) : !detail ? (
                                <p className="text-xs text-gray-400 text-center py-8">No feedback records available for this instructor.</p>
                            ) : (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-2 gap-3 bg-gray-50 p-4 rounded-2xl border border-gray-100">
                                        <div>
                                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Total Submissions</span>
                                            <span className="text-xl font-black text-gray-900">{detail.totalSubmissions || 0}</span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Overall Aggregate</span>
                                            <div className="flex items-center gap-1.5 text-xl font-black text-gray-900">
                                                <span>{detail.overallAvg || '—'}</span>
                                                <FaStar className="text-amber-400 text-base" />
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <h4 className="text-xs font-black uppercase tracking-wider text-gray-400 mb-3">Courses Evaluated</h4>
                                        <div className="space-y-3">
                                            {(detail.bySubject || []).map((subj, si) => (
                                                <div key={si} className="p-4 bg-white rounded-2xl border border-gray-200 shadow-2xs">
                                                    <div className="flex items-center justify-between mb-2">
                                                        <div>
                                                            <h5 className="text-sm font-bold text-gray-900">{subj.subject}</h5>
                                                            <span className="text-[11px] text-gray-400 font-semibold">{subj.division ? `Division ${subj.division} • ` : ''}{subj.count} Reviews</span>
                                                        </div>
                                                        <div className="flex items-center gap-1 text-sm font-black text-gray-900">
                                                            <span>{subj.averages?.overall || '—'}</span>
                                                            <FaStar className="text-amber-400 text-xs" />
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-gray-100 text-xs">
                                                        <div className="flex justify-between">
                                                            <span className="text-gray-500">Clarity:</span>
                                                            <span className="font-bold text-gray-800">{subj.averages?.clarity || '—'}</span>
                                                        </div>
                                                        <div className="flex justify-between">
                                                            <span className="text-gray-500">Preparation:</span>
                                                            <span className="font-bold text-gray-800">{subj.averages?.preparation || '—'}</span>
                                                        </div>
                                                        <div className="flex justify-between">
                                                            <span className="text-gray-500">Pace:</span>
                                                            <span className="font-bold text-gray-800">{subj.averages?.pace || '—'}</span>
                                                        </div>
                                                        <div className="flex justify-between">
                                                            <span className="text-gray-500">Support:</span>
                                                            <span className="font-bold text-gray-800">{subj.averages?.support || '—'}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end shrink-0">
                            <button onClick={closeDetail} className="px-5 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 hover:bg-gray-100 transition-colors cursor-pointer">
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FeedbackAnalytics;
