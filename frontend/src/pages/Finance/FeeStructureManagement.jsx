import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaPlus, FaEdit, FaToggleOn, FaToggleOff, FaHistory,
    FaDownload, FaCheck, FaSpinner, FaSearch, FaLayerGroup, FaCalculator
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { FINANCE_API, formatMoney, exportCsv, OPTIONS_DEFAULTS } from './FinanceShared';

const emptyForm = {
    program: '',
    course: '',
    department: '',
    specialization: 'Core',
    academicYear: '',
    semester: '1',
    name: '',
    amount: '',
    isActive: true
};

const FeeStructureManagement = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [options, setOptions] = useState({ ...OPTIONS_DEFAULTS, hierarchy: [] });
    const [filters, setFilters] = useState({
        search: '',
        program: '',
        course: '',
        department: '',
        specialization: '',
        academicYear: '',
        semester: '',
        active: ''
    });
    const [structures, setStructures] = useState([]);
    const [loading, setLoading] = useState(true);

    const [modal, setModal] = useState(null); // 'create' | 'edit'
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);

    const [dup, setDup] = useState({
        sourceAcademicYear: '',
        targetAcademicYear: '',
        program: '',
        course: '',
        department: '',
        specialization: '',
        semester: '',
        open: false
    });
    const [dupBusy, setDupBusy] = useState(false);

    // Fetch master options & hierarchy
    const loadOptions = useCallback(async () => {
        try {
            const res = await axios.get(`${FINANCE_API}/options`, config);
            const data = res.data;
            setOptions(prev => ({
                ...prev,
                ...data,
                hierarchy: data.hierarchy || []
            }));
            const defaultYear = data.academicYears?.[0] || '2026-2027';
            setFilters(f => ({ ...f, academicYear: f.academicYear || defaultYear }));
            setDup(d => ({
                ...d,
                sourceAcademicYear: d.sourceAcademicYear || defaultYear,
                targetAcademicYear: d.targetAcademicYear || (data.academicYears?.[1] || '2027-2028')
            }));
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load options from master data');
        }
    }, [config]);

    // Fetch fee structures from backend
    const loadStructures = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (filters.search) params.search = filters.search;
            if (filters.program) params.program = filters.program;
            if (filters.course) params.course = filters.course;
            if (filters.department) params.department = filters.department;
            if (filters.specialization) params.specialization = filters.specialization;
            if (filters.academicYear) params.academicYear = filters.academicYear;
            if (filters.semester) params.semester = filters.semester;
            if (filters.active !== '') params.active = filters.active;

            const res = await axios.get(`${FINANCE_API}/fee-structures`, { params, ...config });
            setStructures(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load fee structures');
        } finally {
            setLoading(false);
        }
    }, [filters, config]);

    useEffect(() => { loadOptions(); }, [loadOptions]);
    useEffect(() => { loadStructures(); }, [loadStructures]);

    // Hierarchy helper functions for cascading dropdowns
    const hierarchy = options.hierarchy || [];

    const availablePrograms = useMemo(() => {
        if (hierarchy.length > 0) return hierarchy.map(h => h.name);
        return options.programs?.length > 0 ? options.programs : ['UG', 'PG'];
    }, [hierarchy, options.programs]);

    const getCoursesForProgram = useCallback((progName) => {
        const prog = hierarchy.find(p => p.name === progName);
        if (prog && prog.courses?.length > 0) return prog.courses.map(c => c.name);
        return options.courses?.length > 0 ? options.courses : ['B.Tech'];
    }, [hierarchy, options.courses]);

    const getDepartmentsForCourse = useCallback((progName, courseName) => {
        const prog = hierarchy.find(p => p.name === progName);
        if (prog) {
            const crs = prog.courses?.find(c => c.name === courseName);
            if (crs && crs.departments?.length > 0) return crs.departments.map(d => d.name);
        }
        return options.departments?.length > 0 ? options.departments : ['Computer Science & Engineering'];
    }, [hierarchy, options.departments]);

    const getSpecializationsForDepartment = useCallback((progName, courseName, deptName) => {
        const prog = hierarchy.find(p => p.name === progName);
        if (prog) {
            const crs = prog.courses?.find(c => c.name === courseName);
            if (crs) {
                const dept = crs.departments?.find(d => d.name === deptName);
                if (dept && dept.specializations?.length > 0) return dept.specializations;
            }
        }
        return options.specializations?.length > 0 ? options.specializations : ['Core'];
    }, [hierarchy, options.specializations]);

    const getSemestersForCourse = useCallback((progName, courseName) => {
        const prog = hierarchy.find(p => p.name === progName);
        if (prog) {
            const crs = prog.courses?.find(c => c.name === courseName);
            if (crs && crs.totalSemesters) {
                return Array.from({ length: crs.totalSemesters }, (_, i) => i + 1);
            }
        }
        return [1, 2, 3, 4, 5, 6, 7, 8];
    }, [hierarchy]);

    // Modal Form Cascading Handlers
    const handleProgramChange = (e) => {
        const p = e.target.value;
        const courses = getCoursesForProgram(p);
        const firstCourse = courses[0] || '';
        const depts = getDepartmentsForCourse(p, firstCourse);
        const firstDept = depts[0] || '';
        const specs = getSpecializationsForDepartment(p, firstCourse, firstDept);
        const firstSpec = specs.includes('Core') ? 'Core' : (specs[0] || 'Core');
        const sems = getSemestersForCourse(p, firstCourse);

        setForm(f => ({
            ...f,
            program: p,
            course: firstCourse,
            department: firstDept,
            specialization: firstSpec,
            semester: sems.includes(Number(f.semester)) ? f.semester : String(sems[0] || '1')
        }));
    };

    const handleCourseChange = (e) => {
        const c = e.target.value;
        const depts = getDepartmentsForCourse(form.program, c);
        const firstDept = depts[0] || '';
        const specs = getSpecializationsForDepartment(form.program, c, firstDept);
        const firstSpec = specs.includes('Core') ? 'Core' : (specs[0] || 'Core');
        const sems = getSemestersForCourse(form.program, c);

        setForm(f => ({
            ...f,
            course: c,
            department: firstDept,
            specialization: firstSpec,
            semester: sems.includes(Number(f.semester)) ? f.semester : String(sems[0] || '1')
        }));
    };

    const handleDepartmentChange = (e) => {
        const d = e.target.value;
        const specs = getSpecializationsForDepartment(form.program, form.course, d);
        const firstSpec = specs.includes('Core') ? 'Core' : (specs[0] || 'Core');

        setForm(f => ({
            ...f,
            department: d,
            specialization: firstSpec
        }));
    };

    // Calculate current scope total from existing structures
    const currentScopeTotal = useMemo(() => {
        if (!form.program || !form.course || !form.department || !form.academicYear || !form.semester) return 0;
        const activeForScope = structures.filter(s =>
            s.isActive &&
            (s.program || 'UG') === form.program &&
            s.course === form.course &&
            s.department === form.department &&
            (s.specialization || 'Core') === (form.specialization || 'Core') &&
            s.academicYear === form.academicYear &&
            Number(s.semester) === Number(form.semester) &&
            (!editing || s._id !== editing._id)
        );
        const existingSum = activeForScope.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
        const adding = form.isActive !== false ? (Number(form.amount) || 0) : 0;
        return existingSum + adding;
    }, [structures, form, editing]);

    const openCreate = () => {
        setEditing(null);
        const defaultProg = availablePrograms[0] || 'UG';
        const courses = getCoursesForProgram(defaultProg);
        const defaultCourse = courses[0] || 'B.Tech';
        const depts = getDepartmentsForCourse(defaultProg, defaultCourse);
        const defaultDept = depts[0] || 'Computer Science & Engineering';
        const specs = getSpecializationsForDepartment(defaultProg, defaultCourse, defaultDept);
        const defaultSpec = specs.includes('Core') ? 'Core' : (specs[0] || 'Core');
        const defaultYear = options.academicYears?.[0] || '2026-2027';

        setForm({
            ...emptyForm,
            program: defaultProg,
            course: defaultCourse,
            department: defaultDept,
            specialization: defaultSpec,
            academicYear: defaultYear,
            semester: '1',
            name: '',
            amount: '',
            isActive: true
        });
        setModal('create');
    };

    const openEdit = (s) => {
        setEditing(s);
        setForm({
            name: s.name,
            amount: String(s.amount),
            program: s.program || 'UG',
            course: s.course,
            department: s.department,
            specialization: s.specialization || 'Core',
            semester: String(s.semester),
            academicYear: s.academicYear,
            isActive: s.isActive !== false
        });
        setModal('edit');
    };

    const saveStructure = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const payload = {
                name: form.name.trim(),
                amount: Number(form.amount),
                program: form.program,
                course: form.course,
                department: form.department,
                specialization: form.specialization || 'Core',
                semester: Number(form.semester),
                academicYear: form.academicYear,
                isActive: form.isActive !== false
            };

            if (modal === 'edit') {
                await axios.patch(`${FINANCE_API}/fee-structures/${editing._id}`, payload, config);
                toast.success('Fee component updated');
            } else {
                await axios.post(`${FINANCE_API}/fee-structures`, payload, config);
                toast.success('Fee component created');
            }
            setModal(null);
            loadStructures();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save fee component');
        } finally {
            setSaving(false);
        }
    };

    const toggle = async (s) => {
        try {
            if (s.isActive) {
                if (!window.confirm(`Deactivate "${s.name}"? Existing student fee records are unaffected.`)) return;
                await axios.post(`${FINANCE_API}/fee-structures/${s._id}/deactivate`, {}, config);
                toast.success('Component deactivated');
            } else {
                await axios.post(`${FINANCE_API}/fee-structures/${s._id}/activate`, {}, config);
                toast.success('Component activated');
            }
            loadStructures();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to toggle component');
        }
    };

    const runDuplicate = async (e) => {
        e.preventDefault();
        const confirmMsg = `Duplicate all active fee structures from ${dup.sourceAcademicYear} to ${dup.targetAcademicYear}? Existing target records will be preserved.`;
        if (!window.confirm(confirmMsg)) return;
        setDupBusy(true);
        try {
            const res = await axios.post(`${FINANCE_API}/fee-structures/duplicate`, {
                sourceAcademicYear: dup.sourceAcademicYear,
                targetAcademicYear: dup.targetAcademicYear,
                program: dup.program || undefined,
                course: dup.course || undefined,
                department: dup.department || undefined,
                specialization: dup.specialization || undefined,
                semester: dup.semester || undefined
            }, config);
            toast.success(res.data.message);
            setDup({ ...dup, open: false });
            loadOptions();
            loadStructures();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to duplicate structures');
        } finally {
            setDupBusy(false);
        }
    };

    const exportStructures = () => {
        const ok = exportCsv(structures.map(s => ({
            'Program': s.program || 'UG',
            'Course': s.course,
            'Department': s.department,
            'Specialization': s.specialization || 'Core',
            'Academic Year': s.academicYear,
            'Semester': `Semester ${s.semester}`,
            'Component': s.name,
            'Amount': s.amount,
            'Status': s.isActive ? 'Active' : 'Inactive'
        })), 'fee-structures-master.csv');
        if (!ok) toast.error('Nothing to export');
    };

    return (
        <div className="p-6 space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Fee Structure Management</h1>
                    <p className="text-sm text-gray-500">
                        Scoped fee component library matching UniHub academic master hierarchy ({user?.name || 'Finance Officer'})
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button onClick={exportStructures} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg">
                        <FaDownload /> Export CSV
                    </button>
                    <button onClick={() => setDup({ ...dup, open: true })} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg">
                        <FaHistory /> Duplicate for New Year
                    </button>
                    <button onClick={openCreate} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm">
                        <FaPlus /> Add Component
                    </button>
                </div>
            </div>

            {/* Filters Bar */}
            <div className="bg-white border rounded-xl p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-2.5 items-end">
                    <div className="col-span-1 sm:col-span-2">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Search</label>
                        <div className="relative mt-1">
                            <FaSearch className="absolute left-2.5 top-2.5 text-gray-400 text-xs" />
                            <input
                                value={filters.search}
                                onChange={e => setFilters({ ...filters, search: e.target.value })}
                                placeholder="Component name, code..."
                                className="w-full pl-8 pr-3 py-1.5 border rounded-lg text-xs"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Program</label>
                        <select value={filters.program} onChange={e => setFilters({ ...filters, program: e.target.value })}
                            className="mt-1 w-full border rounded-lg px-2 py-1.5 text-xs">
                            <option value="">All Programs</option>
                            {availablePrograms.map(p => <option key={p} value={p}>{p}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Course</label>
                        <select value={filters.course} onChange={e => setFilters({ ...filters, course: e.target.value })}
                            className="mt-1 w-full border rounded-lg px-2 py-1.5 text-xs">
                            <option value="">All Courses</option>
                            {options.courses?.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Department</label>
                        <select value={filters.department} onChange={e => setFilters({ ...filters, department: e.target.value })}
                            className="mt-1 w-full border rounded-lg px-2 py-1.5 text-xs">
                            <option value="">All Departments</option>
                            {options.departments?.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Specialization</label>
                        <select value={filters.specialization} onChange={e => setFilters({ ...filters, specialization: e.target.value })}
                            className="mt-1 w-full border rounded-lg px-2 py-1.5 text-xs">
                            <option value="">All Specializations</option>
                            {(options.specializations || ['Core']).map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Academic Year</label>
                        <select value={filters.academicYear} onChange={e => setFilters({ ...filters, academicYear: e.target.value })}
                            className="mt-1 w-full border rounded-lg px-2 py-1.5 text-xs">
                            <option value="">All Years</option>
                            {options.academicYears?.map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Semester</label>
                        <select value={filters.semester} onChange={e => setFilters({ ...filters, semester: e.target.value })}
                            className="mt-1 w-full border rounded-lg px-2 py-1.5 text-xs">
                            <option value="">All Sem</option>
                            {options.semesters?.map(s => <option key={s} value={s}>Sem {s}</option>)}
                        </select>
                    </div>
                </div>
            </div>

            {/* Structure table */}
            <div className="bg-white border rounded-xl overflow-x-auto shadow-sm">
                <div className="px-4 py-3 border-b bg-gray-50 flex items-center justify-between">
                    <div className="font-bold text-gray-800 text-sm flex items-center gap-2">
                        <FaLayerGroup className="text-indigo-600" />
                        Fee Structure Components ({structures.length})
                    </div>
                    <span className="text-xs text-gray-400 font-medium">Single Source of Truth: Subject & Academic Master Data</span>
                </div>
                <table className="w-full text-sm">
                    <thead>
                        <tr className="border-b bg-gray-50 text-left text-xs font-bold uppercase tracking-wide text-gray-500">
                            <th className="px-3 py-2.5">Program</th>
                            <th className="px-3 py-2.5">Course</th>
                            <th className="px-3 py-2.5">Department</th>
                            <th className="px-3 py-2.5">Specialization</th>
                            <th className="px-3 py-2.5">Academic Year</th>
                            <th className="px-3 py-2.5">Sem</th>
                            <th className="px-3 py-2.5">Component</th>
                            <th className="px-3 py-2.5 text-right">Amount</th>
                            <th className="px-3 py-2.5">Status</th>
                            <th className="px-3 py-2.5 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading && (
                            <tr>
                                <td colSpan={10} className="px-3 py-10 text-center text-gray-400">
                                    <FaSpinner className="inline animate-spin mr-2" /> Loading fee structures…
                                </td>
                            </tr>
                        )}
                        {!loading && structures.length === 0 && (
                            <tr>
                                <td colSpan={10} className="px-3 py-10 text-center text-gray-400">
                                    No fee components match the current filters.
                                </td>
                            </tr>
                        )}
                        {structures.map(s => (
                            <tr key={s._id} className={`border-b hover:bg-gray-50 transition-colors ${s.isActive ? '' : 'opacity-60 bg-gray-50/50'}`}>
                                <td className="px-3 py-2.5 font-medium text-xs text-indigo-700">{s.program || 'UG'}</td>
                                <td className="px-3 py-2.5 font-semibold text-gray-800 text-xs">{s.course}</td>
                                <td className="px-3 py-2.5 text-xs text-gray-600">{s.department}</td>
                                <td className="px-3 py-2.5 text-xs">
                                    <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-semibold border border-sky-200">
                                        {s.specialization || 'Core'}
                                    </span>
                                </td>
                                <td className="px-3 py-2.5 text-xs text-gray-600">{s.academicYear}</td>
                                <td className="px-3 py-2.5 text-xs font-semibold">Sem {s.semester}</td>
                                <td className="px-3 py-2.5 font-semibold text-gray-800">{s.name}</td>
                                <td className="px-3 py-2.5 text-right font-bold text-gray-900">{formatMoney(s.amount)}</td>
                                <td className="px-3 py-2.5">
                                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${s.isActive ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' : 'bg-gray-100 text-gray-500'}`}>
                                        {s.isActive ? 'Active' : 'Inactive'}
                                    </span>
                                </td>
                                <td className="px-3 py-2.5 text-right">
                                    <div className="flex items-center justify-end gap-1.5">
                                        <button onClick={() => openEdit(s)} title="Edit"
                                            className="px-2 py-1 text-xs font-semibold text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md">
                                            <FaEdit />
                                        </button>
                                        <button onClick={() => toggle(s)} title={s.isActive ? 'Deactivate' : 'Activate'}
                                            className={`px-2 py-1 text-xs font-semibold border rounded-md ${s.isActive ? 'text-rose-600 bg-rose-50 border-rose-200 hover:bg-rose-100' : 'text-emerald-600 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'}`}>
                                            {s.isActive ? <FaToggleOff /> : <FaToggleOn />}
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Create/Edit Modal with strict 9-step cascading field ordering */}
            {modal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl p-6 overflow-y-auto max-h-[90vh]">
                        <div className="flex items-center justify-between border-b pb-3">
                            <div>
                                <h3 className="font-bold text-gray-800 text-lg">
                                    {modal === 'edit' ? 'Edit Fee Component' : 'Add Fee Component'}
                                </h3>
                                <p className="text-xs text-gray-500">
                                    Configure scoped fee component following UniHub academic hierarchy
                                </p>
                            </div>
                            <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-700 text-2xl font-bold">×</button>
                        </div>

                        <form onSubmit={saveStructure} className="mt-4 space-y-4">
                            {/* 1. Program * & 2. Course * */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-gray-600 uppercase">1. Program *</label>
                                    <select
                                        required
                                        value={form.program}
                                        onChange={handleProgramChange}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500"
                                    >
                                        {availablePrograms.map(p => <option key={p} value={p}>{p}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-600 uppercase">2. Course *</label>
                                    <select
                                        required
                                        value={form.course}
                                        onChange={handleCourseChange}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500"
                                    >
                                        {getCoursesForProgram(form.program).map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                            </div>

                            {/* 3. Department * & 4. Specialization * */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-gray-600 uppercase">3. Department *</label>
                                    <select
                                        required
                                        value={form.department}
                                        onChange={handleDepartmentChange}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500"
                                    >
                                        {getDepartmentsForCourse(form.program, form.course).map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-600 uppercase">4. Specialization *</label>
                                    <select
                                        required
                                        value={form.specialization}
                                        onChange={e => setForm({ ...form, specialization: e.target.value })}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500"
                                    >
                                        {getSpecializationsForDepartment(form.program, form.course, form.department).map(s => (
                                            <option key={s} value={s}>{s}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* 5. Academic Year * & 6. Semester * */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-gray-600 uppercase">5. Academic Year *</label>
                                    <select
                                        required
                                        value={form.academicYear}
                                        onChange={e => setForm({ ...form, academicYear: e.target.value })}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500"
                                    >
                                        {options.academicYears?.map(y => <option key={y} value={y}>{y}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-600 uppercase">6. Semester *</label>
                                    <select
                                        required
                                        value={form.semester}
                                        onChange={e => setForm({ ...form, semester: e.target.value })}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500"
                                    >
                                        {getSemestersForCourse(form.program, form.course).map(s => (
                                            <option key={s} value={s}>Semester {s}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* 7. Fee Component Name * */}
                            <div>
                                <label className="text-xs font-bold text-gray-600 uppercase">7. Fee Component Name *</label>
                                <input
                                    required
                                    value={form.name}
                                    onChange={e => setForm({ ...form, name: e.target.value })}
                                    placeholder="e.g. Tuition Fee, Examination Fee, Library Fee, Laboratory Fee"
                                    className="mt-1 w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>

                            {/* 8. Amount * & 9. Status */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-gray-600 uppercase">8. Amount (₹) *</label>
                                    <input
                                        required
                                        type="number"
                                        min="0"
                                        step="1"
                                        value={form.amount}
                                        onChange={e => setForm({ ...form, amount: e.target.value })}
                                        placeholder="e.g. 48000"
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm font-semibold focus:ring-2 focus:ring-indigo-500"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-600 uppercase">9. Status</label>
                                    <select
                                        value={form.isActive ? 'true' : 'false'}
                                        onChange={e => setForm({ ...form, isActive: e.target.value === 'true' })}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500"
                                    >
                                        <option value="true">Active</option>
                                        <option value="false">Inactive</option>
                                    </select>
                                </div>
                            </div>

                            {/* Live Total Calculation Display */}
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3.5 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <FaCalculator className="text-indigo-600 text-lg" />
                                    <div>
                                        <p className="text-xs font-semibold text-indigo-900">Total Scoped Fees for this Class</p>
                                        <p className="text-[11px] text-indigo-700">
                                            {form.program} · {form.course} · {form.specialization || 'Core'} · Sem {form.semester} ({form.academicYear})
                                        </p>
                                    </div>
                                </div>
                                <span className="text-lg font-extrabold text-indigo-700">
                                    {formatMoney(currentScopeTotal)}
                                </span>
                            </div>

                            <div className="flex justify-end gap-2 pt-2 border-t">
                                <button type="button" onClick={() => setModal(null)} className="px-4 py-2 text-sm border rounded-lg text-gray-600 hover:bg-gray-50">
                                    Cancel
                                </button>
                                <button type="submit" disabled={saving} className="flex items-center gap-1.5 px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold shadow-sm">
                                    {saving && <FaSpinner className="animate-spin" />}
                                    {modal === 'edit' ? <><FaCheck /> Save Changes</> : <><FaPlus /> Create Component</>}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Duplicate Modal */}
            {dup.open && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
                        <div className="flex items-center justify-between border-b pb-3">
                            <h3 className="font-bold text-gray-800 text-lg">Duplicate Fee Structures</h3>
                            <button onClick={() => setDup({ ...dup, open: false })} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <p className="text-xs text-gray-500 mt-2">
                            Copies all active fee components from source academic year to target academic year preserving full academic scope.
                        </p>
                        <form onSubmit={runDuplicate} className="mt-4 space-y-3">
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase">Source Academic Year *</label>
                                <select required value={dup.sourceAcademicYear} onChange={e => setDup({ ...dup, sourceAcademicYear: e.target.value })}
                                    className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                    {options.academicYears?.map(y => <option key={y} value={y}>{y}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase">Target Academic Year *</label>
                                <select required value={dup.targetAcademicYear} onChange={e => setDup({ ...dup, targetAcademicYear: e.target.value })}
                                    className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                    {options.academicYears?.map(y => <option key={y} value={y}>{y}</option>)}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase">Program (optional)</label>
                                    <select value={dup.program} onChange={e => setDup({ ...dup, program: e.target.value })}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                        <option value="">All</option>
                                        {availablePrograms.map(p => <option key={p} value={p}>{p}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase">Semester (optional)</label>
                                    <select value={dup.semester} onChange={e => setDup({ ...dup, semester: e.target.value })}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                        <option value="">All</option>
                                        {options.semesters?.map(s => <option key={s} value={s}>Sem {s}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 pt-3 border-t">
                                <button type="button" onClick={() => setDup({ ...dup, open: false })} className="px-4 py-2 text-sm border rounded-lg text-gray-600">
                                    Cancel
                                </button>
                                <button type="submit" disabled={dupBusy} className="flex items-center gap-1.5 px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold">
                                    {dupBusy && <FaSpinner className="animate-spin" />}<FaHistory /> Duplicate
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FeeStructureManagement;