import { useState, useEffect } from 'react';
import axios from 'axios';
import { FaChartBar, FaUserTie, FaSearch, FaChevronRight, FaStar, FaBuilding } from 'react-icons/fa';
import { toast } from 'react-toastify';

const FeedbackAnalytics = () => {
    const [analytics, setAnalytics] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        fetchAnalytics();
    }, []);

    const fetchAnalytics = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/feedback/analytics');
            
            // Group by Faculty
            const facultyStats = {};
            res.data.forEach(fb => {
                const fId = fb.faculty._id;
                if (!facultyStats[fId]) {
                    facultyStats[fId] = {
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
                stats.sums.clarity += fb.ratings.teachingQuality.clarity;
                stats.sums.preparation += fb.ratings.teachingQuality.preparation;
                stats.sums.participation += fb.ratings.teachingQuality.participation;
                stats.sums.support += fb.ratings.subjectUnderstanding.support;
                stats.sums.pace += fb.ratings.subjectUnderstanding.pace;
                stats.sums.responsiveness += fb.ratings.interaction.responsiveness;
                stats.sums.environment += fb.ratings.interaction.environment;
                stats.sums.overall += fb.ratings.overall;
            });

            const processed = Object.values(facultyStats).map(f => ({
                ...f,
                overallAvg: (f.sums.overall / f.submissions).toFixed(1)
            })).sort((a, b) => b.overallAvg - a.overallAvg);

            setAnalytics(processed);
            setLoading(false);
        } catch (error) {
            toast.error('Failed to fetch analytics');
            setLoading(false);
        }
    };

    const filteredAnalytics = analytics.filter(f => 
        f.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        f.department.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (loading) return <div className="flex justify-center p-12">Loading Analytics...</div>;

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
                            {filteredAnalytics.map((fac, idx) => (
                                <tr key={idx} className="group hover:bg-blue-50/30 transition-colors">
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
                                        <span className="px-4 py-1.5 bg-gray-100 text-gray-600 rounded-full text-[10px] font-black uppercase tracking-widest line-clamp-1">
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
                                        <button className="p-3 bg-white border border-gray-100 text-gray-400 rounded-xl hover:text-blue-600 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-500/10 transition-all">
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
        </div>
    );
};

export default FeedbackAnalytics;
