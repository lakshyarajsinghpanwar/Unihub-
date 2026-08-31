import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaChartBar, FaFileCsv, FaSyncAlt, FaExclamationTriangle,
    FaUserGraduate, FaBuilding, FaBook, FaCalendarAlt, FaLayerGroup,
    FaUserTag, FaClipboardCheck, FaFileAlt
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const REPORT_TYPES = [
    { key: 'enrollment', label: 'Student Enrollment Report', icon: <FaUserGraduate /> },
    { key: 'department', label: 'Department-wise Student Report', icon: <FaBuilding /> },
    { key: 'course', label: 'Course/Program-wise Enrollment Report', icon: <FaBook /> },
    { key: 'semester', label: 'Semester-wise Enrollment Report', icon: <FaCalendarAlt /> },
    { key: 'year', label: 'Year-wise Student Distribution', icon: <FaLayerGroup /> },
    { key: 'status', label: 'Student Status Report', icon: <FaUserTag /> },
    { key: 'registration', label: 'Registration Report', icon: <FaClipboardCheck /> },
    { key: 'exam', label: 'Examination Summary', icon: <FaFileAlt /> },
];

// Filters relevant per report type
const REPORT_FILTERS = {
    enrollment: ['academicYear', 'program', 'course', 'department', 'specialization', 'year', 'semester', 'division', 'studentStatus'],
    department: ['academicYear', 'program', 'course', 'studentStatus'],
    course: ['academicYear', 'department', 'studentStatus'],
    semester: ['academicYear', 'program', 'course', 'department'],
    year: ['academicYear', 'program', 'course', 'department'],
    status: ['academicYear', 'program', 'course', 'department'],
    registration: ['academicYear', 'semester', 'registrationStatus'],
    exam: ['academicYear', 'semester', 'department'],
};

// Label for the value column in each report (for CSV/table interpretation)
const VALUE_LABEL = {
    enrollment: 'Student',
    department: 'Students',
    course: 'Students',
    semester: 'Students',
    year: 'Students',
    status: 'Students',
    registration: 'Registrations',
    exam: 'Exams',
};

