import React, { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSearch, FaTimes, FaReply, FaExclamationCircle, FaCheckCircle, FaRobot
} from 'react-icons/fa';
import {
    HOSTEL_API,
    HostelPageHeader,
    HostelSummaryStrip,
    HostelStatusPill,
    HostelPriorityPill,
    HostelEmptyState,
    HostelLoadingState,
    HostelErrorState,
    useAuthConfig,
    inputCls,
    selectCls,
    labelCls,
    btnPrimary,
    btnSecondary,
    modalBackdrop,
    modalPanel
} from './HostelShared';

const STATUS_OPTIONS = ['Pending', 'In Review', 'In Progress', 'Resolved', 'Rejected'];

const HostelComplaints = () => {
    const [complaints, setComplaints] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');

    // Response Modal State
    const [activeComplaint, setActiveComplaint] = useState(null);
    const [newStatus, setNewStatus] = useState('');
    const [responseText, setResponseText] = useState('');
    const [saving, setSaving] = useState(false);

    const config = useAuthConfig();

    const fetchComplaints = useCallback(async (isManual = false) => {
        if (isManual) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const params = {};
            if (search.trim()) params.search = search.trim();
            if (statusFilter !== 'All') params.status = statusFilter;

            const res = await axios.get(`${HOSTEL_API}/complaints`, { ...config, params });
            setComplaints(res.data);
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load hostel complaints.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [search, statusFilter]);

    useEffect(() => {
        fetchComplaints();
    }, [fetchComplaints]);

    const openResponseModal = (comp) => {
        setActiveComplaint(comp);
        setNewStatus(comp.status || 'In Progress');
        setResponseText(comp.adminResponse || '');
    };

    const closeResponseModal = () => {
        setActiveComplaint(null);
        setNewStatus('');
        setResponseText('');
    };

    const handleSaveResponse = async (e) => {
        e.preventDefault();
        if (!activeComplaint) return;
        setSaving(true);

        try {
            await axios.put(`${API_BASE_URL}/api/complaints/${activeComplaint._id}`, {
                status: newStatus,
                adminResponse: responseText.trim()
            }, config);

            toast.success('Complaint response saved successfully');
            closeResponseModal();
            fetchComplaints(false);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update complaint response');
        } finally {
            setSaving(false);
        }
    };

    const pendingCount = complaints.filter(c => c.status === 'Pending').length;
    const inProgressCount = complaints.filter(c => c.status === 'In Progress' || c.status === 'In Review').length;
    const resolvedCount = complaints.filter(c => c.status === 'Resolved').length;

    const summaryItems = [
        {
            label: 'Total Issues',
            value: complaints.length,
            sub: 'reported',
            icon: <FaExclamationCircle />,
            helper: 'Assigned floor issues',
            helperClass: 'text-gray-500'
        },
        {
            label: 'Pending',
            value: pendingCount,
            sub: 'unresolved',
            icon: <FaExclamationCircle />,
            helper: 'Requires response',
            helperClass: 'text-amber-600'
        },
        {
            label: 'In Progress',
            value: inProgressCount,
            sub: 'under review',
            helper: 'Being remediated',
            helperClass: 'text-blue-600'
        },
        {
            label: 'Resolved',
            value: resolvedCount,
            sub: 'closed',
            icon: <FaCheckCircle />,
            helper: 'Completed issues',
            helperClass: 'text-emerald-600'
        }
    ];

    return (
        <div className="space-y-4">
            {/* Compact Header */}
            <HostelPageHeader
                title="Hostel Complaints"
                subtitle="Resolve issues reported by residents within your assigned floors."
                section="Hostel Management"
                onRefresh={() => fetchComplaints(true)}
                refreshing={refreshing}
            />

            {/* Compact Summary Strip */}
            <HostelSummaryStrip items={summaryItems} />

            {/* Compact Filter Toolbar */}
            <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-2xs">
                <form
                    onSubmit={(e) => { e.preventDefault(); fetchComplaints(); }}
                    className="flex flex-col sm:flex-row items-center gap-2"
                >
                    <div className="relative flex-1 w-full">
                        <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                        <input
                            type="text"
                            placeholder="Search subject, resident name, enrollment..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className={`${inputCls} pl-8`}
                        />
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className={`${selectCls} sm:w-40`}
                        >
                            <option value="All">All Statuses</option>
                            {STATUS_OPTIONS.map(st => (
                                <option key={st} value={st}>{st}</option>
                            ))}
                        </select>

                        <button type="submit" className={btnPrimary}>
                            Search
                        </button>
                    </div>
                </form>
            </div>

            {/* Complaints Table */}
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                    <div>
                        <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                            Complaints Log ({complaints.length})
                        </h2>
                        <p className="text-[11px] text-gray-500">
                            Maintenance, electrical, plumbing, and general hostel reports
                        </p>
                    </div>
                </div>

                {loading ? (
                    <HostelLoadingState message="Loading hostel complaints..." />
                ) : error ? (
                    <HostelErrorState message={error} onRetry={() => fetchComplaints(true)} />
                ) : complaints.length === 0 ? (
                    <HostelEmptyState
                        title="No complaints found"
                        message="No unresolved complaints have been filed by students on your assigned floors."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/70 text-gray-600 font-semibold border-b border-gray-200">
                                    <th className="py-2.5 px-3">Resident &amp; Room</th>
                                    <th className="py-2.5 px-3">Subject</th>
                                    <th className="py-2.5 px-3">Category</th>
                                    <th className="py-2.5 px-3">Priority</th>
                                    <th className="py-2.5 px-3">Status</th>
                                    <th className="py-2.5 px-3">Logged</th>
                                    <th className="py-2.5 px-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {complaints.map((c) => (
                                    <tr key={c._id} className="hover:bg-gray-50/80 transition-colors">
                                        <td className="py-2.5 px-3">
                                            <div className="font-semibold text-gray-900">{c.studentName || c.student?.name}</div>
                                            <div className="text-[11px] text-gray-500 font-mono">
                                                {c.enrollmentNo || c.student?.enrollmentNo}
                                                {(c.roomNumber || c.student?.roomNumber) ? ` · Room ${c.roomNumber || c.student?.roomNumber}` : ''}
                                            </div>
                                        </td>
                                        <td className="py-2.5 px-3">
                                            <div className="font-semibold text-gray-900 max-w-sm truncate">
                                                {c.subject}
                                            </div>
                                            <div className="text-[11px] text-gray-500 truncate max-w-sm">
                                                {c.description}
                                            </div>
                                        </td>
                                        <td className="py-2.5 px-3 font-medium text-gray-700">
                                            {c.category}
                                        </td>
                                        <td className="py-2.5 px-3">
                                            <HostelPriorityPill priority={c.priority} />
                                        </td>
                                        <td className="py-2.5 px-3">
                                            <HostelStatusPill status={c.status} />
                                        </td>
                                        <td className="py-2.5 px-3 text-gray-500 font-medium whitespace-nowrap">
                                            {new Date(c.createdAt).toLocaleDateString()}
                                        </td>
                                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                            <button
                                                onClick={() => openResponseModal(c)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors"
                                            >
                                                <FaReply className="text-[10px]" />
                                                <span>Respond</span>
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Professional ERP Complaint Response Modal */}
            {activeComplaint && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-gray-900">
                                    Respond to Complaint
                                </h3>
                                <p className="text-xs text-gray-500">
                                    {activeComplaint.subject}
                                </p>
                            </div>
                            <button
                                onClick={closeResponseModal}
                                className="text-gray-400 hover:text-gray-600 p-1 rounded-md"
                            >
                                <FaTimes />
                            </button>
                        </div>

                        <form onSubmit={handleSaveResponse} className="p-5 space-y-4">
                            {/* Resident Info Box */}
                            <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 text-xs">
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-gray-600">
                                    <div>
                                        <span className="text-gray-400 block text-[10px] uppercase font-bold">Resident</span>
                                        <span className="font-semibold text-gray-900">{activeComplaint.studentName || activeComplaint.student?.name}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400 block text-[10px] uppercase font-bold">Enrollment</span>
                                        <span className="font-mono font-semibold text-gray-900">{activeComplaint.enrollmentNo || activeComplaint.student?.enrollmentNo}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400 block text-[10px] uppercase font-bold">Category</span>
                                        <span className="font-semibold text-gray-900">{activeComplaint.category}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400 block text-[10px] uppercase font-bold">Priority</span>
                                        <HostelPriorityPill priority={activeComplaint.priority} />
                                    </div>
                                </div>
                                <div className="mt-2.5 pt-2.5 border-t border-gray-200 text-gray-700">
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold mb-0.5">Description</span>
                                    <p className="leading-relaxed text-xs">{activeComplaint.description}</p>
                                </div>

                                {activeComplaint.aiClassification?.suggestedPriority && (
                                    <div className="mt-2 flex items-center gap-1.5 text-[11px] text-indigo-700 bg-indigo-50 p-2 rounded border border-indigo-100">
                                        <FaRobot className="text-indigo-600" />
                                        <span>AI Triage Suggested: <strong>{activeComplaint.aiClassification.suggestedPriority}</strong> priority</span>
                                    </div>
                                )}
                            </div>

                            {/* Status Selector */}
                            <div>
                                <label className={labelCls}>Update Complaint Status *</label>
                                <select
                                    value={newStatus}
                                    onChange={(e) => setNewStatus(e.target.value)}
                                    className={selectCls}
                                    required
                                >
                                    {STATUS_OPTIONS.map(st => (
                                        <option key={st} value={st}>{st}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Response Textarea */}
                            <div>
                                <label className={labelCls}>Warden Response &amp; Remediation Notes *</label>
                                <textarea
                                    rows={3}
                                    value={responseText}
                                    onChange={(e) => setResponseText(e.target.value)}
                                    placeholder="Explain remediation action taken, plumber/electrician visit scheduled, etc..."
                                    className={inputCls}
                                    required
                                />
                            </div>

                            {/* Form Actions */}
                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-200">
                                <button
                                    type="button"
                                    onClick={closeResponseModal}
                                    className={btnSecondary}
                                    disabled={saving}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className={btnPrimary}
                                    disabled={saving}
                                >
                                    {saving ? 'Saving Response...' : 'Save Response'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default HostelComplaints;
