import { useState, useEffect } from 'react';
import { FaUserCheck, FaCalendarAlt, FaClock, FaCheckCircle, FaTimesCircle, FaSave, FaCheckDouble, FaTimes, FaEdit } from 'react-icons/fa';
import axios from 'axios';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';

const FacultyAttendance = () => {
    const { user } = useAuth();
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [subject, setSubject] = useState('');
    const [division, setDivision] = useState('');
    const [semester, setSemester] = useState('');
    const [slot, setSlot] = useState('');
    const [students, setStudents] = useState([]);
    const [attendanceData, setAttendanceData] = useState({}); // { studentId: 'Present' | 'Absent' }
    const [loading, setLoading] = useState(false);
    const [isLocked, setIsLocked] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (user?.subjects?.length > 0) setSubject(user.subjects[0]);
        if (user?.divisions?.length > 0) setDivision(user.divisions[0]);
    }, [user]);

    const handleLoadList = async () => {
        if (!date || !subject || !division || !slot || !semester) {
            toast.error('Please select all filters including Semester');
            return;
        }

        setLoading(true);
        setIsLocked(false);
        setIsEditMode(false);
        try {
            // 1. Try to fetch existing attendance for this session
            const sessionRes = await axios.get(`http://localhost:5001/api/academic/attendance/session`, {
                params: { date, division, subject, slotNumber: slot }
            });

            if (sessionRes.data) {
                // If exists, load it
                const existingRecords = sessionRes.data.records;
                const mappedRecords = {};
                existingRecords.forEach(r => {
                    mappedRecords[r.student._id || r.student] = r.status;
                });

                // Fetch student names if not already in sessionRes (sessionRes uses populate)
                setStudents(existingRecords.map(r => ({
                    _id: r.student._id,
                    name: r.student.name,
                    rollNumber: r.rollNumber
                })));
                setAttendanceData(mappedRecords);

                // Check lock status (30 hours)
                const createdTime = new Date(sessionRes.data.createdAt);
                const hoursDiff = (new Date() - createdTime) / (1000 * 60 * 60);
                if (hoursDiff > 30) {
                    setIsLocked(true);
                    toast.info('Attendance is locked (past 30 hours)');
                } else {
                    toast.info('Existing attendance loaded. Click "Edit" to make changes.');
                }
            }
        } catch (error) {
            if (error.response?.status === 404) {
                // 2. If no record, fetch students of that division
                try {
                    const studentRes = await axios.get(`http://localhost:5001/api/users/students/${division}`);
                    setStudents(studentRes.data);

                    // Initialize everyone as absent or unselected? Usually unselected or absent.
                    // Request implies choosing between present/absent.
                    const initial = {};
                    studentRes.data.forEach(s => {
                        initial[s._id] = 'Absent'; // Default to Absent
                    });
                    setAttendanceData(initial);
                    setIsEditMode(true); // New records are always in edit mode
                } catch (err) {
                    toast.error('Failed to load student list');
                }
            } else {
                toast.error(error.response?.data?.message || 'Error checking attendance session');
            }
        } finally {
            setLoading(false);
        }
    };

    const handleMarkStatus = (studentId, status) => {
        if (isLocked || !isEditMode) return;
        setAttendanceData(prev => ({ ...prev, [studentId]: status }));
    };

    const markAll = (status) => {
        if (isLocked || !isEditMode) return;
        const updated = {};
        students.forEach(s => {
            updated[s._id] = status;
        });
        setAttendanceData(updated);
    };

    const handleSave = async () => {
        if (isLocked || !isEditMode) return;
        if (students.length === 0) return;

        setIsSaving(true);
        try {
            const records = students.map(s => ({
                student: s._id,
                rollNumber: s.rollNumber,
                status: attendanceData[s._id] || 'Absent'
            }));

            await axios.post(`http://localhost:5001/api/academic/attendance`, {
                date,
                division,
                subject,
                slotNumber: slot,
                records,
                semester: parseInt(semester)
            });

            toast.success('Attendance saved successfully');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to save attendance');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="max-w-7xl mx-auto py-10 px-4">
            <h1 className="text-3xl font-black text-gray-900 mb-8 flex items-center gap-4">
                <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-lg shadow-blue-500/20">
                    <FaUserCheck size={28} />
                </div>
                Attendance Management
            </h1>

            {/* Selectors Card */}
            <div className="bg-white p-8 rounded-[40px] shadow-2xl shadow-gray-200/50 border border-gray-100 mb-10 overflow-hidden relative">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 items-end">
                    <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 pl-1">Date</label>
                        <div className="relative group">
                            <FaCalendarAlt className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-blue-500 transition-colors" />
                            <input
                                type="date"
                                value={date}
                                disabled
                                className="w-full pl-12 pr-4 py-3 bg-gray-100 border border-gray-100 rounded-2xl outline-none transition-all font-bold text-gray-500 cursor-not-allowed"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 pl-1">Semester</label>
                        <select
                            value={semester}
                            onChange={(e) => setSemester(e.target.value)}
                            className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all font-bold text-gray-700 appearance-none"
                        >
                            <option value="">Select Semester</option>
                            {[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>Semester {s}</option>)}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 pl-1">Subject</label>
                        <select
                            value={subject}
                            onChange={(e) => setSubject(e.target.value)}
                            className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all font-bold text-gray-700 appearance-none"
                        >
                            {user?.subjects?.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 pl-1">Division</label>
                        <select
                            value={division}
                            onChange={(e) => setDivision(e.target.value)}
                            className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all font-bold text-gray-700 appearance-none"
                        >
                            {user?.divisions?.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 pl-1">Slot Number (1-6)</label>
                        <div className="relative group">
                            <FaClock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-blue-500 transition-colors" />
                            <select
                                value={slot}
                                onChange={(e) => setSlot(e.target.value)}
                                className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all font-bold text-gray-700 appearance-none"
                            >
                                <option value="">Select Slot</option>
                                {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>Slot {n}</option>)}
                            </select>
                        </div>
                    </div>

                    <button
                        onClick={handleLoadList}
                        disabled={loading}
                        className="w-full py-3.5 bg-blue-600 text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-lg shadow-blue-500/20 hover:bg-blue-700 active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                        {loading ? 'Loading...' : 'Fetch List'}
                    </button>
                </div>
            </div>

            {students.length > 0 && (
                <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                            <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-lg text-[10px] font-black uppercase tracking-widest border border-blue-100">
                                {division}
                            </span>
                            <span className="px-3 py-1 bg-purple-50 text-purple-600 rounded-lg text-[10px] font-black uppercase tracking-widest border border-purple-100">
                                {subject}
                            </span>
                            <span className="px-3 py-1 bg-orange-50 text-orange-600 rounded-lg text-[10px] font-black uppercase tracking-widest border border-orange-100">
                                Slot {slot}
                            </span>
                        </div>
                        <div className="flex items-center gap-3">
                            {!isEditMode && !isLocked && (
                                <button
                                    onClick={() => setIsEditMode(true)}
                                    className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-blue-600 hover:text-white transition-all border border-blue-100"
                                >
                                    <FaEdit size={12} /> Edit Attendance
                                </button>
                            )}
                            <button
                                onClick={() => markAll('Present')}
                                disabled={isLocked || !isEditMode}
                                className="flex items-center gap-2 px-4 py-2 bg-green-50 text-green-600 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-green-600 hover:text-white transition-all border border-green-100 disabled:opacity-30"
                            >
                                <FaCheckDouble /> Mark All Present
                            </button>
                            <button
                                onClick={() => markAll('Absent')}
                                disabled={isLocked || !isEditMode}
                                className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-red-600 hover:text-white transition-all border border-red-100 disabled:opacity-30"
                            >
                                <FaTimes /> Mark All Absent
                            </button>
                        </div>
                    </div>

                    <div className="bg-white rounded-[40px] shadow-2xl shadow-gray-200/50 border border-gray-100 overflow-hidden">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-100">
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Roll No</th>
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Student Name</th>
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 text-sm font-bold text-gray-700">
                                {students.map((student) => (
                                    <tr key={student._id} className="hover:bg-blue-50/30 transition-colors group">
                                        <td className="px-8 py-4 font-black text-blue-600">{student.rollNumber}</td>
                                        <td className="px-8 py-4 text-gray-900">{student.name}</td>
                                        <td className="px-8 py-4">
                                            <div className="flex items-center justify-center gap-8">
                                                <button
                                                    onClick={() => handleMarkStatus(student._id, 'Present')}
                                                    disabled={isLocked || !isEditMode}
                                                    className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${attendanceData[student._id] === 'Present'
                                                        ? 'bg-green-500 text-white shadow-lg shadow-green-500/30'
                                                        : 'bg-gray-50 text-gray-300 hover:bg-green-50 hover:text-green-500'
                                                        }`}
                                                >
                                                    <FaCheckCircle /> <span className="text-[10px] uppercase tracking-widest">Present</span>
                                                </button>
                                                <button
                                                    onClick={() => handleMarkStatus(student._id, 'Absent')}
                                                    disabled={isLocked || !isEditMode}
                                                    className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${attendanceData[student._id] === 'Absent'
                                                        ? 'bg-red-500 text-white shadow-lg shadow-red-500/30'
                                                        : 'bg-gray-50 text-gray-300 hover:bg-red-50 hover:text-red-500'
                                                        }`}
                                                >
                                                    <FaTimesCircle /> <span className="text-[10px] uppercase tracking-widest">Absent</span>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        <div className="p-10 bg-gray-50 border-t border-gray-100 flex flex-col md:flex-row items-center justify-between gap-6">
                            <div className="text-gray-400 text-xs font-bold italic">
                                {isLocked ? (
                                    <span className="text-red-500 flex items-center gap-2">
                                        <FaTimesCircle /> Locked: Modifications only allowed within 30 hours of saving.
                                    </span>
                                ) : (
                                    'Review carefully before saving. Changes are allowed for 30 hours.'
                                )}
                            </div>
                            <button
                                onClick={handleSave}
                                disabled={isLocked || !isEditMode || isSaving}
                                className="flex items-center gap-3 px-10 py-4 bg-gray-900 text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-2xl hover:bg-gray-800 disabled:opacity-30 active:scale-[0.98] transition-all"
                            >
                                <FaSave /> {isSaving ? 'Saving...' : 'Save Attendance'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FacultyAttendance;
