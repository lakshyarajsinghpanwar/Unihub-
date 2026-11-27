import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import API_BASE_URL from '../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import useAuth from '../hooks/useAuth';
import { useSocket } from './SocketContext';

const NotificationContext = createContext(null);

const API = `${API_BASE_URL}/api/notifications`;

export const NotificationProvider = ({ children }) => {
    const { user } = useAuth();
    const { socket } = useSocket() || {};
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const pollRef = useRef(null);

    const getHeaders = useCallback(() => {
        const token = localStorage.getItem('token');
        return { headers: { Authorization: `Bearer ${token}` } };
    }, []);

    // ─── Fetch full notification feed & compute unreadCount ─────────────────
    const fetchNotifications = useCallback(async () => {
        if (!user || !user.role) {
            setNotifications([]);
            setUnreadCount(0);
            return;
        }

        const role = user.role;
        setError(null);
        try {
            const res = await axios.get(`${API}/${role}`, getHeaders());
            const data = Array.isArray(res.data) ? res.data : [];
            setNotifications(data);
            setUnreadCount(data.filter(n => !n.isRead).length);
        } catch (err) {
            console.error('[NotificationContext] fetchNotifications failed:', err);
            setError('Failed to load notifications');
        } finally {
            setLoading(false);
        }
    }, [user, getHeaders]);

    // ─── Fetch unread count only (lightweight poll / background check) ─────
    const fetchUnreadCount = useCallback(async () => {
        if (!user) return;
        try {
            const res = await axios.get(`${API}/unread-count`, getHeaders());
            if (typeof res.data?.count === 'number') {
                setUnreadCount(res.data.count);
            }
        } catch {
            // Polling failures silent to preserve UX
        }
    }, [user, getHeaders]);

    // ─── Initial load & polling ───────────────────────────────────────────
    useEffect(() => {
        if (!user) {
            setNotifications([]);
            setUnreadCount(0);
            return;
        }

        setLoading(true);
        fetchNotifications();

        // Background poll every 45 seconds to keep Navbar bell synced
        pollRef.current = setInterval(fetchNotifications, 45000);
        return () => {
            if (pollRef.current) clearInterval(pollRef.current);
        };
    }, [user, fetchNotifications]);

    // ─── Real-time Socket.io listener ─────────────────────────────────────
    useEffect(() => {
        if (!socket) return;

        const handleIncomingNotification = (newNotif) => {
            // Invalidate and refetch authoritative state from backend
            fetchNotifications();
        };

        socket.on('new_notification', handleIncomingNotification);
        return () => {
            socket.off('new_notification', handleIncomingNotification);
        };
    }, [socket, fetchNotifications]);

    // ─── Mark as read (optimistic update across all consumers) ───────────
    const markAsRead = useCallback(async (id) => {
        // Optimistic update
        setNotifications(prev =>
            prev.map(n => n._id === id ? { ...n, isRead: true } : n)
        );
        setUnreadCount(prev => Math.max(0, prev - 1));

        try {
            await axios.put(`${API}/${id}/read`, {}, getHeaders());
        } catch (err) {
            toast.error('Failed to mark notification as read');
            fetchNotifications(); // Rollback on error
        }
    }, [getHeaders, fetchNotifications]);

    // ─── Mark as unread (optimistic update across all consumers) ─────────
    const markAsUnread = useCallback(async (id) => {
        // Optimistic update
        setNotifications(prev =>
            prev.map(n => n._id === id ? { ...n, isRead: false } : n)
        );
        setUnreadCount(prev => prev + 1);

        try {
            await axios.put(`${API}/${id}/unread`, {}, getHeaders());
        } catch (err) {
            toast.error('Failed to mark notification as unread');
            fetchNotifications(); // Rollback on error
        }
    }, [getHeaders, fetchNotifications]);

    // ─── Mark all as read (optimistic update across all consumers) ───────
    const markAllAsRead = useCallback(async () => {
        // Optimistic update
        setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
        setUnreadCount(0);

        try {
            await axios.put(`${API}/mark-all-read`, {}, getHeaders());
        } catch (err) {
            toast.error('Failed to mark all as read');
            fetchNotifications(); // Rollback on error
        }
    }, [getHeaders, fetchNotifications]);

    // ─── Dismiss / delete for this user ──────────────────────────────────
    const dismiss = useCallback(async (id) => {
        const removed = notifications.find(n => n._id === id);
        setNotifications(prev => prev.filter(n => n._id !== id));
        if (removed && !removed.isRead) {
            setUnreadCount(prev => Math.max(0, prev - 1));
        }

        try {
            await axios.put(`${API}/${id}/dismiss`, {}, getHeaders());
        } catch (err) {
            toast.error('Failed to delete notification');
            fetchNotifications(); // Rollback on error
        }
    }, [notifications, getHeaders, fetchNotifications]);

    // ─── Dismiss all / clear all for this user ───────────────────────────
    const dismissAll = useCallback(async () => {
        setNotifications([]);
        setUnreadCount(0);

        try {
            await axios.put(`${API}/dismiss-all`, {}, getHeaders());
        } catch (err) {
            toast.error('Failed to delete all notifications');
            fetchNotifications(); // Rollback on error
        }
    }, [getHeaders, fetchNotifications]);

    const value = {
        notifications,
        unreadCount,
        loading,
        error,
        refresh: fetchNotifications,
        fetchUnreadCount,
        markAsRead,
        markAsUnread,
        markAllAsRead,
        dismiss,
        dismissAll
    };

    return (
        <NotificationContext.Provider value={value}>
            {children}
        </NotificationContext.Provider>
    );
};

export const useNotificationsContext = () => {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error('useNotificationsContext must be used within a NotificationProvider');
    }
    return context;
};

export default NotificationContext;
