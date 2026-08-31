import { Navigate, Outlet } from 'react-router-dom';
import useAuth from '../hooks/useAuth';

const ProtectedRoute = ({ allowedRoles, allowedPositions, allowedPermissions }) => {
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
        return <Navigate to="/" replace />;
    }

    // Permission-based check for admin sub-roles (e.g. Academic Admin)
    if (allowedPermissions && user.role === 'admin') {
        // Normal Admin (no adminRole or Super Admin) has unrestricted access to admin routes
        const isRestrictedSubRole = user.adminRole && user.adminRole !== 'Super Admin';
        if (isRestrictedSubRole) {
            const userPerms = user.permissions || [];
            const hasPermission = allowedPermissions.some(p => userPerms.includes(p));
            if (!hasPermission) {
                return <Navigate to="/admin" replace />;
            }
        }
    }

    return <Outlet />;
};

export default ProtectedRoute;
