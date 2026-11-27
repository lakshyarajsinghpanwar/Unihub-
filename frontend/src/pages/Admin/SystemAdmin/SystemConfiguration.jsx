import { useState, useEffect } from 'react';
import API_BASE_URL from '../../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaCog, FaShieldAlt, FaBell, FaTools, FaSave, FaSync,
    FaCheckCircle, FaExclamationTriangle, FaHistory, FaUserShield
} from 'react-icons/fa';
import AdminPageHeader from '../../../components/Admin/AdminPageHeader';

const API = import.meta.env.VITE_API_URL || `${API_BASE_URL}/api`;

const SECTIONS = [
    { id: 'general',  label: 'General Settings',         icon: <FaCog /> },
    { id: 'security', label: 'Security & Session',        icon: <FaShieldAlt /> },
    { id: 'notify',   label: 'System Notification Defaults', icon: <FaBell /> },
    { id: 'maintenance', label: 'Maintenance & Portal',   icon: <FaTools /> },
    { id: 'audit',    label: 'Audit History',             icon: <FaHistory /> }
];

const InputField = ({ label, id, type = 'text', value, onChange, min, max, placeholder, helpText }) => (
    <div>
        <label htmlFor={id} className="block text-sm font-semibold text-gray-700 mb-1">
            {label}
        </label>
        <input
            id={id}
            type={type}
            value={value}
            onChange={onChange}
            min={min}
            max={max}
            placeholder={placeholder}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent transition font-medium"
        />
        {helpText && <p className="mt-1 text-xs text-gray-400">{helpText}</p>}
    </div>
);

