import { useState, useEffect, useCallback, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSearch, FaSync, FaGraduationCap, FaUserGraduate, FaIdCard, FaEnvelope,
    FaTimes, FaEdit, FaCheck, FaExclamationTriangle, FaEye
} from 'react-icons/fa';

const API = `${API_BASE_URL}`;

const STATUS_OPTIONS = ['Active', 'Inactive', 'Graduated', 'Suspended', 'Withdrawn'];
const STATUS_COLORS = {
    Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Inactive: 'bg-gray-100 text-gray-600 border-gray-200',
    Graduated: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Suspended: 'bg-amber-50 text-amber-700 border-amber-200',
    Withdrawn: 'bg-red-50 text-red-700 border-red-200',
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
    const [modalMode, setModalMode] = useState(null); // null | 'details' | 'edit'
    const [editSource, setEditSource] = useState(null); // null | 'table' | 'view'
    const [editForm, setEditForm] = useState(null);
    const [saving, setSaving] = useState(false);
    const [hierarchyTree, setHierarchyTree] = useState([]);

    const token = localStorage.getItem('token');
    const authConfig = useMemo(() => ({
        headers: { Authorization: `Bearer ${token}` }
    }), [token]);

    const fetchFilterOptions = useCallback(async () => {
        try {
            const [progRes, courseRes, deptRes, hierRes] = await Promise.all([
                axios.get(`${API}/api/academic-master/programs`, authConfig).catch(() => ({ data: [] })),
                axios.get(`${API}/api/academic-master/courses`, authConfig).catch(() => ({ data: [] })),
                axios.get(`${API}/api/academic-master/departments`, authConfig).catch(() => ({ data: [] })),
                axios.get(`${API}/api/academic-master/hierarchy`, authConfig).catch(() => ({ data: [] })),
            ]);
            setProgramsList(Array.isArray(progRes.data) ? progRes.data.map(p => p.name || p) : []);
            setCoursesList(Array.isArray(courseRes.data) ? courseRes.data.map(c => c.name || c) : []);
            setDepartmentsList(Array.isArray(deptRes.data) ? deptRes.data.map(d => d.name || d) : []);
            setHierarchyTree(Array.isArray(hierRes.data) ? hierRes.data : []);
        } catch {
            // non-fatal
        }
    }, [authConfig]);

    const fetchStudents = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const params = {};
            if (search.trim()) params.search = search.trim();
            if (academicYear) params.academicYear = academicYear;
            if (program) params.programs = program;
            if (course) params.course = course;
            if (department) params.department = department;
            if (specialization) params.studentSpecialization = specialization;
            if (year) params.year = year;
            if (semester) params.semester = semester;
            if (division) params.division = division;
            if (studentStatus) params.studentStatus = studentStatus;

            const res = await axios.get(`${API}/api/registrar/students`, { ...authConfig, params });
            const list = Array.isArray(res.data) ? res.data : [];
            setStudents(list);

            const years = Array.from(
                new Set(list.map((s) => s.academicYear).filter(Boolean))
            ).sort().reverse();
            if (years.length > 0) {
                setAcademicYears((prev) => {
                    if (prev.length === years.length && prev.every((y, i) => y === years[i])) {
                        return prev;
                    }
                    return years;
                });
            }
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to load student records';
            setError(msg);
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    }, [authConfig, search, academicYear, program, course, department, specialization, year, semester, division, studentStatus]);

    useEffect(() => {
        fetchFilterOptions();
    }, [fetchFilterOptions]);

    useEffect(() => {
        fetchStudents();
    }, [fetchStudents]);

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

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && selectedStudent) {
                closeModal();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedStudent]);

    const openDetails = (student) => {
        setSelectedStudent(student);
        setModalMode('details');
        setEditSource(null);
        setEditForm(null);
    };

    const openEdit = (student, source = 'table') => {
        setSelectedStudent(student);
        setEditSource(source);
        setEditForm({
            department: student.department || '',
            course: student.course || '',
            programs: student.programs || '',
            studentSpecialization: student.studentSpecialization || 'Core',
            year: student.year !== undefined && student.year !== null ? student.year : 1,
            semester: student.semester !== undefined && student.semester !== null ? student.semester : 1,
            division: student.division || '',
            studentStatus: student.studentStatus || 'Active',
        });
        setModalMode('edit');
    };

    const closeModal = () => {
        setSelectedStudent(null);
        setModalMode(null);
        setEditSource(null);
        setEditForm(null);
    };

    const cancelEdit = () => {
        if (editSource === 'table') {
            closeModal();
        } else {
            setModalMode('details');
            setEditSource(null);
            setEditForm(null);
        }
    };

    const handleEditChange = (field, value) => {
        setEditForm((prev) => {
            const next = { ...prev, [field]: value };
            if (field === 'programs') {
                const pObj = hierarchyTree.find(p => p.name === value);
                const validCourses = pObj ? pObj.courses.map(c => c.name) : [];
                if (validCourses.length > 0 && !validCourses.includes(next.course)) {
                    next.course = validCourses[0] || '';
                    const cObj = pObj.courses.find(c => c.name === next.course);
                    const validDepts = cObj ? cObj.departments.map(d => d.name) : [];
                    next.department = validDepts[0] || '';
                    next.studentSpecialization = 'Core';
                }
            } else if (field === 'course') {
                const pObj = hierarchyTree.find(p => p.name === next.programs);
                const cObj = pObj?.courses.find(c => c.name === value);
                const validDepts = cObj ? cObj.departments.map(d => d.name) : [];
                if (validDepts.length > 0 && !validDepts.includes(next.department)) {
                    next.department = validDepts[0] || '';
                    next.studentSpecialization = 'Core';
                }
                const maxYears = cObj?.durationYears || 4;
                if (Number(next.year) > maxYears) next.year = maxYears;
                const maxSemesters = cObj?.totalSemesters || maxYears * 2;
                if (Number(next.semester) > maxSemesters) next.semester = maxSemesters;
            } else if (field === 'department') {
                const pObj = hierarchyTree.find(p => p.name === next.programs);
                const cObj = pObj?.courses.find(c => c.name === next.course);
                const dObj = cObj?.departments.find(d => d.name === value);
                const validSpecs = dObj?.specializations || ['Core'];
                if (!validSpecs.includes(next.studentSpecialization)) {
                    next.studentSpecialization = validSpecs[0] || 'Core';
                }
            }
            return next;
        });
    };

    const saveAcademicRecord = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const payload = {};
            Object.keys(editForm).forEach((k) => {
                if (editForm[k] !== '') payload[k] = editForm[k];
            });
            const res = await axios.put(`${API}/api/registrar/students/${selectedStudent._id}/academic`, payload, authConfig);
            toast.success('Student academic record updated successfully');
            setSelectedStudent((prev) => ({ ...prev, ...res.data }));
            setStudents((prev) => prev.map((s) => s._id === selectedStudent._id ? { ...s, ...res.data } : s));
            if (editSource === 'table') {
                closeModal();
            } else {
                setModalMode('details');
                setEditSource(null);
                setEditForm(null);
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update academic record');
        } finally {
            setSaving(false);
        }
    };

    const filterActive = Boolean(search || academicYear || program || course || department || specialization || year || semester || division || studentStatus);

    const statusBadge = (status) => (
        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${STATUS_COLORS[status] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
            {status || 'Active'}
        </span>
    );

    return (
        <div className="space-y-4">
            {/* Compact Institutional Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-200">
                <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Registrar Office</div>
                    <h1 className="text-xl font-bold text-gray-900 tracking-tight mt-0.5">Student Records</h1>
                    <p className="text-gray-500 text-xs mt-0.5">Official database registry of enrolled students and academic cohorts.</p>
                </div>
                <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-xs font-semibold">
                        Total Enrolled: {students.length}
                    </span>
                    <button
                        onClick={fetchStudents}
                        className="flex items-center gap-1.5 px-3 py-1 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-md text-xs font-semibold shadow-xs transition-colors"
                    >
                        <FaSync className={loading ? 'animate-spin text-blue-600' : 'text-gray-500'} size={11} />
                        Refresh
                    </button>
                </div>
            </div>

            {unauthorized ? (
                <div className="bg-red-50 border border-red-200 rounded-lg p-8 text-center">
                    <FaExclamationTriangle className="mx-auto text-3xl text-red-400 mb-2" />
                    <h3 className="text-base font-bold text-red-800">Access Forbidden</h3>
                    <p className="text-xs text-red-600 mt-1">You are not authorized to view student records (403).</p>
                </div>
            ) : (
                <>
                    {/* Compact Filter Toolbar */}
                    <div className="bg-white rounded-lg p-3.5 border border-gray-200 shadow-xs space-y-2.5">
                        {/* Row 1: Search & Actions */}
                        <form onSubmit={handleSearchSubmit} className="flex gap-2">
                            <div className="relative flex-1">
                                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={12} />
                                <input
                                    type="text"
                                    placeholder="Search by student name, enrollment number, roll number, or email..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="w-full pl-9 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-md text-xs font-medium focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition"
                                />
                            </div>
                            <button
                                type="submit"
                                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-semibold transition shadow-xs"
                            >
                                Search
                            </button>
                            {filterActive && (
                                <button
                                    type="button"
                                    onClick={handleReset}
                                    className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md text-xs font-semibold transition"
                                >
                                    Reset
                                </button>
                            )}
                        </form>

                        {/* Row 2: Compact Academic Filters */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-2 pt-2 border-t border-gray-100">
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Academic Year</label>
                                <select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded text-xs font-medium text-gray-700 outline-none">
                                    <option value="">All</option>
                                    {academicYears.map((y) => <option key={y} value={y}>{y}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Program</label>
                                <select value={program} onChange={(e) => setProgram(e.target.value)} className="w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded text-xs font-medium text-gray-700 outline-none">
                                    <option value="">All</option>
                                    {programsList.map((p) => <option key={p._id || p.name} value={p.name}>{p.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Course</label>
                                <select value={course} onChange={(e) => setCourse(e.target.value)} className="w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded text-xs font-medium text-gray-700 outline-none">
                                    <option value="">All</option>
                                    {coursesList.map((c) => <option key={c._id || c.name} value={c.name}>{c.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Department</label>
                                <select value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded text-xs font-medium text-gray-700 outline-none">
                                    <option value="">All</option>
                                    {departmentsList.map((d) => <option key={d._id || d.name} value={d.name}>{d.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Specialization</label>
                                <select value={specialization} onChange={(e) => setSpecialization(e.target.value)} className="w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded text-xs font-medium text-gray-700 outline-none">
                                    <option value="">All</option>
                                    <option value="Core">Core</option>
                                    {[...new Set(students.map((s) => s.studentSpecialization).filter(Boolean))].map((sp) => (
                                        <option key={sp} value={sp}>{sp}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Year</label>
                                <select value={year} onChange={(e) => setYear(e.target.value)} className="w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded text-xs font-medium text-gray-700 outline-none">
                                    <option value="">All</option>
                                    {[1, 2, 3, 4].map((y) => <option key={y} value={y}>Year {y}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Semester</label>
                                <select value={semester} onChange={(e) => setSemester(e.target.value)} className="w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded text-xs font-medium text-gray-700 outline-none">
                                    <option value="">All</option>
                                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Sem {s}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Division</label>
                                <select value={division} onChange={(e) => setDivision(e.target.value)} className="w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded text-xs font-medium text-gray-700 outline-none">
                                    <option value="">All</option>
                                    {[...new Set(students.map((s) => s.division).filter(Boolean))].sort().map((d) => (
                                        <option key={d} value={d}>{d}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">Status</label>
                                <select value={studentStatus} onChange={(e) => setStudentStatus(e.target.value)} className="w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded text-xs font-medium text-gray-700 outline-none">
                                    <option value="">All</option>
                                    {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Dense Administrative Table */}
                    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-xs">
                        <div className="px-4 py-2.5 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                            <span className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                                Enrolled Students ({students.length})
                            </span>
                            <span className="text-[11px] text-gray-400">
                                Click the view icon to inspect academic details
                            </span>
                        </div>

                        {loading ? (
                            <div className="p-12 flex flex-col items-center justify-center text-gray-400">
                                <div className="w-7 h-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-2" />
                                <p className="text-xs font-medium">Loading student records...</p>
                            </div>
                        ) : error ? (
                            <div className="p-10 text-center text-gray-500">
                                <FaExclamationTriangle className="mx-auto text-3xl mb-2 text-red-400" />
                                <p className="text-xs font-semibold text-red-600 mb-2">{error}</p>
                                <button
                                    onClick={fetchStudents}
                                    className="px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-md text-xs font-semibold transition cursor-pointer"
                                >
                                    Retry Loading
                                </button>
                            </div>
                        ) : students.length === 0 ? (
                            <div className="p-12 text-center text-gray-400">
                                <FaUserGraduate className="mx-auto text-3xl mb-2 text-gray-300" />
                                <p className="text-xs font-semibold text-gray-700">No Student Records Found</p>
                                <p className="text-[11px] text-gray-400 mt-0.5">Try adjusting your filters or search keywords.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-gray-50/80 text-gray-600 font-bold uppercase tracking-wider text-[10px] border-b border-gray-200">
                                            <th className="py-2.5 px-3">Roll</th>
                                            <th className="py-2.5 px-3">Enrollment No</th>
                                            <th className="py-2.5 px-3">Student Name</th>
                                            <th className="py-2.5 px-3">Program / Course</th>
                                            <th className="py-2.5 px-3">Department / Spec.</th>
                                            <th className="py-2.5 px-3">Year / Sem / Div</th>
                                            <th className="py-2.5 px-3">Email</th>
                                            <th className="py-2.5 px-3">Status</th>
                                            <th className="py-2.5 px-3 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 text-gray-700">
                                        {students.map((s) => (
                                            <tr key={s._id} className="hover:bg-blue-50/40 transition-colors">
                                                <td className="py-2.5 px-3 font-semibold text-gray-900">
                                                    {s.rollNumber ? `#${s.rollNumber}` : <span className="text-gray-400 italic">Not assigned</span>}
                                                </td>
                                                <td className="py-2.5 px-3 font-mono font-semibold text-blue-700">
                                                    {s.enrollmentNo || <span className="text-gray-400 italic">Pending</span>}
                                                </td>
                                                <td className="py-2.5 px-3 font-semibold text-gray-900">{s.name}</td>
                                                <td className="py-2.5 px-3">
                                                    <div className="flex items-center gap-1">
                                                        <span className="px-1.5 py-0.2 bg-gray-100 text-gray-700 font-bold rounded text-[10px]">{s.programs || 'UG'}</span>
                                                        <span className="font-medium text-gray-800">{s.course || 'B.Tech'}</span>
                                                    </div>
                                                </td>
                                                <td className="py-2.5 px-3">
                                                    <div className="font-medium text-gray-800">{s.department || 'General'}</div>
                                                    <div className="text-[10px] text-gray-400">{s.studentSpecialization ? `Spec: ${s.studentSpecialization}` : 'Core'}</div>
                                                </td>
                                                <td className="py-2.5 px-3">
                                                    <div className="flex items-center gap-1 text-[11px]">
                                                        <span className="font-semibold text-gray-700">Y{s.year || 1}</span>
                                                        <span className="text-gray-300">/</span>
                                                        <span className="font-semibold text-gray-700">S{s.semester || 1}</span>
                                                        <span className="text-gray-300">/</span>
                                                        <span className="font-semibold text-gray-700">{s.division || 'Not assigned'}</span>
                                                    </div>
                                                </td>
                                                <td className="py-2.5 px-3 font-mono text-[11px] text-gray-500 truncate max-w-[180px]">{s.email}</td>
                                                <td className="py-2.5 px-3">{statusBadge(s.studentStatus)}</td>
                                                <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <button
                                                            onClick={() => openDetails(s)}
                                                            className="p-1.5 bg-white border border-gray-200 hover:border-blue-400 hover:bg-blue-50 text-blue-600 rounded-md transition-colors inline-flex items-center justify-center shadow-xs cursor-pointer"
                                                            title="View details"
                                                            aria-label="View details"
                                                        >
                                                            <FaEye size={13} />
                                                        </button>
                                                        <button
                                                            onClick={() => openEdit(s, 'table')}
                                                            className="p-1.5 bg-white border border-gray-200 hover:border-blue-400 hover:bg-blue-50 text-gray-700 hover:text-blue-600 rounded-md transition-colors inline-flex items-center justify-center shadow-xs cursor-pointer"
                                                            title="Edit academic record"
                                                            aria-label="Edit academic record"
                                                        >
                                                            <FaEdit size={13} />
                                                        </button>
                                                    </div>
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

            {/* Single Modal Container & Backdrop for Student Records */}
            {selectedStudent && modalMode && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-xs"
                    onClick={cancelEdit}
                >
                    <div
                        className="bg-white w-full max-w-xl rounded-xl shadow-xl overflow-hidden border border-gray-200 flex flex-col max-h-[85vh] animate-in fade-in duration-150"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {modalMode === 'details' ? (
                            <>
                                {/* Clean Header */}
                                <div className="p-4 bg-white border-b border-gray-200 flex justify-between items-start">
                                    <div>
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Student Academic Record</div>
                                        <h3 className="text-base font-bold text-gray-900 mt-0.5">{selectedStudent.name}</h3>
                                        <p className="text-gray-500 text-xs font-mono mt-0.5 flex items-center gap-1.5">
                                            <FaEnvelope className="text-gray-400" size={11} /> {selectedStudent.email}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            onClick={closeModal}
                                            className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition cursor-pointer"
                                            title="Close"
                                            aria-label="Close"
                                        >
                                            <FaTimes size={14} />
                                        </button>
                                    </div>
                                </div>

                                {/* Body */}
                                <div className="p-4 space-y-3.5 max-h-[65vh] overflow-y-auto bg-gray-50/40 text-xs">
                                    {/* Academic Status */}
                                    <div className="flex items-center justify-between p-2.5 bg-white rounded-lg border border-gray-200 shadow-2xs">
                                        <div>
                                            <span className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">Academic Status</span>
                                            <div className="text-xs font-semibold text-gray-800 mt-0.5">Current enrollment standing</div>
                                        </div>
                                        <div>{statusBadge(selectedStudent.studentStatus)}</div>
                                    </div>

                                    {/* Academic Information Section */}
                                    <div className="space-y-2">
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                                            <FaUserGraduate className="text-blue-600" /> Academic Information
                                        </div>
                                        <div className="grid grid-cols-2 gap-2.5">
                                            <div className="p-2.5 bg-white rounded-lg border border-gray-200">
                                                <div className="text-[10px] font-bold uppercase text-gray-400">Enrollment Number</div>
                                                <div className="text-xs font-mono font-bold text-blue-700 mt-0.5">{selectedStudent.enrollmentNo || 'Not assigned'}</div>
                                            </div>
                                            <div className="p-2.5 bg-white rounded-lg border border-gray-200">
                                                <div className="text-[10px] font-bold uppercase text-gray-400">Class Roll Number</div>
                                                <div className="text-xs font-semibold text-gray-900 mt-0.5">{selectedStudent.rollNumber ? `#${selectedStudent.rollNumber}` : 'Not assigned'}</div>
                                            </div>
                                            <div className="p-2.5 bg-white rounded-lg border border-gray-200">
                                                <div className="text-[10px] font-bold uppercase text-gray-400">Program</div>
                                                <div className="text-xs font-semibold text-gray-800 mt-0.5">{selectedStudent.programs || 'UG'}</div>
                                            </div>
                                            <div className="p-2.5 bg-white rounded-lg border border-gray-200">
                                                <div className="text-[10px] font-bold uppercase text-gray-400">Course</div>
                                                <div className="text-xs font-semibold text-gray-800 mt-0.5">{selectedStudent.course || 'B.Tech'}</div>
                                            </div>
                                            <div className="p-2.5 bg-white rounded-lg border border-gray-200 col-span-2">
                                                <div className="text-[10px] font-bold uppercase text-gray-400">Department</div>
                                                <div className="text-xs font-semibold text-gray-900 mt-0.5">{selectedStudent.department || 'Not assigned'}</div>
                                            </div>
                                            <div className="p-2.5 bg-white rounded-lg border border-gray-200">
                                                <div className="text-[10px] font-bold uppercase text-gray-400">Specialization</div>
                                                <div className="text-xs font-semibold text-purple-700 mt-0.5">{selectedStudent.studentSpecialization || 'Core'}</div>
                                            </div>
                                            <div className="p-2.5 bg-white rounded-lg border border-gray-200">
                                                <div className="text-[10px] font-bold uppercase text-gray-400">Assigned Division</div>
                                                <div className="text-xs font-semibold text-gray-900 mt-0.5">{selectedStudent.division || 'Not assigned'}</div>
                                            </div>
                                            <div className="p-2.5 bg-white rounded-lg border border-gray-200">
                                                <div className="text-[10px] font-bold uppercase text-gray-400">Year of Study</div>
                                                <div className="text-xs font-semibold text-gray-800 mt-0.5">Year {selectedStudent.year || 1}</div>
                                            </div>
                                            <div className="p-2.5 bg-white rounded-lg border border-gray-200">
                                                <div className="text-[10px] font-bold uppercase text-gray-400">Current Semester</div>
                                                <div className="text-xs font-semibold text-gray-800 mt-0.5">Semester {selectedStudent.semester || 1}</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                 {/* Modal Footer */}
                                <div className="p-3 bg-white border-t border-gray-200 flex justify-between items-center">
                                    <button
                                        onClick={() => openEdit(selectedStudent, 'view')}
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-md text-xs font-semibold transition cursor-pointer"
                                    >
                                        <FaEdit size={12} /> Edit Academic Record
                                    </button>
                                    <button
                                        onClick={closeModal}
                                        className="px-4 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md text-xs font-semibold transition cursor-pointer"
                                    >
                                        Close
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                {/* Edit Mode Header */}
                                <div className="p-4 bg-white border-b border-gray-200 flex justify-between items-start">
                                    <div>
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Registrar Action</div>
                                        <h3 className="text-base font-bold text-gray-900 mt-0.5">Edit Academic Record</h3>
                                        <p className="text-gray-500 text-xs mt-0.5">
                                            <strong className="text-gray-800 font-semibold">{selectedStudent.name}</strong> • <span className="font-mono text-blue-700">{selectedStudent.enrollmentNo || 'Not assigned'}</span>
                                        </p>
                                    </div>
                                    <button
                                        onClick={cancelEdit}
                                        className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition cursor-pointer"
                                        title={editSource === 'table' ? "Close" : "Back to details"}
                                        aria-label={editSource === 'table' ? "Close" : "Back to details"}
                                    >
                                        <FaTimes size={14} />
                                    </button>
                                </div>

                                {/* Form */}
                                <form onSubmit={saveAcademicRecord} className="flex flex-col flex-1 overflow-hidden">
                                    <div className="p-4 space-y-4 max-h-[65vh] overflow-y-auto bg-gray-50/40 text-xs">
                                        {/* SECTION 1: ACADEMIC DETAILS */}
                                        <div className="space-y-2">
                                            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1 pb-1 border-b border-gray-200">
                                                Academic Details
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                <div>
                                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Program</label>
                                                    <select
                                                        value={editForm?.programs || ''}
                                                        onChange={(e) => handleEditChange('programs', e.target.value)}
                                                        className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-800 outline-none focus:border-blue-500"
                                                    >
                                                        <option value="">Select Program</option>
                                                        {(programsList.length > 0 ? programsList.map(p => p.name) : (hierarchyTree.map(p => p.name) || [])).map(p => (
                                                            <option key={p} value={p}>{p}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Course</label>
                                                    <select
                                                        value={editForm?.course || ''}
                                                        onChange={(e) => handleEditChange('course', e.target.value)}
                                                        className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-800 outline-none focus:border-blue-500"
                                                    >
                                                        <option value="">Select Course</option>
                                                        {(() => {
                                                            const pObj = hierarchyTree.find(p => p.name === editForm?.programs);
                                                            const cList = pObj ? pObj.courses.map(c => c.name) : coursesList.map(c => c.name);
                                                            const merged = Array.from(new Set([...cList, editForm?.course].filter(Boolean)));
                                                            return merged.map(c => <option key={c} value={c}>{c}</option>);
                                                        })()}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Department</label>
                                                    <select
                                                        value={editForm?.department || ''}
                                                        onChange={(e) => handleEditChange('department', e.target.value)}
                                                        className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-800 outline-none focus:border-blue-500"
                                                    >
                                                        <option value="">Select Department</option>
                                                        {(() => {
                                                            const pObj = hierarchyTree.find(p => p.name === editForm?.programs);
                                                            const cObj = pObj?.courses.find(c => c.name === editForm?.course);
                                                            const dList = cObj ? cObj.departments.map(d => d.name) : departmentsList.map(d => d.name);
                                                            const merged = Array.from(new Set([...dList, editForm?.department].filter(Boolean)));
                                                            return merged.map(d => <option key={d} value={d}>{d}</option>);
                                                        })()}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Specialization</label>
                                                    <select
                                                        value={editForm?.studentSpecialization || 'Core'}
                                                        onChange={(e) => handleEditChange('studentSpecialization', e.target.value)}
                                                        className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-800 outline-none focus:border-blue-500"
                                                    >
                                                        {(() => {
                                                            const pObj = hierarchyTree.find(p => p.name === editForm?.programs);
                                                            const cObj = pObj?.courses.find(c => c.name === editForm?.course);
                                                            const dObj = cObj?.departments.find(d => d.name === editForm?.department);
                                                            const sList = dObj ? dObj.specializations : ['Core'];
                                                            const merged = Array.from(new Set(['Core', ...sList, editForm?.studentSpecialization].filter(Boolean)));
                                                            return merged.map(s => <option key={s} value={s}>{s}</option>);
                                                        })()}
                                                    </select>
                                                </div>
                                            </div>
                                        </div>

                                        {/* SECTION 2: ENROLLMENT DETAILS */}
                                        <div className="space-y-2">
                                            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1 pb-1 border-b border-gray-200">
                                                Enrollment Details
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                <div>
                                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Year of Study</label>
                                                    <select
                                                        value={editForm?.year || 1}
                                                        onChange={(e) => handleEditChange('year', e.target.value)}
                                                        className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-800 outline-none focus:border-blue-500"
                                                    >
                                                        {(() => {
                                                            const pObj = hierarchyTree.find(p => p.name === editForm?.programs);
                                                            const cObj = pObj?.courses.find(c => c.name === editForm?.course);
                                                            const max = cObj?.durationYears || 4;
                                                            return Array.from({ length: max }, (_, i) => i + 1).map(y => (
                                                                <option key={y} value={y}>Year {y}</option>
                                                            ));
                                                        })()}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Semester</label>
                                                    <select
                                                        value={editForm?.semester || 1}
                                                        onChange={(e) => handleEditChange('semester', e.target.value)}
                                                        className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-800 outline-none focus:border-blue-500"
                                                    >
                                                        {(() => {
                                                            const pObj = hierarchyTree.find(p => p.name === editForm?.programs);
                                                            const cObj = pObj?.courses.find(c => c.name === editForm?.course);
                                                            const max = cObj?.totalSemesters || ((cObj?.durationYears || 4) * 2);
                                                            return Array.from({ length: max }, (_, i) => i + 1).map(s => (
                                                                <option key={s} value={s}>Semester {s}</option>
                                                            ));
                                                        })()}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Division</label>
                                                    <input
                                                        type="text"
                                                        value={editForm?.division || ''}
                                                        onChange={(e) => handleEditChange('division', e.target.value)}
                                                        placeholder="e.g. 1CSE1"
                                                        className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-800 outline-none focus:border-blue-500"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-bold uppercase text-gray-500 mb-0.5">Student Status</label>
                                                    <select
                                                        value={editForm?.studentStatus || 'Active'}
                                                        onChange={(e) => handleEditChange('studentStatus', e.target.value)}
                                                        className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-800 outline-none focus:border-blue-500"
                                                    >
                                                        {STATUS_OPTIONS.map((s) => (
                                                            <option key={s} value={s}>{s}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Security Notice */}
                                        <div className="flex items-start gap-2 p-2.5 bg-blue-50/70 border border-blue-200 rounded-lg text-[11px] text-blue-800">
                                            <FaIdCard className="text-blue-600 mt-0.5 shrink-0" />
                                            <span>Only academic-record fields are editable here. Credentials, authentication data and roles cannot be modified.</span>
                                        </div>
                                    </div>

                                    {/* Edit Modal Footer */}
                                    <div className="p-3 bg-white border-t border-gray-200 flex justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={cancelEdit}
                                            className="px-3.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md text-xs font-semibold transition cursor-pointer"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={saving}
                                            className="flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-md text-xs font-semibold transition shadow-xs cursor-pointer"
                                        >
                                            <FaCheck size={11} /> {saving ? 'Saving...' : 'Save Record'}
                                        </button>
                                    </div>
                                </form>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default RegistrarStudentRecords;
