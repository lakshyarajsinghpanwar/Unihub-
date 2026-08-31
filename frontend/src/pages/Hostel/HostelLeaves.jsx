import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaCheck, FaTimes, FaUndo, FaSearch, FaPlaneDeparture } from 'react-icons/fa';

const API = 'http://localhost:5001/api/hostel';

const statusColor = {
    'Pending': 'bg-amber-50 text-amber-700 border-amber-200',
    'Approved': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Rejected': 'bg-rose-50 text-rose-700 border-rose-200',
    'Cancelled': 'bg-gray-100 text-gray-600 border-gray-200',
    'Completed': 'bg-sky-50 text-sky-700 border-sky-200',
};

const HostelLeaves = () => {
    const token = localStorage.getItem('token');
    const auth = { headers: { Authorization: `Bearer ${token}` } };

    const [leaves, setLeaves] = useState([]);
    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState('All');
    const [search, setSearch] = useState('');

    const load = async (st = status, q = search) => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ status: st });
            if (q) params.set('search', q);
            const res = await axios.get(`${API}/leaves?${params}`, auth);
            setLeaves(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load leave requests');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const decide = async (id, decision) => {
        const note = decision === 'approve' ? window.prompt('Approval note (optional):', '') : window.prompt('Rejection reason:', '');
        if (note === null) return;
        try {
            await axios.post(`${API}/leaves/${id}/decide`, { decision, note }, auth);
            toast.success(`Leave ${decision}d`);
            load(status, search);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Decision failed');
        }
    };

    const complete = async (id) => {
        try {
            await axios.post(`${API}/leaves/${id}/complete`, {}, auth);
            toast.success('Leave marked complete — student returned');
            load(status, search);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not complete leave');
        }
    };

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">Hostel Leave &amp; Outpass Requests</h1>
                <p className="text-sm text-gray-500">Approve, reject or complete leave requests from students in your assigned floors</p>
            </div>

            <div className="bg-white border rounded-xl p-4 flex flex-wrap gap-3">
                <div className="flex bg-gray-100 rounded-lg overflow-hidden text-sm">
                    {['All', 'Pending', 'Approved', 'Completed', 'Rejected', 'Cancelled'].map(s => (
                        <button key={s} onClick={() => { setStatus(s); load(s, search); }}
                            className={`px-3 py-1.5 font-semibold ${status === s ? 'bg-cyan-600 text-white' : 'text-gray-600 hover:bg-gray-200'}`}>
                            {s}
                        </button>
                    ))}
                </div>
                <form onSubmit={e => { e.preventDefault(); load(status, search); }} className="flex flex-1 gap-2 min-w-60">
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name / enrollment / room…" className="flex-1 border rounded-lg px-3 py-2 text-sm" />
                    <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-cyan-600 hover:bg-cyan-700 rounded-lg"><FaSearch /></button>
                </form>
            </div>

            {loading && <p className="text-sm text-gray-400">Loading…</p>}
            {!loading && leaves.length === 0 && <p className="bg-white border rounded-2xl p-10 text-center text-sm text-gray-400">No leave requests match this filter.</p>}

            {!loading && leaves.length > 0 && (
                <div className="grid md:grid-cols-2 gap-4">
                    {leaves.map(l => (
                        <div key={l._id} className="bg-white border rounded-2xl p-5">
                            <div className="flex items-start justify-between">
                                <div>
                                    <p className="font-bold text-gray-800">{l.studentName}</p>
                                    <p className="text-xs text-gray-500">{l.enrollmentNo} · {l.department || '—'}</p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusColor[l.status]}`}>{l.status}</span>
                                    <span className="text-[10px] text-gray-400 uppercase font-bold">{l.type}</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2 mt-4 text-xs">
                                <div className="bg-gray-50 rounded-lg p-2"><p className="text-gray-400 font-semibold">From</p><p className="font-semibold text-gray-800">{new Date(l.fromDate).toLocaleDateString('en-IN')}</p></div>
                                <div className="bg-gray-50 rounded-lg p-2"><p className="text-gray-400 font-semibold">To</p><p className="font-semibold text-gray-800">{new Date(l.toDate).toLocaleDateString('en-IN')}</p></div>
                                <div className="bg-gray-50 rounded-lg p-2"><p className="text-gray-400 font-semibold">Room</p><p className="font-semibold text-gray-800">{l.roomNumber}-{l.bedNumber} (F{l.floorNumber})</p></div>
                            </div>

                            <p className="text-sm text-gray-600 mt-3"><b className="text-gray-800">Reason:</b> {l.reason}</p>
                            {l.destination && <p className="text-xs text-gray-500 mt-1"><b>Destination:</b> {l.destination}{l.contactNumber ? ` · ${l.contactNumber}` : ''}</p>}
                            {l.decisionNote && <p className="text-xs text-gray-500 mt-1"><b>Decision note:</b> {l.decisionNote}</p>}

                            {l.status === 'Pending' && (
                                <div className="flex gap-2 mt-4">
                                    <button onClick={() => decide(l._id, 'approve')} className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg">
                                        <FaCheck /> Approve
                                    </button>
                                    <button onClick={() => decide(l._id, 'reject')} className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg">
                                        <FaTimes /> Reject
                                    </button>
                                </div>
                            )}
                            {l.status === 'Approved' && (
                                <button onClick={() => complete(l._id)} className="flex items-center gap-1.5 px-4 py-2 mt-4 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-lg">
                                    <FaUndo /> Mark Returned
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default HostelLeaves;