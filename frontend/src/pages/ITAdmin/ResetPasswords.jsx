import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
    FaKey, FaSearch, FaUserShield, FaCheckCircle, FaExclamationTriangle,
    FaCopy, FaCheck, FaHistory, FaTimes, FaLock, FaLockOpen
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
    btnPrimary,
    btnSecondary,
    btnDanger,
    modalBackdrop,
    modalPanel
} from './ITAdminShared';

const ResetPasswords = () => {
    const [search, setSearch] = useState('');
    const [matchingUsers, setMatchingUsers] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);
    const [customPassword, setCustomPassword] = useState('');
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [loadingReset, setLoadingReset] = useState(false);
    const [resetResult, setResetResult] = useState(null);
    const [resetError, setResetError] = useState(null);
    const [copied, setCopied] = useState(false);

    // Audit trail of password resets
    const [recentResets, setRecentResets] = useState([]);
    const [loadingResets, setLoadingResets] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const config = useAuthConfig();

    const fetchRecentResets = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoadingResets(true);

        try {
            const res = await axios.get(`${IT_API}/activity?action=PASSWORD_RESET&limit=20`, config);
            setRecentResets(res.data.logs || []);
        } catch (err) {
            console.error('Failed to load password reset audit logs:', err);
        } finally {
            setLoadingResets(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchRecentResets();
    }, [fetchRecentResets]);

    // Live search for users
    useEffect(() => {
        const timer = setTimeout(async () => {
            if (!search.trim() || search.trim().length < 2) {
                setMatchingUsers([]);
                return;
            }
            try {
                const res = await axios.get(`${IT_API}/users?search=${encodeURIComponent(search.trim())}`, config);
                setMatchingUsers(Array.isArray(res.data) ? res.data.slice(0, 8) : []);
            } catch (err) {
                console.error('Search error:', err);
            }
        }, 300);

        return () => clearTimeout(timer);
    }, [search]);

    const handleSelectUser = (u) => {
        setSelectedUser(u);
        setMatchingUsers([]);
        setSearch('');
        setResetResult(null);
        setResetError(null);
        setCustomPassword('');
    };

    const handleExecuteReset = async () => {
        if (!selectedUser) return;
        setLoadingReset(true);
        setResetError(null);

        try {
            const payload = { userId: selectedUser._id };
            if (customPassword.trim()) {
                payload.customPassword = customPassword.trim();
            }

            const res = await axios.post(`${IT_API}/reset-password`, payload, config);
            setResetResult(res.data);
            setIsConfirmOpen(false);
            fetchRecentResets();
        } catch (err) {
            setResetError(err.response?.data?.message || 'Failed to execute password reset.');
            setIsConfirmOpen(false);
        } finally {
            setLoadingReset(false);
        }
    };

    const handleCopyPassword = () => {
        if (!resetResult?.tempPassword) return;
        navigator.clipboard.writeText(resetResult.tempPassword);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
    };

    return (
        <div className="space-y-4">
            <ITPageHeader
                title="Reset Passwords"
                subtitle="Execute secure administrative credential resets and unlock student or staff accounts."
                onRefresh={() => fetchRecentResets(true)}
                refreshing={refreshing}
            />

            {/* User Search & Selection Card */}
            <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-2xs">
                <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <FaSearch className="text-blue-600 text-xs" />
                    Target User Lookup
                </h2>
                <div className="relative max-w-xl">
                    <FaSearch className="absolute left-3 top-2.5 text-gray-400 text-xs" />
                    <input
                        type="text"
                        placeholder="Search by student enrollment, staff ID, name, or university email..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className={`${inputCls} pl-8`}
                    />

                    {matchingUsers.length > 0 && (
                        <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-lg border border-gray-200 shadow-lg z-20 max-h-64 overflow-y-auto divide-y divide-gray-100">
                            {matchingUsers.map((u) => (
                                <div
                                    key={u._id}
                                    onClick={() => handleSelectUser(u)}
                                    className="p-2.5 hover:bg-gray-50 cursor-pointer flex items-center justify-between text-xs transition-colors"
                                >
                                    <div>
                                        <div className="font-semibold text-gray-900">{u.name}</div>
                                        <div className="text-[11px] text-gray-500 font-mono">{u.email}</div>
                                    </div>
                                    <div className="text-right">
                                        <ITRolePill role={u.role} position={u.staffPosition || u.facultyPosition} adminRole={u.adminRole} />
                                        <div className="text-[10px] text-gray-400 font-mono mt-0.5">{u.enrollmentNo || u.staffId || ''}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Selected User Overview */}
                {selectedUser && (
                    <div className="mt-4 p-3.5 bg-blue-50/50 rounded-lg border border-blue-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-gray-900">{selectedUser.name}</span>
                                <ITRolePill role={selectedUser.role} position={selectedUser.staffPosition || selectedUser.facultyPosition} adminRole={selectedUser.adminRole} />
                                <ITStatusPill status={selectedUser.lockUntil && new Date(selectedUser.lockUntil) > new Date() ? 'Locked' : (selectedUser.studentStatus || 'Active')} />
                            </div>
                            <div className="text-xs text-gray-600 mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                                <span className="font-mono text-blue-700">{selectedUser.email}</span>
                                <span>•</span>
                                <span>ID: <strong className="font-mono">{selectedUser.enrollmentNo || selectedUser.staffId || 'Central'}</strong></span>
                                <span>•</span>
                                <span>Dept: {selectedUser.department || selectedUser.staffDepartment || 'Central'}</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                onClick={() => setSelectedUser(null)}
                                className={btnSecondary}
                            >
                                Change User
                            </button>
                            <button
                                onClick={() => setIsConfirmOpen(true)}
                                className={btnPrimary}
                            >
                                <FaKey size={11} /> Reset Password
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Error Notification */}
            {resetError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <FaExclamationTriangle className="text-rose-600 text-sm shrink-0" />
                        <span>{resetError}</span>
                    </div>
                    <button onClick={() => setResetError(null)} className="text-rose-500 hover:text-rose-700">
                        <FaTimes />
                    </button>
                </div>
            )}

            {/* Successful Reset Credentials Banner */}
            {resetResult && (
                <div className="bg-emerald-50/80 p-4 rounded-xl border border-emerald-200 shadow-xs space-y-3">
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                            <FaCheckCircle className="text-emerald-600 text-lg" />
                            <div>
                                <h3 className="text-sm font-bold text-emerald-950">
                                    Temporary Credentials Issued
                                </h3>
                                <p className="text-xs text-emerald-800">
                                    Account for <strong>{resetResult.targetUser?.name}</strong> ({resetResult.targetUser?.email}) has been reset and unlocked.
                                </p>
                            </div>
                        </div>
                        <button onClick={() => setResetResult(null)} className="text-emerald-700 hover:text-emerald-900 p-1">
                            <FaTimes />
                        </button>
                    </div>

                    <div className="p-3 bg-white rounded-lg border border-emerald-200 flex items-center justify-between">
                        <div>
                            <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Temporary Password</div>
                            <div className="text-sm font-mono font-black text-gray-900 mt-0.5 tracking-wider">
                                {resetResult.tempPassword}
                            </div>
                        </div>
                        <button
                            onClick={handleCopyPassword}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold flex items-center gap-1.5 transition-colors"
                        >
                            {copied ? <FaCheck size={11} /> : <FaCopy size={11} />}
                            {copied ? 'Copied!' : 'Copy Password'}
                        </button>
                    </div>

                    <p className="text-[11px] text-emerald-700">
                        A security notice has been dispatched to the user's notification feed. Please share these temporary credentials securely with the user.
                    </p>
                </div>
            )}

            {/* Recent Password Reset Audit Logs */}
            <div className="bg-white rounded-lg border border-gray-200 shadow-2xs overflow-hidden">
                <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                    <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                        <FaHistory className="text-blue-600" />
                        Recent Administrative Resets ({recentResets.length})
                    </h3>
                    <span className="text-[11px] text-gray-500 font-medium">Audited credential changes</span>
                </div>

                {loadingResets ? (
                    <ITLoadingState message="Loading password reset audit logs..." />
                ) : recentResets.length === 0 ? (
                    <ITEmptyState
                        title="No password resets on record"
                        message="Administrative password resets performed by the IT Administrator will appear here."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/70 text-gray-600 font-semibold border-b border-gray-200">
                                    <th className="py-2.5 px-3">Target User</th>
                                    <th className="py-2.5 px-3">Role</th>
                                    <th className="py-2.5 px-3">Initiated By</th>
                                    <th className="py-2.5 px-3">IP Address</th>
                                    <th className="py-2.5 px-3 text-right">Timestamp</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {recentResets.map((log) => (
                                    <tr key={log._id} className="hover:bg-gray-50/80 transition-colors">
                                        <td className="py-2 px-3">
                                            <div className="font-semibold text-gray-900">{log.targetUser?.name || '—'}</div>
                                            <div className="text-[11px] text-gray-500 font-mono">{log.targetUser?.email}</div>
                                        </td>
                                        <td className="py-2 px-3">
                                            <ITRolePill role={log.targetUser?.role} />
                                        </td>
                                        <td className="py-2 px-3 text-gray-700">
                                            <span className="font-semibold">{log.actor?.name || 'IT Administrator'}</span>
                                            <span className="text-[10px] text-gray-400 block">{log.actor?.email}</span>
                                        </td>
                                        <td className="py-2 px-3 font-mono text-gray-500 text-[11px]">
                                            {log.ipAddress || 'Internal / Local'}
                                        </td>
                                        <td className="py-2 px-3 text-right text-gray-600">
                                            <div>{new Date(log.createdAt).toLocaleDateString()}</div>
                                            <div className="text-[10px] text-gray-400">{new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Confirmation Modal */}
            {isConfirmOpen && selectedUser && (
                <div className={modalBackdrop} role="dialog" aria-modal="true">
                    <div className={`${modalPanel} max-w-md my-6`} onClick={(e) => e.stopPropagation()}>
                        <div className="px-5 py-3.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                            <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                                <FaKey className="text-amber-500" />
                                Confirm Password Reset
                            </h3>
                            <button onClick={() => setIsConfirmOpen(false)} className="text-gray-400 hover:text-gray-700 p-1">
                                <FaTimes />
                            </button>
                        </div>

                        <div className="p-5 space-y-3 text-xs">
                            <p className="text-gray-700">
                                You are about to administratively reset credentials for:
                            </p>
                            <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-200">
                                <div className="font-bold text-gray-900">{selectedUser.name}</div>
                                <div className="font-mono text-gray-600 text-[11px]">{selectedUser.email}</div>
                                <div className="text-[10px] text-gray-400 mt-1">Role: {selectedUser.role}</div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                                    Custom Temporary Password (Optional)
                                </label>
                                <input
                                    type="text"
                                    placeholder="Leave blank to auto-generate a secure password"
                                    value={customPassword}
                                    onChange={(e) => setCustomPassword(e.target.value)}
                                    className={inputCls}
                                />
                                <p className="text-[10px] text-gray-500 mt-0.5">
                                    If left empty, a cryptographically random temporary password will be created.
                                </p>
                            </div>

                            <div className="p-2 bg-amber-50 rounded border border-amber-200 text-amber-800 text-[11px]">
                                <strong>Audit Notice:</strong> This operation will be logged permanently in the system audit logs with your administrator ID and IP address.
                            </div>
                        </div>

                        <div className="px-5 py-3 border-t border-gray-200 bg-gray-50/70 flex items-center justify-end gap-2">
                            <button
                                onClick={() => setIsConfirmOpen(false)}
                                className={btnSecondary}
                                disabled={loadingReset}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleExecuteReset}
                                disabled={loadingReset}
                                className={btnDanger}
                            >
                                {loadingReset ? 'Resetting...' : 'Confirm & Execute Reset'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ResetPasswords;