const Toggle = ({ label, id, checked, onChange, helpText }) => (
    <div className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
        <div>
            <label htmlFor={id} className="text-sm font-semibold text-gray-700">{label}</label>
            {helpText && <p className="text-xs text-gray-400 mt-0.5">{helpText}</p>}
        </div>
        <button
            id={id}
            role="switch"
            aria-checked={checked}
            onClick={() => onChange(!checked)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-400 ${checked ? 'bg-indigo-600' : 'bg-gray-300'}`}
        >
            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
        </button>
    </div>
);

const SystemConfiguration = () => {
    const [activeSection, setActiveSection] = useState('general');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [config, setConfig] = useState(null);
    const [dirty, setDirty] = useState(false);
    const [auditLogs, setAuditLogs] = useState([]);
    const [auditLoading, setAuditLoading] = useState(false);
    const [showMaintenanceConfirm, setShowMaintenanceConfirm] = useState(false);

    const fetchConfig = async () => {
        setLoading(true);
        setError(null);
        try {
            const token = localStorage.getItem('token');
            const headers = token ? { Authorization: `Bearer ${token}` } : {};
            const { data } = await axios.get(`${API}/system-admin/config`, { headers });
            setConfig(data);
            setDirty(false);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load system configuration.');
        } finally {
            setLoading(false);
        }
    };

    const fetchAuditLogs = async () => {
        setAuditLoading(true);
        try {
            const token = localStorage.getItem('token');
            const headers = token ? { Authorization: `Bearer ${token}` } : {};
            const { data } = await axios.get(`${API}/system-admin/audit-logs`, { headers });
            setAuditLogs(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error('Failed to load audit logs:', err);
        } finally {
            setAuditLoading(false);
        }
    };

    useEffect(() => {
        fetchConfig();
    }, []);

    useEffect(() => {
        if (activeSection === 'audit') {
            fetchAuditLogs();
        }
    }, [activeSection]);

    const set = (field) => (e) => {
        const val = e && e.target ? e.target.value : e;
        setConfig(prev => ({ ...prev, [field]: val }));
        setDirty(true);
    };

    const handleMaintenanceToggle = (nextVal) => {
        if (nextVal) {
            setShowMaintenanceConfirm(true);
        } else {
            setConfig(prev => ({ ...prev, maintenanceMode: false }));
            setDirty(true);
        }
    };

    const confirmEnableMaintenance = () => {
        setConfig(prev => ({ ...prev, maintenanceMode: true }));
        setDirty(true);
        setShowMaintenanceConfirm(false);
        toast.warning('Maintenance mode will be enabled once changes are saved.');
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const token = localStorage.getItem('token');
            const headers = token ? { Authorization: `Bearer ${token}` } : {};
            const payload = {
                portalName: config.portalName,
                universityName: config.universityName,
                supportEmail: config.supportEmail,
                contactPhone: config.contactPhone,
                websiteUrl: config.websiteUrl,
                sessionTimeoutMinutes: Number(config.sessionTimeoutMinutes),
                maxLoginAttempts: Number(config.maxLoginAttempts),
                passwordMinLength: Number(config.passwordMinLength),
                emailNotificationsEnabled: config.emailNotificationsEnabled,
                systemAlertsEnabled: config.systemAlertsEnabled,
                maintenanceMode: config.maintenanceMode,
                maintenanceMessage: config.maintenanceMessage
            };
            const { data } = await axios.put(`${API}/system-admin/config`, payload, { headers });
            setConfig(data.config);
            setDirty(false);
            toast.success('System configuration saved and runtime policies updated.');
            if (activeSection === 'audit') {
                fetchAuditLogs();
            }
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to save configuration.';
            toast.error(msg);
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mx-auto mb-3" />
                    <p className="text-gray-500 text-sm">Loading system configuration…</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center bg-red-50 border border-red-200 rounded-2xl p-8 max-w-md">
                    <FaExclamationTriangle className="text-red-500 text-3xl mx-auto mb-3" />
                    <p className="text-red-700 font-semibold mb-2">Configuration Error</p>
                    <p className="text-red-500 text-sm mb-4">{error}</p>
                    <button onClick={fetchConfig} className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 transition">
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
                category="SYSTEM GOVERNANCE"
                title="System Configuration"
                subtitle="Authoritative runtime settings for UniHub authentication, session security, notifications, and portal maintenance."
                actions={
                    <>
                        <button
                            onClick={fetchConfig}
                            disabled={loading}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold border border-gray-200/90 rounded-xl shadow-xs transition"
                        >
                            <FaSync size={11} className={loading ? 'animate-spin' : ''} />
                            <span>Refresh</span>
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={saving || !dirty}
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition shadow-xs ${
                                dirty
                                    ? 'bg-primary text-white hover:bg-blue-700 shadow-blue-500/20'
                                    : 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'
                            }`}
                        >
                            {saving ? <div className="animate-spin rounded-full h-3 w-3 border-2 border-white border-t-transparent" /> : <FaSave size={11} />}
                            <span>{saving ? 'Saving…' : 'Save Changes'}</span>
                        </button>
                    </>
                }
            />

            {dirty && (
                <div className="flex items-center gap-2 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs font-bold">
                    <FaExclamationTriangle className="text-amber-500" />
                    <span>You have unsaved changes. Click &apos;Save Changes&apos; to persist policies and trigger server-side enforcement.</span>
                </div>
            )}

            {config.maintenanceMode && (
                <div className="flex items-center gap-3 p-4 bg-orange-50 border border-orange-200 rounded-2xl text-orange-900 text-xs font-semibold">
                    <FaTools className="text-orange-500 text-xl shrink-0" />
                    <div>
                        <span className="font-black text-orange-900">Maintenance Mode is Active:</span> General student and faculty requests receive HTTP 503. Only administrators retain portal access.
                    </div>
                </div>
            )}

            <div className="flex flex-col md:flex-row gap-6">
                {/* Section nav */}
                <nav className="w-full md:w-64 shrink-0">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-2 space-y-1 sticky top-4">
                        {SECTIONS.map(s => (
                            <button
                                key={s.id}
                                onClick={() => setActiveSection(s.id)}
                                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition text-left ${
                                    activeSection === s.id
                                        ? 'bg-indigo-50 text-indigo-700 shadow-sm'
                                        : 'text-gray-600 hover:bg-gray-50'
                                }`}
                            >
                                <span className={activeSection === s.id ? 'text-indigo-600' : 'text-gray-400'}>{s.icon}</span>
                                {s.label}
                            </button>
                        ))}
                    </div>
                </nav>

                {/* Content panel */}
                <div className="flex-1 bg-white rounded-2xl shadow-sm border border-gray-100 p-6">

                    {activeSection === 'general' && (
                        <div className="space-y-5">
                            <div className="pb-3 border-b border-gray-100">
                                <h2 className="text-base font-black text-gray-900">General Identity &amp; Portal Information</h2>
                                <p className="text-xs text-gray-500">Institution metadata displayed across student, faculty, and administrative portals.</p>
                            </div>
                            <InputField label="Portal Name" id="portalName" value={config.portalName || ''} onChange={set('portalName')}
                                placeholder="UniHub" helpText="The primary brand name displayed across the system." />
                            <InputField label="University Name" id="universityName" value={config.universityName || ''} onChange={set('universityName')}
                                placeholder="Your University Name" />
                            <InputField label="Support Email" id="supportEmail" type="email" value={config.supportEmail || ''} onChange={set('supportEmail')}
                                placeholder="support@university.edu" helpText="Official address displayed for password resets and system inquiries." />
                            <InputField label="Contact Phone" id="contactPhone" value={config.contactPhone || ''} onChange={set('contactPhone')}
                                placeholder="+91 00000 00000" />
                            <InputField label="Website URL" id="websiteUrl" value={config.websiteUrl || ''} onChange={set('websiteUrl')}
                                placeholder="https://university.edu" />
                        </div>
                    )}

                    {activeSection === 'security' && (
                        <div className="space-y-5">
                            <div className="pb-3 border-b border-gray-100">
                                <h2 className="text-base font-black text-gray-900">Runtime Security &amp; Session Policies</h2>
                                <p className="text-xs text-gray-500">Enforced directly by backend authentication middleware and database models.</p>
                            </div>
                            <InputField
                                label="Session Timeout (minutes)"
                                id="sessionTimeout"
                                type="number"
                                value={config.sessionTimeoutMinutes || 60}
                                onChange={set('sessionTimeoutMinutes')}
                                min={5} max={480}
                                helpText="Inactivity threshold before automatic token expiration and client session termination. (5–480 min)"
                            />
                            <InputField
                                label="Maximum Login Attempts"
                                id="maxLoginAttempts"
                                type="number"
                                value={config.maxLoginAttempts || 5}
                                onChange={set('maxLoginAttempts')}
                                min={1} max={20}
                                helpText="Consecutive failed password attempts before temporary 15-minute account lockout. (1–20 attempts)"
                            />
                            <InputField
                                label="Minimum Password Length"
                                id="passwordMinLength"
                                type="number"
                                value={config.passwordMinLength || 8}
                                onChange={set('passwordMinLength')}
                                min={6} max={32}
                                helpText="Policy enforced upon user registration and password changes. Existing accounts remain unaffected. (6–32 chars)"
                            />
                        </div>
                    )}

                    {activeSection === 'notify' && (
                        <div className="space-y-4">
                            <div className="pb-3 border-b border-gray-100">
                                <h2 className="text-base font-black text-gray-900">System Notification Defaults (Fallback)</h2>
                                <p className="text-xs text-gray-500">
                                    These settings serve as system defaults. Explicit event dispatches and user-level preference overrides are preserved.
                                </p>
                            </div>

                            <div className="p-4 bg-purple-50/50 border border-purple-100 rounded-xl text-xs text-purple-800 space-y-1">
                                <div className="font-black">Notice Regarding Targeted Routing:</div>
                                <p>
                                    Timetable publications, complaint assignments, and fee reminders route through targeted channels. Disabling a system default disables unclassified background broadcasts only.
                                </p>
                            </div>

                            <Toggle
                                label="System Default Email Notifications"
                                id="emailNotifications"
                                checked={!!config.emailNotificationsEnabled}
                                onChange={(val) => { setConfig(p => ({ ...p, emailNotificationsEnabled: val })); setDirty(true); }}
                                helpText="Default baseline status for system transactional and notification emails."
                            />
                            <Toggle
                                label="System Default In-App Alerts"
                                id="systemAlerts"
                                checked={!!config.systemAlertsEnabled}
                                onChange={(val) => { setConfig(p => ({ ...p, systemAlertsEnabled: val })); setDirty(true); }}
                                helpText="Default baseline for persistent top-level banner announcements across dashboards."
                            />
                        </div>
                    )}

                    {activeSection === 'maintenance' && (
                        <div className="space-y-5">
                            <div className="pb-3 border-b border-gray-100">
                                <h2 className="text-base font-black text-gray-900">Maintenance &amp; Portal Availability</h2>
                                <p className="text-xs text-gray-500">Configure global downtime and custom maintenance broadcast messages.</p>
                            </div>

                            <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/80 space-y-3">
                                <Toggle
                                    label="Maintenance Mode"
                                    id="maintenanceMode"
                                    checked={!!config.maintenanceMode}
                                    onChange={handleMaintenanceToggle}
                                    helpText="When enabled, returns HTTP 503 to non-admin users across student and faculty applications."
                                />
                            </div>

                            <div>
                                <label htmlFor="maintenanceMsg" className="block text-xs font-bold text-gray-700 mb-1">
                                    Broadcast Maintenance Message
                                </label>
                                <textarea
                                    id="maintenanceMsg"
                                    rows={4}
                                    value={config.maintenanceMessage || ''}
                                    onChange={set('maintenanceMessage')}
                                    maxLength={500}
                                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-400 transition resize-none"
                                    placeholder="The system is currently under maintenance. Please check back later."
                                />
                                <p className="text-[11px] text-gray-400 mt-1">{(config.maintenanceMessage || '').length}/500 characters</p>
                            </div>

                            {/* Live Preview Box */}
                            <div className="mt-4 p-5 bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-300 rounded-2xl shadow-inner">
                                <div className="text-[11px] font-black uppercase tracking-wider text-amber-800 mb-2 flex items-center gap-1.5">
                                    <FaTools className="text-amber-600" />
                                    <span>Live Maintenance Screen Preview (Student &amp; Faculty View)</span>
                                </div>
                                <div className="p-6 bg-white rounded-xl border border-amber-200 shadow-sm text-center space-y-2">
                                    <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
                                        <FaTools className="text-lg" />
                                    </div>
                                    <h4 className="font-black text-gray-900 text-sm">UniHub Scheduled Maintenance</h4>
                                    <p className="text-xs text-gray-600 max-w-md mx-auto">
                                        {config.maintenanceMessage || 'The system is currently under maintenance. Please check back later.'}
                                    </p>
                                    <div className="pt-2">
                                        <span className="inline-block px-2.5 py-0.5 bg-amber-100 text-amber-900 text-[10px] font-mono font-bold rounded">
                                            HTTP 503 SERVICE UNAVAILABLE
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeSection === 'audit' && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                                <div>
                                    <h2 className="text-base font-black text-gray-900">System Configuration Audit Trail</h2>
                                    <p className="text-xs text-gray-500">Historical log of all administrative modifications to system policies.</p>
                                </div>
                                <button
                                    onClick={fetchAuditLogs}
                                    className="p-2 text-gray-400 hover:text-indigo-600 rounded-lg hover:bg-gray-50 transition"
                                    title="Refresh audit history"
                                >
                                    <FaSync className={auditLoading ? 'animate-spin' : ''} />
                                </button>
                            </div>

                            {auditLoading ? (
                                <div className="py-12 text-center text-xs text-gray-400 font-bold">
                                    Loading configuration audit records…
                                </div>
                            ) : auditLogs.length === 0 ? (
                                <div className="py-12 text-center text-xs text-gray-400 font-bold">
                                    No administrative modifications recorded yet.
                                </div>
                            ) : (
                                <div className="divide-y divide-gray-100 max-h-[500px] overflow-y-auto">
                                    {auditLogs.map(log => (
                                        <div key={log._id} className="py-3 text-xs space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2 font-bold text-gray-800">
                                                    <FaUserShield className="text-indigo-500" />
                                                    <span>{log.changedByName || 'System Administrator'}</span>
                                                    <span className="text-gray-400 font-normal">({log.changedByEmail || 'Admin'})</span>
                                                </div>
                                                <span className="text-[11px] text-gray-400">
                                                    {new Date(log.createdAt).toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap gap-2 pt-1">
                                                {log.changedFields?.map((cf, idx) => (
                                                    <span key={idx} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gray-50 border border-gray-200 rounded-lg text-[11px]">
                                                        <span className="font-mono font-bold text-gray-700">{cf.field}:</span>
                                                        <span className="text-red-500 line-through">{String(cf.oldValue ?? 'none')}</span>
                                                        <span className="text-gray-400">→</span>
                                                        <span className="text-emerald-600 font-bold">{String(cf.newValue)}</span>
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Last updated footer */}
                    {config.updatedAt && (
                        <div className="mt-6 pt-4 border-t border-gray-100 flex items-center gap-2 text-xs text-gray-400">
                            <FaCheckCircle className="text-green-500" />
                            <span>Active system configuration persisted: {new Date(config.updatedAt).toLocaleString()}</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Modal for Maintenance Confirmation */}
            {showMaintenanceConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-amber-200">
                        <div className="flex items-center gap-3 text-amber-600">
                            <FaExclamationTriangle className="text-2xl shrink-0" />
                            <h3 className="font-black text-gray-900 text-base">Enable System Maintenance Mode?</h3>
                        </div>
                        <p className="text-xs text-gray-600 leading-relaxed">
                            Enabling Maintenance Mode will immediately block general student and faculty portal access with HTTP 503. Only administrators will retain access to manage the system.
                        </p>
                        <div className="flex justify-end gap-3 pt-2">
                            <button
                                onClick={() => setShowMaintenanceConfirm(false)}
                                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmEnableMaintenance}
                                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition shadow-md shadow-amber-500/20"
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

export default SystemConfiguration;
