import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
    FaUsers, FaUserCheck, FaUserSlash, FaUserGraduate, FaChalkboardTeacher,
    FaUserShield, FaSearch, FaTimes, FaLockOpen, FaEye, FaHistory,
    FaEnvelope, FaPhone, FaBuilding, FaIdCard, FaClock, FaCheckCircle
} from 'react-icons/fa';
import {
    IT_API,
    ITPageHeader,
    ITSummaryStrip,
    ITStatusPill,
    ITRolePill,
    ITLoadingState,
    ITEmptyState,
    ITErrorState,
    useAuthConfig,
    inputCls,
    selectCls,
    btnPrimary,
    btnSecondary,
    btnDanger,
    btnActionEye,
    modalBackdrop,
    modalPanel
} from './ITAdminShared';

const ManageUsers = () => {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);

    // Filters
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('All');
    const [statusFilter, setStatusFilter] = useState('All');

    // Selected User Modal
    const [selectedUser, setSelectedUser] = useState(null);
    const [userAuditLogs, setUserAuditLogs] = useState([]);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [actionSuccess, setActionSuccess] = useState(null);

    const config = useAuthConfig();

    const fetchUsers = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const params = {};
            if (search.trim()) params.search = search.trim();
            if (roleFilter !== 'All') params.role = roleFilter;
            if (statusFilter !== 'All') params.status = statusFilter;

            const res = await axios.get(`${IT_API}/users`, { ...config, params });
            setUsers(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load user directory.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [search, roleFilter, statusFilter]);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    const handleViewUser = async (user) => {
        setSelectedUser(user);
        setActionSuccess(null);
        setLoadingDetails(true);
        try {
            const res = await axios.get(`${IT_API}/users/${user._id}`, config);
            setSelectedUser(res.data.user || user);
            setUserAuditLogs(res.data.auditHistory || []);
        } catch (err) {
            console.error('Failed to load user details:', err);
        } finally {
            setLoadingDetails(false);
        }
    };

    const handleUpdateStatus = async (newStatus, unlock = false) => {
        if (!selectedUser) return;
        setActionLoading(true);
        setActionSuccess(null);

        try {
            const res = await axios.put(
                `${IT_API}/users/${selectedUser._id}/status`,
                { status: newStatus, unlock },
                config
            );
            setSelectedUser(res.data.user);
            setActionSuccess(res.data.message || 'Status updated.');
            fetchUsers();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to update user status.');
        } finally {
            setActionLoading(false);
        }
    };

    // Calculate Summary Metrics
    const totalCount = users.length;
    const activeCount = users.filter(u => (!u.lockUntil || new Date(u.lockUntil) <= new Date()) && u.studentStatus !== 'Inactive' && u.studentStatus !== 'Suspended').length;
    const lockedCount = users.filter(u => u.lockUntil && new Date(u.lockUntil) > new Date()).length;
    const studentsCount = users.filter(u => u.role === 'student').length;
    const facultyCount = users.filter(u => u.role === 'faculty').length;
    const staffCount = users.filter(u => u.role === 'staff' || u.role === 'admin').length;

    const summaryItems = [
        { label: 'Total Users', value: totalCount, icon: <FaUsers />, sub: 'Registered accounts' },
        { label: 'Active', value: activeCount, color: 'text-emerald-600', icon: <FaUserCheck />, sub: 'Good standing' },
        { label: 'Locked / Suspended', value: lockedCount, color: lockedCount > 0 ? 'text-rose-600' : 'text-gray-900', icon: <FaUserSlash />, sub: 'Need review' },
        { label: 'Students', value: studentsCount, color: 'text-blue-600', icon: <FaUserGraduate />, sub: 'Enrolled' },
        { label: 'Faculty', value: facultyCount, color: 'text-indigo-600', icon: <FaChalkboardTeacher />, sub: 'Teaching staff' },
        { label: 'Staff & Admin', value: staffCount, color: 'text-purple-600', icon: <FaUserShield />, sub: 'Support & Ops' }
    ];

    return (
        <div className="space-y-4">
            {/* Header */}
            <ITPageHeader
                title="Manage Users"
                subtitle="Central user directory, authorization scopes, and account state management."
                onRefresh={() => fetchUsers(true)}
                refreshing={refreshing}
            />

            {/* KPI Strip */}
            <ITSummaryStrip items={summaryItems} />

            {/* Filter Toolbar */}
            <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-2xs flex flex-col md:flex-row items-center gap-3">
                <div className="relative flex-1 w-full">
                    <FaSearch className="absolute left-3 top-2.5 text-gray-400 text-xs" />
                    <input
                        type="text"
                        placeholder="Search by name, email, enrollment, or staff ID..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className={`${inputCls} pl-8`}
                    />
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto">
                    <select
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value)}
                        className={`${selectCls} md:w-36`}
                    >
                        <option value="All">All Roles</option>
                        <option value="student">Student</option>
                        <option value="faculty">Faculty</option>
                        <option value="staff">Staff</option>
                        <option value="admin">Administrator</option>
                    </select>

                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className={`${selectCls} md:w-36`}
                    >
                        <option value="All">All Statuses</option>
                        <option value="Active">Active</option>
                        <option value="Locked">Locked Out</option>
                        <option value="Inactive">Inactive</option>
                        <option value="Suspended">Suspended</option>
                    </select>
                </div>
            </div>

            {/* Users Table */}
            <div className="bg-white rounded-lg border border-gray-200 shadow-2xs overflow-hidden">
                <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                    <div>
                        <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                            User Directory ({totalCount})
                        </h2>
                    </div>
                </div>

                {loading ? (
                    <ITLoadingState message="Loading user directory from server..." />
                ) : error ? (
                    <ITErrorState message={error} onRetry={() => fetchUsers(true)} />
                ) : users.length === 0 ? (
                    <ITEmptyState
                        title="No users match your criteria"
                        message="Try clearing your search term or selecting a different role filter."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/70 text-gray-600 font-semibold border-b border-gray-200">
                                    <th className="py-2.5 px-3">Name &amp; University Email</th>
                                    <th className="py-2.5 px-3">Role / Scope</th>
                                    <th className="py-2.5 px-3">Identifier</th>
                                    <th className="py-2.5 px-3">Department</th>
                                    <th className="py-2.5 px-3">Account Status</th>
                                    <th className="py-2.5 px-3 text-center w-16">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {users.map((u) => {
                                    const isLocked = u.lockUntil && new Date(u.lockUntil) > new Date();
                                    const identifier = u.enrollmentNo || u.staffId || (u.role === 'admin' ? (u.adminRole || 'Admin') : '—');
                                    const statusDisplay = isLocked ? 'Locked' : (u.studentStatus || 'Active');

                                    return (
                                        <tr key={u._id} className="hover:bg-gray-50/80 transition-colors">
                                            <td className="py-2 px-3">
                                                <div className="font-semibold text-gray-900">{u.name}</div>
                                                <div className="text-[11px] text-gray-500 font-mono truncate max-w-xs">{u.email}</div>
                                            </td>
                                            <td className="py-2 px-3">
                                                <ITRolePill role={u.role} position={u.staffPosition || u.facultyPosition} adminRole={u.adminRole} />
                                            </td>
                                            <td className="py-2 px-3 font-mono font-bold text-blue-700">
                                                {identifier}
                                            </td>
                                            <td className="py-2 px-3 text-gray-700">
                                                {u.department || u.staffDepartment || '—'}
                                            </td>
                                            <td className="py-2 px-3">
                                                <ITStatusPill status={statusDisplay} />
                                                {u.failedLoginAttempts > 0 && (
                                                    <span className="text-[10px] text-rose-500 ml-1.5 font-semibold">
                                                        ({u.failedLoginAttempts} failed)
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-2 px-3 text-center">
                                                <button
                                                    onClick={() => handleViewUser(u)}
                                                    className={btnActionEye}
                                                    title="View user details"
                                                    aria-label="View user details"
                                                >
                                                    <FaEye size={13} />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* User Details Modal */}
            {selectedUser && (
                <div
                    className={modalBackdrop}
                    onClick={() => setSelectedUser(null)}
                    role="dialog"
                    aria-modal="true"
                >
                    <div
                        className={`${modalPanel} max-w-2xl my-6`}
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="px-5 py-3.5 border-b border-gray-200 bg-gray-50/70 flex items-start justify-between gap-3 shrink-0">
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                                        User Details &amp; Authorization
                                    </span>
                                    <ITRolePill role={selectedUser.role} position={selectedUser.staffPosition || selectedUser.facultyPosition} adminRole={selectedUser.adminRole} />
                                    <ITStatusPill status={selectedUser.lockUntil && new Date(selectedUser.lockUntil) > new Date() ? 'Locked' : (selectedUser.studentStatus || 'Active')} />
                                </div>
                                <h2 className="text-base font-bold text-gray-900 mt-1">
                                    {selectedUser.name}
                                </h2>
                                <p className="text-xs text-gray-500 font-mono">
                                    {selectedUser.email}
                                </p>
                            </div>

                            <button
                                onClick={() => setSelectedUser(null)}
                                className="text-gray-400 hover:text-gray-700 hover:bg-gray-100 p-1.5 rounded-md transition-colors"
                                title="Close user details"
                                aria-label="Close user details"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-5 overflow-y-auto space-y-4 flex-1">
                            {actionSuccess && (
                                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold flex items-center gap-2">
                                    <FaCheckCircle className="text-emerald-600" />
                                    <span>{actionSuccess}</span>
                                </div>
                            )}

                            {/* 2-Column Attributes Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                <div className="p-2.5 bg-gray-50/70 rounded-lg border border-gray-100">
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Department / Office</div>
                                    <div className="font-semibold text-gray-800 mt-0.5">{selectedUser.department || selectedUser.staffDepartment || 'General / Central'}</div>
                                </div>

                                <div className="p-2.5 bg-gray-50/70 rounded-lg border border-gray-100">
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Identification Code</div>
                                    <div className="font-semibold font-mono text-blue-700 mt-0.5">
                                        {selectedUser.enrollmentNo || selectedUser.staffId || 'None assigned'}
                                    </div>
                                </div>

                                <div className="p-2.5 bg-gray-50/70 rounded-lg border border-gray-100">
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Phone Number</div>
                                    <div className="font-semibold text-gray-800 mt-0.5">{selectedUser.phoneNumber || 'Not provided'}</div>
                                </div>

                                <div className="p-2.5 bg-gray-50/70 rounded-lg border border-gray-100">
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Account Created</div>
                                    <div className="font-semibold text-gray-800 mt-0.5">{new Date(selectedUser.createdAt).toLocaleDateString()}</div>
                                </div>

                                {selectedUser.course && (
                                    <div className="p-2.5 bg-gray-50/70 rounded-lg border border-gray-100">
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Program / Year</div>
                                        <div className="font-semibold text-gray-800 mt-0.5">{selectedUser.course} · Year {selectedUser.year || '1'} (Sem {selectedUser.semester || '1'})</div>
                                    </div>
                                )}

                                {selectedUser.division && (
                                    <div className="p-2.5 bg-gray-50/70 rounded-lg border border-gray-100">
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Division / Batch</div>
                                        <div className="font-semibold text-gray-800 mt-0.5">Division {selectedUser.division}</div>
                                    </div>
                                )}
                            </div>

                            {/* Security Status Bar */}
                            <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 flex items-center justify-between text-xs">
                                <div>
                                    <div className="font-bold text-gray-800">Security &amp; Lockout State</div>
                                    <div className="text-[11px] text-gray-500 mt-0.5">
                                        Failed Attempts: <span className="font-semibold">{selectedUser.failedLoginAttempts || 0}</span>
                                        {selectedUser.lockUntil && new Date(selectedUser.lockUntil) > new Date() && (
                                            <span className="text-rose-600 font-semibold ml-2">
                                                Locked until: {new Date(selectedUser.lockUntil).toLocaleTimeString()}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {selectedUser.lockUntil && new Date(selectedUser.lockUntil) > new Date() && (
                                    <button
                                        onClick={() => handleUpdateStatus(selectedUser.studentStatus, true)}
                                        disabled={actionLoading}
                                        className={btnPrimary}
                                    >
                                        <FaLockOpen size={11} /> Unlock Account
                                    </button>
                                )}
                            </div>

                            {/* Recent Audit History */}
                            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                                <div className="px-3.5 py-2 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                                    <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wide flex items-center gap-1.5">
                                        <FaHistory className="text-blue-600" /> Recent Audit Events ({userAuditLogs.length})
                                    </h4>
                                </div>
                                {loadingDetails ? (
                                    <div className="p-4 text-center text-xs text-gray-400">Loading audit history...</div>
                                ) : userAuditLogs.length === 0 ? (
                                    <div className="p-4 text-center text-xs text-gray-400">No recent administrative changes recorded for this user.</div>
                                ) : (
                                    <div className="divide-y divide-gray-100 max-h-40 overflow-y-auto text-xs">
                                        {userAuditLogs.map((log) => (
                                            <div key={log._id} className="p-2.5 hover:bg-gray-50 flex items-center justify-between gap-2">
                                                <div>
                                                    <span className="font-semibold text-gray-800">{log.action}</span>
                                                    <span className="text-[10px] text-gray-500 ml-1.5">by {log.actor?.name || 'Administrator'}</span>
                                                </div>
                                                <span className="text-[10px] text-gray-400">{new Date(log.createdAt).toLocaleDateString()}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="px-5 py-3 border-t border-gray-200 bg-gray-50/70 flex items-center justify-end gap-2 shrink-0">
                            <button
                                onClick={() => setSelectedUser(null)}
                                className={btnSecondary}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManageUsers;
