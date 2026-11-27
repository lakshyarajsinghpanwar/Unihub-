import { useState, useEffect, useCallback, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaFileAlt, FaSync, FaSearch, FaEye, FaCheckCircle, FaTimesCircle,
    FaExclamationTriangle, FaPlus, FaUpload, FaPaperclip, FaUser, FaBuilding
} from 'react-icons/fa';

import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';
import AdminModal from '../../components/Admin/AdminModal';

const API = `${API_BASE_URL}`;

const STATUS_CONFIG = {
    'PENDING_UPLOAD': { label: 'Pending Upload', style: 'bg-amber-50 text-amber-700 border-amber-200/80' },
    'Pending': { label: 'Pending Verification', style: 'bg-blue-50 text-blue-700 border-blue-200/80' },
    'Verified': { label: 'Verified', style: 'bg-emerald-50 text-emerald-700 border-emerald-200/80' },
    'Correction Required': { label: 'Correction Required', style: 'bg-orange-50 text-orange-700 border-orange-200/80' },
    'Rejected': { label: 'Rejected', style: 'bg-rose-50 text-rose-700 border-rose-200/80' }
};

const getStatusBadge = (status) => {
    const config = STATUS_CONFIG[status] || { label: status || 'Pending', style: 'bg-gray-100 text-gray-700 border-gray-200' };
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${config.style}`}>
            {config.label}
        </span>
    );
};

const DocumentVerification = () => {
    const [docs, setDocs] = useState([]);
    const [staffList, setStaffList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState('');
    const [type, setType] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    // Modal state
    const [selected, setSelected] = useState(null);
    const [reason, setReason] = useState('');
    const [processing, setProcessing] = useState(false);

    const [createOpen, setCreateOpen] = useState(false);
    const [createForm, setCreateForm] = useState({
        ownerId: '', documentType: 'Degree Certificate', title: '', description: '', referenceNo: ''
    });
    const [file, setFile] = useState(null);
    const [saving, setSaving] = useState(false);

    const getAuthConfig = useCallback(() => {
        const token = localStorage.getItem('token');
        return { headers: { Authorization: `Bearer ${token}` } };
    }, []);

    const fetchDocs = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (status) params.set('status', status);
            if (type) params.set('type', type);
            if (searchQuery) params.set('search', searchQuery);
            const res = await axios.get(`${API}/api/admin-officer/documents?${params.toString()}`, getAuthConfig());
            setDocs(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to load documents');
            setDocs([]);
        } finally {
            setLoading(false);
        }
    }, [status, type, searchQuery, getAuthConfig]);

    useEffect(() => {
        const timer = setTimeout(fetchDocs, searchQuery ? 350 : 0);
        return () => clearTimeout(timer);
    }, [fetchDocs, searchQuery]);

    const openCreate = async () => {
        setCreateForm({ ownerId: '', documentType: 'Degree Certificate', title: '', description: '', referenceNo: '' });
        setFile(null);
        setCreateOpen(true);
        try {
            const res = await axios.get(`${API}/api/admin-officer/staff`, getAuthConfig());
            setStaffList(Array.isArray(res.data) ? res.data : []);
        } catch {
            setStaffList([]);
        }
    };

    const submitCreate = async (e) => {
        e.preventDefault();
        if (!createForm.title.trim()) {
            toast.error('Document title is required');
            return;
        }
        setSaving(true);
        try {
            const fd = new FormData();
            Object.entries(createForm).forEach(([k, v]) => { if (v !== '' && v !== null) fd.append(k, v); });
            if (file) fd.append('file', file);
            await axios.post(`${API}/api/admin-officer/documents`, fd, getAuthConfig());
            toast.success('Document registered for verification');
            setCreateOpen(false);
            fetchDocs();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Registration failed');
        } finally {
            setSaving(false);
        }
    };

    const submitDecision = async (decision) => {
        const needReason = decision !== 'Verified';
        if (needReason && !reason.trim()) {
            toast.error('A remark or reason is required for this decision');
            return;
        }
        setProcessing(true);
        try {
            const res = await axios.patch(`${API}/api/admin-officer/documents/${selected._id}/decision`, {
                status: decision,
                rejectionReason: needReason ? reason : undefined,
                remarks: reason || undefined
            }, getAuthConfig());
            toast.success(`Document marked as ${decision}`);
            setSelected(res.data);
            fetchDocs();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Decision processing failed');
        } finally {
            setProcessing(false);
        }
    };

    // Derived metric counts
    const pendingCount = docs.filter(d => d.status === 'Pending' || d.status === 'PENDING_UPLOAD').length;
    const verifiedCount = docs.filter(d => d.status === 'Verified').length;
    const correctionCount = docs.filter(d => d.status === 'Correction Required').length;

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
            {/* 1. Compact Page Header */}
            <AdminPageHeader
                category="ADMINISTRATIVE OFFICER"
                title="Document Verification"
                subtitle="Register documents and process verification requests."
                icon={<FaFileAlt />}
                actions={
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={fetchDocs}
                            disabled={loading}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-60 cursor-pointer"
                        >
                            <FaSync className={loading ? 'animate-spin' : ''} size={11} />
                            <span>Refresh</span>
                        </button>
                        <button
                            type="button"
                            onClick={openCreate}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
                        >
                            <FaPlus size={11} />
                            <span>Register Document</span>
                        </button>
                    </div>
                }
            />

            {/* 2. Compact Statistics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <AdminMetricCard
                    label="Total Documents"
                    value={docs.length}
                    icon={<FaFileAlt size={16} />}
                    iconColorClass="bg-blue-50 text-blue-600"
                    subtext="All registered records"
                />
                <AdminMetricCard
                    label="Pending Queue"
                    value={pendingCount}
                    icon={<FaFileAlt size={16} />}
                    iconColorClass="bg-amber-50 text-amber-600"
                    subtext="Awaiting review"
                />
                <AdminMetricCard
                    label="Verified"
                    value={verifiedCount}
                    icon={<FaCheckCircle size={16} />}
                    iconColorClass="bg-emerald-50 text-emerald-600"
                    subtext="Officially verified"
                />
                <AdminMetricCard
                    label="Correction Required"
                    value={correctionCount}
                    icon={<FaExclamationTriangle size={16} />}
                    iconColorClass="bg-orange-50 text-orange-600"
                    subtext="Returned for resubmission"
                />
            </div>

            {/* 3. Compact Filter Toolbar */}
            <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-gray-200/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                    <FaSearch className="absolute left-3.5 top-3 text-gray-400 text-xs" />
                    <input
                        type="text"
                        placeholder="Search by title, owner, or reference no..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 placeholder-gray-400 focus:bg-white focus:border-blue-500 outline-none transition-all"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:bg-white focus:border-blue-500 outline-none cursor-pointer"
                    >
                        <option value="">All Status</option>
                        <option value="Pending">Pending Verification</option>
                        <option value="Verified">Verified</option>
                        <option value="Correction Required">Correction Required</option>
                        <option value="Rejected">Rejected</option>
                    </select>

                    <select
                        value={type}
                        onChange={(e) => setType(e.target.value)}
                        className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:bg-white focus:border-blue-500 outline-none cursor-pointer max-w-[200px]"
                    >
                        <option value="">All Document Types</option>
                        <option>Degree Certificate</option>
                        <option>Experience Certificate</option>
                        <option>Identity Proof</option>
                        <option>Relieving Letter</option>
                        <option>Pay Slip Request</option>
                        <option>Bonafide</option>
                        <option>Other</option>
                    </select>
                </div>
            </div>

            {/* 4. Professional Compact Data Table */}
            <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
                {loading ? (
                    <div className="py-20 text-center text-gray-400">
                        <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                        <p className="text-xs font-bold text-gray-500">Loading document verification queue...</p>
                    </div>
                ) : docs.length === 0 ? (
                    <div className="py-16 px-4 text-center">
                        <div className="w-12 h-12 bg-gray-50 text-gray-400 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-gray-100">
                            <FaFileAlt size={20} />
                        </div>
                        <h3 className="text-sm font-black text-gray-800">No Documents Found</h3>
                        <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                            No documents match the current search query or applied filters.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/80 border-b border-gray-200/80">
                                    <th className="py-2.5 px-4 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Document
                                    </th>
                                    <th className="py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Owner
                                    </th>
                                    <th className="py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Type
                                    </th>
                                    <th className="py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Status
                                    </th>
                                    <th className="py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Uploaded
                                    </th>
                                    <th className="py-2.5 px-4 text-gray-600 font-black uppercase tracking-wider text-[10px] text-right">
                                        Action
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {docs.map(d => (
                                    <tr key={d._id} className="hover:bg-blue-50/20 transition-colors">
                                        {/* Document */}
                                        <td className="py-2.5 px-4">
                                            <div className="flex items-start gap-2.5">
                                                <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 flex items-center justify-center shrink-0 mt-0.5">
                                                    <FaFileAlt size={12} />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="font-bold text-gray-900 leading-tight truncate">
                                                        {d.title}
                                                    </p>
                                                    <div className="flex items-center gap-2 text-[11px] text-gray-400 font-medium mt-0.5">
                                                        {d.referenceNo && <span>Ref: {d.referenceNo}</span>}
                                                        {d.fileUrl && (
                                                            <span className="inline-flex items-center gap-1 text-blue-600 font-bold">
                                                                <FaPaperclip size={9} /> File attached
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>

                                        {/* Owner */}
                                        <td className="py-2.5 px-3">
                                            <p className="font-bold text-gray-900 leading-tight">
                                                {d.ownerName || 'Staff Member'}
                                            </p>
                                            <p className="text-[11px] text-gray-400 font-medium mt-0.5">
                                                {d.ownerPosition || d.ownerIdentifier || '—'}
                                            </p>
                                        </td>

                                        {/* Type */}
                                        <td className="py-2.5 px-3">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-gray-100 text-gray-700 border border-gray-200">
                                                {d.documentType || 'General'}
                                            </span>
                                        </td>

                                        {/* Status */}
                                        <td className="py-2.5 px-3">
                                            {getStatusBadge(d.status)}
                                        </td>

                                        {/* Uploaded */}
                                        <td className="py-2.5 px-3 text-gray-500 font-medium">
                                            {d.createdAt ? new Date(d.createdAt).toLocaleDateString('en-IN') : '—'}
                                        </td>

                                        {/* Action: ONLY Eye Icon with title, aria-label, tooltip */}
                                        <td className="py-2.5 px-4 text-right">
                                            <button
                                                type="button"
                                                onClick={() => { setSelected(d); setReason(''); }}
                                                title="View document details"
                                                aria-label="View document details"
                                                className="p-1.5 text-gray-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                            >
                                                <FaEye size={13} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* 5. Compact Register Document Modal (AdminModal) */}
            {createOpen && (
                <AdminModal
                    isOpen={createOpen}
                    onClose={() => setCreateOpen(false)}
                    title="Register Document"
                    subtitle="Submit a new document to the verification queue."
                    category="DOCUMENT REGISTRATION"
                    icon={<FaPlus className="text-blue-600" />}
                    size="lg"
                    footer={
                        <div className="flex items-center justify-end gap-2.5 w-full">
                            <button
                                type="button"
                                onClick={() => setCreateOpen(false)}
                                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                form="register-doc-form"
                                disabled={saving}
                                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-60 cursor-pointer"
                            >
                                <span>{saving ? 'Registering...' : 'Register Document'}</span>
                            </button>
                        </div>
                    }
                >
                    <form id="register-doc-form" onSubmit={submitCreate} className="space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                    Document Owner
                                </label>
                                <select
                                    value={createForm.ownerId}
                                    onChange={(e) => setCreateForm({ ...createForm, ownerId: e.target.value })}
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-blue-500 outline-none cursor-pointer"
                                >
                                    <option value="">Current Officer (self)</option>
                                    {staffList.map(s => (
                                        <option key={s._id} value={s._id}>
                                            {s.name} — {s.staffPosition || s.facultyPosition || s.role} ({s.staffId || s.email})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                    Document Type
                                </label>
                                <select
                                    value={createForm.documentType}
                                    onChange={(e) => setCreateForm({ ...createForm, documentType: e.target.value })}
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-blue-500 outline-none cursor-pointer"
                                >
                                    <option>Degree Certificate</option>
                                    <option>Experience Certificate</option>
                                    <option>Identity Proof</option>
                                    <option>Relieving Letter</option>
                                    <option>Pay Slip Request</option>
                                    <option>Bonafide</option>
                                    <option>Other</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                Document Title <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={createForm.title}
                                onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                                placeholder="e.g. Degree Certificate — B.Tech Computer Science"
                                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-blue-500 outline-none"
                                required
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                    Reference Number (optional)
                                </label>
                                <input
                                    type="text"
                                    value={createForm.referenceNo}
                                    onChange={(e) => setCreateForm({ ...createForm, referenceNo: e.target.value })}
                                    placeholder="e.g. REF-2026-081"
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-blue-500 outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                    Description / Remarks (optional)
                                </label>
                                <input
                                    type="text"
                                    value={createForm.description}
                                    onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                                    placeholder="e.g. Attested copy submitted"
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-blue-500 outline-none"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                Attachment (optional)
                            </label>
                            <label className="flex items-center gap-3 px-3.5 py-2.5 bg-gray-50 border border-dashed border-gray-300 rounded-xl cursor-pointer hover:bg-gray-100/60 transition-all">
                                <FaUpload className="text-blue-600" size={13} />
                                <span className="text-xs font-semibold text-gray-700 truncate">
                                    {file ? file.name : 'Choose PDF, image, or scan...'}
                                </span>
                                <input
                                    type="file"
                                    className="hidden"
                                    onChange={(e) => setFile(e.target.files[0] || null)}
                                />
                            </label>
                        </div>
                    </form>
                </AdminModal>
            )}

            {/* 6. Compact Document Review / Details Modal (AdminModal) */}
            {selected && (
                <AdminModal
                    isOpen={Boolean(selected)}
                    onClose={() => setSelected(null)}
                    title={selected.title}
                    subtitle={`${selected.documentType || 'Document'} · ${selected.referenceNo ? `Ref: ${selected.referenceNo}` : 'Unreferenced'}`}
                    category="DOCUMENT DETAILS"
                    icon={<FaFileAlt className="text-blue-600" />}
                    size="lg"
                    footer={
                        (selected.status === 'Verified' || selected.status === 'Rejected') ? (
                            <div className="flex items-center justify-between w-full">
                                <span className="text-[11px] font-bold text-gray-500">
                                    Application finalized — status is terminal.
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setSelected(null)}
                                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                                >
                                    Close
                                </button>
                            </div>
                        ) : null
                    }
                >
                    <div className="space-y-4">
                        {/* Summary Details Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Owner</p>
                                <p className="text-xs font-bold text-gray-800 mt-0.5 truncate">{selected.ownerName || '—'}</p>
                            </div>
                            <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Position / Role</p>
                                <p className="text-xs font-bold text-gray-800 mt-0.5 truncate">{selected.ownerPosition || 'Staff'}</p>
                            </div>
                            <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Status</p>
                                <div className="mt-0.5">{getStatusBadge(selected.status)}</div>
                            </div>
                        </div>

                        {selected.description && (
                            <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-100">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">Description</p>
                                <p className="text-xs font-medium text-gray-800 leading-relaxed">{selected.description}</p>
                            </div>
                        )}

                        {selected.fileUrl && (
                            <div className="p-3 bg-blue-50/60 border border-blue-100 rounded-xl flex items-center justify-between">
                                <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
                                    <FaPaperclip className="text-blue-600" />
                                    <span>Attached Document File</span>
                                </div>
                                <a
                                    href={`${API}${selected.fileUrl}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs"
                                >
                                    View Document
                                </a>
                            </div>
                        )}

                        {/* Audit Log for Finalized / Reviewed Decisions */}
                        {selected.status !== 'Pending' && selected.reviewedByName && (
                            <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-xl text-xs text-blue-900 space-y-1">
                                <p className="font-bold flex items-center gap-1.5">
                                    <FaCheckCircle className="text-blue-600" />
                                    <span>{selected.status} by {selected.reviewedByName}</span>
                                    <span className="text-blue-500 font-normal text-[11px]">
                                        on {new Date(selected.reviewedAt).toLocaleString('en-IN')}
                                    </span>
                                </p>
                                {selected.rejectionReason && (
                                    <p className="text-rose-700 font-semibold pt-0.5">
                                        Reason: {selected.rejectionReason}
                                    </p>
                                )}
                                {selected.remarks && (
                                    <p className="text-gray-600 font-medium pt-0.5">
                                        Remarks: {selected.remarks}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Verification Action Buttons for Pending / Correction States */}
                        {selected.status !== 'Verified' && selected.status !== 'Rejected' && (
                            <div className="space-y-3 pt-3 border-t border-gray-100">
                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                        Remarks / Reason (required for Correction Required or Rejection)
                                    </label>
                                    <textarea
                                        value={reason}
                                        onChange={(e) => setReason(e.target.value)}
                                        rows={2}
                                        placeholder="Add verification notes or reason for correction..."
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-blue-500 outline-none"
                                    />
                                </div>

                                <div className="flex flex-wrap items-center justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setSelected(null)}
                                        className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                                    >
                                        Close
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => submitDecision('Correction Required')}
                                        disabled={processing}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-60 cursor-pointer"
                                    >
                                        <FaExclamationTriangle size={11} />
                                        <span>Correction Required</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => submitDecision('Rejected')}
                                        disabled={processing}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-60 cursor-pointer"
                                    >
                                        <FaTimesCircle size={11} />
                                        <span>Reject</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => submitDecision('Verified')}
                                        disabled={processing}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-60 cursor-pointer"
                                    >
                                        <FaCheckCircle size={11} />
                                        <span>{processing ? 'Processing...' : 'Verify Document'}</span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </AdminModal>
            )}
        </div>
    );
};

export default DocumentVerification;