import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { 
    FaRobot, FaShieldAlt, FaSync, FaCheckCircle, 
    FaLock, FaDatabase, FaToggleOn, FaToggleOff, 
    FaInfoCircle, FaFileAlt, FaTimes, FaExchangeAlt, FaClock
} from 'react-icons/fa';
import { toast } from 'react-toastify';
import AdminPageHeader from '../../components/Admin/AdminPageHeader';

const API = `${API_BASE_URL}/api/ai/admin`;

const AiManagement = () => {
    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };

    const [stats, setStats] = useState(null);
    const [config, setConfig] = useState(null);
    const [logs, setLogs] = useState([]);
    const [totalLogs, setTotalLogs] = useState(0);
    const [page, setPage] = useState(1);
    const [roleFilter, setRoleFilter] = useState('');
    const [authFilter, setAuthFilter] = useState('');
    const [loading, setLoading] = useState(true);
    const [reindexing, setReindexing] = useState(false);
    const [savingConfig, setSavingConfig] = useState(false);

    // Modals
    const [selectedLog, setSelectedLog] = useState(null);
    const [showReindexModal, setShowReindexModal] = useState(false);

    useEffect(() => {
        fetchDashboardData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, roleFilter, authFilter]);

    const fetchDashboardData = async () => {
        setLoading(true);
        try {
            const [statsRes, configRes, logsRes] = await Promise.all([
                axios.get(`${API}/stats`, authConfig),
                axios.get(`${API}/config`, authConfig),
                axios.get(`${API}/logs?page=${page}&limit=10${roleFilter ? `&role=${roleFilter}` : ''}${authFilter ? `&authorizationResult=${authFilter}` : ''}`, authConfig)
            ]);

            setStats(statsRes.data);
            setConfig(configRes.data);
            setLogs(logsRes.data.logs || []);
            setTotalLogs(logsRes.data.total || 0);
        } catch (error) {
            console.error('Failed to load AI Admin data:', error);
            toast.error(error.response?.data?.message || 'Failed to load AI control center data');
        } finally {
            setLoading(false);
        }
    };

    const handleToggleConfig = async (key) => {
        if (!config) return;
        const newConfig = { ...config, [key]: !config[key] };
        setConfig(newConfig);
        setSavingConfig(true);
        try {
            await axios.put(`${API}/config`, newConfig, authConfig);
            toast.success(`Updated ${key} setting`);
        } catch {
            toast.error('Failed to update AI configuration');
            fetchDashboardData();
        } finally {
            setSavingConfig(false);
        }
    };

    const handleConfirmReindex = async () => {
        setShowReindexModal(false);
        setReindexing(true);
        try {
            const res = await axios.post(`${API_BASE_URL}/api/ai/rag/reindex`, {}, authConfig);
            toast.success(res.data.message || 'RAG documents reindexed successfully!');
            fetchDashboardData();
        } catch {
            toast.error('Failed to reindex RAG documents');
        } finally {
            setReindexing(false);
        }
    };

    if (loading && !stats) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="flex flex-col items-center gap-3">
                    <FaSync className="animate-spin text-blue-600 text-3xl" />
                    <p className="text-gray-400 font-bold text-xs uppercase tracking-widest">Loading AI Control Center...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto space-y-8 pb-20">
            {/* Header */}
            <AdminPageHeader
                category="AI COGNITIVE GOVERNANCE"
                title="AI Management & Governance"
                subtitle="Administrative AI Control Center: Authoritative configuration, runtime policy enforcement, RAG knowledge indexing, and system-wide audit telemetry."
                actions={
                    <>
                        <button
                            onClick={() => setShowReindexModal(true)}
                            disabled={reindexing}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl font-semibold text-xs transition border border-indigo-200/80 disabled:opacity-50"
                        >
                            <FaDatabase className={reindexing ? 'animate-spin' : ''} size={11} />
                            <span>{reindexing ? 'Re-indexing RAG...' : 'Re-index Knowledge Base'}</span>
                        </button>
                        <button
                            onClick={fetchDashboardData}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold border border-gray-200/90 rounded-xl shadow-xs transition"
                            title="Refresh dashboard"
                        >
                            <FaSync size={11} className={loading ? 'animate-spin' : ''} />
                            <span>Refresh</span>
                        </button>
                    </>
                }
            />

            {/* Reconciled KPI Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Total & Security Classification */}
                <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">Total Telemetry</span>
                        <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full font-bold text-[10px]">100% Accounted</span>
                    </div>
                    <div>
                        <p className="text-3xl font-black text-gray-900">{stats?.totalRequests ?? 0}</p>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">Total AI queries processed</p>
                    </div>
                    <div className="pt-2 border-t border-gray-100 grid grid-cols-3 gap-1 text-center">
                        <div className="p-1 bg-emerald-50 rounded-lg">
                            <span className="block font-black text-emerald-700 text-xs">{stats?.allowedRequests ?? 0}</span>
                            <span className="text-[9px] font-bold text-emerald-600 uppercase">Authorized</span>
                        </div>
                        <div className="p-1 bg-red-50 rounded-lg">
                            <span className="block font-black text-red-700 text-xs">{stats?.deniedRequests ?? 0}</span>
                            <span className="text-[9px] font-bold text-red-600 uppercase">Denied</span>
                        </div>
                        <div className="p-1 bg-blue-50 rounded-lg">
                            <span className="block font-black text-blue-700 text-xs">{stats?.informationalRequests ?? 0}</span>
                            <span className="text-[9px] font-bold text-blue-600 uppercase">Direct/Info</span>
                        </div>
                    </div>
                </div>

                {/* 2. Action Operations Breakdown */}
                <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">Action Operations</span>
                        <FaExchangeAlt className="text-indigo-500 text-xs" />
                    </div>
                    <div>
                        <p className="text-3xl font-black text-indigo-700">{stats?.actionsExecuted ?? 0}</p>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">Executed write operations</p>
                    </div>
                    <div className="pt-2 border-t border-gray-100 grid grid-cols-2 gap-2 text-center">
                        <div className="p-1 bg-indigo-50 rounded-lg">
                            <span className="block font-black text-indigo-700 text-xs">{stats?.actionsPrepared ?? 0}</span>
                            <span className="text-[9px] font-bold text-indigo-600 uppercase">Prepared/Staged</span>
                        </div>
                        <div className="p-1 bg-gray-50 rounded-lg">
                            <span className="block font-black text-gray-700 text-xs">{stats?.actionsInformational ?? 0}</span>
                            <span className="text-[9px] font-bold text-gray-500 uppercase">Inquiries/None</span>
                        </div>
                    </div>
                </div>

                {/* 3. Knowledge Base & RAG Indexing */}
                <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">RAG Knowledge Base</span>
                        <FaDatabase className="text-purple-500 text-xs" />
                    </div>
                    <div>
                        <p className="text-3xl font-black text-purple-700">{stats?.indexedChunksCount ?? 0}</p>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">Searchable vector chunks</p>
                    </div>
                    <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
                        <span className="text-gray-500 font-semibold">Indexed Sources:</span>
                        <span className="font-mono font-bold text-purple-900 bg-purple-50 px-2 py-0.5 rounded">
                            {stats?.indexedDocsCount ?? 0} documents
                        </span>
                    </div>
                </div>

                {/* 4. Telemetry & Speed */}
                <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">Gateway Latency</span>
                        <FaClock className="text-amber-500 text-xs" />
                    </div>
                    <div>
                        <p className="text-3xl font-black text-amber-700">{stats?.averageLatencyMs ?? 0}<span className="text-sm font-bold text-gray-400 ml-1">ms</span></p>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">Average pipeline response time</p>
                    </div>
                    <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
                        <span className="text-gray-500 font-semibold">Primary Provider:</span>
                        <span className="font-mono font-bold text-gray-800 bg-gray-100 px-2 py-0.5 rounded">
                            {config?.provider || 'local_hybrid'}
                        </span>
                    </div>
                </div>
            </div>

            {/* AI Governance Toggles */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
                <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-6">
                    <div className="flex items-center gap-2 text-gray-900 font-black text-base">
                        <FaShieldAlt className="text-blue-600" />
                        <span>AI Runtime Governance &amp; Feature Switches</span>
                    </div>
                    {savingConfig && <span className="text-xs text-blue-600 font-bold animate-pulse">Saving policy changes...</span>}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {[
                        { key: 'isAiEnabled', label: 'Master AI Assistant Switch', desc: 'Globally enable or disable Ask UniHub AI for all users.' },
                        { key: 'isRagEnabled', label: 'RAG Document Retrieval', desc: 'Enable retrieval from notes, circulars, and syllabus.' },
                        { key: 'isActionExecutionEnabled', label: 'AI Action Execution', desc: 'Allow AI to prepare leaves, complaints, and reservations.' },
                        { key: 'requireConfirmationForActions', label: 'Mandatory Confirmation', desc: 'Require explicit user approval before executing write operations.' },
                        { key: 'isAttendanceAnalyticsEnabled', label: 'Attendance Intelligence', desc: 'Calculate attendance recovery projections and trajectories.' },
                        { key: 'isEducationalAssistantEnabled', label: 'Educational Assistant', desc: 'Enable syllabus concept explanation and GATE/career assistance.' }
                    ].map(toggle => (
                        <div key={toggle.key} className="p-4 bg-gray-50/70 border border-gray-100 rounded-2xl flex items-start justify-between gap-3">
                            <div>
                                <p className="font-bold text-gray-900 text-sm">{toggle.label}</p>
                                <p className="text-xs text-gray-500 mt-1 font-medium">{toggle.desc}</p>
                            </div>
                            <button
                                onClick={() => handleToggleConfig(toggle.key)}
                                className={`text-2xl transition ${config?.[toggle.key] ? 'text-blue-600' : 'text-gray-300'}`}
                            >
                                {config?.[toggle.key] ? <FaToggleOn /> : <FaToggleOff />}
                            </button>
                        </div>
                    ))}
                </div>
            </div>

            {/* Audit Log Explorer */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h3 className="font-black text-gray-900 text-base">AI Audit Trail &amp; Security Logs</h3>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">Click any record to inspect full prompt telemetry, policy decisions, and tool parameters.</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            value={roleFilter}
                            onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
                            className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 outline-none"
                        >
                            <option value="">All Roles</option>
                            <option value="student">Student</option>
                            <option value="faculty">Faculty</option>
                            <option value="staff">Staff</option>
                            <option value="admin">Admin</option>
                        </select>

                        <select
                            value={authFilter}
                            onChange={(e) => { setAuthFilter(e.target.value); setPage(1); }}
                            className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 outline-none"
                        >
                            <option value="">All Auth Verdicts</option>
                            <option value="ALLOWED">Allowed</option>
                            <option value="DENIED">Denied</option>
                        </select>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-100 text-[10px] font-black uppercase tracking-wider text-gray-400">
                                <th className="px-6 py-4">User &amp; Role</th>
                                <th className="px-6 py-4">User Query</th>
                                <th className="px-6 py-4">Intent</th>
                                <th className="px-6 py-4">Tool Requested</th>
                                <th className="px-6 py-4">Auth Verdict</th>
                                <th className="px-6 py-4">Action Status</th>
                                <th className="px-6 py-4">Latency</th>
                                <th className="px-6 py-4">Timestamp</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {logs.map((log) => (
                                <tr 
                                    key={log._id} 
                                    onClick={() => setSelectedLog(log)}
                                    className="hover:bg-blue-50/40 transition cursor-pointer"
                                    title="Click to inspect telemetry details"
                                >
                                    <td className="px-6 py-4 font-bold text-gray-900">
                                        <div>{log.userName}</div>
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                                            {log.position || log.role} · {log.department || 'N/A'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-gray-700 max-w-xs truncate font-medium" title={log.query}>
                                        {log.query}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-md font-mono text-[10px]">
                                            {log.intent}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 font-mono text-gray-600">
                                        {log.toolsRequested?.join(', ') || 'none'}
                                    </td>
                                    <td className="px-6 py-4">
                                        {log.authorizationResult === 'ALLOWED' ? (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full font-bold text-[10px]">
                                                <FaCheckCircle /> Allowed
                                            </span>
                                        ) : log.authorizationResult === 'DENIED' ? (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 text-red-700 border border-red-200 rounded-full font-bold text-[10px]" title={log.denialReason}>
                                                <FaLock /> Denied
                                            </span>
                                        ) : (
                                            <span className="px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full text-[10px]">N/A</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                            log.actionStatus === 'EXECUTED'
                                                ? 'bg-indigo-100 text-indigo-700'
                                                : log.actionStatus === 'PREPARED'
                                                ? 'bg-amber-100 text-amber-700'
                                                : 'bg-gray-100 text-gray-500'
                                        }`}>
                                            {log.actionStatus || 'NONE'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-gray-500 font-mono">
                                        {log.latencyMs ? `${log.latencyMs}ms` : '-'}
                                    </td>
                                    <td className="px-6 py-4 text-gray-400 text-[11px]">
                                        {new Date(log.createdAt).toLocaleString()}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {logs.length === 0 && (
                    <div className="text-center py-12 text-gray-400 text-sm font-medium">
                        No AI audit records match the current filter criteria.
                    </div>
                )}

                {/* Pagination */}
                <div className="p-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                    <span>Showing {logs.length} of {totalLogs} records</span>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                            disabled={page === 1}
                            className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 disabled:opacity-40 rounded-lg font-bold"
                        >
                            Previous
                        </button>
                        <span className="font-bold text-gray-700">Page {page}</span>
                        <button
                            onClick={() => setPage(p => p + 1)}
                            disabled={logs.length < 10}
                            className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 disabled:opacity-40 rounded-lg font-bold"
                        >
                            Next
                        </button>
                    </div>
                </div>
            </div>

            {/* Audit Detail Modal */}
            {selectedLog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto border border-gray-100">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <div className="flex items-center gap-2">
                                <FaFileAlt className="text-blue-600" />
                                <h3 className="font-black text-gray-900 text-base">AI Audit Telemetry Inspector</h3>
                            </div>
                            <button
                                onClick={() => setSelectedLog(null)}
                                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition"
                            >
                                <FaTimes />
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-xs">
                            <div className="p-3 bg-gray-50 rounded-xl space-y-1">
                                <span className="font-bold text-gray-400 uppercase text-[10px]">User &amp; Identity</span>
                                <p className="font-black text-gray-900">{selectedLog.userName}</p>
                                <p className="text-gray-500">{selectedLog.role} · {selectedLog.position || 'Standard'}</p>
                                <p className="text-gray-400">{selectedLog.department || 'No department'}</p>
                            </div>
                            <div className="p-3 bg-gray-50 rounded-xl space-y-1">
                                <span className="font-bold text-gray-400 uppercase text-[10px]">Execution &amp; Security</span>
                                <p className="font-black text-gray-900">Verdict: {selectedLog.authorizationResult}</p>
                                <p className="text-gray-500">Action Status: {selectedLog.actionStatus || 'NONE'}</p>
                                <p className="font-mono text-gray-500">Latency: {selectedLog.latencyMs}ms</p>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <span className="font-bold text-gray-400 uppercase text-[10px]">Full User Prompt</span>
                            <div className="p-3 bg-gray-50 rounded-xl text-xs font-medium text-gray-800 border border-gray-100">
                                {selectedLog.query}
                            </div>
                        </div>

                        {selectedLog.denialReason && (
                            <div className="space-y-1">
                                <span className="font-bold text-red-500 uppercase text-[10px]">Denial Rationale</span>
                                <div className="p-3 bg-red-50 rounded-xl text-xs font-semibold text-red-700 border border-red-200">
                                    {selectedLog.denialReason}
                                </div>
                            </div>
                        )}

                        <div className="space-y-1">
                            <span className="font-bold text-gray-400 uppercase text-[10px]">Tools Requested</span>
                            <div className="p-3 bg-gray-50 rounded-xl font-mono text-xs text-purple-700">
                                {selectedLog.toolsRequested?.length ? selectedLog.toolsRequested.join(', ') : 'None (Direct Conversational Response)'}
                            </div>
                        </div>

                        <div className="space-y-1">
                            <span className="font-bold text-gray-400 uppercase text-[10px]">Timestamp &amp; Record ID</span>
                            <div className="flex items-center justify-between text-[11px] text-gray-400 pt-1">
                                <span>Recorded: {new Date(selectedLog.createdAt).toLocaleString()}</span>
                                <span className="font-mono">{selectedLog._id}</span>
                            </div>
                        </div>

                        <div className="flex justify-end pt-2">
                            <button
                                onClick={() => setSelectedLog(null)}
                                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition"
                            >
                                Close Inspector
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* RAG Reindexing Confirmation Modal */}
            {showReindexModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-indigo-100">
                        <div className="flex items-center gap-3 text-indigo-600">
                            <FaDatabase className="text-2xl shrink-0" />
                            <h3 className="font-black text-gray-900 text-base">Re-index Knowledge Base</h3>
                        </div>
                        <p className="text-xs text-gray-600 leading-relaxed">
                            This operation parses all approved study notes, official circulars, and academic calendar documents across all university departments, generates fresh semantic chunks, and persists them into the DocumentChunk index.
                        </p>
                        <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-xl flex items-center gap-2 text-xs text-indigo-800">
                            <FaInfoCircle className="shrink-0" />
                            <span>This runs asynchronously and does not interrupt active user queries.</span>
                        </div>
                        <div className="flex justify-end gap-3 pt-2">
                            <button
                                onClick={() => setShowReindexModal(false)}
                                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmReindex}
                                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-md shadow-indigo-500/20"
                            >
                                Start Re-indexing
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AiManagement;
