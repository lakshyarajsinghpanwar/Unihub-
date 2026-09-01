import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaShieldAlt, FaPlus, FaSearch, FaExclamationTriangle,
    FaCheckCircle, FaTimes, FaMapMarkerAlt, FaUsers,
    FaSpinner, FaBroadcastTower
} from 'react-icons/fa';

const API_BASE = 'http://localhost:5001/api/security';

const SecurityAlerts = () => {
    const [alerts, setAlerts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('Active');
    const [severityFilter, setSeverityFilter] = useState('ALL');
    const [showModal, setShowModal] = useState(false);
    const [selectedAlert, setSelectedAlert] = useState(null);
    const [showResolveModal, setShowResolveModal] = useState(false);
    const [resolutionNotes, setResolutionNotes] = useState('');
    const [resolving, setResolving] = useState(false);

    const [form, setForm] = useState({
        title: '',
        message: '',
        severity: 'High',
        category: 'General Security',
        affectedLocation: 'Entire Campus',
        targetAudience: 'All Campus'
    });

    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };

    const fetchAlerts = useCallback(async () => {
        try {
            setLoading(true);
            const params = {};
            if (statusFilter !== 'ALL') params.status = statusFilter;
            if (severityFilter !== 'ALL') params.severity = severityFilter;

            const res = await axios.get(`${API_BASE}/alerts`, { ...authConfig, params });
            setAlerts(res.data);
        } catch (error) {
            console.error('Failed to fetch security alerts:', error);
            toast.error(error.response?.data?.message || 'Failed to load security alerts');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, severityFilter]);

    useEffect(() => {
        fetchAlerts();
    }, [fetchAlerts]);

    const handleCreateAlert = async (e) => {
        e.preventDefault();
        if (!form.title || !form.message) {
            toast.error('Please provide alert title and message');
            return;
        }

        try {
            await axios.post(`${API_BASE}/alerts`, form, authConfig);
            toast.success(`Security alert "${form.title}" broadcasted to ${form.targetAudience}`);
            setShowModal(false);
            setForm({
                title: '',
                message: '',
                severity: 'High',
                category: 'General Security',
                affectedLocation: 'Entire Campus',
                targetAudience: 'All Campus'
            });
            fetchAlerts();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to publish security alert');
        }
    };

    const handleResolve = async () => {
        try {
            setResolving(true);
            await axios.patch(`${API_BASE}/alerts/${selectedAlert._id}`, {
                status: 'Resolved',
                resolutionNotes
            }, authConfig);
            toast.success('Security alert marked as resolved');
            setShowResolveModal(false);
            setResolutionNotes('');
            fetchAlerts();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to resolve alert');
        } finally {
            setResolving(false);
        }
    };

    const getSeverityBadge = (sev) => {
        switch (sev) {
            case 'Critical': return 'bg-red-600 text-white animate-pulse';
            case 'High': return 'bg-orange-500 text-white';
            case 'Medium': return 'bg-yellow-100 text-yellow-800 border border-yellow-300';
            case 'Low': return 'bg-blue-100 text-blue-800 border border-blue-300';
            case 'Informational': return 'bg-gray-100 text-gray-800 border border-gray-300';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                        <span className="p-2.5 bg-amber-50 text-amber-600 rounded-xl">
                            <FaBroadcastTower />
                        </span>
                        Security Alerts & Advisories
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Publish targeted security alerts, weather emergencies, gate advisories, and track active campus warnings.
                    </p>
                </div>
                <button
                    onClick={() => setShowModal(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-xl shadow-sm transition-all hover:shadow"
                >
                    <FaPlus className="text-sm" />
                    Issue Security Alert
                </button>
            </div>

            {/* Filters */}
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 font-semibold"
                    >
                        <option value="Active">Active Alerts Only</option>
                        <option value="Resolved">Resolved Alert History</option>
                        <option value="ALL">All Alerts</option>
                    </select>
                </div>
                <div>
                    <select
                        value={severityFilter}
                        onChange={(e) => setSeverityFilter(e.target.value)}
                        className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500"
                    >
                        <option value="ALL">All Severities</option>
                        <option value="Critical">Critical</option>
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                        <option value="Informational">Informational</option>
                    </select>
                </div>
            </div>

            {/* Alert Cards */}
            <div className="space-y-4">
                {loading ? (
                    <div className="p-12 text-center text-gray-500 bg-white rounded-2xl shadow-sm flex flex-col items-center gap-3">
                        <FaSpinner className="animate-spin text-2xl text-amber-600" />
                        <span>Loading security alerts...</span>
                    </div>
                ) : alerts.length === 0 ? (
                    <div className="p-12 text-center text-gray-500 bg-white rounded-2xl shadow-sm border border-gray-100">
                        <FaShieldAlt className="text-4xl text-gray-300 mx-auto mb-3" />
                        <p className="font-medium text-gray-700">No active security alerts</p>
                        <p className="text-sm text-gray-400 mt-1">The campus is currently reporting normal security operational status.</p>
                    </div>
                ) : (
                    alerts.map((al) => (
                        <div
                            key={al._id}
                            className={`bg-white p-6 rounded-2xl shadow-sm border transition-all ${
                                al.status === 'Active' && (al.severity === 'Critical' || al.severity === 'High')
                                    ? 'border-red-300 ring-1 ring-red-100'
                                    : 'border-gray-100'
                            }`}
                        >
                            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                                <div className="space-y-2 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-mono font-bold text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                            {al.alertCode}
                                        </span>
                                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${getSeverityBadge(al.severity)}`}>
                                            {al.severity}
                                        </span>
                                        <span className="bg-gray-100 text-gray-700 px-2.5 py-0.5 rounded-full text-xs font-medium">
                                            {al.category}
                                        </span>
                                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                            al.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'
                                        }`}>
                                            {al.status}
                                        </span>
                                    </div>

                                    <h3 className="text-lg font-bold text-gray-900">{al.title}</h3>
                                    <p className="text-gray-700 text-sm leading-relaxed">{al.message}</p>

                                    <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 pt-2">
                                        <span className="flex items-center gap-1">
                                            <FaMapMarkerAlt className="text-red-400" />
                                            <strong>Area:</strong> {al.affectedLocation}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <FaUsers className="text-blue-400" />
                                            <strong>Audience:</strong> {al.targetAudience}
                                        </span>
                                        <span>
                                            <strong>Issued:</strong> {new Date(al.createdAt).toLocaleDateString()} at {new Date(al.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                        {al.createdBy && (
                                            <span>
                                                <strong>Officer:</strong> {al.createdBy.name}
                                            </span>
                                        )}
                                    </div>

                                    {al.resolutionNotes && (
                                        <div className="bg-emerald-50 text-emerald-900 p-3 rounded-xl text-xs border border-emerald-200 mt-2">
                                            <strong>Resolution Note:</strong> {al.resolutionNotes}
                                        </div>
                                    )}
                                </div>

                                {al.status === 'Active' && (
                                    <div className="flex-shrink-0">
                                        <button
                                            onClick={() => {
                                                setSelectedAlert(al);
                                                setShowResolveModal(true);
                                            }}
                                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs shadow-sm flex items-center gap-1.5"
                                        >
                                            <FaCheckCircle />
                                            Resolve Alert
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Create Alert Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-xl rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-amber-50/50">
                            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                <FaBroadcastTower className="text-amber-600" />
                                Issue Security Alert / Advisory
                            </h2>
                            <button
                                onClick={() => setShowModal(false)}
                                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg"
                            >
                                <FaTimes />
                            </button>
                        </div>
                        <form onSubmit={handleCreateAlert} className="p-6 space-y-4 overflow-y-auto flex-1 text-sm">
                            <div>
                                <label className="block font-semibold text-gray-700 mb-1">Alert Headline *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Main Gate Closure for Maintenance Work"
                                    value={form.title}
                                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none"
                                />
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Severity Level *</label>
                                    <select
                                        value={form.severity}
                                        onChange={(e) => setForm({ ...form, severity: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none font-bold"
                                    >
                                        <option value="Informational">Informational</option>
                                        <option value="Low">Low</option>
                                        <option value="Medium">Medium</option>
                                        <option value="High">High</option>
                                        <option value="Critical">Critical (Emergency)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Category *</label>
                                    <select
                                        value={form.category}
                                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none"
                                    >
                                        <option value="General Security">General Security</option>
                                        <option value="Emergency Lockdown">Emergency Lockdown</option>
                                        <option value="Weather Warning">Weather Warning</option>
                                        <option value="Traffic & Gate Closure">Traffic & Gate Closure</option>
                                        <option value="Safety Advisory">Safety Advisory</option>
                                        <option value="Hostel Alert">Hostel Alert</option>
                                        <option value="Evacuation Notice">Evacuation Notice</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Affected Location *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Entire Campus, Main Gate, Sardar Bhawan"
                                        value={form.affectedLocation}
                                        onChange={(e) => setForm({ ...form, affectedLocation: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Target Audience *</label>
                                    <select
                                        value={form.targetAudience}
                                        onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none font-semibold text-blue-700"
                                    >
                                        <option value="All Campus">All Campus (Broadcast)</option>
                                        <option value="Security Team">Security Team Only</option>
                                        <option value="Hostel Residents">Hostel Residents</option>
                                        <option value="Staff Only">Staff Only</option>
                                        <option value="Students Only">Students Only</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block font-semibold text-gray-700 mb-1">Alert Message Details *</label>
                                <textarea
                                    required
                                    rows={4}
                                    placeholder="Provide clear instructions, affected timeframes, detours or safety measures..."
                                    value={form.message}
                                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none"
                                />
                            </div>
                            <div className="pt-4 flex justify-end gap-3 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-xl shadow-sm"
                                >
                                    Broadcast Alert
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Resolve Modal */}
            {showResolveModal && selectedAlert && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-md rounded-2xl shadow-xl p-6 space-y-4">
                        <h3 className="text-lg font-bold text-gray-900">Resolve Alert: {selectedAlert.alertCode}</h3>
                        <p className="text-sm text-gray-600">{selectedAlert.title}</p>
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">Resolution / All Clear Notes</label>
                            <textarea
                                rows={3}
                                placeholder="e.g. Threat cleared, Main gate reopened for normal traffic..."
                                value={resolutionNotes}
                                onChange={(e) => setResolutionNotes(e.target.value)}
                                className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                            />
                        </div>
                        <div className="flex justify-end gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowResolveModal(false)}
                                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-semibold"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={resolving}
                                onClick={handleResolve}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-sm flex items-center gap-2"
                            >
                                {resolving && <FaSpinner className="animate-spin" />}
                                Confirm Resolved
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SecurityAlerts;
