import { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaFileAlt, FaUpload, FaCheckCircle, FaTimesCircle, FaPaperclip, FaHistory, FaSpinner
} from 'react-icons/fa';

const API = `${API_BASE_URL}`;

const STATUS_BADGE = {
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    Verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    'Correction Required': 'bg-blue-50 text-blue-700 border-blue-200'
};

const SubmitDocuments = () => {
    const [types, setTypes] = useState([]);
    const [documents, setDocuments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [documentType, setDocumentType] = useState('');
    const [file, setFile] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [typesRes, docsRes] = await Promise.all([
                axios.get(`${API}/api/student/documents/types`, config),
                axios.get(`${API}/api/student/documents/mine`, config)
            ]);
            setTypes(typesRes.data || []);
            setDocuments(docsRes.data || []);
            if (!documentType && (typesRes.data || []).length) setDocumentType(typesRes.data[0]);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to load documents');
        } finally {
            setLoading(false);
        }
    }, [documentType]);

    useEffect(() => { fetchData(); }, []);

    const submit = async (e) => {
        e.preventDefault();
        if (!documentType) {
            toast.error('Please select a document type');
            return;
        }
        if (!file) {
            toast.error('Please attach a file');
            return;
        }
        setSubmitting(true);
        try {
            const fd = new FormData();
            fd.append('documentType', documentType);
            fd.append('file', file);
            await axios.post(`${API}/api/student/documents`, fd, config);
            toast.success('Document submitted for verification');
            setFile(null);
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Submission failed');
        } finally {
            setSubmitting(false);
        }
    };

    const existingFor = (t) => documents.find(d => d.documentType === t);

    return (
        <div className="p-6 space-y-6">
            <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-cyan-800 rounded-3xl p-8 text-white shadow-xl">
                <span className="text-xs font-black uppercase tracking-widest text-emerald-200">Student Self Service</span>
                <h1 className="text-3xl font-black tracking-tight mt-1">Document Submission</h1>
                <p className="text-emerald-100 text-sm mt-1">Submit your admission documents for verification by the Administrative Office.</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <div className="bg-white/10 rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">Required Types</p>
                        <p className="text-2xl font-black mt-0.5">{types.length}</p>
                    </div>
                    <div className="bg-white/10 rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">Submitted</p>
                        <p className="text-2xl font-black mt-0.5">{documents.length}</p>
                    </div>
                    <div className="bg-white/10 rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">Verified</p>
                        <p className="text-2xl font-black mt-0.5">{documents.filter(d => d.status === 'Verified').length}</p>
                    </div>
                    <div className="bg-white/10 rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">Pending</p>
                        <p className="text-2xl font-black mt-0.5">{documents.filter(d => d.status === 'Pending').length}</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <form onSubmit={submit} className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 space-y-5">
                    <h2 className="text-lg font-black text-gray-900 flex items-center gap-2"><FaUpload className="text-teal-600" /> Submit a Document</h2>
                    <div>
                        <label className="block text-xs font-bold uppercase text-gray-500 mb-2">Document Type</label>
                        <select
                            value={documentType}
                            onChange={(e) => setDocumentType(e.target.value)}
                            className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-teal-500 outline-none"
                        >
                            {types.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                    </div>
                    {existingFor(documentType) && (
                        <div className={`p-3 rounded-2xl border text-xs font-bold ${STATUS_BADGE[existingFor(documentType).status]}`}>
                            Current status for this type: {existingFor(documentType).status}
                            {existingFor(documentType).rejectionReason && (
                                <p className="mt-1 font-medium">Note: {existingFor(documentType).rejectionReason}</p>
                            )}
                        </div>
                    )}
                    <div>
                        <label className="flex items-center gap-2 text-xs font-bold uppercase text-gray-500 mb-2">
                            <FaPaperclip className="text-teal-600" /> Attach File (PDF / image)
                        </label>
                        <input
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg"
                            onChange={(e) => setFile(e.target.files[0] || null)}
                            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2.5 file:px-5 file:rounded-xl file:border-0 file:text-xs file:font-black file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full py-3 bg-teal-600 hover:bg-teal-700 text-white rounded-2xl text-sm font-black shadow-lg shadow-teal-600/20 transition-all active:scale-95 disabled:opacity-50"
                    >
                        {submitting ? 'Submitting...' : file ? `Submit ${documentType}` : 'Submit for Verification'}
                    </button>
                </form>

                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6">
                    <h2 className="text-lg font-black text-gray-900 flex items-center gap-2 mb-4"><FaHistory className="text-teal-600" /> Submission History</h2>
                    {loading ? (
                        <div className="flex justify-center py-12"><FaSpinner className="animate-spin text-teal-600 text-2xl" /></div>
                    ) : documents.length === 0 ? (
                        <div className="text-center py-12">
                            <div className="w-14 h-14 bg-teal-50 text-teal-600 rounded-full flex items-center justify-center mx-auto mb-3"><FaFileAlt size={22} /></div>
                            <p className="text-gray-500 text-sm">No documents submitted yet.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {documents.map(doc => (
                                <div key={doc._id} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-2">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="font-bold text-gray-900 text-sm">{doc.title || doc.documentType}</p>
                                            <p className="text-xs text-gray-400 mt-0.5">{doc.documentType}</p>
                                        </div>
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border shrink-0 ${STATUS_BADGE[doc.status] || STATUS_BADGE.Pending}`}>
                                            {doc.status}
                                        </span>
                                    </div>
                                    {doc.fileUrl && (
                                        <a href={`${API}${doc.fileUrl}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 hover:underline">
                                            <FaPaperclip size={10} /> View uploaded file
                                        </a>
                                    )}
                                    {doc.status === 'Corrected' && doc.rejectionReason && (
                                        <p className="text-xs font-medium text-blue-800 bg-blue-50 border border-blue-100 rounded-xl p-2.5">{doc.rejectionReason}</p>
                                    )}
                                    {doc.status === 'Correction Required' && doc.rejectionReason && (
                                        <p className="text-xs font-medium text-blue-800 bg-blue-50 border border-blue-100 rounded-xl p-2.5">{doc.rejectionReason}</p>
                                    )}
                                    {doc.status === 'Rejected' && doc.rejectionReason && (
                                        <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-100 rounded-xl p-2.5">Rejected: {doc.rejectionReason}</p>
                                    )}
                                    {doc.status === 'Verified' && (
                                        <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl p-2.5 flex items-center gap-1.5">
                                            <FaCheckCircle size={11} /> Verified by {doc.reviewedByName || 'Administrative Office'}
                                        </p>
                                    )}
                                    <p className="text-[10px] text-gray-400 font-bold">
                                        Submitted {new Date(doc.createdAt).toLocaleString('en-IN')}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SubmitDocuments;