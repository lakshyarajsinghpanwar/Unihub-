import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaBullhorn, FaTimes, FaCheck } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { NOTIFY_API, formatDate } from './ExamShared';

const ExamNotices = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);

    const load = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${NOTIFY_API}/sent`, config);
            setNotifications(res.data);
        } catch (err) {
            toast.error('Failed to load notices');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const dismiss = async (id) => {
        try {
            await axios.put(`${NOTIFY_API}/${id}/dismiss`, {}, config);
            setNotifications(prev => prev.filter(n => n._id !== id));
        } catch (err) { /* ignore */ }
    };

    return (
        <div className="p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Exam Notifications & Notices</h1>
                    <p className="text-sm text-gray-500">Broadcasts raised by examination workflows for {user?.name || ''}</p>
                </div>
                <span className="text-xs font-semibold text-gray-500 bg-gray-100 border rounded-full px-3 py-1.5">{notifications.length} sent</span>
            </div>

            {loading ? (
                <div className="flex justify-center py-16"><p className="text-sm text-gray-500">Loading notices…</p></div>
            ) : notifications.length === 0 ? (
                <div className="bg-white border rounded-xl p-10 text-center text-gray-500 text-sm">
                    No notifications yet. Publish timetables, hall seating and results to broadcast updates to students and faculty.
                </div>
            ) : (
                <div className="space-y-3">
                    {notifications.map(n => (
                        <div key={n._id} className="bg-white border rounded-xl p-4 flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                                <div className="text-xl text-indigo-600 mt-0.5"><FaBullhorn /></div>
                                <div>
                                    <p className="font-bold text-gray-800 text-sm">{n.title}</p>
                                    <p className="text-sm text-gray-600">{n.message}</p>
                                    <p className="text-xs text-gray-400 mt-1">
                                        Target: {n.targetRole || 'all'}
                                        {n.targetDepartment ? ` · ${n.targetDepartment}` : ''}
                                        {n.targetDivision ? ` · ${n.targetDivision}` : ''} · {formatDate(n.createdAt)}
                                    </p>
                                </div>
                            </div>
                            {n.dismissedBy?.includes(user?._id) ? (
                                <FaCheck className="text-emerald-500 mt-1" title="Dismissed" />
                            ) : (
                                <button onClick={() => dismiss(n._id)} className="text-gray-300 hover:text-red-500 mt-1"><FaTimes /></button>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default ExamNotices;