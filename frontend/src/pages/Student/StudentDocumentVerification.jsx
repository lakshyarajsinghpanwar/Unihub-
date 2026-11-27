import React, { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import {
    FaFileAlt, FaCheckCircle, FaExclamationTriangle, FaClock, FaTimesCircle,
    FaUpload, FaEye, FaHistory, FaInfoCircle, FaShieldAlt, FaCalendarAlt, FaGraduationCap
} from 'react-icons/fa';

const StudentDocumentVerification = () => {
    const [loading, setLoading] = useState(true);
    const [checklistData, setChecklistData] = useState({
        overallStatus: 'UNVERIFIED',
        admissionType: 'Regular',
        summary: { total: 0, required: 0, approved: 0, pending: 0, underReview: 0, rejected: 0, overdue: 0, notApplicable: 0 },
        documents: []
    });
    const [uploadingDoc, setUploadingDoc] = useState(null);
    const [selectedFile, setSelectedFile] = useState(null);
    const [uploadDescription, setUploadDescription] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [auditDoc, setAuditDoc] = useState(null);

    const token = localStorage.getItem('token');

    const fetchDocuments = async () => {
        try {
            setLoading(true);
            const res = await axios.get(`${API_BASE_URL}/api/documents/my-documents`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setChecklistData(res.data);
        } catch (err) {
            console.error('Failed to load document checklist', err);
            toast.error(err.response?.data?.message || 'Failed to load document verification checklist');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDocuments();
    }, []);

    const handleUploadSubmit = async (e) => {
        e.preventDefault();
        if (!selectedFile) {
            toast.error('Please select a file to upload (PDF, JPG, PNG up to 10MB)');
            return;
        }

        try {
            setSubmitting(true);
            const formData = new FormData();
            formData.append('file', selectedFile);
            formData.append('documentType', uploadingDoc.documentType || uploadingDoc.title);
            if (uploadingDoc.documentCode) formData.append('documentCode', uploadingDoc.documentCode);
            if (uploadingDoc.requirement) formData.append('requirementId', uploadingDoc.requirement);
            if (uploadDescription) formData.append('description', uploadDescription);

            await axios.post(`${API_BASE_URL}/api/documents/upload`, formData, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data'
                }
            });

            toast.success(`"${uploadingDoc.title || uploadingDoc.documentType}" submitted successfully for verification!`);
            setUploadingDoc(null);
            setSelectedFile(null);
            setUploadDescription('');
            fetchDocuments();
        } catch (err) {
            console.error('Upload failed', err);
            toast.error(err.response?.data?.message || 'Document upload failed. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const getStatusBadge = (status, isApplicable) => {
        if (isApplicable === false || status === 'NOT_APPLICABLE') {
            return {
                bg: 'bg-slate-100 text-slate-700 border-slate-200',
                icon: <FaInfoCircle className="text-slate-500" />,
                label: 'Not Applicable'
            };
        }

        switch (status) {
            case 'APPROVED':
            case 'Verified':
                return {
                    bg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
                    icon: <FaCheckCircle className="text-emerald-600" />,
                    label: 'Approved & Verified'
                };
            case 'UPLOADED':
            case 'UNDER_REVIEW':
            case 'RESUBMITTED':
                return {
                    bg: 'bg-blue-50 text-blue-800 border-blue-200',
                    icon: <FaClock className="text-blue-600 animate-pulse" />,
                    label: status === 'RESUBMITTED' ? 'Resubmitted — Under Review' : 'Under Review by Registrar'
                };
            case 'REJECTED':
            case 'Correction Required':
                return {
                    bg: 'bg-amber-50 text-amber-900 border-amber-300',
                    icon: <FaExclamationTriangle className="text-amber-600" />,
                    label: 'Action Required — Correction Requested'
                };
            case 'OVERDUE':
                return {
                    bg: 'bg-rose-50 text-rose-900 border-rose-300',
                    icon: <FaTimesCircle className="text-rose-600" />,
                    label: 'Verification Overdue'
                };
            case 'PENDING_UPLOAD':
            case 'Pending':
            default:
                return {
                    bg: 'bg-gray-100 text-gray-700 border-gray-200',
                    icon: <FaFileAlt className="text-gray-500" />,
                    label: 'Not Uploaded'
                };
        }
    };

    const getOverallStatusBanner = () => {
        switch (checklistData.overallStatus) {
            case 'VERIFIED':
                return (
                    <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-2xl p-5 shadow-sm mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-xl shrink-0">
                                <FaShieldAlt />
                            </div>
                            <div>
                                <h2 className="text-base font-bold leading-tight">Academic Credentials Verified</h2>
                                <p className="text-emerald-100 text-xs mt-0.5">
                                    All your mandatory academic and identity documents have been approved by the Registrar.
                                </p>
                            </div>
                        </div>
                        <span className="px-3 py-1 bg-white text-emerald-800 font-extrabold text-xs uppercase tracking-wider rounded-lg shadow-sm w-fit">
                            VERIFIED
                        </span>
                    </div>
                );
            case 'RESTRICTED':
                return (
                    <div className="bg-gradient-to-r from-rose-600 to-red-700 text-white rounded-2xl p-5 shadow-sm mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-xl shrink-0">
                                <FaExclamationTriangle />
                            </div>
                            <div>
                                <h2 className="text-base font-bold leading-tight">Verification Overdue — Account Restricted</h2>
                                <p className="text-rose-100 text-xs mt-0.5">
                                    One or more correction deadlines expired. Please immediately upload the requested corrected documents.
                                </p>
                            </div>
                        </div>
                        <span className="px-3 py-1 bg-white text-rose-800 font-extrabold text-xs uppercase tracking-wider rounded-lg shadow-sm w-fit">
                            ACTION REQUIRED
                        </span>
                    </div>
                );
            case 'REJECTED':
                return (
                    <div className="bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-2xl p-5 shadow-sm mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-xl shrink-0">
                                <FaExclamationTriangle />
                            </div>
                            <div>
                                <h2 className="text-base font-bold leading-tight">Document Corrections Requested</h2>
                                <p className="text-amber-100 text-xs mt-0.5">
                                    The Registrar has requested corrections on your submission. You have a 7-day window to upload corrected documents.
                                </p>
                            </div>
                        </div>
                        <span className="px-3 py-1 bg-white text-amber-800 font-extrabold text-xs uppercase tracking-wider rounded-lg shadow-sm w-fit">
                            7-DAY WINDOW
                        </span>
                    </div>
                );
            case 'UNDER_REVIEW':
                return (
                    <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-2xl p-5 shadow-sm mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-xl shrink-0">
                                <FaClock />
                            </div>
                            <div>
                                <h2 className="text-base font-bold leading-tight">Documents Submitted for Review</h2>
                                <p className="text-blue-100 text-xs mt-0.5">
                                    Your documents are currently queued and being reviewed by the Office of the Registrar.
                                </p>
                            </div>
                        </div>
                        <span className="px-3 py-1 bg-white text-blue-800 font-extrabold text-xs uppercase tracking-wider rounded-lg shadow-sm w-fit">
                            UNDER REVIEW
                        </span>
                    </div>
                );
            default:
                return (
                    <div className="bg-blue-50/70 border border-blue-200/90 rounded-2xl p-4 sm:p-5 shadow-xs mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center text-lg shrink-0 shadow-xs">
                                <FaFileAlt />
                            </div>
                            <div>
                                <h2 className="text-base font-bold text-gray-900 leading-tight">Document Submission Pending</h2>
                                <p className="text-gray-600 text-xs mt-0.5 font-medium">
                                    Please upload the required documents below to complete your university registration verification.
                                </p>
                            </div>
                        </div>
                        <span className="px-3 py-1 bg-blue-100 text-blue-800 font-extrabold text-xs uppercase tracking-wider rounded-lg border border-blue-200 shadow-xs w-fit shrink-0">
                            UNVERIFIED
                        </span>
                    </div>
                );
        }
    };

    // Calculate progress using strictly applicable required documents
    const applicableRequiredDocs = checklistData.documents.filter(d => d.isApplicable !== false && d.isRequired);
    const approvedApplicableCount = applicableRequiredDocs.filter(d => ['APPROVED', 'Verified'].includes(d.status)).length;
    const completionPercentage = applicableRequiredDocs.length > 0
        ? Math.round((approvedApplicableCount / applicableRequiredDocs.length) * 100)
        : 100;
    const remainingCount = Math.max(0, applicableRequiredDocs.length - approvedApplicableCount);

    const admissionPathwayLabel = checklistData.admissionType === 'Lateral Entry'
        ? 'Diploma / Lateral Entry'
        : checklistData.admissionType === 'Diploma Entry'
        ? 'Diploma Entry'
        : '12th / Higher Secondary (Regular)';

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            <ToastContainer />

            {/* Header with Pathway info */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-2xl border border-gray-100 shadow-xs">
                <div>
                    <h1 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
                        <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                            <FaShieldAlt size={20} />
                        </div>
                        Student Document Verification
                    </h1>
                    <p className="text-gray-500 text-xs font-medium mt-1">
                        Upload official marksheets, identification proofs, and certificates for Registrar verification.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <span className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-xl text-xs font-bold border border-blue-100 flex items-center gap-1.5">
                        <FaGraduationCap size={13} />
                        <span>Pathway: {admissionPathwayLabel}</span>
                    </span>
                </div>
            </div>

            {getOverallStatusBanner()}

            {/* Verification Progress Bar & Metrics */}
            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-xs">
                <div className="flex justify-between items-center mb-1.5">
                    <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">Verification Progress</span>
                    <span className="text-xs font-extrabold text-blue-600">{completionPercentage}% Completed</span>
                </div>
                <p className="text-[11px] text-gray-400 font-medium mb-2.5">
                    {applicableRequiredDocs.length} required • {approvedApplicableCount} approved • {remainingCount} remaining
                </p>
                <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                    <div
                        className="bg-gradient-to-r from-blue-600 to-emerald-500 h-2.5 rounded-full transition-all duration-500"
                        style={{ width: `${completionPercentage}%` }}
                    />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-4 text-center text-xs">
                    <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                        <div className="font-black text-lg text-gray-900">{applicableRequiredDocs.length}</div>
                        <div className="text-[11px] text-gray-500 font-medium">Required</div>
                    </div>
                    <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-100 text-emerald-800">
                        <div className="font-black text-lg text-emerald-900">{checklistData.summary.approved}</div>
                        <div className="text-[11px] font-medium">Approved</div>
                    </div>
                    <div className="p-3 bg-blue-50/70 rounded-xl border border-blue-100 text-blue-800">
                        <div className="font-black text-lg text-blue-900">{checklistData.summary.underReview}</div>
                        <div className="text-[11px] font-medium">Under Review</div>
                    </div>
                    <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-100 text-amber-800">
                        <div className="font-black text-lg text-amber-900">{checklistData.summary.rejected}</div>
                        <div className="text-[11px] font-medium">Action Needed</div>
                    </div>
                    <div className="p-3 bg-rose-50/70 rounded-xl border border-rose-100 text-rose-800">
                        <div className="font-black text-lg text-rose-900">{checklistData.summary.overdue}</div>
                        <div className="text-[11px] font-medium">Overdue</div>
                    </div>
                </div>
            </div>

            {/* Document Checklist Cards */}
            <div className="space-y-3">
                {checklistData.documents.map((doc, idx) => {
                    const isNotApp = doc.isApplicable === false || doc.status === 'NOT_APPLICABLE';
                    const badge = getStatusBadge(doc.status, doc.isApplicable);
                    const isRejectedOrOverdue = ['REJECTED', 'Correction Required', 'OVERDUE'].includes(doc.status);

                    return (
                        <div
                            key={doc._id || doc.documentCode || idx}
                            className={`bg-white rounded-2xl p-5 border transition-all ${
                                isNotApp 
                                    ? 'border-gray-200/60 bg-gray-50/40 opacity-80' 
                                    : isRejectedOrOverdue 
                                    ? 'border-amber-300 ring-1 ring-amber-200' 
                                    : 'border-gray-100 shadow-sm hover:border-blue-200'
                            }`}
                        >
                            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                                <div className="space-y-1.5 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h3 className="text-sm font-bold text-gray-900">
                                            {doc.title || doc.documentType}
                                        </h3>

                                        {doc.isRequired && !isNotApp && (
                                            <span className="px-2 py-0.5 bg-rose-50 text-rose-700 text-[10px] font-extrabold uppercase tracking-wider rounded-md border border-rose-200">
                                                Required
                                            </span>
                                        )}

                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider border ${badge.bg}`}>
                                            {badge.icon}
                                            <span>{badge.label}</span>
                                        </span>
                                    </div>

                                    {isNotApp ? (
                                        <p className="text-xs text-slate-500 font-medium">
                                            {doc.applicableReason || 'Not applicable for your admitted entry pathway.'}
                                        </p>
                                    ) : doc.description ? (
                                        <p className="text-gray-500 text-xs">{doc.description}</p>
                                    ) : null}

                                    {/* Rejection / Resubmission Notice */}
                                    {isRejectedOrOverdue && (
                                        <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 mt-2 space-y-1.5">
                                            <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                                                <FaExclamationTriangle className="text-amber-600" />
                                                <span>Reason for Rejection:</span>
                                            </div>
                                            <p className="text-amber-800 text-xs italic bg-white/80 p-2 rounded-lg border border-amber-200">
                                                "{doc.rejectionReason || 'Document unreadable or invalid credentials.'}"
                                            </p>
                                            {doc.correctionDeadline && (
                                                <div className="flex items-center gap-2 text-[11px] font-bold text-amber-900">
                                                    <FaCalendarAlt className="text-amber-600" />
                                                    <span>Correction Deadline:</span>
                                                    <span className="px-2 py-0.5 bg-amber-200 text-amber-900 rounded">
                                                        {new Date(doc.correctionDeadline).toLocaleDateString('en-IN', {
                                                            day: '2-digit', month: 'short', year: 'numeric'
                                                        })}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Uploaded File Info */}
                                    {doc.fileUrl && (
                                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-500 pt-1">
                                            <span><strong>File:</strong> {doc.fileName || 'document.pdf'}</span>
                                            {doc.submissionDate && (
                                                <span><strong>Uploaded:</strong> {new Date(doc.submissionDate).toLocaleDateString()}</span>
                                            )}
                                            {doc.resubmissionCount > 0 && (
                                                <span className="px-2 py-0.5 bg-gray-100 rounded text-gray-700 text-[10px] font-bold">
                                                    Version {doc.resubmissionCount + 1}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Action Buttons */}
                                <div className="flex flex-wrap items-center gap-2 pt-2 md:pt-0 shrink-0">
                                    {doc.fileUrl && (
                                        <a
                                            href={`${API_BASE_URL}${doc.fileUrl}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-bold rounded-xl border border-gray-200 flex items-center gap-1.5 transition"
                                        >
                                            <FaEye size={12} />
                                            <span>View</span>
                                        </a>
                                    )}

                                    {doc.auditTrail?.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setAuditDoc(doc)}
                                            className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 flex items-center gap-1.5 transition"
                                        >
                                            <FaHistory size={12} />
                                            <span>History</span>
                                        </button>
                                    )}

                                    {!isNotApp && ['PENDING_UPLOAD', 'Pending', 'REJECTED', 'Correction Required', 'OVERDUE'].includes(doc.status) && (
                                        <button
                                            type="button"
                                            onClick={() => setUploadingDoc(doc)}
                                            className={`px-4 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-sm transition active:scale-95 ${
                                                isRejectedOrOverdue
                                                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                                                    : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white'
                                            }`}
                                        >
                                            <FaUpload size={11} />
                                            <span>{doc.fileUrl ? 'Resubmit Document' : 'Upload Document'}</span>
                                        </button>
                                    )}

                                    {isNotApp && (
                                        <span className="text-[11px] font-bold text-slate-400 italic px-2 py-1">
                                            Not required for this admission pathway
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Upload Modal */}
            {uploadingDoc && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl border border-gray-100">
                        <div className="flex justify-between items-center mb-4 pb-3 border-b border-gray-100">
                            <div>
                                <h3 className="text-base font-bold text-gray-900">
                                    Upload {uploadingDoc.title || uploadingDoc.documentType}
                                </h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    Supported formats: PDF, JPG, PNG (Max 10MB)
                                </p>
                            </div>
                            <button
                                onClick={() => setUploadingDoc(null)}
                                className="text-gray-400 hover:text-gray-600 text-base font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleUploadSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-700 mb-1.5">
                                    Select File *
                                </label>
                                <input
                                    type="file"
                                    required
                                    accept=".pdf,image/jpeg,image/png"
                                    onChange={(e) => setSelectedFile(e.target.files[0])}
                                    className="w-full text-xs text-gray-500 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 border border-gray-200 rounded-xl p-1.5 cursor-pointer"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-700 mb-1.5">
                                    Optional Notes / Reference
                                </label>
                                <textarea
                                    rows="2"
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                    placeholder="e.g. Attached original board marksheet scanned in high resolution."
                                    value={uploadDescription}
                                    onChange={(e) => setUploadDescription(e.target.value)}
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setUploadingDoc(null)}
                                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-xs font-bold hover:bg-gray-200 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition disabled:opacity-50 flex items-center gap-2"
                                >
                                    {submitting ? 'Uploading...' : 'Submit for Verification'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Audit Trail Modal */}
            {auditDoc && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl p-6 max-w-xl w-full shadow-2xl border border-gray-100 max-h-[85vh] flex flex-col">
                        <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                            <div>
                                <h3 className="text-base font-bold text-gray-900">
                                    Audit History: {auditDoc.title || auditDoc.documentType}
                                </h3>
                                <p className="text-xs text-gray-500">
                                    Complete chronological log of uploads, reviews, and decisions
                                </p>
                            </div>
                            <button
                                onClick={() => setAuditDoc(null)}
                                className="text-gray-400 hover:text-gray-600 text-base font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto py-4 space-y-3">
                            {auditDoc.auditTrail?.length > 0 ? (
                                auditDoc.auditTrail.map((ev, i) => (
                                    <div key={i} className="flex gap-3 text-xs">
                                        <div className="w-2 relative flex flex-col items-center">
                                            <div className="w-2.5 h-2.5 rounded-full bg-blue-600 mt-1" />
                                            {i < auditDoc.auditTrail.length - 1 && (
                                                <div className="w-0.5 flex-1 bg-gray-200 my-1" />
                                            )}
                                        </div>
                                        <div className="flex-1 bg-gray-50 p-3 rounded-xl border border-gray-100">
                                            <div className="flex justify-between items-center mb-1">
                                                <span className="font-bold text-gray-900 uppercase tracking-wider text-[10px]">
                                                    {ev.action}
                                                </span>
                                                <span className="text-gray-400 text-[10px]">
                                                    {new Date(ev.timestamp).toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="text-gray-600 text-xs">
                                                By: <span className="font-semibold">{ev.performedByName}</span> ({ev.performedByRole})
                                            </div>
                                            {ev.notes && (
                                                <p className="text-gray-700 italic mt-1 bg-white p-2 rounded border border-gray-100 text-xs">
                                                    {ev.notes}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <p className="text-xs text-gray-400 text-center py-6">No audit records found.</p>
                            )}
                        </div>

                        <div className="pt-3 border-t border-gray-100 flex justify-end">
                            <button
                                onClick={() => setAuditDoc(null)}
                                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-xs font-bold hover:bg-gray-200"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentDocumentVerification;
