import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaUsers, FaSync, FaSearch, FaEye, FaEdit, FaTimes, FaBan,
    FaEnvelope, FaPhone, FaMapMarkerAlt
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const STATUS_COLORS = {
    Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'On Leave': 'bg-amber-50 text-amber-700 border-amber-200',
    Retired: 'bg-gray-100 text-gray-600 border-gray-200',
    Suspended: 'bg-rose-50 text-rose-700 border-rose-200'
};

const StaffManagement = () => {
    const [staff, setStaff] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [category, setCategory] = useState('');
    const [department, setDepartment] = useState('');
    const [position, setPosition] = useState('');
    const [status, setStatus] = useState('');
    const [selected, setSelected] = useState(null);
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({});
    const [saving, setSaving] = useState(false);

    const getAuthConfig = () => {
        const token = localStorage.getItem('token');
        return { headers: { Authorization: `Bearer ${token}` } };
    };

    const fetchStaff = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (searchQuery) params.set('search', searchQuery);
            if (category) params.set('category', category);
            if (department) params.set('department', department);
            if (position) params.set('position', position);
            if (status) params.set('status', status);
            const res = await axios.get(`${API}/api/admin-officer/staff?${params.toString()}`, getAuthConfig());
            setStaff(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to load staff records');
            setStaff([]);
        } finally {
            setLoading(false);
        }
    }, [searchQuery, category, department, position, status]);

    useEffect(() => {
        const timer = setTimeout(fetchStaff, searchQuery ? 400 : 0);
        return () => clearTimeout(timer);
    }, [fetchStaff, searchQuery]);

    const departments = [...new Set(staff.map(s => s.department || s.staffDepartment).filter(Boolean))].sort();
    const positions = [...new Set(staff.map(s => s.position || s.facultyPosition || s.staffPosition).filter(Boolean))].sort();

    const openInspect = (member) => {
        setSelected(member);
        setEditForm({
            phoneNumber: member.phoneNumber || '',
            personalEmail: member.personalEmail || '',
            officeLocation: member.officeLocation || '',
            officeRoomNumber: member.officeRoomNumber || '',
            shiftTiming: member.shiftTiming || member.adminShiftTiming || '',
            employmentStatus: member.employmentStatus || 'Active'
        });
        setIsEditing(false);
    };

    const saveEdit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await axios.put(`${API}/api/admin-officer/staff/${selected._id}`, editForm, getAuthConfig());
            toast.success('Staff details updated');
            setSelected(res.data);
            setIsEditing(false);
            fetchStaff();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Update failed');
        } finally {
            setSaving(false);
        }
    };

    const deactivate = async (member) => {
        if (!window.confirm(`Soft-deactivate ${member.name}? They can be reactivated later.`)) return;
        try {
            await axios.patch(`${API}/api/admin-officer/staff/${member._id}/deactivate`, {}, getAuthConfig());
            toast.success('Staff member deactivated');
            fetchStaff();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Action failed');
        }
    };

    const teachingCount = staff.filter(s => s.role === 'faculty' || s.category === 'Teaching Staff').length;
    const nonTeachingCount = staff.filter(s => s.role === 'staff' || s.category === 'Non-Teaching Staff').length;
    const activeCount = staff.filter(s => (s.employmentStatus || 'Active') === 'Active').length;

    return (
        <div className="p-6 space-y-6">
            <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-cyan-800 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-emerald-200">Administrative Officer</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Staff Management</h1>
                        <p className="text-emerald-100 text-sm mt-1">Manage teaching and non-teaching staff records, contact details, and employment status.</p>
                    </div>
                    <button onClick={fetchStaff} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl text-sm font-bold transition-all cursor-pointer">
                        <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <Stat label="Total Staff" value={staff.length} />
                    <Stat label="Teaching" value={teachingCount} />
                    <Stat label="Non-Teaching" value={nonTeachingCount} />
                    <Stat label="Active" value={activeCount} />
                </div>
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex flex-col lg:flex-row gap-3">
                <div className="relative flex-1">
                    <FaSearch className="absolute left-4 top-3.5 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by name, employee ID, or email..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-emerald-500 transition-all"
                    />
                </div>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                    <option value="">All Categories</option>
                    <option value="teaching">Teaching Staff</option>
                    <option value="non-teaching">Non-Teaching Staff</option>
                </select>
                <select value={department} onChange={(e) => setDepartment(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                    <option value="">All Departments</option>
                    {departments.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
                <select value={position} onChange={(e) => setPosition(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                    <option value="">All Positions</option>
                    {positions.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                    <option value="">All Status</option>
                    <option value="Active">Active</option>
                    <option value="On Leave">On Leave</option>
                    <option value="Retired">Retired</option>
                    <option value="Suspended">Suspended</option>
                </select>
            </div>

            {loading ? (
                <div className="flex justify-center items-center py-20">
                    <div className="animate-spin rounded-full h-10 w-10 border-4 border-emerald-600 border-t-transparent"></div>
                </div>
            ) : staff.length === 0 ? (
                <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm">
                    <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4"><FaUsers size={28} /></div>
                    <h3 className="text-lg font-black text-gray-800">No Staff Found</h3>
                    <p className="text-gray-500 text-sm mt-1">Adjust your search or filters.</p>
                </div>
            ) : (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-[10px] font-black uppercase tracking-wider text-gray-400 border-b border-gray-100 bg-gray-50">
                                    <th className="px-5 py-3">Staff Member</th>
                                    <th className="px-5 py-3">Category</th>
                                    <th className="px-5 py-3">Department</th>
                                    <th className="px-5 py-3">Position</th>
                                    <th className="px-5 py-3">Joined</th>
                                    <th className="px-5 py-3">Status</th>
                                    <th className="px-5 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {staff.map(member => {
                                    const isTeaching = member.role === 'faculty' || member.category === 'Teaching Staff';
                                    return (
                                        <tr key={member._id} className="hover:bg-emerald-50/40 transition-colors">
                                            <td className="px-5 py-3">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-9 h-9 rounded-xl font-black text-sm flex items-center justify-center shrink-0 ${isTeaching ? 'bg-gradient-to-tr from-blue-600 to-indigo-600 text-white' : 'bg-gradient-to-tr from-emerald-600 to-teal-500 text-white'}`}>
                                                        {member.name?.charAt(0)}
                                                    </div>
                                                    <div>
                                                        <p className="font-bold text-gray-900 leading-tight">{member.name}</p>
                                                        <p className="text-xs text-gray-400 font-medium">{member.staffId || 'No ID'} • {member.email}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3">
                                                <span className={`px-2.5 py-1 rounded-full text-xs font-black border ${isTeaching ? 'text-blue-700 bg-blue-50 border-blue-200' : 'text-purple-700 bg-purple-50 border-purple-200'}`}>
                                                    {member.category || (isTeaching ? 'Teaching Staff' : 'Non-Teaching Staff')}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3 font-medium text-gray-700">{member.department || member.staffDepartment || '—'}</td>
                                            <td className="px-5 py-3 font-medium text-gray-700">{member.position || member.facultyPosition || member.staffPosition || '—'}</td>
                                            <td className="px-5 py-3 text-gray-500">{member.joiningDate ? new Date(member.joiningDate).toLocaleDateString('en-IN') : '—'}</td>
                                            <td className="px-5 py-3">
                                                <span className={`px-2.5 py-1 rounded-full text-xs font-black border ${STATUS_COLORS[member.employmentStatus || 'Active'] || STATUS_COLORS.Active}`}>
                                                    {member.employmentStatus || 'Active'}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button onClick={() => openInspect(member)} title="View details" className="p-2 bg-gray-50 hover:bg-emerald-50 text-gray-600 hover:text-emerald-700 rounded-lg transition-all cursor-pointer">
                                                        <FaEye size={12} />
                                                    </button>
                                                    {(member.employmentStatus || 'Active') !== 'Retired' && (
                                                        <button onClick={() => deactivate(member)} title="Deactivate" className="p-2 bg-gray-50 hover:bg-rose-50 text-gray-500 hover:text-rose-600 rounded-lg transition-all cursor-pointer">
                                                            <FaBan size={12} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {selected && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm" onClick={() => setSelected(null)}>
                    <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-150" onClick={(e) => e.stopPropagation()}>
                        <div className="p-6 bg-gradient-to-r from-emerald-700 to-teal-700 text-white flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-white/10 rounded-2xl"><FaUsers className="text-xl" /></div>
                                <div>
                                    <h3 className="text-lg font-black">{selected.name}</h3>
                                    <p className="text-xs text-emerald-100">{selected.staffId} • {selected.position || selected.staffPosition || selected.facultyPosition}</p>
                                </div>
                            </div>
                            <button type="button" onClick={() => setSelected(null)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl cursor-pointer"><FaTimes size={16} /></button>
                        </div>

                        <div className="p-6 overflow-y-auto">
                            {!isEditing ? (
                                <div className="space-y-5">
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                                        <DetailBox label="Category" value={selected.category || (selected.role === 'faculty' ? 'Teaching Staff' : 'Non-Teaching Staff')} />
                                        <DetailBox label="Department" value={selected.department || selected.staffDepartment} />
                                        <DetailBox label="Position" value={selected.position || selected.facultyPosition || selected.staffPosition} />
                                        <DetailBox label="Employment Type" value={selected.staffType || selected.employmentType || 'Permanent'} />
                                        <DetailBox label="Joined" value={selected.joiningDate ? new Date(selected.joiningDate).toLocaleDateString('en-IN') : '—'} />
                                        <DetailBox label="Employment Status" value={selected.employmentStatus || 'Active'} highlight />
                                    </div>
                                    <div className="space-y-2 text-xs">
                                        <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center gap-3">
                                            <FaEnvelope className="text-emerald-600" />
                                            <span className="font-bold text-gray-800">{selected.email}</span>
                                        </div>
                                        <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center gap-3">
                                            <FaPhone className="text-emerald-600" />
                                            <span className="font-bold text-gray-800">{selected.phoneNumber || 'Not provided'}</span>
                                        </div>
                                        <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center gap-3">
                                            <FaMapMarkerAlt className="text-emerald-600" />
                                            <span className="font-bold text-gray-800">{selected.officeLocation || 'Not provided'}</span>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <form onSubmit={saveEdit} className="space-y-4">
                                    <div className="grid grid-cols-2 gap-3">
                                        <Field label="Phone Number">
                                            <input type="text" value={editForm.phoneNumber} onChange={(e) => setEditForm({ ...editForm, phoneNumber: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-emerald-500 outline-none" placeholder="e.g. 98765 43210" />
                                        </Field>
                                        <Field label="Personal Email">
                                            <input type="email" value={editForm.personalEmail} onChange={(e) => setEditForm({ ...editForm, personalEmail: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-emerald-500 outline-none" placeholder="optional" />
                                        </Field>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <Field label="Office Location">
                                            <input type="text" value={editForm.officeLocation} onChange={(e) => setEditForm({ ...editForm, officeLocation: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-emerald-500 outline-none" placeholder="e.g. Admin Block 102" />
                                        </Field>
                                        <Field label="Office Room No.">
                                            <input type="text" value={editForm.officeRoomNumber} onChange={(e) => setEditForm({ ...editForm, officeRoomNumber: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-emerald-500 outline-none" placeholder="e.g. A-102" />
                                        </Field>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <Field label="Shift Timing">
                                            <input type="text" value={editForm.shiftTiming} onChange={(e) => setEditForm({ ...editForm, shiftTiming: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-emerald-500 outline-none" placeholder="e.g. 9:30 AM – 4:20 PM" />
                                        </Field>
                                        <Field label="Employment Status">
                                            <select value={editForm.employmentStatus} onChange={(e) => setEditForm({ ...editForm, employmentStatus: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-emerald-500 outline-none">
                                                <option value="Active">Active</option>
                                                <option value="On Leave">On Leave</option>
                                                <option value="Retired">Retired</option>
                                                <option value="Suspended">Suspended</option>
                                            </select>
                                        </Field>
                                    </div>
                                    <p className="text-[10px] font-semibold text-gray-400 bg-amber-50 border border-amber-100 rounded-xl p-3">
                                        Authority note: payroll, salary and account credentials are not managed here. These are non-sensitive operational details only.
                                    </p>
                                    <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                        <button type="button" onClick={() => setIsEditing(false)} className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold cursor-pointer">Cancel</button>
                                        <button type="submit" disabled={saving} className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-md cursor-pointer">
                                            {saving ? 'Saving...' : 'Save Changes'}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>

                        {!isEditing && (
                            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-between items-center shrink-0">
                                <button type="button" onClick={() => setSelected(null)} className="px-5 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold cursor-pointer">Close</button>
                                <button type="button" onClick={() => setIsEditing(true)} className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-md cursor-pointer">
                                    <FaEdit size={13} /> Edit Staff Profile
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

const Stat = ({ label, value }) => (
    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">{label}</p>
        <p className="text-2xl font-black mt-0.5">{value}</p>
    </div>
);

const DetailBox = ({ label, value, highlight }) => (
    <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
        <p className="text-[10px] font-bold uppercase text-gray-400">{label}</p>
        <p className={`font-black mt-0.5 ${highlight ? 'text-emerald-700' : 'text-gray-800'}`}>{value || '—'}</p>
    </div>
);

const Field = ({ label, children }) => (
    <div>
        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">{label}</label>
        {children}
    </div>
);

export default StaffManagement;