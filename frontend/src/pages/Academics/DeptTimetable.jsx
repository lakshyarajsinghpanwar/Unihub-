import { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import { FaCalendarAlt, FaFlask, FaSave, FaUpload, FaCheckCircle, FaEdit, FaSync, FaDoorOpen, FaBuilding } from 'react-icons/fa';
import axios from 'axios';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const SLOT_PATTERNS = {
    A: [
        { label: 'Slot 1', time: '7:30 – 8:20' },
        { label: 'Slot 2', time: '8:20 – 9:10' },
        { label: 'Slot 3', time: '9:30 – 10:25' },
        { label: 'Slot 4', time: '10:25 – 11:20' },
        { label: 'Slot 5', time: '12:20 – 1:15' },
        { label: 'Slot 6', time: '1:15 – 2:10' },
    ],
    B: [
        { label: 'Slot 1', time: '9:30 – 10:25' },
        { label: 'Slot 2', time: '10:25 – 11:20' },
        { label: 'Slot 3', time: '12:20 – 1:15' },
        { label: 'Slot 4', time: '1:15 – 2:10' },
        { label: 'Slot 5', time: '2:30 – 3:25' },
        { label: 'Slot 6', time: '3:25 – 4:20' },
    ]
};

const emptySlot = () => ({
    subject: '',
    teachingStaff: '',
    teachingStaffName: '',
    isLab: false,
    labSlotLength: 1,
    isEmpty: true
});

const buildEmptySchedule = () => DAYS.map(day => ({
    day,
    slots: Array.from({ length: 6 }, emptySlot)
}));

const SLOT_COLORS = [
    'from-blue-50 to-blue-100 border-blue-200',
    'from-purple-50 to-purple-100 border-purple-200',
    'from-emerald-50 to-emerald-100 border-emerald-200',
    'from-orange-50 to-orange-100 border-orange-200',
    'from-rose-50 to-rose-100 border-rose-200',
    'from-cyan-50 to-cyan-100 border-cyan-200',
];

const SLOT_TEXT_COLORS = [
    'text-blue-700', 'text-purple-700', 'text-emerald-700',
    'text-orange-700', 'text-rose-700', 'text-cyan-700'
];

const DeptTimetable = () => {
    const { user } = useAuth();
    const isHOD = user?.facultyPosition === 'HOD';

    const [config, setConfig] = useState({
        department: user?.department || '',
        program: user?.programs || 'UG',
        course: user?.course || 'B.Tech',
        semester: '',
        division: '',
        slotPattern: 'A'
    });

    const [divisions, setDivisions] = useState([]);
    const [subjects, setSubjects] = useState([]);
    const [schedule, setSchedule] = useState(buildEmptySchedule());
    const [timetableStatus, setTimetableStatus] = useState('draft');
    const [gridGenerated, setGridGenerated] = useState(false);
    const [saving, setSaving] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const [loading, setLoading] = useState(false);
    const [isViewMode, setIsViewMode] = useState(!isHOD);

    // Per-cell faculty options cache: { "dayIndex-slotIndex": [facultyList] }
    const [facultyCache, setFacultyCache] = useState({});

    const token = localStorage.getItem('token');
    const authHeader = { headers: { Authorization: `Bearer ${token}` } };

    // Load divisions for the dept/semester
    useEffect(() => {
        if (!config.department || !config.semester || !config.program || !config.course) return;
        axios.get(`${API_BASE_URL}/api/timetable/divisions`, {
            params: { 
                department: config.department, 
                semester: config.semester,
                program: config.program,
                course: config.course
            },
            ...authHeader
        }).then(res => setDivisions(res.data)).catch(() => setDivisions([]));
    }, [config.department, config.semester, config.program, config.course]);

    // Load subjects for the dept
    useEffect(() => {
        if (!config.department || !config.program || !config.course) return;
        axios.get(`${API_BASE_URL}/api/subjects`, { // Changed from /api/timetable/subjects to /api/subjects for consistency
            params: { 
                department: config.department,
                program: config.program,
                course: config.course
            },
            ...authHeader
        }).then(res => setSubjects(res.data)).catch(() => setSubjects([]));
    }, [config.department, config.program, config.course]);

    const generateGrid = async () => {
        if (!config.semester || !config.division || !config.slotPattern) {
            toast.error('Please select Semester, Division and Slot Pattern first');
            return;
        }
        setLoading(true);
        try {
            const res = await axios.get(`${API_BASE_URL}/api/timetable`, {
                params: { 
                    department: config.department, 
                    semester: config.semester, 
                    division: config.division,
                    program: config.program,
                    course: config.course
                },
                ...authHeader
            });
            setSchedule(res.data.schedule);
            setTimetableStatus(res.data.status);
            if (res.data.slotPattern) setConfig(c => ({ ...c, slotPattern: res.data.slotPattern }));
            toast.success('Existing timetable loaded');
        } catch (e) {
            if (e.response?.status === 404) {
                setSchedule(buildEmptySchedule());
                setTimetableStatus('draft');
                toast.info('No existing timetable. A new grid has been created.');
            } else {
                toast.error('Error loading timetable');
            }
        }
        setGridGenerated(true);
        setLoading(false);
    };

    const loadFacultyForSubject = useCallback(async (subject, dayIdx, slotIdx) => {
        const key = `${dayIdx}-${slotIdx}`;
        if (!subject) {
            setFacultyCache(prev => ({ ...prev, [key]: [] }));
            return;
        }
        try {
            const res = await axios.get(`${API_BASE_URL}/api/timetable/faculty`, {
                params: { subject, department: config.department, semester: config.semester },
                ...authHeader
            });
            setFacultyCache(prev => ({ ...prev, [key]: res.data }));
        } catch {
            setFacultyCache(prev => ({ ...prev, [key]: [] }));
        }
    }, [config.department, config.semester]);

    const updateSlot = (dayIdx, slotIdx, field, value) => {
        setSchedule(prev => {
            const updated = prev.map((d, di) => ({
                ...d,
                slots: d.slots.map((s, si) => {
                    if (di !== dayIdx || si !== slotIdx) return s;
                    const newSlot = { ...s, [field]: value, isEmpty: false };
                    if (field === 'isLab') {
                        newSlot.labSlotLength = value ? 2 : 1;
                    }
                    if (field === 'subject') {
                        newSlot.teachingStaff = '';
                        newSlot.teachingStaffName = '';
                        loadFacultyForSubject(value, dayIdx, slotIdx);
                    }
                    if (field === 'teachingStaff') {
                        // Find faculty name from cache
                        const key = `${dayIdx}-${slotIdx}`;
                        const faculty = (facultyCache[key] || []).find(f => f._id === value);
                        newSlot.teachingStaffName = faculty ? faculty.name : '';
                    }
                    return newSlot;
                })
            }));
            return updated;
        });
    };

    const clearSlot = (dayIdx, slotIdx) => {
        setSchedule(prev => prev.map((d, di) => ({
            ...d,
            slots: d.slots.map((s, si) => di === dayIdx && si === slotIdx ? emptySlot() : s)
        })));
        const key = `${dayIdx}-${slotIdx}`;
        setFacultyCache(prev => ({ ...prev, [key]: [] }));
    };

    const handleSaveDraft = async () => {
        setSaving(true);
        try {
            await axios.post(`${API_BASE_URL}/api/timetable`, {
                program: config.program,
                course: config.course,
                department: config.department,
                semester: parseInt(config.semester),
                division: config.division,
                slotPattern: config.slotPattern,
                schedule
            }, authHeader);
            toast.success('Timetable saved as draft!');
            setTimetableStatus('draft');
        } catch (e) {
            const conflicts = e.response?.data?.conflicts;
            if (conflicts?.length) {
                toast.error(`Conflicts found: ${conflicts[0]}`);
            } else {
                toast.error(e.response?.data?.message || 'Failed to save timetable');
            }
        }
        setSaving(false);
    };

    const handlePublish = async () => {
        setPublishing(true);
        try {
            await axios.post(`${API_BASE_URL}/api/timetable`, {
                department: config.department,
                semester: parseInt(config.semester),
                division: config.division,
                slotPattern: config.slotPattern,
                schedule
            }, authHeader);
            await axios.patch(`${API_BASE_URL}/api/timetable/publish`, {
                program: config.program,
                course: config.course,
                department: config.department,
                semester: parseInt(config.semester),
                division: config.division
            }, authHeader);
            toast.success('Timetable published successfully!');
            setTimetableStatus('published');
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to publish timetable');
        }
        setPublishing(false);
    };

    const slots = SLOT_PATTERNS[config.slotPattern] || SLOT_PATTERNS.A;

    return (
        <div className="max-w-full mx-auto py-10 px-4">
            {/* Header */}
            <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
                <h1 className="text-3xl font-black text-gray-900 flex items-center gap-4">
                    <div className="p-3 bg-orange-500 text-white rounded-2xl shadow-lg shadow-orange-500/30">
                        <FaCalendarAlt size={26} />
                    </div>
                    Department Timetable
                </h1>
                {timetableStatus === 'published' && (
                    <span className="flex items-center gap-2 px-4 py-2 bg-green-50 text-green-700 rounded-full text-xs font-black uppercase tracking-widest border border-green-200">
                        <FaCheckCircle /> Published
                    </span>
                )}
                {timetableStatus === 'draft' && gridGenerated && (
                    <span className="px-4 py-2 bg-yellow-50 text-yellow-700 rounded-full text-xs font-black uppercase tracking-widest border border-yellow-200">
                        Draft
                    </span>
                )}
            </div>

            {/* Config Card */}
            <div className="bg-white rounded-[32px] shadow-2xl shadow-gray-200/50 border border-gray-100 p-8 mb-8">
                <h2 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-6">Timetable Configuration</h2>
                <div className="space-y-6">
                    {/* Row 1: Primary Selection */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        <div>
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Program</label>
                            <input value={config.program} disabled className="w-full px-4 py-3.5 bg-gray-50 rounded-2xl font-bold text-gray-500 cursor-not-allowed border border-gray-100" />
                        </div>
                        <div>
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Course</label>
                            <input value={config.course} disabled className="w-full px-4 py-3.5 bg-gray-50 rounded-2xl font-bold text-gray-500 cursor-not-allowed border border-gray-100" />
                        </div>
                        <div>
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Department</label>
                            <input value={config.department} disabled className="w-full px-4 py-3.5 bg-gray-50 rounded-2xl font-bold text-gray-500 cursor-not-allowed border border-gray-100" />
                        </div>
                        <div>
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Semester</label>
                            <select
                                value={config.semester}
                                onChange={e => setConfig(c => ({ ...c, semester: e.target.value, division: '' }))}
                                className="w-full px-4 py-3.5 bg-white border border-gray-200 rounded-2xl font-bold text-gray-700 outline-none focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all appearance-none cursor-pointer"
                            >
                                <option value="">Select Semester</option>
                                {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>Semester {s}</option>)}
                            </select>
                        </div>
                    </div>

                    {/* Row 2: Detailed config & Actions */}
                    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-12 gap-6 items-end pt-2">
                        <div className="lg:col-span-3">
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Division</label>
                            <select
                                value={config.division}
                                onChange={e => setConfig(c => ({ ...c, division: e.target.value }))}
                                disabled={!config.semester}
                                className="w-full px-4 py-3.5 bg-white border border-gray-200 rounded-2xl font-bold text-gray-700 outline-none focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all appearance-none disabled:opacity-50"
                            >
                                <option value="">Select Division</option>
                                {divisions.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                        </div>

                        <div className="lg:col-span-3">
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Slot Pattern</label>
                            <select
                                value={config.slotPattern}
                                onChange={e => setConfig(c => ({ ...c, slotPattern: e.target.value }))}
                                disabled={!isHOD}
                                className="w-full px-4 py-3.5 bg-white border border-gray-200 rounded-2xl font-bold text-gray-700 outline-none focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all appearance-none disabled:opacity-50"
                            >
                                <option value="A">Pattern A (7:30 AM Start)</option>
                                <option value="B">Pattern B (9:30 AM Start)</option>
                            </select>
                        </div>

                        <div className="lg:col-span-6">
                            <button
                                onClick={generateGrid}
                                disabled={loading || !config.semester || !config.division}
                                className="w-full py-4 bg-orange-500 text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-xl shadow-orange-500/20 hover:bg-orange-600 disabled:opacity-50 transition-all flex items-center justify-center gap-3"
                            >
                                {loading ? <FaSync className="animate-spin" /> : <FaCalendarAlt className="text-orange-200" />}
                                {loading ? 'Loading Existing Timetable...' : 'Load & Generate Grid'}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Pattern info */}
                {gridGenerated && (
                    <div className="mt-6 pt-6 border-t border-gray-100">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">
                            Pattern {config.slotPattern} Timings
                        </p>
                        <div className="flex flex-wrap gap-3">
                            {slots.map((s, i) => (
                                <span key={i} className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider bg-gradient-to-br ${SLOT_COLORS[i]} border`}>
                                    <span className={SLOT_TEXT_COLORS[i]}>{s.label}: {s.time}</span>
                                </span>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Timetable Grid */}
            {gridGenerated && (
                <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="bg-white rounded-[32px] shadow-2xl shadow-gray-200/50 border border-gray-100 overflow-hidden mb-8">
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[900px]">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-100">
                                        <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest w-28">Day</th>
                                        {slots.map((slot, i) => (
                                            <th key={i} className="px-3 py-4 text-center">
                                                <div className={`text-[10px] font-black uppercase tracking-widest ${SLOT_TEXT_COLORS[i]}`}>{slot.label}</div>
                                                <div className="text-[9px] text-gray-400 font-bold mt-0.5">{slot.time}</div>
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {schedule.map((dayObj, dayIdx) => (
                                        <tr key={dayObj.day} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="font-black text-gray-900 text-sm">{dayObj.day}</div>
                                                {dayObj.day === 'Saturday' && (
                                                    <div className="text-[9px] text-gray-400 font-bold">Even only</div>
                                                )}
                                            </td>
                                            {(dayObj.slots || []).map((slot, slotIdx) => {
                                                const key = `${dayIdx}-${slotIdx}`;
                                                const fac = facultyCache[key] || [];
                                                const isLabMerged = slotIdx > 0 && dayObj.slots[slotIdx - 1]?.isLab && dayObj.slots[slotIdx - 1]?.labSlotLength === 2;

                                                if (isLabMerged) return null; // hidden — merged into prev cell

                                                const isLabCell = slot.isLab;

                                                return (
                                                    <td
                                                        key={slotIdx}
                                                        colSpan={isLabCell ? 2 : 1}
                                                        className="px-2 py-3 align-top"
                                                    >
                                                        <div className={`rounded-2xl border p-3 min-h-[140px] bg-gradient-to-br ${slot.isEmpty ? 'from-gray-50 to-gray-50 border-gray-100' : SLOT_COLORS[slotIdx % 6]} transition-all`}>
                                                            {isHOD && !isViewMode ? (
                                                                <>
                                                                    {/* Subject dropdown */}
                                                                    <select
                                                                        value={slot.subject}
                                                                        onChange={e => updateSlot(dayIdx, slotIdx, 'subject', e.target.value)}
                                                                        className="w-full text-[10px] font-black border-none bg-white/70 rounded-xl px-2 py-1.5 mb-2 outline-none focus:ring-1 focus:ring-orange-400 appearance-none"
                                                                    >
                                                                        <option value="">Choose Subject</option>
                                                                        {subjects.map(s => <option key={s} value={s}>{s}</option>)}
                                                                    </select>

                                                                    {/* Faculty dropdown */}
                                                                    {slot.subject && (
                                                                        <select
                                                                            value={slot.teachingStaff}
                                                                            onChange={e => updateSlot(dayIdx, slotIdx, 'teachingStaff', e.target.value)}
                                                                            className="w-full text-[10px] font-bold border-none bg-white/70 rounded-xl px-2 py-1.5 mb-2 outline-none focus:ring-1 focus:ring-orange-400 appearance-none"
                                                                        >
                                                                            <option value="">Choose Faculty</option>
                                                                            {fac.length === 0 && <option disabled>No faculty assigned</option>}
                                                                            {fac.map(f => <option key={f._id} value={f._id}>{f.name}</option>)}
                                                                        </select>
                                                                    )}

                                                                    {/* Lab toggle */}
                                                                    {slotIdx < 5 && (
                                                                        <label className="flex items-center gap-1.5 cursor-pointer mt-1">
                                                                            <div
                                                                                onClick={() => updateSlot(dayIdx, slotIdx, 'isLab', !slot.isLab)}
                                                                                className={`w-7 h-4 rounded-full transition-colors ${slot.isLab ? 'bg-orange-500' : 'bg-gray-300'} flex items-center`}
                                                                            >
                                                                                <div className={`w-3 h-3 rounded-full bg-white shadow mx-0.5 transition-transform ${slot.isLab ? 'translate-x-3' : ''}`} />
                                                                            </div>
                                                                            <span className="text-[9px] font-black text-gray-400 uppercase tracking-wider flex items-center gap-1">
                                                                                <FaFlask size={8} /> Lab (2 slots)
                                                                            </span>
                                                                        </label>
                                                                    )}

                                                                    {!slot.isEmpty && (
                                                                        <button
                                                                            onClick={() => clearSlot(dayIdx, slotIdx)}
                                                                            className="mt-2 text-[9px] text-red-400 hover:text-red-600 font-black uppercase tracking-wider"
                                                                        >
                                                                            Clear
                                                                        </button>
                                                                    )}
                                                                </>
                                                            ) : (
                                                                /* View mode */
                                                                <div className="flex flex-col items-center justify-center h-full min-h-[100px] gap-1 text-center">
                                                                    {slot.isEmpty ? (
                                                                        <span className="text-[10px] text-gray-300 font-black">—</span>
                                                                    ) : (
                                                                        <>
                                                                            {slot.isLab && (
                                                                                <span className="px-2 py-0.5 bg-orange-500 text-white rounded-lg text-[8px] font-black uppercase tracking-widest mb-1 flex items-center gap-1">
                                                                                    <FaFlask size={7} /> Lab
                                                                                </span>
                                                                            )}
                                                                            {/* Subject */}
                                                                            <p className={`text-xs font-black ${SLOT_TEXT_COLORS[slotIdx % 6]}`}>{slot.subject}</p>
                                                                            {/* Faculty */}
                                                                            <p className="text-[10px] text-gray-500 font-bold">{slot.teachingStaffName}</p>
                                                                            {/* Room badge */}
                                                                            {slot.roomName && (
                                                                                <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-black mt-1 ${
                                                                                    slot.isLab ? 'bg-orange-100 text-orange-700' : 'bg-indigo-100 text-indigo-700'
                                                                                }`}>
                                                                                    <FaDoorOpen size={7} />{slot.roomName}
                                                                                </span>
                                                                            )}
                                                                            {/* Building */}
                                                                            {slot.buildingName && (
                                                                                <p className="text-[8px] text-gray-400 font-bold mt-0.5 flex items-center gap-0.5">
                                                                                    <FaBuilding size={6} /> {slot.buildingName}
                                                                                </p>
                                                                            )}
                                                                            {slot.isLab && (
                                                                                <p className="text-[9px] text-orange-500 font-black mt-0.5">
                                                                                    {slots[slotIdx]?.time} – {slots[slotIdx + 1]?.time?.split('–')[1]}
                                                                                </p>
                                                                            )}
                                                                        </>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Actions */}
                    {isHOD && !isViewMode && (
                        <div className="flex flex-wrap items-center gap-4 justify-end">
                            <button
                                onClick={() => setIsViewMode(true)}
                                className="flex items-center gap-2 px-6 py-3.5 bg-gray-100 text-gray-600 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-gray-200 transition-all"
                            >
                                Preview
                            </button>
                            <button
                                onClick={handleSaveDraft}
                                disabled={saving}
                                className="flex items-center gap-2 px-8 py-3.5 bg-blue-600 text-white rounded-2xl font-black text-xs uppercase tracking-[0.15em] shadow-lg shadow-blue-500/20 hover:bg-blue-700 disabled:opacity-50 transition-all"
                            >
                                <FaSave /> {saving ? 'Saving...' : 'Save Draft'}
                            </button>
                            <button
                                onClick={handlePublish}
                                disabled={publishing}
                                className="flex items-center gap-2 px-8 py-3.5 bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-2xl font-black text-xs uppercase tracking-[0.15em] shadow-lg shadow-orange-500/30 hover:from-orange-600 hover:to-orange-700 disabled:opacity-50 transition-all"
                            >
                                <FaUpload /> {publishing ? 'Publishing...' : 'Publish Timetable'}
                            </button>
                        </div>
                    )}

                    {isHOD && isViewMode && (
                        <div className="flex items-center justify-end gap-4">
                            <button
                                onClick={() => setIsViewMode(false)}
                                className="flex items-center gap-2 px-6 py-3.5 bg-orange-50 text-orange-600 border border-orange-200 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-orange-100 transition-all"
                            >
                                <FaEdit size={12} /> Edit Mode
                            </button>
                        </div>
                    )}
                </div>
            )}

            {!gridGenerated && (
                <div className="bg-white rounded-[40px] shadow-xl shadow-gray-200/50 border border-gray-100 p-16 text-center">
                    <div className="w-20 h-20 bg-orange-50 text-orange-400 rounded-3xl flex items-center justify-center mx-auto mb-6">
                        <FaCalendarAlt size={36} />
                    </div>
                    <h3 className="text-xl font-black text-gray-300 uppercase tracking-widest">No Timetable Loaded</h3>
                    <p className="text-sm text-gray-300 font-bold mt-2">Select Semester, Division &amp; Slot Pattern, then click Generate Grid.</p>
                </div>
            )}
        </div>
    );
};

export default DeptTimetable;
