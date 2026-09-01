import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaHardHat, FaPlus, FaSearch, FaFilter, FaExclamationTriangle,
    FaCheckCircle, FaTimes, FaMapMarkerAlt, FaTools, FaSpinner
} from 'react-icons/fa';

const API_BASE = 'http://localhost:5001/api/security';

const SafetyReports = () => {
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [severityFilter, setSeverityFilter] = useState('ALL');
    const [hazardFilter, setHazardFilter] = useState('ALL');
    const [showModal, setShowModal] = useState(false);
    const [selectedReport, setSelectedReport] = useState(null);
    const [showUpdateModal, setShowUpdateModal] = useState(false);
    const [updateStatus, setUpdateStatus] = useState('');
    const [correctiveAction, setCorrectiveAction] = useState('');
    const [updating, setUpdating] = useState(false);

    const [form, setForm] = useState({
        title: '',
        hazardType: 'Fire Hazard / Extinguisher Defect',
        location: '',
        locationDetails: '',
        severity: 'High',
        description: '',
        recommendedAction: ''
    });

    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };

    const fetchReports = useCallback(async () => {
        try {
            setLoading(true);
            const params = {};
            if (statusFilter !== 'ALL') params.status = statusFilter;
            if (severityFilter !== 'ALL') params.severity = severityFilter;
            if (hazardFilter !== 'ALL') params.hazardType = hazardFilter;
            if (search) params.search = search;

            const res = await axios.get(`${API_BASE}/safety-reports`, { ...authConfig, params });
            setReports(res.data);
        } catch (error) {
            console.error('Failed to fetch safety reports:', error);
            toast.error(error.response?.data?.message || 'Failed to load safety reports');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, severityFilter, hazardFilter, search]);

    useEffect(() => {
        fetchReports();
    }, [fetchReports]);

    const handleCreateReport = async (e) => {
        e.preventDefault();
        if (!form.title || !form.location || !form.description) {
            toast.error('Please fill in title, location, and description');
            return;
        }

        try {
            await axios.post(`${API_BASE}/safety-reports`, form, authConfig);
            toast.success(`Safety report "${form.title}" submitted successfully`);
            setShowModal(false);
            setForm({
                title: '',
                hazardType: 'Fire Hazard / Extinguisher Defect',
                location: '',
                locationDetails: '',
                severity: 'High',
                description: '',
                recommendedAction: ''
            });
            fetchReports();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to submit safety report');
        }
    };

    const handleUpdateStatus = async () => {
        if (!updateStatus) return;
        try {
            setUpdating(true);
            await axios.patch(`${API_BASE}/safety-reports/${selectedReport._id}`, {
                status: updateStatus,
                correctiveActionTaken: correctiveAction
            }, authConfig);
            toast.success(`Safety report status updated to ${updateStatus}`);
            setShowUpdateModal(false);
            setCorrectiveAction('');
            fetchReports();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update safety report');
        } finally {
            setUpdating(false);
        }
    };

    const getSeverityBadge = (sev) => {
        switch (sev) {
            case 'Critical': return 'bg-red-100 text-red-800 border-red-300';
            case 'High': return 'bg-orange-100 text-orange-800 border-orange-300';
            case 'Medium': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
            case 'Low': return 'bg-green-100 text-green-800 border-green-300';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'Reported': return 'bg-red-100 text-red-800';
            case 'Inspection In Progress': return 'bg-purple-100 text-purple-800';
            case 'Action Ordered': return 'bg-amber-100 text-amber-800';
            case 'Resolved': return 'bg-emerald-100 text-emerald-800';
            case 'False Alarm': return 'bg-gray-100 text-gray-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                        <span className="p-2.5 bg-yellow-50 text-yellow-600 rounded-xl">
                            <FaHardHat />
                        </span>
                        Campus Safety & Hazard Reports
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Identify, inspect, and track preventive remediation for physical, fire, electrical, and structural hazards.
                    </p>
                </div>
                <button
                    onClick={() => setShowModal(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-yellow-600 hover:bg-yellow-700 text-white font-semibold rounded-xl shadow-sm transition-all hover:shadow"
                >
                    <FaPlus className="text-sm" />
                    Report Safety Hazard
                </button>
            </div>

            {/* Filters */}
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
                <div className="relative">
                    <FaSearch className="absolute left-3.5 top-3.5 text-gray-400 text-xs" />
                    <input
                        type="text"
                        placeholder="Search hazard, location..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    />
                </div>
                <div>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    >
                        <option value="ALL">All Statuses</option>
                        <option value="Reported">Reported</option>
                        <option value="Inspection In Progress">Inspection In Progress</option>
                        <option value="Action Ordered">Action Ordered</option>
                        <option value="Resolved">Resolved</option>
                    </select>
                </div>
                <div>
                    <select
                        value={severityFilter}
                        onChange={(e) => setSeverityFilter(e.target.value)}
                        className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-yellow-500"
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
                        value={hazardFilter}
                        onChange={(e) => setHazardFilter(e.target.value)}
                        className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    >
                        <option value="ALL">All Hazard Types</option>
                        <option value="Fire Hazard / Extinguisher Defect">Fire Hazard</option>
                        <option value="Electrical Hazard / Exposed Wiring">Electrical Hazard</option>
                        <option value="Blocked Emergency Exit">Blocked Emergency Exit</option>
                        <option value="Structural / Ceiling / Glass Damage">Structural Damage</option>
                        <option value="Slip, Trip or Fall Hazard">Slip/Trip Hazard</option>
                        <option value="Inadequate Lighting / Dark Zone">Dark Zone / Inadequate Lighting</option>
                        <option value="Security Vulnerability">Security Vulnerability</option>
                    </select>
                </div>
            </div>

            {/* Reports List */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center text-gray-500 flex flex-col items-center gap-3">
                        <FaSpinner className="animate-spin text-2xl text-yellow-600" />
                        <span>Loading safety reports...</span>
                    </div>
                ) : reports.length === 0 ? (
                    <div className="p-12 text-center text-gray-500">
                        <FaHardHat className="text-4xl text-gray-300 mx-auto mb-3" />
                        <p className="font-medium text-gray-700">No safety reports found</p>
                        <p className="text-sm text-gray-400 mt-1">All monitored campus zones are currently passing safety criteria.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-100">
                                <tr>
                                    <th className="py-3.5 px-4">Report #</th>
                                    <th className="py-3.5 px-4">Hazard & Title</th>
                                    <th className="py-3.5 px-4">Location</th>
                                    <th className="py-3.5 px-4">Severity</th>
                                    <th className="py-3.5 px-4">Status</th>
                                    <th className="py-3.5 px-4">Logged On</th>
                                    <th className="py-3.5 px-4 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-gray-700">
                                {reports.map((rep) => (
                                    <tr key={rep._id} className="hover:bg-gray-50 transition-colors">
                                        <td className="py-3.5 px-4 font-mono font-bold text-yellow-700 text-xs">
                                            {rep.reportNumber}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="font-semibold text-gray-900">{rep.title}</div>
                                            <div className="text-xs text-gray-500">{rep.hazardType}</div>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="flex items-center gap-1.5 text-gray-800">
                                                <FaMapMarkerAlt className="text-gray-400 text-xs flex-shrink-0" />
                                                <span>{rep.location}</span>
                                            </div>
                                            {rep.locationDetails && (
                                                <div className="text-xs text-gray-400">{rep.locationDetails}</div>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${getSeverityBadge(rep.severity)}`}>
                                                {rep.severity}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusBadge(rep.status)}`}>
                                                {rep.status}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 text-xs text-gray-600">
                                            {new Date(rep.createdAt).toLocaleDateString('en-IN')}
                                        </td>
                                        <td className="py-3.5 px-4 text-right">
                                            <button
                                                onClick={() => {
                                                    setSelectedReport(rep);
                                                    setUpdateStatus(rep.status);
                                                    setCorrectiveAction(rep.correctiveActionTaken || '');
                                                    setShowUpdateModal(true);
                                                }}
                                                className="px-3 py-1.5 bg-gray-100 hover:bg-yellow-50 hover:text-yellow-800 font-semibold rounded-lg text-xs transition-colors"
                                            >
                                                Inspection Details
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Create Safety Report Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-2xl rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-yellow-50/50">
                            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                <FaHardHat className="text-yellow-600" />
                                Report Campus Safety Hazard
                            </h2>
                            <button
                                onClick={() => setShowModal(false)}
                                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg"
                            >
                                <FaTimes />
                            </button>
                        </div>
                        <form onSubmit={handleCreateReport} className="p-6 space-y-4 overflow-y-auto flex-1 text-sm">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="md:col-span-2">
                                    <label className="block font-semibold text-gray-700 mb-1">Hazard Title *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Blocked Fire Exit Corridor on 2nd Floor"
                                        value={form.title}
                                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Hazard Category *</label>
                                    <select
                                        value={form.hazardType}
                                        onChange={(e) => setForm({ ...form, hazardType: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:outline-none"
                                    >
                                        <option value="Fire Hazard / Extinguisher Defect">Fire Hazard / Extinguisher Defect</option>
                                        <option value="Electrical Hazard / Exposed Wiring">Electrical Hazard / Exposed Wiring</option>
                                        <option value="Blocked Emergency Exit">Blocked Emergency Exit</option>
                                        <option value="Structural / Ceiling / Glass Damage">Structural / Ceiling / Glass Damage</option>
                                        <option value="Slip, Trip or Fall Hazard">Slip, Trip or Fall Hazard</option>
                                        <option value="Chemical / Lab Spillage">Chemical / Lab Spillage</option>
                                        <option value="Broken Staircase / Railing">Broken Staircase / Railing</option>
                                        <option value="Inadequate Lighting / Dark Zone">Inadequate Lighting / Dark Zone</option>
                                        <option value="Security Vulnerability">Security Vulnerability</option>
                                        <option value="Other Safety Hazard">Other Safety Hazard</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Severity *</label>
                                    <select
                                        value={form.severity}
                                        onChange={(e) => setForm({ ...form, severity: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:outline-none font-bold"
                                    >
                                        <option value="Low">Low</option>
                                        <option value="Medium">Medium</option>
                                        <option value="High">High</option>
                                        <option value="Critical">Critical</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Hazard Location *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Science Block A, Hostel Mess"
                                        value={form.location}
                                        onChange={(e) => setForm({ ...form, location: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Specific Location Details</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Near Emergency Staircase 2"
                                        value={form.locationDetails}
                                        onChange={(e) => setForm({ ...form, locationDetails: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:outline-none"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block font-semibold text-gray-700 mb-1">Hazard Description *</label>
                                    <textarea
                                        required
                                        rows={3}
                                        placeholder="Describe the dangerous condition, cause, potential risk to students/staff..."
                                        value={form.description}
                                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:outline-none"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block font-semibold text-gray-700 mb-1">Recommended Preventive Action</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Clear boxes from doorway, Electrician repair required"
                                        value={form.recommendedAction}
                                        onChange={(e) => setForm({ ...form, recommendedAction: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:outline-none"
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
                                    className="px-5 py-2.5 bg-yellow-600 hover:bg-yellow-700 text-white font-semibold rounded-xl shadow-sm"
                                >
                                    Submit Safety Report
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Inspection & Remediation Modal */}
            {showUpdateModal && selectedReport && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-xl rounded-2xl shadow-xl p-6 space-y-4 max-h-[90vh] flex flex-col">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <div>
                                <span className="text-xs font-mono font-bold text-yellow-600">{selectedReport.reportNumber}</span>
                                <h3 className="text-lg font-bold text-gray-900">{selectedReport.title}</h3>
                            </div>
                            <button
                                onClick={() => setShowUpdateModal(false)}
                                className="text-gray-400 hover:text-gray-600"
                            >
                                <FaTimes />
                            </button>
                        </div>
                        <div className="space-y-3 text-sm overflow-y-auto flex-1 text-gray-700">
                            <div className="bg-gray-50 p-3 rounded-xl grid grid-cols-2 gap-2 text-xs">
                                <div><span className="text-gray-400">Hazard:</span> <strong>{selectedReport.hazardType}</strong></div>
                                <div><span className="text-gray-400">Severity:</span> <span className={`px-2 py-0.5 rounded font-bold border ${getSeverityBadge(selectedReport.severity)}`}>{selectedReport.severity}</span></div>
                                <div><span className="text-gray-400">Location:</span> {selectedReport.location}</div>
                                <div><span className="text-gray-400">Reported By:</span> {selectedReport.reportedBy?.name || 'Security Team'}</div>
                            </div>

                            <div>
                                <h4 className="font-semibold text-gray-900 text-xs">Description:</h4>
                                <p className="bg-gray-50 p-2.5 rounded-xl text-xs">{selectedReport.description}</p>
                            </div>

                            {selectedReport.recommendedAction && (
                                <div>
                                    <h4 className="font-semibold text-gray-900 text-xs">Recommended Action:</h4>
                                    <p className="bg-yellow-50 text-yellow-900 p-2.5 rounded-xl text-xs border border-yellow-200">{selectedReport.recommendedAction}</p>
                                </div>
                            )}

                            <div className="border-t border-gray-200 pt-3 space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">Update Status</label>
                                    <select
                                        value={updateStatus}
                                        onChange={(e) => setUpdateStatus(e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:outline-none"
                                    >
                                        <option value="Reported">Reported</option>
                                        <option value="Inspection In Progress">Inspection In Progress</option>
                                        <option value="Action Ordered">Action Ordered</option>
                                        <option value="Resolved">Resolved (Remediated)</option>
                                        <option value="False Alarm">False Alarm</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">Corrective Action Record</label>
                                    <textarea
                                        rows={3}
                                        placeholder="Record maintenance work done, repairs verified, or obstruction cleared..."
                                        value={correctiveAction}
                                        onChange={(e) => setCorrectiveAction(e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:outline-none text-xs"
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                            <button
                                type="button"
                                onClick={() => setShowUpdateModal(false)}
                                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-semibold"
                            >
                                Close
                            </button>
                            <button
                                type="button"
                                disabled={updating}
                                onClick={handleUpdateStatus}
                                className="px-4 py-2 bg-yellow-600 hover:bg-yellow-700 text-white rounded-xl text-sm font-semibold shadow-sm flex items-center gap-2"
                            >
                                {updating && <FaSpinner className="animate-spin" />}
                                Save Remediation
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SafetyReports;
