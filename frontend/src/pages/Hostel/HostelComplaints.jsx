import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSync, FaSearch, FaExclamationCircle, FaTimes, FaReply, FaExclamationTriangle
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const STATUS_OPTIONS = ['Pending', 'In Review', 'In Progress', 'Resolved', 'Rejected'];
const STATUS_COLORS = {
    Pending: 'bg-gray-100 text-gray-600',
    'In Review': 'bg-blue-100 text-blue-700',
    'In Progress': 'bg-amber-100 text-amber-700',
    Resolved: 'bg-green-100 text-green-700',
    Rejected: 'bg-red-100 text-red-700',
};
const PRIORITY_COLORS = {
    High: 'bg-red-100 text-red-700',
    Medium: 'bg-amber-100 text-amber-700',
    Low: 'bg-green-100 text-green-700',
};

const HostelComplaints = () => {
    const [complaints, setComplaints] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [unauthorized, setUnauthorized] = useState(false);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');

    const [detail, setDetail] = useState(null);
    const [response, setResponse] = useState('');
    const [newStatus, setNewStatus] = useState('');
    const [saving, setSaving] = useState(false);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchComplaints = useCallback(async () => {
        setLoading(true);
        setError(null);
        setUnauthorized(false);
        try {
            const params = {};
            if (search.trim()) params.search = search.trim();
            if (statusFilter !== 'All') params.status = statusFilter;
            const res = await axios.get(`${API}/api/hostel/complaints`, { ...config, params });
            setComplaints(res.data);
        } catch (e) {
            if (e.response?.status === 403) { setUnauthorized(true); setError('Not authorized'); }
            else setError(e.response?.data?.message || 'Failed to load complaints.');
        } finally {
            setLoading(false);
        }
    }, [search, statusFilter]);

    useEffect(() => { fetchComplaints(); }, [fetchComplaints]);

    const submitUpdate = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await axios.put(`${API}/api/complaints/${detail._id}`, {
                status: newStatus || detail.status,
                adminResponse: response,
            }, config);
            toast.success('Complaint updated');
            setDetail(null);
            setResponse('');
            fetchComplaints();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Update failed');
        } finally {
            setSaving(false);
        }
    };

    const badge = (val, map) => (
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${map[val] || 'bg-gray-100 text-gray-600'}`}>{val}</span>
    );

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-blue-200">Hostel Warden</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Hostel Complaints</h1>
                        <p className="text-blue-100 text-sm mt-1">Resolve issues reported by residents (Hostel Issues).</p>
                    </div>
                    <button onClick={fetchComplaints} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm font-bold transition-all">
                        <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">Total</p>
                        <p className="text-2xl font-black mt-1">{complaints.length}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-amber-200 uppercase tracking-wider">Pending</p>
                        <p className="text-2xl font-black mt-1">{complaints.filter(c => c.status === 'Pending').length}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">In Progress</p>
                        <p className="text-2xl font-black mt-1">{complaints.filter(c => c.status === 'In Progress').length}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-green-200 uppercase tracking-wider">Resolved</p>
                        <p className="text-2xl font-black mt-1">{complaints.filter(c => c.status === 'Resolved').length}</p>
                    </div>
                </div>
            </div>

            {unauthorized ? (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-12 text-center">
                    <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                    <h3 className="text-xl font-bold text-red-800">Access Forbidden</h3>
                </div>
            ) : (
                <>
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                        <form onSubmit={(e) => { e.preventDefault(); fetchComplaints(); }} className="flex flex-col md:flex-row gap-3">
                            <div className="relative flex-1">
                                <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by subject, student, or enrollment..."
                                    className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all" />
                            </div>
                            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-700">
                                <option value="All">All Statuses</option>
                                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                            <button type="submit" className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition-all shadow-md shadow-blue-500/20">Search</button>
                        </form>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-5 border-b border-gray-100">
                            <h2 className="text-base font-black text-gray-900">Complaints ({complaints.length})</h2>
                        </div>
                        {loading ? (
                            <div className="p-16 text-center text-gray-400">
                                <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                                <p className="text-sm font-bold">Loading...</p>
                            </div>
                        ) : error ? (
                            <div className="p-16 text-center text-red-500 font-bold">{error}</div>
                        ) : complaints.length === 0 ? (
                            <div className="p-16 text-center text-gray-400">
                                <FaExclamationCircle className="mx-auto text-4xl mb-3 text-gray-300" />
                                <p className="text-base font-bold text-gray-700">No Complaints</p>
                                <p className="text-xs text-gray-400 mt-1">Resident complaints routed to you will appear here.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-gray-50/80 text-gray-500 font-black uppercase tracking-wider text-[10px] border-b border-gray-100">
                                            <th className="py-3.5 px-4">Student</th>
                                            <th className="py-3.5 px-4">Subject</th>
                                            <th className="py-3.5 px-4">Category</th>
                                            <th className="py-3.5 px-4">Priority</th>
                                            <th className="py-3.5 px-4">Status</th>
                                            <th className="py-3.5 px-4 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                        {complaints.map((c) => (
                                            <tr key={c._id} className="hover:bg-blue-50/50">
                                                <td className="py-3.5 px-4">
                                                    <div className="font-bold text-gray-900">{c.studentName}</div>
                                                    <div className="text-[10px] font-mono text-blue-600">{c.enrollmentNo}</div>
                                                </td>
                                                <td className="py-3.5 px-4 font-semibold text-gray-800 max-w-[200px] truncate">{c.subject}</td>
                                                <td className="py-3.5 px-4 text-gray-500">{c.category}</td>
                                                <td className="py-3.5 px-4">{badge(c.priority, PRIORITY_COLORS)}</td>
                                                <td className="py-3.5 px-4">{badge(c.status, STATUS_COLORS)}</td>
                                                <td className="py-3.5 px-4 text-center">
                                                    <button onClick={() => { setDetail(c); setResponse(''); setNewStatus(c.status); }} className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold transition-all">
                                                        Respond
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            )}

            {detail && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden">
                        <div className="p-5 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex justify-between items-center">
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-blue-100">Respond to Complaint</span>
                                <h3 className="text-lg font-black mt-0.5">{detail.subject}</h3>
                                <p className="text-blue-100 text-[11px] mt-0.5">{detail.studentName} · {detail.enrollmentNo}</p>
                            </div>
                            <button onClick={() => setDetail(null)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-all"><FaTimes size={16} /></button>
                        </div>
                        <form onSubmit={submitUpdate} className="p-6 bg-gray-50/50 space-y-4 max-h-[70vh] overflow-y-auto">
                            <div className="p-3 bg-white rounded-xl border border-gray-100">
                                <p className="text-[11px] text-gray-600 whitespace-pre-wrap">{detail.description}</p>
                                {detail.aiClassification && (
                                    <div className="mt-3 p-3 bg-blue-50/70 border border-blue-100 rounded-lg text-xs space-y-1">
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold text-blue-900">🤖 AI Triage: {detail.aiClassification.suggestedPriority} Priority</span>
                                            {detail.aiClassification.wasOverridden && (
                                                <span className="text-[10px] text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full font-bold">Overridden</span>
                                            )}
                                        </div>
                                        {detail.aiClassification.aiReason && (
                                            <p className="text-[11px] text-blue-800">{detail.aiClassification.aiReason}</p>
                                        )}
                                    </div>
                                )}
                                {detail.adminResponse && (
                                    <div className="mt-3 p-3 bg-green-50 border border-green-100 rounded-lg">
                                        <p className="text-[10px] font-bold uppercase text-green-600">Previous Response</p>
                                        <p className="text-[11px] text-green-800 mt-1">{detail.adminResponse}</p>
                                    </div>
                                )}
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Status</label>
                                <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700">
                                    {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Response</label>
                                <textarea value={response} onChange={(e) => setResponse(e.target.value)} rows={3} placeholder="Write your response..."
                                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700" />
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setDetail(null)} className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold transition-all">Cancel</button>
                                <button type="submit" disabled={saving} className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all">
                                    {saving ? <span>Saving...</span> : <><FaReply size={12} /> Save Response</>}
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
