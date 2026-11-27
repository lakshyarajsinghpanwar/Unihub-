import { useState, useEffect, useCallback, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaClock, FaSync, FaSearch, FaEye, FaTimes, FaCheckCircle, FaTimesCircle,
    FaCalendarAlt, FaCommentDots, FaUserTie, FaCheck, FaExclamationCircle
} from 'react-icons/fa';

import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';
import AdminModal from '../../components/Admin/AdminModal';

const API = `${API_BASE_URL}`;

const STATUS_PILL_STYLES = {
    Pending: 'bg-amber-50 text-amber-700 border-amber-200/80',
    Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200/80',
    Cancelled: 'bg-gray-100 text-gray-600 border-gray-200'
};

const LeaveManagement = () => {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState('');
    const [type, setType] = useState('');
    const [department, setDepartment] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    // Modal & decision state
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [decisionForm, setDecisionForm] = useState({ decision: 'Approved', rejectionReason: '', remarks: '' });
    const [processing, setProcessing] = useState(false);

    const getAuthConfig = useCallback(() => {
        const token = localStorage.getItem('token');
        return { headers: { Authorization: `Bearer ${token}` } };
    }, []);

    const fetchRequests = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (status) params.set('status', status);
            if (type) params.set('type', type);
            if (department) params.set('department', department);
            if (searchQuery) params.set('search', searchQuery);

            const res = await axios.get(`${API}/api/admin-officer/leave?${params.toString()}`, getAuthConfig());
            setRequests(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to load leave applications');
            setRequests([]);
        } finally {
            setLoading(false);
        }
    }, [status, type, department, searchQuery, getAuthConfig]);

    useEffect(() => {
        const timer = setTimeout(fetchRequests, searchQuery ? 350 : 0);
        return () => clearTimeout(timer);
    }, [fetchRequests, searchQuery]);

    const departments = useMemo(() => {
        return [...new Set(requests.map(r => r.staffDepartment).filter(Boolean))].sort();
    }, [requests]);

    const openRequestModal = (r) => {
        setSelectedRequest(r);
        setDecisionForm({ decision: 'Approved', rejectionReason: '', remarks: '' });
    };

    const submitDecision = async (e) => {
        e.preventDefault();
        if (decisionForm.decision === 'Rejected' && !decisionForm.rejectionReason.trim()) {
            toast.error('A rejection reason is required');
            return;
        }
        setProcessing(true);
        try {
            const res = await axios.patch(
                `${API}/api/admin-officer/leave/${selectedRequest._id}/decision`,
                decisionForm,
                getAuthConfig()
            );
            toast.success(`Leave request ${decisionForm.decision.toLowerCase()} successfully`);
            setRequests(prev => prev.map(r => (r._id === res.data._id ? res.data : r)));
            setSelectedRequest(res.data);
            fetchRequests();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to process decision');
        } finally {
            setProcessing(false);
        }
    };

    // Metric Calculations
    const pendingCount = requests.filter(r => r.status === 'Pending').length;
    const approvedCount = requests.filter(r => r.status === 'Approved').length;
    const rejectedCount = requests.filter(r => r.status === 'Rejected').length;

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
            {/* 1. Compact Page Header */}
            <AdminPageHeader
                category="ADMINISTRATIVE OFFICER"
                title="Leave Management"
                subtitle="Review staff leave applications and approve or reject with a recorded decision."
                icon={<FaClock />}
                actions={
                    <button
                        type="button"
                        onClick={fetchRequests}
                        disabled={loading}
                        className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-60 cursor-pointer"
                    >
                        <FaSync className={loading ? 'animate-spin' : ''} />
                        <span>Refresh</span>
                    </button>
                }
            />

            {/* 2. Compact Statistics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <AdminMetricCard
                    label="Total Requests"
                    value={requests.length}
                    icon={<FaClock size={16} />}
                    iconColorClass="bg-blue-50 text-blue-600"
                    subtext="All leave submissions"
                />
                <AdminMetricCard
                    label="Pending"
                    value={pendingCount}
                    icon={<FaExclamationCircle size={16} />}
                    iconColorClass="bg-amber-50 text-amber-600"
                    subtext="Awaiting decision"
                />
                <AdminMetricCard
                    label="Approved"
                    value={approvedCount}
                    icon={<FaCheckCircle size={16} />}
                    iconColorClass="bg-emerald-50 text-emerald-600"
                    subtext="Granted leaves"
                />
                <AdminMetricCard
                    label="Rejected"
                    value={rejectedCount}
                    icon={<FaTimesCircle size={16} />}
                    iconColorClass="bg-rose-50 text-rose-600"
                    subtext="Declined requests"
                />
            </div>

            {/* 3. Compact Filter Toolbar */}
            <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-gray-200/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                    <FaSearch className="absolute left-3.5 top-3 text-gray-400 text-xs" />
                    <input
                        type="text"
                        placeholder="Search applicant name or employee ID..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 placeholder-gray-400 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 outline-none transition-all"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:bg-white focus:border-blue-500 outline-none"
                    >
                        <option value="">All Status</option>
                        <option value="Pending">Pending</option>
                        <option value="Approved">Approved</option>
                        <option value="Rejected">Rejected</option>
                        <option value="Cancelled">Cancelled</option>
                    </select>

                    <select
                        value={type}
                        onChange={(e) => setType(e.target.value)}
                        className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:bg-white focus:border-blue-500 outline-none"
                    >
                        <option value="">All Types</option>
                        <option value="Casual">Casual</option>
                        <option value="Medical">Medical</option>
                        <option value="Earned">Earned</option>
                        <option value="Emergency">Emergency</option>
                        <option value="Other">Other</option>
                    </select>

                    <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:bg-white focus:border-blue-500 outline-none max-w-[190px]"
                    >
                        <option value="">All Departments</option>
                        {departments.map(d => (
                            <option key={d} value={d}>{d}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* 4. Compact Leave Applications Table */}
            <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
                {loading ? (
                    <div className="py-16 text-center text-gray-400">
                        <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                        <p className="text-xs font-bold text-gray-500">Loading leave applications...</p>
                    </div>
                ) : requests.length === 0 ? (
                    <div className="py-16 px-4 text-center">
                        <div className="w-12 h-12 bg-gray-50 text-gray-400 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-gray-100">
                            <FaClock size={20} />
                        </div>
                        <h3 className="text-sm font-black text-gray-800">No Leave Requests Found</h3>
                        <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                            No leave records match the current filter or search criteria.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/80 border-b border-gray-200/80">
                                    <th className="py-2.5 px-4 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Applicant
                                    </th>
                                    <th className="py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Type
                                    </th>
                                    <th className="py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Date Range
                                    </th>
                                    <th className="py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Days
                                    </th>
                                    <th className="py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Submitted
                                    </th>
                                    <th className="py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Status
                                    </th>
                                    <th className="py-2.5 px-4 text-gray-600 font-black uppercase tracking-wider text-[10px] text-right">
                                        Action
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {requests.map(r => {
                                    const statusVal = r.status || 'Pending';

                                    return (
                                        <tr key={r._id} className="hover:bg-blue-50/20 transition-colors">
                                            {/* Applicant */}
                                            <td className="py-2.5 px-4">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 font-black text-xs flex items-center justify-center shrink-0">
                                                        {r.staffName?.charAt(0) || 'S'}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-bold text-gray-900 leading-tight truncate">
                                                            {r.staffName}
                                                        </p>
                                                        <p className="text-[11px] text-gray-400 font-medium truncate mt-0.5">
                                                            {r.staffId || ''} {r.staffDepartment ? `· ${r.staffDepartment}` : ''}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Leave Type */}
                                            <td className="py-2.5 px-3">
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-gray-100 text-gray-700 border border-gray-200/80">
                                                    {r.leaveType}
                                                </span>
                                            </td>

                                            {/* Date Range */}
                                            <td className="py-2.5 px-3 font-semibold text-gray-700 whitespace-nowrap">
                                                {new Date(r.startDate).toLocaleDateString('en-IN')} → {new Date(r.endDate).toLocaleDateString('en-IN')}
                                            </td>

                                            {/* Days */}
                                            <td className="py-2.5 px-3 font-bold text-gray-800">
                                                {r.days} day{r.days > 1 ? 's' : ''}
                                            </td>

                                            {/* Submitted */}
                                            <td className="py-2.5 px-3 text-gray-500 font-medium whitespace-nowrap">
                                                {new Date(r.createdAt).toLocaleDateString('en-IN')}
                                            </td>

                                            {/* Status */}
                                            <td className="py-2.5 px-3">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                                    STATUS_PILL_STYLES[statusVal] || STATUS_PILL_STYLES.Pending
                                                }`}>
                                                    {statusVal}
                                                </span>
                                            </td>

                                            {/* Action: ONLY eye icon with title and aria-label */}
                                            <td className="py-2.5 px-4 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => openRequestModal(r)}
                                                    title="View Leave Details"
                                                    aria-label="View Leave Details"
                                                    className="p-1.5 text-gray-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                                >
                                                    <FaEye size={13} />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* 5. Compact Leave Details & Decision Dialog (AdminModal) */}
            {selectedRequest && (
                <AdminModal
                    isOpen={Boolean(selectedRequest)}
                    onClose={() => setSelectedRequest(null)}
                    title={selectedRequest.staffName}
                    subtitle={`${selectedRequest.staffPosition || 'Staff'} · ${selectedRequest.staffDepartment || 'Department'}`}
                    category="LEAVE APPLICATION"
                    icon={<FaUserTie className="text-blue-600" />}
                    size="md"
                    footer={
                        selectedRequest.status !== 'Pending' ? (
                            <div className="flex items-center justify-between w-full">
                                <span className="text-[11px] font-bold text-gray-500">
                                    Finalized application — records cannot be altered.
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setSelectedRequest(null)}
                                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                                >
                                    Close
                                </button>
                            </div>
                        ) : null
                    }
                >
                    <div className="space-y-4">
                        {/* Summary Grid */}
                        <div className="grid grid-cols-3 gap-2.5">
                            <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Leave Type</p>
                                <p className="text-xs font-bold text-gray-800 mt-0.5 truncate">{selectedRequest.leaveType}</p>
                            </div>
                            <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Duration</p>
                                <p className="text-xs font-bold text-gray-800 mt-0.5 truncate">{selectedRequest.days} day{selectedRequest.days > 1 ? 's' : ''}</p>
                            </div>
                            <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Status</p>
                                <p className="text-xs font-bold mt-0.5 truncate">
                                    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-black border ${STATUS_PILL_STYLES[selectedRequest.status] || STATUS_PILL_STYLES.Pending}`}>
                                        {selectedRequest.status}
                                    </span>
                                </p>
                            </div>
                        </div>

                        {/* Date Range Card */}
                        <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100 flex items-center gap-2.5 text-xs font-semibold text-gray-800">
                            <FaCalendarAlt className="text-blue-600 shrink-0" />
                            <span>
                                {new Date(selectedRequest.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                {' '}—{' '}
                                {new Date(selectedRequest.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </span>
                        </div>

                        {/* Reason Card */}
                        <div className="p-3.5 bg-gray-50/80 rounded-xl border border-gray-100">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1 flex items-center gap-1.5">
                                <FaCommentDots className="text-blue-600" />
                                <span>Reason for Leave</span>
                            </p>
                            <p className="text-xs font-medium text-gray-800 leading-relaxed">
                                {selectedRequest.reason || 'No detailed reason provided.'}
                            </p>
                        </div>

                        {/* Finalized Decision Banner */}
                        {selectedRequest.status !== 'Pending' && selectedRequest.reviewedByName && (
                            <div className="p-3.5 bg-blue-50/70 border border-blue-100 rounded-xl text-xs text-blue-900 space-y-1">
                                <p className="font-black flex items-center gap-1.5">
                                    <FaCheckCircle className="text-blue-600" />
                                    <span>{selectedRequest.decision || selectedRequest.status} by {selectedRequest.reviewedByName}</span>
                                    <span className="text-blue-500 font-normal text-[11px]">
                                        on {new Date(selectedRequest.reviewedAt).toLocaleString('en-IN')}
                                    </span>
                                </p>
                                {selectedRequest.rejectionReason && (
                                    <p className="text-rose-700 font-semibold pt-1">
                                        Rejection Reason: {selectedRequest.rejectionReason}
                                    </p>
                                )}
                                {selectedRequest.remarks && (
                                    <p className="text-gray-600 font-medium pt-0.5">
                                        Remarks: {selectedRequest.remarks}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Interactive Decision Form for Pending Requests */}
                        {selectedRequest.status === 'Pending' && (
                            <form onSubmit={submitDecision} className="space-y-3 pt-3 border-t border-gray-100">
                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                                        Decision
                                    </label>
                                    <div className="grid grid-cols-2 gap-2.5">
                                        <button
                                            type="button"
                                            onClick={() => setDecisionForm({ ...decisionForm, decision: 'Approved' })}
                                            className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                                decisionForm.decision === 'Approved'
                                                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/20'
                                                    : 'border-gray-200 text-gray-600 hover:border-emerald-300'
                                            }`}
                                        >
                                            <FaCheckCircle className={decisionForm.decision === 'Approved' ? 'text-emerald-600' : 'text-gray-400'} />
                                            <span>Approve</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDecisionForm({ ...decisionForm, decision: 'Rejected' })}
                                            className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                                decisionForm.decision === 'Rejected'
                                                    ? 'border-rose-500 bg-rose-50 text-rose-700 ring-1 ring-rose-500/20'
                                                    : 'border-gray-200 text-gray-600 hover:border-rose-300'
                                            }`}
                                        >
                                            <FaTimesCircle className={decisionForm.decision === 'Rejected' ? 'text-rose-600' : 'text-gray-400'} />
                                            <span>Reject</span>
                                        </button>
                                    </div>
                                </div>

                                {decisionForm.decision === 'Rejected' && (
                                    <div>
                                        <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                            Rejection Reason <span className="text-red-500">*</span>
                                        </label>
                                        <textarea
                                            value={decisionForm.rejectionReason}
                                            onChange={(e) => setDecisionForm({ ...decisionForm, rejectionReason: e.target.value })}
                                            rows={2}
                                            placeholder="Specify reason for rejecting application..."
                                            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-rose-400 outline-none"
                                            required
                                        />
                                    </div>
                                )}

                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                        Administrative Remarks (optional)
                                    </label>
                                    <textarea
                                        value={decisionForm.remarks}
                                        onChange={(e) => setDecisionForm({ ...decisionForm, remarks: e.target.value })}
                                        rows={2}
                                        placeholder="Add internal remarks or notes..."
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-blue-400 outline-none"
                                    />
                                </div>

                                <div className="flex justify-end gap-2.5 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedRequest(null)}
                                        className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-60 cursor-pointer"
                                    >
                                        <FaCheck size={11} />
                                        <span>{processing ? 'Processing...' : `Submit ${decisionForm.decision}`}</span>
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </AdminModal>
            )}
        </div>
    );
};

export default LeaveManagement;