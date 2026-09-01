import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import {
    FaSearch, FaCheckCircle, FaTimesCircle, FaExclamationTriangle,
    FaEye, FaUserTie, FaChalkboardTeacher, FaClock
} from 'react-icons/fa';

const StaffDocumentVerification = () => {
    const [loading, setLoading] = useState(true);
    const [documents, setDocuments] = useState([]);
    const [roleFilter, setRoleFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('Pending');
    const [searchQuery, setSearchQuery] = useState('');

    const [selectedDoc, setSelectedDoc] = useState(null);
    const [rejectionReason, setRejectionReason] = useState('');
    const [approvalRemarks, setApprovalRemarks] = useState('');
    const [actionLoading, setActionLoading] = useState(false);

    const token = localStorage.getItem('token');

    const fetchStaffDocs = async () => {
        try {
            setLoading(true);
            const params = {};
            if (roleFilter) params.role = roleFilter;
            if (statusFilter) params.status = statusFilter;
            if (searchQuery) params.search = searchQuery;

            const res = await axios.get('http://localhost:5001/api/documents/staff/queue', {
                headers: { Authorization: `Bearer ${token}` },
                params
            });
            setDocuments(res.data);
        } catch (err) {
            console.error('Failed to load staff verification queue', err);
            toast.error(err.response?.data?.message || 'Failed to load staff queue');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchStaffDocs();
    }, [roleFilter, statusFilter]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchStaffDocs();
    };

    const handleDecision = async (decision) => {
        if (!selectedDoc) return;

        if (decision === 'REJECTED' && (!rejectionReason || !rejectionReason.trim())) {
            toast.error('Rejection reason is mandatory when rejecting staff credentials');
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
                    ? `Staff document approved successfully.`
                    : `Staff document rejected with 7-day correction notice.`
            );

            setSelectedDoc(null);
            setRejectionReason('');
            setApprovalRemarks('');
            fetchStaffDocs();
        } catch (err) {
            console.error('Staff decision error', err);
            toast.error(err.response?.data?.message || 'Failed to submit verification decision');
        } finally {
            setActionLoading(false);
        }
    };

    return (
        <div className="max-w-7xl mx-auto p-4 md:p-6">
            <ToastContainer />

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 flex items-center gap-3">
                        <span>👔</span> Teaching & Non-Teaching Staff Document Verification
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Admin workspace for validating faculty and staff employment credentials, appointment letters, and qualification records.
                    </p>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200 mb-6 flex flex-col md:flex-row gap-4 justify-between items-center">
                <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2 w-full">
                    <div className="relative flex-1">
                        <FaSearch className="absolute left-3.5 top-3.5 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search staff by name, staff ID, position, or document title..."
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
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value)}
                    >
                        <option value="">All Staff Roles</option>
                        <option value="faculty">Teaching Staff (Faculty)</option>
                        <option value="staff">Non-Teaching Staff</option>
                    </select>

                    <select
                        className="px-3.5 py-2 border border-gray-200 rounded-xl text-sm bg-white"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                    >
                        <option value="Pending">Pending Review</option>
                        <option value="APPROVED">Approved</option>
                        <option value="REJECTED">Correction Requested</option>
                        <option value="">All Statuses</option>
                    </select>
                </div>
            </div>

            {/* Staff Submissions Table */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-gray-600">
                        <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-200">
                            <tr>
                                <th className="py-3.5 px-4">Staff Member</th>
                                <th className="py-3.5 px-4">Role / Position</th>
                                <th className="py-3.5 px-4">Document Type</th>
                                <th className="py-3.5 px-4">Status</th>
                                <th className="py-3.5 px-4">Uploaded Date</th>
                                <th className="py-3.5 px-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {documents.length > 0 ? (
                                documents.map((doc) => (
                                    <tr key={doc._id} className="hover:bg-gray-50 transition">
                                        <td className="py-3.5 px-4">
                                            <div className="font-bold text-gray-900">{doc.owner?.name || doc.ownerName}</div>
                                            <div className="text-xs text-gray-500">{doc.owner?.staffId || doc.ownerIdentifier || 'Staff ID Pending'}</div>
                                        </td>
                                        <td className="py-3.5 px-4 text-xs">
                                            <div className="font-semibold text-gray-800 flex items-center gap-1.5">
                                                {doc.ownerRole === 'faculty' ? <FaChalkboardTeacher className="text-indigo-600" /> : <FaUserTie className="text-teal-600" />}
                                                {doc.owner?.staffPosition || doc.owner?.facultyPosition || 'Staff Member'}
                                            </div>
                                            <div className="text-gray-500">{doc.owner?.staffDepartment || 'University Core'}</div>
                                        </td>
                                        <td className="py-3.5 px-4 font-semibold text-gray-800">
                                            {doc.documentType}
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
                                                className="px-3.5 py-1.5 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-bold shadow-sm transition"
                                            >
                                                Review Document
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="6" className="text-center py-10 text-gray-400">
                                        No staff verification records found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Staff Review Modal */}
            {selectedDoc && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl p-6 md:p-8 max-w-3xl w-full shadow-2xl border border-gray-100 max-h-[90vh] flex flex-col">
                        <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">
                                    Staff Credential Review: {selectedDoc.documentType}
                                </h3>
                                <p className="text-xs text-gray-500">
                                    Staff: <span className="font-semibold text-gray-800">{selectedDoc.owner?.name}</span> ({selectedDoc.owner?.staffPosition || selectedDoc.owner?.facultyPosition})
                                </p>
                            </div>
                            <button
                                onClick={() => setSelectedDoc(null)}
                                className="text-gray-400 hover:text-gray-600 text-lg font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto py-4 space-y-4">
                            {selectedDoc.fileUrl && (
                                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 text-center">
                                    <p className="text-xs font-bold text-gray-700 mb-2">Attached Document: {selectedDoc.fileName}</p>
                                    <a
                                        href={`http://localhost:5001${selectedDoc.fileUrl}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-xl text-xs font-bold hover:bg-primary-dark"
                                    >
                                        <FaEye /> Open Document File
                                    </a>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-bold uppercase text-emerald-800 mb-1">
                                    Approval Remarks (Optional)
                                </label>
                                <input
                                    type="text"
                                    className="w-full px-3.5 py-2 border border-emerald-200 rounded-xl text-sm"
                                    placeholder="e.g. Verified appointment letter and employee identity proof."
                                    value={approvalRemarks}
                                    onChange={(e) => setApprovalRemarks(e.target.value)}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase text-rose-800 mb-1">
                                    Rejection Reason (Required if rejecting)
                                </label>
                                <input
                                    type="text"
                                    className="w-full px-3.5 py-2 border border-rose-200 rounded-xl text-sm"
                                    placeholder="e.g. Expired document / Incomplete pages."
                                    value={rejectionReason}
                                    onChange={(e) => setRejectionReason(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="pt-3 border-t border-gray-100 flex justify-between items-center">
                            <button
                                onClick={() => setSelectedDoc(null)}
                                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-xs font-bold hover:bg-gray-200"
                            >
                                Close
                            </button>

                            <div className="flex gap-3">
                                <button
                                    disabled={actionLoading}
                                    onClick={() => handleDecision('REJECTED')}
                                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold"
                                >
                                    Reject (7-Day Notice)
                                </button>
                                <button
                                    disabled={actionLoading}
                                    onClick={() => handleDecision('APPROVED')}
                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold"
                                >
                                    Approve & Verify
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StaffDocumentVerification;
