import { useState, useEffect } from 'react';
import API_BASE_URL from '../../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaDatabase, FaServer, FaCheckCircle, FaTimesCircle,
    FaExclamationTriangle, FaSync, FaDownload, FaShieldAlt,
    FaClipboardList, FaTable
} from 'react-icons/fa';
import AdminPageHeader from '../../../components/Admin/AdminPageHeader';

const API = import.meta.env.VITE_API_URL || `${API_BASE_URL}/api`;

const formatBytes = (bytes) => {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let val = bytes;
    while (val >= 1024 && i < units.length - 1) { val /= 1024; i++; }
    return `${val.toFixed(1)} ${units[i]}`;
};

const StatCard = ({ label, value, icon, color = 'indigo' }) => {
    const colorMap = {
        indigo: 'bg-indigo-50 text-indigo-600',
        green:  'bg-green-50 text-green-600',
        amber:  'bg-amber-50 text-amber-600',
        red:    'bg-red-50 text-red-600',
        blue:   'bg-blue-50 text-blue-600',
        purple: 'bg-purple-50 text-purple-600',
    };
    return (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4">
            <div className={`p-3 rounded-xl ${colorMap[color] || colorMap.indigo}`}>
                {icon}
            </div>
            <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">{label}</p>
                <p className="text-xl font-black text-gray-900 mt-0.5">{value ?? '—'}</p>
            </div>
        </div>
    );
};

