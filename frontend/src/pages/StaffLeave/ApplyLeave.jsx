import { useState } from 'react';
import API_BASE_URL from '../../config/api.js';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaPlaneDeparture, FaCalendarAlt, FaAlignLeft, FaPaperclip, FaArrowRight, FaClock
} from 'react-icons/fa';

const API = `${API_BASE_URL}`;
const LEAVE_TYPES = ['Casual', 'Medical', 'Earned', 'Emergency', 'Other'];

const ApplyLeave = () => {
    const navigate = useNavigate();
    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const [form, setForm] = useState({
        leaveType: 'Casual',
        startDate: '',
        endDate: '',
        reason: '',
        document: null
    });
    const [submitting, setSubmitting] = useState(false);

    const today = new Date().toISOString().split('T')[0];
    const days = form.startDate && form.endDate
        ? Math.round((new Date(form.endDate) - new Date(form.startDate)) / (1000 * 60 * 60 * 24)) + 1
        : 0;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.startDate || !form.endDate) {
            toast.error('Please select both start and end dates');
            return;
        }
        if (new Date(form.endDate) < new Date(form.startDate)) {
            toast.error('End date must be on or after the start date');
            return;
        }
        if (!form.reason.trim()) {
            toast.error('A reason is required');
            return;
        }
        setSubmitting(true);
        try {
            const fd = new FormData();
            fd.append('leaveType', form.leaveType);
            fd.append('startDate', form.startDate);
            fd.append('endDate', form.endDate);
            fd.append('reason', form.reason);
            if (form.document) fd.append('document', form.document);
            const res = await axios.post(`${API}/api/leave`, fd, config);
            toast.success('Leave application submitted');
            navigate('/my-leave');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to submit leave application');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="p-6 space-y-6 max-w-3xl">
            <div className="bg-gradient-to-r from-sky-700 via-blue-700 to-indigo-800 rounded-3xl p-8 text-white shadow-xl">
                <span className="text-xs font-black uppercase tracking-widest text-sky-200">Staff Self Service</span>
                <h1 className="text-3xl font-black tracking-tight mt-1">Apply for Leave</h1>
                <p className="text-sky-100 text-sm mt-1">Apply for leave below. The Administrative Officer will be notified and will review your application.</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <div className="bg-white/10 rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-sky-100">Leave Type</p>
                        <p className="text-2xl font-black mt-0.5">{form.leaveType}</p>
                    </div>
                    <div className="bg-white/10 rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-sky-100">Start Date</p>
                        <p className="text-lg font-black mt-0.5">{form.startDate || '—'}</p>
                    </div>
                    <div className="bg-white/10 rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-sky-100">End Date</p>
                        <p className="text-lg font-black mt-0.5">{form.endDate || '—'}</p>
                    </div>
                    <div className="bg-white/10 rounded-2xl p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-sky-100">Days</p>
                        <p className="text-2xl font-black mt-0.5">{days > 0 ? `${days} day${days > 1 ? 's' : ''}` : '—'}</p>
                    </div>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 space-y-5">
                <div>
                    <label className="flex items-center gap-2 text-xs font-bold uppercase text-gray-500 mb-2">
                        <FaPlaneDeparture className="text-blue-600" /> Leave Type
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        {LEAVE_TYPES.map(t => (
                            <button
                                key={t}
                                type="button"
                                onClick={() => setForm({ ...form, leaveType: t })}
                                className={`py-3 rounded-2xl text-xs font-black border-2 transition-all ${form.leaveType === t ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-500 hover:border-blue-300'}`}
                            >
                                {t}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="flex items-center gap-2 text-xs font-bold uppercase text-gray-500 mb-2">
                            <FaCalendarAlt className="text-blue-600" /> Start Date
                        </label>
                        <input
                            type="date"
                            min={today}
                            value={form.startDate}
                            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                            className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-blue-500 outline-none"
                        />
                    </div>
                    <div>
                        <label className="flex items-center gap-2 text-xs font-bold uppercase text-gray-500 mb-2">
                            <FaCalendarAlt className="text-blue-600" /> End Date
                        </label>
                        <input
                            type="date"
                            min={form.startDate || today}
                            value={form.endDate}
                            onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                            className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-blue-500 outline-none"
                        />
                    </div>
                </div>

                <div>
                    <label className="flex items-center gap-2 text-xs font-bold uppercase text-gray-500 mb-2">
                        <FaAlignLeft className="text-blue-600" /> Reason *
                    </label>
                    <textarea
                        rows={3}
                        value={form.reason}
                        onChange={(e) => setForm({ ...form, reason: e.target.value })}
                        placeholder="Please explain the reason for this leave request"
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-blue-500 outline-none"
                    />
                </div>

                <div>
                    <label className="flex items-center gap-2 text-xs font-bold uppercase text-gray-500 mb-2">
                        <FaPaperclip className="text-blue-600" /> Supporting Document (optional)
                    </label>
                    <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg"
                        onChange={(e) => setForm({ ...form, document: e.target.files[0] || null })}
                        className="block w-full text-sm text-gray-500 file:mr-4 file:py-2.5 file:px-5 file:rounded-xl file:border-0 file:text-xs file:font-black file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                    />
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-gray-100">
                    <Link to="/my-leave" className="flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-blue-600 transition-all">
                        <FaClock /> View my applications
                    </Link>
                    <button
                        type="submit"
                        disabled={submitting}
                        className="flex items-center gap-2 px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-sm font-black shadow-lg shadow-blue-600/20 transition-all active:scale-95 disabled:opacity-50"
                    >
                        {submitting ? 'Submitting...' : 'Submit Application'} <FaArrowRight size={12} />
                    </button>
                </div>
            </form>
        </div>
    );
};

export default ApplyLeave;