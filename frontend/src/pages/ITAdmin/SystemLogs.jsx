import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
    FaFileAlt, FaHistory, FaSearch, FaFilter, FaEye, FaTimes,
    FaExclamationCircle, FaInfoCircle, FaExclamationTriangle, FaBug
} from 'react-icons/fa';
import {
    IT_API,
    ITPageHeader,
    ITSummaryStrip,
    ITSeverityPill,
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

const SystemLogs = () => {
    const [logs, setLogs] = useState([]);
    const [counts, setCounts] = useState({ total: 0, info: 0, warning: 0, error: 0, critical: 0 });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);

    // Filters
    const [search, setSearch] = useState('');
    const [severityFilter, setSeverityFilter] = useState('All');
    const [moduleFilter, setModuleFilter] = useState('All');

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
            if (severityFilter !== 'All') params.severity = severityFilter;
            if (moduleFilter !== 'All') params.module = moduleFilter;

            const res = await axios.get(`${IT_API}/logs`, { ...config, params });
            setLogs(res.data.logs || []);
            if (res.data.counts) setCounts(res.data.counts);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load system logs.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [search, severityFilter, moduleFilter]);

    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    const summaryItems = [
        { label: 'Total Logs', value: counts.total || logs.length, icon: <FaFileAlt />, sub: 'Runtime events' },
        { label: 'Informational', value: counts.info || 0, color: 'text-blue-600', icon: <FaInfoCircle />, sub: 'Normal operations' },
        { label: 'Warnings', value: counts.warning || 0, color: 'text-amber-600', icon: <FaExclamationTriangle />, sub: 'Threshold alerts' },
        { label: 'Errors', value: counts.error || 0, color: counts.error > 0 ? 'text-rose-600' : 'text-gray-900', icon: <FaExclamationCircle />, sub: 'Service faults' },
        { label: 'Critical', value: counts.critical || 0, color: counts.critical > 0 ? 'text-red-700' : 'text-gray-900', icon: <FaBug />, sub: 'Immediate attention' }
    ];

    return (
        <div className="space-y-4">
            <ITPageHeader
                title="System Logs &amp; Diagnostics"
                subtitle="Runtime application events, service diagnostics, and cluster operational health."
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
                        placeholder="Search log messages, service modules, or user accounts..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className={`${inputCls} pl-8`}
                    />
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto">
                    <select
                        value={severityFilter}
                        onChange={(e) => setSeverityFilter(e.target.value)}
                        className={`${selectCls} md:w-36`}
                    >
                        <option value="All">All Severities</option>
                        <option value="INFO">INFO</option>
                        <option value="WARNING">WARNING</option>
                        <option value="ERROR">ERROR</option>
                        <option value="CRITICAL">CRITICAL</option>
                    </select>

                    <select
                        value={moduleFilter}
                        onChange={(e) => setModuleFilter(e.target.value)}
                        className={`${selectCls} md:w-40`}
                    >
                        <option value="All">All Modules</option>
                        <option value="System">System</option>
                        <option value="Auth">Auth</option>
                        <option value="Database">Database</option>
                        <option value="UserManagement">UserManagement</option>
                        <option value="Backup">Backup</option>
                        <option value="Security">Security</option>
                    </select>
                </div>
            </div>

            {/* Logs Table */}
            <div className="bg-white rounded-lg border border-gray-200 shadow-2xs overflow-hidden">
                <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                    <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                        Log Stream Entries ({logs.length})
                    </h2>
                </div>

                {loading ? (
                    <ITLoadingState message="Loading system logs from database..." />
                ) : error ? (
                    <ITErrorState message={error} onRetry={() => fetchLogs(true)} />
                ) : logs.length === 0 ? (
                    <ITEmptyState
                        title="No system log entries found"
                        message="There are no system log records matching the selected severity or module filters."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/70 text-gray-600 font-semibold border-b border-gray-200">
                                    <th className="py-2.5 px-3">Timestamp</th>
                                    <th className="py-2.5 px-3">Severity</th>
                                    <th className="py-2.5 px-3">Module</th>
                                    <th className="py-2.5 px-3">Message</th>
                                    <th className="py-2.5 px-3">Status</th>
                                    <th className="py-2.5 px-3">Source IP</th>
                                    <th className="py-2.5 px-3 text-center w-16">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {logs.map((log) => (
                                    <tr key={log._id} className="hover:bg-gray-50/80 transition-colors">
                                        <td className="py-2 px-3 whitespace-nowrap text-gray-600">
                                            <div>{new Date(log.timestamp).toLocaleDateString()}</div>
                                            <div className="text-[10px] text-gray-400 font-mono">
                                                {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                            </div>
                                        </td>
                                        <td className="py-2 px-3">
                                            <ITSeverityPill severity={log.level} />
                                        </td>
                                        <td className="py-2 px-3">
                                            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-gray-100 text-gray-700 border border-gray-200">
                                                {log.module}
                                            </span>
                                        </td>
                                        <td className="py-2 px-3 font-medium text-gray-800 max-w-md truncate">
                                            {log.message}
                                        </td>
                                        <td className="py-2 px-3">
                                            <span className="text-[11px] text-gray-600 font-medium">{log.status || '—'}</span>
                                        </td>
                                        <td className="py-2 px-3 font-mono text-[11px] text-gray-500">
                                            {log.ipAddress || '127.0.0.1'}
                                        </td>
                                        <td className="py-2 px-3 text-center">
                                            <button
                                                onClick={() => setSelectedLog(log)}
                                                className={btnActionEye}
                                                title="View log details"
                                                aria-label="View log details"
                                            >
                                                <FaEye size={13} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Log Details Modal */}
            {selectedLog && (
                <div className={modalBackdrop} onClick={() => setSelectedLog(null)} role="dialog" aria-modal="true">
                    <div className={`${modalPanel} max-w-xl my-6`} onClick={(e) => e.stopPropagation()}>
                        <div className="px-5 py-3.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <ITSeverityPill severity={selectedLog.level} />
                                <span className="font-mono text-xs font-bold text-gray-800">{selectedLog.module}</span>
                                <span className="text-gray-400 text-xs">•</span>
                                <span className="text-xs text-gray-500">Log Diagnostic Record</span>
                            </div>
                            <button onClick={() => setSelectedLog(null)} className="text-gray-400 hover:text-gray-700 p-1">
                                <FaTimes />
                            </button>
                        </div>

                        <div className="p-5 space-y-3 text-xs overflow-y-auto">
                            <div>
                                <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Log Message</div>
                                <div className="text-sm font-semibold text-gray-900 mt-0.5">{selectedLog.message}</div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                                <div className="p-2 bg-gray-50 rounded border border-gray-100">
                                    <span className="text-[10px] text-gray-400 font-bold uppercase block">Status</span>
                                    <span className="font-semibold text-gray-800">{selectedLog.status || 'OK'}</span>
                                </div>
                                <div className="p-2 bg-gray-50 rounded border border-gray-100">
                                    <span className="text-[10px] text-gray-400 font-bold uppercase block">Source IP</span>
                                    <span className="font-mono text-gray-800">{selectedLog.ipAddress || 'Local'}</span>
                                </div>
                                <div className="p-2 bg-gray-50 rounded border border-gray-100 col-span-2">
                                    <span className="text-[10px] text-gray-400 font-bold uppercase block">Recorded Timestamp</span>
                                    <span className="text-gray-700 font-medium">{new Date(selectedLog.timestamp).toLocaleString()}</span>
                                </div>
                            </div>

                            {selectedLog.user?.name && (
                                <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-100">
                                    <div className="text-[10px] text-gray-400 font-bold uppercase">Associated User</div>
                                    <div className="font-semibold text-gray-900 mt-0.5">{selectedLog.user.name} ({selectedLog.user.email})</div>
                                    <div className="text-[10px] text-gray-500">Role: {selectedLog.user.role}</div>
                                </div>
                            )}

                            {selectedLog.details && (
                                <div>
                                    <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1">Diagnostic Details</div>
                                    <pre className="p-3 bg-gray-900 text-gray-100 font-mono text-[11px] rounded-lg overflow-x-auto">
                                        {JSON.stringify(selectedLog.details, null, 2)}
                                    </pre>
                                </div>
                            )}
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

export default SystemLogs;
