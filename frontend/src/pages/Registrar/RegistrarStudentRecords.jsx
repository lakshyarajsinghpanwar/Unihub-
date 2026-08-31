import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSearch, FaSync, FaGraduationCap, FaUserGraduate, FaIdCard, FaEnvelope,
    FaTimes, FaEdit, FaCheck, FaExclamationTriangle
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const STATUS_OPTIONS = ['Active', 'Inactive', 'Graduated', 'Suspended', 'Withdrawn'];
const STATUS_COLORS = {
    Active: 'bg-green-100 text-green-700',
    Inactive: 'bg-gray-100 text-gray-600',
    Graduated: 'bg-indigo-100 text-indigo-700',
    Suspended: 'bg-yellow-100 text-yellow-700',
    Withdrawn: 'bg-red-100 text-red-700',
};

const RegistrarStudentRecords = () => {
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [unauthorized, setUnauthorized] = useState(false);

    // Filters
    const [search, setSearch] = useState('');
    const [academicYear, setAcademicYear] = useState('');
    const [program, setProgram] = useState('');
    const [course, setCourse] = useState('');
    const [department, setDepartment] = useState('');
    const [specialization, setSpecialization] = useState('');
    const [year, setYear] = useState('');
    const [semester, setSemester] = useState('');
    const [division, setDivision] = useState('');
    const [studentStatus, setStudentStatus] = useState('');

    // Filter options
    const [programsList, setProgramsList] = useState([]);
    const [coursesList, setCoursesList] = useState([]);
    const [departmentsList, setDepartmentsList] = useState([]);
    const [academicYears, setAcademicYears] = useState([]);

    // Modal
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [editOpen, setEditOpen] = useState(false);
    const [editForm, setEditForm] = useState(null);
    const [saving, setSaving] = useState(false);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchFilterOptions = useCallback(async () => {
        try {
            const [progRes, courseRes, deptRes, yearRes] = await Promise.all([
                axios.get(`${API}/api/academic-master/programs`, config),
                axios.get(`${API}/api/academic-master/courses`, config),
                axios.get(`${API}/api/academic-master/departments`, config),
                axios.get(`${API}/api/academic-master/programs`, config).catch(() => null),
            ]);
            setProgramsList(progRes.data || []);
            setCoursesList(courseRes.data || []);
            setDepartmentsList(deptRes.data || []);
            const years = yearRes?.data?.length ? yearRes.data.map(() => '') : [];
            setAcademicYears(years);
            // Also fetch published academic years for filter
            try {
                const yearDocRes = await axios.get(`${API}/api/calendar/years`, config);
                const labels = (yearDocRes.data || [])
                    .map((y) => y.label)
                    .filter(Boolean);
                setAcademicYears(labels);
            } catch (e) {
                setAcademicYears([]);
            }
        } catch (e) {
            console.error('Error loading filter options', e);
        }
    }, []);

    const fetchStudents = useCallback(async () => {
        setLoading(true);
        setError(null);
        setUnauthorized(false);
        try {
            const params = {};
            if (search.trim()) params.search = search.trim();
            if (academicYear) params.academicYear = academicYear;
            if (program) params.program = program;
            if (course) params.course = course;
            if (department) params.department = department;
            if (specialization) params.specialization = specialization;
            if (year) params.year = year;
            if (semester) params.semester = semester;
            if (division) params.division = division;
            if (studentStatus) params.studentStatus = studentStatus;

            const res = await axios.get(`${API}/api/registrar/students`, { ...config, params });
            setStudents(res.data);
        } catch (e) {
            if (e.response?.status === 403) {
                setUnauthorized(true);
                setError('You are not authorized to view student records.');
            } else {
                setError(e.response?.data?.message || 'Failed to load student records.');
            }
        } finally {
            setLoading(false);
        }
    }, [search, academicYear, program, course, department, specialization, year, semester, division, studentStatus]);

    useEffect(() => {
        fetchFilterOptions();
        fetchStudents();
    }, [fetchFilterOptions, fetchStudents]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchStudents();
    };

    const handleReset = () => {
        setSearch('');
        setAcademicYear('');
        setProgram('');
        setCourse('');
        setDepartment('');
        setSpecialization('');
        setYear('');
        setSemester('');
        setDivision('');
        setStudentStatus('');
        setTimeout(() => fetchStudents(), 50);
    };

    const openEdit = (student) => {
        setEditForm({
            department: student.department || '',
            course: student.course || '',
            programs: student.programs || '',
            studentSpecialization: student.studentSpecialization || '',
            year: student.year || '',
            semester: student.semester || '',
            division: student.division || '',
            studentStatus: student.studentStatus || 'Active',
        });
        setEditOpen(true);
    };

    const handleEditChange = (field, value) => {
        setEditForm((prev) => ({ ...prev, [field]: value }));
    };

    const saveAcademicRecord = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const payload = {};
            Object.keys(editForm).forEach((k) => {
                if (editForm[k] !== '') payload[k] = editForm[k];
            });
            const res = await axios.put(`${API}/api/registrar/students/${selectedStudent._id}/academic`, payload, config);
            toast.success('Student academic record updated');
            setEditOpen(false);
            setSelectedStudent((prev) => ({ ...prev, ...res.data }));
            fetchStudents();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update academic record');
        } finally {
            setSaving(false);
        }
    };

    const filterActive = search || academicYear || program || course || department || specialization || year || semester || division || studentStatus;

    const statusBadge = (status) => (
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_COLORS[status] || 'bg-gray-100 text-gray-600'}`}>
            {status || 'Active'}
        </span>
    );

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-blue-200">Registrar Office</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Student Records</h1>
                        <p className="text-blue-100 text-sm mt-1">Official database registry of enrolled students and academic cohorts.</p>
                    </div>
                    <button
                        onClick={fetchStudents}
                        className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm font-bold transition-all"
                    >
                        <FaSync className={loading ? 'animate-spin' : ''} />
                        Refresh
                    </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">Total Enrolled</p>
                        <p className="text-2xl font-black mt-1">{students.length}</p>
                    </div>
                </div>
            </div>

            {unauthorized ? (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-12 text-center">
                    <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                    <h3 className="text-xl font-bold text-red-800">Access Forbidden</h3>
                    <p className="text-sm text-red-600 mt-1">You are not authorized to view student records (403).</p>
                </div>
            ) : (
                <>
                    {/* Filters */}
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
                        <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row gap-3">
                            <div className="relative flex-1">
                                <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search by student name, enrollment number, roll number, or email..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
                                />
                            </div>
                            <button type="submit" className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition-all shadow-md shadow-blue-500/20">
                                Search
                            </button>
                            {filterActive && (
                                <button type="button" onClick={handleReset} className="px-5 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-bold transition-all">
                                    Reset
                                </button>
                            )}
                        </form>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 pt-2 border-t border-gray-50">
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Academic Year</label>
                                <select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                    <option value="">All Years</option>
                                    {academicYears.map((y) => <option key={y} value={y}>{y}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Program</label>
                                <select value={program} onChange={(e) => setProgram(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                    <option value="">All Programs</option>
                                    {programsList.map((p) => <option key={p._id || p.name} value={p.name}>{p.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Course</label>
                                <select value={course} onChange={(e) => setCourse(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                    <option value="">All Courses</option>
                                    {coursesList.map((c) => <option key={c._id || c.name} value={c.name}>{c.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Department</label>
                                <select value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                    <option value="">All Departments</option>
                                    {departmentsList.map((d) => <option key={d._id || d.name} value={d.name}>{d.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Specialization</label>
                                <select value={specialization} onChange={(e) => setSpecialization(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                    <option value="">All Specializations</option>
                                    <option value="Core">Core</option>
                                    {[...new Set(students.map((s) => s.studentSpecialization).filter(Boolean))].map((sp) => (
                                        <option key={sp} value={sp}>{sp}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Year of Study</label>
                                <select value={year} onChange={(e) => setYear(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                    <option value="">All Years</option>
                                    {[1, 2, 3, 4].map((y) => <option key={y} value={y}>{y}st Year</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Semester</label>
                                <select value={semester} onChange={(e) => setSemester(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                    <option value="">All Semesters</option>
                                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Semester {s}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Division</label>
                                <input
                                    type="text"
                                    value={division}
                                    onChange={(e) => setDivision(e.target.value)}
                                    placeholder="e.g. 1CSE1"
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Student Status</label>
                                <select value={studentStatus} onChange={(e) => setStudentStatus(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                    <option value="">All Statuses</option>
                                    {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Table */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h2 className="text-base font-black text-gray-900">Enrolled Students ({students.length})</h2>
                                <p className="text-xs text-gray-500 font-medium">Click View Details to inspect a full academic record.</p>
                            </div>
                        </div>

                        {loading ? (
                            <div className="p-16 flex flex-col items-center justify-center text-gray-400">
                                <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
                                <p className="text-sm font-bold">Loading Student Records...</p>
                            </div>
                        ) : error ? (
                            <div className="p-16 text-center text-gray-400">
                                <FaExclamationTriangle className="mx-auto text-4xl mb-3 text-red-300" />
                                <p className="text-base font-bold text-red-600">{error}</p>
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
                                            <th className="py-3.5 px-4">Department / Specialization</th>
                                            <th className="py-3.5 px-4">Year / Sem / Div</th>
                                            <th className="py-3.5 px-4">Email</th>
                                            <th className="py-3.5 px-4">Status</th>
                                            <th className="py-3.5 px-4 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                        {students.map((s) => (
                                            <tr key={s._id} className="hover:bg-blue-50/50 transition-colors">
                                                <td className="py-3.5 px-4 font-black text-gray-900">
                                                    <span className="px-2 py-1 bg-gray-100 rounded-lg text-blue-800">#{s.rollNumber || 'N/A'}</span>
                                                </td>
                                                <td className="py-3.5 px-4 font-mono font-bold text-blue-600">{s.enrollmentNo || 'Pending'}</td>
                                                <td className="py-3.5 px-4 font-bold text-gray-900">{s.name}</td>
                                                <td className="py-3.5 px-4">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 font-bold rounded-md text-[10px]">{s.programs || 'UG'}</span>
                                                        <span className="font-semibold text-gray-800">{s.course || 'B.Tech'}</span>
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <div className="font-semibold text-gray-800">{s.department || 'General'}</div>
                                                    <div className="text-[10px] text-gray-400 font-medium">{s.studentSpecialization ? `Spec: ${s.studentSpecialization}` : 'Core'}</div>
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <div className="flex items-center gap-1">
                                                        <span className="px-2 py-0.5 bg-green-50 text-green-700 font-bold rounded-md text-[10px]">Y{s.year || 1}</span>
                                                        <span className="px-2 py-0.5 bg-purple-50 text-purple-700 font-bold rounded-md text-[10px]">S{s.semester || 1}</span>
                                                        <span className="px-2 py-0.5 bg-gray-100 text-gray-700 font-bold rounded-md text-[10px]">D{s.division || 'N/A'}</span>
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-4 font-mono text-[11px] text-gray-500">{s.email}</td>
                                                <td className="py-3.5 px-4">{statusBadge(s.studentStatus)}</td>
                                                <td className="py-3.5 px-4 text-center">
                                                    <button
                                                        onClick={() => setSelectedStudent(s)}
                                                        className="px-3 py-1 bg-white border border-gray-200 hover:border-blue-300 hover:bg-blue-50 text-blue-600 font-bold rounded-lg text-xs transition-all"
                                                    >
                                                        View Details
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* Detail Modal */}
            {selectedStudent && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden">
                        <div className="p-6 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex justify-between items-start">
                            <div>
                                <span className="px-2.5 py-1 bg-white/20 rounded-full text-[10px] font-black uppercase tracking-widest text-blue-100">Official Student Academic Record</span>
                                <h3 className="text-2xl font-black mt-1">{selectedStudent.name}</h3>
                                <p className="text-blue-100 text-xs font-mono mt-0.5 flex items-center gap-1"><FaEnvelope /> {selectedStudent.email}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <button onClick={() => openEdit(selectedStudent)} className="p-2 bg-white/10 hover:bg-white/20 rounded-xl transition-all" title="Edit academic record">
                                    <FaEdit size={16} />
                                </button>
                                <button onClick={() => setSelectedStudent(null)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-all">
                                    <FaTimes size={18} />
                                </button>
                            </div>
                        </div>
                        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto bg-gray-50/50">
                            <div>
                                <span className="text-[10px] font-bold uppercase text-gray-400">Academic Status</span>
                                <div className="mt-1">{statusBadge(selectedStudent.studentStatus)}</div>
                            </div>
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
                        <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end">
                            <button onClick={() => setSelectedStudent(null)} className="px-5 py-2 bg-gray-800 hover:bg-gray-900 text-white rounded-xl text-xs font-bold transition-all">Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Academic Record Modal */}
            {editOpen && editForm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden">
                        <div className="p-5 bg-gradient-to-r from-indigo-600 to-purple-700 text-white flex justify-between items-center">
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-indigo-100">Registrar Action</span>
                                <h3 className="text-lg font-black mt-0.5">Edit Academic Record</h3>
                                <p className="text-indigo-100 text-[11px] mt-0.5">{selectedStudent?.name} · {selectedStudent?.enrollmentNo}</p>
                            </div>
                            <button onClick={() => setEditOpen(false)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-all"><FaTimes size={16} /></button>
                        </div>
                        <form onSubmit={saveAcademicRecord} className="p-6 bg-gray-50/50 space-y-4 max-h-[70vh] overflow-y-auto">
                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    { key: 'programs', label: 'Program', options: programsList.map((p) => p.name) },
                                    { key: 'course', label: 'Course', options: coursesList.map((c) => c.name) },
                                    { key: 'department', label: 'Department', options: departmentsList.map((d) => d.name) },
                                    { key: 'studentSpecialization', label: 'Specialization' },
                                ].map((f) => (
                                    <div key={f.key}>
                                        <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">{f.label}</label>
                                        {f.options ? (
                                            <select value={editForm[f.key]} onChange={(e) => handleEditChange(f.key, e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                                <option value="">Select</option>
                                                {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                                            </select>
                                        ) : (
                                            <input value={editForm[f.key]} onChange={(e) => handleEditChange(f.key, e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700" />
                                        )}
                                    </div>
                                ))}
                                <div>
                                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Year of Study</label>
                                    <select value={editForm.year} onChange={(e) => handleEditChange('year', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                        <option value="">Select</option>
                                        {[1, 2, 3, 4].map((y) => <option key={y} value={y}>{y}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Semester</label>
                                    <select value={editForm.semester} onChange={(e) => handleEditChange('semester', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                        <option value="">Select</option>
                                        {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Division</label>
                                    <input value={editForm.division} onChange={(e) => handleEditChange('division', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700" />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Student Status</label>
                                    <select value={editForm.studentStatus} onChange={(e) => handleEditChange('studentStatus', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                                        {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="flex items-start gap-2 p-3 bg-blue-50 border border-blue-100 rounded-xl">
                                <FaIdCard className="text-blue-500 mt-0.5 shrink-0" />
                                <p className="text-[11px] text-blue-700">Only academic-record fields are editable here. Credentials, permissions and roles cannot be changed by the Registrar.</p>
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setEditOpen(false)} className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold transition-all">Cancel</button>
                                <button type="submit" disabled={saving} className="flex items-center gap-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all">
                                    <FaCheck size={12} /> {saving ? 'Saving...' : 'Save Academic Record'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RegistrarStudentRecords;
