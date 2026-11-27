import { useState, useEffect, useCallback, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaCalendarAlt, FaSync, FaPlus, FaEdit, FaTrash, FaEye, FaVideo,
    FaMapMarkerAlt, FaCheckCircle, FaBan, FaUsers, FaSearch, FaClock,
    FaBuilding, FaCheck, FaTimes, FaExternalLinkAlt, FaInfoCircle
} from 'react-icons/fa';

import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';
import AdminModal from '../../components/Admin/AdminModal';

const API = `${API_BASE_URL}`;

const STATUS_STYLES = {
    Scheduled: 'bg-blue-50 text-blue-700 border-blue-200/80',
    Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    Cancelled: 'bg-rose-50 text-rose-700 border-rose-200/80',
    Rescheduled: 'bg-amber-50 text-amber-700 border-amber-200/80'
};

const MeetingSchedule = () => {
    const [meetings, setMeetings] = useState([]);
    const [staffList, setStaffList] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [periodFilter, setPeriodFilter] = useState('');

    // Modals
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [viewing, setViewing] = useState(null);
    const [statusTarget, setStatusTarget] = useState(null);

    // Form states
    const [form, setForm] = useState({
        title: '',
        agenda: '',
        scheduledDate: '',
        startTime: '',
        endTime: '',
        venue: '',
        meetingLink: '',
        attendees: []
    });
    const [attendeeSearch, setAttendeeSearch] = useState('');
    const [minutesForm, setMinutesForm] = useState({ minutes: '', followUp: '' });
    const [saving, setSaving] = useState(false);

    const getAuthConfig = useCallback(() => {
        const token = localStorage.getItem('token');
        return { headers: { Authorization: `Bearer ${token}` } };
    }, []);

    const fetchMeetings = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (statusFilter) params.set('status', statusFilter);
            const res = await axios.get(`${API}/api/admin-officer/meetings?${params.toString()}`, getAuthConfig());
            setMeetings(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to load meetings');
            setMeetings([]);
        } finally {
            setLoading(false);
        }
    }, [statusFilter, getAuthConfig]);

    useEffect(() => {
        fetchMeetings();
    }, [fetchMeetings]);

    const loadStaffForForm = async () => {
        try {
            const res = await axios.get(`${API}/api/admin-officer/staff`, getAuthConfig());
            setStaffList(Array.isArray(res.data) ? res.data : []);
        } catch {
            setStaffList([]);
        }
    };

    const openCreate = async () => {
        setEditing(null);
        setForm({
            title: '',
            agenda: '',
            scheduledDate: '',
            startTime: '10:00',
            endTime: '11:00',
            venue: '',
            meetingLink: '',
            attendees: []
        });
        setAttendeeSearch('');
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
            attendees: (m.attendees || []).map(a => a._id || a)
        });
        setAttendeeSearch('');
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
            const payload = {
                ...form,
                scheduledDate: new Date(`${form.scheduledDate}T${form.startTime || '09:00'}`)
            };

            if (editing) {
                await axios.put(`${API}/api/admin-officer/meetings/${editing._id}`, payload, getAuthConfig());
                toast.success('Meeting updated');
            } else {
                await axios.post(`${API}/api/admin-officer/meetings`, payload, getAuthConfig());
                toast.success('Meeting scheduled successfully');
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
        if (newStatus === 'Cancelled' && !window.confirm(`Cancel meeting "${m.title}"?`)) {
            return;
        }
        try {
            await axios.patch(`${API}/api/admin-officer/meetings/${m._id}/status`, { status: newStatus }, getAuthConfig());
            toast.success(`Meeting marked as ${newStatus.toLowerCase()}`);
            fetchMeetings();
            if (viewing && viewing._id === m._id) {
                setViewing(prev => prev ? { ...prev, status: newStatus } : null);
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Status update failed');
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
            await axios.patch(`${API}/api/admin-officer/meetings/${statusTarget._id}/status`, {
                status: 'Completed',
                minutes: minutesForm.minutes,
                followUp: minutesForm.followUp
            }, getAuthConfig());
            toast.success('Meeting recorded as completed');
            setStatusTarget(null);
            fetchMeetings();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        } finally {
            setSaving(false);
        }
    };

    const remove = async (m) => {
        if (!window.confirm(`Delete meeting "${m.title}"? This cannot be undone.`)) return;
        try {
            await axios.delete(`${API}/api/admin-officer/meetings/${m._id}`, getAuthConfig());
            toast.success('Meeting deleted');
            if (viewing && viewing._id === m._id) setViewing(null);
            fetchMeetings();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        }
    };

    // Client-side search and period filters
    const filteredMeetings = useMemo(() => {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

        return meetings.filter(m => {
            const mDate = new Date(m.scheduledDate);

            if (periodFilter === 'upcoming') {
                if (mDate < now && m.status !== 'Scheduled') return false;
            } else if (periodFilter === 'past') {
                if (mDate >= now) return false;
            } else if (periodFilter === 'today') {
                if (mDate < startOfToday || mDate > endOfToday) return false;
            }

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const matchTitle = (m.title || '').toLowerCase().includes(q);
                const matchVenue = (m.venue || '').toLowerCase().includes(q);
                const matchAgenda = (m.agenda || '').toLowerCase().includes(q);
                const matchAttendees = (m.attendees || []).some(a => (a.name || '').toLowerCase().includes(q));
                if (!matchTitle && !matchVenue && !matchAgenda && !matchAttendees) return false;
            }

            return true;
        });
    }, [meetings, periodFilter, searchQuery]);

    // KPI Metrics
    const metrics = useMemo(() => {
        const total = meetings.length;
        const now = new Date();
        const upcoming = meetings.filter(m => m.status === 'Scheduled' && new Date(m.scheduledDate) >= now).length;
        const scheduled = meetings.filter(m => m.status === 'Scheduled').length;
        const completed = meetings.filter(m => m.status === 'Completed').length;
        return { total, upcoming, scheduled, completed };
    }, [meetings]);

    // Filter staff list in attendee modal
    const filteredStaff = useMemo(() => {
        if (!attendeeSearch.trim()) return staffList;
        const q = attendeeSearch.toLowerCase();
        return staffList.filter(s =>
            (s.name || '').toLowerCase().includes(q) ||
            (s.staffId || '').toLowerCase().includes(q) ||
            (s.staffPosition || s.facultyPosition || '').toLowerCase().includes(q) ||
            (s.staffDepartment || s.department || '').toLowerCase().includes(q)
        );
    }, [staffList, attendeeSearch]);

    return (
        <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto bg-slate-50/50 min-h-screen">
            {/* Standard ERP Header */}
            <AdminPageHeader
                category="ADMINISTRATIVE OFFICER"
                title="Meeting Schedule"
                description="Coordinate administrative council and committee meetings, notify staff attendees, and record minutes."
                actions={
                    <>
                        <button
                            type="button"
                            onClick={fetchMeetings}
                            disabled={loading}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50"
                        >
                            <FaSync className={loading ? 'animate-spin' : ''} />
                            <span>Refresh</span>
                        </button>
                        <button
                            type="button"
                            onClick={openCreate}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors"
                        >
                            <FaPlus />
                            <span>Schedule Meeting</span>
                        </button>
                    </>
                }
            />

            {/* KPI Statistics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                <AdminMetricCard
                    title="Total Meetings"
                    value={metrics.total}
                    subtitle="Recorded sessions"
                    icon={FaCalendarAlt}
                />
                <AdminMetricCard
                    title="Upcoming"
                    value={metrics.upcoming}
                    subtitle="Future scheduled dates"
                    icon={FaClock}
                    accentColor="text-blue-700"
                />
                <AdminMetricCard
                    title="Scheduled"
                    value={metrics.scheduled}
                    subtitle="Active appointments"
                    icon={FaUsers}
                    accentColor="text-sky-700"
                />
                <AdminMetricCard
                    title="Completed"
                    value={metrics.completed}
                    subtitle="With minutes filed"
                    icon={FaCheckCircle}
                    accentColor="text-emerald-700"
                />
            </div>

            {/* Compact Filter Toolbar */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <div className="flex flex-1 flex-col sm:flex-row gap-2.5 items-center">
                    <div className="relative w-full sm:w-64">
                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                        <input
                            type="text"
                            placeholder="Search meetings by title, venue..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-800 placeholder-slate-400"
                        />
                    </div>

                    <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="">All Status</option>
                            <option value="Scheduled">Scheduled</option>
                            <option value="Completed">Completed</option>
                            <option value="Cancelled">Cancelled</option>
                        </select>

                        <select
                            value={periodFilter}
                            onChange={(e) => setPeriodFilter(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="">All Periods</option>
                            <option value="upcoming">Upcoming</option>
                            <option value="today">Today</option>
                            <option value="past">Past</option>
                        </select>
                    </div>
                </div>

                <div className="text-right text-[11px] text-slate-500 font-medium whitespace-nowrap self-end sm:self-center">
                    Showing <span className="font-bold text-slate-800">{filteredMeetings.length}</span> of {meetings.length} meetings
                </div>
            </div>

            {/* Primary Table View */}
            <div className="bg-white border border-slate-200/80 rounded-xl shadow-sm overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center text-slate-500">
                        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                        <p className="text-xs font-semibold">Loading meeting schedules...</p>
                    </div>
                ) : filteredMeetings.length === 0 ? (
                    <div className="p-12 text-center text-slate-500">
                        <FaCalendarAlt className="mx-auto text-3xl text-slate-300 mb-2" />
                        <p className="text-sm font-semibold text-slate-700">No meetings found</p>
                        <p className="text-xs text-slate-400 mt-0.5">Adjust filter selections or schedule a new meeting session.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                    <th className="py-3 px-4">Meeting</th>
                                    <th className="py-3 px-3">Date & Time</th>
                                    <th className="py-3 px-3">Venue</th>
                                    <th className="py-3 px-3">Attendees</th>
                                    <th className="py-3 px-3">Status</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredMeetings.map(m => {
                                    const dateObj = new Date(m.scheduledDate);
                                    const dateStr = dateObj.toLocaleDateString('en-IN', {
                                        day: '2-digit', month: 'short', year: 'numeric'
                                    });
                                    const timeStr = m.startTime
                                        ? `${m.startTime}${m.endTime ? ` – ${m.endTime}` : ''}`
                                        : 'Full day';

                                    const isEditable = m.status === 'Scheduled';

                                    return (
                                        <tr key={m._id} className="hover:bg-slate-50/70 transition-colors">
                                            {/* Meeting Title & Agenda snippet */}
                                            <td className="py-3 px-4 max-w-xs sm:max-w-sm">
                                                <div className="font-bold text-slate-800 text-sm leading-snug">
                                                    {m.title}
                                                </div>
                                                {m.agenda && (
                                                    <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                                                        {m.agenda}
                                                    </div>
                                                )}
                                                {m.meetingLink && (
                                                    <div className="mt-1">
                                                        <a
                                                            href={m.meetingLink}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
                                                        >
                                                            <FaVideo className="text-[10px]" /> Join Video Call
                                                        </a>
                                                    </div>
                                                )}
                                            </td>

                                            {/* Date & Time */}
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                <div className="font-semibold text-slate-700">{dateStr}</div>
                                                <div className="text-[11px] text-slate-400 font-normal">{timeStr}</div>
                                            </td>

                                            {/* Venue */}
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                <div className="flex items-center gap-1 text-slate-700 font-medium">
                                                    <FaMapMarkerAlt className="text-slate-400 text-[11px] shrink-0" />
                                                    <span>{m.venue || 'TBD / Virtual'}</span>
                                                </div>
                                            </td>

                                            {/* Attendees */}
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                                        <FaUsers className="mr-1 text-[10px] text-slate-400" />
                                                        {m.attendees?.length || 0} attendees
                                                    </span>
                                                </div>
                                                {m.attendees?.length > 0 && (
                                                    <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[140px]">
                                                        {m.attendees.map(a => a.name).filter(Boolean).slice(0, 2).join(', ')}
                                                        {m.attendees.length > 2 ? ` +${m.attendees.length - 2}` : ''}
                                                    </div>
                                                )}
                                            </td>

                                            {/* Status */}
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${STATUS_STYLES[m.status] || STATUS_STYLES.Scheduled}`}>
                                                    {m.status}
                                                </span>
                                            </td>

                                            {/* Actions */}
                                            <td className="py-3 px-4 whitespace-nowrap text-right">
                                                <div className="inline-flex items-center gap-1">
                                                    {/* View Details - Eye Icon Only */}
                                                    <button
                                                        type="button"
                                                        onClick={() => setViewing(m)}
                                                        title="View meeting details"
                                                        aria-label="View meeting details"
                                                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                                    >
                                                        <FaEye className="text-xs" />
                                                    </button>

                                                    {/* Complete Action (if Scheduled) */}
                                                    {isEditable && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openStatusModal(m)}
                                                            title="Complete meeting & record minutes"
                                                            aria-label="Complete meeting"
                                                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-md transition-colors"
                                                        >
                                                            <FaCheckCircle className="text-[10px]" />
                                                            <span>Complete</span>
                                                        </button>
                                                    )}

                                                    {/* Cancel Action (if Scheduled) */}
                                                    {isEditable && (
                                                        <button
                                                            type="button"
                                                            onClick={() => applyStatus(m, 'Cancelled')}
                                                            title="Cancel meeting"
                                                            aria-label="Cancel meeting"
                                                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                                                        >
                                                            <FaBan className="text-xs" />
                                                        </button>
                                                    )}

                                                    {/* Edit (if Scheduled) */}
                                                    {isEditable && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openEdit(m)}
                                                            title="Edit meeting"
                                                            aria-label="Edit meeting"
                                                            className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-md transition-colors"
                                                        >
                                                            <FaEdit className="text-xs" />
                                                        </button>
                                                    )}

                                                    {/* Delete */}
                                                    <button
                                                        type="button"
                                                        onClick={() => remove(m)}
                                                        title="Delete meeting"
                                                        aria-label="Delete meeting"
                                                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                                                    >
                                                        <FaTrash className="text-xs" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Read-Only Details Modal */}
            <AdminModal
                isOpen={!!viewing}
                onClose={() => setViewing(null)}
                title={viewing?.title || 'Meeting Details'}
                subtitle={`Status: ${viewing?.status || 'Scheduled'} • ${viewing?.venue || 'Venue TBD'}`}
                icon={FaCalendarAlt}
                maxWidth="max-w-2xl"
                footer={
                    <div className="flex items-center justify-between w-full">
                        <div className="flex items-center gap-2">
                            {viewing?.meetingLink && (
                                <a
                                    href={viewing.meetingLink}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm"
                                >
                                    <FaVideo className="text-xs" />
                                    <span>Join Video Link</span>
                                </a>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            {viewing?.status === 'Scheduled' && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const m = viewing;
                                        setViewing(null);
                                        openEdit(m);
                                    }}
                                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 shadow-sm"
                                >
                                    Edit Session
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setViewing(null)}
                                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-lg shadow-sm"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                }
            >
                {viewing && (
                    <div className="space-y-4">
                        {/* Meta Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200/80 text-xs">
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Date</div>
                                <div className="font-semibold text-slate-800 mt-0.5">
                                    {new Date(viewing.scheduledDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                </div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Time</div>
                                <div className="font-semibold text-slate-800 mt-0.5">
                                    {viewing.startTime ? `${viewing.startTime}${viewing.endTime ? ` – ${viewing.endTime}` : ''}` : 'Full Day'}
                                </div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Venue</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewing.venue || 'TBD'}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Status</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewing.status}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Organizer</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewing.createdByName || 'Administrative Officer'}</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Attendees Count</div>
                                <div className="font-semibold text-slate-800 mt-0.5">{viewing.attendees?.length || 0} staff members</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Created On</div>
                                <div className="font-semibold text-slate-800 mt-0.5">
                                    {new Date(viewing.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                </div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Video Link</div>
                                <div className="font-semibold text-slate-800 mt-0.5 truncate">
                                    {viewing.meetingLink ? 'Configured' : 'None'}
                                </div>
                            </div>
                        </div>

                        {/* Agenda */}
                        {viewing.agenda && (
                            <div>
                                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block">Meeting Agenda</label>
                                <div className="bg-white p-3.5 rounded-lg border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap leading-relaxed shadow-sm">
                                    {viewing.agenda}
                                </div>
                            </div>
                        )}

                        {/* Attendees Roster */}
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                    Invited Attendees ({viewing.attendees?.length || 0})
                                </label>
                            </div>
                            {(!viewing.attendees || viewing.attendees.length === 0) ? (
                                <p className="text-xs text-slate-400 italic">No specific attendees linked to this meeting.</p>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                                    {viewing.attendees.map(a => (
                                        <div key={a._id || a} className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-md border border-slate-100 text-xs">
                                            <div className="font-semibold text-slate-800">{a.name || 'Staff Member'}</div>
                                            <div className="text-[10px] text-slate-500 font-medium">
                                                {a.staffPosition || a.facultyPosition || (a.staffId ? `ID: ${a.staffId}` : '')}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Minutes & Follow-up if completed */}
                        {viewing.status === 'Completed' && (viewing.minutes || viewing.followUp) && (
                            <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-lg p-3 space-y-2 text-xs">
                                {viewing.minutes && (
                                    <div>
                                        <span className="font-bold text-emerald-900 block mb-0.5">Meeting Minutes:</span>
                                        <p className="text-emerald-800 whitespace-pre-wrap leading-relaxed">{viewing.minutes}</p>
                                    </div>
                                )}
                                {viewing.followUp && (
                                    <div className="pt-2 border-t border-emerald-100">
                                        <span className="font-bold text-emerald-900 block mb-0.5">Follow-up Action Items:</span>
                                        <p className="text-emerald-800 whitespace-pre-wrap leading-relaxed">{viewing.followUp}</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </AdminModal>

            {/* Schedule / Edit Modal */}
            <AdminModal
                isOpen={formOpen}
                onClose={() => setFormOpen(false)}
                title={editing ? 'Edit Meeting Details' : 'Schedule Staff Meeting'}
                subtitle="Specify meeting timing, venue, agenda items, and invite staff attendees."
                icon={FaCalendarAlt}
                maxWidth="max-w-2xl"
                footer={
                    <div className="flex items-center justify-end gap-2 w-full">
                        <button
                            type="button"
                            onClick={() => setFormOpen(false)}
                            className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={submit}
                            disabled={saving}
                            className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors disabled:opacity-50"
                        >
                            {saving ? 'Saving...' : editing ? 'Save Changes' : 'Confirm & Schedule'}
                        </button>
                    </div>
                }
            >
                <form onSubmit={submit} className="space-y-3.5">
                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Meeting Title <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={form.title}
                            onChange={(e) => setForm({ ...form, title: e.target.value })}
                            placeholder="e.g. Academic Council Quarterly Review"
                            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-800"
                        />
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Agenda & Discussion Points
                        </label>
                        <textarea
                            rows={3}
                            value={form.agenda}
                            onChange={(e) => setForm({ ...form, agenda: e.target.value })}
                            placeholder="Key discussion topics, reports to review, or decisions required..."
                            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-800"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <div className="sm:col-span-2">
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Date <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="date"
                                value={form.scheduledDate}
                                onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white"
                            />
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Start Time
                            </label>
                            <input
                                type="time"
                                value={form.startTime}
                                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white"
                            />
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                End Time
                            </label>
                            <input
                                type="time"
                                value={form.endTime}
                                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Venue / Conference Room
                            </label>
                            <input
                                type="text"
                                value={form.venue}
                                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                                placeholder="e.g. Conference Room A, Administrative Block"
                                className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-800"
                            />
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Video Meeting Link (Optional)
                            </label>
                            <input
                                type="url"
                                value={form.meetingLink}
                                onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
                                placeholder="https://meet.google.com/..."
                                className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-800"
                            />
                        </div>
                    </div>

                    {/* Attendee Selector */}
                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Attendees ({form.attendees.length} selected)
                            </label>
                            {form.attendees.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setForm(prev => ({ ...prev, attendees: [] }))}
                                    className="text-[11px] text-rose-600 hover:text-rose-800 font-medium"
                                >
                                    Clear all
                                </button>
                            )}
                        </div>

                        <div className="relative mb-2">
                            <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                            <input
                                type="text"
                                placeholder="Search staff by name, position, or ID..."
                                value={attendeeSearch}
                                onChange={(e) => setAttendeeSearch(e.target.value)}
                                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-800"
                            />
                        </div>

                        {staffList.length === 0 ? (
                            <div className="p-3 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-slate-200">
                                Loading staff directory...
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto bg-slate-50/80 p-2 rounded-lg border border-slate-200/80">
                                {filteredStaff.map(s => {
                                    const isSelected = form.attendees.includes(s._id);
                                    const pos = s.staffPosition || s.facultyPosition || s.role;
                                    const dept = s.staffDepartment || s.department;

                                    return (
                                        <label
                                            key={s._id}
                                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md cursor-pointer text-xs transition-colors border ${
                                                isSelected
                                                    ? 'bg-blue-50/80 border-blue-200 text-blue-900'
                                                    : 'bg-white border-slate-200/60 hover:border-slate-300 text-slate-800'
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={() => toggleAttendee(s._id)}
                                                className="w-3.5 h-3.5 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <div className="font-semibold truncate">
                                                    {s.name}
                                                    {s.staffId ? <span className="text-[10px] text-slate-400 font-normal ml-1">({s.staffId})</span> : null}
                                                </div>
                                                <div className="text-[10px] text-slate-500 truncate">
                                                    {pos} {dept ? `• ${dept}` : ''}
                                                </div>
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </form>
            </AdminModal>

            {/* Complete Meeting Modal */}
            <AdminModal
                isOpen={!!statusTarget}
                onClose={() => setStatusTarget(null)}
                title="Complete Meeting"
                subtitle={statusTarget?.title || 'Record meeting proceedings'}
                icon={FaCheckCircle}
                maxWidth="max-w-lg"
                footer={
                    <div className="flex items-center justify-end gap-2 w-full">
                        <button
                            type="button"
                            onClick={() => setStatusTarget(null)}
                            className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={submitStatus}
                            disabled={saving}
                            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-colors disabled:opacity-50"
                        >
                            {saving ? 'Saving...' : 'Mark as Completed'}
                        </button>
                    </div>
                }
            >
                <form onSubmit={submitStatus} className="space-y-3.5">
                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Meeting Minutes
                        </label>
                        <textarea
                            rows={4}
                            value={minutesForm.minutes}
                            onChange={(e) => setMinutesForm({ ...minutesForm, minutes: e.target.value })}
                            placeholder="Summary of decisions, topics addressed, and agreed outcomes..."
                            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white text-slate-800"
                        />
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Follow-Up Action Items & Assignments
                        </label>
                        <textarea
                            rows={2}
                            value={minutesForm.followUp}
                            onChange={(e) => setMinutesForm({ ...minutesForm, followUp: e.target.value })}
                            placeholder="Next steps, deadlines, and assigned staff leads..."
                            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white text-slate-800"
                        />
                    </div>
                </form>
            </AdminModal>
        </div>
    );
};

export default MeetingSchedule;