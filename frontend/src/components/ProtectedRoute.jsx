import { Navigate, Outlet } from 'react-router-dom';
import useAuth from '../hooks/useAuth';

const ProtectedRoute = ({ allowedRoles, allowedPositions }) => {
    const { user, loading } = useAuth();

    if (loading) {
        return <div className="flex justify-center items-center h-screen">Loading...</div>;
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
        return <Navigate to="/" replace />;
    }

    const userPosition = user?.facultyPosition || user?.staffPosition;
    if (allowedPositions && !allowedPositions.includes(userPosition)) {
        return <Navigate to="/" replace />; // Or a specific dashboard
    }

    return <Outlet />;
};

export default ProtectedRoute;
