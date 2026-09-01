import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaShieldAlt, FaPlus, FaSearch, FaFilter, FaExclamationTriangle,
    FaCheckCircle, FaClock, FaTimes, FaUserShield, FaMapMarkerAlt,
    FaCalendarAlt, FaFileAlt, FaSpinner
} from 'react-icons/fa';

const API_BASE = 'http://localhost:5001/api/security';

const IncidentReports = () => {
    const [incidents, setIncidents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [severityFilter, setSeverityFilter] = useState('ALL');
    const [typeFilter, setTypeFilter] = useState('ALL');
    const [showModal, setShowModal] = useState(false);
    const [selectedIncident, setSelectedIncident] = useState(null);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [updatingStatus, setUpdatingStatus] = useState(false);
    const [statusNote, setStatusNote] = useState('');
    const [newStatus, setNewStatus] = useState('');

    const [form, setForm] = useState({
        title: '',
        incidentType: 'Unauthorized Access',
        incidentDate: new Date().toISOString().split('T')[0],
        incidentTime: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
        location: '',
        locationDetails: '',
        severity: 'Medium',
        description: '',
        peopleInvolved: '',
        witnesses: '',
        immediateActionTaken: ''
    });

    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };

    const fetchIncidents = useCallback(async () => {
        try {
            setLoading(true);
            const params = {};
            if (statusFilter !== 'ALL') params.status = statusFilter;
            if (severityFilter !== 'ALL') params.severity = severityFilter;
            if (typeFilter !== 'ALL') params.incidentType = typeFilter;
            if (search) params.search = search;

            const res = await axios.get(`${API_BASE}/incidents`, { ...authConfig, params });
            setIncidents(res.data);
        } catch (error) {
            console.error('Failed to fetch incidents:', error);
            toast.error(error.response?.data?.message || 'Failed to load incident reports');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, severityFilter, typeFilter, search]);

    useEffect(() => {
        fetchIncidents();
    }, [fetchIncidents]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.title || !form.location || !form.description) {
            toast.error('Please fill in all required fields');
            return;
        }

        try {
            await axios.post(`${API_BASE}/incidents`, form, authConfig);
            toast.success('Security incident report logged successfully');
            setShowModal(false);
            setForm({
                title: '',
                incidentType: 'Unauthorized Access',
                incidentDate: new Date().toISOString().split('T')[0],
                incidentTime: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
                location: '',
                locationDetails: '',
                severity: 'Medium',
                description: '',
                peopleInvolved: '',
                witnesses: '',
                immediateActionTaken: ''
            });
            fetchIncidents();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to create incident report');
        }
    };

    const handleUpdateStatus = async () => {
        if (!newStatus) return;
        try {
            setUpdatingStatus(true);
            await axios.patch(`${API_BASE}/incidents/${selectedIncident._id}`, {
                status: newStatus,
                resolutionNotes: statusNote
            }, authConfig);
            toast.success(`Incident status updated to ${newStatus}`);
            setShowDetailModal(false);
            setStatusNote('');
            setNewStatus('');
            fetchIncidents();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update status');
        } finally {
            setUpdatingStatus(false);
        }
    };

    const getSeverityBadge = (severity) => {
        switch (severity) {
            case 'Critical': return 'bg-red-100 text-red-800 border-red-300';
            case 'High': return 'bg-orange-100 text-orange-800 border-orange-300';
            case 'Medium': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
            case 'Low': return 'bg-green-100 text-green-800 border-green-300';
            default: return 'bg-gray-100 text-gray-800 border-gray-300';
        }
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'Reported': return 'bg-blue-100 text-blue-800';
            case 'Under Investigation': return 'bg-purple-100 text-purple-800';
            case 'Escalated': return 'bg-red-100 text-red-800';
            case 'Resolved': return 'bg-emerald-100 text-emerald-800';
            case 'Closed': return 'bg-gray-100 text-gray-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                        <span className="p-2.5 bg-red-50 text-red-600 rounded-xl">
                            <FaShieldAlt />
                        </span>
                        Security Incident Reports
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Log, investigate, and resolve campus security occurrences and emergencies.
                    </p>
                </div>
                <button
                    onClick={() => setShowModal(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl shadow-sm transition-all hover:shadow"
                >
                    <FaPlus className="text-sm" />
                    Log Incident
                </button>
            </div>

            {/* Filters */}
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="relative">
                    <FaSearch className="absolute left-3.5 top-3.5 text-gray-400 text-sm" />
                    <input
                        type="text"
                        placeholder="Search incident, location, people..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                </div>
                <div>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                        <option value="ALL">All Statuses</option>
                        <option value="Reported">Reported</option>
                        <option value="Under Investigation">Under Investigation</option>
                        <option value="Escalated">Escalated</option>
                        <option value="Resolved">Resolved</option>
                        <option value="Closed">Closed</option>
                    </select>
                </div>
                <div>
                    <select
                        value={severityFilter}
                        onChange={(e) => setSeverityFilter(e.target.value)}
                        className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                        <option value="ALL">All Severities</option>
                        <option value="Critical">Critical</option>
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                    </select>
                </div>
                <div>
                    <select
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                        <option value="ALL">All Incident Types</option>
                        <option value="Unauthorized Access">Unauthorized Access</option>
                        <option value="Trespassing">Trespassing</option>
                        <option value="Theft / Burglary">Theft / Burglary</option>
                        <option value="Vandalism / Property Damage">Vandalism / Property Damage</option>
                        <option value="Physical Altercation">Physical Altercation</option>
                        <option value="Traffic / Parking Violation">Traffic / Parking Violation</option>
                        <option value="Suspicious Activity">Suspicious Activity</option>
                        <option value="Medical Emergency">Medical Emergency</option>
                        <option value="Other">Other</option>
                    </select>
                </div>
            </div>

            {/* Incident Table / Cards */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center text-gray-500 flex flex-col items-center gap-3">
                        <FaSpinner className="animate-spin text-2xl text-red-600" />
                        <span>Loading incident reports...</span>
                    </div>
                ) : incidents.length === 0 ? (
                    <div className="p-12 text-center text-gray-500">
                        <FaShieldAlt className="text-4xl text-gray-300 mx-auto mb-3" />
                        <p className="font-medium text-gray-700">No security incidents found</p>
                        <p className="text-sm text-gray-400 mt-1">Adjust your filters or log a new incident report above.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-100">
                                <tr>
                                    <th className="py-3.5 px-4">Incident ID</th>
                                    <th className="py-3.5 px-4">Title & Type</th>
                                    <th className="py-3.5 px-4">Location</th>
                                    <th className="py-3.5 px-4">Date & Time</th>
                                    <th className="py-3.5 px-4">Severity</th>
                                    <th className="py-3.5 px-4">Status</th>
                                    <th className="py-3.5 px-4 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-gray-700">
                                {incidents.map((inc) => (
                                    <tr key={inc._id} className="hover:bg-gray-50 transition-colors">
                                        <td className="py-3.5 px-4 font-mono font-bold text-red-700 text-xs">
                                            {inc.incidentNumber}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="font-semibold text-gray-900">{inc.title}</div>
                                            <div className="text-xs text-gray-500">{inc.incidentType}</div>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="flex items-center gap-1.5 text-gray-800">
                                                <FaMapMarkerAlt className="text-gray-400 text-xs flex-shrink-0" />
                                                <span>{inc.location}</span>
                                            </div>
                                            {inc.locationDetails && (
                                                <div className="text-xs text-gray-400">{inc.locationDetails}</div>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4 text-xs text-gray-600">
                                            <div>{new Date(inc.incidentDate).toLocaleDateString('en-IN')}</div>
                                            <div className="text-gray-400">{inc.incidentTime}</div>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${getSeverityBadge(inc.severity)}`}>
                                                {inc.severity}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusBadge(inc.status)}`}>
                                                {inc.status}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 text-right">
                                            <button
                                                onClick={() => {
                                                    setSelectedIncident(inc);
                                                    setNewStatus(inc.status);
                                                    setShowDetailModal(true);
                                                }}
                                                className="px-3 py-1.5 bg-gray-100 hover:bg-red-50 hover:text-red-700 font-semibold rounded-lg text-xs transition-colors"
                                            >
                                                View & Update
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Create Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-2xl rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-red-50/50">
                            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                <FaShieldAlt className="text-red-600" />
                                Log New Security Incident
                            </h2>
                            <button
                                onClick={() => setShowModal(false)}
                                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg"
                            >
                                <FaTimes />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1 text-sm">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="md:col-span-2">
                                    <label className="block font-semibold text-gray-700 mb-1">Incident Title *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Unauthorized entry attempt at North Gate"
                                        value={form.title}
                                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Incident Type *</label>
                                    <select
                                        value={form.incidentType}
                                        onChange={(e) => setForm({ ...form, incidentType: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:outline-none"
                                    >
                                        <option value="Unauthorized Access">Unauthorized Access</option>
                                        <option value="Trespassing">Trespassing</option>
                                        <option value="Theft / Burglary">Theft / Burglary</option>
                                        <option value="Vandalism / Property Damage">Vandalism / Property Damage</option>
                                        <option value="Physical Altercation">Physical Altercation</option>
                                        <option value="Harassment / Misconduct">Harassment / Misconduct</option>
                                        <option value="Traffic / Parking Violation">Traffic / Parking Violation</option>
                                        <option value="Noise Disturbance">Noise Disturbance</option>
                                        <option value="Suspicious Activity">Suspicious Activity</option>
                                        <option value="Medical Emergency">Medical Emergency</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Severity *</label>
                                    <select
                                        value={form.severity}
                                        onChange={(e) => setForm({ ...form, severity: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:outline-none"
                                    >
                                        <option value="Low">Low</option>
                                        <option value="Medium">Medium</option>
                                        <option value="High">High</option>
                                        <option value="Critical">Critical</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Incident Date *</label>
                                    <input
                                        type="date"
                                        required
                                        value={form.incidentDate}
                                        onChange={(e) => setForm({ ...form, incidentDate: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Incident Time</label>
                                    <input
                                        type="text"
                                        value={form.incidentTime}
                                        onChange={(e) => setForm({ ...form, incidentTime: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Campus Location *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Block A, Main Gate, Sardar Bhawan"
                                        value={form.location}
                                        onChange={(e) => setForm({ ...form, location: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Location Details (Floor/Room)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. 2nd Floor Corridor near Lab 4"
                                        value={form.locationDetails}
                                        onChange={(e) => setForm({ ...form, locationDetails: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:outline-none"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block font-semibold text-gray-700 mb-1">Detailed Description *</label>
                                    <textarea
                                        required
                                        rows={3}
                                        placeholder="Describe what occurred, factual timeline, items damaged or persons observed..."
                                        value={form.description}
                                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">People Involved / Suspects</label>
                                    <input
                                        type="text"
                                        placeholder="Names, IDs, vehicle numbers, physical descriptions"
                                        value={form.peopleInvolved}
                                        onChange={(e) => setForm({ ...form, peopleInvolved: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Witnesses</label>
                                    <input
                                        type="text"
                                        placeholder="Names and contact details of witnesses"
                                        value={form.witnesses}
                                        onChange={(e) => setForm({ ...form, witnesses: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:outline-none"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block font-semibold text-gray-700 mb-1">Immediate Action Taken</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Escorted off campus, First aid applied, Gate locked"
                                        value={form.immediateActionTaken}
                                        onChange={(e) => setForm({ ...form, immediateActionTaken: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:outline-none"
                                    />
                                </div>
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
                                    className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl shadow-sm"
                                >
                                    Submit Report
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Details & Update Modal */}
            {showDetailModal && selectedIncident && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-2xl rounded-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                            <div>
                                <div className="text-xs font-mono font-bold text-red-600">{selectedIncident.incidentNumber}</div>
                                <h2 className="text-lg font-bold text-gray-900">{selectedIncident.title}</h2>
                            </div>
                            <button
                                onClick={() => setShowDetailModal(false)}
                                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg"
                            >
                                <FaTimes />
                            </button>
                        </div>
                        <div className="p-6 space-y-4 overflow-y-auto flex-1 text-sm text-gray-700">
                            <div className="grid grid-cols-2 gap-3 bg-gray-50 p-4 rounded-xl">
                                <div><span className="text-gray-400 text-xs block">Type:</span> <strong>{selectedIncident.incidentType}</strong></div>
                                <div><span className="text-gray-400 text-xs block">Severity:</span> <span className={`px-2 py-0.5 rounded text-xs font-bold border ${getSeverityBadge(selectedIncident.severity)}`}>{selectedIncident.severity}</span></div>
                                <div><span className="text-gray-400 text-xs block">Location:</span> {selectedIncident.location} {selectedIncident.locationDetails ? `(${selectedIncident.locationDetails})` : ''}</div>
                                <div><span className="text-gray-400 text-xs block">Date & Time:</span> {new Date(selectedIncident.incidentDate).toLocaleDateString()} at {selectedIncident.incidentTime}</div>
                                <div><span className="text-gray-400 text-xs block">Reported By:</span> {selectedIncident.reportedBy?.name || 'Security Desk'}</div>
                                <div><span className="text-gray-400 text-xs block">Current Status:</span> <span className={`px-2 py-0.5 rounded text-xs font-bold ${getStatusBadge(selectedIncident.status)}`}>{selectedIncident.status}</span></div>
                            </div>

                            <div>
                                <h4 className="font-bold text-gray-900 mb-1">Description:</h4>
                                <p className="bg-gray-50 p-3 rounded-xl text-gray-800 leading-relaxed">{selectedIncident.description}</p>
                            </div>

                            {selectedIncident.peopleInvolved && (
                                <div>
                                    <h4 className="font-bold text-gray-900 mb-1">People Involved / Suspects:</h4>
                                    <p className="bg-gray-50 p-3 rounded-xl text-gray-800">{selectedIncident.peopleInvolved}</p>
                                </div>
                            )}

                            {selectedIncident.immediateActionTaken && (
                                <div>
                                    <h4 className="font-bold text-gray-900 mb-1">Immediate Action Taken:</h4>
                                    <p className="bg-gray-50 p-3 rounded-xl text-gray-800">{selectedIncident.immediateActionTaken}</p>
                                </div>
                            )}

                            {selectedIncident.resolutionNotes && (
                                <div>
                                    <h4 className="font-bold text-gray-900 mb-1">Resolution Notes:</h4>
                                    <p className="bg-emerald-50 text-emerald-900 p-3 rounded-xl border border-emerald-200">{selectedIncident.resolutionNotes}</p>
                                </div>
                            )}

                            {/* Timeline */}
                            {selectedIncident.timeline?.length > 0 && (
                                <div>
                                    <h4 className="font-bold text-gray-900 mb-2">Audit Timeline:</h4>
                                    <div className="space-y-2 border-l-2 border-red-200 pl-4 ml-2 text-xs">
                                        {selectedIncident.timeline.map((t, idx) => (
                                            <div key={idx} className="relative">
                                                <div className="font-medium text-gray-800">{t.action}</div>
                                                <div className="text-gray-400">{new Date(t.time).toLocaleString()} · {t.officer}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Update Status Section */}
                            <div className="border-t border-gray-200 pt-4 space-y-3">
                                <h4 className="font-bold text-gray-900">Update Incident Status:</h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs text-gray-500 mb-1 font-semibold">Change Status</label>
                                        <select
                                            value={newStatus}
                                            onChange={(e) => setNewStatus(e.target.value)}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:outline-none"
                                        >
                                            <option value="Reported">Reported</option>
                                            <option value="Under Investigation">Under Investigation</option>
                                            <option value="Escalated">Escalated</option>
                                            <option value="Resolved">Resolved</option>
                                            <option value="Closed">Closed</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs text-gray-500 mb-1 font-semibold">Resolution / Action Note</label>
                                        <input
                                            type="text"
                                            placeholder="Notes about action or resolution..."
                                            value={statusNote}
                                            onChange={(e) => setStatusNote(e.target.value)}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:outline-none"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="p-4 border-t border-gray-100 flex justify-end gap-3 bg-gray-50">
                            <button
                                type="button"
                                onClick={() => setShowDetailModal(false)}
                                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-xl text-sm"
                            >
                                Close
                            </button>
                            <button
                                type="button"
                                disabled={updatingStatus}
                                onClick={handleUpdateStatus}
                                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl text-sm flex items-center gap-2"
                            >
                                {updatingStatus && <FaSpinner className="animate-spin" />}
                                Save Status Change
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default IncidentReports;
