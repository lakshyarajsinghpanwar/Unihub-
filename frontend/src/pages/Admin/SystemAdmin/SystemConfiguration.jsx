import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaCog, FaShieldAlt, FaBell, FaTools, FaSave, FaSync,
    FaCheckCircle, FaExclamationTriangle
} from 'react-icons/fa';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

const SECTIONS = [
    { id: 'general',  label: 'General Settings',         icon: <FaCog /> },
    { id: 'security', label: 'Security & Session',        icon: <FaShieldAlt /> },
    { id: 'notify',   label: 'Notification Defaults',     icon: <FaBell /> },
    { id: 'maintenance', label: 'Maintenance & Portal',   icon: <FaTools /> }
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
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent transition"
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

    const fetchConfig = async () => {
        setLoading(true);
        setError(null);
        try {
            const { data } = await axios.get(`${API}/system-admin/config`);
            setConfig(data);
            setDirty(false);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load system configuration.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchConfig(); }, []);

    const set = (field) => (e) => {
        const val = e && e.target ? e.target.value : e;
        setConfig(prev => ({ ...prev, [field]: val }));
        setDirty(true);
    };

    const handleSave = async () => {
        setSaving(true);
        try {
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
            const { data } = await axios.put(`${API}/system-admin/config`, payload);
            setConfig(data.config);
            setDirty(false);
            toast.success('System configuration saved successfully.');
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
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-black text-gray-900">System Configuration</h1>
                    <p className="text-sm text-gray-500 font-medium mt-1">
                        Manage application-level settings for UniHub.
                    </p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={fetchConfig}
                        disabled={loading}
                        className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-600 rounded-xl text-sm font-semibold hover:bg-gray-50 transition"
                    >
                        <FaSync className={loading ? 'animate-spin' : ''} />
                        Refresh
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={saving || !dirty}
                        className={`flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold transition ${
                            dirty
                                ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        }`}
                    >
                        {saving ? <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> : <FaSave />}
                        {saving ? 'Saving…' : 'Save Changes'}
                    </button>
                </div>
            </div>

            {dirty && (
                <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 border border-amber-200 rounded-lg text-amber-700 text-sm">
                    <FaExclamationTriangle />
                    <span>You have unsaved changes.</span>
                </div>
            )}

            <div className="flex gap-6">
                {/* Section nav */}
                <nav className="w-56 shrink-0">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-2 space-y-1 sticky top-4">
                        {SECTIONS.map(s => (
                            <button
                                key={s.id}
                                onClick={() => setActiveSection(s.id)}
                                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition text-left ${
                                    activeSection === s.id
                                        ? 'bg-indigo-50 text-indigo-700'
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
                            <h2 className="text-lg font-black text-gray-900 pb-2 border-b border-gray-100">General Settings</h2>
                            <InputField label="Portal Name" id="portalName" value={config.portalName || ''} onChange={set('portalName')}
                                placeholder="UniHub" helpText="The display name shown throughout the application." />
                            <InputField label="University Name" id="universityName" value={config.universityName || ''} onChange={set('universityName')}
                                placeholder="Your University Name" />
                            <InputField label="Support Email" id="supportEmail" type="email" value={config.supportEmail || ''} onChange={set('supportEmail')}
                                placeholder="support@university.edu" helpText="Displayed in system notifications and error messages." />
                            <InputField label="Contact Phone" id="contactPhone" value={config.contactPhone || ''} onChange={set('contactPhone')}
                                placeholder="+91 00000 00000" />
                            <InputField label="Website URL" id="websiteUrl" value={config.websiteUrl || ''} onChange={set('websiteUrl')}
                                placeholder="https://university.edu" />
                        </div>
                    )}

                    {activeSection === 'security' && (
                        <div className="space-y-5">
                            <h2 className="text-lg font-black text-gray-900 pb-2 border-b border-gray-100">Security &amp; Session Settings</h2>
                            <InputField
                                label="Session Timeout (minutes)"
                                id="sessionTimeout"
                                type="number"
                                value={config.sessionTimeoutMinutes || 60}
                                onChange={set('sessionTimeoutMinutes')}
                                min={5} max={480}
                                helpText="How long until an inactive session expires. Range: 5–480 minutes."
                            />
                            <InputField
                                label="Maximum Login Attempts"
                                id="maxLoginAttempts"
                                type="number"
                                value={config.maxLoginAttempts || 5}
                                onChange={set('maxLoginAttempts')}
                                min={1} max={20}
                                helpText="Number of failed attempts before account lockout. Range: 1–20."
                            />
                            <InputField
                                label="Minimum Password Length"
                                id="passwordMinLength"
                                type="number"
                                value={config.passwordMinLength || 8}
                                onChange={set('passwordMinLength')}
                                min={6} max={32}
                                helpText="Minimum required length for user passwords. Range: 6–32 characters."
                            />
                        </div>
                    )}

                    {activeSection === 'notify' && (
                        <div className="space-y-1">
                            <h2 className="text-lg font-black text-gray-900 pb-2 border-b border-gray-100 mb-4">Notification Defaults</h2>
                            <Toggle
                                label="Email Notifications Enabled"
                                id="emailNotifications"
                                checked={!!config.emailNotificationsEnabled}
                                onChange={(val) => { setConfig(p => ({ ...p, emailNotificationsEnabled: val })); setDirty(true); }}
                                helpText="Allow the system to send email notifications to users."
                            />
                            <Toggle
                                label="System Alerts Enabled"
                                id="systemAlerts"
                                checked={!!config.systemAlertsEnabled}
                                onChange={(val) => { setConfig(p => ({ ...p, systemAlertsEnabled: val })); setDirty(true); }}
                                helpText="Display in-app system-level alerts and banners."
                            />
                        </div>
                    )}

                    {activeSection === 'maintenance' && (
                        <div className="space-y-5">
                            <h2 className="text-lg font-black text-gray-900 pb-2 border-b border-gray-100">Maintenance &amp; Portal Settings</h2>

                            <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 space-y-3">
                                <Toggle
                                    label="Maintenance Mode"
                                    id="maintenanceMode"
                                    checked={!!config.maintenanceMode}
                                    onChange={(val) => { setConfig(p => ({ ...p, maintenanceMode: val })); setDirty(true); }}
                                    helpText="When enabled, shows the maintenance message to non-admin users."
                                />
                            </div>

                            <div>
                                <label htmlFor="maintenanceMsg" className="block text-sm font-semibold text-gray-700 mb-1">
                                    Maintenance Message
                                </label>
                                <textarea
                                    id="maintenanceMsg"
                                    rows={4}
                                    value={config.maintenanceMessage || ''}
                                    onChange={set('maintenanceMessage')}
                                    maxLength={500}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 transition resize-none"
                                    placeholder="The system is currently under maintenance. Please check back later."
                                />
                                <p className="text-xs text-gray-400 mt-1">{(config.maintenanceMessage || '').length}/500 characters</p>
                            </div>
                        </div>
                    )}

                    {/* Last updated */}
                    {config.updatedAt && (
                        <div className="mt-6 pt-4 border-t border-gray-100 flex items-center gap-2 text-xs text-gray-400">
                            <FaCheckCircle className="text-green-400" />
                            Last saved: {new Date(config.updatedAt).toLocaleString()}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SystemConfiguration;
