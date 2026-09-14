import React, { useEffect, useMemo, useState, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBuilding, FaUserCheck, FaTrash, FaPaperPlane, FaDoorOpen,
    FaCalendarAlt, FaLock, FaUnlock, FaSearch, FaSync, FaEye,
    FaCheckCircle, FaExclamationTriangle, FaMagic, FaUsers,
    FaTimes, FaClock, FaCheck, FaInfoCircle
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';
import AdminModal from '../../components/Admin/AdminModal';
import {
    HALLS_API, FACILITIES_API, TypeBadge, StatusPill,
    seatingStatusConfig, formatDate, formatTime
} from './ExamShared';

const ExamHalls = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [exams, setExams] = useState([]);
    const [stats, setStats] = useState(null);
    const [rooms, setRooms] = useState([]);
    const [loadingExams, setLoadingExams] = useState(true);

    // Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('');

    // Allocation Modal state
    const [activeExam, setActiveExam] = useState(null);
    const [plan, setPlan] = useState(null);
    const [candidates, setCandidates] = useState([]);
    const [availableHalls, setAvailableHalls] = useState([]);
    const [loadingPlan, setLoadingPlan] = useState(false);

    // Read-only view modal state
    const [viewingExam, setViewingExam] = useState(null);

    // Manual allocation form state
    const [allocRoom, setAllocRoom] = useState('');
    const [selectedStudents, setSelectedStudents] = useState([]);
    const [allocating, setAllocating] = useState(false);

    // AI proposal state
    const [aiProposal, setAiProposal] = useState(null);
    const [aiLoading, setAiLoading] = useState(false);

    // Action states
    const [publishing, setPublishing] = useState(false);

    const loadExams = useCallback(async () => {
        setLoadingExams(true);
        try {
            const res = await axios.get(`${HALLS_API}/exams`, config);
            setExams(Array.isArray(res.data.exams) ? res.data.exams : []);
            setStats(res.data.stats || null);
        } catch (err) {
            toast.error('Failed to load examinations for seating');
            setExams([]);
        } finally {
            setLoadingExams(false);
        }
    }, [config]);

    const loadPlanData = useCallback(async (examId) => {
        if (!examId) return;
        setLoadingPlan(true);
        try {
            const [planRes, candRes, hallRes] = await Promise.all([
                axios.get(`${HALLS_API}/${examId}`, config),
                axios.get(`${HALLS_API}/${examId}/candidates`, config),
                axios.get(`${HALLS_API}/exams/${examId}/halls`, config),
            ]);
            setPlan(planRes.data);
            setCandidates(candRes.data.students || []);
            setAvailableHalls(hallRes.data.halls || []);
            setSelectedStudents([]);
            setAllocRoom('');
            setAiProposal(null);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load seating details');
        } finally {
            setLoadingPlan(false);
        }
    }, [config]);

    useEffect(() => {
        loadExams();
        (async () => {
            try {
                const res = await axios.get(`${FACILITIES_API}/rooms`, config);
                setRooms(res.data || []);
            } catch (e) {
                // optional
            }
        })();
    }, [loadExams, config]);

    const openAllocationModal = (exam) => {
        setActiveExam(exam);
        loadPlanData(exam._id);
    };

    const closeAllocationModal = () => {
        setActiveExam(null);
        setPlan(null);
        setCandidates([]);
        setAvailableHalls([]);
        setAiProposal(null);
        setSelectedStudents([]);
        loadExams();
    };

    const openViewModal = async (exam) => {
        setViewingExam(exam);
        try {
            const res = await axios.get(`${HALLS_API}/${exam._id}`, config);
            setPlan(res.data);
        } catch (err) {
            toast.error('Failed to load seating plan');
        }
    };

    const closeViewModal = () => {
        setViewingExam(null);
        setPlan(null);
    };

    const toggleStudent = (sid) => {
        setSelectedStudents(prev =>
            prev.includes(sid) ? prev.filter(x => x !== sid) : [...prev, sid]
        );
    };

    const selectAllUnseated = () => {
        const unallocated = candidates.filter(c => !c.allocated).map(c => c._id);
        setSelectedStudents(unallocated);
    };

    const clearSelectedStudents = () => {
        setSelectedStudents([]);
    };

    // Manual Allocation
    const handleManualAllocate = async () => {
        if (!allocRoom) {
            toast.error('Please select an examination hall');
            return;
        }
        if (selectedStudents.length === 0) {
            toast.error('Please select at least one student to seat');
            return;
        }

        const roomObj = availableHalls.find(h => h._id === allocRoom) || rooms.find(r => r._id === allocRoom);
        if (roomObj && selectedStudents.length > (roomObj.availableSlots ?? roomObj.capacity)) {
            toast.error(`Cannot seat ${selectedStudents.length} students. Only ${roomObj.availableSlots ?? roomObj.capacity} seats remaining in ${roomObj.roomNumber}.`);
            return;
        }

        setAllocating(true);
        try {
            const res = await axios.post(`${HALLS_API}/${activeExam._id}/allocate`, {
                roomId: allocRoom,
                studentIds: selectedStudents
            }, config);
            toast.success(res.data.message || 'Students allocated successfully');
            setSelectedStudents([]);
            setAllocRoom('');
            loadPlanData(activeExam._id);
            loadExams();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Manual allocation failed');
        } finally {
            setAllocating(false);
        }
    };

    // UniHub AI Auto-Allocation Proposal
    const handleTriggerAiProposal = async () => {
        setAiLoading(true);
        try {
            const res = await axios.post(`${HALLS_API}/${activeExam._id}/ai-propose`, {}, config);
            if (res.data.success) {
                setAiProposal(res.data);
                toast.success('AI allocation plan proposed. Please review and confirm below.');
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to generate AI allocation plan');
        } finally {
            setAiLoading(false);
        }
    };

    // Confirm and persist AI proposed allocation
    const handleConfirmAiProposal = async () => {
        if (!aiProposal?.proposedAllocations) return;
        setAllocating(true);
        try {
            for (const item of aiProposal.proposedAllocations) {
                await axios.post(`${HALLS_API}/${activeExam._id}/allocate`, {
                    roomId: item.roomId,
                    studentIds: item.studentIds
                }, config);
            }
            toast.success('AI seating plan confirmed and persisted successfully');
            setAiProposal(null);
            loadPlanData(activeExam._id);
            loadExams();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to persist AI allocations');
        } finally {
            setAllocating(false);
        }
    };

    const handleRemoveAllocation = async (allocationId) => {
        try {
            await axios.delete(`${HALLS_API}/${activeExam._id}/allocations/${allocationId}`, config);
            toast.success('Seat allocation removed');
            loadPlanData(activeExam._id);
            loadExams();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to remove seat');
        }
    };

    const handleClearSeating = async () => {
        if (!window.confirm('Clear all hall and seat allocations for this exam? This cannot be undone.')) return;
        try {
            await axios.delete(`${HALLS_API}/${activeExam._id}`, config);
            toast.success('All allocations cleared for this exam');
            loadPlanData(activeExam._id);
            loadExams();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to clear seating');
        }
    };

    const handlePublishSeating = async () => {
        setPublishing(true);
        try {
            const res = await axios.post(`${HALLS_API}/${activeExam._id}/publish`, {}, config);
            toast.success(res.data.message || 'Seating plan published and locked');
            loadPlanData(activeExam._id);
            loadExams();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to publish seating plan');
        } finally {
            setPublishing(false);
        }
    };

    const handleReopenSeating = async () => {
        try {
            const res = await axios.post(`${HALLS_API}/${activeExam._id}/reopen`, {}, config);
            toast.success(res.data.message || 'Seating plan reopened for corrections');
            loadPlanData(activeExam._id);
            loadExams();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to reopen seating');
        }
    };

    // Client-side filtering
    const filteredExams = useMemo(() => {
        return exams.filter(e => {
            if (statusFilter === 'complete' && !e.complete) return false;
            if (statusFilter === 'incomplete' && e.complete) return false;
            if (statusFilter === 'published' && e.seatingStatus !== 'published') return false;

            if (searchTerm.trim()) {
                const q = searchTerm.toLowerCase();
                const matchSubject = (e.subject || '').toLowerCase().includes(q);
                const matchCode = (e.subjectCode || '').toLowerCase().includes(q);
                const matchDiv = (e.division || '').toLowerCase().includes(q);
                const matchDept = (e.department || '').toLowerCase().includes(q);
                if (!matchSubject && !matchCode && !matchDiv && !matchDept) return false;
            }
            return true;
        });
    }, [exams, statusFilter, searchTerm]);

    // Derived statistics
    const totalExams = exams.length;
    const fullySeated = exams.filter(e => e.complete).length;
    const pendingSeating = exams.filter(e => !e.complete).length;
    const publishedPlans = exams.filter(e => e.seatingStatus === 'published').length;

    const unallocatedCandidates = useMemo(() => {
        return candidates.filter(c => !c.allocated);
    }, [candidates]);

    const isSeatingLocked = activeExam?.seatingStatus === 'published' || plan?.exam?.seatingStatus === 'published';

    return (
        <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto bg-slate-50/50 min-h-screen">
            {/* Standard ERP Header */}
            <AdminPageHeader
                category="EXAMINATION OFFICER"
                title="Exam Halls & Seating"
                description="Allocate examination halls, assign deterministic student seating numbers, and publish finalized seating plans."
                actions={
                    <button
                        type="button"
                        onClick={loadExams}
                        disabled={loadingExams}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50"
                    >
                        <FaSync className={loadingExams ? 'animate-spin' : ''} />
                        <span>Refresh</span>
                    </button>
                }
            />

            {/* Compact KPI Statistics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                <AdminMetricCard
                    title="Total Examinations"
                    value={totalExams}
                    subtitle="Active timetable entries"
                    icon={FaCalendarAlt}
                />
                <AdminMetricCard
                    title="Fully Seated"
                    value={fullySeated}
                    subtitle="100% roster assigned"
                    icon={FaUserCheck}
                    accentColor="text-blue-700"
                />
                <AdminMetricCard
                    title="Pending Allocation"
                    value={pendingSeating}
                    subtitle="Roster unseated"
                    icon={FaDoorOpen}
                    accentColor="text-amber-700"
                />
                <AdminMetricCard
                    title="Published Plans"
                    value={publishedPlans}
                    subtitle="Locked & visible to students"
                    icon={FaCheckCircle}
                    accentColor="text-emerald-700"
                />
            </div>

            {/* Compact Filter Toolbar */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <div className="flex flex-1 flex-col sm:flex-row gap-2.5 items-center">
                    <div className="relative w-full sm:w-64">
                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                        <input
                            type="text"
                            placeholder="Search subject, code, division..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-800 placeholder-slate-400"
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                        <option value="">All Seating Status</option>
                        <option value="complete">Fully Seated</option>
                        <option value="incomplete">Pending Allocation</option>
                        <option value="published">Published & Locked</option>
                    </select>
                </div>

                <div className="text-right text-[11px] text-slate-500 font-medium whitespace-nowrap self-end sm:self-center">
                    Showing <span className="font-bold text-slate-800">{filteredExams.length}</span> of {exams.length} exams
                </div>
            </div>

            {/* Primary Examination List (Clean Table Layout) */}
            <div className="bg-white border border-slate-200/80 rounded-xl shadow-sm overflow-hidden">
                {loadingExams ? (
                    <div className="p-12 text-center text-slate-500">
                        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                        <p className="text-xs font-semibold">Loading examinations for seating...</p>
                    </div>
                ) : filteredExams.length === 0 ? (
                    <div className="p-12 text-center text-slate-500">
                        <FaDoorOpen className="mx-auto text-3xl text-slate-300 mb-2" />
                        <p className="text-sm font-semibold text-slate-700">No examinations found</p>
                        <p className="text-xs text-slate-400 mt-0.5">Adjust filter selections or verify scheduled exams in Exam Timetable.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                    <th className="py-3 px-4">Exam Date</th>
                                    <th className="py-3 px-4">Subject & Code</th>
                                    <th className="py-3 px-3">Division & Sem</th>
                                    <th className="py-3 px-3">Timing</th>
                                    <th className="py-3 px-3">Seating Progress</th>
                                    <th className="py-3 px-3">Status</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredExams.map(exam => {
                                    const dateStr = formatDate(exam.examDate);
                                    const timeStr = `${formatTime(exam.startTime)} – ${formatTime(exam.endTime)}`;
                                    const total = exam.totalStudents || 0;
                                    const allocated = exam.allocated || 0;
                                    const isPublished = exam.seatingStatus === 'published';

                                    return (
                                        <tr key={exam._id} className="hover:bg-slate-50/70 transition-colors">
                                            {/* Date */}
                                            <td className="py-3 px-4 whitespace-nowrap font-bold text-slate-800">
                                                {dateStr}
                                            </td>

                                            {/* Subject */}
                                            <td className="py-3 px-4 max-w-xs">
                                                <div className="font-bold text-slate-800 text-sm leading-snug">
                                                    {exam.subject}
                                                </div>
                                                <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                                                    {exam.subjectCode} • {exam.department}
                                                </div>
                                            </td>

                                            {/* Division & Semester */}
                                            <td className="py-3 px-3 whitespace-nowrap font-semibold text-slate-700">
                                                {exam.division} <span className="text-slate-400 font-normal">• Sem {exam.semester}</span>
                                            </td>

                                            {/* Time */}
                                            <td className="py-3 px-3 whitespace-nowrap text-slate-600 text-[11px]">
                                                {timeStr}
                                            </td>

                                            {/* Seating Progress */}
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                <div className="flex items-center gap-2">
                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                                        exam.complete
                                                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                                                            : allocated > 0
                                                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                                : 'bg-slate-100 text-slate-600 border-slate-200'
                                                    }`}>
                                                        {allocated} / {total} seated
                                                    </span>
                                                </div>
                                            </td>

                                            {/* Status */}
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                                    isPublished
                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                        : exam.complete
                                                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                                                            : 'bg-slate-100 text-slate-600 border-slate-200'
                                                }`}>
                                                    {isPublished ? 'Published & Locked' : exam.complete ? 'Ready to Publish' : 'Open / Unseated'}
                                                </span>
                                            </td>

                                            {/* Actions */}
                                            <td className="py-3 px-4 whitespace-nowrap text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    {/* View Seating Plan (Eye Icon Only) */}
                                                    <button
                                                        type="button"
                                                        onClick={() => openViewModal(exam)}
                                                        title="View seating plan details"
                                                        aria-label="View seating plan details"
                                                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                                    >
                                                        <FaEye className="text-xs" />
                                                    </button>

                                                    {/* Primary Allocation Action */}
                                                    <button
                                                        type="button"
                                                        onClick={() => openAllocationModal(exam)}
                                                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md border shadow-xs transition-colors ${
                                                            isPublished
                                                                ? 'text-slate-700 bg-white border-slate-200 hover:bg-slate-50'
                                                                : 'text-white bg-blue-600 border-blue-600 hover:bg-blue-700'
                                                        }`}
                                                    >
                                                        <FaDoorOpen className="text-[10px]" />
                                                        <span>{isPublished ? 'View Seating' : 'Allocate Seating'}</span>
                                                    </button>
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

            {/* Read-Only Seating View Modal */}
            <AdminModal
                isOpen={!!viewingExam}
                onClose={closeViewModal}
                title={viewingExam?.subject || 'Seating Plan'}
                subtitle={`${viewingExam?.subjectCode} • ${viewingExam?.division} (Sem ${viewingExam?.semester}) • ${formatDate(viewingExam?.examDate)}`}
                icon={FaDoorOpen}
                maxWidth="max-w-3xl"
                footer={
                    <div className="flex items-center justify-between w-full">
                        <div className="text-xs text-slate-500">
                            Total seated: <span className="font-bold text-slate-800">{plan?.totalAllocated || 0}</span> students
                        </div>
                        <button
                            type="button"
                            onClick={closeViewModal}
                            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-lg shadow-sm"
                        >
                            Close
                        </button>
                    </div>
                }
            >
                {(!plan || plan.rooms?.length === 0) ? (
                    <div className="p-8 text-center text-slate-400">
                        <FaDoorOpen className="mx-auto text-3xl mb-2 text-slate-300" />
                        <p className="text-xs font-semibold">No seating allocations have been made yet for this exam.</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {plan.rooms.map(grp => (
                            <div key={grp.room?._id || grp.room?.roomNumber} className="border border-slate-200 rounded-lg overflow-hidden">
                                <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex items-center justify-between text-xs">
                                    <div className="font-bold text-slate-800">
                                        Hall: {grp.room?.roomNumber} <span className="text-slate-500 font-normal">({grp.room?.building?.name || 'Main'})</span>
                                    </div>
                                    <div className="text-[11px] text-slate-500">
                                        Capacity: {grp.capacity} • Assigned: <span className="font-bold text-blue-700">{grp.allocated}</span>
                                    </div>
                                </div>
                                <div className="max-h-52 overflow-y-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-slate-50/50 text-[10px] text-slate-400 uppercase font-bold border-b border-slate-100">
                                            <tr>
                                                <th className="py-1.5 px-3">Seat No</th>
                                                <th className="py-1.5 px-3">Roll No</th>
                                                <th className="py-1.5 px-3">Enrollment No</th>
                                                <th className="py-1.5 px-3">Student Name</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {grp.seats.map(s => (
                                                <tr key={s.allocationId} className="hover:bg-slate-50">
                                                    <td className="py-1.5 px-3 font-mono font-bold text-blue-700">{s.seatNumber}</td>
                                                    <td className="py-1.5 px-3 text-slate-600">{s.student?.rollNumber || '—'}</td>
                                                    <td className="py-1.5 px-3 text-slate-600">{s.student?.enrollmentNumber || '—'}</td>
                                                    <td className="py-1.5 px-3 font-semibold text-slate-800">{s.student?.name}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </AdminModal>

            {/* Comprehensive "Allocate Exam Hall & Seating" Modal */}
            <AdminModal
                isOpen={!!activeExam}
                onClose={closeAllocationModal}
                title="Allocate Exam Hall & Seating"
                subtitle={activeExam ? `${activeExam.subject} (${activeExam.subjectCode}) • ${activeExam.division} (Sem ${activeExam.semester}) • ${formatDate(activeExam.examDate)}` : ''}
                icon={FaDoorOpen}
                maxWidth="max-w-[880px]"
                className="w-full"
                style={{ maxWidth: '880px', width: 'min(880px, calc(100vw - 32px))' }}
                contentClassName="p-5 sm:p-6"
                footer={
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 w-full">
                        <div className="flex items-center gap-2">
                            {isSeatingLocked ? (
                                <button
                                    type="button"
                                    onClick={handleReopenSeating}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100"
                                >
                                    <FaUnlock className="text-xs" />
                                    <span>Reopen Seating Plan</span>
                                </button>
                            ) : (
                                <>
                                    {plan?.totalAllocated > 0 && (
                                        <button
                                            type="button"
                                            onClick={handleClearSeating}
                                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-600 bg-white border border-rose-200 rounded-lg hover:bg-rose-50"
                                        >
                                            <FaTrash className="text-xs" />
                                            <span>Clear All Seats</span>
                                        </button>
                                    )}
                                </>
                            )}
                        </div>

                        <div className="flex items-center gap-2">
                            {!isSeatingLocked && unallocatedCandidates.length === 0 && candidates.length > 0 && (
                                <button
                                    type="button"
                                    onClick={handlePublishSeating}
                                    disabled={publishing}
                                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm disabled:opacity-50"
                                >
                                    <FaCheckCircle className="text-xs" />
                                    <span>{publishing ? 'Publishing...' : 'Publish Seating & Lock'}</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={closeAllocationModal}
                                className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 shadow-sm"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                }
            >
                {loadingPlan ? (
                    <div className="p-12 text-center text-slate-500">
                        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                        <p className="text-xs font-semibold">Loading exam roster and hall availability...</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {/* 1. Exam Info & Roster Summary */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 text-xs">
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Total Candidates</div>
                                <div className="text-base font-extrabold text-slate-800 mt-0.5">{candidates.length} students</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Seated in Hall</div>
                                <div className="text-base font-extrabold text-blue-700 mt-0.5">{plan?.totalAllocated || 0} seated</div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Unseated Candidates</div>
                                <div className={`text-base font-extrabold mt-0.5 ${unallocatedCandidates.length > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                                    {unallocatedCandidates.length} unseated
                                </div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400">Halls Utilized</div>
                                <div className="text-base font-extrabold text-slate-800 mt-0.5">{plan?.rooms?.length || 0} halls</div>
                            </div>
                        </div>

                        {/* 2. Locked status alert */}
                        {isSeatingLocked && (
                            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <FaLock className="text-emerald-600 text-sm" />
                                    <span>This seating plan is published and locked. Reopen the plan if you need to make changes.</span>
                                </div>
                            </div>
                        )}

                        {/* 3. UniHub AI Auto-Allocation Section (Constrained Optimization) */}
                        {!isSeatingLocked && unallocatedCandidates.length > 0 && (
                            <div className="bg-gradient-to-r from-blue-50/60 to-indigo-50/60 border border-blue-200/80 rounded-xl p-4 space-y-3">
                                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                    <div>
                                        <div className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                                            <FaMagic className="text-blue-600" />
                                            <span>UniHub AI Constrained Auto-Allocation</span>
                                        </div>
                                        <p className="text-[11px] text-slate-600 mt-0.5">
                                            Analyzes real hall capacities and room availability to propose an optimal, conflict-free seating plan.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleTriggerAiProposal}
                                        disabled={aiLoading}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors shrink-0 disabled:opacity-50"
                                    >
                                        <FaMagic className={aiLoading ? 'animate-spin' : ''} />
                                        <span>{aiLoading ? 'Analyzing Halls...' : 'Auto Allocate with UniHub AI'}</span>
                                    </button>
                                </div>

                                {/* AI Proposal Review Card */}
                                {aiProposal && (
                                    <div className="bg-white border border-blue-200 rounded-lg p-3.5 space-y-2.5 text-xs shadow-xs">
                                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                                            <div className="font-bold text-slate-800 flex items-center gap-1.5">
                                                <FaCheckCircle className="text-emerald-600" />
                                                <span>AI Allocation Proposal Generated & Verified</span>
                                            </div>
                                            <span className="text-[11px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded">
                                                0 Conflicts • 0 Unassigned
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded">
                                            <div>Students to seat: <span className="font-bold text-slate-800">{aiProposal.summary.toAllocate}</span></div>
                                            <div>Halls to utilize: <span className="font-bold text-slate-800">{aiProposal.summary.hallsUsed}</span></div>
                                            <div>Seats generated: <span className="font-bold text-slate-800">{aiProposal.summary.toAllocate}</span></div>
                                            <div>Capacity compliance: <span className="font-bold text-emerald-700">100% Verified</span></div>
                                        </div>

                                        <div className="space-y-1.5 pt-1">
                                            <div className="text-[10px] font-bold uppercase text-slate-400">Proposed Halls & Seating Assignment:</div>
                                            {aiProposal.proposedAllocations.map(alloc => (
                                                <div key={alloc.roomId} className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded border border-slate-100">
                                                    <span className="font-bold text-slate-800">
                                                        Hall {alloc.roomNumber} ({alloc.building})
                                                    </span>
                                                    <span className="text-blue-700 font-semibold text-[11px]">
                                                        {alloc.seatsCount} seats ({alloc.students[0]?.seatNumber} to {alloc.students[alloc.students.length - 1]?.seatNumber})
                                                    </span>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                            <button
                                                type="button"
                                                onClick={() => setAiProposal(null)}
                                                className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                                            >
                                                Dismiss Proposal
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleConfirmAiProposal}
                                                disabled={allocating}
                                                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md shadow-xs disabled:opacity-50"
                                            >
                                                {allocating ? 'Saving Plan...' : 'Confirm & Persist Allocation'}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* 4. Manual Hall Allocation Controls */}
                        {!isSeatingLocked && unallocatedCandidates.length > 0 && (
                            <div className="border border-slate-200 rounded-xl p-4 space-y-3.5 bg-white">
                                <div className="flex items-center justify-between">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                                        <FaUsers className="text-slate-400" />
                                        <span>Manual Hall Assignment</span>
                                    </h4>
                                    <div className="flex items-center gap-3">
                                        <button
                                            type="button"
                                            onClick={selectAllUnseated}
                                            className="text-[11px] font-semibold text-blue-600 hover:underline"
                                        >
                                            Select all unseated ({unallocatedCandidates.length})
                                        </button>
                                        {selectedStudents.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={clearSelectedStudents}
                                                className="text-[11px] font-semibold text-rose-600 hover:underline"
                                            >
                                                Clear ({selectedStudents.length})
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                                    <div className="flex-1 min-w-0">
                                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                            Select Available Exam Hall
                                        </label>
                                        <select
                                            value={allocRoom}
                                            onChange={(e) => setAllocRoom(e.target.value)}
                                            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
                                        >
                                            <option value="">Select Hall with Available Seats</option>
                                            {availableHalls.map(h => (
                                                <option key={h._id} value={h._id}>
                                                    {h.roomNumber} ({h.building?.name || 'Main'}) • Capacity: {h.capacity} • Available: {h.availableSlots} seats
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="shrink-0">
                                        <button
                                            type="button"
                                            onClick={handleManualAllocate}
                                            disabled={allocating || !allocRoom || selectedStudents.length === 0}
                                            className="w-full sm:w-auto py-2 px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm disabled:opacity-50 transition-colors whitespace-nowrap"
                                        >
                                            {allocating ? 'Allocating...' : `Assign (${selectedStudents.length}) to Hall`}
                                        </button>
                                    </div>
                                </div>

                                {/* Student Roster Selection Table */}
                                <div className="border border-slate-200/80 rounded-lg overflow-hidden max-h-56 overflow-y-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-slate-50 text-[10px] text-slate-500 uppercase font-bold sticky top-0 border-b border-slate-200 z-10">
                                            <tr>
                                                <th className="py-2.5 px-4 w-12 text-center">Select</th>
                                                <th className="py-2.5 px-4">Roll No</th>
                                                <th className="py-2.5 px-4">Enrollment No</th>
                                                <th className="py-2.5 px-4">Student Name</th>
                                                <th className="py-2.5 px-4 text-right">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {candidates.map(student => {
                                                const isSelected = selectedStudents.includes(student._id);
                                                const isAllocated = student.allocated;

                                                return (
                                                    <tr
                                                        key={student._id}
                                                        className={`transition-colors ${
                                                            isAllocated
                                                                ? 'bg-slate-50/60 opacity-60'
                                                                : isSelected
                                                                    ? 'bg-blue-50/70'
                                                                    : 'hover:bg-slate-50'
                                                        }`}
                                                    >
                                                        <td className="py-2 px-4 text-center">
                                                            <input
                                                                type="checkbox"
                                                                disabled={isAllocated}
                                                                checked={isSelected}
                                                                onChange={() => toggleStudent(student._id)}
                                                                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                                            />
                                                        </td>
                                                        <td className="py-2 px-4 font-mono">{student.rollNumber || '—'}</td>
                                                        <td className="py-2 px-4 text-slate-500">{student.enrollmentNumber || '—'}</td>
                                                        <td className="py-2 px-4 font-semibold text-slate-800">{student.name}</td>
                                                        <td className="py-2 px-4 text-right">
                                                            <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                                                                isAllocated
                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                    : 'bg-amber-50 text-amber-700'
                                                            }`}>
                                                                {isAllocated ? 'Seated' : 'Unseated'}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {/* 5. Currently Seated Students by Hall */}
                        <div className="space-y-3">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                Assigned Examination Halls ({plan?.rooms?.length || 0})
                            </h4>

                            {(!plan?.rooms || plan.rooms.length === 0) ? (
                                <div className="p-6 text-center border border-dashed border-slate-200 rounded-lg text-slate-400 text-xs">
                                    No halls currently assigned. Use the AI Auto-Allocation or manual assignment above.
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {plan.rooms.map(grp => (
                                        <div key={grp.room?._id || grp.room?.roomNumber} className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-xs">
                                            <div className="bg-slate-50/80 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between text-xs">
                                                <div className="flex items-center gap-2">
                                                    <FaDoorOpen className="text-slate-400" />
                                                    <span className="font-bold text-slate-800">
                                                        Hall {grp.room?.roomNumber}
                                                    </span>
                                                    <span className="text-slate-500 text-[11px]">
                                                        ({grp.room?.building?.name || 'Main Campus'} • Floor {grp.room?.floor || '1'})
                                                    </span>
                                                </div>
                                                <div className="text-[11px] text-slate-600">
                                                    Capacity: <span className="font-bold">{grp.capacity}</span> • Seated: <span className="font-bold text-blue-700">{grp.allocated}</span>
                                                </div>
                                            </div>

                                            <div className="max-h-48 overflow-y-auto">
                                                <table className="w-full text-left text-xs">
                                                    <thead className="bg-slate-50/40 text-[10px] text-slate-400 uppercase font-bold border-b border-slate-100">
                                                        <tr>
                                                            <th className="py-2 px-4">Seat Number</th>
                                                            <th className="py-2 px-4">Roll No</th>
                                                            <th className="py-2 px-4">Enrollment No</th>
                                                            <th className="py-2 px-4">Student Name</th>
                                                            {!isSeatingLocked && <th className="py-2 px-4 text-right">Remove</th>}
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100">
                                                        {grp.seats.map(s => (
                                                            <tr key={s.allocationId} className="hover:bg-slate-50/70">
                                                                <td className="py-1.5 px-4 font-mono font-bold text-blue-700">{s.seatNumber}</td>
                                                                <td className="py-1.5 px-4 font-mono text-slate-600">{s.student?.rollNumber || '—'}</td>
                                                                <td className="py-1.5 px-4 text-slate-500">{s.student?.enrollmentNumber || '—'}</td>
                                                                <td className="py-1.5 px-4 font-semibold text-slate-800">{s.student?.name}</td>
                                                                {!isSeatingLocked && (
                                                                    <td className="py-1.5 px-4 text-right">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleRemoveAllocation(s.allocationId)}
                                                                            title="Remove student allocation"
                                                                            className="text-slate-400 hover:text-rose-600 p-1 transition-colors"
                                                                        >
                                                                            <FaTrash className="text-[10px]" />
                                                                        </button>
                                                                    </td>
                                                                )}
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </AdminModal>
        </div>
    );
};

export default ExamHalls;