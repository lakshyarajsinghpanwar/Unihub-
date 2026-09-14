import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
    FaCogs, FaShieldAlt, FaBell, FaWrench, FaSave, FaCheckCircle,
    FaExclamationTriangle, FaHistory, FaTimes, FaGlobe, FaEnvelope, FaPhone
} from 'react-icons/fa';
import {
    IT_API,
    ITPageHeader,
    ITLoadingState,
    ITErrorState,
    useAuthConfig,
    inputCls,
    labelCls,
    btnPrimary,
    btnSecondary,
    btnDanger,
    modalBackdrop,
    modalPanel
} from './ITAdminShared';

const PlatformSettings = () => {
    const [configData, setConfigData] = useState({
        portalName: 'UniHub',
        universityName: '',
        supportEmail: '',
        contactPhone: '',
        websiteUrl: '',
        sessionTimeoutMinutes: 60,
        maxLoginAttempts: 5,
        passwordMinLength: 8,
        emailNotificationsEnabled: true,
        systemAlertsEnabled: true,
        maintenanceMode: false,
        maintenanceMessage: 'The system is currently undergoing scheduled maintenance.'
    });

    const [auditHistory, setAuditHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [successMsg, setSuccessMsg] = useState(null);
    const [isMaintenanceModalOpen, setIsMaintenanceModalOpen] = useState(false);

    const config = useAuthConfig();

    const fetchSettings = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const res = await axios.get(`${IT_API}/settings`, config);
            if (res.data.config) {
                setConfigData(prev => ({ ...prev, ...res.data.config }));
            }
            if (res.data.auditHistory) {
                setAuditHistory(res.data.auditHistory);
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load platform settings.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchSettings();
    }, [fetchSettings]);

    const handleInputChange = (field, value) => {
        setConfigData(prev => ({ ...prev, [field]: value }));
        setSuccessMsg(null);
    };

    const handleToggleMaintenance = () => {
        // If enabling maintenance mode, prompt with modal confirmation
        if (!configData.maintenanceMode) {
            setIsMaintenanceModalOpen(true);
        } else {
            handleInputChange('maintenanceMode', false);
        }
    };

    const handleSaveSettings = async (e) => {
        if (e) e.preventDefault();
        setSaving(true);
        setError(null);
        setSuccessMsg(null);

        try {
            const res = await axios.put(`${IT_API}/settings`, configData, config);
            setSuccessMsg(res.data.message || 'Platform settings updated successfully.');
            if (res.data.config) {
                setConfigData(prev => ({ ...prev, ...res.data.config }));
            }
            fetchSettings(true);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to save settings.');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="space-y-4">
                <ITPageHeader title="Platform Settings" subtitle="Loading configurations..." />
                <ITLoadingState message="Loading current platform settings from database..." />
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <ITPageHeader
                title="Platform Settings"
                subtitle="Configure system parameters, security policies, authentication thresholds, and portal maintenance."
                onRefresh={() => fetchSettings(true)}
                refreshing={refreshing}
                rightContent={
                    <button
                        onClick={handleSaveSettings}
                        disabled={saving}
                        className={btnPrimary}
                    >
                        <FaSave size={12} />
                        {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                }
            />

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

            <form onSubmit={handleSaveSettings} className="space-y-4">
                {/* 1. General Institution Settings */}
                <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-2xs space-y-3">
                    <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-gray-100">
                        <FaGlobe className="text-blue-600 text-xs" />
                        General Portal Configuration
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <div>
                            <label className={labelCls}>Portal Name</label>
                            <input
                                type="text"
                                value={configData.portalName || ''}
                                onChange={(e) => handleInputChange('portalName', e.target.value)}
                                className={inputCls}
                                placeholder="e.g. UniHub"
                            />
                        </div>

                        <div>
                            <label className={labelCls}>University Name</label>
                            <input
                                type="text"
                                value={configData.universityName || ''}
                                onChange={(e) => handleInputChange('universityName', e.target.value)}
                                className={inputCls}
                                placeholder="e.g. State Technical University"
                            />
                        </div>

                        <div>
                            <label className={labelCls}>Website URL</label>
                            <input
                                type="text"
                                value={configData.websiteUrl || ''}
                                onChange={(e) => handleInputChange('websiteUrl', e.target.value)}
                                className={inputCls}
                                placeholder="https://university.edu"
                            />
                        </div>

                        <div>
                            <label className={labelCls}>Support Email Address</label>
                            <input
                                type="email"
                                value={configData.supportEmail || ''}
                                onChange={(e) => handleInputChange('supportEmail', e.target.value)}
                                className={inputCls}
                                placeholder="support@university.edu"
                            />
                        </div>

                        <div>
                            <label className={labelCls}>Contact Phone</label>
                            <input
                                type="text"
                                value={configData.contactPhone || ''}
                                onChange={(e) => handleInputChange('contactPhone', e.target.value)}
                                className={inputCls}
                                placeholder="+91 11 2345 6789"
                            />
                        </div>
                    </div>
                </div>

                {/* 2. Security & Session Policy */}
                <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-2xs space-y-3">
                    <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-gray-100">
                        <FaShieldAlt className="text-indigo-600 text-xs" />
                        Security &amp; Authentication Thresholds
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label className={labelCls}>Session Timeout (Minutes)</label>
                            <input
                                type="number"
                                min={5}
                                max={480}
                                value={configData.sessionTimeoutMinutes || 60}
                                onChange={(e) => handleInputChange('sessionTimeoutMinutes', Number(e.target.value))}
                                className={inputCls}
                            />
                            <p className="text-[10px] text-gray-400 mt-0.5">Idle expiration window (5 to 480 min)</p>
                        </div>

                        <div>
                            <label className={labelCls}>Max Failed Login Attempts</label>
                            <input
                                type="number"
                                min={1}
                                max={20}
                                value={configData.maxLoginAttempts || 5}
                                onChange={(e) => handleInputChange('maxLoginAttempts', Number(e.target.value))}
                                className={inputCls}
                            />
                            <p className="text-[10px] text-gray-400 mt-0.5">Trigger automated account lockout</p>
                        </div>

                        <div>
                            <label className={labelCls}>Password Minimum Length</label>
                            <input
                                type="number"
                                min={6}
                                max={32}
                                value={configData.passwordMinLength || 8}
                                onChange={(e) => handleInputChange('passwordMinLength', Number(e.target.value))}
                                className={inputCls}
                            />
                            <p className="text-[10px] text-gray-400 mt-0.5">Enforced on all password updates</p>
                        </div>
                    </div>
                </div>

                {/* 3. System Notifications & Communication */}
                <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-2xs space-y-3">
                    <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-gray-100">
                        <FaBell className="text-amber-500 text-xs" />
                        Notification Channels &amp; Alerts
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-gray-200 bg-gray-50/50 cursor-pointer hover:bg-gray-50">
                            <input
                                type="checkbox"
                                checked={configData.emailNotificationsEnabled ?? true}
                                onChange={(e) => handleInputChange('emailNotificationsEnabled', e.target.checked)}
                                className="rounded text-blue-600 focus:ring-blue-500"
                            />
                            <div>
                                <div className="font-semibold text-gray-900">Email Notifications</div>
                                <div className="text-[11px] text-gray-500">Dispatch system emails for critical updates and notices</div>
                            </div>
                        </label>

                        <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-gray-200 bg-gray-50/50 cursor-pointer hover:bg-gray-50">
                            <input
                                type="checkbox"
                                checked={configData.systemAlertsEnabled ?? true}
                                onChange={(e) => handleInputChange('systemAlertsEnabled', e.target.checked)}
                                className="rounded text-blue-600 focus:ring-blue-500"
                            />
                            <div>
                                <div className="font-semibold text-gray-900">In-App Broadcast Alerts</div>
                                <div className="text-[11px] text-gray-500">Enable real-time notification popups and dashboard banners</div>
                            </div>
                        </label>
                    </div>
                </div>

                {/* 4. Maintenance Mode Controls */}
                <div className={`p-4 rounded-lg border shadow-2xs space-y-3 transition-colors ${configData.maintenanceMode ? 'bg-rose-50/40 border-rose-200' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                        <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                            <FaWrench className={configData.maintenanceMode ? 'text-rose-600' : 'text-gray-500'} />
                            Portal Maintenance Window
                        </h2>
                        <button
                            type="button"
                            onClick={handleToggleMaintenance}
                            className={configData.maintenanceMode ? btnDanger : btnSecondary}
                        >
                            {configData.maintenanceMode ? 'Disable Maintenance Mode' : 'Enable Maintenance Mode'}
                        </button>
                    </div>

                    <div>
                        <label className={labelCls}>Public Maintenance Notice</label>
                        <input
                            type="text"
                            value={configData.maintenanceMessage || ''}
                            onChange={(e) => handleInputChange('maintenanceMessage', e.target.value)}
                            className={inputCls}
                            placeholder="Displayed to non-admin users when maintenance mode is active..."
                        />
                    </div>
                </div>

                {/* Audit History */}
                <div className="bg-white rounded-lg border border-gray-200 shadow-2xs overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                        <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                            <FaHistory className="text-blue-600" />
                            Configuration Audit Trail ({auditHistory.length})
                        </h3>
                    </div>

                    {auditHistory.length === 0 ? (
                        <div className="p-6 text-center text-xs text-gray-400">
                            No configuration modifications recorded yet.
                        </div>
                    ) : (
                        <div className="divide-y divide-gray-100 max-h-48 overflow-y-auto text-xs">
                            {auditHistory.map((item) => (
                                <div key={item._id} className="p-3 hover:bg-gray-50 flex items-center justify-between gap-3">
                                    <div>
                                        <div className="font-semibold text-gray-900">
                                            Modified by {item.changedByName || 'IT Administrator'} ({item.changedByEmail})
                                        </div>
                                        <div className="text-[11px] text-gray-500 mt-0.5">
                                            Changed fields: <span className="font-mono text-blue-700">{item.changedFields?.map(f => f.field).join(', ')}</span>
                                        </div>
                                    </div>
                                    <div className="text-right shrink-0 text-gray-500 text-[11px]">
                                        <div>{new Date(item.createdAt).toLocaleDateString()}</div>
                                        <div className="text-[10px] text-gray-400">{new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </form>

            {/* Maintenance Confirmation Modal */}
            {isMaintenanceModalOpen && (
                <div className={modalBackdrop} role="dialog" aria-modal="true">
                    <div className={`${modalPanel} max-w-md my-6`} onClick={(e) => e.stopPropagation()}>
                        <div className="px-5 py-3.5 border-b border-gray-200 bg-rose-50 flex items-center justify-between">
                            <h3 className="text-xs font-bold text-rose-900 uppercase tracking-wider flex items-center gap-1.5">
                                <FaExclamationTriangle className="text-rose-600" />
                                Confirm Maintenance Mode Activation
                            </h3>
                            <button onClick={() => setIsMaintenanceModalOpen(false)} className="text-rose-400 hover:text-rose-700">
                                <FaTimes />
                            </button>
                        </div>

                        <div className="p-5 space-y-3 text-xs text-gray-700">
                            <p>
                                Enabling maintenance mode will broadcast the scheduled maintenance banner and restrict standard user portal access while maintenance operations take place.
                            </p>
                            <p className="font-semibold text-gray-900">
                                Are you sure you wish to enable maintenance mode now?
                            </p>
                        </div>

                        <div className="px-5 py-3 border-t border-gray-200 bg-gray-50/70 flex items-center justify-end gap-2">
                            <button onClick={() => setIsMaintenanceModalOpen(false)} className={btnSecondary}>
                                Cancel
                            </button>
                            <button
                                onClick={() => {
                                    handleInputChange('maintenanceMode', true);
                                    setIsMaintenanceModalOpen(false);
                                }}
                                className={btnDanger}
                            >
                                Confirm &amp; Enable
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PlatformSettings;
