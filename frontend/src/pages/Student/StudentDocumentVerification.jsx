import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import {
    FaFileAlt, FaCheckCircle, FaExclamationTriangle, FaClock, FaTimesCircle,
    FaUpload, FaEye, FaHistory, FaInfoCircle, FaShieldAlt, FaCalendarAlt
} from 'react-icons/fa';

const StudentDocumentVerification = () => {
    const [loading, setLoading] = useState(true);
    const [checklistData, setChecklistData] = useState({
        overallStatus: 'UNVERIFIED',
        summary: { total: 0, approved: 0, pending: 0, underReview: 0, rejected: 0, overdue: 0 },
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
            const res = await axios.get('http://localhost:5001/api/documents/my-documents', {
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

            await axios.post('http://localhost:5001/api/documents/upload', formData, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data'
                }
            });

            toast.success(`"${uploadingDoc.title}" submitted successfully for verification!`);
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

    const getStatusBadge = (status) => {
        switch (status) {
            case 'APPROVED':
            case 'Verified':
                return {
                    bg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
                    icon: <FaCheckCircle className="text-emerald-600" />,
                    label: 'Approved & Verified'
                };
            case 'UPLOADED':
            case 'UNDER_REVIEW':
            case 'RESUBMITTED':
                return {
                    bg: 'bg-blue-100 text-blue-800 border-blue-300',
                    icon: <FaClock className="text-blue-600 animate-pulse" />,
                    label: status === 'RESUBMITTED' ? 'Resubmitted — Under Review' : 'Under Review by Registrar'
                };
            case 'REJECTED':
            case 'Correction Required':
                return {
                    bg: 'bg-amber-100 text-amber-900 border-amber-300',
                    icon: <FaExclamationTriangle className="text-amber-600" />,
                    label: 'Action Required — Correction Requested'
                };
            case 'OVERDUE':
                return {
                    bg: 'bg-rose-100 text-rose-900 border-rose-300',
                    icon: <FaTimesCircle className="text-rose-600" />,
                    label: 'Verification Overdue'
                };
            case 'PENDING_UPLOAD':
            case 'Pending':
            default:
                return {
                    bg: 'bg-gray-100 text-gray-700 border-gray-300',
                    icon: <FaFileAlt className="text-gray-500" />,
                    label: 'Not Uploaded'
                };
        }
    };

    const getOverallStatusBanner = () => {
        switch (checklistData.overallStatus) {
            case 'VERIFIED':
                return (
                    <div className="bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-2xl p-6 shadow-lg mb-8 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center text-2xl">
                                <FaShieldAlt />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold">Academic Credentials Verified</h2>
                                <p className="text-emerald-100 text-sm mt-0.5">
                                    All your mandatory academic and identity documents have been approved by the Registrar.
                                </p>
                            </div>
                        </div>
                        <span className="px-4 py-1.5 bg-white text-emerald-800 font-bold text-sm rounded-full shadow">
                            VERIFIED
                        </span>
                    </div>
                );
            case 'RESTRICTED':
                return (
                    <div className="bg-gradient-to-r from-rose-600 to-red-700 text-white rounded-2xl p-6 shadow-lg mb-8 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center text-2xl">
                                <FaExclamationTriangle />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold">Verification Overdue — Account Restricted</h2>
                                <p className="text-rose-100 text-sm mt-0.5">
                                    One or more correction deadlines expired. Please immediately upload the requested corrected documents below to restore full verification status.
                                </p>
                            </div>
                        </div>
                        <span className="px-4 py-1.5 bg-white text-rose-800 font-bold text-sm rounded-full shadow">
                            ACTION REQUIRED
                        </span>
                    </div>
                );
            case 'REJECTED':
                return (
                    <div className="bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-2xl p-6 shadow-lg mb-8 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center text-2xl">
                                <FaExclamationTriangle />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold">Document Corrections Requested</h2>
                                <p className="text-amber-100 text-sm mt-0.5">
                                    The Registrar has requested corrections on your submission. You have a 7-day window to upload the corrected documents.
                                </p>
                            </div>
                        </div>
                        <span className="px-4 py-1.5 bg-white text-amber-800 font-bold text-sm rounded-full shadow">
                            7-DAY WINDOW ACTIVE
                        </span>
                    </div>
                );
            case 'UNDER_REVIEW':
                return (
                    <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-2xl p-6 shadow-lg mb-8 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center text-2xl">
                                <FaClock />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold">Documents Submitted for Review</h2>
                                <p className="text-blue-100 text-sm mt-0.5">
                                    Your documents are currently queued and being reviewed by the Office of the Registrar.
                                </p>
                            </div>
                        </div>
                        <span className="px-4 py-1.5 bg-white text-blue-800 font-bold text-sm rounded-full shadow">
                            UNDER REVIEW
                        </span>
                    </div>
                );
            default:
                return (
                    <div className="bg-gradient-to-r from-slate-700 to-gray-800 text-white rounded-2xl p-6 shadow-lg mb-8 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center text-2xl">
                                <FaFileAlt />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold">Document Submission Pending</h2>
                                <p className="text-gray-300 text-sm mt-0.5">
                                    Please upload the mandatory documents below to complete your university registration verification.
                                </p>
                            </div>
                        </div>
                        <span className="px-4 py-1.5 bg-white text-gray-900 font-bold text-sm rounded-full shadow">
                            UNVERIFIED
                        </span>
                    </div>
                );
        }
    };

    const completionPercentage = checklistData.summary.total > 0
        ? Math.round((checklistData.summary.approved / checklistData.summary.total) * 100)
        : 0;

    return (
        <div className="max-w-6xl mx-auto p-4 md:p-6">
            <ToastContainer />

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 flex items-center gap-3">
                        <span>📑</span> Student Document Verification Portal
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Upload official marksheets, identification proofs, and certificates for Registrar verification.
                    </p>
                </div>
            </div>

            {getOverallStatusBanner()}

            {/* Verification Progress Bar */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200/80 mb-8">
                <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-bold text-gray-700">Verification Progress</span>
                    <span className="text-sm font-extrabold text-primary">{completionPercentage}% Completed</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
                    <div
                        className="bg-emerald-500 h-3 rounded-full transition-all duration-500"
                        style={{ width: `${completionPercentage}%` }}
                    />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-4 text-center text-xs text-gray-600">
                    <div className="p-2.5 bg-gray-50 rounded-xl">
                        <div className="font-bold text-base text-gray-900">{checklistData.summary.total}</div>
                        <div>Total Required</div>
                    </div>
                    <div className="p-2.5 bg-emerald-50 rounded-xl text-emerald-800">
                        <div className="font-bold text-base text-emerald-900">{checklistData.summary.approved}</div>
                        <div>Approved</div>
                    </div>
                    <div className="p-2.5 bg-blue-50 rounded-xl text-blue-800">
                        <div className="font-bold text-base text-blue-900">{checklistData.summary.underReview}</div>
                        <div>Under Review</div>
                    </div>
                    <div className="p-2.5 bg-amber-50 rounded-xl text-amber-800">
                        <div className="font-bold text-base text-amber-900">{checklistData.summary.rejected}</div>
                        <div>Correction Needed</div>
                    </div>
                    <div className="p-2.5 bg-rose-50 rounded-xl text-rose-800">
                        <div className="font-bold text-base text-rose-900">{checklistData.summary.overdue}</div>
                        <div>Overdue</div>
                    </div>
                </div>
            </div>

            {/* Document Checklist Cards */}
            <div className="space-y-4">
                {checklistData.documents.map((doc, idx) => {
                    const badge = getStatusBadge(doc.status);
                    const isRejectedOrOverdue = ['REJECTED', 'Correction Required', 'OVERDUE'].includes(doc.status);

                    return (
                        <div
                            key={doc._id || doc.documentCode || idx}
                            className={`bg-white rounded-2xl p-5 md:p-6 shadow-sm border transition-all hover:shadow-md ${
                                isRejectedOrOverdue ? 'border-amber-300 ring-1 ring-amber-200' : 'border-gray-200'
                            }`}
                        >
                            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                                <div className="space-y-2 flex-1">
                                    <div className="flex flex-wrap items-center gap-2.5">
                                        <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                            <span>📄</span> {doc.title || doc.documentType}
                                        </h3>
                                        {doc.isRequired && (
                                            <span className="px-2 py-0.5 bg-rose-50 text-rose-700 text-xs font-semibold rounded-md border border-rose-200">
                                                Mandatory
                                            </span>
                                        )}
                                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${badge.bg}`}>
                                            {badge.icon}
                                            {badge.label}
                                        </span>
                                    </div>

                                    {doc.description && (
                                        <p className="text-gray-500 text-sm">{doc.description}</p>
                                    )}

                                    {/* Rejection / Resubmission Notice */}
                                    {isRejectedOrOverdue && (
                                        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 mt-3 space-y-2">
                                            <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                                                <FaExclamationTriangle className="text-amber-600" />
                                                <span>Reason for Rejection by Registrar:</span>
                                            </div>
                                            <p className="text-amber-800 text-sm italic bg-white/70 p-2.5 rounded-lg border border-amber-200">
                                                "{doc.rejectionReason || 'Document unreadable or invalid credentials.'}"
                                            </p>
                                            {doc.correctionDeadline && (
                                                <div className="flex items-center gap-2 text-xs font-bold text-amber-900 mt-1">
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
                                        <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 pt-1">
                                            <span>
                                                <strong>File:</strong> {doc.fileName || 'document.pdf'}
                                            </span>
                                            {doc.submissionDate && (
                                                <span>
                                                    <strong>Uploaded on:</strong> {new Date(doc.submissionDate).toLocaleDateString()}
                                                </span>
                                            )}
                                            {doc.resubmissionCount > 0 && (
                                                <span className="px-2 py-0.5 bg-gray-100 rounded text-gray-700">
                                                    Version {doc.resubmissionCount + 1}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Action Buttons */}
                                <div className="flex flex-wrap items-center gap-2.5 pt-2 md:pt-0">
                                    {doc.fileUrl && (
                                        <a
                                            href={`http://localhost:5001${doc.fileUrl}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl flex items-center gap-1.5 transition"
                                        >
                                            <FaEye /> View Document
                                        </a>
                                    )}

                                    {doc.auditTrail?.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setAuditDoc(doc)}
                                            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5 transition"
                                        >
                                            <FaHistory /> History
                                        </button>
                                    )}

                                    {['PENDING_UPLOAD', 'Pending', 'REJECTED', 'Correction Required', 'OVERDUE'].includes(doc.status) && (
                                        <button
                                            type="button"
                                            onClick={() => setUploadingDoc(doc)}
                                            className={`px-4 py-2 text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-sm transition ${
                                                isRejectedOrOverdue
                                                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                                                    : 'bg-primary hover:bg-primary-dark text-white'
                                            }`}
                                        >
                                            <FaUpload /> {doc.fileUrl ? 'Resubmit Document' : 'Upload Document'}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Upload Modal */}
            {uploadingDoc && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl p-6 md:p-8 max-w-lg w-full shadow-2xl border border-gray-100">
                        <div className="flex justify-between items-center mb-4 pb-3 border-b border-gray-100">
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">
                                    Upload {uploadingDoc.title || uploadingDoc.documentType}
                                </h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    Supported formats: PDF, JPG, PNG (Max 10MB)
                                </p>
                            </div>
                            <button
                                onClick={() => setUploadingDoc(null)}
                                className="text-gray-400 hover:text-gray-600 text-lg font-bold"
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
                                    className="w-full text-sm text-gray-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-primary hover:file:bg-blue-100 border border-gray-200 rounded-xl p-2 cursor-pointer"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-700 mb-1.5">
                                    Optional Notes / Reference
                                </label>
                                <textarea
                                    rows="2"
                                    className="w-full px-3.5 py-2 border border-gray-200 rounded-xl text-sm focus:ring-primary focus:border-primary"
                                    placeholder="e.g. Attached original board marksheet scanned in high resolution."
                                    value={uploadDescription}
                                    onChange={(e) => setUploadDescription(e.target.value)}
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setUploadingDoc(null)}
                                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-xs font-bold hover:bg-gray-200"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-5 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-bold shadow-md transition disabled:opacity-50 flex items-center gap-2"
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
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl p-6 md:p-8 max-w-xl w-full shadow-2xl border border-gray-100 max-h-[85vh] flex flex-col">
                        <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">
                                    Audit History: {auditDoc.title || auditDoc.documentType}
                                </h3>
                                <p className="text-xs text-gray-500">
                                    Complete chronological log of uploads, reviews, and decisions
                                </p>
                            </div>
                            <button
                                onClick={() => setAuditDoc(null)}
                                className="text-gray-400 hover:text-gray-600 text-lg font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto py-4 space-y-4">
                            {auditDoc.auditTrail?.length > 0 ? (
                                auditDoc.auditTrail.map((ev, i) => (
                                    <div key={i} className="flex gap-3 text-xs">
                                        <div className="w-2 relative flex flex-col items-center">
                                            <div className="w-2.5 h-2.5 rounded-full bg-primary mt-1" />
                                            {i < auditDoc.auditTrail.length - 1 && (
                                                <div className="w-0.5 flex-1 bg-gray-200 my-1" />
                                            )}
                                        </div>
                                        <div className="flex-1 bg-gray-50 p-3 rounded-xl border border-gray-100">
                                            <div className="flex justify-between items-center mb-1">
                                                <span className="font-bold text-gray-900 uppercase tracking-wider text-[11px]">
                                                    {ev.action}
                                                </span>
                                                <span className="text-gray-400 text-[10px]">
                                                    {new Date(ev.timestamp).toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="text-gray-600">
                                                By: <span className="font-semibold">{ev.performedByName}</span> ({ev.performedByRole})
                                            </div>
                                            {ev.notes && (
                                                <p className="text-gray-700 italic mt-1 bg-white p-2 rounded border border-gray-100">
                                                    {ev.notes}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <p className="text-sm text-gray-400 text-center py-6">No audit records found.</p>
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
