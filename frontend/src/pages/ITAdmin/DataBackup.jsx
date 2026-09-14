import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
    FaDatabase, FaDownload, FaUndo, FaPlus, FaCheckCircle,
    FaExclamationTriangle, FaHdd, FaFileArchive, FaEye, FaTimes
} from 'react-icons/fa';
import {
    IT_API,
    ITPageHeader,
    ITSummaryStrip,
    ITStatusPill,
    ITLoadingState,
    ITEmptyState,
    ITErrorState,
    useAuthConfig,
    btnPrimary,
    btnSecondary,
    btnDanger,
    btnActionEye,
    modalBackdrop,
    modalPanel
} from './ITAdminShared';

const DataBackup = () => {
    const [backups, setBackups] = useState([]);
    const [dbHealth, setDbHealth] = useState(null);
    const [loading, setLoading] = useState(true);
    const [creatingBackup, setCreatingBackup] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [successMsg, setSuccessMsg] = useState(null);

    // Modals
    const [selectedBackup, setSelectedBackup] = useState(null);
    const [restoreTarget, setRestoreTarget] = useState(null);
    const [restoring, setRestoring] = useState(false);

    const config = useAuthConfig();

    const fetchBackups = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const res = await axios.get(`${IT_API}/backups`, config);
            setBackups(res.data.backups || []);
            setDbHealth(res.data.dbHealth || null);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load backup data.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchBackups();
    }, [fetchBackups]);

    const handleCreateBackup = async () => {
        setCreatingBackup(true);
        setError(null);
        setSuccessMsg(null);

        try {
            const res = await axios.post(`${IT_API}/backups`, {}, config);
            setSuccessMsg(res.data.message || 'Database snapshot created successfully.');
            fetchBackups(true);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to create database snapshot.');
        } finally {
            setCreatingBackup(false);
        }
    };

    const handleDownload = (backup) => {
        const token = localStorage.getItem('token');
        window.open(`${IT_API}/backups/${backup._id}/download?token=${token}`, '_blank');
    };

    const handleExecuteRestore = async () => {
        if (!restoreTarget) return;
        setRestoring(true);
        try {
            const res = await axios.post(`${IT_API}/backups/${restoreTarget._id}/restore`, {}, config);
            setSuccessMsg(res.data.message || 'Backup restoration verified.');
            setRestoreTarget(null);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to restore backup archive.');
            setRestoreTarget(null);
        } finally {
            setRestoring(false);
        }
    };

    const formatBytes = (bytes) => {
        if (!bytes) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    };

    const summaryItems = [
        {
            label: 'Database Status',
            value: dbHealth?.status === 'connected' ? 'Healthy' : 'Unknown',
            color: dbHealth?.status === 'connected' ? 'text-emerald-600' : 'text-rose-600',
            icon: <FaDatabase />,
            sub: dbHealth?.databaseName || 'MongoDB'
        },
        {
            label: 'Collections',
            value: dbHealth?.collections || 0,
            icon: <FaHdd />,
            sub: 'Database tables'
        },
        {
            label: 'Total Objects',
            value: dbHealth?.objects ? dbHealth.objects.toLocaleString() : '0',
            icon: <FaFileArchive />,
            sub: 'Documents count'
        },
        {
            label: 'Storage Size',
            value: formatBytes(dbHealth?.storageSize),
            icon: <FaHdd />,
            sub: 'Allocated space'
        },
        {
            label: 'Data Size',
            value: formatBytes(dbHealth?.dataSize),
            icon: <FaDatabase />,
            sub: 'Uncompressed data'
        },
        {
            label: 'Archives Stored',
            value: backups.length,
            color: 'text-blue-600',
            icon: <FaFileArchive />,
            sub: 'Snapshots on disk'
        }
    ];

    return (
        <div className="space-y-4">
            <ITPageHeader
                title="Data Backup &amp; Recovery"
                subtitle="Database snapshot archives, physical storage metrics, and integrity recovery."
                onRefresh={() => fetchBackups(true)}
                refreshing={refreshing}
                rightContent={
                    <button
                        onClick={handleCreateBackup}
                        disabled={creatingBackup}
                        className={btnPrimary}
                    >
                        <FaPlus size={11} />
                        {creatingBackup ? 'Creating Snapshot...' : 'Create Backup Snapshot'}
                    </button>
                }
            />

            <ITSummaryStrip items={summaryItems} />

            {successMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 font-semibold flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <FaCheckCircle className="text-emerald-600" />
                        <span>{successMsg}</span>
                    </div>
                    <button onClick={() => setSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-800">
                        <FaTimes />
                    </button>
                </div>
            )}

            {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <FaExclamationTriangle className="text-rose-600 shrink-0" />
                        <span>{error}</span>
                    </div>
                    <button onClick={() => setError(null)} className="text-rose-600 hover:text-rose-800">
                        <FaTimes />
                    </button>
                </div>
            )}

            {/* Backups Table */}
            <div className="bg-white rounded-lg border border-gray-200 shadow-2xs overflow-hidden">
                <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                    <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                        Available Backup Snapshots ({backups.length})
                    </h2>
                </div>

                {loading ? (
                    <ITLoadingState message="Loading backup archives..." />
                ) : backups.length === 0 ? (
                    <ITEmptyState
                        title="No backup archives found"
                        message="Create your first database snapshot by clicking 'Create Backup Snapshot' above."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/70 text-gray-600 font-semibold border-b border-gray-200">
                                    <th className="py-2.5 px-3">Archive Filename</th>
                                    <th className="py-2.5 px-3">Created At</th>
                                    <th className="py-2.5 px-3">Type</th>
                                    <th className="py-2.5 px-3">File Size</th>
                                    <th className="py-2.5 px-3">Documents</th>
                                    <th className="py-2.5 px-3">Created By</th>
                                    <th className="py-2.5 px-3 text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {backups.map((b) => (
                                    <tr key={b._id} className="hover:bg-gray-50/80 transition-colors">
                                        <td className="py-2 px-3 font-mono font-semibold text-gray-900">
                                            {b.filename}
                                        </td>
                                        <td className="py-2 px-3 whitespace-nowrap text-gray-600">
                                            <div>{new Date(b.createdAt).toLocaleDateString()}</div>
                                            <div className="text-[10px] text-gray-400">{new Date(b.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                        </td>
                                        <td className="py-2 px-3 text-gray-700">
                                            <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-100">
                                                {b.type}
                                            </span>
                                        </td>
                                        <td className="py-2 px-3 font-mono font-bold text-gray-800">
                                            {formatBytes(b.sizeBytes)}
                                        </td>
                                        <td className="py-2 px-3 text-gray-700 font-medium">
                                            {b.documentsCount ? b.documentsCount.toLocaleString() : '—'} docs
                                        </td>
                                        <td className="py-2 px-3 text-gray-600">
                                            {b.createdByName || 'IT Administrator'}
                                        </td>
                                        <td className="py-2 px-3 text-center whitespace-nowrap">
                                            <div className="flex items-center justify-center gap-1.5">
                                                <button
                                                    onClick={() => setSelectedBackup(b)}
                                                    className={btnActionEye}
                                                    title="View snapshot details"
                                                    aria-label="View snapshot details"
                                                >
                                                    <FaEye size={13} />
                                                </button>
                                                <button
                                                    onClick={() => handleDownload(b)}
                                                    className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors"
                                                    title="Download archive"
                                                    aria-label="Download archive"
                                                >
                                                    <FaDownload size={12} />
                                                </button>
                                                <button
                                                    onClick={() => setRestoreTarget(b)}
                                                    className="p-1.5 text-amber-600 hover:text-amber-800 hover:bg-amber-50 rounded transition-colors"
                                                    title="Restore archive"
                                                    aria-label="Restore archive"
                                                >
                                                    <FaUndo size={12} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Backup Details Modal */}
            {selectedBackup && (
                <div className={modalBackdrop} onClick={() => setSelectedBackup(null)} role="dialog" aria-modal="true">
                    <div className={`${modalPanel} max-w-lg my-6`} onClick={(e) => e.stopPropagation()}>
                        <div className="px-5 py-3.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                            <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                                Snapshot Archive Breakdown
                            </h3>
                            <button onClick={() => setSelectedBackup(null)} className="text-gray-400 hover:text-gray-700 p-1">
                                <FaTimes />
                            </button>
                        </div>

                        <div className="p-5 space-y-3 text-xs overflow-y-auto">
                            <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-100 font-mono text-[11px] text-gray-800 break-all">
                                <strong>File:</strong> {selectedBackup.filename}
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-[11px]">
                                <div className="p-2 bg-gray-50 rounded border border-gray-100">
                                    <span className="text-gray-400 font-semibold block uppercase text-[9px]">File Size</span>
                                    <span className="font-bold text-gray-800">{formatBytes(selectedBackup.sizeBytes)}</span>
                                </div>
                                <div className="p-2 bg-gray-50 rounded border border-gray-100">
                                    <span className="text-gray-400 font-semibold block uppercase text-[9px]">Total Documents</span>
                                    <span className="font-bold text-gray-800">{selectedBackup.documentsCount}</span>
                                </div>
                            </div>

                            {selectedBackup.metadata?.collectionsSummary && (
                                <div>
                                    <h4 className="text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                                        Collections Document Counts
                                    </h4>
                                    <div className="border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-48 overflow-y-auto font-mono text-[11px]">
                                        {Object.entries(selectedBackup.metadata.collectionsSummary).map(([col, cnt]) => (
                                            <div key={col} className="p-2 flex items-center justify-between hover:bg-gray-50">
                                                <span className="text-gray-800 font-medium">{col}</span>
                                                <span className="text-blue-700 font-bold">{cnt}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="px-5 py-3 border-t border-gray-200 bg-gray-50/70 flex items-center justify-end gap-2">
                            <button onClick={() => handleDownload(selectedBackup)} className={btnPrimary}>
                                <FaDownload size={11} /> Download File
                            </button>
                            <button onClick={() => setSelectedBackup(null)} className={btnSecondary}>
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Restore Confirmation Modal */}
            {restoreTarget && (
                <div className={modalBackdrop} role="dialog" aria-modal="true">
                    <div className={`${modalPanel} max-w-md my-6`} onClick={(e) => e.stopPropagation()}>
                        <div className="px-5 py-3.5 border-b border-gray-200 bg-amber-50 flex items-center justify-between">
                            <h3 className="text-xs font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                                <FaExclamationTriangle className="text-amber-600" />
                                Confirm Database Restoration Verification
                            </h3>
                            <button onClick={() => setRestoreTarget(null)} className="text-amber-400 hover:text-amber-700">
                                <FaTimes />
                            </button>
                        </div>

                        <div className="p-5 space-y-3 text-xs text-gray-700">
                            <p>
                                You are about to initiate database restoration verification for archive:
                            </p>
                            <div className="p-2.5 bg-gray-50 rounded border border-gray-200 font-mono text-[11px] text-gray-800 break-all">
                                {restoreTarget.filename}
                            </div>
                            <div className="p-2.5 bg-amber-50 rounded border border-amber-200 text-amber-800 text-[11px]">
                                <strong>Safety Warning:</strong> Restoring database archives replaces or modifies existing records. Ensure all active user sessions are informed before restoring production data.
                            </div>
                        </div>

                        <div className="px-5 py-3 border-t border-gray-200 bg-gray-50/70 flex items-center justify-end gap-2">
                            <button onClick={() => setRestoreTarget(null)} className={btnSecondary} disabled={restoring}>
                                Cancel
                            </button>
                            <button onClick={handleExecuteRestore} className={btnDanger} disabled={restoring}>
                                {restoring ? 'Verifying...' : 'Verify & Validate Restoration'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DataBackup;