const RegistrarReports = () => {
    const [reportType, setReportType] = useState('enrollment');
    const [columns, setColumns] = useState([]);
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [unauthorized, setUnauthorized] = useState(false);

    const [academicYear, setAcademicYear] = useState('');
    const [program, setProgram] = useState('');
    const [course, setCourse] = useState('');
    const [department, setDepartment] = useState('');
    const [specialization, setSpecialization] = useState('');
    const [year, setYear] = useState('');
    const [semester, setSemester] = useState('');
    const [division, setDivision] = useState('');
    const [studentStatus, setStudentStatus] = useState('');
    const [registrationStatus, setRegistrationStatus] = useState('');

    const [academicYears, setAcademicYears] = useState([]);
    const [programsList, setProgramsList] = useState([]);
    const [coursesList, setCoursesList] = useState([]);
    const [departmentsList, setDepartmentsList] = useState([]);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    useEffect(() => {
        const loadMeta = async () => {
            try {
                const [progRes, courseRes, deptRes] = await Promise.all([
                    axios.get(`${API}/api/academic-master/programs`, config),
                    axios.get(`${API}/api/academic-master/courses`, config),
                    axios.get(`${API}/api/academic-master/departments`, config),
                ]);
                setProgramsList(progRes.data || []);
                setCoursesList(courseRes.data || []);
                setDepartmentsList(deptRes.data || []);
            } catch (e) { /* filter options best-effort */ }
            try {
                const yRes = await axios.get(`${API}/api/calendar/years`, config);
                setAcademicYears((yRes.data || []).map((y) => y.label).filter(Boolean));
            } catch (e) { setAcademicYears([]); }
        };
        loadMeta();
    }, []);

    const buildParams = useCallback(() => {
        const params = { type: reportType };
        const applicable = REPORT_FILTERS[reportType] || [];
        if (applicable.includes('academicYear') && academicYear) params.academicYear = academicYear;
        if (applicable.includes('program') && program) params.program = program;
        if (applicable.includes('course') && course) params.course = course;
        if (applicable.includes('department') && department) params.department = department;
        if (applicable.includes('specialization') && specialization) params.specialization = specialization;
        if (applicable.includes('year') && year) params.year = year;
        if (applicable.includes('semester') && semester) params.semester = semester;
        if (applicable.includes('division') && division) params.division = division;
        if (applicable.includes('studentStatus') && studentStatus) params.studentStatus = studentStatus;
        if (applicable.includes('registrationStatus') && registrationStatus) params.registrationStatus = registrationStatus;
        return params;
    }, [reportType, academicYear, program, course, department, specialization, year, semester, division, studentStatus, registrationStatus]);

    const fetchReport = useCallback(async () => {
        setLoading(true);
        setError(null);
        setUnauthorized(false);
        try {
            const res = await axios.get(`${API}/api/registrar/reports`, { ...config, params: buildParams() });
            setColumns(res.data.columns || []);
            setRows(res.data.rows || []);
        } catch (e) {
            if (e.response?.status === 403) setUnauthorized(true);
            setError(e.response?.data?.message || 'Failed to generate report.');
            setColumns([]);
            setRows([]);
        } finally {
            setLoading(false);
        }
    }, [buildParams, reportType]);

    useEffect(() => {
        fetchReport();
    }, [fetchReport]);

    const handleExportCSV = () => {
        if (!rows.length) {
            toast.info('No data to export');
            return;
        }
        const headerRow = columns.map((c) => `"${c.label}"`).join(',');
        const dataRows = rows.map((r) => columns.map((c) => `"${r[c.key] ?? ''}"`).join(','));
        const csv = [headerRow, ...dataRows].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `${reportType}_Report_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success('Report exported successfully');
    };

    const applicable = REPORT_FILTERS[reportType] || [];
    const showFilter = (f) => applicable.includes(f);

    const FilterSelect = ({ value, onChange, label, options }) => (
        <div>
            <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">{label}</label>
            <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700">
                <option value="">All {label}s</option>
                {options.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
        </div>
    );

    const valueKey = columns.find((c) => !['name', 'label', 'Student Name', 'Department', 'Program', 'Course'].includes(c.label))?.key || '_id';

    // Compute footer total for aggregate reports
    const isAggregate = ['department', 'course', 'semester', 'year', 'status', 'registration', 'exam'].includes(reportType);
    const totalValue = isAggregate ? rows.reduce((sum, r) => sum + (Number(r[valueKey]) || 0), 0) : null;

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-blue-200">Registrar Office</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">University Reports</h1>
                        <p className="text-blue-100 text-sm mt-1">Institution-level official reports generated from live database records.</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button onClick={handleExportCSV} disabled={!rows.length} className="flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 disabled:opacity-50 border border-white/20 rounded-2xl text-sm font-bold transition-all">
                            <FaFileCsv /> Export CSV
                        </button>
                        <button onClick={fetchReport} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl text-sm font-bold transition-all">
                            <FaSyncAlt className={loading ? 'animate-spin' : ''} /> Generate
                        </button>
                    </div>
                </div>
            </div>

            {unauthorized ? (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-12 text-center">
                    <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                    <h3 className="text-xl font-bold text-red-800">Access Forbidden</h3>
                    <p className="text-sm text-red-600 mt-1">You are not authorized to generate reports (403).</p>
                </div>
            ) : (
                <>
                    {/* Report type selector */}
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                        <label className="block text-[11px] font-bold uppercase text-gray-400 mb-3">Select Report</label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            {REPORT_TYPES.map((rt) => (
                                <button
                                    key={rt.key}
                                    onClick={() => setReportType(rt.key)}
                                    className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all text-xs font-bold ${reportType === rt.key ? 'bg-blue-600 text-white border-blue-600 shadow-md' : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-blue-50 hover:border-blue-200'}`}
                                >
                                    <span className="text-lg">{rt.icon}</span>
                                    {rt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Filters */}
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                            {showFilter('academicYear') && <FilterSelect value={academicYear} onChange={setAcademicYear} label="Academic Year" options={academicYears} />}
                            {showFilter('program') && <FilterSelect value={program} onChange={setProgram} label="Program" options={programsList.map((p) => p.name)} />}
                            {showFilter('course') && <FilterSelect value={course} onChange={setCourse} label="Course" options={coursesList.map((c) => c.name)} />}
                            {showFilter('department') && <FilterSelect value={department} onChange={setDepartment} label="Department" options={departmentsList.map((d) => d.name)} />}
                            {showFilter('specialization') && <FilterSelect value={specialization} onChange={setSpecialization} label="Specialization" options={['Core']} />}
                            {showFilter('year') && <FilterSelect value={year} onChange={setYear} label="Year" options={[1, 2, 3, 4].map(String)} />}
                            {showFilter('semester') && <FilterSelect value={semester} onChange={setSemester} label="Semester" options={[1, 2, 3, 4, 5, 6, 7, 8].map(String)} />}
                            {showFilter('division') && (
                                <div>
                                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Division</label>
                                    <input value={division} onChange={(e) => setDivision(e.target.value)} placeholder="e.g. 1CSE1" className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700" />
                                </div>
                            )}
                            {showFilter('studentStatus') && <FilterSelect value={studentStatus} onChange={setStudentStatus} label="Student Status" options={['Active', 'Inactive', 'Graduated', 'Suspended', 'Withdrawn']} />}
                            {showFilter('registrationStatus') && <FilterSelect value={registrationStatus} onChange={setRegistrationStatus} label="Registration Status" options={['submitted', 'approved', 'rejected']} />}
                        </div>
                    </div>

                    {/* Report table */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h2 className="text-base font-black text-gray-900 flex items-center gap-2"><FaChartBar className="text-blue-600" /> {REPORT_TYPES.find((r) => r.key === reportType)?.label}</h2>
                                <p className="text-xs text-gray-500 font-medium mt-0.5">{rows.length} {VALUE_LABEL[reportType] || 'records'} generated from live data</p>
                            </div>
                            {totalValue !== null && (
                                <div className="px-4 py-2 bg-blue-50 text-blue-700 rounded-xl text-sm font-black">Total: {totalValue}</div>
                            )}
                        </div>
                        {loading ? (
                            <div className="p-16 flex flex-col items-center justify-center text-gray-400">
                                <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
                                <p className="text-sm font-bold">Generating Report...</p>
                            </div>
                        ) : error ? (
                            <div className="p-16 text-center">
                                <FaExclamationTriangle className="mx-auto text-4xl mb-3 text-red-300" />
                                <p className="text-base font-bold text-red-600">{error}</p>
                            </div>
                        ) : rows.length === 0 ? (
                            <div className="p-16 text-center text-gray-400">
                                <FaChartBar className="mx-auto text-4xl mb-3 text-gray-300" />
                                <p className="text-base font-bold text-gray-700">No data found for this report</p>
                                <p className="text-xs text-gray-400 mt-1">Try adjusting the filters.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-gray-50/80 text-gray-500 font-black uppercase tracking-wider text-[10px] border-b border-gray-100">
                                            {columns.map((c) => <th key={c.key} className="py-3.5 px-4">{c.label}</th>)}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                        {rows.map((r, idx) => (
                                            <tr key={idx} className="hover:bg-blue-50/50 transition-colors">
                                                {columns.map((c) => (
                                                    <td key={c.key} className={`py-3 px-4 ${String(r[c.key]).length >= 20 ? 'max-w-xs truncate' : ''}`}>{r[c.key] ?? '-'}</td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
};

export default RegistrarReports;
