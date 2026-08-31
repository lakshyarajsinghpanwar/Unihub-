import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaFileAlt, FaSync, FaSearch, FaEye, FaTimes, FaCheckCircle, FaTimesCircle,
    FaExclamationTriangle, FaPlus, FaUpload, FaPaperclip
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const STATUS_STYLES = {
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    Verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    'Correction Required': 'bg-orange-50 text-orange-700 border-orange-200'
};

const DocumentVerification = () => {
    const [docs, setDocs] = useState([]);
    const [staffList, setStaffList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState('');
    const [type, setType] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [selected, setSelected] = useState(null);
    const [reason, setReason] = useState('');
    const [processing, setProcessing] = useState(false);

    const [createOpen, setCreateOpen] = useState(false);
    const [createForm, setCreateForm] = useState({
        ownerId: '', documentType: '', title: '', description: '', referenceNo: ''
    });
    const [file, setFile] = useState(null);
    const [saving, setSaving] = useState(false);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchDocs = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (status) params.set('status', status);
            if (type) params.set('type', type);
            if (searchQuery) params.set('search', searchQuery);
            const res = await axios.get(`${API}/api/admin-officer/documents?${params.toString()}`, config);
            setDocs(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to load documents');
            setDocs([]);
        } finally {
            setLoading(false);
        }
    }, [status, type, searchQuery]);

    useEffect(() => {
        const timer = setTimeout(fetchDocs, searchQuery ? 400 : 0);
        return () => clearTimeout(timer);
    }, [fetchDocs, searchQuery]);

    const openCreate = async () => {
        setCreateForm({ ownerId: '', documentType: '', title: '', description: '', referenceNo: '' });
        setFile(null);
        setCreateOpen(true);
        // Load owner options (staff members)
        try {
            const res = await axios.get(`${API}/api/admin-officer/staff`, config);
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
            await axios.post(`${API}/api/admin-officer/documents`, fd, config);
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
            toast.error('A remark/reason is required for this decision');
            return;
        }
        setProcessing(true);
        try {
            const res = await axios.patch(`${API}/api/admin-officer/documents/${selected._id}/decision`, {
                status: decision,
                rejectionReason: needReason ? reason : undefined,
                remarks: reason || undefined
            }, config);
            toast.success(`Document ${decision}`);
            setSelected(res.data);
            fetchDocs();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Decision failed');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <div className="p-6 space-y-6">
            <div className="bg-gradient-to-r from-violet-700 via-purple-700 to-fuchsia-800 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-violet-200">Administrative Officer</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Document Verification</h1>
                        <p className="text-violet-100 text-sm mt-1">Register documents and process verification, corrections, or rejections.</p>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={fetchDocs} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl text-sm font-bold transition-all">
                            <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                        </button>
                        <button onClick={openCreate} className="flex items-center gap-2 px-5 py-3 bg-white text-violet-700 hover:bg-violet-50 rounded-2xl text-sm font-bold transition-all shadow">
                            <FaPlus /> Register Document
                        </button>
                    </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <Stat label="Total Documents" value={docs.length} />
                    <Stat label="Pending Queue" value={docs.filter(d => d.status === 'Pending').length} />
                    <Stat label="Verified" value={docs.filter(d => d.status === 'Verified').length} />
                    <Stat label="Correction Required" value={docs.filter(d => d.status === 'Correction Required').length} />
                </div>
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex flex-col lg:flex-row gap-3">
                <div className="relative flex-1">
                    <FaSearch className="absolute left-4 top-3.5 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by title, owner, or reference no..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-purple-500 transition-all"
                    />
                </div>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                    <option value="">All Status</option>
                    <option value="Pending">Pending</option>
                    <option value="Verified">Verified</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Correction Required">Correction Required</option>
                </select>
                <select value={type} onChange={(e) => setType(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                    <option value="">All Types</option>
                    <option>Degree Certificate</option>
                    <option>Experience Certificate</option>
                    <option>Identity Proof</option>
                    <option>Relieving Letter</option>
                    <option>Pay Slip Request</option>
                    <option>Bonafide</option>
                    <option>Other</option>
                </select>
            </div>

            {loading ? (
                <div className="flex justify-center items-center py-20">
                    <div className="animate-spin rounded-full h-10 w-10 border-4 border-purple-600 border-t-transparent"></div>
                </div>
            ) : docs.length === 0 ? (
                <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm">
                    <div className="w-16 h-16 bg-purple-50 text-purple-600 rounded-full flex items-center justify-center mx-auto mb-4"><FaFileAlt size={28} /></div>
                    <h3 className="text-lg font-black text-gray-800">No Documents Found</h3>
                    <p className="text-gray-500 text-sm mt-1">Register a document to start the verification workflow.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {docs.map(d => (
                        <div key={d._id} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                            <div>
                                <div className="flex items-start justify-between gap-3 mb-3">
                                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-violet-600 to-fuchsia-500 text-white flex items-center justify-center shrink-0">
                                        <FaFileAlt />
                                    </div>
                                    <span className={`px-2.5 py-1 rounded-full text-xs font-black border ${STATUS_STYLES[d.status] || STATUS_STYLES.Pending}`}>{d.status}</span>
                                </div>
                                <h3 className="font-black text-gray-900 leading-tight">{d.title}</h3>
                                <p className="text-xs font-semibold text-gray-400 mt-0.5">{d.documentType || 'Document'} {d.referenceNo ? `• Ref: ${d.referenceNo}` : ''}</p>
                                <div className="mt-3 space-y-1.5 text-xs font-medium text-gray-600 border-t border-gray-50 pt-3">
                                    <p className="font-bold text-gray-700">Owner: {d.ownerName} <span className="text-gray-400 font-medium">({d.ownerIdentifier || '—'})</span></p>
                                    {d.ownerPosition && <p>{d.ownerPosition}</p>}
                                    <p className="text-gray-400">Uploaded {new Date(d.createdAt).toLocaleDateString('en-IN')}</p>
                                </div>
                            </div>
                            <button onClick={() => { setSelected(d); setReason(''); }} className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-center gap-1.5 px-4 py-2 bg-gray-50 hover:bg-purple-50 text-gray-700 hover:text-purple-700 text-xs font-black rounded-xl transition-all">
                                <FaEye size={12} /> {d.status === 'Pending' ? 'Review / Decide' : 'View Details'}
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {createOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="p-6 bg-gradient-to-r from-violet-700 to-fuchsia-700 text-white flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-white/10 rounded-2xl"><FaPlus className="text-xl" /></div>
                                <div>
                                    <h3 className="text-lg font-black">Register Document</h3>
                                    <p className="text-xs text-violet-100">Submits to the verification queue as Pending</p>
                                </div>
                            </div>
                            <button onClick={() => setCreateOpen(false)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl"><FaTimes size={16} /></button>
                        </div>
                        <form onSubmit={submitCreate} className="p-6 overflow-y-auto space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Document Owner</label>
                                    <select value={createForm.ownerId} onChange={(e) => setCreateForm({ ...createForm, ownerId: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                                        <option value="">Current Officer (self)</option>
                                        {staffList.map(s => <option key={s._id} value={s._id}>{s.name} — {s.staffPosition || s.facultyPosition || s.role}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Document Type</label>
                                    <select value={createForm.documentType} onChange={(e) => setCreateForm({ ...createForm, documentType: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                                        <option value="">Select type</option>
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
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Document Title *</label>
                                <input type="text" value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-purple-400 outline-none" placeholder="e.g. Degree Certificate — B.Tech CSE" />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Reference No.</label>
                                    <input type="text" value={createForm.referenceNo} onChange={(e) => setCreateForm({ ...createForm, referenceNo: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-purple-400 outline-none" placeholder="optional" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Description</label>
                                    <input type="text" value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-purple-400 outline-none" placeholder="optional" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Attachment (optional)</label>
                                <label className="flex items-center gap-3 px-4 py-3 bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-purple-300 transition-all">
                                    <FaUpload className="text-purple-600" />
                                    <span className="text-xs font-bold text-gray-600">{file ? file.name : 'Click to upload file'}</span>
                                    <FaPaperclip className="ml-auto text-gray-400" />
                                    <input type="file" className="hidden" onChange={(e) => setFile(e.target.files[0] || null)} />
                                </label>
                            </div>
                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button type="button" onClick={() => setCreateOpen(false)} className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold">Cancel</button>
                                <button type="submit" disabled={saving} className="px-6 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-black shadow-md">
                                    {saving ? 'Registering...' : 'Register Document'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {selected && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="p-6 bg-gradient-to-r from-violet-700 to-fuchsia-700 text-white flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-white/10 rounded-2xl"><FaFileAlt className="text-xl" /></div>
                                <div>
                                    <h3 className="text-lg font-black">{selected.title}</h3>
                                    <p className="text-xs text-violet-100">{selected.documentType || 'Document'} {selected.referenceNo ? `• ${selected.referenceNo}` : ''}</p>
                                </div>
                            </div>
                            <button onClick={() => setSelected(null)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl"><FaTimes size={16} /></button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-5">
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                                <InfoBox label="Owner" value={selected.ownerName} />
                                <InfoBox label="Owner ID" value={selected.ownerIdentifier} />
                                <InfoBox label="Status" value={selected.status} />
                            </div>
                            {selected.description && (
                                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase text-gray-400 mb-1.5">Description</p>
                                    <p className="text-sm font-medium text-gray-800">{selected.description}</p>
                                </div>
                            )}
                            {selected.fileUrl && (
                                <a href={`${API}${selected.fileUrl}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 p-3 bg-purple-50 border border-purple-100 rounded-xl text-xs font-bold text-purple-800 hover:bg-purple-100 transition-all">
                                    <FaPaperclip /> View Attachment
                                </a>
                            )}

                            {selected.status !== 'Pending' && selected.reviewedByName && (
                                <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 text-xs">
                                    <p className="font-black text-blue-900">{selected.status} by {selected.reviewedByName} on {new Date(selected.reviewedAt).toLocaleString('en-IN')}</p>
                                    {selected.rejectionReason && <p className="text-rose-700 font-semibold mt-1.5">Reason: {selected.rejectionReason}</p>}
                                    {selected.remarks && <p className="text-gray-700 mt-1">Remarks: {selected.remarks}</p>}
                                </div>
                            )}

                            {selected.status !== 'Verified' && selected.status !== 'Rejected' && (
                                <div className="space-y-4 pt-2 border-t border-gray-100">
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Reason / Remarks (required for non-verification decisions)</label>
                                        <textarea
                                            value={reason}
                                            onChange={(e) => setReason(e.target.value)}
                                            rows={2}
                                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-purple-400 outline-none"
                                        />
                                    </div>
                                    <div className="flex justify-end gap-3">
                                        <button onClick={() => setSelected(null)} className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold">Close</button>
                                        <button onClick={() => submitDecision('Correction Required')} disabled={processing} className="flex items-center gap-2 px-4 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-black shadow-md">
                                            <FaExclamationTriangle size={12} /> Correction Required
                                        </button>
                                        <button onClick={() => submitDecision('Rejected')} disabled={processing} className="flex items-center gap-2 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black shadow-md">
                                            <FaTimesCircle size={12} /> Reject
                                        </button>
                                        <button onClick={() => submitDecision('Verified')} disabled={processing} className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-md">
                                            <FaCheckCircle size={12} /> {processing ? 'Processing...' : 'Verify'}
                                        </button>
                                    </div>
                                </div>
                            )}
                            {selected.status === 'Verified' || selected.status === 'Rejected' ? (
                                <div className="pt-2 border-t border-gray-100">
                                    <button onClick={() => setSelected(null)} className="px-5 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold">Close</button>
                                    <span className="ml-3 text-xs font-bold text-gray-400">Finalized</span>
                                </div>
                            ) : null}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const Stat = ({ label, value }) => (
    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-violet-100">{label}</p>
        <p className="text-2xl font-black mt-0.5">{value}</p>
    </div>
);

const InfoBox = ({ label, value }) => (
    <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
        <p className="text-[10px] font-bold uppercase text-gray-400">{label}</p>
        <p className="font-black text-gray-800 mt-0.5">{value || '—'}</p>
    </div>
);

export default DocumentVerification;