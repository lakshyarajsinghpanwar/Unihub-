import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { FaCalendarAlt, FaFilter, FaCheckCircle, FaTimesCircle, FaChartPie, FaBook, FaClock } from 'react-icons/fa';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';

const StudentAttendance = () => {
    const { user } = useAuth();
    const [rawAttendance, setRawAttendance] = useState([]);
    const [allSubjects, setAllSubjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({
        semester: user?.semester || '',
        subject: ''
    });

    const attendance = useMemo(() => {
        if (!filters.subject) return rawAttendance;
        return rawAttendance.filter(r => r.subject === filters.subject);
    }, [rawAttendance, filters.subject]);

    const availableSubjects = useMemo(() => {
        if (allSubjects.length > 0) return allSubjects.map(s => s.subjectName).sort();
        return Array.from(new Set(rawAttendance.map(r => r.subject))).sort();
    }, [rawAttendance, allSubjects]);

    useEffect(() => {
        fetchAttendance();
    }, [filters]);

    const fetchAttendance = async () => {
        try {
            setLoading(true);
            const { subject, ...apiFilters } = filters;
            
            // Fetch Attendance
            const res = await axios.get('http://localhost:5001/api/academic/student/attendance', { params: apiFilters });
            setRawAttendance(res.data);

            // Fetch All Subjects for the selected semester to ensure the list is complete
            if (apiFilters.semester) {
                const subRes = await axios.get('http://localhost:5001/api/subjects', { 
                    params: { 
                        program: user?.programs,
                        course: user?.course,
                        department: user?.department, 
                        specialization: user?.studentSpecialization || 'Core',
                        semester: apiFilters.semester 
                    } 
                });
                setAllSubjects(subRes.data);
            } else {
                setAllSubjects([]);
            }
        } catch (error) {
            console.error('Failed to fetch attendance', error);
            toast.error('Failed to load attendance data');
        } finally {
            setLoading(false);
        }
    };

    // Calculate Summaries
    const summaries = useMemo(() => {
        const stats = {
            total: attendance.length,
            present: attendance.filter(r => r.status === 'Present').length,
            absent: attendance.filter(r => r.status === 'Absent').length,
            subjects: {}
        };

        // If a specific subject is filtered, only show that one. 
        // Otherwise show all available subjects for the curriculum.
        const displaySubjects = filters.subject ? [filters.subject] : availableSubjects;

        // Pre-fill with selected/available subjects to ensure 0% shows up
        displaySubjects.forEach(sub => {
            stats.subjects[sub] = { attended: 0, total: 0 };
        });

        attendance.forEach(record => {
            if (stats.subjects[record.subject]) {
                stats.subjects[record.subject].total += 1;
                if (record.status === 'Present') {
                    stats.subjects[record.subject].attended += 1;
                }
            }
        });

        return stats;
    }, [attendance, filters.subject, availableSubjects]);

    // Group by Date for Daily View
    const dailyView = useMemo(() => {
        const groups = {};
        attendance.forEach(record => {
            const dateStr = new Date(record.date).toLocaleDateString('en-GB', {
                day: '2-digit', month: 'short', year: 'numeric'
            });
            if (!groups[dateStr]) groups[dateStr] = Array(6).fill(null);
            groups[dateStr][record.slotNumber - 1] = record;
        });
        return groups;
    }, [attendance]);

    const overallPercentage = summaries.total > 0
        ? ((summaries.present / summaries.total) * 100).toFixed(1)
        : 0;

    return (
        <div className="max-w-7xl mx-auto py-10 px-4">
            <h1 className="text-3xl font-black text-gray-900 mb-8">Attendance Overview</h1>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
                <div className="bg-white p-8 rounded-[32px] shadow-xl shadow-gray-200/50 border border-gray-100 flex items-center gap-6">
                    <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
                        <FaBook size={24} />
                    </div>
                    <div>
                        <p className="text-gray-400 font-bold text-[10px] uppercase tracking-widest">Total Conducted</p>
                        <h3 className="text-3xl font-black text-gray-900">{summaries.total}</h3>
                    </div>
                </div>
                <div className="bg-white p-8 rounded-[32px] shadow-xl shadow-gray-200/50 border border-gray-100 flex items-center gap-6">
                    <div className="w-16 h-16 bg-green-50 text-green-600 rounded-2xl flex items-center justify-center">
                        <FaCheckCircle size={24} />
                    </div>
                    <div>
                        <p className="text-gray-400 font-bold text-[10px] uppercase tracking-widest">Total Attended</p>
                        <h3 className="text-3xl font-black text-gray-900">{summaries.present}</h3>
                    </div>
                </div>
                <div className="bg-white p-8 rounded-[32px] shadow-xl shadow-gray-200/50 border border-gray-100 flex items-center gap-6">
                    <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center">
                        <FaTimesCircle size={24} />
                    </div>
                    <div>
                        <p className="text-gray-400 font-bold text-[10px] uppercase tracking-widest">Total Absent</p>
                        <h3 className="text-3xl font-black text-gray-900">{summaries.absent}</h3>
                    </div>
                </div>
                <div className="bg-white p-8 rounded-[32px] shadow-xl shadow-gray-200/50 border border-gray-100 flex items-center gap-6">
                    <div className="w-16 h-16 bg-purple-50 text-purple-600 rounded-2xl flex items-center justify-center">
                        <FaChartPie size={24} />
                    </div>
                    <div>
                        <p className="text-gray-400 font-bold text-[10px] uppercase tracking-widest">Overall Attendance</p>
                        <h3 className="text-3xl font-black text-gray-900">{overallPercentage}%</h3>
                    </div>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white p-6 rounded-[32px] shadow-xl shadow-gray-200/50 border border-gray-100 mb-10">
                <div className="flex items-center gap-4 mb-6">
                    <FaFilter className="text-blue-600" />
                    <h2 className="text-lg font-black text-gray-900 uppercase tracking-tight">Refine Records</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Semester</label>
                        <select
                            className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 font-bold text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none"
                            value={filters.semester}
                            onChange={(e) => setFilters({ ...filters, semester: e.target.value })}
                        >
                            <option value="">All Semesters</option>
                            {Array.from({ length: user?.semester || 1 }, (_, i) => i + 1).map(s => (
                                <option key={s} value={s}>Semester {s}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Subject</label>
                        <select
                            className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 font-bold text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none"
                            value={filters.subject}
                            onChange={(e) => setFilters({ ...filters, subject: e.target.value })}
                        >
                            <option value="">All Subjects</option>
                            {availableSubjects.map(sub => <option key={sub} value={sub}>{sub}</option>)}
                        </select>
                    </div>

                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Daily Slot View */}
                <div className="lg:col-span-2">
                    <h2 className="text-xl font-black text-gray-900 mb-6 flex items-center gap-3">
                        <FaClock className="text-blue-600" />
                        Daily Slot Attendance
                    </h2>
                    <div className="space-y-6">
                        {loading ? (
                            <div className="bg-white p-8 rounded-[32px] border border-gray-100 animate-pulse h-40"></div>
                        ) : Object.keys(dailyView).length === 0 ? (
                            <div className="bg-white p-12 rounded-[32px] border border-gray-100 text-center">
                                <h4 className="text-gray-400 font-bold uppercase tracking-widest text-sm">No activity found for these filters</h4>
                            </div>
                        ) : (
                            Object.entries(dailyView).map(([date, slots]) => (
                                <div key={date} className="bg-white rounded-[32px] shadow-lg shadow-gray-200/50 border border-gray-100 overflow-hidden">
                                    <div className="px-8 py-4 bg-gray-50 border-b border-gray-100 flex justify-between items-center">
                                        <div className="flex items-center gap-2">
                                            <FaCalendarAlt className="text-gray-400" />
                                            <span className="font-black text-gray-900 uppercase tracking-tighter text-sm">{date}</span>
                                        </div>
                                    </div>
                                    <div className="p-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                                        {slots.map((slot, index) => (
                                            <div key={index} className={`p-4 rounded-2xl border ${slot
                                                    ? slot.status === 'Present' ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'
                                                    : 'bg-gray-50 border-gray-100'
                                                }`}>
                                                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Slot {index + 1}</p>
                                                <h4 className="text-xs font-black text-gray-900 truncate mb-1" title={slot?.subject}>
                                                    {slot ? `${slot.subject.split(' ')[0]}...` : (index === 3 ? 'BREAK' : '---')}
                                                </h4>
                                                {slot && (
                                                    <div className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-2 truncate" title={slot.facultyName}>
                                                        By: {slot.facultyName}
                                                    </div>
                                                )}
                                                {slot && (
                                                    <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest ${slot.status === 'Present' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
                                                        }`}>
                                                        {slot.status}
                                                    </span>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Subject Summary Table */}
                <div>
                    <h2 className="text-xl font-black text-gray-900 mb-6 flex items-center gap-3">
                        <FaBook className="text-purple-600" />
                        Subject Statistics
                    </h2>
                    <div className="bg-white rounded-[32px] shadow-xl shadow-gray-200/50 border border-gray-100 overflow-hidden">
                        <table className="w-full">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-100">
                                    <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Subject</th>
                                    <th className="px-6 py-4 text-center text-[10px] font-black text-gray-400 uppercase tracking-widest">Present</th>
                                    <th className="px-6 py-4 text-right text-[10px] font-black text-gray-400 uppercase tracking-widest">%</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {Object.entries(summaries.subjects).map(([subject, data]) => (
                                    <tr key={subject} className="hover:bg-gray-50/50 transition-colors">
                                        <td className="px-6 py-4">
                                            <p className="font-black text-gray-900 text-sm tracking-tight">{subject}</p>
                                            <p className="text-[10px] font-medium text-gray-400">Total: {data.total}</p>
                                        </td>
                                        <td className="px-6 py-4 text-center font-bold text-gray-700">{data.attended}</td>
                                        <td className="px-6 py-4 text-right">
                                            <span className={`px-2 py-1 rounded-lg text-xs font-black ${data.total > 0 && (data.attended / data.total) >= 0.75 ? 'text-green-600 bg-green-50' : 'text-red-600 bg-red-50'
                                                }`}>
                                                {data.total > 0 ? ((data.attended / data.total) * 100).toFixed(0) : 0}%
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                                {Object.keys(summaries.subjects).length === 0 && (
                                    <tr>
                                        <td colSpan="3" className="px-6 py-12 text-center text-gray-400 font-bold uppercase tracking-widest text-xs">
                                            No subject data
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StudentAttendance;
