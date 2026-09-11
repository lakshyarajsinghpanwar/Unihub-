import React, { useState, useEffect } from 'react';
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

            const res = await axios.get('http://localhost:5001/api/documents/registrar/queue', {
                headers: { Authorization: `Bearer ${token}` },
                params
            });
            setQueueData(res.data);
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
            toast.error('Rejection reason is mandatory when rejecting a document');
            return;
        }

        try {
            setActionLoading(true);
            await axios.patch(`http://localhost:5001/api/documents/${selectedDoc._id}/decision`, {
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
                    : `"${selectedDoc.documentType}" rejected. 7-day correction deadline dispatched.`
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
            const res = await axios.post(`http://localhost:5001/api/documents/${selectedDoc._id}/ai-analyze`, {}, {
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
        <div className="max-w-7xl mx-auto p-4 md:p-6">
            <ToastContainer />

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 flex items-center gap-3">
                        <span>🏛️</span> Office of the Registrar — Student Document Verification
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Compare registered student records against uploaded physical proofs and make official verification decisions.
                    </p>
                </div>
            </div>

            {/* Metric Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div
                    onClick={() => setStatusFilter('Pending')}
                    className={`p-5 rounded-2xl border cursor-pointer transition ${
                        statusFilter === 'Pending' ? 'bg-blue-50 border-blue-400 ring-2 ring-blue-300' : 'bg-white border-gray-200 hover:shadow-sm'
                    }`}
                >
                    <div className="flex justify-between items-center">
                        <span className="text-xs font-bold uppercase tracking-wider text-blue-800">Pending Review</span>
                        <FaClock className="text-blue-500" />
                    </div>
                    <div className="text-2xl font-extrabold text-blue-900 mt-2">
                        {queueData.counts.pendingReview}
                    </div>
                </div>

                <div
                    onClick={() => setStatusFilter('APPROVED')}
                    className={`p-5 rounded-2xl border cursor-pointer transition ${
                        statusFilter === 'APPROVED' ? 'bg-emerald-50 border-emerald-400 ring-2 ring-emerald-300' : 'bg-white border-gray-200 hover:shadow-sm'
                    }`}
                >
                    <div className="flex justify-between items-center">
                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">Approved</span>
                        <FaCheckCircle className="text-emerald-500" />
                    </div>
                    <div className="text-2xl font-extrabold text-emerald-900 mt-2">
                        {queueData.counts.approved}
                    </div>
                </div>

                <div
                    onClick={() => setStatusFilter('REJECTED')}
                    className={`p-5 rounded-2xl border cursor-pointer transition ${
                        statusFilter === 'REJECTED' ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-300' : 'bg-white border-gray-200 hover:shadow-sm'
                    }`}
                >
                    <div className="flex justify-between items-center">
                        <span className="text-xs font-bold uppercase tracking-wider text-amber-800">Correction Needed</span>
                        <FaExclamationTriangle className="text-amber-500" />
                    </div>
                    <div className="text-2xl font-extrabold text-amber-900 mt-2">
                        {queueData.counts.rejected}
                    </div>
                </div>

                <div
                    onClick={() => setStatusFilter('OVERDUE')}
                    className={`p-5 rounded-2xl border cursor-pointer transition ${
                        statusFilter === 'OVERDUE' ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-300' : 'bg-white border-gray-200 hover:shadow-sm'
                    }`}
                >
                    <div className="flex justify-between items-center">
                        <span className="text-xs font-bold uppercase tracking-wider text-rose-800">Overdue (Restricted)</span>
                        <FaTimesCircle className="text-rose-500" />
                    </div>
                    <div className="text-2xl font-extrabold text-rose-900 mt-2">
                        {queueData.counts.overdue}
                    </div>
                </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200 mb-6 flex flex-col md:flex-row gap-4 justify-between items-center">
                <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2 w-full">
                    <div className="relative flex-1">
                        <FaSearch className="absolute left-3.5 top-3.5 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search by student name, enrollment no, document title..."
                            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-primary focus:border-primary"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <button type="submit" className="px-4 py-2 bg-primary hover:bg-primary-dark text-white text-xs font-bold rounded-xl shadow-sm">
                        Search
                    </button>
                </form>

                <div className="flex gap-3 w-full md:w-auto">
                    <select
                        className="px-3.5 py-2 border border-gray-200 rounded-xl text-sm bg-white"
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                    >
                        <option value="">All Document Types</option>
                        <option value="10th Marksheet">10th Marksheet</option>
                        <option value="12th Marksheet">12th Marksheet</option>
                        <option value="Government Identity Document">Government Identity Document</option>
                        <option value="Transfer / Leaving Certificate">Transfer Certificate</option>
                        <option value="Passport-size Photograph">Passport Photo</option>
                        <option value="Undergraduate Degree Certificate">UG Degree Certificate</option>
                        <option value="Diploma Certificate / Marksheet">Diploma Certificate</option>
                    </select>

                    <button
                        onClick={() => { setSearchQuery(''); setTypeFilter(''); setStatusFilter('Pending'); }}
                        className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold"
                    >
                        Reset
                    </button>
                </div>
            </div>

            {/* Submissions Table / Cards */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-gray-600">
                        <thead className="bg-gray-50/80 text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-200">
                            <tr>
                                <th className="py-3.5 px-4">Student</th>
                                <th className="py-3.5 px-4">Document Type</th>
                                <th className="py-3.5 px-4">Program / Dept</th>
                                <th className="py-3.5 px-4">Status</th>
                                <th className="py-3.5 px-4">Submission Date</th>
                                <th className="py-3.5 px-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {queueData.documents.length > 0 ? (
                                queueData.documents.map((doc) => (
                                    <tr key={doc._id} className="hover:bg-blue-50/30 transition">
                                        <td className="py-3.5 px-4">
                                            <div className="font-bold text-gray-900">{doc.owner?.name || doc.ownerName}</div>
                                            <div className="text-xs text-gray-500">{doc.owner?.enrollmentNo || doc.ownerIdentifier || 'No Enrollment ID'}</div>
                                        </td>
                                        <td className="py-3.5 px-4 font-semibold text-gray-800">
                                            {doc.documentType}
                                        </td>
                                        <td className="py-3.5 px-4 text-xs">
                                            <div className="font-semibold text-gray-700">{doc.owner?.department || 'Core'}</div>
                                            <div className="text-gray-500">{doc.owner?.admissionType || 'Regular'} · {doc.owner?.programs || 'UG'} Sem {doc.owner?.semester || '1'}</div>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${
                                                ['APPROVED', 'Verified'].includes(doc.status) ? 'bg-emerald-100 text-emerald-800'
                                                : ['UPLOADED', 'UNDER_REVIEW', 'RESUBMITTED'].includes(doc.status) ? 'bg-blue-100 text-blue-800'
                                                : doc.status === 'OVERDUE' ? 'bg-rose-100 text-rose-800'
                                                : 'bg-amber-100 text-amber-900'
                                            }`}>
                                                {doc.status}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 text-xs text-gray-500">
                                            {doc.submissionDate ? new Date(doc.submissionDate).toLocaleDateString() : 'N/A'}
                                        </td>
                                        <td className="py-3.5 px-4 text-right">
                                            <button
                                                onClick={() => {
                                                    setSelectedDoc(doc);
                                                    setRejectionReason('');
                                                    setApprovalRemarks('');
                                                }}
                                                className="px-3.5 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm transition active:scale-95"
                                            >
                                                Inspect & Verify
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="6" className="text-center py-10 text-gray-400">
                                        No verification submissions found matching criteria.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Inspection & Decision Modal */}
            {selectedDoc && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl p-6 md:p-8 max-w-5xl w-full shadow-2xl border border-gray-100 max-h-[92vh] flex flex-col">
                        <div className="flex justify-between items-center pb-4 border-b border-gray-100">
                            <div>
                                <h3 className="text-xl font-extrabold text-gray-900 flex items-center gap-2">
                                    <span>🔍</span> Review: {selectedDoc.documentType}
                                </h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    Candidate: <span className="font-bold text-gray-800">{selectedDoc.owner?.name || selectedDoc.ownerName}</span> ({selectedDoc.owner?.enrollmentNo || 'Student'})
                                </p>
                            </div>
                            <button
                                onClick={() => setSelectedDoc(null)}
                                className="text-gray-400 hover:text-gray-600 text-xl font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto py-4 space-y-6">
                            {/* Two-Column Comparison Card */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* Left Column: Registered Data */}
                                <div className="bg-blue-50/60 border border-blue-200 rounded-2xl p-5 space-y-4">
                                    <h4 className="font-bold text-blue-950 text-sm flex items-center gap-2">
                                        <FaUserGraduate className="text-blue-600" />
                                        1. Registered Student Information
                                    </h4>

                                    <div className="space-y-2.5 text-xs">
                                        <div className="flex justify-between py-1 border-b border-blue-100">
                                            <span className="text-gray-500 font-medium">Full Name:</span>
                                            <span className="font-bold text-gray-900">{selectedDoc.owner?.name}</span>
                                        </div>
                                        <div className="flex justify-between py-1 border-b border-blue-100">
                                            <span className="text-gray-500 font-medium">Department / Program:</span>
                                            <span className="font-bold text-gray-900">{selectedDoc.owner?.department} · {selectedDoc.owner?.programs}</span>
                                        </div>
                                        <div className="flex justify-between py-1 border-b border-blue-100">
                                            <span className="text-gray-500 font-medium">ID Record:</span>
                                            <span className="font-bold text-gray-900">{selectedDoc.owner?.idType || 'Aadhaar'}: {selectedDoc.owner?.idNumber || selectedDoc.owner?.nationalId || 'N/A'}</span>
                                        </div>

                                        {/* 10th Details */}
                                        {selectedDoc.owner?.academicHistory?.tenth && (
                                            <div className="mt-3 bg-white p-3 rounded-xl border border-blue-100 space-y-1">
                                                <div className="font-bold text-blue-900 text-[11px] uppercase">Registered 10th Details</div>
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500">School:</span>
                                                    <span className="font-semibold text-gray-800">{selectedDoc.owner.academicHistory.tenth.schoolName || 'N/A'}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500">Board / Year:</span>
                                                    <span className="font-semibold text-gray-800">{selectedDoc.owner.academicHistory.tenth.board} ({selectedDoc.owner.academicHistory.tenth.passingYear})</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500">Score / Percentage:</span>
                                                    <span className="font-bold text-emerald-700">{selectedDoc.owner.academicHistory.tenth.percentage}%</span>
                                                </div>
                                            </div>
                                        )}

                                        {/* 12th Details */}
                                        {selectedDoc.owner?.academicHistory?.twelfth && (
                                            <div className="mt-2 bg-white p-3 rounded-xl border border-blue-100 space-y-1">
                                                <div className="font-bold text-blue-900 text-[11px] uppercase">Registered 12th Details</div>
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500">School / College:</span>
                                                    <span className="font-semibold text-gray-800">{selectedDoc.owner.academicHistory.twelfth.schoolName || 'N/A'}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500">Board / Year:</span>
                                                    <span className="font-semibold text-gray-800">{selectedDoc.owner.academicHistory.twelfth.board} ({selectedDoc.owner.academicHistory.twelfth.passingYear})</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500">Score / Percentage:</span>
                                                    <span className="font-bold text-emerald-700">{selectedDoc.owner.academicHistory.twelfth.percentage}%</span>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Right Column: Uploaded Document & File Preview */}
                                <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 space-y-4">
                                    <h4 className="font-bold text-gray-900 text-sm flex items-center justify-between">
                                        <span className="flex items-center gap-2">
                                            <FaIdCard className="text-gray-600" />
                                            2. Uploaded Document Proof
                                        </span>
                                        {selectedDoc.fileUrl && (
                                            <a
                                                href={`http://localhost:5001${selectedDoc.fileUrl}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-xs text-primary hover:underline font-bold flex items-center gap-1"
                                            >
                                                <FaEye /> Open in New Tab
                                            </a>
                                        )}
                                    </h4>

                                    {selectedDoc.fileUrl ? (
                                        <div className="space-y-3">
                                            <div className="w-full h-48 bg-white rounded-xl border border-gray-200 flex items-center justify-center overflow-hidden">
                                                {selectedDoc.mimeType?.includes('image') ? (
                                                    <img
                                                        src={`http://localhost:5001${selectedDoc.fileUrl}`}
                                                        alt="Uploaded document preview"
                                                        className="max-h-full max-w-full object-contain"
                                                    />
                                                ) : (
                                                    <div className="text-center p-4">
                                                        <div className="text-4xl text-rose-500 mb-2">📄</div>
                                                        <p className="text-xs font-bold text-gray-800">{selectedDoc.fileName}</p>
                                                        <a
                                                            href={`http://localhost:5001${selectedDoc.fileUrl}`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-block mt-2 px-3 py-1 bg-primary text-white text-xs font-bold rounded-lg"
                                                        >
                                                            Preview PDF
                                                        </a>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="text-xs text-gray-500 flex justify-between">
                                                <span>Size: {Math.round((selectedDoc.fileSize || 0) / 1024)} KB</span>
                                                <span>Submissions: {selectedDoc.resubmissionCount + 1}</span>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="py-12 text-center text-gray-400 text-xs">
                                            No file attached to this record.
                                        </div>
                                    )}

                                    {/* AI Advisory Card */}
                                    <div className="bg-purple-50 border border-purple-200 rounded-xl p-3.5 space-y-2">
                                        <div className="flex justify-between items-center">
                                            <span className="font-bold text-purple-900 text-xs flex items-center gap-1.5">
                                                <FaRobot className="text-purple-600" />
                                                UniHub AI Advisory Inspection
                                            </span>
                                            {!selectedDoc.aiMetadata && (
                                                <button
                                                    onClick={handleRunAiInspection}
                                                    disabled={aiAnalyzing}
                                                    className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded text-[11px] font-bold"
                                                >
                                                    {aiAnalyzing ? 'Analyzing...' : 'Run Advisory AI'}
                                                </button>
                                            )}
                                        </div>

                                        {selectedDoc.aiMetadata ? (
                                            <div className="text-xs space-y-1 text-purple-950">
                                                <div className="flex justify-between">
                                                    <span>Name Match Score:</span>
                                                    <span className="font-bold text-emerald-700">
                                                        {selectedDoc.aiMetadata.nameMatchScore}% Match
                                                    </span>
                                                </div>
                                                <div className="text-gray-600 italic">
                                                    "{selectedDoc.aiMetadata.summary}"
                                                </div>
                                                <div className="text-[10px] text-purple-800 font-semibold bg-purple-100/80 p-1.5 rounded">
                                                    ⚠️ Advisory only — official decision remains with the Registrar.
                                                </div>
                                            </div>
                                        ) : (
                                            <p className="text-[11px] text-gray-500">
                                                Run AI assistance to inspect OCR readability, name matching, and anomalies.
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Decision & Rejection Inputs */}
                            <div className="border-t border-gray-100 pt-4 space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-emerald-800 mb-1">
                                            Approval Remarks (Optional)
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full px-3.5 py-2 border border-emerald-200 rounded-xl text-sm bg-emerald-50/30"
                                            placeholder="e.g. Verified against original board marksheet."
                                            value={approvalRemarks}
                                            onChange={(e) => setApprovalRemarks(e.target.value)}
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold uppercase text-rose-800 mb-1">
                                            Rejection Reason <span className="text-rose-600">* Mandatory if rejecting</span>
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full px-3.5 py-2 border border-rose-200 rounded-xl text-sm bg-rose-50/30"
                                            placeholder="e.g. Blurry marksheet scan / Name mismatch on certificate."
                                            value={rejectionReason}
                                            onChange={(e) => setRejectionReason(e.target.value)}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Modal Action Buttons */}
                        <div className="pt-4 border-t border-gray-100 flex flex-wrap justify-between items-center gap-3">
                            <button
                                onClick={() => setSelectedDoc(null)}
                                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold"
                            >
                                Close
                            </button>

                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    disabled={actionLoading}
                                    onClick={() => handleDecision('REJECTED')}
                                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-md transition disabled:opacity-50 flex items-center gap-2"
                                >
                                    <FaTimesCircle /> Reject & Issue 7-Day Correction Window
                                </button>

                                <button
                                    type="button"
                                    disabled={actionLoading}
                                    onClick={() => handleDecision('APPROVED')}
                                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md transition disabled:opacity-50 flex items-center gap-2"
                                >
                                    <FaCheckCircle /> Approve & Verify Document
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RegistrarDocumentVerification;
