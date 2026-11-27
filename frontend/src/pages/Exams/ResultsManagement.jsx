import React, { useEffect, useMemo, useState, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaGraduationCap, FaPlus, FaCheck, FaLock, FaUnlock,
    FaTimes, FaPenAlt, FaSearch, FaArchive, FaEye, FaSync,
    FaCheckCircle, FaExclamationTriangle, FaFileAlt, FaInfoCircle
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';
import AdminModal from '../../components/Admin/AdminModal';
import {
    RESULTS_API, EXAMS_API, resultStatusConfig, ResultStatusBadge,
    formatDate, gradeColor
} from './ExamShared';

const emptyScope = { academicYear: '', semester: '', department: '', division: '', subject: '', subjectCode: '' };

const ResultsManagement = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    // Dropdown Data
    const [departments, setDepartments] = useState([]);
    const [divisions, setDivisions] = useState([]);
    const [academicYears, setAcademicYears] = useState([]);
    const [subjectsCache, setSubjectsCache] = useState([]);

    // Preparation Toolbar Scope
    const [scope, setScope] = useState(emptyScope);
    const [preparing, setPreparing] = useState(false);

    // Result Sheets List
    const [sheets, setSheets] = useState([]);
    const [byStatus, setByStatus] = useState({});
    const [statusFilter, setStatusFilter] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [loadingSheets, setLoadingSheets] = useState(true);

    // Detail & Mark Entry Modal
    const [detail, setDetail] = useState(null);
    const [loadingDetail, setLoadingDetail] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [marksExamMax, setMarksExamMax] = useState(100);
    const [marksMap, setMarksMap] = useState({});
    const [savingMarks, setSavingMarks] = useState(false);
    const [lifecycleLoading, setLifecycleLoading] = useState(false);

    // Load Dropdowns
    const loadDropdowns = useCallback(async () => {
        try {
            const [deptRes, divRes, yrRes] = await Promise.all([
                axios.get(`${EXAMS_API}/dropdowns/departments`, config),
                axios.get(`${EXAMS_API}/dropdowns/divisions`, config),
                axios.get(`${API_BASE_URL}/api/calendar/years`, config),
            ]);
            const depts = deptRes.data || [];
            const divs = divRes.data || [];
            const years = yrRes.data?.data || yrRes.data || [];
            setDepartments(depts);
            setDivisions(divs);
            setAcademicYears(years);

            const defYear = years.find(y => y.isActive)?.label || years[0]?.label || '2026-2027';
            const defDept = depts[0] || 'Computer Science & Engineering';
            setScope(s => ({
                ...s,
                academicYear: s.academicYear || defYear,
                department: s.department || defDept
            }));
        } catch (e) {
            console.error('Error loading dropdowns:', e);
        }
    }, [config]);

    // Load Result Sheets
    const loadSheets = useCallback(async () => {
        setLoadingSheets(true);
        const params = {};
        if (statusFilter) params.status = statusFilter;
        try {
            const res = await axios.get(`${RESULTS_API}`, { ...config, params });
            setSheets(Array.isArray(res.data.results) ? res.data.results : []);
            setByStatus(res.data.byStatus || {});
        } catch (err) {
            toast.error('Failed to load result sheets');
            setSheets([]);
        } finally {
            setLoadingSheets(false);
        }
    }, [config, statusFilter]);

    useEffect(() => {
        loadDropdowns();
        loadSheets();
    }, [loadDropdowns, loadSheets]);

    // Load Subjects on Department or Semester change
    const loadSubjects = useCallback(async (dept, sem, div) => {
        if (!dept || !sem) return;
        try {
            const res = await axios.get(`${EXAMS_API}/dropdowns/subjects`, {
                ...config,
                params: { department: dept, semester: sem, division: div || undefined }
            });
            setSubjectsCache(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            setSubjectsCache([]);
        }
    }, [config]);

    const loadDivisionsFor = useCallback(async (dept, sem, yr) => {
        try {
            const res = await axios.get(`${EXAMS_API}/dropdowns/divisions`, {
                ...config,
                params: { department: dept, semester: sem, academicYear: yr || undefined }
            });
            if (Array.isArray(res.data) && res.data.length > 0) setDivisions(res.data);
        } catch (e) {
            /* ignore */
        }
    }, [config]);

    const handleScopeChange = (name, value) => {
        setScope(s => {
            const next = { ...s, [name]: value };
            if (name === 'subject') {
                const match = subjectsCache.find(x => x.subject.toLowerCase() === value.toLowerCase());
                if (match) next.subjectCode = match.subjectCode || next.subjectCode;
            }
            if (name === 'semester') {
                loadSubjects(next.department, value, next.division);
                loadDivisionsFor(next.department, value, next.academicYear);
            }
            if (name === 'department') {
                loadSubjects(value, next.semester, next.division);
                loadDivisionsFor(value, next.semester, next.academicYear);
            }
            return next;
        });
    };

    // Prepare Result Sheet
    const handlePrepareSheet = async (e) => {
        e?.preventDefault();
        if (!scope.academicYear || !scope.semester || !scope.department || !scope.division || !scope.subject) {
            toast.error('Please select Academic Year, Semester, Department, Division and Subject');
            return;
        }
        setPreparing(true);
        try {
            const res = await axios.post(RESULTS_API, scope, config);
            toast.success(`Result sheet prepared for ${res.data.entries?.length || 0} students`);
            loadSheets();
            await openDetail(res.data._id, false);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to prepare result sheet');
        } finally {
            setPreparing(false);
        }
    };

    // Open Detail Modal
    const openDetail = async (id, edit = false) => {
        setLoadingDetail(true);
        setIsEditMode(edit);
        try {
            const res = await axios.get(`${RESULTS_API}/${id}`, config);
            const sheet = res.data;
            setDetail(sheet);

            // Populate marks map for editing
            const map = {};
            let maxM = 100;
            if (sheet.entries && Array.isArray(sheet.entries)) {
                sheet.entries.forEach(e => {
                    const studentId = String(e.student?._id || e.student);
                    map[studentId] = {
                        examMarks: e.examMarks != null ? e.examMarks : '',
                        remarks: e.remarks || ''
                    };
                    if (e.examMax) maxM = e.examMax;
                });
            }
            setMarksMap(map);
            setMarksExamMax(maxM);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load result sheet details');
        } finally {
            setLoadingDetail(false);
        }
    };

    const closeDetail = () => {
        setDetail(null);
        setIsEditMode(false);
        setMarksMap({});
    };

    // Live Mark Change in Modal
    const handleMarkChange = (studentId, val) => {
        setMarksMap(prev => ({
            ...prev,
            [studentId]: {
                ...prev[studentId],
                examMarks: val === '' ? '' : Math.max(0, Math.min(Number(marksExamMax), Number(val)))
            }
        }));
    };

    // Save Exam Marks from Modal
    const handleSaveExamMarks = async () => {
        if (!detail) return;
        const entries = Object.entries(marksMap)
            .filter(([, v]) => v.examMarks !== '' && v.examMarks != null)
            .map(([studentId, v]) => ({
                studentId,
                examMarks: Number(v.examMarks)
            }));

        if (entries.length === 0) {
            toast.error('Please enter exam marks for at least one student');
            return;
        }

        setSavingMarks(true);
        try {
            const res = await axios.post(`${RESULTS_API}/exam-marks`, {
                academicYear: detail.academicYear,
                semester: detail.semester,
                department: detail.department,
                division: detail.division,
                subject: detail.subject,
                subjectCode: detail.subjectCode,
                examMaxMarks: Number(marksExamMax),
                entries,
            }, config);
            toast.success(res.data.message || 'Exam marks recorded and result sheet recomputed');
            await openDetail(detail._id, false);
            loadSheets();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save exam marks');
        } finally {
            setSavingMarks(false);
        }
    };

    // Lifecycle Action (Review, Finalize, Unfinalize, Archive)
    const handleLifecycleAction = async (id, action) => {
        const labels = {
            review: 'moved to review',
            finalize: 'finalized (Ready to Publish)',
            unfinalize: 'reopened for editing',
            archive: 'archived'
        };
        setLifecycleLoading(true);
        try {
            await axios.post(`${RESULTS_API}/${id}/${action}`, {}, config);
            toast.success(`Result sheet ${labels[action] || 'updated'}`);
            await openDetail(id, false);
            loadSheets();
        } catch (err) {
            toast.error(err.response?.data?.message || `Action failed`);
        } finally {
            setLifecycleLoading(false);
        }
    };

    // Filtered Sheets
    const filteredSheets = useMemo(() => {
        return sheets.filter(s => {
            if (searchTerm) {
                const term = searchTerm.toLowerCase();
                const matchSub = s.subject?.toLowerCase().includes(term);
                const matchCode = s.subjectCode?.toLowerCase().includes(term);
                const matchDept = s.department?.toLowerCase().includes(term);
                const matchDiv = s.division?.toLowerCase().includes(term);
                if (!matchSub && !matchCode && !matchDept && !matchDiv) return false;
            }
            return true;
        });
    }, [sheets, searchTerm]);

    // KPI Metrics
    const totalSheetsCount = sheets.length;
    const preparedCount = byStatus['prepared'] || 0;
    const underReviewCount = byStatus['under_review'] || 0;
    const readyToPublishCount = byStatus['finalized'] || 0;
    const publishedCount = byStatus['published'] || 0;
    const reopenedCount = byStatus['reopened'] || 0;

    // Helper for entry calculations in modal
    const getModalEntryDisplay = (entry) => {
        const studentId = String(entry.student?._id || entry.student);
        const inputExamMark = marksMap[studentId]?.examMarks;
        const examMarks = isEditMode
            ? (inputExamMark !== '' && inputExamMark != null ? Number(inputExamMark) : null)
            : entry.examMarks;
        const examMax = marksExamMax || entry.examMax || 100;
        const hasInternal = entry.internalMarks != null;
        const internalMarks = entry.internalMarks;
        const internalMax = entry.internalMax || 25;

        const hasExam = examMarks != null && Number.isFinite(Number(examMarks));
        const total = (hasInternal ? internalMarks : 0) + (hasExam ? examMarks : 0);
        const outOf = (hasInternal ? internalMax : 0) + examMax;
        const percentage = (hasExam && outOf > 0) ? Math.round((total / outOf) * 10000) / 100 : 0;
        const isPass = hasExam && percentage >= 40;

        return {
            hasInternal,
            internalMarks,
            internalMax,
            examMarks,
            examMax,
            hasExam,
            total,
            outOf,
            percentage,
            isPass
        };
    };

    // Dynamic Summary metrics for open detail modal
    const modalMetrics = useMemo(() => {
        if (!detail || !detail.entries) return null;
        const entries = detail.entries;
        let passCount = 0;
        let totalPct = 0;
        let evaluatedCount = 0;

        entries.forEach(e => {
            const d = getModalEntryDisplay(e);
            if (d.hasExam) {
                evaluatedCount++;
                totalPct += d.percentage;
                if (d.isPass) passCount++;
            }
        });

        const avg = evaluatedCount > 0 ? Math.round((totalPct / evaluatedCount) * 100) / 100 : 0;
        const passRate = evaluatedCount > 0 ? Math.round((passCount / evaluatedCount) * 10000) / 100 : 0;

        return {
            totalStudents: entries.length,
            evaluated: evaluatedCount,
            passed: passCount,
            failed: evaluatedCount - passCount,
            average: avg,
            passRate: passRate
        };
    }, [detail, marksMap, isEditMode, marksExamMax]);

    return (
        <div className="p-4 sm:p-6 space-y-5 bg-slate-50 min-h-screen">
            {/* Header */}
            <AdminPageHeader
                section="EXAMINATION OFFICER"
                title="Results Management"
                description="Prepare, review and finalize examination result sheets from actual student marks."
                actions={
                    <button
                        type="button"
                        onClick={loadSheets}
                        disabled={loadingSheets}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 shadow-xs transition-colors"
                    >
                        <FaSync className={`text-[11px] ${loadingSheets ? 'animate-spin' : ''}`} />
                        <span>Refresh</span>
                    </button>
                }
            />

            {/* 1. Compact Result Preparation Toolbar */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 sm:p-4 shadow-xs">
                <form onSubmit={handlePrepareSheet} className="flex flex-col lg:flex-row items-stretch lg:items-end gap-3">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 flex-1 min-w-0">
                        {/* Academic Year */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Academic Year
                            </label>
                            <select
                                value={scope.academicYear}
                                onChange={e => handleScopeChange('academicYear', e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            >
                                {academicYears.length > 0 ? (
                                    academicYears.map(y => <option key={y.label || y} value={y.label || y}>{y.label || y}</option>)
                                ) : (
                                    <>
                                        <option value="2026-2027">2026-2027</option>
                                        <option value="2025-2026">2025-2026</option>
                                    </>
                                )}
                            </select>
                        </div>

                        {/* Semester */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Semester
                            </label>
                            <select
                                value={scope.semester}
                                onChange={e => handleScopeChange('semester', e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            >
                                <option value="">Select Sem</option>
                                {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                                    <option key={s} value={s}>Semester {s}</option>
                                ))}
                            </select>
                        </div>

                        {/* Department */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Department
                            </label>
                            <select
                                value={scope.department}
                                onChange={e => handleScopeChange('department', e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 truncate"
                            >
                                <option value="">Select Dept</option>
                                {departments.map(d => (
                                    <option key={d} value={d}>{d}</option>
                                ))}
                            </select>
                        </div>

                        {/* Division */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Division
                            </label>
                            <select
                                value={scope.division}
                                onChange={e => handleScopeChange('division', e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            >
                                <option value="">Select Div</option>
                                {divisions.map(d => (
                                    <option key={d} value={d}>Div {d}</option>
                                ))}
                            </select>
                        </div>

                        {/* Subject */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Subject
                            </label>
                            <input
                                list="results-subjects-list"
                                value={scope.subject}
                                onChange={e => handleScopeChange('subject', e.target.value)}
                                placeholder="Pick allocated subject"
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                            <datalist id="results-subjects-list">
                                {subjectsCache.map(s => (
                                    <option key={s.subjectCode || s.subject} value={s.subject}>
                                        {s.subjectCode ? `${s.subjectCode} · ` : ''}{s.subject}
                                    </option>
                                ))}
                            </datalist>
                        </div>

                        {/* Subject Code (Auto-filled) */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Subject Code
                            </label>
                            <input
                                value={scope.subjectCode}
                                onChange={e => handleScopeChange('subjectCode', e.target.value)}
                                placeholder="Auto-filled"
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-100 border border-slate-200 rounded-lg text-slate-700 font-mono"
                            />
                        </div>
                    </div>

                    {/* Primary Action Button */}
                    <div className="shrink-0">
                        <button
                            type="submit"
                            disabled={preparing}
                            className="w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm disabled:opacity-50 transition-colors whitespace-nowrap"
                        >
                            <FaPlus className="text-[10px]" />
                            <span>{preparing ? 'Preparing Sheet...' : 'Prepare Result Sheet'}</span>
                        </button>
                    </div>
                </form>
            </div>

            {/* KPI Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <AdminMetricCard
                    label="Total Sheets"
                    value={totalSheetsCount}
                    icon={FaGraduationCap}
                    color="blue"
                />
                <AdminMetricCard
                    label="Prepared"
                    value={preparedCount}
                    icon={FaFileAlt}
                    color="slate"
                />
                <AdminMetricCard
                    label="Under Review"
                    value={underReviewCount}
                    icon={FaLock}
                    color="amber"
                />
                <AdminMetricCard
                    label="Ready to Publish"
                    value={readyToPublishCount}
                    icon={FaCheckCircle}
                    color="indigo"
                />
                <AdminMetricCard
                    label="Published"
                    value={publishedCount}
                    icon={FaCheckCircle}
                    color="emerald"
                />
                <AdminMetricCard
                    label="Reopened"
                    value={reopenedCount}
                    icon={FaUnlock}
                    color="amber"
                />
            </div>

            {/* 2. Primary Content: Result Sheets Dense Data Table */}
            <div className="bg-white border border-slate-200/80 rounded-xl shadow-sm overflow-hidden">
                {/* Table Filter Toolbar */}
                <div className="p-3.5 border-b border-slate-200/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-50/50">
                    {/* Status Tabs */}
                    <div className="flex flex-wrap items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => setStatusFilter('')}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors ${
                                statusFilter === ''
                                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                        >
                            All ({totalSheetsCount})
                        </button>
                        {Object.entries(resultStatusConfig).map(([key, cfg]) => {
                            const count = byStatus[key] || 0;
                            const isSelected = statusFilter === key;
                            return (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => setStatusFilter(isSelected ? '' : key)}
                                    className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors ${
                                        isSelected
                                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                    }`}
                                >
                                    {cfg.label} {count > 0 && <span className="text-[10px] opacity-80">({count})</span>}
                                </button>
                            );
                        })}
                    </div>

                    {/* Search Input */}
                    <div className="relative w-full sm:w-64">
                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            placeholder="Search subject, code, div..."
                            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                    </div>
                </div>

                {/* Table Body */}
                {loadingSheets ? (
                    <div className="p-12 text-center text-slate-500">
                        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                        <p className="text-xs font-semibold">Loading result sheets...</p>
                    </div>
                ) : filteredSheets.length === 0 ? (
                    <div className="p-12 text-center text-slate-500">
                        <FaGraduationCap className="mx-auto text-3xl text-slate-300 mb-2" />
                        <p className="text-sm font-semibold text-slate-700">No result sheets found</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                            {statusFilter || searchTerm
                                ? 'Adjust filter options to see result sheets.'
                                : 'Prepare a result sheet above using academic scope parameters.'}
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                    <th className="py-3 px-4">Status</th>
                                    <th className="py-3 px-4">Subject</th>
                                    <th className="py-3 px-3">Code</th>
                                    <th className="py-3 px-3">Department</th>
                                    <th className="py-3 px-3">Division</th>
                                    <th className="py-3 px-3">Semester</th>
                                    <th className="py-3 px-3 text-center">Students</th>
                                    <th className="py-3 px-3 text-center">Pass</th>
                                    <th className="py-3 px-3 text-center">Fail</th>
                                    <th className="py-3 px-3">Last Updated</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredSheets.map(s => {
                                    const isEditable = ['prepared', 'under_review', 'reopened'].includes(s.status);
                                    const isFinalized = s.status === 'finalized';
                                    const isPublished = s.status === 'published';

                                    return (
                                        <tr key={s._id} className="hover:bg-slate-50/70 transition-colors">
                                            {/* Status */}
                                            <td className="py-3 px-4 whitespace-nowrap">
                                                <ResultStatusBadge status={s.status} />
                                            </td>

                                            {/* Subject */}
                                            <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">
                                                {s.subject}
                                            </td>

                                            {/* Code */}
                                            <td className="py-3 px-3 font-mono text-slate-600 whitespace-nowrap">
                                                {s.subjectCode || '—'}
                                            </td>

                                            {/* Department */}
                                            <td className="py-3 px-3 text-slate-600 whitespace-nowrap truncate max-w-[150px]">
                                                {s.department}
                                            </td>

                                            {/* Division */}
                                            <td className="py-3 px-3 font-semibold text-slate-700 whitespace-nowrap">
                                                {s.division}
                                            </td>

                                            {/* Semester */}
                                            <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                                                Sem {s.semester}
                                            </td>

                                            {/* Students */}
                                            <td className="py-3 px-3 text-center font-bold text-slate-800 whitespace-nowrap">
                                                {s.totalStudents}
                                            </td>

                                            {/* Pass */}
                                            <td className="py-3 px-3 text-center font-bold text-emerald-600 whitespace-nowrap">
                                                {s.pass}
                                            </td>

                                            {/* Fail */}
                                            <td className="py-3 px-3 text-center font-bold text-rose-600 whitespace-nowrap">
                                                {s.fail}
                                            </td>

                                            {/* Last Updated */}
                                            <td className="py-3 px-3 text-slate-500 whitespace-nowrap text-[11px]">
                                                {formatDate(s.updatedAt || s.finalizedAt || s.preparedAt)}
                                            </td>

                                            {/* Actions */}
                                            <td className="py-3 px-4 whitespace-nowrap text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    {/* View Details (Eye Icon Only) */}
                                                    <button
                                                        type="button"
                                                        onClick={() => openDetail(s._id, false)}
                                                        title="View result sheet details"
                                                        aria-label="View result sheet details"
                                                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                                    >
                                                        <FaEye className="text-xs" />
                                                    </button>

                                                    {/* Edit Marks (Permitted workflows) */}
                                                    {isEditable && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openDetail(s._id, true)}
                                                            title="Enter or edit exam marks"
                                                            aria-label="Enter or edit exam marks"
                                                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                                                        >
                                                            <FaPenAlt className="text-xs" />
                                                        </button>
                                                    )}

                                                    {/* Workflow Progression Buttons */}
                                                    {['prepared', 'reopened'].includes(s.status) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleLifecycleAction(s._id, 'review')}
                                                            title="Move to review"
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-md transition-colors"
                                                        >
                                                            <FaLock className="text-[10px]" />
                                                            <span>Review</span>
                                                        </button>
                                                    )}

                                                    {['under_review', 'prepared', 'reopened'].includes(s.status) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleLifecycleAction(s._id, 'finalize')}
                                                            title="Finalize and mark ready to publish"
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-md transition-colors"
                                                        >
                                                            <FaCheck className="text-[10px]" />
                                                            <span>Finalize</span>
                                                        </button>
                                                    )}

                                                    {isFinalized && (
                                                        <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200 rounded-md">
                                                            Ready to Publish
                                                        </span>
                                                    )}

                                                    {/* Reopen when finalized or published */}
                                                    {(isFinalized || isPublished) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleLifecycleAction(s._id, 'unfinalize')}
                                                            title={isPublished ? 'Reopen for correction' : 'Reopen for editing'}
                                                            className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-md transition-colors"
                                                        >
                                                            <FaUnlock className="text-xs" />
                                                        </button>
                                                    )}

                                                    {/* Archive */}
                                                    {s.status !== 'archived' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleLifecycleAction(s._id, 'archive')}
                                                            title="Archive result sheet"
                                                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                                                        >
                                                            <FaArchive className="text-xs" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* 3. Focused Result Sheet Detail & Marks Entry Modal */}
            <AdminModal
                isOpen={!!detail}
                onClose={closeDetail}
                title={detail?.subject || 'Result Sheet'}
                subtitle={detail ? `${detail.subjectCode ? `${detail.subjectCode} • ` : ''}${detail.division} • Sem ${detail.semester} • ${detail.department} • ${detail.academicYear}` : ''}
                icon={FaGraduationCap}
                maxWidth="max-w-[880px]"
                className="w-full"
                style={{ maxWidth: '880px', width: 'min(880px, calc(100vw - 32px))' }}
                contentClassName="p-5 sm:p-6"
                footer={
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 w-full">
                        <div className="flex items-center gap-2">
                            {['prepared', 'reopened'].includes(detail?.status) && (
                                <button
                                    type="button"
                                    onClick={() => handleLifecycleAction(detail._id, 'review')}
                                    disabled={lifecycleLoading}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 disabled:opacity-50"
                                >
                                    <FaLock className="text-xs" />
                                    <span>Move to Review</span>
                                </button>
                            )}

                            {['under_review', 'prepared', 'reopened'].includes(detail?.status) && (
                                <button
                                    type="button"
                                    onClick={() => handleLifecycleAction(detail._id, 'finalize')}
                                    disabled={lifecycleLoading}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm disabled:opacity-50"
                                >
                                    <FaCheck className="text-xs" />
                                    <span>Finalize (Ready to Publish)</span>
                                </button>
                            )}

                            {['under_review', 'finalized', 'published'].includes(detail?.status) && (
                                <button
                                    type="button"
                                    onClick={() => handleLifecycleAction(detail._id, 'unfinalize')}
                                    disabled={lifecycleLoading}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50"
                                >
                                    <FaUnlock className="text-xs" />
                                    <span>{detail.status === 'published' ? 'Reopen for Correction' : 'Reopen Sheet'}</span>
                                </button>
                            )}
                        </div>

                        <div className="flex items-center gap-2">
                            {isEditMode && (
                                <button
                                    type="button"
                                    onClick={handleSaveExamMarks}
                                    disabled={savingMarks}
                                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm disabled:opacity-50"
                                >
                                    <FaCheckCircle className="text-xs" />
                                    <span>{savingMarks ? 'Saving Marks...' : 'Save Exam Marks'}</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={closeDetail}
                                className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 shadow-sm"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                }
            >
                {loadingDetail ? (
                    <div className="p-12 text-center text-slate-500">
                        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                        <p className="text-xs font-semibold">Loading student marks and roster...</p>
                    </div>
                ) : !detail ? null : (
                    <div className="space-y-4">
                        {/* Status Alert Banner */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 p-3 bg-slate-50 border border-slate-200/80 rounded-xl text-xs">
                            <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-600 uppercase text-[10px]">Workflow Status:</span>
                                <ResultStatusBadge status={detail.status} />
                                {detail.status === 'finalized' && (
                                    <span className="text-slate-500 text-[11px]">
                                        (Eligible for public release in <strong>Publish Results</strong>)
                                    </span>
                                )}
                            </div>
                            {['prepared', 'under_review', 'reopened'].includes(detail.status) && (
                                <button
                                    type="button"
                                    onClick={() => setIsEditMode(!isEditMode)}
                                    className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                                >
                                    <FaPenAlt className="text-[10px]" />
                                    <span>{isEditMode ? 'Switch to View Mode' : 'Enter / Edit Marks'}</span>
                                </button>
                            )}
                        </div>

                        {/* Summary Metrics Strip */}
                        {modalMetrics && (
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 text-xs">
                                <div>
                                    <div className="text-[10px] uppercase font-bold text-slate-400">Total Students</div>
                                    <div className="text-base font-extrabold text-slate-800 mt-0.5">{modalMetrics.totalStudents}</div>
                                </div>
                                <div>
                                    <div className="text-[10px] uppercase font-bold text-slate-400">Passed</div>
                                    <div className="text-base font-extrabold text-emerald-600 mt-0.5">{modalMetrics.passed}</div>
                                </div>
                                <div>
                                    <div className="text-[10px] uppercase font-bold text-slate-400">Failed</div>
                                    <div className="text-base font-extrabold text-rose-600 mt-0.5">{modalMetrics.failed}</div>
                                </div>
                                <div>
                                    <div className="text-[10px] uppercase font-bold text-slate-400">Average Score</div>
                                    <div className="text-base font-extrabold text-slate-800 mt-0.5">{modalMetrics.average}%</div>
                                </div>
                                <div>
                                    <div className="text-[10px] uppercase font-bold text-slate-400">Pass Rate</div>
                                    <div className="text-base font-extrabold text-blue-700 mt-0.5">{modalMetrics.passRate}%</div>
                                </div>
                            </div>
                        )}

                        {/* Edit Mode Toolbar */}
                        {isEditMode && (
                            <div className="flex items-center justify-between p-3 bg-blue-50/50 border border-blue-200 rounded-xl text-xs">
                                <div className="flex items-center gap-2">
                                    <FaInfoCircle className="text-blue-600 text-sm" />
                                    <span className="text-slate-700">
                                        Enter end-term exam marks. Internal mid-sem marks are faculty-recorded.
                                    </span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <label className="text-[11px] font-bold text-slate-600">Exam Max Marks:</label>
                                    <input
                                        type="number"
                                        min="10"
                                        max="500"
                                        value={marksExamMax}
                                        onChange={e => setMarksExamMax(Number(e.target.value))}
                                        className="w-16 px-2 py-1 bg-white border border-slate-200 rounded text-xs text-right font-bold"
                                    />
                                </div>
                            </div>
                        )}

                        {/* Dense Class Roster & Marks Table */}
                        <div className="border border-slate-200/80 rounded-xl overflow-hidden max-h-80 overflow-y-auto bg-white shadow-xs">
                            <table className="w-full text-left text-xs border-collapse">
                                <thead className="bg-slate-50 text-[10px] text-slate-500 uppercase font-bold sticky top-0 border-b border-slate-200 z-10">
                                    <tr>
                                        <th className="py-2.5 px-3.5">Roll No</th>
                                        <th className="py-2.5 px-3.5">Enrollment No</th>
                                        <th className="py-2.5 px-3.5">Student Name</th>
                                        <th className="py-2.5 px-3.5 text-center">Internal Marks</th>
                                        <th className="py-2.5 px-3.5 text-center">Exam Marks</th>
                                        <th className="py-2.5 px-3.5 text-center">Total</th>
                                        <th className="py-2.5 px-3.5 text-center">Result</th>
                                        <th className="py-2.5 px-3.5">Remarks</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {detail.entries?.map(entry => {
                                        const studentId = String(entry.student?._id || entry.student);
                                        const studentName = entry.studentDetails?.name || entry.studentName || 'Student';
                                        const rollNum = entry.studentDetails?.rollNumber || entry.rollNumber || '—';
                                        const enrollNum = entry.student?.enrollmentNumber || '—';
                                        const d = getModalEntryDisplay(entry);

                                        return (
                                            <tr key={studentId} className="hover:bg-slate-50/70 transition-colors">
                                                {/* Roll No */}
                                                <td className="py-2 px-3.5 font-mono text-slate-700 whitespace-nowrap">
                                                    {rollNum}
                                                </td>

                                                {/* Enrollment No */}
                                                <td className="py-2 px-3.5 text-slate-500 whitespace-nowrap">
                                                    {enrollNum}
                                                </td>

                                                {/* Student Name */}
                                                <td className="py-2 px-3.5 font-semibold text-slate-800 whitespace-nowrap">
                                                    {studentName}
                                                </td>

                                                {/* Internal Marks (Faculty Owned) */}
                                                <td className="py-2 px-3.5 text-center whitespace-nowrap">
                                                    {d.hasInternal ? (
                                                        <>
                                                            <span className="font-semibold text-slate-700">{d.internalMarks}</span>
                                                            <span className="text-[10px] text-slate-400"> / {d.internalMax}</span>
                                                        </>
                                                    ) : (
                                                        <span className="text-slate-400 italic text-[11px]">Not entered</span>
                                                    )}
                                                </td>

                                                {/* Exam Marks */}
                                                <td className="py-2 px-3.5 text-center whitespace-nowrap">
                                                    {isEditMode ? (
                                                        <input
                                                             type="number"
                                                             min="0"
                                                             max={marksExamMax}
                                                             value={marksMap[studentId]?.examMarks ?? ''}
                                                             onChange={e => handleMarkChange(studentId, e.target.value)}
                                                             placeholder="—"
                                                             className="w-20 px-2 py-1 text-xs border border-slate-300 rounded text-right font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                                         />
                                                     ) : (
                                                         d.hasExam ? (
                                                             <>
                                                                 <span className="font-semibold text-slate-700">
                                                                     {d.examMarks}
                                                                 </span>
                                                                 <span className="text-[10px] text-slate-400"> / {d.examMax}</span>
                                                             </>
                                                         ) : (
                                                             <span className="text-slate-400 italic text-[11px]">Not entered</span>
                                                         )
                                                     )}
                                                </td>

                                                {/* Total */}
                                                <td className="py-2 px-3.5 text-center font-extrabold text-slate-800 whitespace-nowrap">
                                                    {d.hasExam ? (
                                                        <>
                                                            <span>{d.total}</span>
                                                            <span className="text-[10px] font-normal text-slate-400"> / {d.outOf}</span>
                                                        </>
                                                    ) : '—'}
                                                </td>

                                                {/* Result */}
                                                <td className="py-2 px-3.5 text-center whitespace-nowrap">
                                                    {d.hasExam ? (
                                                        <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold border ${
                                                            d.isPass
                                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                : 'bg-rose-50 text-rose-700 border-rose-200'
                                                        }`}>
                                                            {d.isPass ? 'PASS' : 'FAIL'}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400 text-[11px]">Pending</span>
                                                    )}
                                                </td>

                                                {/* Remarks */}
                                                <td className="py-2 px-3.5 text-slate-500 text-[11px] max-w-xs truncate">
                                                    {!d.hasExam ? (
                                                        <span className="text-amber-600 font-semibold">Exam mark required</span>
                                                    ) : (
                                                        entry.remarks || '—'
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </AdminModal>
        </div>
    );
};

export default ResultsManagement;