const DatabaseManagement = () => {
    const [health, setHealth] = useState(null);
    const [stats, setStats] = useState(null);
    const [collections, setCollections] = useState([]);
    const [integrity, setIntegrity] = useState(null);
    const [loadingHealth, setLoadingHealth] = useState(true);
    const [loadingCollections, setLoadingCollections] = useState(true);
    const [loadingIntegrity, setLoadingIntegrity] = useState(false);
    const [loadingBackup, setLoadingBackup] = useState(false);
    const [error, setError] = useState(null);

    const fetchHealth = async () => {
        setLoadingHealth(true);
        try {
            const [hRes, sRes] = await Promise.all([
                axios.get(`${API}/system-admin/db/health`),
                axios.get(`${API}/system-admin/db/stats`)
            ]);
            setHealth(hRes.data);
            setStats(sRes.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load database health.');
        } finally {
            setLoadingHealth(false);
        }
    };

    const fetchCollections = async () => {
        setLoadingCollections(true);
        try {
            const { data } = await axios.get(`${API}/system-admin/db/collections`);
            setCollections(data);
        } catch (err) {
            toast.error('Failed to load collection statistics.');
        } finally {
            setLoadingCollections(false);
        }
    };

    useEffect(() => {
        fetchHealth();
        fetchCollections();
    }, []);

    const handleRefreshAll = () => {
        fetchHealth();
        fetchCollections();
        setIntegrity(null);
    };

    const handleIntegrityCheck = async () => {
        setLoadingIntegrity(true);
        try {
            const { data } = await axios.get(`${API}/system-admin/db/integrity`);
            setIntegrity(data);
            toast.success('Integrity check completed.');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Integrity check failed.');
        } finally {
            setLoadingIntegrity(false);
        }
    };

    const handleBackup = async () => {
        setLoadingBackup(true);
        try {
            const { data } = await axios.post(`${API}/system-admin/db/backup`, {});
            const blob = new Blob([JSON.stringify(data.backup, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `unihub-backup-summary-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
            toast.success('Database summary exported successfully.');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Backup generation failed.');
        } finally {
            setLoadingBackup(false);
        }
    };

    if (loadingHealth && !health) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mx-auto mb-3" />
                    <p className="text-gray-500 text-sm">Connecting to database…</p>
                </div>
            </div>
        );
    }

    if (error && !health) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center bg-red-50 border border-red-200 rounded-2xl p-8 max-w-md">
                    <FaTimesCircle className="text-red-500 text-3xl mx-auto mb-3" />
                    <p className="text-red-700 font-semibold mb-2">Database Error</p>
                    <p className="text-red-500 text-sm mb-4">{error}</p>
                    <button onClick={fetchHealth} className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 transition">
                        Retry
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <AdminPageHeader
                category="DATA ARCHITECTURE"
                title="Database Management"
                subtitle="Read-only database health overview, collection diagnostics, and safe administrative operations."
                actions={
                    <button
                        onClick={handleRefreshAll}
                        disabled={loadingHealth || loadingCollections}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold border border-gray-200/90 rounded-xl shadow-xs transition"
                    >
                        <FaSync size={11} className={(loadingHealth || loadingCollections) ? 'animate-spin' : ''} />
                        <span>Refresh All</span>
                    </button>
                }
            />

            {/* ── READ-ONLY OVERVIEW ─────────────────────────────────────────── */}
            <section>
                <div className="flex items-center gap-2 mb-3">
                    <FaServer className="text-indigo-500" />
                    <h2 className="text-base font-black text-gray-800">Database Overview</h2>
                    <span className="text-xs text-gray-400 font-medium ml-auto">Read-Only Information</span>
                </div>

                {/* Connection banner */}
                {health && (
                    <div className={`flex items-center gap-3 px-4 py-3 rounded-xl mb-4 border ${health.connected ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                        {health.connected
                            ? <FaCheckCircle className="text-green-500 text-lg shrink-0" />
                            : <FaTimesCircle className="text-red-500 text-lg shrink-0" />}
                        <div>
                            <span className="font-black">{health.connected ? 'Connected' : 'Disconnected'}</span>
                            <span className="text-sm ml-3">
                                {health.databaseName} · {health.host}:{health.port}
                            </span>
                        </div>
                        <span className="ml-auto text-xs opacity-60">
                            Checked {health.checkedAt ? new Date(health.checkedAt).toLocaleTimeString() : '—'}
                        </span>
                    </div>
                )}

                {/* Stats grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <StatCard label="DB Name" value={health?.databaseName || '—'} icon={<FaDatabase />} color="indigo" />
                    <StatCard label="Collections" value={stats?.collections ?? '—'} icon={<FaTable />} color="blue" />
                    <StatCard label="Total Documents" value={stats?.objects?.toLocaleString() ?? '—'} icon={<FaClipboardList />} color="purple" />
                    <StatCard label="Data Size" value={formatBytes(stats?.dataSize)} icon={<FaServer />} color="green" />
                </div>

                {/* Collection breakdown */}
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
                        <h3 className="text-sm font-black text-gray-700">Collection Record Counts</h3>
                    </div>
                    {loadingCollections ? (
                        <div className="flex items-center justify-center h-32">
                            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600" />
                        </div>
                    ) : (
                        <div className="divide-y divide-gray-50">
                            {collections.length === 0 && (
                                <div className="px-5 py-8 text-center text-gray-400 text-sm">No collection data available.</div>
                            )}
                            {collections.map((c, idx) => (
                                <div key={idx} className="flex items-center justify-between px-5 py-3 hover:bg-gray-50 transition">
                                    <span className="text-sm font-semibold text-gray-700">{c.label}</span>
                                    <span className={`text-sm font-black tabular-nums ${c.count === null ? 'text-gray-400' : 'text-indigo-700'}`}>
                                        {c.count === null ? 'N/A' : c.count.toLocaleString()}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            {/* ── ADMIN OPERATIONS ──────────────────────────────────────────── */}
            <section>
                <div className="flex items-center gap-2 mb-3">
                    <FaShieldAlt className="text-amber-500" />
                    <h2 className="text-base font-black text-gray-800">Administrative Operations</h2>
                    <span className="text-xs text-gray-400 font-medium ml-auto">Controlled Operations Only</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Integrity Check */}
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                        <div className="flex items-start gap-3 mb-3">
                            <div className="p-2.5 bg-blue-50 rounded-xl text-blue-600">
                                <FaCheckCircle />
                            </div>
                            <div>
                                <h3 className="text-sm font-black text-gray-800">Data Integrity Check</h3>
                                <p className="text-xs text-gray-400 mt-0.5">Scans for orphaned or incomplete records. Read-only — no data is modified.</p>
                            </div>
                        </div>
                        <button
                            onClick={handleIntegrityCheck}
                            disabled={loadingIntegrity}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 transition disabled:opacity-60"
                        >
                            {loadingIntegrity ? <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> : <FaCheckCircle />}
                            {loadingIntegrity ? 'Running Check…' : 'Run Integrity Check'}
                        </button>

                        {integrity && (
                            <div className="mt-4 space-y-1">
                                <div className={`text-xs font-black px-3 py-1.5 rounded-lg mb-2 ${integrity.overallStatus === 'healthy' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
                                    {integrity.overallStatus === 'healthy' ? '✓ All checks passed' : '⚠ Warnings found'}
                                    <span className="ml-2 font-normal opacity-70">{new Date(integrity.checkedAt).toLocaleTimeString()}</span>
                                </div>
                                {integrity.checks.map((c, i) => (
                                    <div key={i} className="flex items-center justify-between text-xs px-2 py-1 rounded">
                                        <span className="text-gray-600">{c.check}</span>
                                        <span className={`font-black ${c.status === 'ok' ? 'text-green-600' : 'text-amber-600'}`}>
                                            {c.count === 0 ? '✓ OK' : `⚠ ${c.count}`}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Backup Export */}
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                        <div className="flex items-start gap-3 mb-3">
                            <div className="p-2.5 bg-emerald-50 rounded-xl text-emerald-600">
                                <FaDownload />
                            </div>
                            <div>
                                <h3 className="text-sm font-black text-gray-800">Export Database Summary</h3>
                                <p className="text-xs text-gray-400 mt-0.5">
                                    Downloads a JSON summary of collection counts and system config.
                                    No passwords or secrets are included.
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={handleBackup}
                            disabled={loadingBackup}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 transition disabled:opacity-60"
                        >
                            {loadingBackup ? <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> : <FaDownload />}
                            {loadingBackup ? 'Generating…' : 'Export Summary'}
                        </button>
                        <div className="mt-3 p-2 bg-gray-50 rounded-lg">
                            <p className="text-xs text-gray-400">
                                <FaShieldAlt className="inline mr-1 text-gray-400" />
                                This export contains statistical summaries only. Database connection strings and user credentials are never included.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Safety notice */}
                <div className="mt-4 flex items-start gap-3 p-4 bg-gray-50 border border-gray-200 rounded-xl">
                    <FaExclamationTriangle className="text-amber-500 shrink-0 mt-0.5" />
                    <div className="text-xs text-gray-500">
                        <strong className="text-gray-700">Safety Notice:</strong> Destructive operations (drop collection, delete all records, reset database) are not available through this interface. 
                        Such operations require direct database access through a secure server-side tool by an authorized infrastructure administrator.
                    </div>
                </div>
            </section>
        </div>
    );
};

export default DatabaseManagement;
