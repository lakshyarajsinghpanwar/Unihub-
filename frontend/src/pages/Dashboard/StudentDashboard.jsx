import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FaMapMarkedAlt, FaExclamationCircle, FaBookOpen, FaBell, FaCalendarAlt, FaClock, FaUserCheck, FaBus, FaClipboardList, FaAward, FaMoneyBillWave, FaCommentDots, FaBed, FaTrashAlt } from 'react-icons/fa';
import axios from 'axios';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';

const StudentDashboard = () => {
    const [notifications, setNotifications] = useState([]);
    const [recentNotes, setRecentNotes] = useState([]);
    const { user } = useAuth();

    useEffect(() => {
        const fetchNotifications = async () => {
            try {
                const res = await axios.get('http://localhost:5001/api/notifications/student');
                setNotifications(res.data);
            } catch (error) {
                console.error('Failed to fetch notifications', error);
            }
        };

        const fetchRecentNotes = async () => {
            try {
                const res = await axios.get('http://localhost:5001/api/academic/notes');
                setRecentNotes(res.data.slice(0, 3));
            } catch (error) {
                console.error('Failed to fetch notes', error);
            }
        };

        fetchNotifications();
        fetchRecentNotes();
    }, []);

    const handleDismissNotification = async (id) => {
        try {
            // Optimistic update
            setNotifications(prev => prev.filter(n => n._id !== id));
            
            await axios.put(`http://localhost:5001/api/notifications/${id}/dismiss`);
            toast.success('Notification dismissed');
        } catch (error) {
            console.error('Failed to dismiss notification', error);
            toast.error('Failed to dismiss notification');
            // Revert on error - re-fetch notifications
            const res = await axios.get('http://localhost:5001/api/notifications/student');
            setNotifications(res.data);
        }
    };

    return (
        <div>
            <h1 className="text-3xl font-bold mb-8">Student Dashboard</h1>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Link to="/student/academics" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-green-500">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-green-100 rounded-full text-green-600">
                            <FaBookOpen size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Academics</h3>
                            <p className="text-gray-500 text-sm">Notes and Syllabus</p>
                        </div>
                    </div>
                </Link>

                <Link to="/student/attendance" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-teal-500">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-teal-100 rounded-full text-teal-600">
                            <FaUserCheck size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Attendance</h3>
                            <p className="text-gray-500 text-sm">Track your presence</p>
                        </div>
                    </div>
                </Link>

                <Link to="/student/timetable" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-orange-500">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-orange-100 rounded-full text-orange-600">
                            <FaClock size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Time Table</h3>
                            <p className="text-gray-500 text-sm">Class schedules</p>
                        </div>
                    </div>
                </Link>

                <Link to="/student/map" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-blue-500">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-blue-100 rounded-full text-blue-600">
                            <FaMapMarkedAlt size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Campus Map</h3>
                            <p className="text-gray-500 text-sm">Navigate the university</p>
                        </div>
                    </div>
                </Link>

                <Link to="/student/calendar" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-purple-500">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-purple-100 rounded-full text-purple-600">
                            <FaCalendarAlt size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Academic Calendar</h3>
                            <p className="text-gray-500 text-sm">View important dates</p>
                        </div>
                    </div>
                </Link>

                <Link to="/student/exams" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-indigo-500">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-indigo-100 rounded-full text-indigo-600">
                            <FaClipboardList size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Exam Schedule</h3>
                            <p className="text-gray-500 text-sm">Upcoming assessments</p>
                        </div>
                    </div>
                </Link>

                <Link to="/student/results" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-pink-500">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-pink-100 rounded-full text-pink-600">
                            <FaAward size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Results</h3>
                            <p className="text-gray-500 text-sm">Grades and marksheets</p>
                        </div>
                    </div>
                </Link>

                <Link to="/student/fees" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-green-600">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-green-100 rounded-full text-green-700">
                            <FaMoneyBillWave size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Fees</h3>
                            <p className="text-gray-500 text-sm">Dues and payments</p>
                        </div>
                    </div>
                </Link>

                <Link to="/student/transport" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-yellow-500">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-yellow-100 rounded-full text-yellow-600">
                            <FaBus size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Transport</h3>
                            <p className="text-gray-500 text-sm">Bus routes & timing</p>
                        </div>
                    </div>
                </Link>

                {user?.isHostelite && (
                    <Link to="/student/hostel" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-cyan-500">
                        <div className="flex items-center space-x-4">
                            <div className="p-3 bg-cyan-100 rounded-full text-cyan-600">
                                <FaBed size={24} />
                            </div>
                            <div>
                                <h3 className="text-xl font-semibold">Hostel</h3>
                                <p className="text-gray-500 text-sm">Residency, mess &amp; leave</p>
                            </div>
                        </div>
                    </Link>
                )}

                <Link to="/student/library" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-slate-500">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-slate-100 rounded-full text-slate-600">
                            <FaBookOpen size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Library</h3>
                            <p className="text-gray-500 text-sm">Catalog, loans &amp; reservations</p>
                        </div>
                    </div>
                </Link>

                <Link to="/student/complaints" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-red-500">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-red-100 rounded-full text-red-600">
                            <FaExclamationCircle size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Complaints</h3>
                            <p className="text-gray-500 text-sm">Report issues & track status</p>
                        </div>
                    </div>
                </Link>

                <Link to="/student/coursework" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-blue-600">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-blue-100 rounded-full text-blue-700">
                            <FaClipboardList size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Assignments</h3>
                            <p className="text-gray-500 text-sm">Coursework & Results</p>
                        </div>
                    </div>
                </Link>

                <Link to="/student/feedback" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-blue-400">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-blue-100 rounded-full text-blue-500">
                            <FaCommentDots size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Feedback</h3>
                            <p className="text-gray-500 text-sm">Share your opinion</p>
                        </div>
                    </div>
                </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-12">
                {/* Academic Resources Card */}
                <div>
                    <h2 className="text-2xl font-black mb-6 flex items-center gap-2">
                        <FaBookOpen className="text-green-500" />
                        Academic Resources
                    </h2>
                    <div className="bg-white rounded-[32px] shadow-xl shadow-gray-200/50 overflow-hidden border border-gray-100 flex flex-col h-[400px]">
                        {recentNotes.length === 0 ? (
                            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                                <div className="p-4 bg-gray-50 text-gray-200 rounded-2xl mb-4">
                                    <FaBookOpen size={48} />
                                </div>
                                <h3 className="text-lg font-bold text-gray-400">No resources available</h3>
                                <p className="text-gray-400 text-sm mt-1">Check back later for class notes.</p>
                            </div>
                        ) : (
                            <div className="flex-1 divide-y divide-gray-50 overflow-y-auto">
                                {recentNotes.map(note => (
                                    <div key={note._id} className="p-6 hover:bg-gray-50 transition-colors group">
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <span className="px-2 py-0.5 bg-green-50 text-green-600 text-[10px] font-black uppercase tracking-widest rounded-md mb-2 inline-block">
                                                    {note.subject}
                                                </span>
                                                <h3 className="font-bold text-gray-900 group-hover:text-blue-600 transition-colors line-clamp-1">{note.title}</h3>
                                                <p className="text-gray-500 text-xs mt-1">By Prof. {note.faculty?.name || 'Faculty'}</p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                        <Link to="/student/academics" className="p-6 bg-gray-50 border-t border-gray-100 text-center font-black text-xs uppercase tracking-widest text-gray-500 hover:text-blue-600 transition-colors uppercase">
                            View All Materials
                        </Link>
                    </div>
                </div>

                {/* Notifications Card */}
                <div>
                    <h2 className="text-2xl font-black mb-6 flex items-center gap-2">
                        <FaBell className="text-yellow-500" />
                        Recent Notifications
                    </h2>
                    <div className="bg-white rounded-[32px] shadow-xl shadow-gray-200/50 overflow-hidden border border-gray-100 flex flex-col h-[400px]">
                        {notifications.length === 0 ? (
                            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                                <div className="p-4 bg-gray-50 text-gray-200 rounded-2xl mb-4">
                                    <FaBell size={48} />
                                </div>
                                <h3 className="text-lg font-bold text-gray-400">No new updates</h3>
                                <p className="text-gray-400 text-sm mt-1">Stay tuned for important announcements.</p>
                            </div>
                        ) : (
                            <div className="flex-1 divide-y divide-gray-50 overflow-y-auto">
                                {notifications.slice(0, 5).map(notification => (
                                    <div key={notification._id} className="p-6 relative group">
                                        <div className="flex items-start justify-between mb-1">
                                            <h3 className="font-bold text-gray-900 line-clamp-1 pr-8">{notification.title}</h3>
                                            <span className="text-[10px] text-gray-400 font-bold whitespace-nowrap ml-4">
                                                {new Date(notification.createdAt).toLocaleDateString()}
                                            </span>
                                        </div>
                                        <p className="text-gray-600 text-sm mb-3 line-clamp-2 leading-relaxed">{notification.message}</p>
                                        <div className="flex items-center justify-between">
                                            <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-widest ${notification.targetRole === 'all' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                                                }`}>
                                                {notification.targetRole === 'all' ? 'All' : 'Students'}
                                            </span>
                                            <button
                                                onClick={() => handleDismissNotification(notification._id)}
                                                className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                                                title="Dismiss"
                                            >
                                                <FaTrashAlt size={12} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                        <div className="p-6 bg-gray-50 border-t border-gray-100 text-center font-black text-xs uppercase tracking-widest text-gray-300 cursor-not-allowed">
                            Notification History
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StudentDashboard;
