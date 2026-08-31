import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaClock, FaCalendarAlt, FaUniversity, FaLayerGroup, FaSync, FaEye, FaChevronRight, FaBookOpen } from 'react-icons/fa';

const TimetableView = () => {
    const [timetables, setTimetables] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedDept, setSelectedDept] = useState('');
    const [selectedSemester, setSelectedSemester] = useState('');
    const [departmentsList, setDepartmentsList] = useState([]);
    const [activeTimetable, setActiveTimetable] = useState(null);
    const [activeDivision, setActiveDivision] = useState(null);

    useEffect(() => {
        fetchDepartments();
        fetchTimetables();
    }, []);

    const fetchDepartments = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get('http://localhost:5001/api/academic-master/departments', {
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

            const res = await axios.get('http://localhost:5001/api/timetable/admin-view', {
                params,
                headers: { Authorization: `Bearer ${token}` }
            });
            setTimetables(res.data);
            if (res.data.length > 0 && !activeTimetable) {
                setActiveTimetable(res.data[0]);
                if (res.data[0].publishedSchedule?.length > 0) {
                    setActiveDivision(res.data[0].publishedSchedule[0]);
                }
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
        if (tt.publishedSchedule && tt.publishedSchedule.length > 0) {
            setActiveDivision(tt.publishedSchedule[0]);
        } else {
            setActiveDivision(null);
        }
    };

    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    return (
        <div className="p-6 space-y-6">
            {/* Header Banner */}
            <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-cyan-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2.5 bg-white/10 backdrop-blur-md rounded-2xl">
                                <FaClock className="text-2xl text-emerald-200" />
                            </div>
                            <span className="text-xs font-black uppercase tracking-widest text-emerald-200">Academic Administration</span>
                        </div>
                        <h1 className="text-3xl font-black tracking-tight">Timetable Management & Overview</h1>
                        <p className="text-emerald-100 text-sm mt-1">
                            Authoritative administrative monitor for university schedules, published cohort slots, and faculty mappings across departments.
                        </p>
                    </div>
                    <button
                        onClick={fetchTimetables}
                        className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm font-bold transition-all shadow-sm"
                    >
                        <FaSync className={loading ? 'animate-spin' : ''} />
                        <span>Refresh Timetables</span>
                    </button>
                </div>
            </div>

            {/* Filter Bar */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-wrap items-center gap-4">
                <div className="flex-1 min-w-[200px]">
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Filter by Department</label>
                    <select
                        value={selectedDept}
                        onChange={(e) => {
                            setSelectedDept(e.target.value);
                            setTimeout(fetchTimetables, 50);
                        }}
                        className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700"
                    >
                        <option value="">All Departments</option>
                        {departmentsList.map(d => (
                            <option key={d._id || d.name} value={d.name}>{d.name}</option>
                        ))}
                    </select>
                </div>

                <div className="w-48">
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Filter by Semester</label>
                    <select
                        value={selectedSemester}
                        onChange={(e) => {
                            setSelectedSemester(e.target.value);
                            setTimeout(fetchTimetables, 50);
                        }}
                        className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700"
                    >
                        <option value="">All Semesters</option>
                        {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                            <option key={s} value={s}>Semester {s}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Main Content Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Sidebar: Timetable Catalog */}
                <div className="lg:col-span-4 space-y-3">
                    <h2 className="text-sm font-black uppercase tracking-wider text-gray-400 px-1">
                        Active Timetables ({timetables.length})
                    </h2>

                    {loading ? (
                        <div className="p-8 bg-white rounded-2xl border border-gray-100 text-center text-gray-400 text-xs font-bold">
                            Loading timetables...
                        </div>
                    ) : timetables.length === 0 ? (
                        <div className="p-8 bg-white rounded-2xl border border-gray-100 text-center text-gray-400 text-xs font-bold">
                            No timetables match the current filters.
                        </div>
                    ) : (
                        timetables.map((tt) => (
                            <div
                                key={tt._id}
                                onClick={() => handleSelectTimetable(tt)}
                                className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                                    activeTimetable?._id === tt._id
                                        ? 'bg-emerald-50/80 border-emerald-300 shadow-md shadow-emerald-500/5'
                                        : 'bg-white border-gray-100 hover:border-gray-300 hover:shadow-sm'
                                }`}
                            >
                                <div className="flex justify-between items-start">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase rounded-md">
                                                {tt.status}
                                            </span>
                                            <span className="text-xs font-bold text-gray-500">
                                                Slot Pattern {tt.slotPattern || 'A'}
                                            </span>
                                        </div>
                                        <h3 className="font-black text-gray-900 text-sm mt-1">{tt.department}</h3>
                                        <p className="text-xs text-gray-500 font-medium">Semester {tt.semester} • {tt.divisionsCount} Divisions</p>
                                    </div>
                                    <FaChevronRight className={`text-xs mt-2 ${activeTimetable?._id === tt._id ? 'text-emerald-600' : 'text-gray-300'}`} />
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Right Area: Timetable Schedule Grid */}
                <div className="lg:col-span-8">
                    {activeTimetable ? (
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-6">
                            {/* Department Info & Division Selector */}
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-gray-100">
                                <div>
                                    <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600">
                                        Published Schedule
                                    </span>
                                    <h2 className="text-xl font-black text-gray-900">{activeTimetable.department}</h2>
                                    <p className="text-xs text-gray-500 font-medium">
                                        Semester {activeTimetable.semester} • Pattern {activeTimetable.slotPattern || 'A'}
                                    </p>
                                </div>

                                {/* Division Tabs */}
                                {activeTimetable.publishedSchedule?.length > 0 && (
                                    <div className="flex items-center gap-1.5 p-1 bg-gray-100 rounded-xl">
                                        {activeTimetable.publishedSchedule.map((divSched) => (
                                            <button
                                                key={divSched.division}
                                                onClick={() => setActiveDivision(divSched)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                                    activeDivision?.division === divSched.division
                                                        ? 'bg-white text-emerald-700 shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Division {divSched.division}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Schedule Table */}
                            {activeDivision ? (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-xs text-left border-collapse">
                                        <thead>
                                            <tr className="bg-gray-50 text-gray-400 font-bold uppercase text-[10px] border-b border-gray-100">
                                                <th className="py-3 px-3 w-28">Day</th>
                                                <th className="py-3 px-3">Slot 1</th>
                                                <th className="py-3 px-3">Slot 2</th>
                                                <th className="py-3 px-3">Slot 3</th>
                                                <th className="py-3 px-3">Slot 4</th>
                                                <th className="py-3 px-3">Slot 5</th>
                                                <th className="py-3 px-3">Slot 6</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100 font-medium">
                                            {days.map((dayName) => {
                                                const daySched = activeDivision.schedule?.find(s => s.day === dayName);
                                                return (
                                                    <tr key={dayName} className="hover:bg-gray-50/50">
                                                        <td className="py-3 px-3 font-bold text-gray-900 bg-gray-50/30">
                                                            {dayName}
                                                        </td>
                                                        {[0, 1, 2, 3, 4, 5].map((slotIdx) => {
                                                            const slot = daySched?.slots?.[slotIdx];
                                                            return (
                                                                <td key={slotIdx} className="py-2.5 px-2">
                                                                    {slot && !slot.isEmpty ? (
                                                                        <div className={`p-2 rounded-xl border text-[11px] ${
                                                                            slot.isLab 
                                                                                ? 'bg-purple-50 border-purple-200 text-purple-950'
                                                                                : 'bg-blue-50 border-blue-200 text-blue-950'
                                                                        }`}>
                                                                            <p className="font-bold truncate">{slot.subject}</p>
                                                                            <div className="flex items-center justify-between text-[9px] text-gray-500 mt-0.5">
                                                                                <span>{slot.startTime || `Slot ${slotIdx + 1}`}</span>
                                                                                {slot.isLab && <span className="font-bold text-purple-700">Lab</span>}
                                                                            </div>
                                                                        </div>
                                                                    ) : (
                                                                        <div className="p-2 rounded-xl bg-gray-50/50 border border-gray-100 text-center text-[10px] text-gray-300">
                                                                            —
                                                                        </div>
                                                                    )}
                                                                </td>
                                                            );
                                                        })}
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="p-12 text-center text-gray-400 text-xs font-bold">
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
        </div>
    );
};

export default TimetableView;
