import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaUserFriends, FaPlus, FaSearch, FaSignOutAlt, FaIdCard,
    FaCheckCircle, FaClock, FaTimes, FaPhone, FaBuilding,
    FaCar, FaSpinner
} from 'react-icons/fa';

const API_BASE = 'http://localhost:5001/api/security';

const VisitorManagement = () => {
    const [visitors, setVisitors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('Checked In'); // default show active
    const [gateFilter, setGateFilter] = useState('ALL');
    const [showCheckInModal, setShowCheckInModal] = useState(false);
    const [checkingOutId, setCheckingOutId] = useState(null);

    const [form, setForm] = useState({
        visitorName: '',
        phoneNumber: '',
        idProofType: 'Government ID',
        idProofNumber: '',
        personToVisit: '',
        hostDepartment: '',
        purpose: 'Official Meeting',
        gateNumber: 'Gate 1 (Main Gate)',
        badgeNumber: '',
        vehicleNumber: '',
        notes: ''
    });

    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };

    const fetchVisitors = useCallback(async () => {
        try {
            setLoading(true);
            const params = {};
            if (statusFilter !== 'ALL') params.status = statusFilter;
            if (gateFilter !== 'ALL') params.gateNumber = gateFilter;
            if (search) params.search = search;

            const res = await axios.get(`${API_BASE}/visitors`, { ...authConfig, params });
            setVisitors(res.data);
        } catch (error) {
            console.error('Failed to fetch visitors:', error);
            toast.error(error.response?.data?.message || 'Failed to load visitor records');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, gateFilter, search]);

    useEffect(() => {
        fetchVisitors();
    }, [fetchVisitors]);

    const handleCheckIn = async (e) => {
        e.preventDefault();
        if (!form.visitorName || !form.phoneNumber || !form.idProofNumber || !form.personToVisit) {
            toast.error('Please fill in all required fields');
            return;
        }

        try {
            await axios.post(`${API_BASE}/visitors/check-in`, form, authConfig);
            toast.success(`Visitor pass issued for ${form.visitorName}`);
            setShowCheckInModal(false);
            setForm({
                visitorName: '',
                phoneNumber: '',
                idProofType: 'Government ID',
                idProofNumber: '',
                personToVisit: '',
                hostDepartment: '',
                purpose: 'Official Meeting',
                gateNumber: 'Gate 1 (Main Gate)',
                badgeNumber: '',
                vehicleNumber: '',
                notes: ''
            });
            fetchVisitors();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to check-in visitor');
        }
    };

    const handleCheckOut = async (visitorId, name) => {
        try {
            setCheckingOutId(visitorId);
            await axios.post(`${API_BASE}/visitors/${visitorId}/check-out`, {}, authConfig);
            toast.success(`Visitor ${name} checked out successfully`);
            fetchVisitors();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to check out visitor');
        } finally {
            setCheckingOutId(null);
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                        <span className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
                            <FaUserFriends />
                        </span>
                        Visitor Management System
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Register campus guests, monitor real-time checked-in visitors, and issue secure gate passes.
                    </p>
                </div>
                <button
                    onClick={() => setShowCheckInModal(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-sm transition-all hover:shadow"
                >
                    <FaPlus className="text-sm" />
                    New Visitor Check-In
                </button>
            </div>

            {/* Filters */}
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="relative">
                    <FaSearch className="absolute left-3.5 top-3.5 text-gray-400 text-sm" />
                    <input
                        type="text"
                        placeholder="Search visitor, host, phone, pass #..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
                <div>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                    >
                        <option value="Checked In">Active Visitors (Currently Inside Campus)</option>
                        <option value="Checked Out">Checked Out History</option>
                        <option value="ALL">All Records</option>
                    </select>
                </div>
                <div>
                    <select
                        value={gateFilter}
                        onChange={(e) => setGateFilter(e.target.value)}
                        className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        <option value="ALL">All Gates</option>
                        <option value="Gate 1 (Main Gate)">Gate 1 (Main Gate)</option>
                        <option value="Gate 2 (Hostel Gate)">Gate 2 (Hostel Gate)</option>
                        <option value="Gate 3 (Service Gate)">Gate 3 (Service Gate)</option>
                        <option value="Gate 4 (Sports Complex)">Gate 4 (Sports Complex)</option>
                    </select>
                </div>
            </div>

            {/* Visitors Table */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center text-gray-500 flex flex-col items-center gap-3">
                        <FaSpinner className="animate-spin text-2xl text-blue-600" />
                        <span>Loading visitor records...</span>
                    </div>
                ) : visitors.length === 0 ? (
                    <div className="p-12 text-center text-gray-500">
                        <FaUserFriends className="text-4xl text-gray-300 mx-auto mb-3" />
                        <p className="font-medium text-gray-700">No visitors found</p>
                        <p className="text-sm text-gray-400 mt-1">There are currently no visitors matching your filter.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-100">
                                <tr>
                                    <th className="py-3.5 px-4">Pass #</th>
                                    <th className="py-3.5 px-4">Visitor & Contact</th>
                                    <th className="py-3.5 px-4">Host / Department</th>
                                    <th className="py-3.5 px-4">Purpose</th>
                                    <th className="py-3.5 px-4">Check-In Time</th>
                                    <th className="py-3.5 px-4">Gate</th>
                                    <th className="py-3.5 px-4">Status</th>
                                    <th className="py-3.5 px-4 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-gray-700">
                                {visitors.map((v) => (
                                    <tr key={v._id} className="hover:bg-gray-50 transition-colors">
                                        <td className="py-3.5 px-4 font-mono font-bold text-blue-700 text-xs">
                                            {v.passNumber}
                                            {v.badgeNumber && (
                                                <div className="text-[10px] text-gray-400 font-normal">Badge: {v.badgeNumber}</div>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="font-semibold text-gray-900">{v.visitorName}</div>
                                            <div className="text-xs text-gray-500 flex items-center gap-1">
                                                <FaPhone className="text-[10px]" /> {v.phoneNumber}
                                            </div>
                                            <div className="text-[10px] text-gray-400 font-mono">
                                                {v.idProofType}: {v.idProofNumber}
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="font-medium text-gray-800">{v.personToVisit}</div>
                                            {v.hostDepartment && (
                                                <div className="text-xs text-gray-400">{v.hostDepartment}</div>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4 text-xs">
                                            <span className="bg-gray-100 px-2 py-0.5 rounded font-medium text-gray-700">
                                                {v.purpose}
                                            </span>
                                            {v.vehicleNumber && (
                                                <div className="text-[10px] text-gray-400 mt-1 flex items-center gap-1 font-mono">
                                                    <FaCar className="text-[10px]" /> {v.vehicleNumber}
                                                </div>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4 text-xs text-gray-600">
                                            <div>{new Date(v.checkInTime).toLocaleDateString('en-IN')}</div>
                                            <div className="text-gray-400">{new Date(v.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                        </td>
                                        <td className="py-3.5 px-4 text-xs text-gray-600">
                                            {v.gateNumber}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                                v.status === 'Checked In'
                                                    ? 'bg-emerald-100 text-emerald-800 animate-pulse'
                                                    : 'bg-gray-100 text-gray-700'
                                            }`}>
                                                {v.status}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 text-right">
                                            {v.status === 'Checked In' ? (
                                                <button
                                                    disabled={checkingOutId === v._id}
                                                    onClick={() => handleCheckOut(v._id, v.visitorName)}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-lg text-xs transition-colors shadow-sm disabled:opacity-50"
                                                >
                                                    {checkingOutId === v._id ? (
                                                        <FaSpinner className="animate-spin" />
                                                    ) : (
                                                        <FaSignOutAlt />
                                                    )}
                                                    Check Out
                                                </button>
                                            ) : (
                                                <span className="text-xs text-gray-400">
                                                    Out at {v.checkOutTime ? new Date(v.checkOutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Check-In Modal */}
            {showCheckInModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-xl rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-blue-50/50">
                            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                <FaUserFriends className="text-blue-600" />
                                Visitor Gate Pass Registration
                            </h2>
                            <button
                                onClick={() => setShowCheckInModal(false)}
                                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg"
                            >
                                <FaTimes />
                            </button>
                        </div>
                        <form onSubmit={handleCheckIn} className="p-6 space-y-4 overflow-y-auto flex-1 text-sm">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Visitor Full Name *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Rajesh Sharma"
                                        value={form.visitorName}
                                        onChange={(e) => setForm({ ...form, visitorName: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Phone Number *</label>
                                    <input
                                        type="tel"
                                        required
                                        placeholder="10-digit mobile number"
                                        value={form.phoneNumber}
                                        onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">ID Proof Type *</label>
                                    <select
                                        value={form.idProofType}
                                        onChange={(e) => setForm({ ...form, idProofType: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                    >
                                        <option value="Government ID">Government ID</option>
                                        <option value="Aadhaar Card">Aadhaar Card</option>
                                        <option value="Driving License">Driving License</option>
                                        <option value="Voter ID">Voter ID</option>
                                        <option value="Passport">Passport</option>
                                        <option value="Student ID">Student ID</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">ID Proof Number *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. XXXX-XXXX-1234"
                                        value={form.idProofNumber}
                                        onChange={(e) => setForm({ ...form, idProofNumber: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Person / Host to Visit *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Dr. Manshi Singh / Registrar Office"
                                        value={form.personToVisit}
                                        onChange={(e) => setForm({ ...form, personToVisit: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Host Department</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Computer Science / Admin"
                                        value={form.hostDepartment}
                                        onChange={(e) => setForm({ ...form, hostDepartment: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Visit Purpose *</label>
                                    <select
                                        value={form.purpose}
                                        onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                    >
                                        <option value="Official Meeting">Official Meeting</option>
                                        <option value="Parent / Guardian Visit">Parent / Guardian Visit</option>
                                        <option value="Vendor / Delivery">Vendor / Delivery</option>
                                        <option value="Campus Tour">Campus Tour</option>
                                        <option value="Event / Seminar">Event / Seminar</option>
                                        <option value="Maintenance Work">Maintenance Work</option>
                                        <option value="Interview / Recruitment">Interview / Recruitment</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Entry Gate *</label>
                                    <select
                                        value={form.gateNumber}
                                        onChange={(e) => setForm({ ...form, gateNumber: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                    >
                                        <option value="Gate 1 (Main Gate)">Gate 1 (Main Gate)</option>
                                        <option value="Gate 2 (Hostel Gate)">Gate 2 (Hostel Gate)</option>
                                        <option value="Gate 3 (Service Gate)">Gate 3 (Service Gate)</option>
                                        <option value="Gate 4 (Sports Complex)">Gate 4 (Sports Complex)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Visitor Badge # (Optional)</label>
                                    <input
                                        type="text"
                                        placeholder="Badge # e.g. V-104"
                                        value={form.badgeNumber}
                                        onChange={(e) => setForm({ ...form, badgeNumber: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Vehicle Number (If any)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. GJ-05-AB-1234"
                                        value={form.vehicleNumber}
                                        onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block font-semibold text-gray-700 mb-1">Notes / Remarks</label>
                                <textarea
                                    rows={2}
                                    placeholder="Any items carried, laptop serial number, or special instructions..."
                                    value={form.notes}
                                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                />
                            </div>
                            <div className="pt-4 flex justify-end gap-3 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setShowCheckInModal(false)}
                                    className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-sm"
                                >
                                    Issue Pass & Check In
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default VisitorManagement;
