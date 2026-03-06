import { Link } from 'react-router-dom';
import { FaUserPlus, FaUsers, FaChartLine } from 'react-icons/fa';

const AdminDashboard = () => {
    return (
        <div>
            <h1 className="text-3xl font-bold mb-8">Admin Dashboard</h1>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Link to="/admin/users" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-indigo-500">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-indigo-100 rounded-full text-indigo-600">
                            <FaUsers size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Manage Users</h3>
                            <p className="text-gray-500 text-sm">View & edit all users</p>
                        </div>
                    </div>
                </Link>

                <Link to="/admin/register" className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow border-l-4 border-pink-500">
                    <div className="flex items-center space-x-4">
                        <div className="p-3 bg-pink-100 rounded-full text-pink-600">
                            <FaUserPlus size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold">Register User</h3>
                            <p className="text-gray-500 text-sm">Add new teaching/non-teaching staff</p>
                        </div>
                    </div>
                </Link>
            </div>
        </div>
    );
};

export default AdminDashboard;
