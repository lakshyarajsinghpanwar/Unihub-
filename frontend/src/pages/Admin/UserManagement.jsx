import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import {
    FaTrash, FaEdit, FaEye, FaPlus, FaUsers,
    FaUserGraduate, FaChalkboardTeacher, FaUserTie,
    FaUserShield, FaSearch, FaTimes, FaPhone,
    FaEnvelope, FaMapMarkerAlt, FaCalendarAlt, FaIdCard
} from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { subjectsByDepartment, generateDivisions } from '../../constants/academicData';

const UserManagement = () => {
    const navigate = useNavigate();
    const [users, setUsers] = useState([]);
    const [filteredUsers, setFilteredUsers] = useState([]);
    const [selectedRole, setSelectedRole] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);

    // Modals state
    const [viewingUser, setViewingUser] = useState(null);
    const [editingUser, setEditingUser] = useState(null);
    const [editFormData, setEditFormData] = useState({});

    useEffect(() => {
        fetchUsers();
    }, []);

    useEffect(() => {
        let result = users;

        // Filter by role
        if (selectedRole !== 'all') {
            result = result.filter(user => user.role === selectedRole);
        }

        // Search by name, email, or enrollment
        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            result = result.filter(user =>
                user.name?.toLowerCase().includes(query) ||
                user.email?.toLowerCase().includes(query) ||
                user.enrollmentNo?.toLowerCase().includes(query)
            );
        }

        setFilteredUsers(result);
    }, [selectedRole, searchQuery, users]);

    const fetchUsers = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/users');
            setUsers(res.data);
            setFilteredUsers(res.data);
        } catch (error) {
            toast.error('Failed to fetch users');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (user) => {
        if (window.confirm(`Are you sure you want to delete ${user.name}? This action cannot be undone.`)) {
            try {
                await axios.delete(`http://localhost:5001/api/users/${user._id}`);
                setUsers(users.filter(u => u._id !== user._id));
                toast.success('User removed successfully');
            } catch (error) {
                toast.error('Failed to delete user');
            }
        }
    };

    const handleEdit = (user) => {
        setEditingUser(user);
        setEditFormData({ ...user });
    };

    const handleUpdate = async (e) => {
        e.preventDefault();
        try {
            const res = await axios.put(`http://localhost:5001/api/users/${editingUser._id}`, editFormData);
            setUsers(users.map(user => user._id === editingUser._id ? res.data : user));
            setEditingUser(null);
            toast.success('User updated successfully');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update user');
        }
    };

    const getRoleIcon = (role) => {
        switch (role) {
            case 'admin': return <FaUserShield />;
            case 'student': return <FaUserGraduate />;
            case 'faculty': return <FaChalkboardTeacher />;
            case 'staff': return <FaUserTie />;
            default: return <FaUsers />;
        }
    };

    const roleColors = {
        admin: 'bg-purple-100 text-purple-700',
        student: 'bg-blue-100 text-blue-700',
        faculty: 'bg-green-100 text-green-700',
        staff: 'bg-yellow-100 text-yellow-700'
    };

    const departments = [
        { name: 'Computer Science & Engineering', code: 'CSE' },
        { name: 'Artificial Intelligence & Data Science', code: 'AIDS' },
        { name: 'Machine Learning', code: 'ML' },
        { name: 'Data Science', code: 'DS' },
        { name: 'Information Technology', code: 'IT' },
        { name: 'Electronics & Communication Engineering', code: 'ECE' },
        { name: 'Mechanical Engineering', code: 'ME' },
        { name: 'Civil Engineering', code: 'CE' }
    ];

    const facultyPositions = ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Visiting Faculty'];
    const courses = ['B.Tech', 'M.Tech', 'BCA', 'MCA', 'B.Sc', 'M.Sc', 'Diploma'];
    const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
    const staffTypes = ['Administrative', 'Technical', 'Support', 'Maintenance', 'Security', 'Other'];

    if (loading) return <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div></div>;

    return (
        <div className="pb-10">
            <ToastContainer />

            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-800">User Management</h1>
                    <p className="text-gray-500">Manage all university members and their profiles</p>
                </div>
                <button
                    onClick={() => navigate('/admin/register')}
                    className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-xl hover:bg-blue-700 shadow-lg transition-all transform hover:-translate-y-1"
                >
                    <FaPlus /> <span>Add New Member</span>
                </button>
            </div>

            {/* Quick Stats & Role Filter */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
                {[
                    { id: 'all', label: 'All Members', icon: FaUsers, count: users.length, color: 'from-gray-500 to-gray-700' },
                    { id: 'student', label: 'Students', icon: FaUserGraduate, count: users.filter(u => u.role === 'student').length, color: 'from-blue-500 to-blue-700' },
                    { id: 'faculty', label: 'Teaching Staff', icon: FaChalkboardTeacher, count: users.filter(u => u.role === 'faculty').length, color: 'from-green-500 to-green-700' },
                    { id: 'staff', label: 'Non-Teaching Staff', icon: FaUserTie, count: users.filter(u => u.role === 'staff').length, color: 'from-yellow-500 to-yellow-700' },
                    { id: 'admin', label: 'Admins', icon: FaUserShield, count: users.filter(u => u.role === 'admin').length, color: 'from-purple-500 to-purple-700' }
                ].map((item) => (
                    <div
                        key={item.id}
                        onClick={() => setSelectedRole(item.id)}
                        className={`cursor-pointer rounded-2xl p-4 shadow-md transition-all ${selectedRole === item.id
                            ? 'bg-gradient-to-br ' + item.color + ' text-white scale-105 shadow-xl'
                            : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-100'
                            }`}
                    >
                        <div className="flex justify-between items-start mb-2">
                            <item.icon size={20} className={selectedRole === item.id ? 'text-white' : 'text-gray-400'} />
                            <span className="font-bold text-2xl">{item.count}</span>
                        </div>
                        <p className="text-sm font-semibold truncate">{item.label}</p>
                    </div>
                ))}
            </div>

            {/* Search Bar */}
            <div className="relative mb-8">
                <FaSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                    type="text"
                    placeholder="Search by name, email, enrollment number..."
                    className="w-full pl-12 pr-4 py-4 bg-white border border-gray-100 rounded-2xl shadow-sm focus:ring-2 focus:ring-primary focus:border-transparent"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            {/* User Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredUsers.length === 0 ? (
                    <div className="col-span-full py-20 text-center">
                        <div className="text-gray-300 mb-4"><FaUsers size={64} className="mx-auto" /></div>
                        <p className="text-gray-500 text-lg">No users found matching your criteria</p>
                    </div>
                ) : (
                    filteredUsers.map((user) => (
                        <div key={user._id} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-xl transition-all duration-300 group">
                            <div className="flex justify-between items-start mb-4">
                                <div className="w-16 h-16 rounded-2xl bg-gray-50 flex items-center justify-center border border-gray-100 mb-4 text-primary group-hover:bg-primary group-hover:text-white transition-colors overflow-hidden">
                                    {user.profilePicture ? (
                                        <img src={user.profilePicture} alt={user.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <span className="text-2xl font-bold">{user.name.charAt(0)}</span>
                                    )}
                                </div>
                                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${roleColors[user.role]}`}>
                                    {user.role === 'faculty' ? 'Teaching Staff' : user.role === 'staff' ? 'Non-Teaching Staff' : user.role}
                                </span>
                            </div>

                            <h3 className="text-xl font-bold text-gray-800 mb-1">{user.name}</h3>
                            <div className="space-y-2 mb-6">
                                <p className="text-gray-500 text-sm flex items-center gap-2">
                                    <FaEnvelope className="text-gray-400" /> {user.email}
                                </p>
                                {user.role === 'student' && user.enrollmentNo && (
                                    <p className="text-gray-500 text-sm flex items-center gap-2">
                                        <FaIdCard className="text-gray-400" /> {user.enrollmentNo}
                                    </p>
                                )}
                                <p className="text-gray-500 text-sm flex items-center gap-2">
                                    <FaChalkboardTeacher className="text-gray-400" />
                                    {user.facultyPosition || user.staffPosition || user.department || 'General Member'}
                                </p>
                            </div>

                            <div className="flex items-center gap-3 pt-5 mt-auto border-t border-gray-100">
                                <button
                                    onClick={() => setViewingUser(user)}
                                    className="flex-1 flex justify-center items-center gap-2 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-2xl hover:from-blue-700 hover:to-blue-800 transition-all duration-500 font-bold text-sm shadow-[0_10px_20px_-10px_rgba(37,99,235,0.4)] hover:shadow-[0_15px_25px_-10px_rgba(37,99,235,0.5)] active:scale-[0.98]"
                                >
                                    <FaEye className="text-blue-100" /> View Profile
                                </button>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => handleEdit(user)}
                                        className="p-3 bg-gray-50 text-gray-600 rounded-2xl hover:bg-green-50 hover:text-green-600 border border-gray-100 transition-all duration-300 active:scale-95 group"
                                        title="Edit Member"
                                    >
                                        <FaEdit size={18} className="group-hover:rotate-12 transition-transform" />
                                    </button>
                                    <button
                                        onClick={() => handleDelete(user)}
                                        className="p-3 bg-gray-50 text-gray-500 rounded-2xl hover:bg-red-50 hover:text-red-600 border border-gray-100 transition-all duration-300 active:scale-95 group"
                                        title="Delete Member"
                                    >
                                        <FaTrash size={16} className="group-hover:scale-110 transition-transform" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* View User Modal */}
            {viewingUser && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl shadow-2xl p-0 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
                        <div className="sticky top-0 bg-white p-6 border-b flex justify-between items-center z-10">
                            <h2 className="text-2xl font-bold flex items-center gap-3">
                                <span className={`p-3 rounded-2xl ${roleColors[viewingUser.role]}`}>{getRoleIcon(viewingUser.role)}</span>
                                {viewingUser.name}'s Profile
                            </h2>
                            <button onClick={() => setViewingUser(null)} className="p-2 hover:bg-gray-100 rounded-full text-gray-500">
                                <FaTimes size={24} />
                            </button>
                        </div>

                        <div className="p-8 space-y-10">
                            <Section title="Basic Information">
                                <InfoItem label="Full Name" value={viewingUser.name} icon={<FaUsers size={16} />} />
                                <InfoItem label="University Email" value={viewingUser.email} icon={<FaEnvelope size={14} />} />
                                <InfoItem label="Personal Email" value={viewingUser.personalEmail} icon={<FaEnvelope size={14} />} />
                                <InfoItem label="Phone Number" value={viewingUser.phoneNumber} icon={<FaPhone size={14} />} />
                                <InfoItem label="Date of Birth" value={viewingUser.dob ? new Date(viewingUser.dob).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null} icon={<FaCalendarAlt size={14} />} />
                                <InfoItem label="Gender" value={viewingUser.gender} />
                                <InfoItem label="Blood Group" value={viewingUser.bloodGroup} />
                            </Section>

                            <Section title="Address Details">
                                <InfoItem label="Current Address" value={viewingUser.currentAddress} icon={<FaMapMarkerAlt size={14} />} fullWidth />
                                <InfoItem label="Permanent Address" value={viewingUser.permanentAddress} icon={<FaMapMarkerAlt size={14} />} fullWidth />
                                <div className="grid grid-cols-3 gap-4 lg:col-span-3">
                                    <InfoItem label="City" value={viewingUser.city} />
                                    <InfoItem label="State" value={viewingUser.state} />
                                    <InfoItem label="Pincode" value={viewingUser.pincode} />
                                </div>
                            </Section>

                            {viewingUser.role === 'student' && (
                                <>
                                    <Section title="Academic Information">
                                        <InfoItem label="Enrollment Number" value={viewingUser.enrollmentNo} icon={<FaIdCard size={14} />} />
                                        <InfoItem label="Course" value={viewingUser.course} />
                                        <InfoItem label="Department" value={viewingUser.department} />
                                        <InfoItem label="Year" value={viewingUser.year ? `${viewingUser.year}${['st', 'nd', 'rd', 'th'][viewingUser.year - 1] || 'th'} Year` : null} />
                                        <InfoItem label="Semester" value={viewingUser.semester ? `Semester ${viewingUser.semester}` : null} />
                                        <InfoItem label="Division" value={viewingUser.division} />
                                    </Section>
                                    <Section title="Family & Emergency">
                                        <InfoItem label="Father's Name" value={viewingUser.fatherName} icon={<FaUsers size={14} />} />
                                        <InfoItem label="Mother's Name" value={viewingUser.motherName} icon={<FaUsers size={14} />} />
                                        <InfoItem label="Parent Phone" value={viewingUser.parentPhoneNumber} icon={<FaPhone size={14} />} />
                                        <InfoItem label="Emergency Contact" value={viewingUser.emergencyContact} icon={<FaPhone size={14} />} />
                                    </Section>
                                    <Section title="Hostel Details">
                                        <InfoItem label="Is Hostelite?" value={viewingUser.isHostelite ? 'Yes, Staying in Hostel' : 'No, Day Scholar'} />
                                        {viewingUser.isHostelite && (
                                            <>
                                                <InfoItem label="Block" value={viewingUser.hostelBlock} />
                                                <InfoItem label="Room Number" value={viewingUser.roomNumber} />
                                            </>
                                        )}
                                    </Section>
                                </>
                            )}

                            {viewingUser.role === 'faculty' && (
                                <>
                                    <Section title="Professional Details">
                                        <InfoItem label="Department" value={viewingUser.department} />
                                        <InfoItem label="Course" value={viewingUser.course} />
                                        <InfoItem label="Current Position" value={viewingUser.facultyPosition} />
                                        <InfoItem label="Highest Qualification" value={viewingUser.qualification} />
                                        <InfoItem label="Experience" value={viewingUser.experience ? `${viewingUser.experience} Years` : null} />
                                        <InfoItem label="Specialization" value={viewingUser.specialization} />
                                        <InfoItem label="Joining Date" value={viewingUser.joiningDate ? new Date(viewingUser.joiningDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null} />
                                    </Section>
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                                            <div className="bg-gray-50 px-6 py-3 border-b">
                                                <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Assigned Divisions ({viewingUser.divisions?.length || 0})</h4>
                                            </div>
                                            <div className="p-6 flex flex-wrap gap-2">
                                                {viewingUser.divisions?.length > 0 ? (
                                                    viewingUser.divisions.map(d => <span key={d} className="bg-blue-50 text-blue-700 px-3 py-1.5 rounded-xl text-xs font-bold border border-blue-100">{d}</span>)
                                                ) : <span className="text-gray-300 italic text-sm">No divisions assigned</span>}
                                            </div>
                                        </div>
                                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                                            <div className="bg-gray-50 px-6 py-3 border-b">
                                                <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Subjects Taught ({viewingUser.subjects?.length || 0})</h4>
                                            </div>
                                            <div className="p-6 flex flex-wrap gap-2">
                                                {viewingUser.subjects?.length > 0 ? (
                                                    viewingUser.subjects.map(s => <span key={s} className="bg-green-50 text-green-700 px-3 py-1.5 rounded-xl text-xs font-bold border border-green-100">{s}</span>)
                                                ) : <span className="text-gray-300 italic text-sm">No subjects assigned</span>}
                                            </div>
                                        </div>
                                    </div>
                                </>
                            )}

                            {viewingUser.role === 'staff' && (
                                <Section title="Non-Teaching Staff Employment Info">
                                    <InfoItem label="Job Position" value={viewingUser.staffPosition} />
                                    <InfoItem label="Assigned Department" value={viewingUser.staffDepartment} />
                                    <InfoItem label="Employment Type" value={viewingUser.staffType} />
                                    <InfoItem label="Joining Date" value={viewingUser.joiningDate ? new Date(viewingUser.joiningDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null} />
                                </Section>
                            )}
                        </div>
                        <div className="p-8 bg-gray-50 rounded-b-3xl flex justify-end">
                            <button onClick={() => setViewingUser(null)} className="px-8 py-3 bg-gray-800 text-white rounded-xl hover:bg-gray-900 transition-all font-bold">
                                Close Profile
                            </button>
                        </div>
                    </div>
                </div>
            )
            }

            {/* Edit User Modal */}
            {
                editingUser && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-3xl shadow-2xl p-0 max-w-5xl w-full max-h-[90vh] overflow-y-auto">
                            <div className="sticky top-0 bg-white p-6 border-b flex justify-between items-center z-10">
                                <h2 className="text-2xl font-bold flex items-center gap-3">
                                    <span className={`p-3 rounded-2xl ${roleColors[editingUser.role]}`}><FaEdit /></span>
                                    Edit Member: {editingUser.name}
                                </h2>
                                <button onClick={() => setEditingUser(null)} className="p-2 hover:bg-gray-100 rounded-full text-gray-500">
                                    <FaTimes size={24} />
                                </button>
                            </div>

                            <form onSubmit={handleUpdate} className="p-8 space-y-10">
                                {/* Form Sections */}
                                <div>
                                    <h3 className="text-lg font-bold mb-4 text-primary">Basic Information</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <FormInput label="Full Name" value={editFormData.name} onChange={(v) => setEditFormData({ ...editFormData, name: v })} required />
                                        <FormInput label="University Email" value={editFormData.email} onChange={(v) => setEditFormData({ ...editFormData, email: v })} required />
                                        <FormInput label="Personal Email" value={editFormData.personalEmail} onChange={(v) => setEditFormData({ ...editFormData, personalEmail: v })} />
                                        <FormInput label="Phone Number" value={editFormData.phoneNumber} onChange={(v) => setEditFormData({ ...editFormData, phoneNumber: v })} />
                                        <FormDate label="Date of Birth" value={editFormData.dob ? new Date(editFormData.dob).toISOString().split('T')[0] : ''} onChange={(v) => setEditFormData({ ...editFormData, dob: v })} />
                                        <FormSelect label="Gender" value={editFormData.gender} options={['Male', 'Female', 'Other']} onChange={(v) => setEditFormData({ ...editFormData, gender: v })} />
                                        <FormSelect label="Blood Group" value={editFormData.bloodGroup} options={bloodGroups} onChange={(v) => setEditFormData({ ...editFormData, bloodGroup: v })} />
                                        <FormSelect label="Role" value={editFormData.role} options={[
                                            { value: 'student', label: 'Student' },
                                            { value: 'faculty', label: 'Teaching Staff' },
                                            { value: 'staff', label: 'Non-Teaching Staff' },
                                            { value: 'admin', label: 'Admin' }
                                        ]} onChange={(v) => setEditFormData({ ...editFormData, role: v })} />
                                    </div>
                                </div>

                                <div>
                                    <h3 className="text-lg font-bold mb-4 text-primary">Address</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="md:col-span-2">
                                            <label className="block text-sm font-medium text-gray-700">Current Address</label>
                                            <textarea className="mt-1 w-full p-3 border rounded-xl" value={editFormData.currentAddress || ''} onChange={(e) => setEditFormData({ ...editFormData, currentAddress: e.target.value })} rows="2" />
                                        </div>
                                        <FormInput label="City" value={editFormData.city} onChange={(v) => setEditFormData({ ...editFormData, city: v })} />
                                        <FormInput label="State" value={editFormData.state} onChange={(v) => setEditFormData({ ...editFormData, state: v })} />
                                        <FormInput label="Pincode" value={editFormData.pincode} onChange={(v) => setEditFormData({ ...editFormData, pincode: v })} />
                                    </div>
                                </div>

                                {editFormData.role === 'student' && (
                                    <>
                                        <div>
                                            <h3 className="text-lg font-bold mb-4 text-primary">Academic</h3>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <FormInput label="Enrollment No" value={editFormData.enrollmentNo} onChange={(v) => setEditFormData({ ...editFormData, enrollmentNo: v })} />
                                                <FormSelect label="Course" value={editFormData.course} options={courses} onChange={(v) => setEditFormData({ ...editFormData, course: v })} />
                                                <FormSelect label="Department" value={editFormData.department} options={departments.map(d => d.name)} onChange={(v) => setEditFormData({ ...editFormData, department: v })} />
                                                <FormSelect label="Semester" value={editFormData.semester} options={[1, 2, 3, 4, 5, 6, 7, 8]} onChange={(v) => setEditFormData({ ...editFormData, semester: v })} />
                                                <FormInput label="Division" value={editFormData.division} onChange={(v) => setEditFormData({ ...editFormData, division: v })} />
                                            </div>
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-bold mb-4 text-primary">Parent Details</h3>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <FormInput label="Father's Name" value={editFormData.fatherName} onChange={(v) => setEditFormData({ ...editFormData, fatherName: v })} />
                                                <FormInput label="Mother's Name" value={editFormData.motherName} onChange={(v) => setEditFormData({ ...editFormData, motherName: v })} />
                                            </div>
                                        </div>
                                    </>
                                )}

                                {editFormData.role === 'faculty' && (
                                    <>
                                        <div>
                                            <h3 className="text-lg font-bold mb-4 text-primary">Professional</h3>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <FormSelect label="Department" value={editFormData.department} options={departments.map(d => d.name)} onChange={(v) => {
                                                    setEditFormData({ ...editFormData, department: v, assignedSemester: '', divisions: [], subjects: [] });
                                                }} />
                                                <FormSelect label="Course" value={editFormData.course} options={courses} onChange={(v) => setEditFormData({ ...editFormData, course: v })} />
                                                <FormSelect label="Position" value={editFormData.facultyPosition} options={facultyPositions} onChange={(v) => setEditFormData({ ...editFormData, facultyPosition: v })} />
                                                <FormSelect label="Assigned Semester" value={editFormData.assignedSemester} options={[1, 2, 3, 4, 5, 6, 7, 8]} onChange={(v) => setEditFormData({ ...editFormData, assignedSemester: v, divisions: [] })} />
                                                <FormInput label="Qualification" value={editFormData.qualification} onChange={(v) => setEditFormData({ ...editFormData, qualification: v })} />
                                                <FormInput label="Experience" value={editFormData.experience} onChange={(v) => setEditFormData({ ...editFormData, experience: v })} type="number" />
                                            </div>
                                        </div>

                                        {editFormData.department && (
                                            <>
                                                <div className="bg-gray-50 p-6 rounded-2xl">
                                                    <label className="block text-sm font-bold text-gray-700 mb-4">Assign Divisions</label>
                                                    {!editFormData.assignedSemester ? (
                                                        <p className="text-sm text-gray-500 italic">Select an assigned semester above to view available divisions.</p>
                                                    ) : (
                                                    <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2 overflow-y-auto max-h-48 p-2">
                                                        {generateDivisions(editFormData.department, editFormData.assignedSemester).map(division => (
                                                            <div key={division} onClick={() => {
                                                                const current = editFormData.divisions || [];
                                                                const updated = current.includes(division)
                                                                    ? current.filter(d => d !== division)
                                                                    : [...current, division];
                                                                setEditFormData({ ...editFormData, divisions: updated });
                                                            }}
                                                                className={`cursor-pointer px-2 py-1.5 rounded-lg text-center text-xs font-bold transition-all ${(editFormData.divisions || []).includes(division) ? 'bg-primary text-white shadow-md' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                                                                    }`}>
                                                                {division}
                                                            </div>
                                                        ))}
                                                    </div>
                                                    )}
                                                </div>

                                                <div className="bg-gray-50 p-6 rounded-2xl">
                                                    <label className="block text-sm font-bold text-gray-700 mb-4">Assign Subjects</label>
                                                    <div className="max-h-64 overflow-y-auto p-2 space-y-4">
                                                        {[1, 2, 3, 4, 5, 6, 7, 8].map(semester => (
                                                            <div key={semester}>
                                                                <h4 className="text-xs font-bold text-gray-400 uppercase mb-2">Semester {semester}</h4>
                                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                                                    {subjectsByDepartment[editFormData.department]?.[semester]?.map(subject => (
                                                                        <div key={subject} onClick={() => {
                                                                            const current = editFormData.subjects || [];
                                                                            const updated = current.includes(subject)
                                                                                ? current.filter(s => s !== subject)
                                                                                : [...current, subject];
                                                                            setEditFormData({ ...editFormData, subjects: updated });
                                                                        }}
                                                                            className={`cursor-pointer px-3 py-2 rounded-xl text-xs font-bold transition-all ${(editFormData.subjects || []).includes(subject) ? 'bg-green-600 text-white shadow-md' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                                                                                }`}>
                                                                            {subject}
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </>
                                        )}
                                    </>
                                )}

                                <div className="flex gap-4 pt-6 border-t">
                                    <button type="submit" className="flex-1 bg-primary text-white py-4 rounded-2xl hover:bg-blue-700 font-bold shadow-lg transition-all active:scale-95">
                                        Update Member Profile
                                    </button>
                                    <button type="button" onClick={() => setEditingUser(null)} className="flex-1 bg-gray-100 text-gray-700 py-4 rounded-2xl hover:bg-gray-200 font-bold transition-all">
                                        Cancel
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }
        </div >
    );
};

// UI Components
const Section = ({ title, children }) => (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden mb-6 last:mb-0">
        <div className="bg-gray-50 px-6 py-3 border-b border-gray-100">
            <h3 className="text-sm font-black text-gray-500 uppercase tracking-widest">{title}</h3>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-y-6 gap-x-10">
            {children}
        </div>
    </div>
);

const InfoItem = ({ label, value, icon, fullWidth }) => (
    <div className={`${fullWidth ? 'md:col-span-2 lg:col-span-3' : ''} group min-w-0`}>
        <p className="text-[10px] font-black text-gray-400 uppercase tracking-tighter mb-1 group-hover:text-primary transition-colors">{label}</p>
        <div className="flex items-start gap-3 min-w-0">
            {icon && <span className="text-primary mt-0.5 opacity-70 group-hover:opacity-100 transition-opacity shrink-0">{icon}</span>}
            <span className="text-gray-800 font-bold leading-tight break-all min-w-0">
                {value || <span className="text-gray-300 font-medium italic">Not provided</span>}
            </span>
        </div>
    </div>
);

const FormInput = ({ label, value, onChange, type = 'text', required = false }) => (
    <div>
        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">{label} {required && '*'}</label>
        <input
            type={type}
            className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            required={required}
        />
    </div>
);

const FormDate = ({ label, value, onChange }) => (
    <div>
        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">{label}</label>
        <input
            type="date"
            className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary outline-none"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
        />
    </div>
);

const FormSelect = ({ label, value, options, onChange }) => (
    <div>
        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">{label}</label>
        <select
            className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary bg-white outline-none"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
        >
            <option value="">Select {label}</option>
            {options.map(opt => (
                <option key={typeof opt === 'object' ? opt.value : opt} value={typeof opt === 'object' ? opt.value : opt}>
                    {typeof opt === 'object' ? opt.label : opt}
                </option>
            ))}
        </select>
    </div>
);

export default UserManagement;
