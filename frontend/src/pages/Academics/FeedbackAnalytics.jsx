import { useState, useEffect } from 'react';
import axios from 'axios';
import { FaChartBar, FaUserTie, FaSearch, FaChevronRight, FaStar, FaBuilding, FaTimes, FaCommentDots, FaBook, FaUsers } from 'react-icons/fa';
import { toast } from 'react-toastify';

const API = 'http://localhost:5001/api/feedback';

const RatingBar = ({ label, val }) => {
    const pct = Math.min(100, ((parseFloat(val) || 0) / 5) * 100);
    const color =
        pct >= 90 ? 'bg-emerald-500' :
        pct >= 80 ? 'bg-blue-500' :
        pct >= 60 ? 'bg-yellow-500' :
        'bg-red-400';
    return (
        <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
                <span className="font-bold text-gray-700">{label}</span>
                <span className="font-black text-blue-600">{val} / 5</span>
            </div>
            <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden shadow-inner">
                <div className={`h-full rounded-full transition-all duration-700 ${color}`} style={{ width: `${pct}%` }} />
            </div>
        </div>
    );
};

const FeedbackAnalytics = () => {
    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };

    const [analytics, setAnalytics] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    // Detail modal state
    const [detailFaculty, setDetailFaculty] = useState(null); // { _id, name, position, department }
    const [detail, setDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState(null);

    useEffect(() => {
        fetchAnalytics();
    }, []);

    const fetchAnalytics = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API}/analytics`, authConfig);

            // Group by Faculty ID
            const facultyStats = {};
            res.data.forEach(fb => {
                const fId = fb.faculty?._id;
                if (!fId) return;
                if (!facultyStats[fId]) {
                    facultyStats[fId] = {
                        _id: fId,
                        name: fb.faculty.name,
                        position: fb.faculty.facultyPosition,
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
                stats.sums.clarity      += fb.ratings.teachingQuality.clarity;
                stats.sums.preparation  += fb.ratings.teachingQuality.preparation;
                stats.sums.participation+= fb.ratings.teachingQuality.participation;
                stats.sums.support      += fb.ratings.subjectUnderstanding.support;
                stats.sums.pace         += fb.ratings.subjectUnderstanding.pace;
                stats.sums.responsiveness += fb.ratings.interaction.responsiveness;
                stats.sums.environment  += fb.ratings.interaction.environment;
                stats.sums.overall      += fb.ratings.overall;
            });

            const processed = Object.values(facultyStats).map(f => ({
                ...f,
                overallAvg: (f.sums.overall / f.submissions).toFixed(1)
            })).sort((a, b) => b.overallAvg - a.overallAvg);

            setAnalytics(processed);
        } catch (error) {
            toast.error('Failed to fetch analytics');
        } finally {
            setLoading(false);
        }
    };

    const openDetail = async (fac) => {
        setDetailFaculty(fac);
        setDetail(null);
        setDetailError(null);
        setDetailLoading(true);
        try {
            const res = await axios.get(`${API}/analytics/${fac._id}`, authConfig);
            setDetail(res.data);
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to load faculty feedback detail.';
            setDetailError(msg);
            toast.error(msg);
        } finally {
            setDetailLoading(false);
        }
    };

    const closeDetail = () => {
        setDetailFaculty(null);
        setDetail(null);
        setDetailError(null);
    };

    const filteredAnalytics = analytics.filter(f =>
        f.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (f.department || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
            <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-400 font-bold text-sm uppercase tracking-wider animate-pulse">Loading Analytics...</p>
        </div>
    );

    return (
        <div className="max-w-7xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
                <div>
                    <h1 className="text-4xl font-black text-gray-900 tracking-tight">Feedback Analytics</h1>
                    <p className="text-gray-500 mt-2 font-medium">Monitoring faculty performance based on anonymous student feedback cycle: March 2026.</p>
                </div>
                <div className="relative w-full md:w-96">
                    <FaSearch className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by faculty name or department..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-12 pr-5 py-4 bg-white border border-gray-100 rounded-2xl shadow-sm focus:border-blue-500 outline-none transition-all font-medium"
                    />
                </div>
            </div>

            <div className="bg-white rounded-[40px] shadow-2xl shadow-gray-200/50 overflow-hidden border border-gray-100">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50/50 border-b border-gray-100">
                                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Faculty Member</th>
                                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Department</th>
                                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Total Submissions</th>
                                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Avg Rating</th>
                                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {filteredAnalytics.map((fac) => (
                                <tr key={fac._id} className="group hover:bg-blue-50/30 transition-colors">
                                    <td className="px-8 py-6">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center text-gray-500 shadow-inner group-hover:from-blue-100 group-hover:to-blue-200 group-hover:text-blue-600 transition-all">
                                                <FaUserTie size={20} />
                                            </div>
                                            <div>
                                                <p className="font-black text-gray-900 leading-tight">{fac.name}</p>
                                                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mt-0.5">{fac.position}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-8 py-6">
                                        <div className="flex items-center gap-2 text-gray-500 font-bold uppercase text-[10px] tracking-widest">
                                            <FaBuilding className="text-gray-300" />
                                            {fac.department}
                                        </div>
                                    </td>
                                    <td className="px-8 py-6">
                                        <span className="px-4 py-1.5 bg-gray-100 text-gray-600 rounded-full text-[10px] font-black uppercase tracking-widest">
                                            {fac.submissions} Students
                                        </span>
                                    </td>
                                    <td className="px-8 py-6">
                                        <div className="flex items-center gap-2">
                                            <span className={`text-xl font-black ${
                                                fac.overallAvg >= 4.5 ? 'text-emerald-500' :
                                                fac.overallAvg >= 4.0 ? 'text-blue-500' :
                                                fac.overallAvg >= 3.0 ? 'text-yellow-500' : 'text-red-500'
                                            }`}>
                                                {fac.overallAvg}
                                            </span>
                                            <FaStar size={14} className={
                                                fac.overallAvg >= 4.5 ? 'text-emerald-400' :
                                                fac.overallAvg >= 4.0 ? 'text-blue-400' :
                                                fac.overallAvg >= 3.0 ? 'text-yellow-400' : 'text-red-400'
                                            } />
                                        </div>
                                    </td>
                                    <td className="px-8 py-6 text-right">
                                        <button
                                            onClick={() => openDetail(fac)}
                                            className="p-3 bg-white border border-gray-100 text-gray-400 rounded-xl hover:text-blue-600 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-500/10 transition-all"
                                            title={`View detailed feedback for ${fac.name}`}
                                        >
                                            <FaChevronRight />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {filteredAnalytics.length === 0 && (
                    <div className="text-center py-20">
                        <p className="text-gray-300 font-black uppercase text-xs tracking-[0.2em]">No performance data matches your search</p>
                    </div>
                )}
            </div>

            {/* ── DETAIL MODAL ── */}
            {detailFaculty && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-gray-900/50 backdrop-blur-sm" onClick={closeDetail} />
                    <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto relative z-10">
                        {/* Modal Header */}
                        <div className="bg-gradient-to-r from-gray-900 to-blue-900 p-8 text-white rounded-t-[32px]">
                            <div className="flex justify-between items-start">
                                <div>
                                    <div className="flex items-center gap-3 mb-3">
                                        <span className="px-3 py-1 bg-white/20 rounded-full text-[10px] font-black uppercase tracking-widest">
                                            {detailFaculty.position}
                                        </span>
                                        <span className="text-blue-200 text-xs font-bold">{detailFaculty.department}</span>
                                    </div>
                                    <h2 className="text-2xl font-black">{detailFaculty.name}</h2>
                                    <p className="text-blue-200 text-sm mt-1 font-medium">Aggregated Anonymous Student Feedback</p>
                                </div>
                                <button
                                    onClick={closeDetail}
                                    className="w-9 h-9 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors"
                                >
                                    <FaTimes />
                                </button>
                            </div>
                        </div>

                        {/* Modal Body */}
                        <div className="p-8">
                            {detailLoading ? (
                                <div className="flex flex-col items-center justify-center py-16 gap-4">
                                    <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                                    <p className="text-gray-400 font-bold text-sm">Loading feedback data...</p>
                                </div>
                            ) : detailError ? (
                                <div className="text-center py-16">
                                    <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <FaChartBar className="text-red-300" size={24} />
                                    </div>
                                    <p className="text-red-400 font-bold">{detailError}</p>
                                </div>
                            ) : detail && detail.totalSubmissions === 0 ? (
                                <div className="text-center py-16">
                                    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <FaCommentDots className="text-gray-300" size={24} />
                                    </div>
                                    <h3 className="font-black text-gray-900 text-lg mb-2">No Feedback Yet</h3>
                                    <p className="text-gray-400 text-sm">No student feedback has been submitted for this faculty member.</p>
                                </div>
                            ) : detail ? (
                                <div className="space-y-6">
                                    {/* Summary bar */}
                                    <div className="grid grid-cols-2 gap-4 mb-2">
                                        <div className="bg-blue-50 border border-blue-100 rounded-2xl p-5 text-center">
                                            <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-2">Total Submissions</p>
                                            <p className="text-3xl font-black text-blue-700">{detail.totalSubmissions}</p>
                                        </div>
                                        <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-5 text-center">
                                            <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mb-2">Overall Average</p>
                                            <div className="flex items-center justify-center gap-2">
                                                <p className="text-3xl font-black text-emerald-700">{detail.overallAvg}</p>
                                                <FaStar className="text-emerald-400 text-xl" />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Per-subject breakdown */}
                                    {detail.bySubject.map((sub, idx) => (
                                        <div key={idx} className="bg-gray-50 rounded-2xl border border-gray-100 overflow-hidden">
                                            {/* Subject header */}
                                            <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between">
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <FaBook className="text-blue-500 text-sm" />
                                                        <span className="font-black text-gray-900">{sub.subject}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 mt-1 text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                                                        <FaUsers />
                                                        <span>Division {sub.division}</span>
                                                        <span className="w-1 h-1 rounded-full bg-gray-300 inline-block" />
                                                        <span>{sub.totalSubmissions} submission{sub.totalSubmissions !== 1 ? 's' : ''}</span>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <span className={`text-2xl font-black ${
                                                        sub.averages.overall >= 4.5 ? 'text-emerald-600' :
                                                        sub.averages.overall >= 4.0 ? 'text-blue-600' :
                                                        sub.averages.overall >= 3.0 ? 'text-yellow-600' : 'text-red-500'
                                                    }`}>{sub.averages.overall}</span>
                                                    <FaStar className="text-yellow-400" />
                                                </div>
                                            </div>

                                            {/* Metrics */}
                                            <div className="p-6 space-y-4">
                                                <RatingBar label="Concept Clarity"      val={sub.averages.clarity} />
                                                <RatingBar label="Class Preparation"    val={sub.averages.preparation} />
                                                <RatingBar label="Student Participation" val={sub.averages.participation} />
                                                <RatingBar label="Subject Support"      val={sub.averages.support} />
                                                <RatingBar label="Teaching Pace"        val={sub.averages.pace} />
                                                <RatingBar label="Responsiveness"       val={sub.averages.responsiveness} />
                                                <RatingBar label="Class Environment"    val={sub.averages.environment} />
                                            </div>

                                            {/* Anonymous remarks */}
                                            {sub.remarks.length > 0 && (
                                                <div className="px-6 pb-6">
                                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                                                        <FaCommentDots /> Anonymous Remarks ({sub.remarks.length})
                                                    </p>
                                                    <div className="space-y-2 max-h-40 overflow-y-auto">
                                                        {sub.remarks.map((r, ri) => (
                                                            <div key={ri} className="bg-white border border-gray-100 rounded-xl px-4 py-3">
                                                                <p className="text-gray-600 text-sm italic">"{r.text}"</p>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ) : null}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FeedbackAnalytics;
