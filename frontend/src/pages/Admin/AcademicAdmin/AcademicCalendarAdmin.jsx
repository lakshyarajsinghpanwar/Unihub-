import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
    FaCalendarAlt, FaPlus, FaFilter, FaSync, FaTimes, FaMapMarkerAlt,
    FaTag, FaCalendarDay, FaCheckCircle, FaExclamationCircle, FaTrash, FaEdit
} from 'react-icons/fa';

const AcademicCalendarAdmin = () => {
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [categoryFilter, setCategoryFilter] = useState('ALL');
    const [showModal, setShowModal] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [editingEvent, setEditingEvent] = useState(null);

    const [formData, setFormData] = useState({
        title: '',
        description: '',
        eventCategory: 'University',
        startDate: '',
        endDate: '',
        venue: '',
        isHoliday: false,
        academicYear: '2026-2027',
        semester: 'Semester 1'
    });

    const categories = ['ALL', 'University', 'Department', 'Examination', 'Holiday', 'Faculty', 'Placement', 'Other'];

    useEffect(() => {
        fetchEvents();
    }, []);

    const fetchEvents = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get('http://localhost:5001/api/calendar/events/admin', {
                headers: { Authorization: `Bearer ${token}` }
            });
            const rawList = res.data?.data || res.data?.events || res.data;
            setEvents(Array.isArray(rawList) ? rawList : []);
        } catch (error) {
            console.error('Error fetching calendar events:', error);
            setEvents([]);
            toast.error('Failed to load academic calendar events');
        } finally {
            setLoading(false);
        }
    };

    const handleOpenCreateModal = () => {
        setEditingEvent(null);
        setFormData({
            title: '',
            description: '',
            eventCategory: 'University',
            startDate: '',
            endDate: '',
            venue: '',
            isHoliday: false,
            academicYear: '2026-2027',
            semester: 'Semester 1'
        });
        setShowModal(true);
    };

    const handleOpenEditModal = (event) => {
        setEditingEvent(event);
        setFormData({
            title: event.title || '',
            description: event.description || '',
            eventCategory: event.eventCategory || 'University',
            startDate: event.startDate ? event.startDate.substring(0, 10) : '',
            endDate: event.endDate ? event.endDate.substring(0, 10) : '',
            venue: event.venue || '',
            isHoliday: !!event.isHoliday,
            academicYear: event.academicYear || '2026-2027',
            semester: event.semester || 'Semester 1'
        });
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.title || !formData.startDate) {
            toast.error('Title and Start Date are required');
            return;
        }

        setSubmitting(true);
        try {
            const token = localStorage.getItem('token');
            if (editingEvent) {
                await axios.put(`http://localhost:5001/api/calendar/events/${editingEvent._id}`, formData, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                toast.success('Calendar event updated successfully');
            } else {
                await axios.post('http://localhost:5001/api/calendar/events', formData, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                toast.success('Calendar event created successfully');
            }
            setShowModal(false);
            fetchEvents();
        } catch (error) {
            console.error('Error saving calendar event:', error);
            toast.error(error.response?.data?.message || 'Failed to save event');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this event?')) return;
        try {
            const token = localStorage.getItem('token');
            await axios.delete(`http://localhost:5001/api/calendar/events/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            toast.success('Event deleted successfully');
            fetchEvents();
        } catch (error) {
            console.error('Error deleting event:', error);
            toast.error('Failed to delete event');
        }
    };

    const eventList = Array.isArray(events) ? events : [];
    const filteredEvents = eventList.filter(e => {
        if (categoryFilter === 'ALL') return true;
        return e.eventCategory === categoryFilter;
    });

    const getCategoryBadgeClass = (category) => {
        switch (category) {
            case 'University': return 'bg-blue-100 text-blue-800 border-blue-200';
            case 'Examination': return 'bg-amber-100 text-amber-800 border-amber-200';
            case 'Holiday': return 'bg-red-100 text-red-800 border-red-200';
            case 'Department': return 'bg-purple-100 text-purple-800 border-purple-200';
            default: return 'bg-gray-100 text-gray-800 border-gray-200';
        }
    };

    return (
        <div className="p-6 space-y-6">
            {/* Header Banner */}
            <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-rose-700 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2.5 bg-white/10 backdrop-blur-md rounded-2xl">
                                <FaCalendarAlt className="text-2xl text-amber-200" />
                            </div>
                            <span className="text-xs font-black uppercase tracking-widest text-amber-200">Academic Administration</span>
                        </div>
                        <h1 className="text-3xl font-black tracking-tight">Academic Calendar Management</h1>
                        <p className="text-amber-100 text-sm mt-1">
                            Official institutional calendar: university events, exam periods, semester dates, and academic milestones.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleOpenCreateModal}
                            className="flex items-center gap-2 px-5 py-3 bg-white text-gray-900 hover:bg-amber-50 rounded-2xl text-sm font-black transition-all shadow-md"
                        >
                            <FaPlus />
                            <span>Create Event</span>
                        </button>
                        <button
                            onClick={fetchEvents}
                            className="p-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm transition-all"
                        >
                            <FaSync className={loading ? 'animate-spin' : ''} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Category Filter Pills */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center gap-2 overflow-x-auto">
                <span className="text-xs font-black text-gray-400 uppercase tracking-wider px-2 flex items-center gap-1.5">
                    <FaFilter /> Category:
                </span>
                {categories.map((cat) => (
                    <button
                        key={cat}
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                            categoryFilter === cat
                                ? 'bg-orange-600 text-white shadow-md shadow-orange-500/20'
                                : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                        }`}
                    >
                        {cat}
                    </button>
                ))}
            </div>

            {/* Events List / Grid */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-5 border-b border-gray-100">
                    <h2 className="text-base font-black text-gray-900">
                        Academic Events ({filteredEvents.length})
                    </h2>
                </div>

                {loading ? (
                    <div className="p-16 text-center text-gray-400 font-bold text-sm">
                        Loading academic calendar events...
                    </div>
                ) : filteredEvents.length === 0 ? (
                    <div className="p-16 text-center text-gray-400 font-bold text-sm">
                        No events found in this category. Click "Create Event" to schedule an academic event.
                    </div>
                ) : (
                    <div className="divide-y divide-gray-100">
                        {filteredEvents.map((evt) => (
                            <div key={evt._id} className="p-5 hover:bg-orange-50/30 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="space-y-1.5">
                                    <div className="flex items-center gap-2">
                                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${getCategoryBadgeClass(evt.eventCategory)}`}>
                                            {evt.eventCategory}
                                        </span>
                                        {evt.isHoliday && (
                                            <span className="px-2 py-0.5 bg-rose-100 text-rose-800 text-[10px] font-black uppercase rounded-full">
                                                Official Holiday
                                            </span>
                                        )}
                                        <span className="text-xs font-bold text-gray-500">
                                            {evt.academicYear} • {evt.semester}
                                        </span>
                                    </div>
                                    <h3 className="text-base font-black text-gray-900">{evt.title}</h3>
                                    {evt.description && (
                                        <p className="text-xs text-gray-600 max-w-2xl">{evt.description}</p>
                                    )}
                                    <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 font-medium pt-1">
                                        <span className="flex items-center gap-1">
                                            <FaCalendarDay className="text-orange-500" />
                                            {new Date(evt.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                            {evt.endDate && ` – ${new Date(evt.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`}
                                        </span>
                                        {evt.venue && (
                                            <span className="flex items-center gap-1">
                                                <FaMapMarkerAlt className="text-gray-400" />
                                                {evt.venue}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => handleOpenEditModal(evt)}
                                        className="p-2.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                                        title="Edit Event"
                                    >
                                        <FaEdit size={16} />
                                    </button>
                                    <button
                                        onClick={() => handleDelete(evt._id)}
                                        className="p-2.5 text-gray-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all"
                                        title="Delete Event"
                                    >
                                        <FaTrash size={16} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Create/Edit Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-150">
                        <div className="p-6 bg-gradient-to-r from-orange-600 to-rose-700 text-white flex justify-between items-center">
                            <h3 className="text-xl font-black">
                                {editingEvent ? 'Edit Academic Event' : 'Create Academic Event'}
                            </h3>
                            <button onClick={() => setShowModal(false)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl">
                                <FaTimes size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Event Title *</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.title}
                                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-orange-500"
                                    placeholder="e.g., Mid-Semester Examinations, Foundation Day"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Category</label>
                                    <select
                                        value={formData.eventCategory}
                                        onChange={(e) => setFormData({ ...formData, eventCategory: e.target.value })}
                                        className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700"
                                    >
                                        <option value="University">University</option>
                                        <option value="Department">Department</option>
                                        <option value="Examination">Examination</option>
                                        <option value="Holiday">Holiday</option>
                                        <option value="Faculty">Faculty</option>
                                        <option value="Placement">Placement</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Academic Year</label>
                                    <input
                                        type="text"
                                        value={formData.academicYear}
                                        onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                        placeholder="2026-2027"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Start Date *</label>
                                    <input
                                        type="date"
                                        required
                                        value={formData.startDate}
                                        onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">End Date</label>
                                    <input
                                        type="date"
                                        value={formData.endDate}
                                        onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Venue / Location</label>
                                <input
                                    type="text"
                                    value={formData.venue}
                                    onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                    placeholder="e.g., Main Auditorium / Exam Halls"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Description</label>
                                <textarea
                                    rows="3"
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                    placeholder="Add details, instructions, or notes about this academic event..."
                                />
                            </div>

                            <div className="flex items-center gap-2 pt-2">
                                <input
                                    type="checkbox"
                                    id="isHolidayCheck"
                                    checked={formData.isHoliday}
                                    onChange={(e) => setFormData({ ...formData, isHoliday: e.target.checked })}
                                    className="w-4 h-4 text-orange-600 rounded"
                                />
                                <label htmlFor="isHolidayCheck" className="text-xs font-bold text-gray-700">
                                    Mark as Official Holiday / University Closure
                                </label>
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-6 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-black transition-all shadow-md"
                                >
                                    {submitting ? 'Saving...' : editingEvent ? 'Update Event' : 'Create Event'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AcademicCalendarAdmin;
