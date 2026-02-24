import { useState, useEffect } from 'react';
import { FaBullhorn, FaPlus } from 'react-icons/fa';
import axios from 'axios';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';

const FacultyAnnouncements = () => {
    const { user } = useAuth();
    const [notifications, setNotifications] = useState([]);
    const [fetching, setFetching] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [sending, setSending] = useState(false);
    const [announcementData, setAnnouncementData] = useState({
        title: '', message: '', targetDivision: ''
    });

    useEffect(() => {
        fetchNotifications();
    }, []);

    const fetchNotifications = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/notifications/sent');
            setNotifications(res.data);
        } catch (error) {
            console.error('Failed to fetch notifications', error);
        } finally {
            setFetching(false);
        }
    };

    const handleSendAnnouncement = async (e) => {
        e.preventDefault();
        setSending(true);
        try {
            await axios.post('http://localhost:5001/api/notifications', {
                ...announcementData,
                targetRole: 'student',
                targetDivision: announcementData.targetDivision === 'all' ? undefined : announcementData.targetDivision
            });
            toast.success('Announcement broadcasted successfully');
            setShowModal(false);
            setAnnouncementData({ title: '', message: '', targetDivision: '' });
            fetchNotifications();
        } catch (error) {
            toast.error('Failed to send announcement');
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto py-10 px-4">
            <div className="flex justify-between items-center mb-10">
                <div>
                    <h1 className="text-4xl font-black text-gray-900">Announcements</h1>
                    <p className="text-gray-500 font-medium mt-1 uppercase tracking-widest text-xs">Manage your broadcasts to students</p>
                </div>
                <button
                    onClick={() => setShowModal(true)}
                    className="flex items-center gap-2 px-6 py-3 bg-yellow-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-yellow-600 transition-all shadow-lg shadow-yellow-500/20"
                >
                    <FaPlus size={14} /> New Broadcast
                </button>
            </div>

            {fetching ? (
                <div className="animate-pulse space-y-4">
                    {[1, 2, 3].map(i => <div key={i} className="h-24 bg-gray-50 rounded-3xl"></div>)}
                </div>
            ) : notifications.length === 0 ? (
                <div className="py-20 bg-gray-50 rounded-[40px] border-2 border-dashed border-gray-200 text-center">
                    <div className="p-6 bg-white text-gray-200 rounded-full inline-block mb-4">
                        <FaBullhorn size={48} />
                    </div>
                    <h3 className="text-xl font-bold text-gray-400">No broadcasts found</h3>
                    <button onClick={() => setShowModal(true)} className="mt-4 text-yellow-600 font-black text-xs uppercase tracking-widest hover:underline">Send your first alert</button>
                </div>
            ) : (
                <div className="space-y-4">
                    {notifications.map(item => (
                        <div key={item._id} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                            <div className="flex justify-between items-start mb-4">
                                <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${item.targetDivision ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
                                    {item.targetDivision ? `Division: ${item.targetDivision}` : 'All Students'}
                                </span>
                                <span className="text-[10px] font-bold text-gray-400">
                                    {new Date(item.createdAt).toLocaleDateString()}
                                </span>
                            </div>
                            <h3 className="text-lg font-black text-gray-900 mb-2 uppercase tracking-tight">{item.title}</h3>
                            <p className="text-gray-600 font-medium leading-relaxed">{item.message}</p>
                        </div>
                    ))}
                </div>
            )}

            {showModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-[40px] w-full max-w-lg p-10 shadow-2xl relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-2 bg-yellow-500"></div>
                        <div className="flex justify-between items-center mb-8">
                            <div>
                                <h2 className="text-2xl font-black text-gray-900 uppercase tracking-tight">New Broadcast</h2>
                                <p className="text-gray-400 text-xs font-bold uppercase tracking-widest mt-1">Send alert to your students</p>
                            </div>
                            <button onClick={() => setShowModal(false)} className="text-2xl text-gray-400 hover:text-gray-600">&times;</button>
                        </div>
                        <form onSubmit={handleSendAnnouncement} className="space-y-6">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Title</label>
                                <input
                                    type="text" required
                                    className="w-full px-6 py-4 bg-gray-50 border border-transparent rounded-2xl focus:bg-white focus:border-yellow-500 transition-all outline-none font-bold text-gray-800"
                                    placeholder="e.g. Exam Schedule"
                                    value={announcementData.title}
                                    onChange={(e) => setAnnouncementData({ ...announcementData, title: e.target.value })}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Target Audience</label>
                                <select
                                    required
                                    className="w-full px-6 py-4 bg-gray-50 border border-transparent rounded-2xl focus:bg-white focus:border-yellow-500 transition-all outline-none font-bold text-gray-800"
                                    value={announcementData.targetDivision}
                                    onChange={(e) => setAnnouncementData({ ...announcementData, targetDivision: e.target.value })}
                                >
                                    <option value="">Select Target</option>
                                    <option value="all">All My Students</option>
                                    {user?.divisions?.map(div => (
                                        <option key={div} value={div}>Division {div}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Message</label>
                                <textarea
                                    required
                                    className="w-full px-6 py-4 bg-gray-50 border border-transparent rounded-2xl focus:bg-white focus:border-yellow-500 transition-all outline-none font-bold text-gray-800 min-h-[120px]"
                                    placeholder="Enter message details..."
                                    value={announcementData.message}
                                    onChange={(e) => setAnnouncementData({ ...announcementData, message: e.target.value })}
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={sending}
                                className="w-full py-5 bg-yellow-500 text-white rounded-2xl font-black uppercase tracking-widest text-sm hover:bg-yellow-600 transition-all shadow-xl disabled:opacity-50"
                            >
                                {sending ? 'Broadcasting...' : 'Broadcast Announcement'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FacultyAnnouncements;
