import { useState, useEffect, useMemo } from 'react';
import API_BASE_URL from '../../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
    FaClock, FaCalendarAlt, FaUniversity, FaLayerGroup, FaSync, 
    FaChevronRight, FaCheckCircle, FaExclamationTriangle, FaTimes, 
    FaUserTie, FaDoorOpen, FaBuilding, FaCheck, FaExclamationCircle, FaThList,
    FaCalendarWeek, FaExpandArrowsAlt, FaCompressArrowsAlt, FaFilter, FaFlask
} from 'react-icons/fa';
import AdminPageHeader from '../../../components/Admin/AdminPageHeader';
import AdminModal from '../../../components/Admin/AdminModal';

const SLOT_PATTERNS = {
    A: [
        { label: 'Slot 1', time: '07:30–08:20' },
        { label: 'Slot 2', time: '08:20–09:10' },
        { label: 'Slot 3', time: '09:30–10:25' },
        { label: 'Slot 4', time: '10:25–11:20' },
        { label: 'Slot 5', time: '12:20–01:15' },
        { label: 'Slot 6', time: '01:15–02:10' }
    ],
    B: [
        { label: 'Slot 1', time: '09:30–10:25' },
        { label: 'Slot 2', time: '10:25–11:20' },
        { label: 'Slot 3', time: '12:20–01:15' },
        { label: 'Slot 4', time: '01:15–02:10' },
        { label: 'Slot 5', time: '02:30–03:25' },
        { label: 'Slot 6', time: '03:25–04:20' }
    ]
};

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const TimetableView = () => {
    const todayDayName = useMemo(() => {
        return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()];
    }, []);

    const [timetables, setTimetables] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedDept, setSelectedDept] = useState('');
    const [selectedSemester, setSelectedSemester] = useState('');
    const [departmentsList, setDepartmentsList] = useState([]);
    const [activeTimetable, setActiveTimetable] = useState(null);
    const [activeDivision, setActiveDivision] = useState(null);

    // Responsive view controls
    const [viewMode, setViewMode] = useState(() => {
        const saved = sessionStorage.getItem('admin_timetable_view_mode');
        if (saved) return saved;
        return window.innerWidth < 1024 ? 'day' : 'week';
    });
    const [selectedDay, setSelectedDay] = useState('All');
    const [catalogCollapsed, setCatalogCollapsed] = useState(false);

    // Publishing workflow state
    const [showPublishModal, setShowPublishModal] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const [publishConflicts, setPublishConflicts] = useState([]);
    const [validating, setValidating] = useState(false);

    // Handle view mode change and remember in session
    const handleViewModeChange = (mode) => {
        setViewMode(mode);
        sessionStorage.setItem('admin_timetable_view_mode', mode);
    };

    useEffect(() => {
        fetchDepartments();
        fetchTimetables();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const fetchDepartments = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API_BASE_URL}/api/academic-master/departments`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setDepartmentsList(res.data);
        } catch (error) {
            console.error('Error loading departments:', error);
        }
    };

    const fetchTimetables = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const params = {};
            if (selectedDept) params.department = selectedDept;
            if (selectedSemester) params.semester = selectedSemester;

            const res = await axios.get(`${API_BASE_URL}/api/timetable/admin-view`, {
                params,
                headers: { Authorization: `Bearer ${token}` }
            });
            setTimetables(res.data);
            if (res.data.length > 0) {
                const currentId = activeTimetable?._id;
                const matched = res.data.find(t => t._id === currentId) || res.data[0];
                setActiveTimetable(matched);
                if (matched.publishedSchedule?.length > 0) {
                    setActiveDivision(matched.publishedSchedule[0]);
                } else {
                    setActiveDivision(null);
                }
            } else {
                setActiveTimetable(null);
                setActiveDivision(null);
            }
        } catch (error) {
            console.error('Error fetching admin timetables:', error);
            toast.error(error.response?.data?.message || 'Failed to load timetable overviews');
        } finally {
            setLoading(false);
        }
    };

    const handleSelectTimetable = (tt) => {
        setActiveTimetable(tt);
        setPublishConflicts([]);
        if (tt.publishedSchedule && tt.publishedSchedule.length > 0) {
            setActiveDivision(tt.publishedSchedule[0]);
        } else {
            setActiveDivision(null);
        }
    };

    const handleRunValidation = async () => {
        if (!activeTimetable) return;
        setValidating(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.post(`${API_BASE_URL}/api/timetable/${activeTimetable._id}/validate`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const conflicts = res.data.conflicts || [];
            setPublishConflicts(conflicts);
            if (res.data.isValid && conflicts.length === 0) {
                toast.success('No schedule conflicts detected. Ready for publication.');
            } else {
                toast.warn(`${conflicts.length} conflict(s) detected. Opening conflict inspection modal.`);
                setShowPublishModal(true);
            }
        } catch (error) {
            console.error('Validation error:', error);
            toast.error(error.response?.data?.message || 'Conflict validation failed');
        } finally {
            setValidating(false);
        }
    };

    const handlePublishClick = async () => {
        if (!activeTimetable) return;
        setValidating(true);
        setPublishConflicts([]);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.post(`${API_BASE_URL}/api/timetable/${activeTimetable._id}/validate`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setPublishConflicts(res.data.conflicts || []);
            setShowPublishModal(true);
        } catch (error) {
            console.error('Validation error:', error);
            toast.error(error.response?.data?.message || 'Validation request failed');
        } finally {
            setValidating(false);
        }
    };

    const handleConfirmPublish = async () => {
        if (!activeTimetable) return;
        setPublishing(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.patch(`${API_BASE_URL}/api/timetable/${activeTimetable._id}/publish`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            toast.success(res.data.message || 'Timetable validated and published successfully!');
            setShowPublishModal(false);
            fetchTimetables();
        } catch (error) {
            console.error('Publish error:', error);
            if (error.response?.data?.conflicts) {
                setPublishConflicts(error.response.data.conflicts);
            }
            toast.error(error.response?.data?.message || 'Failed to publish timetable');
        } finally {
            setPublishing(false);
        }
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'published':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <FaCheckCircle className="text-[10px]" /> Published
                    </span>
                );
            case 'approved':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-black bg-blue-50 text-blue-700 border border-blue-200">
                        <FaCheck className="text-[10px]" /> Approved by Dean
                    </span>
                );
            case 'submitted':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-black bg-amber-50 text-amber-700 border border-amber-200">
                        <FaClock className="text-[10px]" /> Submitted to Dean
                    </span>
                );
            case 'draft':
            default:
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-black bg-gray-50 text-gray-600 border border-gray-200">
                        {status || 'Draft'}
                    </span>
                );
        }
    };

    const slotDefinitions = activeTimetable 
        ? (SLOT_PATTERNS[activeTimetable.slotPattern] || SLOT_PATTERNS.A)
        : SLOT_PATTERNS.A;

    return (
        <div className="max-w-full space-y-6 pb-16">
            {/* Header */}
            <AdminPageHeader
                title="Timetable Management & Overview"
                subtitle="Authoritative institutional monitor for academic schedules, conflict auditing, and official timetable publication across departments."
                category="Academic Administration"
                icon={<FaClock />}
                actions={
                    <button
                        onClick={fetchTimetables}
                        disabled={loading}
                        className="flex items-center gap-2 px-4 py-2.5 bg-primary hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
                    >
                        <FaSync className={loading ? 'animate-spin' : ''} />
                        <span>Refresh Timetables</span>
                    </button>
                }
            />

            {/* Filter Bar */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200/80 shadow-xs flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4 flex-1">
                    <div className="min-w-[220px] flex-1">
                        <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                            Filter by Department
                        </label>
                        <select
                            value={selectedDept}
                            onChange={(e) => {
                                setSelectedDept(e.target.value);
                                setTimeout(fetchTimetables, 50);
                            }}
                            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        >
                            <option value="">All Departments</option>
                            {departmentsList.map(d => (
                                <option key={d._id || d.name} value={d.name}>{d.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="w-48">
                        <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                            Filter by Semester
                        </label>
                        <select
                            value={selectedSemester}
                            onChange={(e) => {
                                setSelectedSemester(e.target.value);
                                setTimeout(fetchTimetables, 50);
                            }}
                            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        >
                            <option value="">All Semesters</option>
                            {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                                <option key={s} value={s}>Semester {s}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* View Controls: Week vs Day View & Catalog Toggle */}
                <div className="flex items-center gap-2 pt-2 sm:pt-0">
                    {/* View Mode Toggle */}
                    <div className="flex items-center p-1 bg-gray-100 rounded-xl border border-gray-200/60">
                        <button
                            type="button"
                            onClick={() => handleViewModeChange('week')}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                viewMode === 'week'
                                    ? 'bg-white text-primary shadow-xs'
                                    : 'text-gray-500 hover:text-gray-900'
                            }`}
                        >
                            <FaCalendarWeek size={12} />
                            <span>Week View</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => handleViewModeChange('day')}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                viewMode === 'day'
                                    ? 'bg-white text-primary shadow-xs'
                                    : 'text-gray-500 hover:text-gray-900'
                            }`}
                        >
                            <FaThList size={12} />
                            <span>Day View</span>
                        </button>
                    </div>

                    {/* Catalog Collapse Toggle */}
                    <button
                        type="button"
                        onClick={() => setCatalogCollapsed(prev => !prev)}
                        title={catalogCollapsed ? 'Expand Timetable Catalog' : 'Maximize Schedule Area'}
                        className="hidden lg:flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 transition shadow-xs"
                    >
                        {catalogCollapsed ? (
                            <>
                                <FaCompressArrowsAlt size={11} className="text-gray-400" />
                                <span>Show Catalog</span>
                            </>
                        ) : (
                            <>
                                <FaExpandArrowsAlt size={11} className="text-gray-400" />
                                <span>Maximize Table</span>
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* Main Content Layout */}
            <div className={`grid grid-cols-1 ${catalogCollapsed ? 'lg:grid-cols-1' : 'lg:grid-cols-12'} gap-6 items-start`}>
                {/* Left Sidebar: Timetable Catalog */}
                {!catalogCollapsed && (
                    <div className="lg:col-span-4 space-y-3">
                        <div className="flex items-center justify-between px-1">
                            <h2 className="text-xs font-black uppercase tracking-wider text-gray-500">
                                Department Schedules ({timetables.length})
                            </h2>
                            <span className="text-[11px] text-gray-400 font-semibold">
                                {timetables.filter(t => t.status === 'published').length} Published
                            </span>
                        </div>

                        {loading ? (
                            <div className="p-8 bg-white rounded-2xl border border-gray-100 text-center text-gray-400 text-xs font-bold">
                                Loading timetables...
                            </div>
                        ) : timetables.length === 0 ? (
                            <div className="p-8 bg-white rounded-2xl border border-gray-100 text-center text-gray-400 text-xs font-bold">
                                No timetables match the current filters.
                            </div>
                        ) : (
                            <div className="space-y-2.5 max-h-[700px] overflow-y-auto pr-1">
                                {timetables.map((tt) => (
                                    <div
                                        key={tt._id}
                                        onClick={() => handleSelectTimetable(tt)}
                                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                                            activeTimetable?._id === tt._id
                                                ? 'bg-blue-50/70 border-primary shadow-sm'
                                                : 'bg-white border-gray-200/70 hover:border-gray-300 hover:shadow-xs'
                                        }`}
                                    >
                                        <div className="flex justify-between items-start">
                                            <div className="space-y-1 min-w-0 flex-1">
                                                <div className="flex items-center gap-2">
                                                    {getStatusBadge(tt.status)}
                                                    <span className="text-[10px] font-extrabold text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">
                                                        Pattern {tt.slotPattern || 'A'}
                                                    </span>
                                                </div>
                                                <h3 className="font-black text-gray-900 text-xs mt-1 truncate" title={tt.department}>
                                                    {tt.department}
                                                </h3>
                                                <p className="text-[11px] text-gray-500 font-medium truncate">
                                                    {tt.program ? `${tt.program} • ` : ''}Semester {tt.semester} • {tt.divisionsCount || 0} Div
                                                </p>
                                                <div className="flex items-center gap-3 pt-1 text-[10px] text-gray-400 font-medium">
                                                    <span>Faculty: <strong className="text-gray-700">{tt.stats?.facultyCoverage || 0}%</strong></span>
                                                    <span>Rooms: <strong className="text-gray-700">{tt.stats?.roomCoverage || 0}%</strong></span>
                                                    {tt.conflictCount > 0 && (
                                                        <span className="text-red-600 font-bold flex items-center gap-0.5">
                                                            <FaExclamationTriangle size={9} /> {tt.conflictCount}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <FaChevronRight className={`text-xs mt-2 shrink-0 ${activeTimetable?._id === tt._id ? 'text-primary' : 'text-gray-300'}`} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Right Area: Timetable Schedule Grid & Details */}
                <div className={`${catalogCollapsed ? 'lg:col-span-12' : 'lg:col-span-8'} space-y-4`}>
                    {activeTimetable ? (
                        <div className="bg-white rounded-2xl shadow-xs border border-gray-200/90 p-4 sm:p-6 space-y-5">
                            {/* Detailed Metadata Header */}
                            <div className="pb-4 border-b border-gray-100 space-y-4">
                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                    <div>
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600">
                                                {activeTimetable.status === 'published' ? 'Authoritative Published Schedule' : 'Draft / Staged Schedule'}
                                            </span>
                                            {getStatusBadge(activeTimetable.status)}
                                        </div>
                                        <h2 className="text-xl sm:text-2xl font-black text-gray-900">
                                            {activeTimetable.department}
                                        </h2>
                                        <p className="text-xs text-gray-500 font-medium mt-0.5">
                                            {activeTimetable.program ? `${activeTimetable.program} • ` : ''}
                                            {activeTimetable.course ? `${activeTimetable.course} • ` : ''}
                                            Semester {activeTimetable.semester} • Slot Pattern {activeTimetable.slotPattern || 'A'}
                                        </p>
                                    </div>

                                    {/* Action Buttons: Validate Conflicts & Publish */}
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={handleRunValidation}
                                            disabled={validating}
                                            className="flex items-center gap-1.5 px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer active:scale-95 disabled:opacity-50"
                                        >
                                            <FaExclamationCircle className={validating ? 'animate-spin text-gray-500' : 'text-gray-500'} />
                                            <span>{validating ? 'Checking...' : 'Check Conflicts'}</span>
                                        </button>

                                        {activeTimetable.status !== 'published' && (
                                            <button
                                                type="button"
                                                onClick={handlePublishClick}
                                                disabled={validating}
                                                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition shadow-xs hover:shadow-md cursor-pointer active:scale-95 disabled:opacity-50"
                                            >
                                                <FaCheckCircle />
                                                <span>Validate & Publish</span>
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Actual Database Metadata Strip */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-gray-50/70 p-3 rounded-xl border border-gray-100 text-xs">
                                    <div>
                                        <p className="text-[10px] font-black uppercase text-gray-400">Total Divisions</p>
                                        <p className="font-black text-gray-800 text-sm mt-0.5">{activeTimetable.divisionsCount || 0}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black uppercase text-gray-400">Faculty Coverage</p>
                                        <p className="font-black text-emerald-700 text-sm mt-0.5 flex items-center gap-1">
                                            <FaUserTie size={11} />
                                            {activeTimetable.stats?.facultyCoverage || 0}%
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black uppercase text-gray-400">Room Coverage</p>
                                        <p className="font-black text-indigo-700 text-sm mt-0.5 flex items-center gap-1">
                                            <FaDoorOpen size={11} />
                                            {activeTimetable.stats?.roomCoverage || 0}%
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black uppercase text-gray-400">Status / Last Deployed</p>
                                        <p className="font-bold text-gray-700 text-xs mt-0.5 truncate">
                                            {activeTimetable.publishedAt 
                                                ? new Date(activeTimetable.publishedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                                                : (activeTimetable.status === 'published' ? 'Active' : 'Unpublished')}
                                        </p>
                                    </div>
                                </div>

                                {/* Blocking Conflicts Alert Box */}
                                {publishConflicts.length > 0 && (
                                    <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs space-y-2">
                                        <div className="flex items-center gap-2 text-red-800 font-black text-sm">
                                            <FaExclamationTriangle className="text-red-600 shrink-0" />
                                            <span>{publishConflicts.length} Conflict(s) Detected in this Timetable</span>
                                        </div>
                                        <ul className="list-disc list-inside text-red-700 space-y-1 font-medium pl-1">
                                            {publishConflicts.map((c, i) => (
                                                <li key={i}>{c}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {/* Division Tabs */}
                                {activeTimetable.publishedSchedule?.length > 0 && (
                                    <div className="flex items-center gap-1.5 p-1 bg-gray-100/80 rounded-xl overflow-x-auto">
                                        {activeTimetable.publishedSchedule.map((divSched) => (
                                            <button
                                                key={divSched.division}
                                                type="button"
                                                onClick={() => setActiveDivision(divSched)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                                                    activeDivision?.division === divSched.division
                                                        ? 'bg-white text-primary shadow-xs'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Division {divSched.division}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* SCHEDULE PRESENTATION */}
                            {activeDivision ? (
                                <>
                                    {/* ── MODE 1: WEEK VIEW (Image 1 Standard Grid: DAYS as rows, SLOTS as columns) ── */}
                                    {viewMode === 'week' && (
                                        <div className="w-full overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-xs">
                                            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                                                <thead>
                                                    <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-700">
                                                        {/* LEFTMOST COLUMN HEADER: DAY */}
                                                        <th className="w-32 sm:w-36 px-3.5 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 border-r border-slate-200">
                                                            DAY
                                                        </th>
                                                        {slotDefinitions.map((slotMeta, slotIdx) => (
                                                            <th
                                                                key={slotIdx}
                                                                className="px-2.5 py-2.5 text-center text-xs font-bold tracking-wide border-r last:border-r-0 border-slate-200"
                                                            >
                                                                <div className="text-slate-800 font-extrabold text-[11px] uppercase tracking-wider">
                                                                    {slotMeta.label}
                                                                </div>
                                                                <div className="text-slate-500 font-mono text-[10px] font-normal mt-0.5 whitespace-nowrap">
                                                                    {slotMeta.time}
                                                                </div>
                                                            </th>
                                                        ))}
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {DAYS.map((dayName) => {
                                                        const isToday = dayName.toLowerCase() === todayDayName.toLowerCase();
                                                        const daySched = activeDivision.schedule?.find(s => s.day === dayName);

                                                        return (
                                                            <tr
                                                                key={dayName}
                                                                className={`border-b last:border-b-0 border-slate-200 hover:bg-slate-50/30 transition-colors ${
                                                                    isToday ? 'bg-blue-50/15' : ''
                                                                }`}
                                                            >
                                                                {/* First Column: Day Name */}
                                                                <td className={`px-3.5 py-3 border-r border-slate-200 align-top ${
                                                                    isToday ? 'bg-blue-50/60 font-black text-blue-900' : 'bg-slate-50/70 font-bold text-slate-800'
                                                                }`}>
                                                                    <div className="flex items-center gap-1.5">
                                                                        <span className="text-xs uppercase tracking-wider">{dayName}</span>
                                                                        {isToday && (
                                                                            <span className="px-1.5 py-0.2 text-[8px] font-black uppercase tracking-widest bg-blue-600 text-white rounded">
                                                                                TODAY
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    {dayName === 'Saturday' && (
                                                                        <span className="block text-[9px] font-medium text-slate-400 mt-0.5">Even wks</span>
                                                                    )}
                                                                </td>

                                                                {/* Slot Columns */}
                                                                {slotDefinitions.map((slotMeta, slotIdx) => {
                                                                    const slot = daySched?.slots?.[slotIdx];
                                                                    const isEmpty = !slot || slot.isEmpty || !slot.subject;
                                                                    const isContinuation = slot?.isContinuation || String(slot?.subject || '').toLowerCase().includes('(cont');

                                                                    if (isEmpty) {
                                                                        return (
                                                                            <td
                                                                                key={slotIdx}
                                                                                className={`px-2 py-2 text-center align-middle border-r last:border-r-0 border-slate-200 ${
                                                                                    isToday ? 'bg-blue-50/20' : 'bg-white'
                                                                                }`}
                                                                            >
                                                                                <span className="text-slate-300 text-sm font-light select-none">—</span>
                                                                            </td>
                                                                        );
                                                                    }

                                                                    return (
                                                                        <td
                                                                            key={slotIdx}
                                                                            className={`p-1.5 align-top border-r last:border-r-0 border-slate-200 ${
                                                                                isToday ? 'bg-blue-50/20' : 'bg-white'
                                                                            }`}
                                                                        >
                                                                            <div className={`p-2 rounded-md border text-left transition-all ${
                                                                                slot.isLab
                                                                                    ? 'bg-amber-50/70 hover:bg-amber-100/70 border-amber-200/90 border-l-[3px] border-l-amber-500 text-slate-800'
                                                                                    : 'bg-white hover:bg-blue-50/50 border-slate-200 hover:border-blue-300 border-l-[3px] border-l-blue-600 text-slate-800 shadow-2xs'
                                                                            }`}>
                                                                                <div className="flex items-start justify-between gap-1 mb-1">
                                                                                    <h4 className="text-xs font-bold text-slate-900 leading-tight tracking-tight line-clamp-2" title={slot.subject}>
                                                                                        {slot.subject.replace(/\s*\(cont\.?\)/i, '')}
                                                                                    </h4>
                                                                                    {slot.isLab && (
                                                                                        <span className="shrink-0 inline-flex items-center gap-0.5 text-[8px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-300">
                                                                                            <FaFlask size={7} /> LAB
                                                                                        </span>
                                                                                    )}
                                                                                </div>

                                                                                {isContinuation && (
                                                                                    <span className="inline-block text-[8px] font-black text-amber-800 bg-amber-100/80 px-1 py-0.2 rounded mb-1">
                                                                                        (cont.)
                                                                                    </span>
                                                                                )}

                                                                                {slot.teachingStaffName && (
                                                                                    <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-700 truncate" title={slot.teachingStaffName}>
                                                                                        <FaUserTie size={9} className="text-slate-400 shrink-0" />
                                                                                        <span className="truncate">{slot.teachingStaffName}</span>
                                                                                    </div>
                                                                                )}

                                                                                <div className="flex items-center gap-1 text-[10px] text-slate-500 font-medium mt-0.5 truncate">
                                                                                    <FaDoorOpen size={8} className="text-slate-400 shrink-0" />
                                                                                    <span className="truncate">
                                                                                        {slot.roomName ? `${slot.roomName}${slot.buildingName ? ` · ${slot.buildingName}` : ''}` : (slot.buildingName || 'Room TBA')}
                                                                                    </span>
                                                                                </div>
                                                                            </div>
                                                                        </td>
                                                                    );
                                                                })}
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}

                                    {/* ── MODE 2: DAY VIEW (Vertical Chronological Schedule) ── */}
                                    {viewMode === 'day' && (
                                        <div className="space-y-5">
                                            {/* Day Filter Pills */}
                                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedDay('All')}
                                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                                        selectedDay === 'All'
                                                            ? 'bg-primary text-white shadow-xs'
                                                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                                    }`}
                                                >
                                                    All Days
                                                </button>
                                                {DAYS.map(day => (
                                                    <button
                                                        key={day}
                                                        type="button"
                                                        onClick={() => setSelectedDay(day)}
                                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                                                            selectedDay === day
                                                                ? 'bg-primary text-white shadow-xs'
                                                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                                        }`}
                                                    >
                                                        {day}
                                                    </button>
                                                ))}
                                            </div>

                                            {/* Render Chronological Schedule Per Day */}
                                            <div className="space-y-6">
                                                {DAYS.filter(d => selectedDay === 'All' || selectedDay === d).map(dayName => {
                                                    const daySched = activeDivision.schedule?.find(s => s.day === dayName);
                                                    const slotsList = daySched?.slots || [];
                                                    const activeSlotsCount = slotsList.filter(s => s && !s.isEmpty && s.subject).length;

                                                    return (
                                                        <div key={dayName} className="bg-gray-50/60 rounded-2xl p-4 sm:p-5 border border-gray-200/80 space-y-3">
                                                            {/* Day Header */}
                                                            <div className="flex items-center justify-between pb-2.5 border-b border-gray-200/60">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                                                                    <h3 className="text-sm font-black text-gray-900">{dayName}</h3>
                                                                </div>
                                                                <span className="text-[11px] font-bold text-gray-500">
                                                                    {activeSlotsCount} class{activeSlotsCount === 1 ? '' : 'es'} scheduled
                                                                </span>
                                                            </div>

                                                            {/* Vertical Slot Cards */}
                                                            {slotsList.length === 0 ? (
                                                                <p className="text-xs text-gray-400 italic p-3">No schedule configured for {dayName}.</p>
                                                            ) : (
                                                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                                                    {slotsList.map((slot, si) => {
                                                                        const slotDef = slotDefinitions[si] || { label: `Slot ${si + 1}`, time: '' };
                                                                        const isEmpty = !slot || slot.isEmpty || !slot.subject;
                                                                        const isContinuation = slot?.isContinuation || String(slot?.subject || '').toLowerCase().includes('(cont');

                                                                        if (isEmpty) {
                                                                            return (
                                                                                <div key={si} className="p-3 bg-white rounded-xl border border-dashed border-gray-200 flex items-center justify-between text-xs text-gray-400">
                                                                                    <div className="flex items-center gap-2">
                                                                                        <span className="font-bold text-gray-500">{slotDef.label}</span>
                                                                                        <span className="text-[11px] text-gray-400">({slotDef.time})</span>
                                                                                    </div>
                                                                                    <span className="text-[11px] italic">Free Period</span>
                                                                                </div>
                                                                            );
                                                                        }

                                                                        return (
                                                                            <div
                                                                                key={si}
                                                                                className={`p-3.5 rounded-xl border transition-all ${
                                                                                    slot.isLab
                                                                                        ? 'bg-purple-50/60 border-purple-200 shadow-2xs'
                                                                                        : 'bg-white border-gray-200/80 shadow-2xs hover:border-blue-300'
                                                                                }`}
                                                                            >
                                                                                <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b border-gray-100">
                                                                                    <div className="flex items-center gap-2">
                                                                                        <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-800 font-black text-[10px]">
                                                                                            {slotDef.label}
                                                                                        </span>
                                                                                        <span className="text-[11px] font-semibold text-gray-500">
                                                                                            {slotDef.time}
                                                                                        </span>
                                                                                    </div>
                                                                                    <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                                                                                        slot.isLab ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
                                                                                    }`}>
                                                                                        {slot.isLab ? 'Lab' : 'Theory'}
                                                                                    </span>
                                                                                </div>

                                                                                <div className="space-y-1">
                                                                                    <h4 className="font-bold text-xs text-gray-900 leading-snug">
                                                                                        {slot.subject.replace(/\s*\(cont\.?\)/i, '')}
                                                                                        {isContinuation && (
                                                                                            <span className="ml-1 text-[9px] font-black text-amber-800 bg-amber-100 px-1 py-0.2 rounded">
                                                                                                (cont.)
                                                                                            </span>
                                                                                        )}
                                                                                    </h4>
                                                                                    <div className="flex items-center gap-1.5 text-[11px] text-gray-600 pt-1">
                                                                                        <FaUserTie size={10} className="text-gray-400 shrink-0" />
                                                                                        <span className="truncate">{slot.teachingStaffName || 'No Faculty Assigned'}</span>
                                                                                    </div>
                                                                                    <div className="flex items-center gap-1.5 text-[11px] text-gray-600">
                                                                                        <FaDoorOpen size={10} className="text-gray-400 shrink-0" />
                                                                                        <span className="truncate">{slot.roomName || 'Room Unassigned'}</span>
                                                                                    </div>
                                                                                    {slot.buildingName && (
                                                                                        <div className="flex items-center gap-1.5 text-[10px] text-gray-400">
                                                                                            <FaBuilding size={9} className="text-gray-400 shrink-0" />
                                                                                            <span className="truncate">{slot.buildingName}</span>
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                        );
                                                                    })}
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="p-12 text-center text-gray-400 text-xs font-bold bg-gray-50 rounded-2xl border border-gray-100">
                                    No division schedule available.
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="bg-white rounded-2xl p-16 text-center text-gray-400 border border-gray-100 font-bold text-sm">
                            Select a timetable from the left panel to inspect full weekly slot matrix.
                        </div>
                    )}
                </div>
            </div>

            {/* CONFIRMATION MODAL: PUBLISH TIMETABLE */}
            {activeTimetable && (
                <AdminModal
                    isOpen={showPublishModal}
                    onClose={() => {
                        setShowPublishModal(false);
                        setPublishConflicts([]);
                    }}
                    title="Publish Timetable"
                    subtitle="Authoritative schedule deployment for semester curriculum"
                    category="Academic Schedule"
                    icon={<FaCalendarAlt />}
                    size="lg"
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowPublishModal(false);
                                    setPublishConflicts([]);
                                }}
                                className="px-5 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-bold text-xs hover:bg-gray-50 transition"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmPublish}
                                disabled={publishing}
                                className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md hover:shadow-lg transition active:scale-95 disabled:opacity-50"
                            >
                                {publishing ? 'Publishing...' : 'Confirm & Deploy'}
                            </button>
                        </>
                    }
                >
                    <div className="space-y-4">
                        <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex items-start gap-3">
                            <FaCheckCircle className="text-emerald-600 mt-1 shrink-0" size={16} />
                            <div className="text-xs space-y-1">
                                <p className="font-bold text-emerald-900">
                                    Ready to publish {activeTimetable.department} (Semester {activeTimetable.semester})
                                </p>
                                <p className="text-emerald-700">
                                    Publishing makes this schedule authoritative across student and faculty portals.
                                </p>
                            </div>
                        </div>

                        {publishConflicts.length > 0 && (
                            <div className="p-4 bg-red-50 rounded-2xl border border-red-200 text-xs space-y-2">
                                <div className="flex items-center gap-2 font-black text-red-800">
                                    <FaExclamationTriangle className="text-red-600" />
                                    <span>Warning: {publishConflicts.length} Potential Conflict(s) Detected</span>
                                </div>
                                <ul className="list-disc list-inside text-red-700 space-y-1 font-medium pl-1 max-h-40 overflow-y-auto">
                                    {publishConflicts.map((c, i) => (
                                        <li key={i}>{c}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                </AdminModal>
            )}
        </div>
    );
};

export default TimetableView;
