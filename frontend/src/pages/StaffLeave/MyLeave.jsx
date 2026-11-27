import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaClock, FaPlus, FaCalendarAlt, FaTimesCircle } from 'react-icons/fa';

const API = `${API_BASE_URL}`;

const STATUS_STYLES = {
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    Cancelled: 'bg-gray-100 text-gray-600 border-gray-200'
};

const MyLeave = () => {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('');
    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchLeaves = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API}/api/leave/mine`, config);
            setRequests(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to load leave history');
            setRequests([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchLeaves(); }, []);

    const cancelLeave = async (r) => {
        if (!window.confirm('Cancel this pending leave application?')) return;
        try {
            const res = await axios.patch(`${API}/api/leave/${r._id}/cancel`, {}, config);
            toast.success('Leave application cancelled');
            setRequests(prev => prev.map(x => (x._id === res.data._id ? res.data : x)));
        } catch (err) {
            toast.error(err.response?.data?.message || 'Cancellation failed');
        }
    };

    const filtered = statusFilter ? requests.filter(r => r.status === statusFilter) : requests;

    return (
        <div className="p-6 space-y-6">
            <div className="bg-gradient-to-r from-sky-700 via-blue-700 to-indigo-800 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-sky-200">Staff Self Service</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">My Leave Applications</h1>
                        <p className="text-sky-100 text-sm mt-1">Track your leave submissions and decisions.</p>
                    </div>
                    <Link to="/apply-leave" className="flex items-center gap-2 px-5 py-3 bg-white text-blue-700 rounded-2xl text-sm font-black shadow-lg transition-all hover:bg-blue-50">
                        <FaPlus size={12} /> Apply for Leave
                    </Link>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <div className="bg-white/10 rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-sky-100">Total</p>
                        <p className="text-2xl font-black mt-0.5">{requests.length}</p>
                    </div>
                    <div className="bg-white/10 rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-sky-100">Pending</p>
                        <p className="text-2xl font-black mt-0.5">{requests.filter(r => r.status === 'Pending').length}</p>
                    </div>
                    <div className="bg-white/10 rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-sky-100">Approved</p>
                        <p className="text-2xl font-black mt-0.5">{requests.filter(r => r.status === 'Approved').length}</p>
                    </div>
                    <div className="bg-white/10 rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-sky-100">Days Requested</p>
                        <p className="text-2xl font-black mt-0.5">{requests.reduce((s, r) => s + (Number(r.days) || 0), 0)}</p>
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center gap-3">
                <FaClock className="text-blue-600" />
                <span className="text-xs font-bold uppercase text-gray-500">Filter:</span>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                    <option value="">All Statuses</option>
                    <option>Pending</option><option>Approved</option><option>Rejected</option><option>Cancelled</option>
                </select>
            </div>

            {loading ? (
                <div className="flex justify-center items-center py-20">
                    <div className="animate-spin rounded-full h-10 w-10 border-4 border-blue-600 border-t-transparent"></div>
                </div>
            ) : filtered.length === 0 ? (
                <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm">
                    <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4"><FaClock size={28} /></div>
                    <h3 className="text-lg font-black text-gray-800">No Leave Applications</h3>
                    <p className="text-gray-500 text-sm mt-1">
                        {requests.length === 0 ? 'You have not applied for leave yet.' : 'No applications match the current filter.'}
                    </p>
                    {requests.length === 0 && (
                        <Link to="/apply-leave" className="inline-flex items-center gap-2 mt-5 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-sm font-black shadow-lg">
                            <FaPlus size={12} /> Apply for Leave
                        </Link>
                    )}
                </div>
            ) : (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-[10px] font-black uppercase tracking-wider text-gray-400 border-b border-gray-100 bg-gray-50">
                                    <th className="px-5 py-3">Type</th>
                                    <th className="px-5 py-3">Date Range</th>
                                    <th className="px-5 py-3">Days</th>
                                    <th className="px-5 py-3">Submitted</th>
                                    <th className="px-5 py-3">Status</th>
                                    <th className="px-5 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filtered.map(r => (
                                    <tr key={r._id} className="hover:bg-blue-50/40 transition-colors">
                                        <td className="px-5 py-3">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-600 to-blue-500 text-white font-black text-sm flex items-center justify-center shrink-0">
                                                    {r.leaveType?.charAt(0)}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900 leading-tight">{r.leaveType}</p>
                                                    <p className="text-xs text-gray-400">{r.staffPosition || 'Staff'}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-5 py-3 flex items-center gap-2 font-medium text-gray-700">
                                            <FaCalendarAlt className="text-blue-400" />
                                            {new Date(r.startDate).toLocaleDateString('en-IN')} → {new Date(r.endDate).toLocaleDateString('en-IN')}
                                        </td>
                                        <td className="px-5 py-3 font-black text-gray-800">{r.days} day{r.days > 1 ? 's' : ''}</td>
                                        <td className="px-5 py-3 text-gray-500">{new Date(r.createdAt).toLocaleDateString('en-IN')}</td>
                                        <td className="px-5 py-3">
                                            <span className={`px-2.5 py-1 rounded-full text-xs font-black border ${STATUS_STYLES[r.status] || STATUS_STYLES.Pending}`}>{r.status}</span>
                                        </td>
                                        <td className="px-5 py-3 text-right">
                                            {r.status === 'Pending' ? (
                                                <button onClick={() => cancelLeave(r)} className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg text-xs font-bold transition-all">
                                                    <FaTimesCircle size={11} /> Cancel
                                                </button>
                                            ) : (
                                                <span className="text-[10px] text-gray-300 font-bold uppercase">{r.reviewedByName ? `By ${r.reviewedByName}` : '—'}</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MyLeave;