import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBed, FaDoorOpen, FaUtensils, FaBullhorn, FaCalendarAlt, FaPlaneDeparture,
    FaPaperPlane, FaTrashAlt, FaClock, FaUserCheck
} from 'react-icons/fa';

const API = 'http://localhost:5001/api/student/hostel';

const statusColor = {
    'Pending': 'bg-amber-50 text-amber-700 border-amber-200',
    'Approved': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Rejected': 'bg-rose-50 text-rose-700 border-rose-200',
    'Cancelled': 'bg-gray-100 text-gray-600 border-gray-200',
    'Completed': 'bg-sky-50 text-sky-700 border-sky-200',
};

const dayName = i => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i];

const StudentHostel = () => {
        const token = localStorage.getItem('token');
        const auth = { headers: { Authorization: `Bearer ${token}` } };

        const [overview, setOverview] = useState(null);
        const [mess, setMess] = useState(null);
        const [announcements, setAnnouncements] = useState([]);
        const [leaves, setLeaves] = useState([]);
        const [loading, setLoading] = useState(true);
        const [denied, setDenied] = useState(null);

        const [form, setForm] = useState({ type: 'Leave', fromDate: '', toDate: '', reason: '', destination: '', contactNumber: '' });
        const [submitting, setSubmitting] = useState(false);

        const load = async () => {
            try {
                const [ov, ms, an, lv] = await Promise.all([
                    axios.get(`${API}/overview`, auth),
                    axios.get(`${API}/mess`, auth),
                    axios.get(`${API}/announcements`, auth),
                    axios.get(`${API}/leaves`, auth)
                ]);
                setOverview(ov.data);
                setMess(ms.data);
                setAnnouncements(an.data);
                setLeaves(lv.data);
            } catch (err) {
                setDenied(err.response?.data?.message || err.response?.data?.error || 'Failed to load hostel data');
                if (err.response?.status === 403) setOverview(null);
            } finally {
                setLoading(false);
            }
        };

        useEffect(() => { load(); }, []);

        const apply = async (ev) => {
            ev.preventDefault();
            if (!form.fromDate || !form.toDate || !form.reason) return toast.error('Start date, end date and reason are required');
            setSubmitting(true);
            try {
                await axios.post(`${API}/leaves`, form, auth);
                toast.success('Leave request submitted to the Hostel Warden');
                setForm({ type: 'Leave', fromDate: '', toDate: '', reason: '', destination: '', contactNumber: '' });
                const lv = await axios.get(`${API}/leaves`, auth);
                setLeaves(lv.data);
            } catch (err) {
                toast.error(err.response?.data?.message || 'Failed to submit request');
            } finally {
                setSubmitting(false);
            }
        };

        const cancel = async (id) => {
            try {
                await axios.patch(`${API}/leaves/${id}/cancel`, {}, auth);
                toast.success('Request cancelled');
                setLeaves(prev => prev.map(l => l._id === id ? { ...l, status: 'Cancelled' } : l));
            } catch (err) {
                toast.error(err.response?.data?.message || 'Cancel failed');
            }
        };

        if (loading) return <div className="p-6 text-sm text-gray-400">Loading hostel details…</div>;
        if (denied && !overview) return (
            <div className="p-6">
                <div className="bg-white border rounded-2xl p-10 text-center max-w-lg mx-auto">
                    <div className="p-4 bg-cyan-50 text-cyan-200 rounded-2xl inline-block mb-4"><FaBed size={40} /></div>
                    <h2 className="text-xl font-bold text-gray-800">Hostel facility unavailable</h2>
                    <p className="text-sm text-gray-500 mt-2">{denied}</p>
                    <p className="text-xs text-gray-400 mt-1">If you believe this is a mistake, contact the Hostel Warden or the Administrative Office.</p>
                </div>
            </div>
        );

        const groupedMenu = (mess?.menus || []).reduce((acc, m) => {
            const d = dayName(m.dayOfWeek);
            if (!acc[d]) acc[d] = [];
            acc[d].push(m);
            return acc;
        }, {});

        return (
            <div className="p-6 space-y-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Hostel</h1>
                    <p className="text-sm text-gray-500">Residency, mess menu, announcements and leave/outpass for {overview?.allocation?.hostelName || 'your hostel'}</p>
                </div>

                {overview && (
                    <div className="grid md:grid-cols-4 gap-4">
                        <div className="bg-cyan-50 rounded-2xl p-4">
                            <div className="flex items-center gap-1.5 text-xs text-cyan-700 mb-1"><FaBed /> Hostel</div>
                            <p className="font-bold text-gray-800">{overview.allocation.hostelName}</p>
                            <p className="text-xs text-gray-500">{overview.hostel?.code} · {overview.hostel?.gender}</p>
                        </div>
                        <div className="bg-violet-50 rounded-2xl p-4">
                            <div className="flex items-center gap-1.5 text-xs text-violet-700 mb-1"><FaDoorOpen /> Room</div>
                            <p className="font-bold text-gray-800">{overview.allocation.blockName} · Floor {overview.allocation.floorNumber}</p>
                            <p className="text-xs text-gray-500">Room {overview.allocation.roomNumber} · Bed {overview.allocation.bedNumber}</p>
                        </div>
                        <div className="bg-emerald-50 rounded-2xl p-4">
                            <div className="flex items-center gap-1.5 text-xs text-emerald-700 mb-1"><FaUserCheck /> Status</div>
                            <p className="font-bold text-gray-800">{overview.membership?.hostelStatus || 'Active'}</p>
                            <p className="text-xs text-gray-500">{overview.membership?.isHostelite ? 'Hostelite student' : 'Non-hostelite'}</p>
                        </div>
                        <div className="bg-amber-50 rounded-2xl p-4">
                            <div className="flex items-center gap-1.5 text-xs text-amber-700 mb-1"><FaBullhorn /> Announcements</div>
                            <p className="font-bold text-gray-800">{announcements.length}</p>
                            <p className="text-xs text-gray-500">posted for your floor</p>
                        </div>
                    </div>
                )}

                <div className="grid lg:grid-cols-2 gap-6">
                    <div className="bg-white border rounded-2xl overflow-hidden">
                        <div className="px-5 py-3 border-b bg-gray-50 flex items-center gap-2 text-sm font-bold text-gray-800">
                            <FaCalendarAlt className="text-cyan-500" /> Apply for Leave / Outpass
                        </div>
                        <form onSubmit={apply} className="p-5 space-y-3">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-500 mb-1">Type</label>
                                    <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm">
                                        <option>Leave</option>
                                        <option>Outpass</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-500 mb-1">Contact Number</label>
                                    <input value={form.contactNumber} onChange={e => setForm({ ...form, contactNumber: e.target.value })} placeholder="Parent/phone" className="w-full border rounded-lg px-3 py-2 text-sm" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-500 mb-1">From</label>
                                    <input type="date" value={form.fromDate} onChange={e => setForm({ ...form, fromDate: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-500 mb-1">To</label>
                                    <input type="date" value={form.toDate} onChange={e => setForm({ ...form, toDate: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 mb-1">Reason</label>
                                <textarea value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} rows={2} placeholder="Reason for leave…" className="w-full border rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 mb-1">Destination (optional)</label>
                                <input value={form.destination} onChange={e => setForm({ ...form, destination: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <button type="submit" disabled={submitting} className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-white bg-cyan-600 hover:bg-cyan-700 rounded-lg">
                                <FaPaperPlane /> {submitting ? 'Submitting…' : 'Submit to Hostel Warden'}
                            </button>
                        </form>
                    </div>

                    <div className="bg-white border rounded-2xl overflow-hidden">
                        <div className="px-5 py-3 border-b bg-gray-50 flex items-center gap-2 text-sm font-bold text-gray-800">
                            <FaClock className="text-cyan-500" /> My Requests ({leaves.length})
                        </div>
                        {leaves.length === 0 ? (
                            <p className="p-8 text-center text-sm text-gray-400">No leave/outpass requests yet.</p>
                        ) : (
                            <div className="overflow-y-auto max-h-96 divide-y">
                                {leaves.map(l => (
                                    <div key={l._id} className="px-5 py-4">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusColor[l.status] || 'bg-gray-100'}`}>{l.status}</span>
                                                <span className="text-xs text-gray-400 uppercase">{l.type}</span>
                                            </div>
                                            {l.status === 'Pending' && (
                                                <button onClick={() => cancel(l._id)} className="flex items-center gap-1 text-xs text-rose-500 hover:underline"><FaTrashAlt /> Cancel</button>
                                            )}
                                        </div>
                                        <p className="text-sm font-semibold text-gray-800 mt-2">
                                            {new Date(l.fromDate).toLocaleDateString('en-IN')} → {new Date(l.toDate).toLocaleDateString('en-IN')}
                                        </p>
                                        <p className="text-xs text-gray-500 mt-0.5">{l.reason}{l.destination && ` · ${l.destination}`}</p>
                                        {l.status !== 'Pending' && (
                                            <p className="text-xs mt-1">
                                                {l.status === 'Approved' && <span className="text-emerald-600">Granted{l.decidedBy?.name ? ` by ${l.decidedBy.name}` : ''}</span>}
                                                {l.status === 'Rejected' && <span className="text-rose-600">Declined{l.decisionNote ? ` — ${l.decisionNote}` : ''}</span>}
                                                {l.status === 'Completed' && <span className="text-sky-600">Returned on {new Date(l.completedAt).toLocaleDateString('en-IN')}</span>}
                                                {l.status === 'Cancelled' && <span className="text-gray-500">Cancelled by you</span>}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="grid lg:grid-cols-2 gap-6">
                    <div className="bg-white border rounded-2xl overflow-hidden">
                        <div className="px-5 py-3 border-b bg-gray-50 flex items-center gap-2 text-sm font-bold text-gray-800">
                            <FaUtensils className="text-cyan-500" /> Mess Menu
                        </div>
                        <div className="overflow-y-auto max-h-96">
                            {!mess || mess.menus.length === 0 ? (
                                <p className="p-8 text-center text-sm text-gray-400">No published mess menu yet.</p>
                            ) : (
                                Object.entries(groupedMenu).map(([day, items]) => (
                                    <div key={day} className="px-5 py-3 border-b">
                                        <p className="text-xs font-bold text-gray-500 uppercase mb-1">{day}</p>
                                        <div className="grid grid-cols-4 gap-2 text-xs">
                                            {['Breakfast', 'Lunch', 'Snacks', 'Dinner'].map(meal => {
                                                const m = items.find(i => i.meal === meal);
                                                return (
                                                    <div key={meal} className="bg-gray-50 rounded-lg p-2 min-h-12">
                                                        <p className="font-semibold text-gray-400">{meal}</p>
                                                        <p className="text-gray-700 mt-0.5">{m?.items?.join(', ') || '—'}</p>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    <div className="bg-white border rounded-2xl overflow-hidden">
                        <div className="px-5 py-3 border-b bg-gray-50 flex items-center gap-2 text-sm font-bold text-gray-800">
                            <FaBullhorn className="text-cyan-500" /> Floor Announcements
                        </div>
                        {announcements.length === 0 ? (
                            <p className="p-8 text-center text-sm text-gray-400">No announcements for your floor.</p>
                        ) : (
                            <div className="overflow-y-auto max-h-96 divide-y">
                                {announcements.map(a => (
                                    <div key={a._id} className="px-5 py-4">
                                        <div className="flex items-start justify-between">
                                            <h3 className="text-sm font-bold text-gray-800">{a.title}</h3>
                                            <span className="text-[10px] text-gray-400">{new Date(a.createdAt).toLocaleDateString('en-IN')}</span>
                                        </div>
                                        <p className="text-sm text-gray-600 mt-1">{a.message}</p>
                                        {a.createdBy?.name && <p className="text-xs text-gray-400 mt-1">— {a.createdBy.name}</p>}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
</div>
        </div>
    );
};

export default StudentHostel;