import React, { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import {
    FaSearch, FaFilter, FaCheckCircle, FaTimesCircle, FaExclamationTriangle,
    FaEye, FaRobot, FaCalendarAlt, FaUserGraduate, FaIdCard, FaHistory, FaClock
} from 'react-icons/fa';

const RegistrarDocumentVerification = () => {
    const [loading, setLoading] = useState(true);
    const [queueData, setQueueData] = useState({
        counts: { total: 0, pendingReview: 0, approved: 0, rejected: 0, overdue: 0 },
        documents: []
    });

    const [statusFilter, setStatusFilter] = useState('Pending');
    const [typeFilter, setTypeFilter] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    const [selectedDoc, setSelectedDoc] = useState(null);
    const [rejectionReason, setRejectionReason] = useState('');
    const [approvalRemarks, setApprovalRemarks] = useState('');
    const [actionLoading, setActionLoading] = useState(false);
    const [aiAnalyzing, setAiAnalyzing] = useState(false);

    const token = localStorage.getItem('token');

    const fetchQueue = async () => {
        try {
            setLoading(true);
            const params = {};
            if (statusFilter) params.status = statusFilter;
            if (typeFilter) params.documentType = typeFilter;
            if (searchQuery) params.search = searchQuery;

            const res = await axios.get(`${API_BASE_URL}/api/documents/registrar/queue`, {
                headers: { Authorization: `Bearer ${token}` },
                params
            });
            setQueueData(res.data || { counts: { total: 0, pendingReview: 0, approved: 0, rejected: 0, overdue: 0 }, documents: [] });
        } catch (err) {
            console.error('Failed to load registrar queue', err);
            toast.error(err.response?.data?.message || 'Failed to load verification queue');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchQueue();
    }, [statusFilter, typeFilter]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchQueue();
    };

    const handleDecision = async (decision) => {
        if (!selectedDoc) return;

        if (decision === 'REJECTED' && (!rejectionReason || !rejectionReason.trim())) {
            toast.error('Rejection reason is mandatory when requesting correction');
            return;
        }

        try {
            setActionLoading(true);
            await axios.patch(`${API_BASE_URL}/api/documents/${selectedDoc._id}/decision`, {
                status: decision,
                remarks: decision === 'APPROVED' ? approvalRemarks : undefined,
                rejectionReason: decision === 'REJECTED' ? rejectionReason : undefined,
                correctionPeriodDays: 7
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            toast.success(
                decision === 'APPROVED'
                    ? `"${selectedDoc.documentType}" approved successfully.`
                    : `"${selectedDoc.documentType}" marked for correction (7-day period).`
            );

            setSelectedDoc(null);
            setRejectionReason('');
            setApprovalRemarks('');
            fetchQueue();
        } catch (err) {
            console.error('Decision error', err);
            toast.error(err.response?.data?.message || 'Failed to submit verification decision');
        } finally {
            setActionLoading(false);
        }
    };

    const handleRunAiInspection = async () => {
        if (!selectedDoc) return;
        try {
            setAiAnalyzing(true);
            const res = await axios.post(`${API_BASE_URL}/api/documents/${selectedDoc._id}/ai-analyze`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setSelectedDoc(prev => ({ ...prev, aiMetadata: res.data }));
            toast.info('AI Advisory inspection complete. Review findings below.');
        } catch (err) {
            console.error('AI inspection failed', err);
            toast.error('AI Inspection service unavailable.');
        } finally {
            setAiAnalyzing(false);
        }
    };

    return (
        <div className="space-y-4">
            <ToastContainer />

            {/* Compact Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-200">
                <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Office of the Registrar</div>
                    <h1 className="text-xl font-bold text-gray-900 tracking-tight mt-0.5">Student Document Verification</h1>
                    <p className="text-gray-500 text-xs mt-0.5">
                        Compare registered student records against uploaded physical proofs and make official verification decisions.
                    </p>
                </div>
                <button
                    onClick={fetchQueue}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-md text-xs font-semibold shadow-xs transition-colors self-start sm:self-auto"
                >
                    <FaClock className={loading ? 'animate-spin text-blue-600' : 'text-gray-500'} size={11} />
                    Refresh
                </button>
            </div>

            {/* Compact Status Metric Summary Bar */}
            <div className="flex flex-wrap gap-2">
                {[
                    { key: 'Pending', label: 'Pending Review', count: queueData.counts.pendingReview, activeCls: 'bg-blue-600 text-white border-blue-600', inactiveCls: 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50' },
                    { key: 'APPROVED', label: 'Approved', count: queueData.counts.approved, activeCls: 'bg-emerald-600 text-white border-emerald-600', inactiveCls: 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50' },
                    { key: 'REJECTED', label: 'Correction Needed', count: queueData.counts.rejected, activeCls: 'bg-amber-600 text-white border-amber-600', inactiveCls: 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50' },
                    { key: 'OVERDUE', label: 'Overdue (Restricted)', count: queueData.counts.overdue, activeCls: 'bg-rose-600 text-white border-rose-600', inactiveCls: 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50' }
                ].map((tab) => (
                    <button
                        key={tab.key}
                        onClick={() => setStatusFilter(tab.key)}
                        className={`px-3 py-1.5 rounded-md border text-xs font-semibold transition-all inline-flex items-center gap-2 shadow-xs ${
                            statusFilter === tab.key ? tab.activeCls : tab.inactiveCls
                        }`}
                    >
                        <span>{tab.label}</span>
                        <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${statusFilter === tab.key ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'}`}>
                            {tab.count}
                        </span>
                    </button>
                ))}
            </div>

            {/* Compact Filter and Search Bar */}
            <div className="bg-white rounded-lg p-3 border border-gray-200 shadow-xs flex flex-col md:flex-row gap-2.5 justify-between items-center">
                <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2 w-full">
                    <div className="relative flex-1">
                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={12} />
                        <input
                            type="text"
                            placeholder="Search by student name, enrollment no, document title..."
                            className="w-full pl-9 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-md text-xs font-medium focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <button
                        type="submit"
                        className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-semibold transition shadow-xs"
                    >
                        Search
                    </button>
                    {(searchQuery || typeFilter) && (
                        <button
                            type="button"
                            onClick={() => { setSearchQuery(''); setTypeFilter(''); }}
                            className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md text-xs font-semibold transition"
                        >
                            Reset
                        </button>
                    )}
                </form>

                <div className="flex gap-2 w-full md:w-auto items-center">
                    <div className="flex items-center gap-1.5 text-xs text-gray-500 shrink-0">
                        <FaFilter size={11} className="text-gray-400" />
                        <span>Type:</span>
                    </div>
                    <select
                        className="px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-md text-xs font-medium text-gray-700 outline-none w-full md:w-48"
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                    >
                        <option value="">All Document Types</option>
                        <option value="10th Marksheet">10th Marksheet</option>
                        <option value="12th Marksheet">12th Marksheet</option>
                        <option value="School Leaving Certificate">School Leaving Certificate</option>
                        <option value="Aadhaar Card">Aadhaar Card</option>
                        <option value="Diploma Certificate">Diploma Certificate</option>
                        <option value="Caste Certificate">Caste Certificate</option>
                    </select>
                </div>
            </div>

            {/* Document Verification Table */}
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-xs">
                <div className="px-4 py-2.5 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                    <span className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                        Verification Queue ({queueData.documents.length})
                    </span>
                    <span className="text-[11px] text-gray-400">
                        Click the view icon to inspect document & decision workflow
                    </span>
                </div>

                {loading ? (
                    <div className="p-12 flex flex-col items-center justify-center text-gray-400">
                        <div className="w-7 h-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-2" />
                        <p className="text-xs font-medium">Loading verification queue...</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/80 text-gray-600 font-bold uppercase tracking-wider text-[10px] border-b border-gray-200">
                                    <th className="py-2.5 px-3">Student</th>
                                    <th className="py-2.5 px-3">Document Type</th>
                                    <th className="py-2.5 px-3">Program / Dept</th>
                                    <th className="py-2.5 px-3">Status</th>
                                    <th className="py-2.5 px-3">Submission Date</th>
                                    <th className="py-2.5 px-3 text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-gray-700">
                                {queueData.documents.length > 0 ? (
                                    queueData.documents.map((doc) => (
                                        <tr key={doc._id} className="hover:bg-blue-50/40 transition-colors">
                                            <td className="py-2.5 px-3">
                                                <div className="font-semibold text-gray-900">{doc.owner?.name || doc.ownerName}</div>
                                                <div className="text-[11px] font-mono text-blue-700">{doc.owner?.enrollmentNo || doc.ownerIdentifier || 'No Enrollment ID'}</div>
                                            </td>
                                            <td className="py-2.5 px-3 font-medium text-gray-800">
                                                {doc.documentType}
                                            </td>
                                            <td className="py-2.5 px-3 text-[11px]">
                                                <div className="font-medium text-gray-700">{doc.owner?.department || 'Core'}</div>
                                                <div className="text-gray-400">{doc.owner?.admissionType || 'Regular'} · {doc.owner?.programs || 'UG'} Sem {doc.owner?.semester || '1'}</div>
                                            </td>
                                            <td className="py-2.5 px-3">
                                                <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                                    ['APPROVED', 'Verified'].includes(doc.status) ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                    : ['UPLOADED', 'UNDER_REVIEW', 'RESUBMITTED'].includes(doc.status) ? 'bg-blue-50 text-blue-700 border-blue-200'
                                                    : doc.status === 'OVERDUE' ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                                }`}>
                                                    {doc.status}
                                                </span>
                                            </td>
                                            <td className="py-2.5 px-3 text-gray-500">
                                                {doc.submissionDate ? new Date(doc.submissionDate).toLocaleDateString() : 'N/A'}
                                            </td>
                                            <td className="py-2.5 px-3 text-center">
                                                <button
                                                    onClick={() => {
                                                        setSelectedDoc(doc);
                                                        setRejectionReason('');
                                                        setApprovalRemarks('');
                                                    }}
                                                    className="p-1.5 bg-white border border-gray-200 hover:border-blue-400 hover:bg-blue-50 text-blue-600 rounded-md transition-colors inline-flex items-center justify-center shadow-xs"
                                                    title="View details"
                                                    aria-label="View details"
                                                >
                                                    <FaEye size={13} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="6" className="text-center py-10 text-gray-400 text-xs">
                                            No verification submissions found matching criteria.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Inspection & Decision Modal */}
            {selectedDoc && (
                <div className="fixed inset-0 bg-gray-900/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
                    <div className="bg-white rounded-xl max-w-4xl w-full shadow-xl border border-gray-200 max-h-[90vh] flex flex-col overflow-hidden">
                        {/* Modal Header */}
                        <div className="flex justify-between items-center p-4 border-b border-gray-200 bg-white">
                            <div>
                                <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Document Verification Review</div>
                                <h3 className="text-base font-bold text-gray-900 mt-0.5">
                                    {selectedDoc.documentType}
                                </h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    Candidate: <span className="font-semibold text-gray-800">{selectedDoc.owner?.name || selectedDoc.ownerName}</span> ({selectedDoc.owner?.enrollmentNo || 'Student'})
                                </p>
                            </div>
                            <button
                                onClick={() => setSelectedDoc(null)}
                                className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition"
                                title="Close"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs bg-gray-50/40">
                            {/* Two-Column Comparison Card */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {/* Left Column: Registered Data */}
                                <div className="bg-white border border-gray-200 rounded-lg p-3.5 space-y-3 shadow-xs">
                                    <h4 className="font-bold text-gray-800 text-xs flex items-center gap-1.5 pb-2 border-b border-gray-100">
                                        <FaUserGraduate className="text-blue-600" />
                                        1. Registered Student Information
                                    </h4>

                                    <div className="space-y-2">
                                        <div className="flex justify-between py-1 border-b border-gray-100">
                                            <span className="text-gray-500">Full Name:</span>
                                            <span className="font-semibold text-gray-900">{selectedDoc.owner?.name}</span>
                                        </div>
                                        <div className="flex justify-between py-1 border-b border-gray-100">
                                            <span className="text-gray-500">Dept / Program:</span>
                                            <span className="font-semibold text-gray-900">{selectedDoc.owner?.department} · {selectedDoc.owner?.programs}</span>
                                        </div>
                                        <div className="flex justify-between py-1 border-b border-gray-100">
                                            <span className="text-gray-500">ID Record:</span>
                                            <span className="font-semibold text-gray-900">{selectedDoc.owner?.idType || 'Aadhaar'}: {selectedDoc.owner?.idNumber || selectedDoc.owner?.nationalId || 'N/A'}</span>
                                        </div>

                                        {selectedDoc.owner?.academicHistory?.tenth && (
                                            <div className="mt-2 bg-gray-50 p-2.5 rounded border border-gray-200 space-y-1">
                                                <div className="font-bold text-gray-700 text-[10px] uppercase">Registered 10th Details</div>
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500">School:</span>
                                                    <span className="font-medium text-gray-800">{selectedDoc.owner.academicHistory.tenth.schoolName || 'N/A'}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500">Board / Year:</span>
                                                    <span className="font-medium text-gray-800">{selectedDoc.owner.academicHistory.tenth.board} ({selectedDoc.owner.academicHistory.tenth.passingYear})</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500">Score:</span>
                                                    <span className="font-bold text-blue-700">{selectedDoc.owner.academicHistory.tenth.scoreValue || selectedDoc.owner.academicHistory.tenth.percentage}%</span>
                                                </div>
                                            </div>
                                        )}

                                        {selectedDoc.owner?.academicHistory?.twelfth && (
                                            <div className="mt-2 bg-gray-50 p-2.5 rounded border border-gray-200 space-y-1">
                                                <div className="font-bold text-gray-700 text-[10px] uppercase">Registered 12th Details</div>
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500">School:</span>
                                                    <span className="font-medium text-gray-800">{selectedDoc.owner.academicHistory.twelfth.schoolName || 'N/A'}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500">Board / Year:</span>
                                                    <span className="font-medium text-gray-800">{selectedDoc.owner.academicHistory.twelfth.board} ({selectedDoc.owner.academicHistory.twelfth.passingYear})</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500">Score:</span>
                                                    <span className="font-bold text-blue-700">{selectedDoc.owner.academicHistory.twelfth.scoreValue || selectedDoc.owner.academicHistory.twelfth.percentage}%</span>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Right Column: Uploaded Document & AI Inspection */}
                                <div className="bg-white border border-gray-200 rounded-lg p-3.5 space-y-3 shadow-xs">
                                    <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                                        <h4 className="font-bold text-gray-800 text-xs flex items-center gap-1.5">
                                            <FaIdCard className="text-blue-600" />
                                            2. Physical Upload & AI Advisory
                                        </h4>
                                        <button
                                            onClick={handleRunAiInspection}
                                            disabled={aiAnalyzing}
                                            className="px-2 py-1 bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 rounded text-[10px] font-semibold flex items-center gap-1 transition disabled:opacity-50"
                                        >
                                            <FaRobot /> {aiAnalyzing ? 'Analyzing…' : 'Run OCR Scan'}
                                        </button>
                                    </div>

                                    {/* Document Preview */}
                                    <div className="bg-gray-100 border border-gray-200 rounded p-2 text-center">
                                        {selectedDoc.fileUrl ? (
                                            <div className="space-y-2">
                                                <a
                                                    href={`${API_BASE_URL}${selectedDoc.fileUrl}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1.5 text-xs text-blue-600 font-semibold hover:underline"
                                                >
                                                    <FaEye size={12} /> Open Document Proof (New Tab)
                                                </a>
                                                <p className="text-[10px] text-gray-400">File: {selectedDoc.originalFileName || 'Proof Document'}</p>
                                            </div>
                                        ) : (
                                            <p className="text-gray-400 text-xs py-4">Physical copy submitted offline or no digital attachment.</p>
                                        )}
                                    </div>

                                    {/* AI Advisory Summary */}
                                    {selectedDoc.aiMetadata && (
                                        <div className="bg-blue-50/60 border border-blue-200 rounded p-2.5 space-y-1.5">
                                            <div className="font-bold text-blue-900 text-[11px] flex items-center gap-1">
                                                <FaRobot className="text-blue-600" /> AI OCR Inspection Advisory
                                            </div>
                                            <div className="text-[11px] text-gray-700">
                                                Classification: <span className="font-semibold">{selectedDoc.aiMetadata.detectedType || 'Unknown'}</span>
                                            </div>
                                            <div className="text-[11px] text-gray-700">
                                                Readability Score: <span className="font-bold text-blue-700">{selectedDoc.aiMetadata.confidenceScore ? `${Math.round(selectedDoc.aiMetadata.confidenceScore * 100)}%` : 'Verified High'}</span>
                                            </div>
                                            {selectedDoc.aiMetadata.ocrExcerpt && (
                                                <div className="text-[10px] bg-white p-1.5 rounded border border-blue-100 text-gray-600 font-mono line-clamp-3">
                                                    {selectedDoc.aiMetadata.ocrExcerpt}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Audit & Decision Section */}
                            <div className="bg-white border border-gray-200 rounded-lg p-3.5 space-y-3">
                                <h4 className="font-bold text-gray-800 text-xs flex items-center gap-1.5 pb-2 border-b border-gray-100">
                                    <FaHistory className="text-blue-600" />
                                    3. Registrar Verification Decision
                                </h4>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
                                            Approval Remarks (Optional)
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="e.g. Verified against original board marksheet"
                                            value={approvalRemarks}
                                            onChange={(e) => setApprovalRemarks(e.target.value)}
                                            className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs outline-none focus:bg-white focus:border-blue-500 transition"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
                                            Rejection / Correction Reason (Mandatory if Rejecting)
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="e.g. Blurred photocopy, marks mismatch with register"
                                            value={rejectionReason}
                                            onChange={(e) => setRejectionReason(e.target.value)}
                                            className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs outline-none focus:bg-white focus:border-amber-500 transition"
                                        />
                                    </div>
                                </div>

                                <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                                    <span className="text-[10px] text-gray-400 italic">
                                        Human authority is final. AI acts as an advisory tool only.
                                    </span>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => handleDecision('REJECTED')}
                                            disabled={actionLoading}
                                            className="px-3.5 py-1.5 bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-800 rounded-md text-xs font-semibold transition disabled:opacity-50 flex items-center gap-1"
                                        >
                                            <FaTimesCircle size={12} />
                                            Request Correction (7 Days)
                                        </button>
                                        <button
                                            onClick={() => handleDecision('APPROVED')}
                                            disabled={actionLoading}
                                            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-semibold transition disabled:opacity-50 flex items-center gap-1 shadow-xs"
                                        >
                                            <FaCheckCircle size={12} />
                                            Approve & Verify
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RegistrarDocumentVerification;
