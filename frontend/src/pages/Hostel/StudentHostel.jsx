import React, { useEffect, useState } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBed, FaDoorOpen, FaUtensils, FaBullhorn, FaCalendarAlt, FaPlaneDeparture,
    FaPaperPlane, FaTrashAlt, FaClock, FaUserCheck, FaPhoneAlt, FaMapMarkerAlt, FaInfoCircle
} from 'react-icons/fa';

const API = `${API_BASE_URL}/api/student/hostel`;

const statusColor = {
    'Pending': 'bg-amber-50 text-amber-700 border-amber-200',
    'Approved': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Rejected': 'bg-rose-50 text-rose-700 border-rose-200',
    'Cancelled': 'bg-slate-100 text-slate-600 border-slate-200',
    'Completed': 'bg-indigo-50 text-indigo-700 border-indigo-200',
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

    const todayStr = new Date().toISOString().split('T')[0];
    const [selectedLeave, setSelectedLeave] = useState(null);
    const [selectedNotice, setSelectedNotice] = useState(null);

    const isDateRangeInvalid = Boolean(form.fromDate && form.toDate && form.toDate < form.fromDate);
    const isFromDatePast = Boolean(form.fromDate && form.fromDate < todayStr);

    const apply = async (ev) => {
        ev.preventDefault();
        if (!form.fromDate || !form.toDate || !form.reason) return toast.error('Start date, end date and reason are required');
        if (isDateRangeInvalid) return toast.error('Return date cannot be earlier than departure date');
        if (isFromDatePast) return toast.error('Departure date cannot be in the past');
        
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
            if (selectedLeave?._id === id) {
                setSelectedLeave(prev => prev ? { ...prev, status: 'Cancelled' } : null);
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Cancel failed');
        }
    };

    if (loading) return (
        <div className="p-12 max-w-4xl mx-auto text-center space-y-3">
            <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-semibold text-slate-500">Loading student residency information...</p>
        </div>
    );

    if (denied && !overview) return (
        <div className="p-6 md:p-12">
            <div className="bg-white border border-slate-200/80 rounded-2xl p-10 text-center max-w-lg mx-auto shadow-sm">
                <div className="p-4 bg-indigo-50 text-indigo-600 rounded-2xl inline-block mb-4 shadow-inner">
                    <FaBed size={36} />
                </div>
                <h2 className="text-xl font-black text-slate-900">Hostel Facility Not Assigned</h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-2">{denied}</p>
                <p className="text-[11px] text-slate-400 mt-2">
                    If you have been admitted as a hostelite, please reach out to the Chief Warden Office for bed allocation.
                </p>
            </div>
        </div>
    );

    const DAYS_ORDER = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    const groupedMenu = (mess?.menus || []).reduce((acc, m) => {
        const d = dayName(m.dayOfWeek);
        if (!acc[d]) acc[d] = [];
        acc[d].push(m);
        return acc;
    }, {});

    const todayDayName = dayName(new Date().getDay());
    const todayItems = groupedMenu[todayDayName] || [];

    return (
        <div className="p-4 sm:p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 flex items-center gap-2.5">
                    <span className="p-2.5 bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-xl shadow-md shadow-indigo-100">
                        <FaBed size={20} />
                    </span>
                    Hostel & Residential Portal
                </h1>
                <p className="text-slate-500 mt-1 text-xs sm:text-sm font-medium">
                    Room allocation, weekly mess schedule, floor bulletins, and outpass applications ({overview?.allocation?.hostelName || 'Hostel'}).
                </p>
            </div>

            {/* Compact Summary Cards */}
            {overview && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-gradient-to-br from-blue-50/70 to-indigo-50/50 rounded-2xl p-3.5 sm:p-4 border border-indigo-100 shadow-xs">
                        <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-indigo-700 uppercase tracking-wider mb-1">
                            <FaBed size={11} /> Hostel
                        </div>
                        <p className="font-black text-slate-900 text-sm sm:text-base truncate">{overview.allocation.hostelName}</p>
                        <p className="text-[11px] text-indigo-600 mt-0.5 font-medium">{overview.hostel?.code} · {overview.hostel?.gender}</p>
                    </div>
                    <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 shadow-xs">
                        <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                            <FaDoorOpen size={11} className="text-indigo-500" /> Room & Bed
                        </div>
                        <p className="font-black text-slate-900 text-sm sm:text-base">
                            Room {overview.allocation.roomNumber} · Bed {overview.allocation.bedNumber}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 font-medium">
                            {overview.allocation.blockName} · Floor {overview.allocation.floorNumber}
                        </p>
                    </div>
                    <div className="bg-gradient-to-br from-emerald-50/70 to-teal-50/50 rounded-2xl p-3.5 sm:p-4 border border-emerald-100 shadow-xs">
                        <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-emerald-700 uppercase tracking-wider mb-1">
                            <FaUserCheck size={11} /> Status
                        </div>
                        <p className="font-black text-emerald-950 text-sm sm:text-base">{overview.membership?.hostelStatus || 'Checked In'}</p>
                        <p className="text-[11px] text-emerald-700 mt-0.5 font-medium">
                            {overview.membership?.isHostelite ? 'Enrolled Hostelite' : 'Day Scholar'}
                        </p>
                    </div>
                    <div className="bg-gradient-to-br from-amber-50/70 to-yellow-50/50 rounded-2xl p-3.5 sm:p-4 border border-amber-100 shadow-xs">
                        <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-amber-700 uppercase tracking-wider mb-1">
                            <FaBullhorn size={11} /> Notices
                        </div>
                        <p className="font-black text-amber-950 text-sm sm:text-base">{announcements.length}</p>
                        <p className="text-[11px] text-amber-700 mt-0.5 font-medium">Active bulletins</p>
                    </div>
                </div>
            )}

            {/* Leave / Outpass Form & Request History */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Leave Form (6 cols on lg) */}
                <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-xs">
                    <div className="flex items-center gap-2 mb-1">
                        <span className="w-2 h-2 rounded-full bg-indigo-600" />
                        <h2 className="font-black text-slate-900 text-sm sm:text-base">Request Leave / Outpass</h2>
                    </div>
                    <p className="text-xs text-slate-500 mb-4 font-normal">
                        Submit departure permission to the Hostel Warden for gate verification.
                    </p>
                    
                    <form onSubmit={apply} className="space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                                    Permission Type *
                                </label>
                                <select
                                    value={form.type}
                                    onChange={e => setForm({ ...form, type: e.target.value })}
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition"
                                >
                                    <option value="Leave">Home Leave (Overnight)</option>
                                    <option value="Outpass">Day Outpass (Campus Exit)</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1">
                                    <FaPhoneAlt size={10} className="text-indigo-500" /> Emergency Phone
                                </label>
                                <input
                                    value={form.contactNumber}
                                    onChange={e => setForm({ ...form, contactNumber: e.target.value })}
                                    placeholder="Parent / Guardian contact"
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1">
                                    <FaCalendarAlt size={10} className="text-indigo-500" /> Departure Date *
                                </label>
                                <input
                                    type="date"
                                    required
                                    min={todayStr}
                                    value={form.fromDate}
                                    onChange={e => setForm({ ...form, fromDate: e.target.value })}
                                    className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition ${
                                        isFromDatePast ? 'border-rose-400 bg-rose-50/50' : 'border-slate-200'
                                    }`}
                                />
                                {isFromDatePast && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-1">Departure date cannot be in the past</p>
                                )}
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1">
                                    <FaCalendarAlt size={10} className="text-indigo-500" /> Expected Return *
                                </label>
                                <input
                                    type="date"
                                    required
                                    min={form.fromDate || todayStr}
                                    value={form.toDate}
                                    onChange={e => setForm({ ...form, toDate: e.target.value })}
                                    className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition ${
                                        isDateRangeInvalid ? 'border-rose-400 bg-rose-50/50' : 'border-slate-200'
                                    }`}
                                />
                                {isDateRangeInvalid && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-1">Return date cannot be earlier than departure</p>
                                )}
                            </div>
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                                Reason for Leave / Outpass *
                            </label>
                            <textarea
                                required
                                value={form.reason}
                                onChange={e => setForm({ ...form, reason: e.target.value })}
                                rows={2}
                                placeholder="Explain reason (e.g. visiting family, personal emergency, medical)..."
                                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition"
                            />
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1">
                                <FaMapMarkerAlt size={10} className="text-indigo-500" /> Destination City / Address (Optional)
                            </label>
                            <input
                                value={form.destination}
                                onChange={e => setForm({ ...form, destination: e.target.value })}
                                placeholder="e.g. Ahmedabad, Gujarat"
                                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition"
                            />
                        </div>

                        <div className="pt-1">
                            <button
                                type="submit"
                                disabled={submitting || isDateRangeInvalid || isFromDatePast}
                                className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 text-white rounded-xl font-bold text-xs shadow-xs hover:shadow-sm transition flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                            >
                                <FaPaperPlane size={11} />
                                <span>{submitting ? 'Transmitting…' : 'Submit to Warden for Authorization'}</span>
                            </button>
                        </div>
                    </form>
                </div>

                {/* Request History (6 cols on lg) */}
                <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
                    <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                        <div className="flex items-center gap-2 font-black text-slate-900 text-xs sm:text-sm">
                            <FaClock className="text-indigo-500" />
                            <span>My Outpass & Leave History</span>
                        </div>
                        <span className="text-[11px] px-2 py-0.5 rounded-full font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                            {leaves.length} Applications
                        </span>
                    </div>

                    {leaves.length === 0 ? (
                        <div className="p-8 text-center text-slate-400 space-y-2">
                            <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-300 flex items-center justify-center mx-auto">
                                <FaPlaneDeparture size={18} />
                            </div>
                            <p className="text-xs font-semibold text-slate-600">No leave or outpass requests logged</p>
                            <p className="text-[11px] text-slate-400">Applications submitted to the warden will appear here.</p>
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                            {leaves.map(l => (
                                <div key={l._id} className="p-3.5 sm:p-4 hover:bg-slate-50/50 transition-colors space-y-1.5">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusColor[l.status] || 'bg-slate-100'}`}>
                                                    {l.status}
                                                </span>
                                                <span className="text-xs font-black text-slate-800 uppercase tracking-wide">
                                                    {l.type}
                                                </span>
                                            </div>
                                            <p className="text-xs font-bold text-slate-900 mt-1">
                                                {new Date(l.fromDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} → {new Date(l.toDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => setSelectedLeave(l)}
                                                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg border border-indigo-100 transition cursor-pointer"
                                            >
                                                <FaInfoCircle size={10} /> View
                                            </button>
                                            {l.status === 'Pending' && (
                                                <button
                                                    type="button"
                                                    onClick={() => cancel(l._id)}
                                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg border border-rose-100 transition cursor-pointer"
                                                >
                                                    <FaTrashAlt size={9} /> Cancel
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    <p className="text-xs text-slate-600 leading-snug font-medium line-clamp-1">
                                        {l.reason} {l.destination && <span className="text-slate-400">· Dest: {l.destination}</span>}
                                    </p>

                                    {l.status !== 'Pending' && (
                                        <div className="text-[10px] pt-0.5">
                                            {l.status === 'Approved' && (
                                                <span className="text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                                                    Approved by {l.decidedBy?.name || 'Hostel Warden'}
                                                </span>
                                            )}
                                            {l.status === 'Rejected' && (
                                                <span className="text-rose-700 font-semibold bg-rose-50 px-2 py-0.5 rounded-md border border-rose-100">
                                                    Declined {l.decisionNote ? `— ${l.decisionNote}` : ''}
                                                </span>
                                            )}
                                            {l.status === 'Completed' && (
                                                <span className="text-indigo-700 font-semibold bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                                                    Returned on {new Date(l.completedAt).toLocaleDateString('en-IN')}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom Row: Weekly Mess Schedule Table & Floor Bulletins */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Redesigned Compact Weekly Mess Schedule (7 cols) */}
                <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
                    <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2 font-black text-slate-900 text-xs sm:text-sm">
                            <FaUtensils className="text-indigo-500" />
                            <span>Weekly Mess Schedule</span>
                        </div>
                        <span className="text-[11px] text-slate-500 font-semibold bg-white px-2.5 py-0.5 rounded-full border border-slate-200">
                            Today: <strong className="text-indigo-600">{todayDayName}</strong>
                        </span>
                    </div>

                    {/* Today's Quick Glance Banner */}
                    {todayItems.length > 0 && (
                        <div className="p-3.5 bg-gradient-to-r from-blue-50/60 to-indigo-50/40 border-b border-indigo-100">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-[10px] font-black uppercase tracking-widest text-indigo-800 flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-600"></span>
                                    Today's Meals Glance ({todayDayName})
                                </span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {['Breakfast', 'Lunch', 'Snacks', 'Dinner'].map(meal => {
                                    const m = todayItems.find(i => i.meal === meal);
                                    return (
                                        <div key={meal} className="bg-white p-2 rounded-xl border border-indigo-100 shadow-2xs">
                                            <span className="text-[9px] font-black uppercase tracking-wider text-indigo-600 block">{meal}</span>
                                            <p className="text-[11px] text-slate-700 font-medium line-clamp-2 leading-tight mt-0.5">
                                                {m?.items?.join(', ') || '—'}
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Compact Weekly Table */}
                    <div className="overflow-x-auto">
                        {!mess || mess.menus.length === 0 ? (
                            <div className="p-8 text-center text-xs font-semibold text-slate-400">
                                No published mess menu available for this period.
                            </div>
                        ) : (
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="border-b border-slate-100 bg-slate-50/50 text-[10px] font-black uppercase tracking-wider text-slate-500">
                                        <th className="py-2.5 px-3 w-28">Day</th>
                                        <th className="py-2.5 px-3">Breakfast</th>
                                        <th className="py-2.5 px-3">Lunch</th>
                                        <th className="py-2.5 px-3">Snacks</th>
                                        <th className="py-2.5 px-3">Dinner</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {DAYS_ORDER.map(day => {
                                        const items = groupedMenu[day] || [];
                                        const isToday = day === todayDayName;
                                        return (
                                            <tr 
                                                key={day} 
                                                className={`transition-colors ${
                                                    isToday 
                                                        ? 'bg-blue-50/50 font-semibold' 
                                                        : 'hover:bg-slate-50/60'
                                                }`}
                                            >
                                                <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                                                    <div className="flex items-center gap-1.5">
                                                        <span>{day}</span>
                                                        {isToday && (
                                                            <span className="text-[9px] font-black px-1.5 py-0.2 bg-blue-600 text-white rounded">
                                                                TODAY
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                {['Breakfast', 'Lunch', 'Snacks', 'Dinner'].map(meal => {
                                                    const m = items.find(i => i.meal === meal);
                                                    return (
                                                        <td key={meal} className="py-2.5 px-3 text-slate-700 text-[11px] leading-snug">
                                                            {m?.items?.length ? m.items.join(', ') : <span className="text-slate-300">—</span>}
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>

                {/* Floor Bulletins & Notices (5 cols) */}
                <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
                    <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                        <div className="flex items-center gap-2 font-black text-slate-900 text-xs sm:text-sm">
                            <FaBullhorn className="text-amber-500" />
                            <span>Floor Bulletins & Notices</span>
                        </div>
                        <span className="text-[11px] px-2 py-0.5 rounded-full font-bold bg-amber-50 text-amber-700 border border-amber-100">
                            {announcements.length} Notices
                        </span>
                    </div>

                    {announcements.length === 0 ? (
                        <div className="p-8 text-center text-xs font-semibold text-slate-400 space-y-1">
                            <p className="text-slate-600">No active announcements</p>
                            <p className="text-[11px] text-slate-400">Notices from your floor warden will appear here.</p>
                        </div>
                    ) : (
                        <div className="overflow-y-auto max-h-[460px] divide-y divide-slate-100">
                            {announcements.map(a => (
                                <div 
                                    key={a._id} 
                                    onClick={() => setSelectedNotice(a)}
                                    className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-1 cursor-pointer group"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <h3 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-1">
                                            {a.title}
                                        </h3>
                                        <span className="text-[10px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                                            {new Date(a.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-600 leading-relaxed font-normal line-clamp-2">{a.message}</p>
                                    <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium pt-1">
                                        <span>Posted by {a.createdBy?.name || 'Hostel Warden'}</span>
                                        <span className="text-indigo-600 font-semibold group-hover:underline">Read notice →</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Leave Details Modal */}
            {selectedLeave && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-100 space-y-4">
                        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                            <div>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusColor[selectedLeave.status] || 'bg-slate-100'}`}>
                                    {selectedLeave.status}
                                </span>
                                <h3 className="text-base font-bold text-slate-900 mt-1">{selectedLeave.type} Details</h3>
                            </div>
                            <button 
                                onClick={() => setSelectedLeave(null)}
                                className="text-slate-400 hover:text-slate-600 p-1 text-sm font-bold"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="space-y-2.5 text-xs">
                            <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase">Duration</span>
                                <p className="font-bold text-slate-900">
                                    {new Date(selectedLeave.fromDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} → {new Date(selectedLeave.toDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </p>
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase">Reason</span>
                                <p className="font-medium text-slate-800 mt-0.5">{selectedLeave.reason}</p>
                            </div>
                            {selectedLeave.destination && (
                                <div>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase">Destination</span>
                                    <p className="font-medium text-slate-800 mt-0.5">{selectedLeave.destination}</p>
                                </div>
                            )}
                            {selectedLeave.contactNumber && (
                                <div>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase">Emergency Contact</span>
                                    <p className="font-medium text-slate-800 mt-0.5">{selectedLeave.contactNumber}</p>
                                </div>
                            )}
                            {selectedLeave.decisionNote && (
                                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                                    <span className="text-[10px] font-bold text-slate-500 uppercase">Warden Remarks</span>
                                    <p className="font-medium text-slate-700 mt-0.5">{selectedLeave.decisionNote}</p>
                                </div>
                            )}
                        </div>
                        <div className="pt-2 flex justify-end">
                            <button
                                onClick={() => setSelectedLeave(null)}
                                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Notice Read Modal */}
            {selectedNotice && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl border border-slate-100 space-y-4">
                        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-100">
                                    Floor Bulletin
                                </span>
                                <h3 className="text-base font-bold text-slate-900 mt-1">{selectedNotice.title}</h3>
                            </div>
                            <button 
                                onClick={() => setSelectedNotice(null)}
                                className="text-slate-400 hover:text-slate-600 p-1 text-sm font-bold"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="space-y-3 text-xs">
                            <p className="text-slate-700 leading-relaxed whitespace-pre-wrap font-normal">{selectedNotice.message}</p>
                            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-medium">
                                <span>Posted by {selectedNotice.createdBy?.name || 'Hostel Warden'}</span>
                                <span>{new Date(selectedNotice.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                            </div>
                        </div>
                        <div className="pt-2 flex justify-end">
                            <button
                                onClick={() => setSelectedNotice(null)}
                                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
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

export default StudentHostel;