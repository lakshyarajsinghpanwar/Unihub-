import { useState, useEffect } from 'react';
import API_BASE_URL from '../../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
    FaSearch, FaFilter, FaGraduationCap, FaUniversity, FaBook, 
    FaUserGraduate, FaIdCard, FaEnvelope, FaPhone, FaTimes, FaCalendarAlt,
    FaLayerGroup, FaSync
} from 'react-icons/fa';
import useAuth from '../../../hooks/useAuth';

const StudentRecords = () => {
    const { user } = useAuth();
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [selectedProgram, setSelectedProgram] = useState('');
    const [selectedCourse, setSelectedCourse] = useState('');
    const [selectedDepartment, setSelectedDepartment] = useState('');
    const [selectedSemester, setSelectedSemester] = useState('');
    const [selectedYear, setSelectedYear] = useState('');
    
    // Filter options from dynamic data
    const [programsList, setProgramsList] = useState([]);
    const [coursesList, setCoursesList] = useState([]);
    const [departmentsList, setDepartmentsList] = useState([]);
    
    // Modal view
    const [selectedStudent, setSelectedStudent] = useState(null);

    useEffect(() => {
        fetchFilterOptions();
        fetchStudents();
    }, []);

    const fetchFilterOptions = async () => {
        try {
            const token = localStorage.getItem('token');
            const [progRes, courseRes, deptRes] = await Promise.all([
                axios.get(`${API_BASE_URL}/api/academic-master/programs`, { headers: { Authorization: `Bearer ${token}` } }),
                axios.get(`${API_BASE_URL}/api/academic-master/courses`, { headers: { Authorization: `Bearer ${token}` } }),
                axios.get(`${API_BASE_URL}/api/academic-master/departments`, { headers: { Authorization: `Bearer ${token}` } })
            ]);
            setProgramsList(progRes.data);
            setCoursesList(courseRes.data);
            setDepartmentsList(deptRes.data);
        } catch (error) {
            console.error('Error fetching filter options:', error);
        }
    };

    const fetchStudents = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const params = {};
            if (search.trim()) params.search = search.trim();
            if (selectedProgram) params.program = selectedProgram;
            if (selectedCourse) params.course = selectedCourse;
            if (selectedDepartment) params.department = selectedDepartment;
            if (selectedSemester) params.semester = selectedSemester;
            if (selectedYear) params.year = selectedYear;

            const res = await axios.get(`${API_BASE_URL}/api/users/student-records`, {
                params,
                headers: { Authorization: `Bearer ${token}` }
            });
            setStudents(res.data);
        } catch (error) {
            console.error('Error fetching student records:', error);
            toast.error(error.response?.data?.message || 'Failed to load student records');
        } finally {
            setLoading(false);
        }
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchStudents();
    };

    const handleResetFilters = () => {
        setSearch('');
        setSelectedProgram('');
        setSelectedCourse('');
        setSelectedDepartment('');
        setSelectedSemester('');
        setSelectedYear('');
        setTimeout(() => {
            fetchStudents();
        }, 50);
    };

    return (
        <div className="p-6 space-y-6">
            {/* Header Banner */}
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2.5 bg-white/10 backdrop-blur-md rounded-2xl">
                                <FaGraduationCap className="text-2xl text-blue-200" />
                            </div>
                            <span className="text-xs font-black uppercase tracking-widest text-blue-200">
                                {user?.adminRole === 'Department Admin' && user?.adminDepartment ? `${user.adminDepartment} Department` : 'Academic Administration'}
                            </span>
                        </div>
                        <h1 className="text-3xl font-black tracking-tight">Student Academic Records</h1>
                        <p className="text-blue-100 text-sm mt-1">Official database registry of enrolled students, academic hierarchy, cohorts, and divisions.</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={fetchStudents}
                            className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm font-bold transition-all shadow-sm"
                        >
                            <FaSync className={loading ? 'animate-spin' : ''} />
                            <span>Refresh Records</span>
                        </button>
                    </div>
                </div>

                {/* Quick Stats Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">Total Enrolled</p>
                        <p className="text-2xl font-black mt-1">{students.length}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">Active Programs</p>
                        <p className="text-2xl font-black mt-1">{programsList.length || 4}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">Departments</p>
                        <p className="text-2xl font-black mt-1">{departmentsList.length || 11}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">Active Courses</p>
                        <p className="text-2xl font-black mt-1">{coursesList.length || 6}</p>
                    </div>
                </div>
            </div>

            {/* Filter Bar */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
                <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row gap-3">
                    <div className="relative flex-1">
                        <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search by student name, enrollment number, or email..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
                        />
                    </div>
                    <button
                        type="submit"
                        className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition-all shadow-md shadow-blue-500/20"
                    >
                        Search
                    </button>
                    {(search || selectedProgram || selectedCourse || selectedDepartment || selectedSemester || selectedYear) && (
                        <button
                            type="button"
                            onClick={handleResetFilters}
                            className="px-5 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-bold transition-all"
                        >
                            Reset
                        </button>
                    )}
                </form>

                {/* Filter Dropdowns */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 pt-2 border-t border-gray-50">
                    <div>
                        <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Program</label>
                        <select
                            value={selectedProgram}
                            onChange={(e) => setSelectedProgram(e.target.value)}
                            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700"
                        >
                            <option value="">All Programs</option>
                            {programsList.map(p => (
                                <option key={p._id || p.name} value={p.name}>{p.name}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Course</label>
                        <select
                            value={selectedCourse}
                            onChange={(e) => setSelectedCourse(e.target.value)}
                            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700"
                        >
                            <option value="">All Courses</option>
                            {coursesList.map(c => (
                                <option key={c._id || c.name} value={c.name}>{c.name}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Department</label>
                        <select
                            value={selectedDepartment}
                            onChange={(e) => setSelectedDepartment(e.target.value)}
                            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700"
                        >
                            <option value="">All Departments</option>
                            {departmentsList.map(d => (
                                <option key={d._id || d.name} value={d.name}>{d.name}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Year of Study</label>
                        <select
                            value={selectedYear}
                            onChange={(e) => setSelectedYear(e.target.value)}
                            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700"
                        >
                            <option value="">All Years</option>
                            <option value="1">1st Year</option>
                            <option value="2">2nd Year</option>
                            <option value="3">3rd Year</option>
                            <option value="4">4th Year</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Semester</label>
                        <select
                            value={selectedSemester}
                            onChange={(e) => setSelectedSemester(e.target.value)}
                            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700"
                        >
                            <option value="">All Semesters</option>
                            {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                                <option key={s} value={s}>Semester {s}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* Student Records Table */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                    <div>
                        <h2 className="text-base font-black text-gray-900">Enrolled Students ({students.length})</h2>
                        <p className="text-xs text-gray-500 font-medium">Click on any record to inspect full academic registration credentials.</p>
                    </div>
                </div>

                {loading ? (
                    <div className="p-16 flex flex-col items-center justify-center text-gray-400">
                        <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
                        <p className="text-sm font-bold">Loading Academic Student Records...</p>
                    </div>
                ) : students.length === 0 ? (
                    <div className="p-16 text-center text-gray-400">
                        <FaUserGraduate className="mx-auto text-4xl mb-3 text-gray-300" />
                        <p className="text-base font-bold text-gray-700">No Student Records Found</p>
                        <p className="text-xs text-gray-400 mt-1">Try adjusting your filters or search keywords.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/80 text-gray-500 font-black uppercase tracking-wider text-[10px] border-b border-gray-100">
                                    <th className="py-3.5 px-4">Roll</th>
                                    <th className="py-3.5 px-4">Enrollment No</th>
                                    <th className="py-3.5 px-4">Student Name</th>
                                    <th className="py-3.5 px-4">Program / Course</th>
                                    <th className="py-3.5 px-4">Department & Specialization</th>
                                    <th className="py-3.5 px-4">Cohort / Div</th>
                                    <th className="py-3.5 px-4">Email</th>
                                    <th className="py-3.5 px-4 text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                {students.map((student) => (
                                    <tr 
                                        key={student._id} 
                                        onClick={() => setSelectedStudent(student)}
                                        className="hover:bg-blue-50/50 cursor-pointer transition-colors group"
                                    >
                                        <td className="py-3.5 px-4 font-black text-gray-900">
                                            <span className="px-2 py-1 bg-gray-100 rounded-lg group-hover:bg-blue-100 text-blue-800">
                                                #{student.rollNumber || 'N/A'}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 font-mono font-bold text-blue-600">
                                            {student.enrollmentNo || 'Pending'}
                                        </td>
                                        <td className="py-3.5 px-4 font-bold text-gray-900">
                                            {student.name}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="flex items-center gap-1.5">
                                                <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 font-bold rounded-md text-[10px]">
                                                    {student.programs || 'UG'}
                                                </span>
                                                <span className="font-semibold text-gray-800">{student.course || 'B.Tech'}</span>
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="font-semibold text-gray-800">{student.department || 'General'}</div>
                                            <div className="text-[10px] text-gray-400 font-medium">
                                                {student.studentSpecialization ? `Spec: ${student.studentSpecialization}` : 'Core'}
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="flex items-center gap-1">
                                                <span className="px-2 py-0.5 bg-green-50 text-green-700 font-bold rounded-md text-[10px]">
                                                    Sem {student.semester || 1}
                                                </span>
                                                <span className="px-2 py-0.5 bg-purple-50 text-purple-700 font-bold rounded-md text-[10px]">
                                                    Div {student.division || 'N/A'}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4 font-mono text-[11px] text-gray-500">
                                            {student.email}
                                        </td>
                                        <td className="py-3.5 px-4 text-center">
                                            <button 
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setSelectedStudent(student);
                                                }}
                                                className="px-3 py-1 bg-white border border-gray-200 hover:border-blue-300 hover:bg-blue-50 text-blue-600 font-bold rounded-lg text-xs transition-all"
                                            >
                                                Details
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Student Detail Modal */}
            {selectedStudent && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-150">
                        {/* Header */}
                        <div className="p-6 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex justify-between items-start">
                            <div>
                                <span className="px-2.5 py-1 bg-white/20 rounded-full text-[10px] font-black uppercase tracking-widest text-blue-100">
                                    Official Student Academic Record
                                </span>
                                <h3 className="text-2xl font-black mt-1">{selectedStudent.name}</h3>
                                <p className="text-blue-100 text-xs font-mono mt-0.5">{selectedStudent.email}</p>
                            </div>
                            <button
                                onClick={() => setSelectedStudent(null)}
                                className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-all"
                            >
                                <FaTimes size={18} />
                            </button>
                        </div>

                        {/* Body Details */}
                        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto bg-gray-50/50">
                            <div className="grid grid-cols-2 gap-3">
                                <div className="p-3 bg-white rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Enrollment Number</p>
                                    <p className="text-sm font-mono font-bold text-blue-600 mt-0.5">{selectedStudent.enrollmentNo || 'N/A'}</p>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Class Roll Number</p>
                                    <p className="text-sm font-black text-gray-900 mt-0.5">#{selectedStudent.rollNumber || 'N/A'}</p>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Program</p>
                                    <p className="text-sm font-bold text-gray-800 mt-0.5">{selectedStudent.programs || 'UG'}</p>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Course</p>
                                    <p className="text-sm font-bold text-gray-800 mt-0.5">{selectedStudent.course || 'B.Tech'}</p>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-gray-100 col-span-2">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Department</p>
                                    <p className="text-sm font-bold text-gray-900 mt-0.5">{selectedStudent.department || 'N/A'}</p>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Specialization</p>
                                    <p className="text-sm font-bold text-purple-700 mt-0.5">{selectedStudent.studentSpecialization || 'Core'}</p>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Assigned Division</p>
                                    <p className="text-sm font-black text-green-700 mt-0.5">{selectedStudent.division || 'N/A'}</p>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Year of Study</p>
                                    <p className="text-sm font-bold text-gray-800 mt-0.5">Year {selectedStudent.year || 1}</p>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-gray-100">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">Current Semester</p>
                                    <p className="text-sm font-bold text-gray-800 mt-0.5">Semester {selectedStudent.semester || 1}</p>
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end">
                            <button
                                onClick={() => setSelectedStudent(null)}
                                className="px-5 py-2 bg-gray-800 hover:bg-gray-900 text-white rounded-xl text-xs font-bold transition-all"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentRecords;
