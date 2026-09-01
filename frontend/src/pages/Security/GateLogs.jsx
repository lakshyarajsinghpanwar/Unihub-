import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSignInAlt, FaSignOutAlt, FaPlus, FaSearch, FaFilter,
    FaCar, FaUser, FaClock, FaTimes, FaSpinner, FaExchangeAlt
} from 'react-icons/fa';

const API_BASE = 'http://localhost:5001/api/security';

const GateLogs = () => {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [gateFilter, setGateFilter] = useState('ALL');
    const [typeFilter, setTypeFilter] = useState('ALL');
    const [categoryFilter, setCategoryFilter] = useState('ALL');
    const [dateFilter, setDateFilter] = useState(new Date().toISOString().split('T')[0]);
    const [showModal, setShowModal] = useState(false);

    const [form, setForm] = useState({
        gate: 'Gate 1 (Main Gate)',
        entryType: 'Entry',
        personCategory: 'Student',
        personName: '',
        personId: '',
        vehicleType: 'Pedestrian / None',
        vehicleNumber: '',
        purpose: '',
        remarks: ''
    });

    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };

    const fetchLogs = useCallback(async () => {
        try {
            setLoading(true);
            const params = {};
            if (gateFilter !== 'ALL') params.gate = gateFilter;
            if (typeFilter !== 'ALL') params.entryType = typeFilter;
            if (categoryFilter !== 'ALL') params.personCategory = categoryFilter;
            if (dateFilter) params.date = dateFilter;
            if (search) params.search = search;

            const res = await axios.get(`${API_BASE}/gate-logs`, { ...authConfig, params });
            setLogs(res.data);
        } catch (error) {
            console.error('Failed to fetch gate logs:', error);
            toast.error(error.response?.data?.message || 'Failed to load gate logs');
        } finally {
            setLoading(false);
        }
    }, [gateFilter, typeFilter, categoryFilter, dateFilter, search]);

    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.personName) {
            toast.error('Please specify person name');
            return;
        }

        try {
            await axios.post(`${API_BASE}/gate-logs`, form, authConfig);
            toast.success(`Gate ${form.entryType.toLowerCase()} logged for ${form.personName}`);
            setShowModal(false);
            setForm({
                gate: 'Gate 1 (Main Gate)',
                entryType: 'Entry',
                personCategory: 'Student',
                personName: '',
                personId: '',
                vehicleType: 'Pedestrian / None',
                vehicleNumber: '',
                purpose: '',
                remarks: ''
            });
            fetchLogs();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to record gate entry/exit');
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                        <span className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                            <FaExchangeAlt />
                        </span>
                        Campus Gate Entry / Exit Logs
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Real-time checkpoint monitoring across all university gates for students, staff, visitors, and vehicles.
                    </p>
                </div>
                <button
                    onClick={() => setShowModal(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-sm transition-all hover:shadow"
                >
                    <FaPlus className="text-sm" />
                    Record Gate Movement
                </button>
            </div>

            {/* Filters */}
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-5 gap-3 text-sm">
                <div className="relative">
                    <FaSearch className="absolute left-3.5 top-3.5 text-gray-400 text-xs" />
                    <input
                        type="text"
                        placeholder="Search person, ID, vehicle..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                </div>
                <div>
                    <select
                        value={gateFilter}
                        onChange={(e) => setGateFilter(e.target.value)}
                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                        <option value="ALL">All Gates</option>
                        <option value="Gate 1 (Main Gate)">Gate 1 (Main Gate)</option>
                        <option value="Gate 2 (Hostel Gate)">Gate 2 (Hostel Gate)</option>
                        <option value="Gate 3 (Service Gate)">Gate 3 (Service Gate)</option>
                        <option value="Gate 4 (Sports Complex)">Gate 4 (Sports Complex)</option>
                    </select>
                </div>
                <div>
                    <select
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                    >
                        <option value="ALL">Entry & Exit (All)</option>
                        <option value="Entry">Entry Only</option>
                        <option value="Exit">Exit Only</option>
                    </select>
                </div>
                <div>
                    <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                        <option value="ALL">All Person Categories</option>
                        <option value="Student">Student</option>
                        <option value="Teaching Staff">Teaching Staff</option>
                        <option value="Non-Teaching Staff">Non-Teaching Staff</option>
                        <option value="Visitor">Visitor</option>
                        <option value="Vendor / Service Personnel">Vendor / Service</option>
                    </select>
                </div>
                <div>
                    <input
                        type="date"
                        value={dateFilter}
                        onChange={(e) => setDateFilter(e.target.value)}
                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                </div>
            </div>

            {/* Logs Table */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center text-gray-500 flex flex-col items-center gap-3">
                        <FaSpinner className="animate-spin text-2xl text-indigo-600" />
                        <span>Loading gate activity...</span>
                    </div>
                ) : logs.length === 0 ? (
                    <div className="p-12 text-center text-gray-500">
                        <FaExchangeAlt className="text-4xl text-gray-300 mx-auto mb-3" />
                        <p className="font-medium text-gray-700">No gate activity logged for this filter</p>
                        <p className="text-sm text-gray-400 mt-1">Adjust your date or gate filters, or record a new entry above.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-100">
                                <tr>
                                    <th className="py-3.5 px-4">Time</th>
                                    <th className="py-3.5 px-4">Movement</th>
                                    <th className="py-3.5 px-4">Gate</th>
                                    <th className="py-3.5 px-4">Person & ID</th>
                                    <th className="py-3.5 px-4">Category</th>
                                    <th className="py-3.5 px-4">Vehicle</th>
                                    <th className="py-3.5 px-4">Purpose / Destination</th>
                                    <th className="py-3.5 px-4 text-right">Logged By</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-gray-700">
                                {logs.map((log) => (
                                    <tr key={log._id} className="hover:bg-gray-50 transition-colors">
                                        <td className="py-3.5 px-4 text-xs font-mono text-gray-600">
                                            {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                                log.entryType === 'Entry'
                                                    ? 'bg-emerald-100 text-emerald-800'
                                                    : 'bg-orange-100 text-orange-800'
                                            }`}>
                                                {log.entryType === 'Entry' ? <FaSignInAlt className="text-[10px]" /> : <FaSignOutAlt className="text-[10px]" />}
                                                {log.entryType}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 text-xs font-semibold text-gray-800">
                                            {log.gate}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="font-semibold text-gray-900">{log.personName}</div>
                                            {log.personId && (
                                                <div className="text-xs text-gray-400 font-mono">{log.personId}</div>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <span className="bg-gray-100 px-2 py-0.5 rounded text-xs font-medium text-gray-700">
                                                {log.personCategory}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 text-xs">
                                            {log.vehicleNumber ? (
                                                <div className="font-mono text-indigo-700 flex items-center gap-1 font-semibold">
                                                    <FaCar className="text-[10px]" /> {log.vehicleNumber}
                                                </div>
                                            ) : (
                                                <span className="text-gray-400 text-xs">Pedestrian</span>
                                            )}
                                            {log.vehicleType && log.vehicleType !== 'Pedestrian / None' && (
                                                <div className="text-[10px] text-gray-400">{log.vehicleType}</div>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4 text-xs text-gray-600 max-w-xs truncate">
                                            {log.purpose || '—'}
                                        </td>
                                        <td className="py-3.5 px-4 text-xs text-gray-400 text-right">
                                            {log.loggedBy?.name || 'Security Desk'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Log Movement Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-xl rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-indigo-50/50">
                            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                <FaExchangeAlt className="text-indigo-600" />
                                Record Checkpoint Movement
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
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Gate Location *</label>
                                    <select
                                        value={form.gate}
                                        onChange={(e) => setForm({ ...form, gate: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                    >
                                        <option value="Gate 1 (Main Gate)">Gate 1 (Main Gate)</option>
                                        <option value="Gate 2 (Hostel Gate)">Gate 2 (Hostel Gate)</option>
                                        <option value="Gate 3 (Service Gate)">Gate 3 (Service Gate)</option>
                                        <option value="Gate 4 (Sports Complex)">Gate 4 (Sports Complex)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Movement Type *</label>
                                    <select
                                        value={form.entryType}
                                        onChange={(e) => setForm({ ...form, entryType: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none font-bold text-indigo-700"
                                    >
                                        <option value="Entry">Entry (Entering Campus)</option>
                                        <option value="Exit">Exit (Leaving Campus)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Person Category *</label>
                                    <select
                                        value={form.personCategory}
                                        onChange={(e) => setForm({ ...form, personCategory: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                    >
                                        <option value="Student">Student</option>
                                        <option value="Teaching Staff">Teaching Staff</option>
                                        <option value="Non-Teaching Staff">Non-Teaching Staff</option>
                                        <option value="Visitor">Visitor</option>
                                        <option value="Vendor / Service Personnel">Vendor / Service Personnel</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Person Name *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="Full name"
                                        value={form.personName}
                                        onChange={(e) => setForm({ ...form, personName: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">ID / Enrollment #</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. 20261050001 or Staff ID"
                                        value={form.personId}
                                        onChange={(e) => setForm({ ...form, personId: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Vehicle Type</label>
                                    <select
                                        value={form.vehicleType}
                                        onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                    >
                                        <option value="Pedestrian / None">Pedestrian / None</option>
                                        <option value="Two Wheeler">Two Wheeler (Bike/Scooter)</option>
                                        <option value="Four Wheeler">Four Wheeler (Car/Cab)</option>
                                        <option value="Heavy Vehicle / Bus / Truck">Heavy Vehicle / Bus / Truck</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Vehicle Number (If any)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. GJ-05-AB-1234"
                                        value={form.vehicleNumber}
                                        onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Purpose / Destination</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Class, Hostel Outpass, Delivery"
                                        value={form.purpose}
                                        onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block font-semibold text-gray-700 mb-1">Remarks</label>
                                <input
                                    type="text"
                                    placeholder="Optional notes..."
                                    value={form.remarks}
                                    onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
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
                                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-sm"
                                >
                                    Log Movement
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default GateLogs;
