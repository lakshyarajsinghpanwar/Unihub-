import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaCalendarAlt, FaSync, FaPlus, FaEdit, FaTrash, FaTimes, FaVideo, FaMapMarkerAlt,
    FaCheckCircle, FaBan, FaUsers
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const STATUS_STYLES = {
    Scheduled: 'bg-sky-50 text-sky-700 border-sky-200',
    Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
    Rescheduled: 'bg-amber-50 text-amber-700 border-amber-200'
};

const MeetingSchedule = () => {
    const [meetings, setMeetings] = useState([]);
    const [staffList, setStaffList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({
        title: '', agenda: '', scheduledDate: '', startTime: '', endTime: '',
        venue: '', meetingLink: '', attendees: []
    });
    const [minutesForm, setMinutesForm] = useState({ minutes: '', followUp: '' });
    const [saving, setSaving] = useState(false);
    const [statusTarget, setStatusTarget] = useState(null);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchMeetings = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (status) params.set('status', status);
            const res = await axios.get(`${API}/api/admin-officer/meetings?${params.toString()}`, config);
            setMeetings(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to load meetings');
            setMeetings([]);
        } finally {
            setLoading(false);
        }
    }, [status]);

    useEffect(() => { fetchMeetings(); }, [fetchMeetings]);

    const loadStaffForForm = async () => {
        try {
            const res = await axios.get(`${API}/api/admin-officer/staff`, config);
            setStaffList(Array.isArray(res.data) ? res.data : []);
        } catch {
            setStaffList([]);
        }
    };

    const openCreate = async () => {
        setEditing(null);
        setForm({ title: '', agenda: '', scheduledDate: '', startTime: '', endTime: '', venue: '', meetingLink: '', attendees: [] });
        await loadStaffForForm();
        setFormOpen(true);
    };

    const openEdit = async (m) => {
        setEditing(m);
        setForm({
            title: m.title || '',
            agenda: m.agenda || '',
            scheduledDate: m.scheduledDate ? m.scheduledDate.slice(0, 10) : '',
            startTime: m.startTime || '',
            endTime: m.endTime || '',
            venue: m.venue || '',
            meetingLink: m.meetingLink || '',
            attendees: (m.attendees || []).map(a => a._id)
        });
        if (staffList.length === 0) await loadStaffForForm();
        setFormOpen(true);
    };

    const toggleAttendee = (id) => {
        setForm(prev => ({
            ...prev,
            attendees: prev.attendees.includes(id)
                ? prev.attendees.filter(a => a !== id)
                : [...prev.attendees, id]
        }));
    };

    const submit = async (e) => {
        e.preventDefault();
        if (!form.title.trim() || !form.scheduledDate) {
            toast.error('Meeting title and date are required');
            return;
        }
        setSaving(true);
        try {
            if (editing) {
                await axios.put(`${API}/api/admin-officer/meetings/${editing._id}`, { ...form, scheduledDate: new Date(`${form.scheduledDate}T${form.startTime || '09:00'}`) }, config);
                toast.success('Meeting updated');
            } else {
                await axios.post(`${API}/api/admin-officer/meetings`, { ...form, scheduledDate: new Date(`${form.scheduledDate}T${form.startTime || '09:00'}`) }, config);
                toast.success('Meeting scheduled');
            }
            setFormOpen(false);
            fetchMeetings();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Save failed');
        } finally {
            setSaving(false);
        }
    };

    const applyStatus = async (m, newStatus) => {
        try {
            await axios.patch(`${API}/api/admin-officer/meetings/${m._id}/status`, { status: newStatus }, config);
            toast.success(`Meeting ${newStatus.toLowerCase()}`);
            fetchMeetings();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
    };

    const openStatusModal = (m) => {
        setStatusTarget(m);
        setMinutesForm({ minutes: m.minutes || '', followUp: m.followUp || '' });
    };

    const submitStatus = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await axios.patch(`${API}/api/admin-officer/meetings/${statusTarget._id}/status`, { status: 'Completed', minutes: minutesForm.minutes, followUp: minutesForm.followUp }, config);
            toast.success('Meeting marked as completed');
            setStatusTarget(null);
            fetchMeetings();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        } finally {
            setSaving(false);
        }
    };

    const remove = async (m) => {
        if (!window.confirm(`Delete meeting "${m.title}"?`)) return;
        try {
            await axios.delete(`${API}/api/admin-officer/meetings/${m._id}`, config);
            toast.success('Meeting deleted');
            fetchMeetings();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        }
    };

    return (
        <div className="p-6 space-y-6">
            <div className="bg-gradient-to-r from-cyan-600 via-teal-600 to-emerald-700 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-cyan-200">Administrative Officer</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Meeting Schedule</h1>
                        <p className="text-cyan-100 text-sm mt-1">Schedule staff meetings, set agendas, invite attendees, and record minutes.</p>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={fetchMeetings} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl text-sm font-bold transition-all">
                            <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                        </button>
                        <button onClick={openCreate} className="flex items-center gap-2 px-5 py-3 bg-white text-teal-700 hover:bg-teal-50 rounded-2xl text-sm font-bold transition-all shadow">
                            <FaPlus /> Schedule Meeting
                        </button>
                    </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <Stat label="Total Meetings" value={meetings.length} />
                    <Stat label="Upcoming" value={meetings.filter(m => m.status === 'Scheduled' && new Date(m.scheduledDate) >= new Date()).length} />
                    <Stat label="Scheduled" value={meetings.filter(m => m.status === 'Scheduled').length} />
                    <Stat label="Completed" value={meetings.filter(m => m.status === 'Completed').length} />
                </div>
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700">
                    <option value="">All Status</option>
                    <option>Scheduled</option><option>Completed</option><option>Cancelled</option><option>Rescheduled</option>
                </select>
            </div>

            {loading ? (
                <div className="flex justify-center items-center py-20">
                    <div className="animate-spin rounded-full h-10 w-10 border-4 border-teal-600 border-t-transparent"></div>
                </div>
            ) : meetings.length === 0 ? (
                <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm">
                    <div className="w-16 h-16 bg-teal-50 text-teal-600 rounded-full flex items-center justify-center mx-auto mb-4"><FaCalendarAlt size={28} /></div>
                    <h3 className="text-lg font-black text-gray-800">No Meetings Scheduled</h3>
                    <p className="text-gray-500 text-sm mt-1">Schedule a meeting to coordinate staff and committees.</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {meetings.map(m => (
                        <div key={m._id} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-all">
                            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                                <div className="flex items-start gap-4">
                                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-600 to-teal-500 text-white flex items-center justify-center shrink-0">
                                        <FaCalendarAlt />
                                    </div>
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="font-black text-gray-900">{m.title}</h3>
                                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${STATUS_STYLES[m.status] || STATUS_STYLES.Scheduled}`}>{m.status}</span>
                                        </div>
                                        <p className="text-xs font-semibold text-gray-400 mt-1">
                                            {new Date(m.scheduledDate).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                            {m.startTime ? ` • ${m.startTime}` : ''}{m.endTime ? `—${m.endTime}` : ''}
                                        </p>
                                        {m.agenda && <p className="text-sm text-gray-700 mt-2 leading-relaxed line-clamp-2">{m.agenda}</p>}
                                        <div className="flex flex-wrap gap-4 mt-3 text-xs font-medium text-gray-500">
                                            {m.venue && <span className="flex items-center gap-1.5"><FaMapMarkerAlt className="text-teal-600" /> {m.venue}</span>}
                                            {m.meetingLink && <a href={m.meetingLink} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-teal-700 font-bold hover:underline"><FaVideo /> Join Link</a>}
                                            <span className="flex items-center gap-1.5"><FaUsers className="text-teal-600" /> {m.attendees?.length || 0} attendees</span>
                                        </div>
                                        {m.attendees?.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 mt-2">
                                                {m.attendees.slice(0, 6).map(a => (
                                                    <span key={a._id} className="px-2 py-0.5 bg-gray-100 rounded-full text-[10px] font-bold text-gray-600">{a.name}</span>
                                                ))}
                                                {m.attendees.length > 6 && <span className="px-2 py-0.5 bg-gray-100 rounded-full text-[10px] font-bold text-gray-500">+{m.attendees.length - 6} more</span>}
                                            </div>
                                        )}
                                        {m.status === 'Completed' && (m.minutes || m.followUp) && (
                                            <div className="mt-3 bg-emerald-50 border border-emerald-100 rounded-xl p-3 text-xs">
                                                {m.minutes && <p className="font-semibold text-emerald-900"><span className="font-black">Minutes:</span> {m.minutes}</p>}
                                                {m.followUp && <p className="font-semibold text-emerald-900 mt-1"><span className="font-black">Follow-up:</span> {m.followUp}</p>}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 md:flex-col md:items-end shrink-0">
                                    {m.status === 'Scheduled' && (
                                        <>
                                            <button onClick={() => applyStatus(m, 'Cancelled')} className="flex items-center gap-1.5 px-3 py-2 bg-gray-100 hover:bg-rose-50 text-gray-600 hover:text-rose-700 rounded-xl text-xs font-black transition-all">
                                                <FaBan size={11} /> Cancel
                                            </button>
                                            <button onClick={() => openStatusModal(m)} className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all">
                                                <FaCheckCircle size={11} /> Complete
                                            </button>
                                        </>
                                    )}
                                    <div className="flex gap-2">
                                        <button onClick={() => openEdit(m)} className="p-2 bg-gray-50 hover:bg-teal-50 text-gray-600 hover:text-teal-700 rounded-lg transition-all"><FaEdit size={12} /></button>
                                        <button onClick={() => remove(m)} className="p-2 bg-gray-50 hover:bg-rose-50 text-gray-500 hover:text-rose-600 rounded-lg transition-all"><FaTrash size={12} /></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {formOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="p-6 bg-gradient-to-r from-cyan-600 to-teal-700 text-white flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-white/10 rounded-2xl"><FaCalendarAlt className="text-xl" /></div>
                                <div>
                                    <h3 className="text-lg font-black">{editing ? 'Edit Meeting' : 'Schedule Meeting'}</h3>
                                    <p className="text-xs text-cyan-100">Invite attendees and set agenda details</p>
                                </div>
                            </div>
                            <button onClick={() => setFormOpen(false)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl"><FaTimes size={16} /></button>
                        </div>
                        <form onSubmit={submit} className="p-6 overflow-y-auto space-y-4">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Meeting Title *</label>
                                <input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-teal-400 outline-none" placeholder="e.g. Monthly Administrative Council Meeting" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Agenda</label>
                                <textarea value={form.agenda} onChange={(e) => setForm({ ...form, agenda: e.target.value })} rows={3} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-teal-400 outline-none" placeholder="Points to be discussed..." />
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Date *</label>
                                    <input type="date" value={form.scheduledDate} onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })} className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-teal-400 outline-none" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Start</label>
                                    <input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-teal-400 outline-none" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">End</label>
                                    <input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-teal-400 outline-none" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Venue</label>
                                    <input type="text" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-teal-400 outline-none" placeholder="e.g. Council Room" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Video Meeting Link (optional)</label>
                                <input type="url" value={form.meetingLink} onChange={(e) => setForm({ ...form, meetingLink: e.target.value })} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-teal-400 outline-none" placeholder="https://meet.example.com/..." />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-2">Attendees</label>
                                {staffList.length === 0 ? (
                                    <p className="text-xs text-gray-400">No staff records available.</p>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 max-h-48 overflow-y-auto gap-1.5 bg-gray-50 border border-gray-100 rounded-2xl p-3">
                                        {staffList.map(s => (
                                            <label key={s._id} className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl cursor-pointer hover:bg-white transition-all">
                                                <input
                                                    type="checkbox"
                                                    checked={form.attendees.includes(s._id)}
                                                    onChange={() => toggleAttendee(s._id)}
                                                    className="accent-teal-600"
                                                />
                                                <span className="text-xs font-bold text-gray-700">{s.name}</span>
                                                <span className="ml-auto text-[10px] font-semibold text-gray-400">{s.staffPosition || s.facultyPosition}</span>
                                            </label>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button type="button" onClick={() => setFormOpen(false)} className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold">Cancel</button>
                                <button type="submit" disabled={saving} className="px-6 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-black shadow-md">
                                    {saving ? 'Saving...' : editing ? 'Save Changes' : 'Schedule Meeting'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {statusTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="p-6 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-white/10 rounded-2xl"><FaCheckCircle className="text-xl" /></div>
                                <div>
                                    <h3 className="text-lg font-black">Complete Meeting</h3>
                                    <p className="text-xs text-emerald-100">{statusTarget.title}</p>
                                </div>
                            </div>
                            <button onClick={() => setStatusTarget(null)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl"><FaTimes size={16} /></button>
                        </div>
                        <form onSubmit={submitStatus} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Meeting Minutes</label>
                                <textarea value={minutesForm.minutes} onChange={(e) => setMinutesForm({ ...minutesForm, minutes: e.target.value })} rows={4} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-emerald-400 outline-none" placeholder="Summary of what was discussed and decided..." />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Follow-up Action</label>
                                <textarea value={minutesForm.followUp} onChange={(e) => setMinutesForm({ ...minutesForm, followUp: e.target.value })} rows={2} className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:border-emerald-400 outline-none" placeholder="Assigned tasks / next steps..." />
                            </div>
                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button type="button" onClick={() => setStatusTarget(null)} className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold">Cancel</button>
                                <button type="submit" disabled={saving} className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-md">
                                    {saving ? 'Saving...' : 'Mark Completed'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

const Stat = ({ label, value }) => (
    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-cyan-100">{label}</p>
        <p className="text-2xl font-black mt-0.5">{value}</p>
    </div>
);

export default MeetingSchedule;