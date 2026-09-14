import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
    FaDesktop, FaHistory, FaSearch, FaFilter, FaEye, FaTimes,
    FaKey, FaUserEdit, FaUserCheck, FaUserShield, FaClock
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
    btnActionEye,
    btnSecondary,
    modalBackdrop,
    modalPanel
} from './ITAdminShared';

const ACTION_COLORS = {
    USER_REGISTERED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    USER_UPDATED: 'bg-blue-50 text-blue-700 border-blue-200',
    STATUS_CHANGED: 'bg-amber-50 text-amber-700 border-amber-200',
    PASSWORD_RESET: 'bg-purple-50 text-purple-700 border-purple-200',
    ROLE_PERMISSIONS_CHANGED: 'bg-rose-50 text-rose-700 border-rose-200'
};

const MonitorActivity = () => {
    const [logs, setLogs] = useState([]);
    const [counts, setCounts] = useState({ total: 0, passwordResets: 0, userUpdates: 0, statusChanges: 0 });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);

    // Filters
    const [search, setSearch] = useState('');
    const [actionFilter, setActionFilter] = useState('All');
    const [roleFilter, setRoleFilter] = useState('All');

    // Selected Log Modal
    const [selectedLog, setSelectedLog] = useState(null);

    const config = useAuthConfig();

    const fetchLogs = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const params = {};
            if (search.trim()) params.search = search.trim();
            if (actionFilter !== 'All') params.action = actionFilter;
            if (roleFilter !== 'All') params.role = roleFilter;

            const res = await axios.get(`${IT_API}/activity`, { ...config, params });
            setLogs(res.data.logs || []);
            if (res.data.counts) setCounts(res.data.counts);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load activity logs.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [search, actionFilter, roleFilter]);

    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    const summaryItems = [
        { label: 'Total Events', value: counts.total || logs.length, icon: <FaHistory />, sub: 'Recorded operations' },
        { label: 'User Updates', value: counts.userUpdates || 0, color: 'text-blue-600', icon: <FaUserEdit />, sub: 'Profile modifications' },
        { label: 'Password Resets', value: counts.passwordResets || 0, color: 'text-purple-600', icon: <FaKey />, sub: 'Security recovery' },
        { label: 'Status Changes', value: counts.statusChanges || 0, color: 'text-amber-600', icon: <FaUserCheck />, sub: 'State transitions' }
    ];

    return (
        <div className="space-y-4">
            <ITPageHeader
                title="Monitor Activity"
                subtitle="Real-time audit trails of user lifecycle events, credential resets, and administrative operations."
                onRefresh={() => fetchLogs(true)}
                refreshing={refreshing}
            />

            <ITSummaryStrip items={summaryItems} />

            {/* Filter Toolbar */}
            <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-2xs flex flex-col md:flex-row items-center gap-3">
                <div className="relative flex-1 w-full">
                    <FaSearch className="absolute left-3 top-2.5 text-gray-400 text-xs" />
                    <input
                        type="text"
                        placeholder="Search by actor, target user name, email, or IP address..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className={`${inputCls} pl-8`}
                    />
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto">
                    <select
                        value={actionFilter}
                        onChange={(e) => setActionFilter(e.target.value)}
                        className={`${selectCls} md:w-44`}
                    >
                        <option value="All">All Actions</option>
                        <option value="USER_UPDATED">User Updated</option>
                        <option value="PASSWORD_RESET">Password Reset</option>
                        <option value="STATUS_CHANGED">Status Changed</option>
                        <option value="USER_REGISTERED">User Registered</option>
                        <option value="ROLE_PERMISSIONS_CHANGED">Role / Permissions</option>
                    </select>

                    <select
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value)}
                        className={`${selectCls} md:w-36`}
                    >
                        <option value="All">All Roles</option>
                        <option value="student">Student</option>
                        <option value="faculty">Faculty</option>
                        <option value="staff">Staff</option>
                        <option value="admin">Admin</option>
                    </select>
                </div>
            </div>

            {/* Activity Table */}
            <div className="bg-white rounded-lg border border-gray-200 shadow-2xs overflow-hidden">
                <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                    <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                        Audit Log Records ({logs.length})
                    </h2>
                </div>

                {loading ? (
                    <ITLoadingState message="Loading activity audit trail..." />
                ) : error ? (
                    <ITErrorState message={error} onRetry={() => fetchLogs(true)} />
                ) : logs.length === 0 ? (
                    <ITEmptyState
                        title="No activity records match your criteria"
                        message="Activity events will be recorded here as users sign in, profiles update, or passwords reset."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/70 text-gray-600 font-semibold border-b border-gray-200">
                                    <th className="py-2.5 px-3">Timestamp</th>
                                    <th className="py-2.5 px-3">Actor / Admin</th>
                                    <th className="py-2.5 px-3">Action</th>
                                    <th className="py-2.5 px-3">Target User</th>
                                    <th className="py-2.5 px-3">Changes / Details</th>
                                    <th className="py-2.5 px-3">IP Address</th>
                                    <th className="py-2.5 px-3 text-center w-16">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {logs.map((log) => {
                                    const actionCls = ACTION_COLORS[log.action] || 'bg-gray-50 text-gray-700 border-gray-200';
                                    const fieldsCount = log.changedFields?.length || 0;

                                    return (
                                        <tr key={log._id} className="hover:bg-gray-50/80 transition-colors">
                                            <td className="py-2 px-3 whitespace-nowrap">
                                                <div className="font-semibold text-gray-900">{new Date(log.createdAt).toLocaleDateString()}</div>
                                                <div className="text-[10px] text-gray-400 font-mono">
                                                    {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                                </div>
                                            </td>
                                            <td className="py-2 px-3">
                                                <div className="font-semibold text-gray-900">{log.actor?.name || 'Administrator'}</div>
                                                <div className="text-[10px] text-gray-500 font-mono truncate max-w-[140px]">{log.actor?.email}</div>
                                            </td>
                                            <td className="py-2 px-3">
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border inline-block ${actionCls}`}>
                                                    {log.action}
                                                </span>
                                            </td>
                                            <td className="py-2 px-3">
                                                <div className="font-semibold text-gray-900">{log.targetUser?.name || '—'}</div>
                                                <div className="text-[10px] text-gray-500 font-mono truncate max-w-[140px]">{log.targetUser?.email}</div>
                                            </td>
                                            <td className="py-2 px-3 text-gray-600">
                                                {fieldsCount > 0 ? (
                                                    <span className="text-[11px] font-medium text-gray-700">
                                                        {log.changedFields.map(f => f.field).join(', ')}
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-400 text-[11px]">No field diff</span>
                                                )}
                                            </td>
                                            <td className="py-2 px-3 font-mono text-[11px] text-gray-500">
                                                {log.ipAddress || '127.0.0.1'}
                                            </td>
                                            <td className="py-2 px-3 text-center">
                                                <button
                                                    onClick={() => setSelectedLog(log)}
                                                    className={btnActionEye}
                                                    title="View event details"
                                                    aria-label="View event details"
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

            {/* Event Details Modal */}
            {selectedLog && (
                <div className={modalBackdrop} onClick={() => setSelectedLog(null)} role="dialog" aria-modal="true">
                    <div className={`${modalPanel} max-w-xl my-6`} onClick={(e) => e.stopPropagation()}>
                        <div className="px-5 py-3.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${ACTION_COLORS[selectedLog.action] || 'bg-gray-100 text-gray-700'}`}>
                                    {selectedLog.action}
                                </span>
                                <h3 className="text-xs font-bold text-gray-800">Event Audit Record</h3>
                            </div>
                            <button onClick={() => setSelectedLog(null)} className="text-gray-400 hover:text-gray-700 p-1">
                                <FaTimes />
                            </button>
                        </div>

                        <div className="p-5 space-y-3 text-xs overflow-y-auto">
                            <div className="grid grid-cols-2 gap-2">
                                <div className="p-2.5 bg-gray-50 rounded border border-gray-100">
                                    <div className="text-[10px] text-gray-400 font-bold uppercase">Actor</div>
                                    <div className="font-semibold text-gray-900 mt-0.5">{selectedLog.actor?.name || 'Administrator'}</div>
                                    <div className="text-[10px] font-mono text-gray-500">{selectedLog.actor?.email}</div>
                                </div>

                                <div className="p-2.5 bg-gray-50 rounded border border-gray-100">
                                    <div className="text-[10px] text-gray-400 font-bold uppercase">Target User</div>
                                    <div className="font-semibold text-gray-900 mt-0.5">{selectedLog.targetUser?.name || '—'}</div>
                                    <div className="text-[10px] font-mono text-gray-500">{selectedLog.targetUser?.email}</div>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-[11px]">
                                <div className="p-2 bg-gray-50 rounded border border-gray-100">
                                    <span className="text-gray-400 font-semibold block text-[10px] uppercase">Timestamp</span>
                                    <span className="font-medium text-gray-700">
                                        {new Date(selectedLog.createdAt).toLocaleString()}
                                    </span>
                                </div>
                                <div className="p-2 bg-gray-50 rounded border border-gray-100">
                                    <span className="text-gray-400 font-semibold block text-[10px] uppercase">Source IP</span>
                                    <span className="font-mono text-gray-700">
                                        {selectedLog.ipAddress || 'Internal / Local'}
                                    </span>
                                </div>
                            </div>

                            {/* Changed Fields Diffs */}
                            <div>
                                <h4 className="text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1.5">
                                    State Changes ({selectedLog.changedFields?.length || 0})
                                </h4>
                                {!selectedLog.changedFields || selectedLog.changedFields.length === 0 ? (
                                    <div className="p-3 text-center text-gray-400 bg-gray-50 rounded border border-gray-100">
                                        No explicit field diffs captured for this event.
                                    </div>
                                ) : (
                                    <div className="border border-gray-200 rounded-lg overflow-hidden divide-y divide-gray-100">
                                        {selectedLog.changedFields.map((f, i) => (
                                            <div key={i} className="p-2.5 bg-white text-xs">
                                                <div className="font-mono font-bold text-blue-700">{f.field}</div>
                                                <div className="grid grid-cols-2 gap-2 mt-1">
                                                    <div className="p-1.5 bg-rose-50/70 text-rose-800 rounded text-[11px] font-mono break-all">
                                                        <span className="text-[9px] text-rose-500 font-bold block uppercase">Previous:</span>
                                                        {f.oldValue !== undefined && f.oldValue !== null ? String(f.oldValue) : 'null'}
                                                    </div>
                                                    <div className="p-1.5 bg-emerald-50/70 text-emerald-800 rounded text-[11px] font-mono break-all">
                                                        <span className="text-[9px] text-emerald-500 font-bold block uppercase">New Value:</span>
                                                        {f.newValue !== undefined && f.newValue !== null ? String(f.newValue) : 'null'}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="px-5 py-3 border-t border-gray-200 bg-gray-50/70 flex items-center justify-end">
                            <button onClick={() => setSelectedLog(null)} className={btnSecondary}>
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MonitorActivity;
