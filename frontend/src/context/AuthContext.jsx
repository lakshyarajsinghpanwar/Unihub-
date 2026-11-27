import { createContext, useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../config/api.js';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import axios from 'axios';
import { toast } from 'react-toastify';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    const logout = useCallback((reason) => {
        localStorage.removeItem('token');
        localStorage.removeItem('sessionTimeoutMinutes');
        delete axios.defaults.headers.common['Authorization'];
        setUser(null);
        setLoading(false);
        if (reason) {
            toast.info(reason);
        }
        navigate('/login');
    }, [navigate]);

    const fetchUser = useCallback(async () => {
        try {
            const res = await axios.get(`${API_BASE_URL}/api/auth/me`);
            setUser(res.data);
        } catch {
            logout();
        } finally {
            setLoading(false);
        }
    }, [logout]);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (token) {
            try {
                const decoded = jwtDecode(token);
                // Check expiration
                if (decoded.exp * 1000 < Date.now()) {
                    logout('Session expired. Please log in again.');
                } else {
                    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
                    fetchUser();
                }
            } catch {
                logout();
            }
        } else {
            setLoading(false);
        }
    }, [fetchUser, logout]);

    // Inactivity / Idle session timeout enforcement
    useEffect(() => {
        if (!user) return;

        let lastActivity = Date.now();
        const updateActivity = () => {
            lastActivity = Date.now();
        };

        const activityEvents = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
        activityEvents.forEach(evt => window.addEventListener(evt, updateActivity, { passive: true }));

        const interval = setInterval(() => {
            const timeoutMins = Number(localStorage.getItem('sessionTimeoutMinutes')) || 60;
            const maxIdleMs = timeoutMins * 60 * 1000;
            if (Date.now() - lastActivity > maxIdleMs) {
                logout('Session expired due to inactivity. Please log in again.');
            }
        }, 15000);

        return () => {
            activityEvents.forEach(evt => window.removeEventListener(evt, updateActivity));
            clearInterval(interval);
        };
    }, [user, logout]);

    const login = async (email, password, role) => {
        try {
            const res = await axios.post(`${API_BASE_URL}/api/auth/login`, { email, password, role });
            const { token, sessionTimeoutMinutes, ...userData } = res.data;

            localStorage.setItem('token', token);
            if (sessionTimeoutMinutes) {
                localStorage.setItem('sessionTimeoutMinutes', String(sessionTimeoutMinutes));
            }
            axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
            setUser(userData);

            // Redirect based on role
            switch (userData.role) {
                case 'student': navigate('/student'); break;
                case 'faculty': navigate('/faculty'); break;
                case 'staff': navigate('/staff'); break;
                case 'admin': navigate('/admin'); break;
                default: navigate('/');
            }
            return { success: true };
        } catch (error) {
            console.error(error);
            return { success: false, error: error.response?.data?.message || 'Login failed' };
        }
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading }}>
            {!loading && children}
        </AuthContext.Provider>
    );
};

export default AuthContext;
