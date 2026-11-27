import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import {
    FaUserCheck, FaCalendarAlt, FaClock, FaCheckCircle,
    FaTimesCircle, FaSave, FaCheckDouble, FaTimes, FaEdit,
    FaSync, FaFlask, FaLock, FaSearch, FaInfoCircle, FaSpinner
} from 'react-icons/fa';
import axios from 'axios';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';

const API = `${API_BASE_URL}/api/academic/attendance`;

const SLOT_TIMINGS = {
    A: ['7:30–8:20', '8:20–9:10', '9:30–10:25', '10:25–11:20', '12:20–1:15', '1:15–2:10'],
    B: ['9:30–10:25', '10:25–11:20', '12:20–1:15', '1:15–2:10', '2:30–3:25', '3:25–4:20']
};

// ─── SUBCOMPONENT: AttendanceHeader ─────────────────────────────────────────
const AttendanceHeader = ({ user, todayName, formattedDate }) => {
    return (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center flex-shrink-0">
                    <FaUserCheck size={18} />
                </div>
                <div>
                    <h1 className="text-xl font-bold text-slate-900 tracking-tight">Attendance Management</h1>
                    <p className="text-xs text-slate-500 font-medium">
                        {todayName}, {formattedDate} • Timetable-based marking
                    </p>
                </div>
            </div>

            <div className="text-xs text-slate-500 font-medium sm:text-right">
                {user?.name && <span className="font-semibold text-slate-800">{user.name}</span>}
                {user?.facultyPosition && <span> • {user.facultyPosition}</span>}
                {user?.department && <div className="text-[11px] text-slate-400">{user.department}</div>}
            </div>
        </div>
    );
};

