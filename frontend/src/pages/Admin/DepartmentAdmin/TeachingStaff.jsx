import { useState, useEffect } from 'react';
import API_BASE_URL from '../../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
    FaChalkboardTeacher, FaSearch, FaFilter, FaSync, FaEye, FaEdit,
    FaEnvelope, FaPhone, FaMapMarkerAlt, FaBriefcase, FaGraduationCap,
    FaBook, FaUsers, FaTimes, FaCheckCircle, FaLayerGroup, FaIdCard
} from 'react-icons/fa';
import useAuth from '../../../hooks/useAuth';

const TeachingStaff = () => {
    const { user } = useAuth();
    const [facultyList, setFacultyList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [positionFilter, setPositionFilter] = useState('ALL');
    const [selectedFaculty, setSelectedFaculty] = useState(null);
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({});
    const [saving, setSaving] = useState(false);

    const positions = [
        'ALL', 'Professor', 'Associate Professor', 'Assistant Professor',
        'Lecturer', 'HOD', 'Dean', 'Teaching Assistant', 'Lab Instructor'
    ];

    useEffect(() => {
        fetchTeachingStaff();
    }, []);

    const fetchTeachingStaff = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API_BASE_URL}/api/users/teaching-staff`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setFacultyList(Array.isArray(res.data) ? res.data : []);
        } catch (error) {
            console.error('Error fetching teaching staff:', error);
            toast.error('Failed to load teaching staff records');
            setFacultyList([]);
        } finally {
            setLoading(false);
        }
    };

    const handleOpenInspect = (faculty) => {
        setSelectedFaculty(faculty);
        setEditForm({
            name: faculty.name || '',
            phoneNumber: faculty.phoneNumber || '',
            officeLocation: faculty.officeLocation || '',
            qualification: faculty.qualification || '',
            experience: faculty.experience || '',
            specialization: faculty.specialization || '',
            adminWorkStatus: faculty.adminWorkStatus || 'Active'
        });
        setIsEditing(false);
    };

    const handleSaveEdit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const token = localStorage.getItem('token');
            await axios.put(`${API_BASE_URL}/api/users/${selectedFaculty._id}`, editForm, {
                headers: { Authorization: `Bearer ${token}` }
            });
            toast.success('Faculty details updated successfully');
            setIsEditing(false);
            fetchTeachingStaff();
            setSelectedFaculty(prev => ({ ...prev, ...editForm }));
        } catch (error) {
            console.error('Error updating faculty:', error);
            toast.error(error.response?.data?.message || 'Failed to update faculty details');
        } finally {
            setSaving(false);
        }
    };

    const filteredFaculty = facultyList.filter(f => {
        const matchesPos = positionFilter === 'ALL' || f.facultyPosition === positionFilter;
        const query = searchQuery.toLowerCase();
        const matchesQuery = !searchQuery || 
            f.name?.toLowerCase().includes(query) ||
            f.staffId?.toLowerCase().includes(query) ||
            f.email?.toLowerCase().includes(query) ||
            f.specialization?.toLowerCase().includes(query);
        return matchesPos && matchesQuery;
    });

    const getPositionBadge = (pos) => {
        switch (pos) {
            case 'HOD': return 'bg-purple-100 text-purple-800 border-purple-200';
            case 'Dean': return 'bg-rose-100 text-rose-800 border-rose-200';
            case 'Professor': return 'bg-blue-100 text-blue-800 border-blue-200';
            case 'Associate Professor': return 'bg-indigo-100 text-indigo-800 border-indigo-200';
            case 'Assistant Professor': return 'bg-teal-100 text-teal-800 border-teal-200';
            default: return 'bg-gray-100 text-gray-800 border-gray-200';
        }
    };

    return (
        <div className="p-6 space-y-6">
            {/* Header Banner */}
            <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2.5 bg-white/10 backdrop-blur-md rounded-2xl">
                                <FaChalkboardTeacher className="text-2xl text-emerald-200" />
                            </div>
                            <span className="text-xs font-black uppercase tracking-widest text-emerald-200">
                                {user?.adminDepartment ? `${user.adminDepartment} Department` : 'Department Administration'}
                            </span>
                        </div>
                        <h1 className="text-3xl font-black tracking-tight">Teaching Staff Management</h1>
                        <p className="text-emerald-100 text-sm mt-1">
                            Departmental faculty directory, teaching profiles, subject assignments, and qualifications.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={fetchTeachingStaff}
                            className="flex items-center gap-2 px-5 py-3 bg-white text-gray-900 hover:bg-emerald-50 rounded-2xl text-sm font-black transition-all shadow-md"
                        >
                            <FaSync className={loading ? 'animate-spin' : ''} />
                            <span>Refresh</span>
                        </button>
                    </div>
                </div>

                {/* Quick KPI stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">Total Faculty</p>
                        <p className="text-2xl font-black mt-0.5">{facultyList.length}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">Professors / AP</p>
                        <p className="text-2xl font-black mt-0.5">
                            {facultyList.filter(f => ['Professor', 'Associate Professor', 'Assistant Professor'].includes(f.facultyPosition)).length}
                        </p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">Leadership</p>
                        <p className="text-2xl font-black mt-0.5">
                            {facultyList.filter(f => ['HOD', 'Dean'].includes(f.facultyPosition)).length}
                        </p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">Active Status</p>
                        <p className="text-2xl font-black mt-0.5">
                            {facultyList.filter(f => !f.adminWorkStatus || f.adminWorkStatus === 'Active').length}
                        </p>
                    </div>
                </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="relative w-full md:w-96">
                    <FaSearch className="absolute left-4 top-3.5 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by name, staff ID, email..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-emerald-500 transition-all"
                    />
                </div>

                <div className="flex items-center gap-3 w-full md:w-auto">
                    <FaFilter className="text-gray-400 text-sm hidden sm:block" />
                    <span className="text-xs font-bold uppercase text-gray-500 hidden sm:block">Position:</span>
                    <select
                        value={positionFilter}
                        onChange={(e) => setPositionFilter(e.target.value)}
                        className="w-full md:w-56 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:bg-white focus:border-emerald-500"
                    >
                        {positions.map(pos => (
                            <option key={pos} value={pos}>{pos === 'ALL' ? 'All Positions' : pos}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Teaching Staff List */}
            {loading ? (
                <div className="flex justify-center items-center py-20">
                    <div className="animate-spin rounded-full h-10 w-10 border-4 border-emerald-600 border-t-transparent"></div>
                </div>
            ) : filteredFaculty.length === 0 ? (
                <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm">
                    <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                        <FaChalkboardTeacher size={28} />
                    </div>
                    <h3 className="text-lg font-black text-gray-800">No Teaching Staff Found</h3>
                    <p className="text-gray-500 text-sm mt-1 max-w-sm mx-auto">
                        No faculty members matched the current department and filter criteria.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {filteredFaculty.map(faculty => (
                        <div key={faculty._id} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                            <div>
                                <div className="flex items-start justify-between gap-3 mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white font-black text-lg flex items-center justify-center shadow-md">
                                            {faculty.name?.charAt(0) || 'F'}
                                        </div>
                                        <div>
                                            <h3 className="font-black text-gray-900 leading-tight">{faculty.name}</h3>
                                            <p className="text-xs font-semibold text-gray-400 mt-0.5">{faculty.staffId || 'No ID'}</p>
                                        </div>
                                    </div>
                                    <span className={`px-2.5 py-1 rounded-full text-xs font-black border ${getPositionBadge(faculty.facultyPosition)}`}>
                                        {faculty.facultyPosition || 'Faculty'}
                                    </span>
                                </div>

                                <div className="space-y-2 text-xs font-medium text-gray-600 border-t border-gray-50 pt-3">
                                    <div className="flex items-center gap-2">
                                        <FaEnvelope className="text-gray-400" />
                                        <span className="truncate text-gray-700">{faculty.email}</span>
                                    </div>
                                    {faculty.phoneNumber && (
                                        <div className="flex items-center gap-2">
                                            <FaPhone className="text-gray-400" />
                                            <span>{faculty.phoneNumber}</span>
                                        </div>
                                    )}
                                    {faculty.qualification && (
                                        <div className="flex items-center gap-2">
                                            <FaGraduationCap className="text-gray-400" />
                                            <span>{faculty.qualification}</span>
                                        </div>
                                    )}
                                    {faculty.specialization && (
                                        <div className="flex items-center gap-2">
                                            <FaBriefcase className="text-gray-400" />
                                            <span>{faculty.specialization}</span>
                                        </div>
                                    )}
                                </div>

                                {/* Subjects and Divisions tags */}
                                <div className="mt-4 pt-3 border-t border-gray-50">
                                    <p className="text-[11px] font-bold uppercase text-gray-400 mb-1.5 flex items-center gap-1.5">
                                        <FaBook size={10} />
                                        <span>Assigned Subjects ({faculty.subjects?.length || 0})</span>
                                    </p>
                                    <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
                                        {faculty.subjects && faculty.subjects.length > 0 ? (
                                            faculty.subjects.map((sub, idx) => (
                                                <span key={idx} className="px-2 py-0.5 bg-emerald-50 text-emerald-800 text-[10px] font-bold rounded-md">
                                                    {typeof sub === 'string' ? sub : sub.name || sub.code}
                                                </span>
                                            ))
                                        ) : (
                                            <span className="text-[11px] text-gray-400 italic">No subjects assigned</span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="mt-5 pt-3 border-t border-gray-100 flex justify-end">
                                <button
                                    onClick={() => handleOpenInspect(faculty)}
                                    className="flex items-center gap-1.5 px-4 py-2 bg-gray-50 hover:bg-emerald-50 text-gray-700 hover:text-emerald-700 text-xs font-black rounded-xl transition-all"
                                >
                                    <FaEye size={12} />
                                    <span>View / Edit Details</span>
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Inspect / Edit Modal */}
            {selectedFaculty && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-150 max-h-[90vh] flex flex-col">
                        <div className="p-6 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex justify-between items-center">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-white/10 rounded-2xl">
                                    <FaChalkboardTeacher className="text-xl" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black">{selectedFaculty.name}</h3>
                                    <p className="text-xs text-emerald-100">{selectedFaculty.staffId} • {selectedFaculty.facultyPosition}</p>
                                </div>
                            </div>
                            <button onClick={() => setSelectedFaculty(null)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl">
                                <FaTimes size={16} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto flex-1 space-y-6">
                            {!isEditing ? (
                                <div className="space-y-6">
                                    {/* Faculty Info Grid */}
                                    <div>
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">Academic & Departmental Details</h4>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                            <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                                <p className="text-[10px] font-bold uppercase text-gray-400">Department</p>
                                                <p className="text-xs font-black text-gray-800 mt-0.5">{selectedFaculty.department || 'N/A'}</p>
                                            </div>
                                            <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                                <p className="text-[10px] font-bold uppercase text-gray-400">Position</p>
                                                <p className="text-xs font-black text-gray-800 mt-0.5">{selectedFaculty.facultyPosition || 'N/A'}</p>
                                            </div>
                                            <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                                <p className="text-[10px] font-bold uppercase text-gray-400">Qualification</p>
                                                <p className="text-xs font-black text-gray-800 mt-0.5">{selectedFaculty.qualification || 'N/A'}</p>
                                            </div>
                                            <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                                <p className="text-[10px] font-bold uppercase text-gray-400">Specialization</p>
                                                <p className="text-xs font-black text-gray-800 mt-0.5">{selectedFaculty.specialization || 'N/A'}</p>
                                            </div>
                                            <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                                <p className="text-[10px] font-bold uppercase text-gray-400">Experience</p>
                                                <p className="text-xs font-black text-gray-800 mt-0.5">{selectedFaculty.experience ? `${selectedFaculty.experience} Yrs` : 'N/A'}</p>
                                            </div>
                                            <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                                <p className="text-[10px] font-bold uppercase text-gray-400">Work Status</p>
                                                <p className="text-xs font-black text-emerald-700 mt-0.5">{selectedFaculty.adminWorkStatus || 'Active'}</p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Contact Information */}
                                    <div>
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">Contact & Location</h4>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                            <div className="p-3.5 bg-gray-50 rounded-2xl border border-gray-100 flex items-center gap-3">
                                                <FaEnvelope className="text-emerald-600 flex-shrink-0" />
                                                <div>
                                                    <p className="text-[10px] font-bold text-gray-400">University Email</p>
                                                    <p className="font-bold text-gray-800">{selectedFaculty.email}</p>
                                                </div>
                                            </div>
                                            <div className="p-3.5 bg-gray-50 rounded-2xl border border-gray-100 flex items-center gap-3">
                                                <FaPhone className="text-emerald-600 flex-shrink-0" />
                                                <div>
                                                    <p className="text-[10px] font-bold text-gray-400">Phone Number</p>
                                                    <p className="font-bold text-gray-800">{selectedFaculty.phoneNumber || 'Not provided'}</p>
                                                </div>
                                            </div>
                                            <div className="p-3.5 bg-gray-50 rounded-2xl border border-gray-100 flex items-center gap-3 sm:col-span-2">
                                                <FaMapMarkerAlt className="text-emerald-600 flex-shrink-0" />
                                                <div>
                                                    <p className="text-[10px] font-bold text-gray-400">Office Location</p>
                                                    <p className="font-bold text-gray-800">{selectedFaculty.officeLocation || 'Department Cabin'}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Assigned Subjects & Divisions */}
                                    <div>
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">Teaching Allocation</h4>
                                        <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-3">
                                            <div>
                                                <p className="text-xs font-bold text-gray-600 mb-1.5">Assigned Subjects:</p>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {selectedFaculty.subjects && selectedFaculty.subjects.length > 0 ? (
                                                        selectedFaculty.subjects.map((s, i) => (
                                                            <span key={i} className="px-3 py-1 bg-white border border-emerald-200 text-emerald-800 text-xs font-bold rounded-lg shadow-sm">
                                                                {typeof s === 'string' ? s : `${s.code || ''} - ${s.name || ''}`}
                                                            </span>
                                                        ))
                                                    ) : (
                                                        <span className="text-xs text-gray-400 italic">No subject allocations recorded</span>
                                                    )}
                                                </div>
                                            </div>

                                            <div>
                                                <p className="text-xs font-bold text-gray-600 mb-1.5">Assigned Divisions:</p>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {selectedFaculty.divisions && selectedFaculty.divisions.length > 0 ? (
                                                        selectedFaculty.divisions.map((d, i) => (
                                                            <span key={i} className="px-3 py-1 bg-white border border-teal-200 text-teal-800 text-xs font-bold rounded-lg shadow-sm">
                                                                {typeof d === 'string' ? d : `Division ${d}`}
                                                            </span>
                                                        ))
                                                    ) : (
                                                        <span className="text-xs text-gray-400 italic">No division allocations recorded</span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <form onSubmit={handleSaveEdit} className="space-y-4">
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Faculty Name</label>
                                        <input
                                            type="text"
                                            value={editForm.name}
                                            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Phone Number</label>
                                            <input
                                                type="text"
                                                value={editForm.phoneNumber}
                                                onChange={(e) => setEditForm({ ...editForm, phoneNumber: e.target.value })}
                                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Work Status</label>
                                            <select
                                                value={editForm.adminWorkStatus}
                                                onChange={(e) => setEditForm({ ...editForm, adminWorkStatus: e.target.value })}
                                                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700"
                                            >
                                                <option value="Active">Active</option>
                                                <option value="On Leave">On Leave</option>
                                                <option value="Suspended">Suspended</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Qualification</label>
                                            <input
                                                type="text"
                                                value={editForm.qualification}
                                                onChange={(e) => setEditForm({ ...editForm, qualification: e.target.value })}
                                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Specialization</label>
                                            <input
                                                type="text"
                                                value={editForm.specialization}
                                                onChange={(e) => setEditForm({ ...editForm, specialization: e.target.value })}
                                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Office Location / Cabin</label>
                                        <input
                                            type="text"
                                            value={editForm.officeLocation}
                                            onChange={(e) => setEditForm({ ...editForm, officeLocation: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                            placeholder="e.g. CSE Block Room 304"
                                        />
                                    </div>

                                    <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                        <button
                                            type="button"
                                            onClick={() => setIsEditing(false)}
                                            className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={saving}
                                            className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-md"
                                        >
                                            {saving ? 'Saving...' : 'Save Changes'}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>

                        {!isEditing && (
                            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-between items-center">
                                <button
                                    onClick={() => setSelectedFaculty(null)}
                                    className="px-5 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold"
                                >
                                    Close
                                </button>
                                <button
                                    onClick={() => setIsEditing(true)}
                                    className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-md"
                                >
                                    <FaEdit size={13} />
                                    <span>Edit Faculty Profile</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default TeachingStaff;
