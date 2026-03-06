import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FaChalkboardTeacher, FaUserCheck, FaBullhorn, FaBell, FaFileAlt, FaChartLine, FaCalendarAlt, FaClipboardCheck } from 'react-icons/fa';
import axios from 'axios';
import useAuth from '../../hooks/useAuth';
import { getFacultyFeatures } from '../../constants/facultyPositionFeatures';

const FacultyDashboard = () => {
    const { user } = useAuth();
    const [adminNotifications, setAdminNotifications] = useState([]);
    const [sentNotifications, setSentNotifications] = useState([]);

    const position = user?.facultyPosition || user?.staffPosition;
    const allowedFeatures = getFacultyFeatures(position);

    useEffect(() => {
        // ... (existing useEffect content)
    }, []);

    const getColorClasses = (color) => {
        switch (color) {
            case 'purple': return 'bg-purple-50 text-purple-600 group-hover:bg-purple-600';
            case 'blue': return 'bg-blue-50 text-blue-600 group-hover:bg-blue-600';
            case 'green': return 'bg-green-50 text-green-600 group-hover:bg-green-600';
            case 'orange': return 'bg-orange-50 text-orange-600 group-hover:bg-orange-600';
            case 'indigo': return 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600';
            case 'yellow': return 'bg-yellow-50 text-yellow-600 group-hover:bg-yellow-600';
            case 'emerald': return 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600';
            case 'cyan': return 'bg-cyan-50 text-cyan-600 group-hover:bg-cyan-600';
            case 'pink': return 'bg-pink-50 text-pink-600 group-hover:bg-pink-600';
            case 'teal': return 'bg-teal-50 text-teal-600 group-hover:bg-teal-600';
            case 'red': return 'bg-red-50 text-red-600 group-hover:bg-red-600';
            default: return 'bg-gray-50 text-gray-600 group-hover:bg-gray-600';
        }
    };

    const getBorderHoverClass = (color) => {
        switch (color) {
            case 'purple': return 'hover:border-purple-500';
            case 'blue': return 'hover:border-blue-500';
            case 'green': return 'hover:border-green-500';
            case 'orange': return 'hover:border-orange-500';
            case 'indigo': return 'hover:border-indigo-500';
            case 'yellow': return 'hover:border-yellow-500';
            case 'emerald': return 'hover:border-emerald-500';
            case 'cyan': return 'hover:border-cyan-500';
            case 'pink': return 'hover:border-pink-500';
            case 'teal': return 'hover:border-teal-500';
            case 'red': return 'hover:border-red-500';
            default: return 'hover:border-gray-500';
        }
    };

    return (
        <div className="max-w-7xl mx-auto py-10 px-4">
            <h1 className="text-3xl font-black text-gray-900 mb-2">Faculty Dashboard</h1>
            <p className="text-gray-500 font-bold text-sm uppercase tracking-widest mb-10">{position}</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
                {allowedFeatures.map((feature, index) => (
                    <Link
                        key={index}
                        to={feature.path}
                        className={`bg-white p-6 rounded-3xl shadow-xl shadow-gray-200/50 border border-gray-100 ${getBorderHoverClass(feature.color)} transition-all group`}
                    >
                        <div className="flex items-center space-x-4">
                            <div className={`p-4 rounded-2xl ${getColorClasses(feature.color)} group-hover:text-white transition-all`}>
                                {feature.icon}
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900 leading-tight">{feature.name}</h3>
                                <p className="text-gray-400 font-bold text-[10px] uppercase tracking-widest mt-1">{feature.description}</p>
                            </div>
                        </div>
                    </Link>
                ))}

                {allowedFeatures.length === 0 && (
                    <div className="col-span-full py-20 text-center bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200">
                        <p className="text-gray-400 font-bold uppercase tracking-widest">No assigned features for this position</p>
                    </div>
                )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Admin Notifications Card */}
                <div>
                    <h2 className="text-2xl font-black text-gray-900 mb-6 flex items-center gap-3">
                        <span className="w-10 h-10 bg-blue-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
                            <FaBell size={18} />
                        </span>
                        Admin Notifications
                    </h2>
                    <div className="bg-white rounded-[40px] shadow-2xl shadow-gray-200/50 border border-gray-100 overflow-hidden flex flex-col h-[500px]">
                        {adminNotifications.length === 0 ? (
                            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
                                <div className="w-20 h-20 bg-gray-50 text-gray-200 rounded-full flex items-center justify-center mb-6">
                                    <FaBell size={40} />
                                </div>
                                <h3 className="text-xl font-bold text-gray-900">No admin alerts</h3>
                                <p className="text-gray-500 font-medium mt-2 max-w-[200px]">Official messages from administration will appear here.</p>
                            </div>
                        ) : (
                            <div className="flex-1 overflow-y-auto p-6 space-y-4">
                                {adminNotifications.map(item => (
                                    <div key={item._id} className="p-5 bg-blue-50/30 rounded-3xl border border-transparent hover:border-blue-500/20 transition-all">
                                        <div className="flex justify-between items-start mb-2">
                                            <span className="px-2.5 py-1 bg-blue-100 text-blue-700 rounded-lg text-[9px] font-black uppercase tracking-widest">
                                                Admin Official
                                            </span>
                                            <span className="text-[10px] font-bold text-gray-400">
                                                {new Date(item.createdAt).toLocaleDateString()}
                                            </span>
                                        </div>
                                        <h4 className="font-black text-gray-900 uppercase tracking-tight text-sm mb-1">{item.title}</h4>
                                        <p className="text-gray-600 text-xs font-medium leading-relaxed line-clamp-3">{item.message}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                        <div className="p-8 bg-gray-50 border-t border-gray-100 text-center font-black text-xs uppercase tracking-[0.3em] text-gray-300">
                            Official Archive
                        </div>
                    </div>
                </div>

                {/* Recent Broadcasts Card - Only show if allowed */}
                {allowedFeatures.some(f => f.path === '/faculty/announcements') && (
                    <div>
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-2xl font-black text-gray-900 flex items-center gap-3">
                                <span className="w-10 h-10 bg-yellow-500 text-white rounded-xl flex items-center justify-center shadow-lg shadow-yellow-500/20">
                                    <FaBullhorn size={18} />
                                </span>
                                Recent Broadcasts
                            </h2>
                            <Link
                                to="/faculty/announcements"
                                className="px-4 py-2 bg-yellow-50 text-yellow-600 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-yellow-500 hover:text-white transition-all shadow-sm"
                            >
                                Manage All
                            </Link>
                        </div>
                        <div className="bg-white rounded-[40px] shadow-2xl shadow-gray-200/50 border border-gray-100 overflow-hidden flex flex-col h-[500px]">
                            {sentNotifications.length === 0 ? (
                                <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
                                    <div className="w-20 h-20 bg-gray-50 text-gray-200 rounded-full flex items-center justify-center mb-6">
                                        <FaBullhorn size={40} />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-900">No broadcasts</h3>
                                    <p className="text-gray-500 font-medium mt-2 max-w-[200px]">Keep your students informed with alerts.</p>
                                    <Link to="/faculty/announcements" className="mt-8 px-8 py-3 bg-yellow-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-yellow-600 transition-all shadow-lg shadow-yellow-500/20">
                                        New Broadcast
                                    </Link>
                                </div>
                            ) : (
                                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                                    {sentNotifications.slice(0, 10).map(item => (
                                        <div key={item._id} className="p-5 bg-gray-50/50 rounded-3xl border border-transparent hover:border-yellow-500/20 transition-all">
                                            <div className="flex justify-between items-start mb-2">
                                                <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${item.targetDivision ? 'bg-indigo-100 text-indigo-700' : 'bg-purple-100 text-purple-700'
                                                    }`}>
                                                    {item.targetDivision ? `Div: ${item.targetDivision}` : 'All Students'}
                                                </span>
                                                <span className="text-[10px] font-bold text-gray-400">
                                                    {new Date(item.createdAt).toLocaleDateString()}
                                                </span>
                                            </div>
                                            <h4 className="font-black text-gray-900 uppercase tracking-tight text-sm mb-1">{item.title}</h4>
                                            <p className="text-gray-600 text-xs font-medium leading-relaxed line-clamp-2">{item.message}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                            <Link to="/faculty/announcements" className="p-8 bg-gray-50 border-t border-gray-100 text-center font-black text-xs uppercase tracking-[0.3em] text-gray-300 hover:text-yellow-600 transition-colors">
                                Broadcast History
                            </Link>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default FacultyDashboard;
