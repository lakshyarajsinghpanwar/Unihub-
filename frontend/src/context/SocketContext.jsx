import { createContext, useEffect, useState, useContext } from 'react';
import API_BASE_URL from '../config/api.js';
import io from 'socket.io-client';
import useAuth from '../hooks/useAuth';
import { toast } from 'react-toastify';

const SocketContext = createContext();

export const useSocket = () => {
    return useContext(SocketContext);
}

export const SocketProvider = ({ children }) => {
    const [socket, setSocket] = useState(null);
    const { user } = useAuth();

    useEffect(() => {
        if (user) {
            const newSocket = io(`${API_BASE_URL}`);
            setSocket(newSocket);

            newSocket.on('connect', () => {
                console.log('Connected to socket server');
                // Join room based on role or id
                if (user.role === 'student') newSocket.emit('join_room', 'student');
                if (user.role === 'faculty') newSocket.emit('join_room', 'faculty');
                if (user.role === 'admin') newSocket.emit('join_room', 'admin');
                newSocket.emit('join_room', user._id); // Personal room
            });

            // Global notification listener
            newSocket.on('new_complaint', (data) => {
                if (user.role === 'admin' || user.role === 'staff') {
                    toast.info(`New Complaint: ${data.category}`);
                }
            });

            // Complaint update listener
            newSocket.on(`complaint_update_${user._id}`, (data) => {
                toast.success(`Complaint Updated: ${data.status}`);
            });

            return () => newSocket.close();
        }
    }, [user]);

    return (
        <SocketContext.Provider value={{ socket }}>
            {children}
        </SocketContext.Provider>
    );
};

export default SocketContext;
