import { useState, useEffect } from 'react';
import API_BASE_URL from '../../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
    FaUserTie, FaSearch, FaFilter, FaSync, FaEye, FaEdit,
    FaEnvelope, FaPhone, FaMapMarkerAlt, FaClock, FaIdCard,
    FaTimes, FaCheckCircle, FaBuilding, FaUserShield
} from 'react-icons/fa';
import useAuth from '../../../hooks/useAuth';

const NonTeachingStaff = () => {
    const { user } = useAuth();
    const [staffList, setStaffList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [positionFilter, setPositionFilter] = useState('ALL');
    const [selectedStaff, setSelectedStaff] = useState(null);
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({});
    const [saving, setSaving] = useState(false);

    const positions = [
        'ALL', 'Registrar', 'Administrative Officer', 'Examination Officer',
        'Librarian', 'ID Administrative', 'Finance Officer', 'Placement Officer',
        'Transport Manager', 'Security Officer', 'Hostel Warden'
    ];

    useEffect(() => {
        fetchNonTeachingStaff();
    }, []);

    const fetchNonTeachingStaff = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API_BASE_URL}/api/users/non-teaching-staff`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setStaffList(Array.isArray(res.data) ? res.data : []);
        } catch (error) {
            console.error('Error fetching non-teaching staff:', error);
            toast.error('Failed to load non-teaching staff records');
            setStaffList([]);
        } finally {
            setLoading(false);
        }
    };

    const handleOpenInspect = (staff) => {
        setSelectedStaff(staff);
        setEditForm({
            name: staff.name || '',
            phoneNumber: staff.phoneNumber || '',
            officeLocation: staff.officeLocation || '',
            adminWorkStatus: staff.adminWorkStatus || 'Active',
            adminShiftTiming: staff.adminShiftTiming || '9:30 AM – 4:20 PM'
        });
        setIsEditing(false);
    };

    const handleSaveEdit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const token = localStorage.getItem('token');
            await axios.put(`${API_BASE_URL}/api/users/${selectedStaff._id}`, editForm, {
                headers: { Authorization: `Bearer ${token}` }
            });
            toast.success('Staff details updated successfully');
            setIsEditing(false);
            fetchNonTeachingStaff();
            setSelectedStaff(prev => ({ ...prev, ...editForm }));
        } catch (error) {
            console.error('Error updating non-teaching staff:', error);
            toast.error(error.response?.data?.message || 'Failed to update staff details');
        } finally {
            setSaving(false);
        }
    };

    const filteredStaff = staffList.filter(s => {
        const matchesPos = positionFilter === 'ALL' || s.staffPosition === positionFilter;
        const query = searchQuery.toLowerCase();
        const matchesQuery = !searchQuery || 
            s.name?.toLowerCase().includes(query) ||
            s.staffId?.toLowerCase().includes(query) ||
            s.email?.toLowerCase().includes(query);
        return matchesPos && matchesQuery;
    });

    return (
        <div className="p-6 space-y-6">
            {/* Header Banner */}
            <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-rose-700 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2.5 bg-white/10 backdrop-blur-md rounded-2xl">
                                <FaUserTie className="text-2xl text-amber-200" />
                            </div>
                            <span className="text-xs font-black uppercase tracking-widest text-amber-200">
                                {user?.adminDepartment ? `${user.adminDepartment} Department` : 'Department Administration'}
                            </span>
                        </div>
                        <h1 className="text-3xl font-black tracking-tight">Non-Teaching Staff Management</h1>
                        <p className="text-amber-100 text-sm mt-1">
                            Departmental operational staff, administrative officers, and shift schedules.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={fetchNonTeachingStaff}
                            className="flex items-center gap-2 px-5 py-3 bg-white text-gray-900 hover:bg-amber-50 rounded-2xl text-sm font-black transition-all shadow-md"
                        >
                            <FaSync className={loading ? 'animate-spin' : ''} />
                            <span>Refresh</span>
                        </button>
                    </div>
                </div>

                {/* KPI stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-amber-100">Total Staff</p>
                        <p className="text-2xl font-black mt-0.5">{staffList.length}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-amber-100">Permanent</p>
                        <p className="text-2xl font-black mt-0.5">
                            {staffList.filter(s => s.staffType === 'Permanent').length}
                        </p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-amber-100">Full Time / Day</p>
                        <p className="text-2xl font-black mt-0.5">
                            {staffList.filter(s => !s.adminShiftTiming || s.adminShiftTiming.includes('9:30') || s.adminShiftTiming === 'Full Time').length}
                        </p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-amber-100">Active</p>
                        <p className="text-2xl font-black mt-0.5">
                            {staffList.filter(s => !s.adminWorkStatus || s.adminWorkStatus === 'Active').length}
                        </p>
                    </div>
                </div>
            </div>

            {/* Search & Filter Bar */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="relative w-full md:w-96">
                    <FaSearch className="absolute left-4 top-3.5 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search staff by name, ID, email..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-amber-500 transition-all"
                    />
                </div>

                <div className="flex items-center gap-3 w-full md:w-auto">
                    <FaFilter className="text-gray-400 text-sm hidden sm:block" />
                    <span className="text-xs font-bold uppercase text-gray-500 hidden sm:block">Position:</span>
                    <select
                        value={positionFilter}
                        onChange={(e) => setPositionFilter(e.target.value)}
                        className="w-full md:w-56 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:bg-white focus:border-amber-500"
                    >
                        {positions.map(pos => (
                            <option key={pos} value={pos}>{pos === 'ALL' ? 'All Positions' : pos}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Staff List Grid */}
            {loading ? (
                <div className="flex justify-center items-center py-20">
                    <div className="animate-spin rounded-full h-10 w-10 border-4 border-amber-600 border-t-transparent"></div>
                </div>
            ) : filteredStaff.length === 0 ? (
                <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm">
                    <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4">
                        <FaUserTie size={28} />
                    </div>
                    <h3 className="text-lg font-black text-gray-800">No Non-Teaching Staff Found</h3>
                    <p className="text-gray-500 text-sm mt-1 max-w-sm mx-auto">
                        No non-teaching staff records found for this department.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {filteredStaff.map(staff => (
                        <div key={staff._id} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                            <div>
                                <div className="flex items-start justify-between gap-3 mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-600 to-orange-500 text-white font-black text-lg flex items-center justify-center shadow-md">
                                            {staff.name?.charAt(0) || 'S'}
                                        </div>
                                        <div>
                                            <h3 className="font-black text-gray-900 leading-tight">{staff.name}</h3>
                                            <p className="text-xs font-semibold text-gray-400 mt-0.5">{staff.staffId || 'No Staff ID'}</p>
                                        </div>
                                    </div>
                                    <span className="px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-full text-xs font-black">
                                        {staff.staffPosition || 'Staff'}
                                    </span>
                                </div>

                                <div className="space-y-2 text-xs font-medium text-gray-600 border-t border-gray-50 pt-3">
                                    <div className="flex items-center gap-2">
                                        <FaEnvelope className="text-gray-400" />
                                        <span className="truncate text-gray-700">{staff.email}</span>
                                    </div>
                                    {staff.phoneNumber && (
                                        <div className="flex items-center gap-2">
                                            <FaPhone className="text-gray-400" />
                                            <span>{staff.phoneNumber}</span>
                                        </div>
                                    )}
                                    {staff.staffDepartment && (
                                        <div className="flex items-center gap-2">
                                            <FaBuilding className="text-gray-400" />
                                            <span>{staff.staffDepartment}</span>
                                        </div>
                                    )}
                                    {staff.adminShiftTiming && (
                                        <div className="flex items-center gap-2">
                                            <FaClock className="text-gray-400" />
                                            <span>{staff.adminShiftTiming}</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="mt-5 pt-3 border-t border-gray-100 flex justify-end">
                                <button
                                    onClick={() => handleOpenInspect(staff)}
                                    className="flex items-center gap-1.5 px-4 py-2 bg-gray-50 hover:bg-amber-50 text-gray-700 hover:text-amber-800 text-xs font-black rounded-xl transition-all"
                                >
                                    <FaEye size={12} />
                                    <span>View / Edit Details</span>
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Modal */}
            {selectedStaff && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-150 flex flex-col">
                        <div className="p-6 bg-gradient-to-r from-amber-600 to-orange-700 text-white flex justify-between items-center">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-white/10 rounded-2xl">
                                    <FaUserTie className="text-xl" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black">{selectedStaff.name}</h3>
                                    <p className="text-xs text-amber-100">{selectedStaff.staffId} • {selectedStaff.staffPosition}</p>
                                </div>
                            </div>
                            <button onClick={() => setSelectedStaff(null)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl">
                                <FaTimes size={16} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-6">
                            {!isEditing ? (
                                <div className="space-y-6">
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                                        <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                            <p className="text-[10px] font-bold uppercase text-gray-400">Department</p>
                                            <p className="font-black text-gray-800 mt-0.5">{selectedStaff.staffDepartment || 'N/A'}</p>
                                        </div>
                                        <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                            <p className="text-[10px] font-bold uppercase text-gray-400">Position</p>
                                            <p className="font-black text-gray-800 mt-0.5">{selectedStaff.staffPosition || 'N/A'}</p>
                                        </div>
                                        <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                            <p className="text-[10px] font-bold uppercase text-gray-400">Employment Type</p>
                                            <p className="font-black text-gray-800 mt-0.5">{selectedStaff.staffType || 'Permanent'}</p>
                                        </div>
                                        <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                            <p className="text-[10px] font-bold uppercase text-gray-400">Shift Timing</p>
                                            <p className="font-black text-gray-800 mt-0.5">{selectedStaff.adminShiftTiming || 'Full Time'}</p>
                                        </div>
                                        <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                            <p className="text-[10px] font-bold uppercase text-gray-400">Work Status</p>
                                            <p className="font-black text-emerald-700 mt-0.5">{selectedStaff.adminWorkStatus || 'Active'}</p>
                                        </div>
                                        <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                            <p className="text-[10px] font-bold uppercase text-gray-400">Office Location</p>
                                            <p className="font-black text-gray-800 mt-0.5">{selectedStaff.officeLocation || 'Staff Room'}</p>
                                        </div>
                                    </div>

                                    <div>
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">Contact Information</h4>
                                        <div className="space-y-2 text-xs">
                                            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center gap-3">
                                                <FaEnvelope className="text-amber-600" />
                                                <span className="font-bold text-gray-800">{selectedStaff.email}</span>
                                            </div>
                                            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center gap-3">
                                                <FaPhone className="text-amber-600" />
                                                <span className="font-bold text-gray-800">{selectedStaff.phoneNumber || 'Not provided'}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <form onSubmit={handleSaveEdit} className="space-y-4">
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Staff Name</label>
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
                                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Shift Timing</label>
                                            <select
                                                value={editForm.adminShiftTiming}
                                                onChange={(e) => setEditForm({ ...editForm, adminShiftTiming: e.target.value })}
                                                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700"
                                            >
                                                <option value="7:30 AM – 2:30 PM">7:30 AM – 2:30 PM</option>
                                                <option value="9:30 AM – 4:20 PM">9:30 AM – 4:20 PM</option>
                                                <option value="Full Time">Full Time</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Office Location</label>
                                            <input
                                                type="text"
                                                value={editForm.officeLocation}
                                                onChange={(e) => setEditForm({ ...editForm, officeLocation: e.target.value })}
                                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                                placeholder="e.g. Admin Block 102"
                                            />
                                        </div>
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
                                            className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black shadow-md"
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
                                    onClick={() => setSelectedStaff(null)}
                                    className="px-5 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold"
                                >
                                    Close
                                </button>
                                <button
                                    onClick={() => setIsEditing(true)}
                                    className="flex items-center gap-2 px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black shadow-md"
                                >
                                    <FaEdit size={13} />
                                    <span>Edit Staff Profile</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default NonTeachingStaff;
