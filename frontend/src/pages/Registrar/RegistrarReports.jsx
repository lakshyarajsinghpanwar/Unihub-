import { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaChartBar, FaFileCsv, FaSyncAlt, FaExclamationTriangle,
    FaUserGraduate, FaBuilding, FaBook, FaCalendarAlt, FaLayerGroup,
    FaUserTag, FaClipboardCheck, FaFileAlt, FaUndo, FaSpinner
} from 'react-icons/fa';

const API = `${API_BASE_URL}`;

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
    enrollment: 'students',
    department: 'students',
    course: 'students',
    semester: 'students',
    year: 'students',
    status: 'students',
    registration: 'registrations',
    exam: 'exams',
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

    const resetFilters = () => {
        setAcademicYear('');
        setProgram('');
        setCourse('');
        setDepartment('');
        setSpecialization('');
        setYear('');
        setSemester('');
        setDivision('');
        setStudentStatus('');
        setRegistrationStatus('');
    };

    const hasActiveFilters = Boolean(
        academicYear || program || course || department || specialization ||
        year || semester || division || studentStatus || registrationStatus
    );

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
            <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">{label}</label>
            <select
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-gray-50/80 border border-gray-200 rounded-md text-xs font-semibold text-gray-800 hover:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500 transition cursor-pointer"
            >
                <option value="">All {label}s</option>
                {options.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
        </div>
    );

    const valueKey = columns.find((c) => !['name', 'label', 'Student Name', 'Department', 'Program', 'Course'].includes(c.label))?.key || '_id';

    // Compute footer total for aggregate reports
    const isAggregate = ['department', 'course', 'semester', 'year', 'status', 'registration', 'exam'].includes(reportType);
    const totalValue = isAggregate ? rows.reduce((sum, r) => sum + (Number(r[valueKey]) || 0), 0) : null;

    const renderCellContent = (colKey, val) => {
        if (val === null || val === undefined || val === '') {
            return <span className="text-gray-400 font-normal">—</span>;
        }
        const strVal = String(val).trim();
        const lower = strVal.toLowerCase();
        if (colKey === 'studentStatus' || colKey === 'status' || colKey === 'registrationStatus') {
            let badgeClass = 'bg-gray-100 text-gray-700 border-gray-200';
            if (lower === 'active' || lower === 'approved') badgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
            else if (lower === 'submitted' || lower === 'pending') badgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
            else if (lower === 'rejected' || lower === 'suspended' || lower === 'withdrawn') badgeClass = 'bg-rose-50 text-rose-700 border-rose-200';
            else if (lower === 'graduated') badgeClass = 'bg-blue-50 text-blue-700 border-blue-200';
            return (
                <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${badgeClass}`}>
                    {strVal}
                </span>
            );
        }
        return strVal;
    };

    return (
        <div className="space-y-3.5">
            {/* ── Compact ERP Page Header ───────────────────────────────────────── */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-200">
                <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Registrar Office</div>
                    <h1 className="text-xl font-bold text-gray-900 tracking-tight mt-0.5">University Reports</h1>
                    <p className="text-gray-500 text-xs mt-0.5">
                        Institution-level reports generated from live database records.
                    </p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                    <button
                        onClick={handleExportCSV}
                        disabled={!rows.length || loading}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 disabled:opacity-40 text-gray-700 rounded-md text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                        title="Export current report to CSV"
                    >
                        <FaFileCsv size={12} className="text-emerald-600" /> Export CSV
                    </button>
                    <button
                        onClick={fetchReport}
                        disabled={loading}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-md text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                        title="Generate report from database"
                    >
                        <FaSyncAlt size={11} className={loading ? 'animate-spin' : ''} /> Generate
                    </button>
                </div>
            </div>

            {unauthorized ? (
                <div className="bg-red-50 border border-red-200 rounded-lg p-8 text-center">
                    <FaExclamationTriangle className="mx-auto text-3xl text-red-500 mb-2" />
                    <h3 className="text-sm font-bold text-red-900">Access Forbidden</h3>
                    <p className="text-xs text-red-700 mt-0.5">You are not authorized to generate registrar reports (403).</p>
                </div>
            ) : (
                <>
                    {/* ── Report Type Selector (Compact Segmented Grid) ─────────────── */}
                    <div className="bg-white rounded-lg border border-gray-200 p-3 shadow-xs">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2">
                            Select Report
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {REPORT_TYPES.map((rt) => {
                                const isSelected = reportType === rt.key;
                                return (
                                    <button
                                        key={rt.key}
                                        type="button"
                                        onClick={() => setReportType(rt.key)}
                                        className={`flex items-center gap-2.5 px-3 py-2 rounded-md border text-left transition-all h-[44px] cursor-pointer ${
                                            isSelected
                                                ? 'bg-blue-600 text-white border-blue-600 shadow-xs font-semibold'
                                                : 'bg-white text-gray-700 border-gray-200 hover:bg-blue-50/50 hover:border-blue-300 font-medium'
                                        }`}
                                    >
                                        <span className={`text-sm shrink-0 ${isSelected ? 'text-white' : 'text-blue-600'}`}>
                                            {rt.icon}
                                        </span>
                                        <span className="text-xs leading-tight line-clamp-2">
                                            {rt.label}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* ── Compact Report Filters ────────────────────────────────────── */}
                    <div className="bg-white rounded-lg border border-gray-200 p-3 shadow-xs">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                                Report Filters
                            </span>
                            {hasActiveFilters && (
                                <button
                                    onClick={resetFilters}
                                    type="button"
                                    className="flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 transition cursor-pointer"
                                >
                                    <FaUndo size={9} /> Reset Filters
                                </button>
                            )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                            {showFilter('academicYear') && (
                                <FilterSelect value={academicYear} onChange={setAcademicYear} label="Academic Year" options={academicYears} />
                            )}
                            {showFilter('program') && (
                                <FilterSelect value={program} onChange={setProgram} label="Program" options={programsList.map((p) => p.name)} />
                            )}
                            {showFilter('course') && (
                                <FilterSelect value={course} onChange={setCourse} label="Course" options={coursesList.map((c) => c.name)} />
                            )}
                            {showFilter('department') && (
                                <FilterSelect value={department} onChange={setDepartment} label="Department" options={departmentsList.map((d) => d.name)} />
                            )}
                            {showFilter('specialization') && (
                                <FilterSelect value={specialization} onChange={setSpecialization} label="Specialization" options={['Core']} />
                            )}
                            {showFilter('year') && (
                                <FilterSelect value={year} onChange={setYear} label="Year" options={[1, 2, 3, 4].map(String)} />
                            )}
                            {showFilter('semester') && (
                                <FilterSelect value={semester} onChange={setSemester} label="Semester" options={[1, 2, 3, 4, 5, 6, 7, 8].map(String)} />
                            )}
                            {showFilter('division') && (
                                <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">Division</label>
                                    <input
                                        value={division}
                                        onChange={(e) => setDivision(e.target.value)}
                                        placeholder="e.g. 1CSE1"
                                        className="w-full px-2.5 py-1.5 bg-gray-50/80 border border-gray-200 rounded-md text-xs font-semibold text-gray-800 hover:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500 transition"
                                    />
                                </div>
                            )}
                            {showFilter('studentStatus') && (
                                <FilterSelect value={studentStatus} onChange={setStudentStatus} label="Student Status" options={['Active', 'Inactive', 'Graduated', 'Suspended', 'Withdrawn']} />
                            )}
                            {showFilter('registrationStatus') && (
                                <FilterSelect value={registrationStatus} onChange={setRegistrationStatus} label="Registration Status" options={['submitted', 'approved', 'rejected']} />
                            )}
                        </div>
                    </div>

                    {/* ── Report Result Area ────────────────────────────────────────── */}
                    <div className="bg-white rounded-lg border border-gray-200 shadow-xs overflow-hidden">
                        <div className="px-4 py-2.5 border-b border-gray-200 flex items-center justify-between bg-gray-50/50">
                            <div>
                                <h2 className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                                    <FaChartBar className="text-blue-600" size={12} />
                                    {REPORT_TYPES.find((r) => r.key === reportType)?.label}
                                </h2>
                                <p className="text-[11px] text-gray-500 font-medium">
                                    {rows.length} {VALUE_LABEL[reportType] || 'records'} generated from live data
                                </p>
                            </div>
                            {totalValue !== null && (
                                <div className="px-2.5 py-1 bg-blue-50 border border-blue-200 text-blue-800 rounded-md text-xs font-bold">
                                    Total: {totalValue}
                                </div>
                            )}
                        </div>

                        {loading ? (
                            <div className="p-12 flex flex-col items-center justify-center text-gray-400">
                                <FaSpinner className="animate-spin text-blue-600 mb-2" size={24} />
                                <p className="text-xs font-semibold text-gray-600">Generating report from database records...</p>
                            </div>
                        ) : error ? (
                            <div className="p-8 text-center">
                                <FaExclamationTriangle className="mx-auto text-2xl text-red-500 mb-2" />
                                <p className="text-xs font-bold text-red-700">{error}</p>
                                <button
                                    onClick={fetchReport}
                                    className="mt-2 px-3 py-1 bg-white border border-gray-200 hover:bg-gray-50 rounded text-xs font-medium text-gray-700"
                                >
                                    Try Again
                                </button>
                            </div>
                        ) : rows.length === 0 ? (
                            <div className="p-12 text-center text-gray-400">
                                <FaChartBar className="mx-auto text-3xl mb-2 text-gray-300" />
                                <p className="text-xs font-bold text-gray-700">No records found for this report criteria</p>
                                <p className="text-[11px] text-gray-400 mt-0.5">Try changing or clearing the applied filters above.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead className="sticky top-0 z-10">
                                        <tr className="bg-gray-50 text-gray-600 font-bold uppercase tracking-wider text-[10px] border-b border-gray-200 shadow-xs">
                                            {columns.map((c) => (
                                                <th key={c.key} className="py-2.5 px-3.5 whitespace-nowrap">
                                                    {c.label}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 text-gray-700 font-medium">
                                        {rows.map((r, idx) => (
                                            <tr key={idx} className="hover:bg-blue-50/30 transition-colors">
                                                {columns.map((c) => (
                                                    <td
                                                        key={c.key}
                                                        className={`py-2 px-3.5 ${
                                                            String(r[c.key]).length >= 24 ? 'max-w-xs truncate' : ''
                                                        }`}
                                                        title={r[c.key] ? String(r[c.key]) : undefined}
                                                    >
                                                        {renderCellContent(c.key, r[c.key])}
                                                    </td>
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
