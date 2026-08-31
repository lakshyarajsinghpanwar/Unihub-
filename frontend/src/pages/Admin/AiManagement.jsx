import { useState, useEffect } from 'react';
import axios from 'axios';
import { 
    FaRobot, FaShieldAlt, FaSync, FaChartLine, FaCheckCircle, FaTimesCircle, 
    FaLock, FaDatabase, FaLayerGroup, FaFilter, FaToggleOn, FaToggleOff, 
    FaServer, FaClock, FaSearch
} from 'react-icons/fa';
import { toast } from 'react-toastify';

const API = 'http://localhost:5001/api/ai/admin';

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

    useEffect(() => {
        fetchDashboardData();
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
        } catch (error) {
            toast.error('Failed to update AI configuration');
            fetchDashboardData();
        } finally {
            setSavingConfig(false);
        }
    };

    const handleReindexRag = async () => {
        setReindexing(true);
        try {
            const res = await axios.post('http://localhost:5001/api/ai/rag/reindex', {}, authConfig);
            toast.success(res.data.message || 'RAG reindexed successfully!');
            fetchDashboardData();
        } catch (error) {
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
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-lg shadow-blue-500/30">
                            <FaRobot size={24} />
                        </div>
                        <div>
                            <h1 className="text-3xl font-black text-gray-900 tracking-tight">AI Management & Governance</h1>
                            <p className="text-gray-500 font-medium text-sm">Super Admin Control Center for UniHub AI, RAG Knowledge, and Audit Trails.</p>
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={handleReindexRag}
                        disabled={reindexing}
                        className="px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl font-bold text-xs transition flex items-center gap-2 border border-indigo-200"
                    >
                        <FaDatabase className={reindexing ? 'animate-spin' : ''} />
                        <span>{reindexing ? 'Re-indexing RAG...' : 'Re-index Study Notes & Circulars'}</span>
                    </button>
                    <button
                        onClick={fetchDashboardData}
                        className="p-2.5 bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 rounded-xl transition"
                        title="Refresh dashboard"
                    >
                        <FaSync />
                    </button>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">Total Queries</p>
                    <p className="text-2xl font-black text-gray-900">{stats?.totalRequests || 0}</p>
                    <p className="text-xs text-blue-600 font-bold mt-1">Processed by AI Gateway</p>
                </div>
                <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">Authorized</p>
                    <div className="flex items-center gap-2">
                        <p className="text-2xl font-black text-emerald-600">{stats?.allowedRequests || 0}</p>
                        <FaCheckCircle className="text-emerald-500" />
                    </div>
                    <p className="text-xs text-emerald-600 font-bold mt-1">Passed Security Layer</p>
                </div>
                <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">Blocked / Denied</p>
                    <div className="flex items-center gap-2">
                        <p className="text-2xl font-black text-red-500">{stats?.deniedRequests || 0}</p>
                        <FaLock className="text-red-400" />
                    </div>
                    <p className="text-xs text-red-500 font-bold mt-1">Cross-Role Boundaries Enforced</p>
                </div>
                <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">Actions Executed</p>
                    <p className="text-2xl font-black text-indigo-600">{stats?.actionsExecuted || 0}</p>
                    <p className="text-xs text-indigo-500 font-bold mt-1">Confirmed Write Operations</p>
                </div>
                <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">Indexed RAG Chunks</p>
                    <p className="text-2xl font-black text-purple-600">{stats?.indexedChunksCount || 0}</p>
                    <p className="text-xs text-purple-500 font-bold mt-1">Searchable Knowledge</p>
                </div>
            </div>

            {/* AI Governance Toggles */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
                <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-6">
                    <div className="flex items-center gap-2 text-gray-900 font-black text-base">
                        <FaShieldAlt className="text-blue-600" />
                        <span>AI Runtime Governance & Feature Switches</span>
                    </div>
                    {savingConfig && <span className="text-xs text-blue-600 font-bold animate-pulse">Saving changes...</span>}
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
                        <h3 className="font-black text-gray-900 text-base">AI Audit Trail & Security Logs</h3>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">Real-time immutable log of every prompt, authorization verdict, and tool execution.</p>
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
                                <th className="px-6 py-4">User & Role</th>
                                <th className="px-6 py-4">User Query</th>
                                <th className="px-6 py-4">Intent</th>
                                <th className="px-6 py-4">Tool Requested</th>
                                <th className="px-6 py-4">Auth Verdict</th>
                                <th className="px-6 py-4">Latency</th>
                                <th className="px-6 py-4">Timestamp</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {logs.map((log) => (
                                <tr key={log._id} className="hover:bg-gray-50/50 transition">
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
        </div>
    );
};

export default AiManagement;
