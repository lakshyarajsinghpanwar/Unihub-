import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaClock, FaSync, FaSearch, FaEye, FaTimes, FaCheckCircle, FaTimesCircle,
    FaCalendarAlt, FaCommentDots, FaUserTie
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const STATUS_STYLES = {
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    Cancelled: 'bg-gray-100 text-gray-600 border-gray-200'
};

const LeaveManagement = () => {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState('');
    const [type, setType] = useState('');
    const [department, setDepartment] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [selected, setSelected] = useState(null);
    const [decisionForm, setDecisionForm] = useState({ decision: 'Approved', rejectionReason: '', remarks: '' });
    const [processing, setProcessing] = useState(false);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchRequests = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (status) params.set('status', status);
            if (type) params.set('type', type);
            if (department) params.set('department', department);
            if (searchQuery) params.set('search', searchQuery);
            const res = await axios.get(`${API}/api/admin-officer/leave?${params.toString()}`, config);
            setRequests(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to load leave requests');
            setRequests([]);
        } finally {
            setLoading(false);
        }
    }, [status, type, department, searchQuery]);

    useEffect(() => {
        const timer = setTimeout(fetchRequests, searchQuery ? 400 : 0);
        return () => clearTimeout(timer);
    }, [fetchRequests, searchQuery]);

    const departments = [...new Set(requests.map(r => r.staffDepartment).filter(Boolean))].sort();

    const submitDecision = async (e) => {
        e.preventDefault();
        if (decisionForm.decision === 'Rejected' && !decisionForm.rejectionReason.trim()) {
            toast.error('A rejection reason is required');
            return;
        }
        setProcessing(true);
        try {
            const res = await axios.patch(`${API}/api/admin-officer/leave/${selected._id}/decision`, decisionForm, config);
            toast.success(`Leave ${decisionForm.decision}`);
            setRequests(prev => prev.map(r => (r._id === res.data._id ? res.data : r)));
            setSelected(res.data);
            fetchRequests();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Decision failed');
        } finally {
            setProcessing(false);
        }
    };

    const openRequest = (r) => {
        setSelected(r);
        setDecisionForm({ decision: 'Approved', rejectionReason: '', remarks: '' });
    };

    return (
        <div className="p-6 space-y-6">
            <div className="bg-gradient-to-r from-sky-700 via-blue-700 to-indigo-800 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-sky-200">Administrative Officer</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Leave Management</h1>
                        <p className="text-sky-100 text-sm mt-1">Review staff leave applications and approve or reject with a recorded decision.</p>
                    </div>
                    <button onClick={fetchRequests} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl text-sm font-bold transition-all">
                        <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <Stat label="Total Requests" value={requests.length} />
                    <Stat label="Pending" value={requests.filter(r => r.status === 'Pending').length} />
                    <Stat label="Approved" value={requests.filter(r => r.status === 'Approved').length} />
                    <Stat label="Rejected" value={requests.filter(r => r.status === 'Rejected').length} />
                </div>
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex flex-col lg:flex-row gap-3">
                <div className="relative flex-1">
                    <FaSearch className="absolute left-4 top-3.5 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by applicant name or employee ID..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-blue-500 transition-all"
                    />
                </div>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                    <option value="">All Status</option>
                    <option>Pending</option><option>Approved</option><option>Rejected</option><option>Cancelled</option>
                </select>
                <select value={type} onChange={(e) => setType(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                    <option value="">All Types</option>
                    <option>Casual</option><option>Medical</option><option>Earned</option><option>Emergency</option><option>Other</option>
                </select>
                <select value={department} onChange={(e) => setDepartment(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                    <option value="">All Departments</option>
                    {departments.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
            </div>

            {loading ? (
                <div className="flex justify-center items-center py-20">
                    <div className="animate-spin rounded-full h-10 w-10 border-4 border-blue-600 border-t-transparent"></div>
                </div>
            ) : requests.length === 0 ? (
                <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm">
                    <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4"><FaClock size={28} /></div>
                    <h3 className="text-lg font-black text-gray-800">No Leave Requests</h3>
                    <p className="text-gray-500 text-sm mt-1">No leave applications match the current filters.</p>
                </div>
            ) : (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-[10px] font-black uppercase tracking-wider text-gray-400 border-b border-gray-100 bg-gray-50">
                                    <th className="px-5 py-3">Applicant</th>
                                    <th className="px-5 py-3">Type</th>
                                    <th className="px-5 py-3">Date Range</th>
                                    <th className="px-5 py-3">Days</th>
                                    <th className="px-5 py-3">Submitted</th>
                                    <th className="px-5 py-3">Status</th>
                                    <th className="px-5 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {requests.map(r => (
                                    <tr key={r._id} className="hover:bg-blue-50/40 transition-colors">
                                        <td className="px-5 py-3">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-600 to-blue-500 text-white font-black text-sm flex items-center justify-center shrink-0">
                                                    {r.staffName?.charAt(0) || 'S'}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900 leading-tight">{r.staffName}</p>
                                                    <p className="text-xs text-gray-400 font-medium">{r.staffId || ''} {r.staffDepartment ? `• ${r.staffDepartment}` : ''}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-5 py-3"><span className="px-2.5 py-1 rounded-full text-xs font-black text-gray-600 bg-gray-100">{r.leaveType}</span></td>
                                        <td className="px-5 py-3 font-medium text-gray-700">
                                            {new Date(r.startDate).toLocaleDateString('en-IN')} → {new Date(r.endDate).toLocaleDateString('en-IN')}
                                        </td>
                                        <td className="px-5 py-3 font-black text-gray-800">{r.days} day{r.days > 1 ? 's' : ''}</td>
                                        <td className="px-5 py-3 text-gray-500">{new Date(r.createdAt).toLocaleDateString('en-IN')}</td>
                                        <td className="px-5 py-3">
                                            <span className={`px-2.5 py-1 rounded-full text-xs font-black border ${STATUS_STYLES[r.status] || STATUS_STYLES.Pending}`}>{r.status}</span>
                                        </td>
                                        <td className="px-5 py-3 text-right">
                                            <button onClick={() => openRequest(r)} className="p-2 bg-gray-50 hover:bg-blue-50 text-gray-600 hover:text-blue-700 rounded-lg transition-all"><FaEye size={12} /></button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {selected && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="p-6 bg-gradient-to-r from-sky-700 to-blue-700 text-white flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-white/10 rounded-2xl"><FaUserTie className="text-xl" /></div>
                                <div>
                                    <h3 className="text-lg font-black">{selected.staffName}</h3>
                                    <p className="text-xs text-sky-100">{selected.staffPosition || 'Staff'} • {selected.staffDepartment || '—'}</p>
                                </div>
                            </div>
                            <button onClick={() => setSelected(null)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl"><FaTimes size={16} /></button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-5">
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                                <InfoBox label="Leave Type" value={selected.leaveType} />
                                <InfoBox label="No. of Days" value={`${selected.days} day${selected.days > 1 ? 's' : ''}`} />
                                <InfoBox label="Status" value={selected.status} />
                            </div>
                            <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100 flex items-center gap-3 text-xs">
                                <FaCalendarAlt className="text-blue-600 shrink-0" />
                                <span className="font-bold text-gray-800">
                                    {new Date(selected.startDate).toLocaleDateString('en-IN')} — {new Date(selected.endDate).toLocaleDateString('en-IN')}
                                </span>
                            </div>
                            <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                                <p className="text-[10px] font-bold uppercase text-gray-400 mb-1.5 flex items-center gap-1.5"><FaCommentDots className="text-blue-600" /> Reason</p>
                                <p className="text-sm font-medium text-gray-800 leading-relaxed">{selected.reason}</p>
                            </div>

                            {selected.status !== 'Pending' && selected.reviewedByName && (
                                <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 text-xs">
                                    <p className="font-black text-blue-900 flex items-center gap-2">
                                        <FaCheckCircle className="text-blue-600" /> {selected.decision || selected.status} by {selected.reviewedByName}
                                        <span className="text-blue-400 font-medium">on {new Date(selected.reviewedAt).toLocaleString('en-IN')}</span>
                                    </p>
                                    {selected.rejectionReason && (
                                        <p className="text-rose-700 font-semibold mt-1.5">Reason: {selected.rejectionReason}</p>
                                    )}
                                    {selected.remarks && <p className="text-gray-700 mt-1">Remarks: {selected.remarks}</p>}
                                </div>
                            )}

                            {selected.status === 'Pending' && (
                                <form onSubmit={submitDecision} className="space-y-4 pt-2 border-t border-gray-100">
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Decision</label>
                                        <div className="grid grid-cols-2 gap-3">
                                            <button
                                                type="button"
                                                onClick={() => setDecisionForm({ ...decisionForm, decision: 'Approved' })}
                                                className={`py-3 rounded-2xl text-xs font-black border-2 transition-all ${decisionForm.decision === 'Approved' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-gray-200 text-gray-500 hover:border-emerald-300'}`}
                                            >
                                                <FaCheckCircle className="inline mr-1.5" /> Approve
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setDecisionForm({ ...decisionForm, decision: 'Rejected' })}
                                                className={`py-3 rounded-2xl text-xs font-black border-2 transition-all ${decisionForm.decision === 'Rejected' ? 'border-rose-500 bg-rose-50 text-rose-700' : 'border-gray-200 text-gray-500 hover:border-rose-300'}`}
                                            >
                                                <FaTimesCircle className="inline mr-1.5" /> Reject
                                            </button>
                                        </div>
                                    </div>
                                    {decisionForm.decision === 'Rejected' && (
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Rejection Reason *</label>
                                            <textarea
                                                value={decisionForm.rejectionReason}
                                                onChange={(e) => setDecisionForm({ ...decisionForm, rejectionReason: e.target.value })}
                                                rows={2}
                                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-rose-400 outline-none"
                                            />
                                        </div>
                                    )}
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Remarks (optional)</label>
                                        <textarea
                                            value={decisionForm.remarks}
                                            onChange={(e) => setDecisionForm({ ...decisionForm, remarks: e.target.value })}
                                            rows={2}
                                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-blue-400 outline-none"
                                        />
                                    </div>
                                    <div className="flex justify-end gap-3">
                                        <button type="button" onClick={() => setSelected(null)} className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold">Cancel</button>
                                        <button type="submit" disabled={processing} className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black shadow-md">
                                            {processing ? 'Processing...' : `Submit ${decisionForm.decision}`}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>

                        {selected.status !== 'Pending' && (
                            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-between items-center shrink-0">
                                <button onClick={() => setSelected(null)} className="px-5 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold">Close</button>
                                <span className="text-xs font-bold text-gray-500">Finalized — cannot be re-processed</span>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

const Stat = ({ label, value }) => (
    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-sky-100">{label}</p>
        <p className="text-2xl font-black mt-0.5">{value}</p>
    </div>
);

const InfoBox = ({ label, value }) => (
    <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
        <p className="text-[10px] font-bold uppercase text-gray-400">{label}</p>
        <p className="font-black text-gray-800 mt-0.5">{value}</p>
    </div>
);

export default LeaveManagement;