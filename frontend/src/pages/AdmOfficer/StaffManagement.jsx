import { useState, useEffect, useCallback, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaUsers, FaSync, FaSearch, FaEye, FaEdit, FaBan,
    FaEnvelope, FaPhone, FaMapMarkerAlt, FaChalkboardTeacher,
    FaUserCheck, FaUserTie, FaBuilding, FaCalendarAlt, FaClock
} from 'react-icons/fa';

import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';
import AdminModal from '../../components/Admin/AdminModal';

const API = `${API_BASE_URL}`;

const STATUS_PILL_STYLES = {
    Active: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    'On Leave': 'bg-amber-50 text-amber-700 border-amber-200/80',
    Retired: 'bg-gray-100 text-gray-600 border-gray-200',
    Suspended: 'bg-rose-50 text-rose-700 border-rose-200/80'
};

const StaffManagement = () => {
    const [staff, setStaff] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [category, setCategory] = useState('');
    const [department, setDepartment] = useState('');
    const [position, setPosition] = useState('');
    const [status, setStatus] = useState('');

    // Modals
    const [selectedMember, setSelectedMember] = useState(null);
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({});
    const [saving, setSaving] = useState(false);

    const getAuthConfig = useCallback(() => {
        const token = localStorage.getItem('token');
        return { headers: { Authorization: `Bearer ${token}` } };
    }, []);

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
    }, [searchQuery, category, department, position, status, getAuthConfig]);

    useEffect(() => {
        const timer = setTimeout(fetchStaff, searchQuery ? 350 : 0);
        return () => clearTimeout(timer);
    }, [fetchStaff, searchQuery]);

    const departments = useMemo(() => {
        return [...new Set(staff.map(s => s.department || s.staffDepartment).filter(Boolean))].sort();
    }, [staff]);

    const positions = useMemo(() => {
        return [...new Set(staff.map(s => s.position || s.facultyPosition || s.staffPosition).filter(Boolean))].sort();
    }, [staff]);

    const openViewProfile = (member) => {
        setSelectedMember(member);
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

    const handleStartEdit = () => {
        setIsEditing(true);
    };

    const saveEdit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await axios.put(
                `${API}/api/admin-officer/staff/${selectedMember._id}`,
                editForm,
                getAuthConfig()
            );
            toast.success('Staff details updated successfully');
            setSelectedMember(res.data);
            setIsEditing(false);
            fetchStaff();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update staff record');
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
            toast.error(e.response?.data?.message || 'Failed to deactivate staff member');
        }
    };

    // Metric Calculations
    const teachingCount = staff.filter(s => s.role === 'faculty' || s.category === 'Teaching Staff').length;
    const nonTeachingCount = staff.filter(s => s.role === 'staff' || s.category === 'Non-Teaching Staff').length;
    const activeCount = staff.filter(s => (s.employmentStatus || 'Active') === 'Active').length;

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
            {/* 1. Compact Page Header */}
            <AdminPageHeader
                category="ADMINISTRATIVE OFFICER"
                title="Staff Management"
                subtitle="Manage teaching and non-teaching staff records, contact details, and employment status."
                icon={<FaUsers />}
                actions={
                    <button
                        type="button"
                        onClick={fetchStaff}
                        disabled={loading}
                        className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-60 cursor-pointer"
                    >
                        <FaSync className={loading ? 'animate-spin' : ''} />
                        <span>Refresh</span>
                    </button>
                }
            />

            {/* 2. Compact Statistics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <AdminMetricCard
                    label="Total Staff"
                    value={staff.length}
                    icon={<FaUsers size={16} />}
                    iconColorClass="bg-blue-50 text-blue-600"
                    subtext="All registered staff"
                />
                <AdminMetricCard
                    label="Teaching"
                    value={teachingCount}
                    icon={<FaChalkboardTeacher size={16} />}
                    iconColorClass="bg-indigo-50 text-indigo-600"
                    subtext="Faculty members"
                />
                <AdminMetricCard
                    label="Non-Teaching"
                    value={nonTeachingCount}
                    icon={<FaUserTie size={16} />}
                    iconColorClass="bg-purple-50 text-purple-600"
                    subtext="Administrative staff"
                />
                <AdminMetricCard
                    label="Active"
                    value={activeCount}
                    icon={<FaUserCheck size={16} />}
                    iconColorClass="bg-emerald-50 text-emerald-600"
                    subtext="Active employment status"
                />
            </div>

            {/* 3. Compact Filter Toolbar */}
            <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-gray-200/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                    <FaSearch className="absolute left-3.5 top-3 text-gray-400 text-xs" />
                    <input
                        type="text"
                        placeholder="Search by name, employee ID, or email..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 placeholder-gray-400 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 outline-none transition-all"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:bg-white focus:border-blue-500 outline-none"
                    >
                        <option value="">All Categories</option>
                        <option value="teaching">Teaching Staff</option>
                        <option value="non-teaching">Non-Teaching Staff</option>
                    </select>

                    <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:bg-white focus:border-blue-500 outline-none max-w-[180px]"
                    >
                        <option value="">All Departments</option>
                        {departments.map(d => (
                            <option key={d} value={d}>{d}</option>
                        ))}
                    </select>

                    <select
                        value={position}
                        onChange={(e) => setPosition(e.target.value)}
                        className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:bg-white focus:border-blue-500 outline-none max-w-[180px]"
                    >
                        <option value="">All Positions</option>
                        {positions.map(p => (
                            <option key={p} value={p}>{p}</option>
                        ))}
                    </select>

                    <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:bg-white focus:border-blue-500 outline-none"
                    >
                        <option value="">All Status</option>
                        <option value="Active">Active</option>
                        <option value="On Leave">On Leave</option>
                        <option value="Retired">Retired</option>
                        <option value="Suspended">Suspended</option>
                    </select>
                </div>
            </div>

            {/* 4. Compact Staff Table */}
            <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
                {loading ? (
                    <div className="py-16 text-center text-gray-400">
                        <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                        <p className="text-xs font-bold text-gray-500">Loading staff registry...</p>
                    </div>
                ) : staff.length === 0 ? (
                    <div className="py-16 px-4 text-center">
                        <div className="w-12 h-12 bg-gray-50 text-gray-400 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-gray-100">
                            <FaUsers size={20} />
                        </div>
                        <h3 className="text-sm font-black text-gray-800">No Staff Found</h3>
                        <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                            No staff members match the current search query or applied filters.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/80 border-b border-gray-200/80">
                                    <th className="py-2.5 px-4 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Staff Member
                                    </th>
                                    <th className="py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Category
                                    </th>
                                    <th className="py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Department
                                    </th>
                                    <th className="py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Position
                                    </th>
                                    <th className="py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Joined
                                    </th>
                                    <th className="py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Status
                                    </th>
                                    <th className="py-2.5 px-4 text-gray-600 font-black uppercase tracking-wider text-[10px] text-right">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {staff.map(member => {
                                    const isTeaching = member.role === 'faculty' || member.category === 'Teaching Staff';
                                    const statusVal = member.employmentStatus || 'Active';

                                    return (
                                        <tr key={member._id} className="hover:bg-blue-50/20 transition-colors">
                                            {/* Staff Member */}
                                            <td className="py-2.5 px-4">
                                                <div className="flex items-center gap-2.5">
                                                    <div className={`w-7 h-7 rounded-lg font-black text-xs flex items-center justify-center shrink-0 ${
                                                        isTeaching
                                                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-100'
                                                            : 'bg-blue-50 text-blue-700 border border-blue-100'
                                                    }`}>
                                                        {member.name?.charAt(0) || 'S'}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-bold text-gray-900 leading-tight truncate">
                                                            {member.name}
                                                        </p>
                                                        <p className="text-[11px] text-gray-400 font-medium truncate mt-0.5">
                                                            {member.staffId || 'No ID'} · {member.email}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Category */}
                                            <td className="py-2.5 px-3">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                                    isTeaching
                                                        ? 'bg-indigo-50 text-indigo-700 border-indigo-100'
                                                        : 'bg-purple-50 text-purple-700 border-purple-100'
                                                }`}>
                                                    {member.category || (isTeaching ? 'Teaching Staff' : 'Non-Teaching Staff')}
                                                </span>
                                            </td>

                                            {/* Department */}
                                            <td className="py-2.5 px-3 font-semibold text-gray-700">
                                                {member.department || member.staffDepartment || '—'}
                                            </td>

                                            {/* Position */}
                                            <td className="py-2.5 px-3 font-semibold text-gray-700">
                                                {member.position || member.facultyPosition || member.staffPosition || '—'}
                                            </td>

                                            {/* Joined */}
                                            <td className="py-2.5 px-3 text-gray-500 font-medium">
                                                {member.joiningDate ? new Date(member.joiningDate).toLocaleDateString('en-IN') : '—'}
                                            </td>

                                            {/* Status */}
                                            <td className="py-2.5 px-3">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                                    STATUS_PILL_STYLES[statusVal] || STATUS_PILL_STYLES.Active
                                                }`}>
                                                    {statusVal}
                                                </span>
                                            </td>

                                            {/* Actions */}
                                            <td className="py-2.5 px-4 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {/* View Only Action: Eye Icon Only with title and aria-label */}
                                                    <button
                                                        type="button"
                                                        onClick={() => openViewProfile(member)}
                                                        title="View Staff Profile"
                                                        aria-label="View Staff Profile"
                                                        className="p-1.5 text-gray-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                                    >
                                                        <FaEye size={13} />
                                                    </button>

                                                    {/* Deactivate Action */}
                                                    {statusVal !== 'Retired' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => deactivate(member)}
                                                            title="Deactivate Staff"
                                                            aria-label="Deactivate Staff"
                                                            className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                                        >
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
                )}
            </div>

            {/* 5. Compact Staff Profile & Edit Dialog (AdminModal) */}
            {selectedMember && (
                <AdminModal
                    isOpen={Boolean(selectedMember)}
                    onClose={() => setSelectedMember(null)}
                    title={selectedMember.name}
                    subtitle={`${selectedMember.staffId || 'No ID'} · ${selectedMember.position || selectedMember.staffPosition || selectedMember.facultyPosition || 'Staff Member'}`}
                    category="STAFF PROFILE"
                    icon={<FaUserTie className="text-blue-600" />}
                    size="lg"
                    footer={
                        !isEditing ? (
                            <div className="flex items-center justify-between w-full">
                                <button
                                    type="button"
                                    onClick={() => setSelectedMember(null)}
                                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                                >
                                    Close
                                </button>
                                <button
                                    type="button"
                                    onClick={handleStartEdit}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
                                >
                                    <FaEdit size={12} />
                                    <span>Edit Staff Profile</span>
                                </button>
                            </div>
                        ) : null
                    }
                >
                    {!isEditing ? (
                        <div className="space-y-4">
                            {/* Information Grid */}
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Category</p>
                                    <p className="text-xs font-bold text-gray-800 mt-0.5 truncate">
                                        {selectedMember.category || (selectedMember.role === 'faculty' ? 'Teaching Staff' : 'Non-Teaching Staff')}
                                    </p>
                                </div>

                                <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Department</p>
                                    <p className="text-xs font-bold text-gray-800 mt-0.5 truncate">
                                        {selectedMember.department || selectedMember.staffDepartment || '—'}
                                    </p>
                                </div>

                                <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Position</p>
                                    <p className="text-xs font-bold text-gray-800 mt-0.5 truncate">
                                        {selectedMember.position || selectedMember.facultyPosition || selectedMember.staffPosition || '—'}
                                    </p>
                                </div>

                                <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Employment Type</p>
                                    <p className="text-xs font-bold text-gray-800 mt-0.5 truncate">
                                        {selectedMember.staffType || selectedMember.employmentType || 'Permanent / Full Time'}
                                    </p>
                                </div>

                                <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Joined</p>
                                    <p className="text-xs font-bold text-gray-800 mt-0.5 truncate">
                                        {selectedMember.joiningDate ? new Date(selectedMember.joiningDate).toLocaleDateString('en-IN') : '—'}
                                    </p>
                                </div>

                                <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Status</p>
                                    <p className="text-xs font-bold text-emerald-700 mt-0.5 truncate">
                                        {selectedMember.employmentStatus || 'Active'}
                                    </p>
                                </div>
                            </div>

                            {/* Contact Details */}
                            <div className="space-y-2 pt-1 border-t border-gray-100">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                                    Contact & Location
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                    <div className="p-2.5 bg-gray-50 rounded-xl border border-gray-100 flex items-center gap-2.5">
                                        <FaEnvelope className="text-blue-600 shrink-0" size={12} />
                                        <span className="font-semibold text-gray-800 truncate">{selectedMember.email}</span>
                                    </div>
                                    <div className="p-2.5 bg-gray-50 rounded-xl border border-gray-100 flex items-center gap-2.5">
                                        <FaPhone className="text-blue-600 shrink-0" size={12} />
                                        <span className="font-semibold text-gray-800 truncate">{selectedMember.phoneNumber || 'Not provided'}</span>
                                    </div>
                                    <div className="p-2.5 bg-gray-50 rounded-xl border border-gray-100 flex items-center gap-2.5">
                                        <FaBuilding className="text-blue-600 shrink-0" size={12} />
                                        <span className="font-semibold text-gray-800 truncate">{selectedMember.officeLocation || 'Office location unassigned'}</span>
                                    </div>
                                    <div className="p-2.5 bg-gray-50 rounded-xl border border-gray-100 flex items-center gap-2.5">
                                        <FaMapMarkerAlt className="text-blue-600 shrink-0" size={12} />
                                        <span className="font-semibold text-gray-800 truncate">{selectedMember.officeRoomNumber ? `Room ${selectedMember.officeRoomNumber}` : 'Room unassigned'}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <form onSubmit={saveEdit} className="space-y-3.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                        Phone Number
                                    </label>
                                    <input
                                        type="text"
                                        value={editForm.phoneNumber}
                                        onChange={(e) => setEditForm({ ...editForm, phoneNumber: e.target.value })}
                                        placeholder="e.g. 98765 43210"
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-blue-500 outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                        Personal Email
                                    </label>
                                    <input
                                        type="email"
                                        value={editForm.personalEmail}
                                        onChange={(e) => setEditForm({ ...editForm, personalEmail: e.target.value })}
                                        placeholder="optional personal email"
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-blue-500 outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                        Office Location
                                    </label>
                                    <input
                                        type="text"
                                        value={editForm.officeLocation}
                                        onChange={(e) => setEditForm({ ...editForm, officeLocation: e.target.value })}
                                        placeholder="e.g. Admin Block 102"
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-blue-500 outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                        Office Room No.
                                    </label>
                                    <input
                                        type="text"
                                        value={editForm.officeRoomNumber}
                                        onChange={(e) => setEditForm({ ...editForm, officeRoomNumber: e.target.value })}
                                        placeholder="e.g. A-102"
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-blue-500 outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                        Shift Timing
                                    </label>
                                    <input
                                        type="text"
                                        value={editForm.shiftTiming}
                                        onChange={(e) => setEditForm({ ...editForm, shiftTiming: e.target.value })}
                                        placeholder="e.g. 9:30 AM – 4:20 PM"
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-blue-500 outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                        Employment Status
                                    </label>
                                    <select
                                        value={editForm.employmentStatus}
                                        onChange={(e) => setEditForm({ ...editForm, employmentStatus: e.target.value })}
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:bg-white focus:border-blue-500 outline-none"
                                    >
                                        <option value="Active">Active</option>
                                        <option value="On Leave">On Leave</option>
                                        <option value="Retired">Retired</option>
                                        <option value="Suspended">Suspended</option>
                                    </select>
                                </div>
                            </div>

                            <p className="text-[10px] text-gray-500 bg-amber-50/70 border border-amber-200/60 rounded-xl p-2.5">
                                Authority note: Payroll, salary and account credentials are not managed here. These are non-sensitive operational details only.
                            </p>

                            <div className="flex justify-end gap-2.5 pt-3 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setIsEditing(false)}
                                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-60 cursor-pointer"
                                >
                                    <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                                </button>
                            </div>
                        </form>
                    )}
                </AdminModal>
            )}
        </div>
    );
};

export default StaffManagement;