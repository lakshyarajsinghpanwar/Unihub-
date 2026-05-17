import { useState, useEffect } from 'react';
import { FaUserCheck, FaCalendarAlt, FaClock, FaCheckCircle, FaTimesCircle, FaSave, FaCheckDouble, FaTimes, FaEdit, FaSync, FaFlask, FaLock } from 'react-icons/fa';
import axios from 'axios';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';

const API = 'http://localhost:5001/api/academic/attendance';

const SLOT_TIMINGS = {
    A: ['7:30–8:20','8:20–9:10','9:30–10:25','10:25–11:20','12:20–1:15','1:15–2:10'],
    B: ['9:30–10:25','10:25–11:20','12:20–1:15','1:15–2:10','2:30–3:25','3:25–4:20']
};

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

    const todayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()];

    useEffect(() => {
        fetchDailySlots();
    }, []);

    const fetchDailySlots = async () => {
        setLoadingSlots(true);
        try {
            const res = await axios.get(`${API}/daily-slots`, auth);
            setDaySlots(res.data);
        } catch (error) {
            toast.error('Failed to fetch scheduled slots');
        }
        setLoadingSlots(false);
    };

    const handleSelectSlot = async (slot) => {
        setSelectedSlot(slot);
        setLoadingDetails(true);
        setIsEditMode(false);
        setStudents([]);
        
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
                const existingRecords = sessionRes.data.records;
                const mappedRecords = {};
                existingRecords.forEach(r => {
                    mappedRecords[r.student._id || r.student] = r.status;
                });

                setStudents(existingRecords.map(r => ({
                    _id: r.student._id,
                    name: r.student.name,
                    rollNumber: r.rollNumber
                })));
                setAttendanceData(mappedRecords);
                
                // If not locked, allow entering edit mode
                if (!slot.isLocked) {
                    setIsEditMode(false); // Start in view mode
                }
            }
        } catch (error) {
            if (error.response?.status === 404) {
                // 2. Fetch student list for new attendance
                try {
                    const studentRes = await axios.get(`http://localhost:5001/api/users/students/${slot.division}`, auth);
                    setStudents(studentRes.data);
                    const initial = {};
                    studentRes.data.forEach(s => initial[s._id] = 'Absent');
                    setAttendanceData(initial);
                    setIsEditMode(true);
                } catch (err) {
                    toast.error('Failed to load student list');
                }
            } else {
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
        students.forEach(s => updated[s._id] = status);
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
            fetchDailySlots(); // Refresh slot status (locked/saved)
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to save attendance');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="max-w-7xl mx-auto py-10 px-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
                <div className="flex items-center gap-4">
                    <div className="p-4 bg-blue-600 text-white rounded-[24px] shadow-xl shadow-blue-500/20">
                        <FaUserCheck size={32} />
                    </div>
                    <div>
                        <h1 className="text-4xl font-black text-gray-900 tracking-tight">Attendance Management</h1>
                        <p className="text-gray-400 font-bold mt-1 uppercase text-xs tracking-[0.2em]">{todayName} · Timetable-based Marking</p>
                    </div>
                </div>
            </div>

            {loadingSlots ? (
                <div className="flex flex-col items-center justify-center h-64 bg-white rounded-[40px] border border-gray-100 shadow-sm">
                    <FaSync className="animate-spin text-blue-500 text-3xl mb-4" />
                    <p className="text-gray-400 font-black text-xs uppercase tracking-widest">Fetching your schedule...</p>
                </div>
            ) : daySlots.length === 0 ? (
                <div className="bg-white p-20 rounded-[40px] shadow-2xl shadow-gray-200/50 border border-gray-100 text-center">
                    <div className="w-24 h-24 bg-gray-50 rounded-[32px] flex items-center justify-center mx-auto mb-6 text-gray-200">
                        <FaCalendarAlt size={48} />
                    </div>
                    <h2 className="text-2xl font-black text-gray-400 mb-2">No Scheduled Slots Today</h2>
                    <p className="text-gray-400 font-medium">You don't have any classes assigned in the published timetable for today.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                    {/* Left Side: Daily Slots List */}
                    <div className="lg:col-span-4 space-y-4">
                        <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-6 px-2 flex items-center justify-between">
                            Today's Schedule
                            <span className="bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">{daySlots.length} Slots</span>
                        </h3>
                        <div className="grid grid-cols-1 gap-4">
                            {daySlots.map((slot, idx) => {
                                const isSelected = selectedSlot?.slotNumber === slot.slotNumber && selectedSlot?.division === slot.division;
                                const timings = SLOT_TIMINGS[slot.slotPattern] || SLOT_TIMINGS.A;
                                const timeRange = `${timings[slot.slotNumber - 1].split('–')[0]} – ${timings[slot.slotEnd - 1].split('–')[1]}`;
                                
                                return (
                                    <button
                                        key={idx}
                                        onClick={() => handleSelectSlot(slot)}
                                        className={`w-full group text-left p-6 rounded-[32px] border-2 transition-all duration-300 relative overflow-hidden ${
                                            isSelected 
                                            ? 'bg-blue-600 border-blue-600 shadow-2xl shadow-blue-500/40 text-white translate-x-2' 
                                            : 'bg-white border-gray-50 hover:border-blue-100 shadow-xl shadow-gray-100/50 text-gray-900 group-hover:-translate-y-1'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between mb-4">
                                            <div className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest ${
                                                isSelected ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-600'
                                            }`}>
                                                Slot {slot.slotNumber}{slot.isLab ? `-${slot.slotEnd}` : ''}
                                            </div>
                                            {slot.attendanceId && (
                                                <div className={`flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest ${
                                                    isSelected ? 'text-white' : slot.isLocked ? 'text-red-500' : 'text-green-500'
                                                }`}>
                                                    {slot.isLocked ? <FaLock size={10} /> : <FaCheckCircle size={10} />}
                                                    {slot.isLocked ? 'Locked' : 'Marked'}
                                                </div>
                                            )}
                                        </div>
                                        <h4 className="text-lg font-black leading-tight mb-2 group-hover:underline italic">
                                            {slot.subject}
                                        </h4>
                                        <div className="flex items-center gap-4 text-xs font-bold opacity-70">
                                            <div className="flex items-center gap-1.5"><FaClock className="shrink-0" /> {timeRange}</div>
                                            <div className="flex items-center gap-1.5"><FaUserCheck className="shrink-0" /> {slot.division}</div>
                                        </div>
                                        {slot.isLab && (
                                            <div className={`absolute -right-4 -bottom-4 opacity-10 ${isSelected ? 'text-white' : 'text-orange-500'}`}>
                                                <FaFlask size={80} />
                                            </div>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Right Side: Attendance Form */}
                    <div className="lg:col-span-8">
                        {!selectedSlot ? (
                            <div className="h-full min-h-[500px] border-4 border-dashed border-gray-100 rounded-[50px] flex flex-col items-center justify-center text-center p-12">
                                <div className="w-20 h-20 bg-gray-50 rounded-[28px] flex items-center justify-center mb-6 text-gray-200">
                                    <FaSync className="animate-pulse" size={32} />
                                </div>
                                <h3 className="text-xl font-black text-gray-300">Select a slot to start marking</h3>
                                <p className="text-gray-400 mt-2 max-w-xs mx-auto">Click on any scheduled class from the left list to load the student registry.</p>
                            </div>
                        ) : loadingDetails ? (
                            <div className="h-full min-h-[500px] bg-white rounded-[50px] shadow-sm flex flex-col items-center justify-center">
                                <FaSync className="animate-spin text-blue-500 text-3xl mb-4" />
                                <p className="text-gray-400 font-black text-xs uppercase tracking-widest tracking-[0.2em] animate-pulse">Loading Student Records...</p>
                            </div>
                        ) : (
                            <div className="animate-in fade-in slide-in-from-right-8 duration-500">
                                <div className="flex items-center justify-between mb-8">
                                    <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">
                                        Student List · {selectedSlot.division} · {students.length} Students
                                    </h3>
                                    <div className="flex items-center gap-3">
                                        {!isEditMode && !selectedSlot.isLocked && (
                                            <button onClick={() => setIsEditMode(true)} className="flex items-center gap-2 px-6 py-2.5 bg-blue-50 text-blue-600 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-blue-600 hover:text-white transition-all border border-blue-100">
                                                <FaEdit /> Edit Attendance
                                            </button>
                                        )}
                                        {isEditMode && (
                                            <>
                                                <button onClick={() => markAll('Present')} className="flex items-center gap-2 px-6 py-2.5 bg-green-50 text-green-600 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-green-600 hover:text-white transition-all border border-green-100">
                                                    <FaCheckDouble /> All Present
                                                </button>
                                                <button onClick={() => markAll('Absent')} className="flex items-center gap-2 px-6 py-2.5 bg-red-50 text-red-600 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-red-600 hover:text-white transition-all border border-red-100">
                                                    <FaTimes /> All Absent
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>

                                <div className="bg-white rounded-[40px] shadow-2xl shadow-gray-200/50 border border-gray-100 overflow-hidden min-h-[500px] flex flex-col">
                                    <div className="flex-1 overflow-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead className="sticky top-0 z-10">
                                                <tr className="bg-gray-50 border-b border-gray-100">
                                                    <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Roll No</th>
                                                    <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Student Name</th>
                                                    <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-50 text-sm font-bold text-gray-700">
                                                {students.map((student) => (
                                                    <tr key={student._id} className="hover:bg-blue-50/20 transition-colors group">
                                                        <td className="px-10 py-5 font-black text-blue-600">{student.rollNumber}</td>
                                                        <td className="px-10 py-5 text-gray-900 font-black">{student.name}</td>
                                                        <td className="px-10 py-5">
                                                            <div className="flex items-center justify-center gap-4">
                                                                <button
                                                                    onClick={() => handleMarkStatus(student._id, 'Present')}
                                                                    disabled={!isEditMode}
                                                                    className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl transition-all duration-300 ${
                                                                        attendanceData[student._id] === 'Present'
                                                                        ? 'bg-green-500 text-white shadow-lg shadow-green-500/30 ring-4 ring-green-500/10'
                                                                        : 'bg-gray-50 text-gray-300 hover:bg-green-50 hover:text-green-500 opacity-50'
                                                                    } disabled:cursor-default`}
                                                                >
                                                                    <FaCheckCircle /> <span className="text-[10px] uppercase tracking-widest italic">Present</span>
                                                                </button>
                                                                <button
                                                                    onClick={() => handleMarkStatus(student._id, 'Absent')}
                                                                    disabled={!isEditMode}
                                                                    className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl transition-all duration-300 ${
                                                                        attendanceData[student._id] === 'Absent'
                                                                        ? 'bg-red-500 text-white shadow-lg shadow-red-500/30 ring-4 ring-red-500/10'
                                                                        : 'bg-gray-50 text-gray-300 hover:bg-red-50 hover:text-red-500 opacity-50'
                                                                    } disabled:cursor-default`}
                                                                >
                                                                    <FaTimesCircle /> <span className="text-[10px] uppercase tracking-widest italic">Absent</span>
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    <div className="p-10 bg-gray-50 border-t border-gray-100 flex flex-col md:flex-row items-center justify-between gap-8 mt-auto">
                                        <div className="flex items-center gap-4">
                                            <div className={`p-3 rounded-2xl ${selectedSlot.isLocked ? 'bg-red-100 text-red-500' : 'bg-blue-100 text-blue-600'}`}>
                                                {selectedSlot.isLocked ? <FaLock size={20} /> : <FaClock size={20} />}
                                            </div>
                                            <div className="text-gray-400 text-[11px] font-bold italic leading-tight">
                                                {selectedSlot.isLocked ? (
                                                    <span className="text-red-500 uppercase tracking-widest block not-italic font-black mb-1">Editing Expired</span>
                                                ) : isEditMode ? (
                                                    <span className="text-blue-600 uppercase tracking-widest block not-italic font-black mb-1">Now Editing</span>
                                                ) : (
                                                    <span className="text-green-600 uppercase tracking-widest block not-italic font-black mb-1">Attendance Registered</span>
                                                )}
                                                {selectedSlot.isLocked 
                                                    ? 'Changes are permanently locked after 30 hours for security.' 
                                                    : 'Modification allowed for 30 hours from first registration.'}
                                            </div>
                                        </div>
                                        
                                        {isEditMode && (
                                            <button
                                                onClick={handleSave}
                                                disabled={isSaving}
                                                className="flex items-center gap-4 px-12 py-5 bg-gray-900 text-white rounded-[24px] font-black text-xs uppercase tracking-[0.2em] shadow-2xl hover:bg-black active:scale-[0.98] transition-all disabled:opacity-50"
                                            >
                                                {isSaving ? <FaSync className="animate-spin" /> : <FaSave />}
                                                {isSaving ? 'Processing...' : 'Save Attendance'}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default FacultyAttendance;

