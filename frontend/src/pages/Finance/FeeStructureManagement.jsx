import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaPlus, FaEdit, FaTrashAlt, FaToggleOn, FaToggleOff, FaHistory, FaDownload, FaTimes, FaCheck, FaSpinner } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { FINANCE_API, formatMoney, exportCsv, OPTIONS_DEFAULTS } from './FinanceShared';

const emptyForm = { name: '', amount: '', department: '', course: '', program: '', semester: '', academicYear: '' };

const FeeStructureManagement = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [options, setOptions] = useState(OPTIONS_DEFAULTS);
    const [filters, setFilters] = useState({ academicYear: '', semester: '', department: '', active: '' });
    const [structures, setStructures] = useState([]);
    const [loading, setLoading] = useState(true);

    const [modal, setModal] = useState(null);           // 'create' | 'edit'
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);

    const [dup, setDup] = useState({ sourceAcademicYear: '', targetAcademicYear: '', semester: '', department: '', open: false });
    const [dupBusy, setDupBusy] = useState(false);

    const loadOptions = useCallback(async () => {
        try {
            const res = await axios.get(`${FINANCE_API}/options`, config);
            setOptions(prev => ({ ...OPTIONS_DEFAULTS, ...res.data }));
            const firstYear = res.data.academicYears[0] || '';
            setFilters(f0 => ({ ...f0, academicYear: f0.academicYear || firstYear }));
            setDup(d => ({ ...d, sourceAcademicYear: d.sourceAcademicYear || firstYear, targetAcademicYear: d.targetAcademicYear || (res.data.academicYears[1] || '') }));
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load options');
        }
    }, [config]);

    const loadStructures = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (filters.academicYear) params.academicYear = filters.academicYear;
            if (filters.semester) params.semester = filters.semester;
            if (filters.department) params.department = filters.department;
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

    const openCreate = () => {
        setEditing(null);
        setForm({ ...emptyForm, academicYear: options.academicYears[0] || '', semester: options.semesters[0] || '', department: options.departments[0] || '', course: options.courses[0] || 'B.Tech', program: options.programs[0] || 'UG' });
        setModal('create');
    };

    const openEdit = (s) => {
        setEditing(s);
        setForm({ name: s.name, amount: String(s.amount), department: s.department, course: s.course,
            program: s.program, semester: String(s.semester), academicYear: s.academicYear });
        setModal('edit');
    };

    const saveStructure = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const payload = {
                name: form.name, amount: form.amount, department: form.department,
                course: form.course, program: form.program,
                semester: form.semester, academicYear: form.academicYear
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
        setDupBusy(true);
        try {
            const res = await axios.post(`${FINANCE_API}/fee-structures/duplicate`, {
                sourceAcademicYear: dup.sourceAcademicYear,
                targetAcademicYear: dup.targetAcademicYear,
                semester: dup.semester || undefined,
                department: dup.department || undefined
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
            'Component': s.name,
            'Department': s.department,
            'Course': s.course,
            'Program': s.program,
            'Semester': s.semester,
            'Academic Year': s.academicYear,
            'Amount': s.amount,
            'Status': s.isActive ? 'Active' : 'Inactive'
        })), 'fee-structures.csv');
        if (!ok) toast.error('Nothing to export');
    };

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Fee Structure Management</h1>
                    <p className="text-sm text-gray-500">Component library used by Generate Fee Accounts ({user?.name || ''})</p>
                </div>
                <div className="flex items-center gap-2">
                    <button onClick={exportStructures} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg">
                        <FaDownload /> Export CSV
                    </button>
                    <button onClick={() => setDup({ ...dup, open: true })} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg">
                        <FaHistory /> Duplicate for New Year
                    </button>
                    <button onClick={openCreate} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg">
                        <FaPlus /> Add Component
                    </button>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white border rounded-xl p-4 grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase">Academic Year</label>
                    <select value={filters.academicYear} onChange={e => setFilters({ ...filters, academicYear: e.target.value })}
                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                        <option value="">All</option>
                        {options.academicYears.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase">Semester</label>
                    <select value={filters.semester} onChange={e => setFilters({ ...filters, semester: e.target.value })}
                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                        <option value="">All</option>
                        {options.semesters.map(s => <option key={s} value={s}>Sem {s}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase">Department</label>
                    <select value={filters.department} onChange={e => setFilters({ ...filters, department: e.target.value })}
                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                        <option value="">All</option>
                        {options.departments.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase">Status</label>
                    <select value={filters.active} onChange={e => setFilters({ ...filters, active: e.target.value })}
                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                        <option value="">All</option>
                        <option value="true">Active</option>
                        <option value="false">Inactive</option>
                    </select>
                </div>
            </div>

            {/* Structure table */}
            <div className="bg-white border rounded-xl overflow-x-auto">
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">
                    Fee Components ({structures.length})
                </div>
                <table className="w-full text-sm">
                    <thead>
                        <tr className="border-b bg-gray-50 text-left text-xs font-bold uppercase tracking-wide text-gray-500">
                            <th className="px-3 py-2.5">Component</th>
                            <th className="px-3 py-2.5">Scope</th>
                            <th className="px-3 py-2.5">Academic Year</th>
                            <th className="px-3 py-2.5">Sem</th>
                            <th className="px-3 py-2.5 text-right">Amount</th>
                            <th className="px-3 py-2.5">Status</th>
                            <th className="px-3 py-2.5 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading && <tr><td colSpan={7} className="px-3 py-8 text-center text-gray-400">Loading fee structures…</td></tr>}
                        {!loading && structures.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-gray-400">No fee components match the current filters.</td></tr>}
                        {structures.map(s => (
                            <tr key={s._id} className={`border-b hover:bg-gray-50 ${s.isActive ? '' : 'opacity-60'}`}>
                                <td className="px-3 py-2.5">
                                    <p className="font-semibold text-gray-800">{s.name}</p>
                                    <p className="text-xs text-gray-400">{s.course} · {s.program || '—'}</p>
                                </td>
                                <td className="px-3 py-2.5 text-xs">{s.department}</td>
                                <td className="px-3 py-2.5 text-xs">{s.academicYear}</td>
                                <td className="px-3 py-2.5">{s.semester}</td>
                                <td className="px-3 py-2.5 text-right font-semibold">{formatMoney(s.amount)}</td>
                                <td className="px-3 py-2.5">
                                    <span className={`text-xs font-bold px-2 py-1 rounded-full ${s.isActive ? 'bg-emerald-50 text-emerald-600' : 'bg-gray-100 text-gray-500'}`}>
                                        {s.isActive ? 'Active' : 'Inactive'}
                                    </span>
                                </td>
                                <td className="px-3 py-2.5">
                                    <div className="flex items-center justify-end gap-1.5">
                                        <button onClick={() => openEdit(s)} title="Edit"
                                            className="px-2 py-1.5 text-xs font-semibold text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md"><FaEdit /></button>
                                        <button onClick={() => toggle(s)} title={s.isActive ? 'Deactivate' : 'Activate'}
                                            className={`px-2 py-1.5 text-xs font-semibold border rounded-md ${s.isActive ? 'text-rose-600 bg-rose-50 border-rose-200 hover:bg-rose-100' : 'text-emerald-600 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'}`}>
                                            {s.isActive ? <FaToggleOff /> : <FaToggleOn />}
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Create/Edit modal */}
            {modal && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6">
                        <div className="flex items-center justify-between">
                            <h3 className="font-bold text-gray-800 text-lg">{modal === 'edit' ? 'Edit Fee Component' : 'Add Fee Component'}</h3>
                            <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <form onSubmit={saveStructure} className="mt-4 space-y-3">
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase">Component Name *</label>
                                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                                    placeholder="e.g. Tuition Fee, Exam Fee, Library Fee"
                                    className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase">Department *</label>
                                    <select required value={form.department} onChange={e => setForm({ ...form, department: e.target.value })}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                        {options.departments.map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase">Course *</label>
                                    <select required value={form.course} onChange={e => setForm({ ...form, course: e.target.value })}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                        {options.courses.length === 0 && <option value="B.Tech">B.Tech</option>}
                                        {options.courses.map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase">Program</label>
                                    <select value={form.program} onChange={e => setForm({ ...form, program: e.target.value })}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                        {(options.programs.length === 0 ? ['UG'] : options.programs).map(p => <option key={p} value={p}>{p}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase">Semester *</label>
                                    <select required value={form.semester} onChange={e => setForm({ ...form, semester: e.target.value })}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                        {options.semesters.map(s => <option key={s} value={s}>Sem {s}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase">Academic Year *</label>
                                    <select required value={form.academicYear} onChange={e => setForm({ ...form, academicYear: e.target.value })}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                        {options.academicYears.map(y => <option key={y} value={y}>{y}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase">Amount (₹) *</label>
                                    <input required type="number" min="0" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setModal(null)} className="px-4 py-2 text-sm border rounded-lg text-gray-600">Cancel</button>
                                <button type="submit" disabled={saving} className="flex items-center gap-1.5 px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold">
                                    {saving && <FaSpinner className="animate-spin" />}{modal === 'edit' ? <><FaCheck /> Save Changes</> : <><FaPlus /> Create</>}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Duplicate modal */}
            {dup.open && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
                        <div className="flex items-center justify-between">
                            <h3 className="font-bold text-gray-800 text-lg">Duplicate Fee Structures</h3>
                            <button onClick={() => setDup({ ...dup, open: false })} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <p className="text-sm text-gray-500 mt-1">Copies all active components from a source year to a target year, so the billing structure for the new session is ready instantly.</p>
                        <form onSubmit={runDuplicate} className="mt-4 space-y-3">
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase">Source Academic Year</label>
                                <select required value={dup.sourceAcademicYear} onChange={e => setDup({ ...dup, sourceAcademicYear: e.target.value })}
                                    className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                    {options.academicYears.map(y => <option key={y} value={y}>{y}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase">Target Academic Year</label>
                                <select required value={dup.targetAcademicYear} onChange={e => setDup({ ...dup, targetAcademicYear: e.target.value })}
                                    className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                    {[`${Number(dup.sourceAcademicYear.split('-')[0]) + 1}-${Number(dup.sourceAcademicYear.split('-')[1]) + 1}`].map(y => <option key={y} value={y}>{y}</option>)}
                                    {options.academicYears.map(y => <option key={y} value={y}>{y}</option>)}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase">Semester (optional)</label>
                                    <select value={dup.semester} onChange={e => setDup({ ...dup, semester: e.target.value })}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                        <option value="">All</option>
                                        {options.semesters.map(s => <option key={s} value={s}>Sem {s}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase">Department (optional)</label>
                                    <select value={dup.department} onChange={e => setDup({ ...dup, department: e.target.value })}
                                        className="mt-1 w-full border rounded-lg px-3 py-2 text-sm">
                                        <option value="">All</option>
                                        {options.departments.map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setDup({ ...dup, open: false })} className="px-4 py-2 text-sm border rounded-lg text-gray-600">Cancel</button>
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