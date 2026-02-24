import { createContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import axios from 'axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (token) {
            try {
                const decoded = jwtDecode(token);
                // Check expiration
                if (decoded.exp * 1000 < Date.now()) {
                    logout();
                } else {
                    // Fetch latest user data or just use decoded if sufficient
                    // For now, let's trust the token or fetch 'me'
                    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
                    fetchUser();
                }
            } catch (error) {
                logout();
            }
        } else {
            setLoading(false);
        }
    }, []);

    const fetchUser = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/auth/me');
            setUser(res.data);
        } catch (err) {
            logout();
        } finally {
            setLoading(false);
        }
    }

    const login = async (email, password, role) => {
        try {
            const res = await axios.post('http://localhost:5001/api/auth/login', { email, password, role });
            const { token, ...userData } = res.data;

            localStorage.setItem('token', token);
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

    const logout = () => {
        localStorage.removeItem('token');
        delete axios.defaults.headers.common['Authorization'];
        setUser(null);
        setLoading(false);
        navigate('/login');
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading }}>
            {!loading && children}
        </AuthContext.Provider>
    );
};

export default AuthContext;
