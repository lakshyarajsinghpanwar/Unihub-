import { useState, useEffect } from 'react';
import API_BASE_URL from '../../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
    FaCalendarAlt, FaPlus, FaSync, FaEdit, FaTrash, FaTrashAlt, 
    FaFilter, FaMapMarkerAlt, FaCalendarDay, FaExclamationCircle, FaTimes 
} from 'react-icons/fa';
import AdminPageHeader from '../../../components/Admin/AdminPageHeader';
import AdminModal from '../../../components/Admin/AdminModal';

const categories = ['ALL', 'University', 'Examination', 'Holiday', 'Department'];

const AcademicCalendarAdmin = () => {
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [categoryFilter, setCategoryFilter] = useState('ALL');
    const [showModal, setShowModal] = useState(false);
    const [editingEvent, setEditingEvent] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    // Form state
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        eventCategory: 'University',
        startDate: '',
        endDate: '',
        venue: '',
        academicYear: '2026-2027',
        semester: 'Odd',
        isHoliday: false
    });

    useEffect(() => {
        fetchEvents();
    }, []);

    const fetchEvents = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API_BASE_URL}/api/calendar/events/admin`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            // API returns { success: true, data: [...] }
            setEvents(Array.isArray(res.data) ? res.data : (res.data?.data || []));
        } catch (error) {
            console.error('Error fetching calendar events:', error);
            toast.error(error.response?.data?.message || 'Failed to load calendar events');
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
            academicYear: '2026-2027',
            semester: 'Odd',
            isHoliday: false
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
            academicYear: event.academicYear || '2026-2027',
            semester: event.semester || 'Odd',
            isHoliday: !!event.isHoliday
        });
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const token = localStorage.getItem('token');
            const config = { headers: { Authorization: `Bearer ${token}` } };
            
            if (editingEvent) {
                await axios.put(`${API_BASE_URL}/api/calendar/events/${editingEvent._id}`, formData, config);
                toast.success('Calendar event updated successfully!');
            } else {
                await axios.post(`${API_BASE_URL}/api/calendar/events`, formData, config);
                toast.success('Calendar event created successfully!');
            }
            setShowModal(false);
            fetchEvents();
        } catch (error) {
            console.error('Error saving event:', error);
            toast.error(error.response?.data?.message || 'Failed to save event');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this event? This will remove it from all university portals.')) return;
        try {
            const token = localStorage.getItem('token');
            await axios.delete(`${API_BASE_URL}/api/calendar/events/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            toast.success('Event deleted successfully');
            fetchEvents();
        } catch (error) {
            console.error('Error deleting event:', error);
            toast.error('Failed to delete event');
        }
    };

    const filteredEvents = events.filter(e => {
        if (categoryFilter === 'ALL') return true;
        return e.eventCategory === categoryFilter;
    });

    const getCategoryBadgeClass = (category) => {
        switch (category) {
            case 'University': return 'bg-blue-50 text-blue-700 border-blue-200';
            case 'Examination': return 'bg-amber-50 text-amber-700 border-amber-200';
            case 'Holiday': return 'bg-rose-50 text-rose-700 border-rose-200';
            case 'Department': return 'bg-purple-50 text-purple-700 border-purple-200';
            default: return 'bg-gray-50 text-gray-700 border-gray-200';
        }
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-12">
            {/* Header */}
            <AdminPageHeader
                title="Academic Calendar Management"
                subtitle="Official institutional calendar: university events, exam periods, semester dates, and academic milestones."
                category="Academic Administration"
                icon={<FaCalendarAlt />}
                actions={
                    <>
                        <button
                            onClick={handleOpenCreateModal}
                            className="flex items-center gap-2 px-4 py-2.5 bg-primary hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-bold transition shadow-xs"
                        >
                            <FaPlus />
                            <span>Create Event</span>
                        </button>
                        <button
                            onClick={fetchEvents}
                            disabled={loading}
                            className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 rounded-xl text-xs font-bold transition shadow-xs"
                        >
                            <FaSync className={loading ? 'animate-spin' : ''} />
                            <span>Refresh</span>
                        </button>
                    </>
                }
            />

            {/* Category Filter Pills */}
            <div className="bg-white rounded-2xl p-4 border border-gray-200/80 shadow-xs flex items-center gap-2 overflow-x-auto">
                <span className="text-xs font-black text-gray-400 uppercase tracking-wider px-2 flex items-center gap-1.5">
                    <FaFilter /> Category:
                </span>
                {categories.map((cat) => (
                    <button
                        key={cat}
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                            categoryFilter === cat
                                ? 'bg-primary text-white shadow-xs'
                                : 'bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200/80'
                        }`}
                    >
                        {cat}
                    </button>
                ))}
            </div>

            {/* Events List / Grid */}
            <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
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

            {/* Create/Edit Event Modal */}
            <AdminModal
                isOpen={showModal}
                onClose={() => setShowModal(false)}
                title={editingEvent ? 'Edit Academic Event' : 'Create Academic Event'}
                subtitle="Manage official dates, examinations, semester milestones and university closures"
                category="Academic Calendar"
                icon={<FaCalendarAlt />}
                size="lg"
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                            Event Title <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.title}
                            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all outline-none"
                            placeholder="e.g., Mid-Semester Examinations, Foundation Day"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                                Category
                            </label>
                            <select
                                value={formData.eventCategory}
                                onChange={(e) => setFormData({ ...formData, eventCategory: e.target.value })}
                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all outline-none"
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
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                                Academic Year
                            </label>
                            <input
                                type="text"
                                value={formData.academicYear}
                                onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all outline-none"
                                placeholder="2026-2027"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                                Start Date <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="date"
                                required
                                value={formData.startDate}
                                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                                End Date
                            </label>
                            <input
                                type="date"
                                value={formData.endDate}
                                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all outline-none"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                            Venue / Location
                        </label>
                        <input
                            type="text"
                            value={formData.venue}
                            onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all outline-none"
                            placeholder="e.g., Main Auditorium / Exam Halls"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                            Description
                        </label>
                        <textarea
                            rows="3"
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all outline-none resize-none"
                            placeholder="Add details, instructions, or notes about this academic event..."
                        />
                    </div>

                    <div className="flex items-center gap-2.5 pt-1 bg-gray-50/80 p-3 rounded-xl border border-gray-100">
                        <input
                            type="checkbox"
                            id="isHolidayCheck"
                            checked={formData.isHoliday}
                            onChange={(e) => setFormData({ ...formData, isHoliday: e.target.checked })}
                            className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500 cursor-pointer"
                        />
                        <label htmlFor="isHolidayCheck" className="text-xs font-bold text-gray-800 cursor-pointer select-none">
                            Mark as Official Holiday / University Closure
                        </label>
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-gray-100">
                        <button
                            type="button"
                            onClick={() => setShowModal(false)}
                            className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-xl text-xs font-bold transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-blue-600/20 disabled:opacity-50"
                        >
                            {submitting ? 'Saving...' : editingEvent ? 'Update Event' : 'Create Event'}
                        </button>
                    </div>
                </form>
            </AdminModal>
        </div>
    );
};

export default AcademicCalendarAdmin;