// ─── SUBCOMPONENT: DailySchedule (Horizontal Session Selector) ──────────────
const DailySchedule = ({ daySlots, selectedSlot, onSelectSlot }) => {
    return (
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 mb-4 shadow-xs">
            <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Today's Classes</span>
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-100 rounded-full text-[11px] font-bold">
                        {daySlots.length} {daySlots.length === 1 ? 'Slot' : 'Slots'}
                    </span>
                </div>
                <span className="text-[11px] text-slate-400">Click a session to view or mark attendance</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {daySlots.map((slot, idx) => {
                    const isSelected = selectedSlot?.slotNumber === slot.slotNumber && selectedSlot?.division === slot.division;
                    const timings = SLOT_TIMINGS[slot.slotPattern] || SLOT_TIMINGS.A;
                    const startTime = timings[slot.slotNumber - 1]?.split('–')[0] || '';
                    const endTime = timings[slot.slotEnd - 1]?.split('–')[1] || '';
                    const timeRange = startTime && endTime ? `${startTime}–${endTime}` : `Slot ${slot.slotNumber}`;

                    return (
                        <button
                            key={idx}
                            type="button"
                            onClick={() => onSelectSlot(slot)}
                            className={`group relative text-left p-2.5 rounded-lg border transition-all duration-150 flex flex-col justify-between ${
                                isSelected
                                    ? 'bg-blue-50/70 border-blue-500 ring-1 ring-blue-500 text-slate-900 shadow-xs'
                                    : 'bg-white border-slate-200 hover:border-blue-300 hover:bg-slate-50/60 text-slate-800'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-1 mb-1.5 w-full">
                                <div className="flex items-center gap-1.5">
                                    <span className={`px-1.5 py-0.5 rounded text-[10.5px] font-bold uppercase tracking-wider ${
                                        isSelected
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-slate-100 text-slate-700 border border-slate-200/80'
                                    }`}>
                                        Slot {slot.slotNumber}{slot.isLab ? `-${slot.slotEnd}` : ''}
                                    </span>
                                    {slot.isLab && (
                                        <span className="flex items-center gap-0.5 text-[10.5px] font-semibold text-amber-700 bg-amber-50 px-1 py-0.5 rounded border border-amber-200/80">
                                            <FaFlask size={9} /> Lab
                                        </span>
                                    )}
                                </div>

                                {slot.attendanceId ? (
                                    <span className={`flex items-center gap-1 text-[10px] font-bold ${
                                        slot.isLocked ? 'text-rose-600' : 'text-emerald-700'
                                    }`}>
                                        {slot.isLocked ? <FaLock size={9} /> : <FaCheckCircle size={9} />}
                                        {slot.isLocked ? 'Locked' : 'Marked'}
                                    </span>
                                ) : (
                                    <span className="text-[10px] font-medium text-slate-400">
                                        Pending
                                    </span>
                                )}
                            </div>

                            <div className="font-bold text-xs text-slate-900 truncate mb-1" title={slot.subject}>
                                {slot.subject}
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-slate-500">
                                <span className="flex items-center gap-1">
                                    <FaClock size={10} className="text-slate-400" />
                                    {timeRange}
                                </span>
                                <span className="font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.2 rounded">
                                    {slot.division}
                                </span>
                            </div>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

// ─── SUBCOMPONENT: AttendanceStatusControl (Segmented Control) ──────────────
const AttendanceStatusControl = ({ studentId, currentStatus, isEditMode, onMarkStatus }) => {
    if (!isEditMode) {
        return (
            <div className="flex items-center justify-end">
                {currentStatus === 'Present' ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <FaCheckCircle size={11} className="text-emerald-600" /> Present
                    </span>
                ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                        <FaTimesCircle size={11} className="text-rose-600" /> Absent
                    </span>
                )}
            </div>
        );
    }

    return (
        <div className="inline-flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50/80">
            <button
                type="button"
                onClick={() => onMarkStatus(studentId, 'Present')}
                className={`flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                    currentStatus === 'Present'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-emerald-700 hover:bg-emerald-50'
                }`}
                title="Mark Present"
            >
                <FaCheckCircle size={11} /> Present
            </button>
            <button
                type="button"
                onClick={() => onMarkStatus(studentId, 'Absent')}
                className={`flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                    currentStatus === 'Absent'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-rose-700 hover:bg-rose-50'
                }`}
                title="Mark Absent"
            >
                <FaTimesCircle size={11} /> Absent
            </button>
        </div>
    );
};

// ─── SUBCOMPONENT: AttendanceToolbar ─────────────────────────────────────────
const AttendanceToolbar = ({
    selectedSlot,
    studentsCount,
    presentCount,
    absentCount,
    searchTerm,
    setSearchTerm,
    isEditMode,
    setIsEditMode,
    onMarkAll
}) => {
    return (
        <div className="p-3 border-b border-slate-200 bg-slate-50/60 flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Left: Title + Search */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Students</span>
                    <span className="px-2 py-0.5 bg-slate-200 text-slate-700 text-[11px] font-bold rounded-full">
                        {studentsCount}
                    </span>
                    <span className="text-xs font-medium text-slate-400">
                        ({selectedSlot.division})
                    </span>
                </div>

                <div className="relative w-full sm:w-56">
                    <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                    <input
                        type="text"
                        placeholder="Search student or roll..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full h-8 pl-7 pr-2.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors"
                    />
                </div>
            </div>

            {/* Right: Summary chips & Actions */}
            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5">
                {/* Status Summary */}
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                        Present: {presentCount}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200/80">
                        Absent: {absentCount}
                    </span>
                </div>

                {/* Mode Actions */}
                <div className="flex items-center gap-1.5">
                    {!isEditMode && !selectedSlot.isLocked && (
                        <button
                            type="button"
                            onClick={() => setIsEditMode(true)}
                            className="flex items-center gap-1.5 px-3 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg text-xs font-bold transition-colors shadow-2xs"
                        >
                            <FaEdit className="text-blue-600" size={11} /> Edit Attendance
                        </button>
                    )}

                    {isEditMode && (
                        <>
                            <button
                                type="button"
                                onClick={() => onMarkAll('Present')}
                                className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold transition-colors"
                                title="Mark all displayed students present"
                            >
                                <FaCheckDouble size={11} /> All Present
                            </button>
                            <button
                                type="button"
                                onClick={() => onMarkAll('Absent')}
                                className="flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition-colors"
                                title="Mark all displayed students absent"
                            >
                                <FaTimes size={11} /> All Absent
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

// ─── SUBCOMPONENT: AttendanceTable ───────────────────────────────────────────
const AttendanceTable = ({ students, attendanceData, isEditMode, onMarkStatus }) => {
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
                <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="py-2.5 px-4 w-24">Roll No</th>
                        <th className="py-2.5 px-4">Student Name</th>
                        <th className="py-2.5 px-4 text-right w-48">Attendance</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-medium">
                    {students.map((student, index) => {
                        const status = attendanceData[student._id] || 'Absent';
                        const isEven = index % 2 === 0;

                        return (
                            <tr
                                key={student._id}
                                className={`transition-colors hover:bg-slate-50/80 ${isEven ? 'bg-white' : 'bg-slate-50/30'}`}
                            >
                                <td className="py-2 px-4 font-bold text-blue-600">
                                    {student.rollNumber}
                                </td>
                                <td className="py-2 px-4 font-semibold text-slate-900">
                                    {student.name}
                                </td>
                                <td className="py-2 px-4 text-right">
                                    <AttendanceStatusControl
                                        studentId={student._id}
                                        currentStatus={status}
                                        isEditMode={isEditMode}
                                        onMarkStatus={onMarkStatus}
                                    />
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

// ─── SUBCOMPONENT: AttendanceFooterBar ──────────────────────────────────────
const AttendanceFooterBar = ({ selectedSlot, isEditMode, isSaving, onSave }) => {
    return (
        <div className="p-3 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row items-center justify-between gap-3">
            {/* Editing Window Info */}
            <div className="flex items-center gap-2 text-xs text-slate-600">
                {selectedSlot.isLocked ? (
                    <>
                        <FaLock className="text-rose-500 flex-shrink-0" size={13} />
                        <span className="text-rose-700 font-medium">
                            <strong>Editing Expired:</strong> Attendance is permanently locked after 30 hours for security.
                        </span>
                    </>
                ) : isEditMode ? (
                    <>
                        <FaInfoCircle className="text-blue-600 flex-shrink-0" size={13} />
                        <span>
                            <strong>Editing Window:</strong> Modification allowed for 30 hours from first registration.
                        </span>
                    </>
                ) : (
                    <>
                        <FaCheckCircle className="text-emerald-600 flex-shrink-0" size={13} />
                        <span className="text-emerald-800 font-medium">
                            <strong>Attendance Registered:</strong> Saved in records. Click "Edit Attendance" to modify.
                        </span>
                    </>
                )}
            </div>

            {/* Save Button */}
            {isEditMode && (
                <div className="w-full sm:w-auto flex justify-end">
                    <button
                        type="button"
                        onClick={onSave}
                        disabled={isSaving || !selectedSlot}
                        className="w-full sm:w-auto h-9 px-5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg shadow-xs transition-all flex items-center justify-center gap-2"
                    >
                        {isSaving ? <FaSpinner className="animate-spin text-xs" /> : <FaSave size={12} />}
                        <span>{isSaving ? 'Saving Attendance...' : 'Save Attendance'}</span>
                    </button>
                </div>
            )}
        </div>
    );
};

// ─── MAIN COMPONENT: FacultyAttendance ──────────────────────────────────────
const FacultyAttendance = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const auth = { headers: { Authorization: `Bearer ${token}` } };

    const [daySlots, setDaySlots] = useState([]);
    const [selectedSlot, setSelectedSlot] = useState(null);
    const [students, setStudents] = useState([]);
    const [attendanceData, setAttendanceData] = useState({}); // { studentId: 'Present' | 'Absent' }
    const [loadingSlots, setLoadingSlots] = useState(true);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    const todayDateObj = new Date();
    const todayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][todayDateObj.getDay()];
    const formattedDate = todayDateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

    useEffect(() => {
        fetchDailySlots(true);
    }, []);

    const fetchDailySlots = async (autoSelect = false) => {
        setLoadingSlots(true);
        try {
            const res = await axios.get(`${API}/daily-slots`, auth);
            const slots = res.data || [];
            setDaySlots(slots);

            if (autoSelect && slots.length > 0) {
                handleSelectSlot(slots[0]);
            } else if (selectedSlot) {
                // Refresh currently selected slot metadata
                const refreshed = slots.find(s => s.slotNumber === selectedSlot.slotNumber && s.division === selectedSlot.division);
                if (refreshed) setSelectedSlot(refreshed);
            }
        } catch (error) {
            console.error('Failed to fetch scheduled slots:', error);
            toast.error('Failed to fetch scheduled slots');
        } finally {
            setLoadingSlots(false);
        }
    };

    const handleSelectSlot = async (slot) => {
        setSelectedSlot(slot);
        setLoadingDetails(true);
        setIsEditMode(false);
        setStudents([]);
        setSearchTerm('');

        try {
            // 1. Try to fetch existing attendance for this slot
            const sessionRes = await axios.get(`${API}/session`, {
                params: {
                    date: new Date().toISOString().split('T')[0],
                    division: slot.division,
                    subject: slot.subject,
                    slotNumber: slot.slotNumber
                },
                ...auth
            });

            if (sessionRes.data) {
                const existingRecords = sessionRes.data.records || [];
                const mappedRecords = {};
                existingRecords.forEach(r => {
                    const studentId = r.student?._id || r.student;
                    mappedRecords[studentId] = r.status;
                });

                setStudents(existingRecords.map(r => ({
                    _id: r.student?._id || r.student,
                    name: r.student?.name || 'Student',
                    rollNumber: r.rollNumber
                })));
                setAttendanceData(mappedRecords);

                // If not locked, start in view mode
                if (!slot.isLocked) {
                    setIsEditMode(false);
                }
            }
        } catch (error) {
            if (error.response?.status === 404) {
                // 2. Fetch student list for new attendance
                try {
                    const studentRes = await axios.get(`${API_BASE_URL}/api/users/students/${slot.division}`, auth);
                    const stuList = studentRes.data || [];
                    setStudents(stuList);
                    const initial = {};
                    stuList.forEach(s => initial[s._id] = 'Absent');
                    setAttendanceData(initial);
                    setIsEditMode(true);
                } catch (err) {
                    console.error('Failed to load student list:', err);
                    toast.error('Failed to load student list');
                }
            } else {
                console.error('Error checking attendance status:', error);
                toast.error('Error checking attendance status');
            }
        } finally {
            setLoadingDetails(false);
        }
    };

    const handleMarkStatus = (studentId, status) => {
        if (!isEditMode) return;
        setAttendanceData(prev => ({ ...prev, [studentId]: status }));
    };

    const markAll = (status) => {
        if (!isEditMode) return;
        const updated = {};
        students.forEach(s => {
            updated[s._id] = status;
        });
        setAttendanceData(updated);
    };

    const handleSave = async () => {
        if (!isEditMode || isSaving || !selectedSlot) return;

        setIsSaving(true);
        try {
            const records = students.map(s => ({
                student: s._id,
                rollNumber: s.rollNumber,
                status: attendanceData[s._id] || 'Absent'
            }));

            await axios.post(API, {
                date: new Date().toISOString().split('T')[0],
                division: selectedSlot.division,
                subject: selectedSlot.subject,
                slotNumber: selectedSlot.slotNumber,
                slotEnd: selectedSlot.slotEnd,
                isLab: selectedSlot.isLab,
                records,
                semester: selectedSlot.semester
            }, auth);

            toast.success('Attendance saved successfully');
            setIsEditMode(false);
            fetchDailySlots(false); // Refresh slot status (locked/saved)
        } catch (error) {
            console.error('Failed to save attendance:', error);
            toast.error(error.response?.data?.message || 'Failed to save attendance');
        } finally {
            setIsSaving(false);
        }
    };

    // Filter students by search term
    const filteredStudents = students.filter(s =>
        s.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        String(s.rollNumber || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    const presentCount = students.filter(s => attendanceData[s._id] === 'Present').length;
    const absentCount = students.filter(s => attendanceData[s._id] === 'Absent').length;

    return (
        <div className="max-w-6xl mx-auto py-6 px-4 pb-24 font-sans text-slate-800">
            {/* Compact Header */}
            <AttendanceHeader
                user={user}
                todayName={todayName}
                formattedDate={formattedDate}
            />

            {/* Daily Schedule / Session Selector */}
            {loadingSlots ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 mb-4 shadow-xs flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
                    <FaSpinner className="animate-spin text-blue-600" size={20} />
                    <span>Loading today's schedule...</span>
                </div>
            ) : daySlots.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 mb-4 shadow-xs text-center">
                    <FaCalendarAlt className="mx-auto text-slate-300 mb-2" size={28} />
                    <h2 className="text-sm font-bold text-slate-700">No Scheduled Slots Today</h2>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                        You have no classes assigned in the published timetable for today ({todayName}).
                    </p>
                </div>
            ) : (
                <DailySchedule
                    daySlots={daySlots}
                    selectedSlot={selectedSlot}
                    onSelectSlot={handleSelectSlot}
                />
            )}

            {/* Main Student Attendance Workspace */}
            {selectedSlot && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                    {/* Toolbar */}
                    <AttendanceToolbar
                        selectedSlot={selectedSlot}
                        studentsCount={students.length}
                        presentCount={presentCount}
                        absentCount={absentCount}
                        searchTerm={searchTerm}
                        setSearchTerm={setSearchTerm}
                        isEditMode={isEditMode}
                        setIsEditMode={setIsEditMode}
                        onMarkAll={markAll}
                    />

                    {/* Table Body or Loading */}
                    {loadingDetails ? (
                        <div className="py-14 flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
                            <FaSpinner className="animate-spin text-blue-600" size={20} />
                            <span>Loading student registry for {selectedSlot.division}...</span>
                        </div>
                    ) : filteredStudents.length === 0 ? (
                        <div className="py-12 text-center text-slate-400 text-xs">
                            <p className="font-semibold text-slate-600">
                                {searchTerm ? 'No students match your search criteria' : 'No students found for this division'}
                            </p>
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    className="mt-1 text-blue-600 hover:underline font-medium"
                                >
                                    Clear search filter
                                </button>
                            )}
                        </div>
                    ) : (
                        <AttendanceTable
                            students={filteredStudents}
                            attendanceData={attendanceData}
                            isEditMode={isEditMode}
                            onMarkStatus={handleMarkStatus}
                        />
                    )}

                    {/* Footer Info & Save Bar */}
                    <AttendanceFooterBar
                        selectedSlot={selectedSlot}
                        isEditMode={isEditMode}
                        isSaving={isSaving}
                        onSave={handleSave}
                    />
                </div>
            )}
        </div>
    );
};

export default FacultyAttendance;
