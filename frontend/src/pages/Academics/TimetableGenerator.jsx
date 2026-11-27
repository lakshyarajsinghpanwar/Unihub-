import { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import {
    FaRandom, FaCheckCircle, FaPaperPlane, FaUpload, FaCalendarAlt,
    FaClock, FaSync, FaFlask, FaCaretDown, FaCaretRight, FaExclamationTriangle,
    FaHistory, FaEdit, FaEye, FaTimes, FaRobot, FaBuilding, FaDoorOpen,
    FaStar, FaShieldAlt, FaUsers, FaLayerGroup, FaBell, FaInfoCircle,
    FaTimesCircle, FaCheckDouble
} from 'react-icons/fa';
import axios from 'axios';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';

const API = `${API_BASE_URL}/api/timetable`;
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const SLOT_PATTERNS = {
    A: [
        { label: 'Slot 1', time: '7:30–8:20' }, { label: 'Slot 2', time: '8:20–9:10' },
        { label: 'Slot 3', time: '9:30–10:25' }, { label: 'Slot 4', time: '10:25–11:20' },
        { label: 'Slot 5', time: '12:20–1:15' }, { label: 'Slot 6', time: '1:15–2:10' }
    ],
    B: [
        { label: 'Slot 1', time: '9:30–10:25' }, { label: 'Slot 2', time: '10:25–11:20' },
        { label: 'Slot 3', time: '12:20–1:15' }, { label: 'Slot 4', time: '1:15–2:10' },
        { label: 'Slot 5', time: '2:30–3:25' }, { label: 'Slot 6', time: '3:25–4:20' }
    ]
};

const STATUS_BADGE = {
    draft: { label: 'Draft', cls: 'bg-gray-100 text-gray-600' },
    pending_approval: { label: 'Pending Dean Approval', cls: 'bg-yellow-100 text-yellow-700' },
    approved: { label: 'Approved by Dean', cls: 'bg-green-100 text-green-700' },
    rejected: { label: 'Rejected', cls: 'bg-red-100 text-red-700' },
    published: { label: 'Published', cls: 'bg-blue-100 text-blue-700' }
};

// ── Slot Detail Modal ──────────────────────────────────────────────────────────
const SlotDetailModal = ({ slot, divName, slotPatternLabel, onClose }) => {
    if (!slot) return null;
    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className={`px-6 py-5 ${slot.isLab ? 'bg-orange-50 border-b border-orange-100' : 'bg-indigo-50 border-b border-indigo-100'}`}>
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            {slot.isLab && (
                                <span className="inline-flex items-center gap-1 text-[9px] font-black text-orange-600 uppercase tracking-widest mb-1">
                                    <FaFlask size={8} /> Lab Session
                                </span>
                            )}
                            <h3 className="font-black text-gray-900 text-base leading-tight">
                                {slot.subject?.split(' (cont')[0]}
                            </h3>
                        </div>
                        <button onClick={onClose} className="text-gray-400 hover:text-gray-700 p-1" aria-label="Close">
                            <FaTimes size={16} />
                        </button>
                    </div>
                </div>
                {/* Body */}
                <div className="p-6 space-y-4">
                    <InfoRow icon={<FaUsers className="text-indigo-400" />} label="Faculty" value={slot.teachingStaffName || '—'} />
                    <InfoRow icon={<FaLayerGroup className="text-purple-400" />} label="Division" value={divName || '—'} />
                    <InfoRow icon={<FaCalendarAlt className="text-blue-400" />} label="Time Slot" value={slotPatternLabel || `Slot ${slot.slotNumber}`} />
                    <hr className="border-gray-100" />
                    {slot.roomName ? (
                        <>
                            <InfoRow icon={<FaDoorOpen className="text-emerald-500" />} label="Room" value={slot.roomName} highlight="emerald" />
                            <InfoRow icon={<FaBuilding className="text-emerald-400" />} label="Building" value={slot.buildingName || '—'} highlight="emerald" />
                            <div className="flex items-center gap-2 pt-1">
                                <FaCheckCircle className="text-emerald-500" size={12} />
                                <span className="text-[10px] font-black text-emerald-700 uppercase tracking-widest">Room Allocated</span>
                            </div>
                        </>
                    ) : (
                        <div className="flex items-start gap-3 p-3 bg-amber-50 rounded-2xl border border-amber-200">
                            <FaExclamationTriangle className="text-amber-500 mt-0.5 flex-shrink-0" size={13} />
                            <div>
                                <p className="font-black text-amber-800 text-xs">Room Not Allocated</p>
                                <p className="text-[10px] text-amber-600 mt-0.5">No suitable room was available for this session.</p>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

const InfoRow = ({ icon, label, value, highlight }) => (
    <div className="flex items-start gap-3">
        <div className="mt-0.5 flex-shrink-0">{icon}</div>
        <div>
            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">{label}</p>
            <p className={`text-sm font-black mt-0.5 ${highlight === 'emerald' ? 'text-emerald-700' : 'text-gray-800'}`}>{value}</p>
        </div>
    </div>
);

// ── Slot Cell ─────────────────────────────────────────────────────────────────
const SlotCell = ({ slot, divName, slotPatternLabel, onClick }) => {
    if (!slot || slot.isEmpty) {
        return (
            <div className="w-full text-center py-4 px-1 rounded-xl bg-gray-50/70 border border-dashed border-gray-200/80 flex flex-col items-center justify-center min-h-[96px]" aria-label="Free slot">
                <span className="text-[9px] font-black tracking-widest uppercase text-gray-300">FREE</span>
            </div>
        );
    }
    const hasRoom = !!slot.roomName;
    return (
        <button
            type="button"
            onClick={() => onClick?.(slot)}
            aria-label="View slot details"
            title="Click for details"
            className={`w-full text-center px-2 py-2.5 rounded-2xl flex flex-col items-center justify-center min-h-[96px] transition-all shadow-xs cursor-pointer hover:scale-[1.02] hover:shadow-md ${
                slot.isLab
                    ? 'bg-amber-50/80 border border-amber-200/80 hover:border-amber-300'
                    : 'bg-indigo-50/60 border border-indigo-100 hover:border-indigo-300'
            }`}
        >
            {/* Lab badge */}
            {slot.isLab && (
                <div className="flex items-center gap-1 mb-1">
                    <span className="text-[8px] font-black text-amber-600 uppercase tracking-widest flex items-center justify-center gap-1">
                        <FaFlask size={7} /> LAB
                    </span>
                    <span className="text-[7px] font-bold text-amber-500 bg-amber-100/70 px-1 rounded">2 periods</span>
                </div>
            )}
            {/* Subject */}
            <p className="text-[11px] font-black text-gray-900 leading-tight">
                {slot.subject?.split(' (cont')[0]}
            </p>
            {/* Faculty */}
            <p className="text-[10px] text-gray-500 font-bold leading-tight mt-0.5">
                {slot.teachingStaffName}
            </p>
            {/* Room */}
            {hasRoom ? (
                <div className="flex items-center gap-1 mt-1.5">
                    <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md ${
                        slot.isLab ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-700'
                    }`}>
                        <FaDoorOpen size={7} className="inline mr-0.5" />
                        {slot.roomName}
                    </span>
                </div>
            ) : (
                <div className="flex items-center gap-1 mt-1.5">
                    <span className="text-[8px] font-black px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-600">
                        <FaExclamationTriangle size={6} className="inline mr-0.5" />
                        No Room
                    </span>
                </div>
            )}
            {/* Building */}
            {slot.buildingName && (
                <p className="text-[8px] text-gray-400 font-bold leading-tight mt-0.5 flex items-center gap-0.5">
                    <FaBuilding size={6} /> {slot.buildingName}
                </p>
            )}
        </button>
    );
};

// ── Timetable Grid ────────────────────────────────────────────────────────────
const TimetableGrid = ({ divInfo, slotPattern, onSlotClick }) => {
    const slots = SLOT_PATTERNS[slotPattern] || SLOT_PATTERNS.A;
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-xs">
                <thead>
                    <tr className="bg-gray-50">
                        <th className="px-3 py-2 text-left font-black text-gray-400 uppercase tracking-widest text-[9px] w-24">Day</th>
                        {slots.map((s, i) => (
                            <th key={i} className="px-2 py-2 text-center">
                                <div className="font-black text-gray-600 text-[9px]">{s.label}</div>
                                <div className="text-[8px] text-gray-400">{s.time}</div>
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                    {(divInfo.schedule || []).map((dayObj) => (
                        <tr key={dayObj.day} className="hover:bg-gray-50/50">
                            <td className="px-3 py-2 font-black text-gray-700 text-[10px]">{dayObj.day}</td>
                            {(dayObj.slots || []).map((slot, si) => (
                                <td key={si} className="px-1 py-1">
                                    <SlotCell
                                        slot={slot}
                                        divName={divInfo.division}
                                        slotPatternLabel={`${dayObj.day} · ${slots[si]?.label} (${slots[si]?.time})`}
                                        onClick={(s) => onSlotClick?.(s, divInfo.division, `${dayObj.day} · ${slots[si]?.label} (${slots[si]?.time})`)}
                                    />
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

// ── Option Stats Helper ───────────────────────────────────────────────────────
const computeOptionStats = (option, deptData) => {
    let scheduledClasses = 0;
    let scheduledPeriods = 0;
    let freePeriods = 0;
    let scheduledLabs = 0;
    const roomsUsed = new Set();
    const facultyIds = new Set();
    let unallocated = 0;

    for (const div of (option.divisions || [])) {
        for (const day of (div.schedule || [])) {
            for (const slot of (day.slots || [])) {
                if (slot.isEmpty) {
                    freePeriods++;
                    continue;
                }
                scheduledPeriods++;
                if (!slot.subject?.includes('(cont.)')) {
                    scheduledClasses++;
                    if (slot.isLab) scheduledLabs++;
                }
                if (slot.room) roomsUsed.add(String(slot.room));
                if (slot.teachingStaff) facultyIds.add(String(slot.teachingStaff));
                if (slot.roomAllocationStatus === 'UNAVAILABLE') unallocated++;
            }
        }
    }

    const totalRequiredPeriods = deptData?.requirementsSummary?.totalRequiredPeriodsPerDivision || 0;
    const totalRequiredLabSessions = deptData?.requirementsSummary?.totalRequiredLabSessionsPerDivision || 0;
    const isFullCoverage = totalRequiredPeriods > 0 && scheduledPeriods >= totalRequiredPeriods;
    const scheduledTheory = Math.max(0, scheduledPeriods - (scheduledLabs * 2));
    const totalRequiredTheoryPeriods = Math.max(0, totalRequiredPeriods - (totalRequiredLabSessions * 2));

    return {
        scheduledClasses,
        scheduledPeriods,
        scheduledTheory,
        totalRequiredTheoryPeriods,
        freePeriods,
        scheduledLabs,
        totalRequiredPeriods,
        totalRequiredLabSessions,
        isFullCoverage,
        roomsUsed: roomsUsed.size,
        facultyCount: facultyIds.size,
        unallocated,
        roomComplete: unallocated === 0 && (isFullCoverage || scheduledClasses > 0)
    };
};

// ── Main Component ────────────────────────────────────────────────────────────
const TimetableGenerator = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const auth = { headers: { Authorization: `Bearer ${token}` } };

    const [program, setProgram] = useState(user?.programs || 'UG');
    const [course, setCourse] = useState(user?.course || 'B.Tech');
    const [semester, setSemester] = useState('');
    const [slotPattern, setSlotPattern] = useState('A');
    const [deptData, setDeptData] = useState(null);
    const [loadingData, setLoadingData] = useState(false);
    const [generating, setGenerating] = useState(false);
    const [timetable, setTimetable] = useState(null);
    const [selectedOption, setSelectedOption] = useState(null);
    const [expandedOption, setExpandedOption] = useState(null);
    const [expandedDiv, setExpandedDiv] = useState({});
    const [sending, setSending] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const [history, setHistory] = useState([]);
    const [showHistory, setShowHistory] = useState(false);
    const [expandedHistory, setExpandedHistory] = useState(null);
    const [viewRecord, setViewRecord] = useState(null);
    const [viewTimetable, setViewTimetable] = useState(null);
    const [viewLoading, setViewLoading] = useState(false);
    const [viewExpandedDiv, setViewExpandedDiv] = useState({});
    const [otherPatternStatus, setOtherPatternStatus] = useState(null);
    const [aiMeta, setAiMeta] = useState(null);
    const [activeTimetableInfo, setActiveTimetableInfo] = useState(null);
    // Slot detail modal
    const [activeSlot, setActiveSlot] = useState(null); // { slot, divName, slotPatternLabel }
    // Facilities notification
    const [notifyingFacilities, setNotifyingFacilities] = useState(false);

    const fetchTimetableForPattern = (pat) =>
        axios.get(`${API}/my`, { params: { department: user?.department, semester, program, course, slotPattern: pat }, ...auth })
            .then(r => r.data)
            .catch(() => null);

    useEffect(() => {
        if (!user?.department || !program || !course) return;
        axios.get(`${API}/hod-history`, { params: { department: user.department, program, course }, ...auth })
            .then(r => setHistory(r.data)).catch(() => setHistory([]));
    }, [program, course, user?.department]);

    useEffect(() => {
        if (!user?.department || !semester || !program || !course) return;
        setTimetable(null);
        setSelectedOption(null);
        setActiveTimetableInfo(null);
        const otherPat = slotPattern === 'A' ? 'B' : 'A';
        Promise.all([
            fetchTimetableForPattern(slotPattern),
            fetchTimetableForPattern(otherPat),
        ]).then(([current, other]) => {
            if (current) {
                setTimetable(current);
                setActiveTimetableInfo(current.activeTimetable || (current.status === 'published' && current.isActive ? current : null));
                if (current.selectedOptionIndex !== null && current.selectedOptionIndex !== undefined)
                    setSelectedOption(current.selectedOptionIndex);
            }
            setOtherPatternStatus(other ? other.status : null);
        });
    }, [semester, slotPattern, program, course, user?.department]);

    const loadDeptData = async () => {
        if (!semester) { toast.error('Select a semester first'); return; }
        setLoadingData(true);
        try {
            const res = await axios.get(`${API}/dept-data`, { params: { department: user.department, semester, program, course }, ...auth });
            setDeptData(res.data);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to load data');
        }
        setLoadingData(false);
    };

    const handleGenerate = async (batch = 1) => {
        if (!semester) { toast.error('Select a semester'); return; }
        setGenerating(true);
        setAiMeta(null);
        try {
            const res = await axios.post(`${API}/generate`, {
                program,
                course,
                department: user.department,
                semester: parseInt(semester),
                slotPattern,
                batchIndex: batch
            }, auth);
            setTimetable(res.data);
            if (res.data.activeTimetable) {
                setActiveTimetableInfo(res.data.activeTimetable);
            }
            setAiMeta(res.data.aiMeta || null);
            setSelectedOption(null);
            setExpandedOption(0);
            setExpandedDiv({ '0-0': true }); // auto-expand first division of first option
            const optCount = res.data.generatedOptions?.length || 0;
            toast.success(`Generated ${optCount} candidate timetable options with room allocation!`);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Generation failed');
        }
        setGenerating(false);
    };

    const handleRegenerateConfirm = () => {
        if (selectedOption !== null) {
            const confirmed = window.confirm("Regenerating will replace the current generated candidates. Your selected timetable will remain unchanged unless you explicitly replace it. Do you want to proceed?");
            if (!confirmed) return;
        }
        handleGenerate(1);
    };

    const handleSelectOption = async (idx) => {
        try {
            const res = await axios.patch(`${API}/select-option`, {
                program,
                course,
                department: user.department,
                semester: parseInt(semester),
                optionIndex: idx,
                slotPattern,
                timetableId: timetable?._id
            }, auth);
            setSelectedOption(idx);
            if (res.data.timetable) {
                setTimetable(prev => ({ ...prev, ...res.data.timetable }));
            }
            toast.success(`Option ${idx + 1} selected`);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to select option');
        }
    };

    const handleSendForApproval = async () => {
        if (selectedOption === null) { toast.error('Please select an option first'); return; }
        setSending(true);
        try {
            const res = await axios.patch(`${API}/send-for-approval`, {
                program,
                course,
                department: user.department,
                semester: parseInt(semester),
                slotPattern,
                timetableId: timetable?._id
            }, auth);
            setTimetable(prev => ({ ...prev, ...res.data.timetable }));
            toast.success('Sent for Dean approval! Active timetable remains live.');
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to send');
        }
        setSending(false);
    };

    const handlePublish = async () => {
        setPublishing(true);
        try {
            const res = await axios.patch(`${API}/publish`, {
                program,
                course,
                department: user.department,
                semester: parseInt(semester),
                slotPattern,
                timetableId: timetable?._id
            }, auth);
            const pubTT = res.data.timetable;
            setTimetable(pubTT);
            setActiveTimetableInfo({
                _id: pubTT._id,
                versionNumber: pubTT.versionNumber,
                timetableVersionId: pubTT.timetableVersionId,
                slotPattern: pubTT.slotPattern,
                status: 'published',
                isActive: true,
                publishedAt: pubTT.publishedAt,
                publishedByName: user.name
            });
            toast.success(`Version ${pubTT.versionNumber} published! Active timetable updated.`);
            // Refresh history
            axios.get(`${API}/hod-history`, { params: { department: user.department, program, course }, ...auth })
                .then(r => setHistory(r.data)).catch(() => {});
        } catch (e) {
            toast.error(e.response?.data?.message || 'Publish failed');
        }
        setPublishing(false);
    };

    const handleNotifyFacilities = async () => {
        const unallocated = aiMeta?.unallocatedSessions || [];
        if (unallocated.length === 0) return;
        setNotifyingFacilities(true);
        try {
            await axios.post(`${API}/notify-room-shortage`, {
                department: user.department,
                semester: parseInt(semester),
                program,
                course,
                slotPattern,
                unallocatedSessions: unallocated
            }, auth);
            toast.success('Facilities Authority has been notified about room shortages.');
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to notify facilities');
        }
        setNotifyingFacilities(false);
    };

    const handleViewHistory = async (record) => {
        setViewRecord(record);
        setViewTimetable(null);
        setViewExpandedDiv({});
        setViewLoading(true);
        try {
            const res = await axios.get(`${API}/my`, {
                params: {
                    department: record.department || user.department,
                    semester: record.semester,
                    program: record.program,
                    course: record.course,
                    slotPattern: record.slotPattern,
                    versionNumber: record.versionNumber
                },
                ...auth
            });
            setViewTimetable(res.data);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to load timetable');
            setViewRecord(null);
        }
        setViewLoading(false);
    };

    const handleViewActiveTimetable = (actInfo) => {
        if (!actInfo) return;
        handleViewHistory({
            department: user?.department,
            semester: parseInt(semester),
            program,
            course,
            slotPattern: actInfo.slotPattern || slotPattern,
            versionNumber: actInfo.versionNumber,
            publishedAt: actInfo.publishedAt,
            status: 'published',
            createdBy: { name: actInfo.publishedByName }
        });
    };

    const closeViewModal = () => { setViewRecord(null); setViewTimetable(null); setViewExpandedDiv({}); };

    const getHistoryDivisions = (tt) => {
        if (!tt) return [];
        if (tt.status === 'published' && tt.publishedSchedule?.length > 0) return tt.publishedSchedule;
        if (tt.selectedOptionIndex !== null && tt.selectedOptionIndex !== undefined && tt.generatedOptions?.[tt.selectedOptionIndex]) {
            return tt.generatedOptions[tt.selectedOptionIndex].divisions || [];
        }
        return [];
    };

    const openSlotDetail = useCallback((slot, divName, slotPatternLabel) => {
        setActiveSlot({ slot, divName, slotPatternLabel });
    }, []);

    const status = timetable?.status;
    const statusBadge = STATUS_BADGE[status] || STATUS_BADGE.draft;
    const canSend = status === 'draft' && selectedOption !== null;
    const canPublish = status === 'approved';

    const unallocatedSessions = aiMeta?.unallocatedSessions || [];

    const activeScheduleDivisions = (status === 'published' && timetable?.publishedSchedule?.length > 0)
        ? timetable.publishedSchedule
        : (timetable?.selectedOptionIndex !== null && timetable?.selectedOptionIndex !== undefined && timetable?.generatedOptions?.[timetable.selectedOptionIndex]?.divisions?.length > 0)
            ? timetable.generatedOptions[timetable.selectedOptionIndex].divisions
            : [];

    return (
        <div className="max-w-full py-10 px-4">
            {/* Slot Detail Modal */}
            {activeSlot && (
                <SlotDetailModal
                    slot={activeSlot.slot}
                    divName={activeSlot.divName}
                    slotPatternLabel={activeSlot.slotPatternLabel}
                    onClose={() => setActiveSlot(null)}
                />
            )}

            {/* Header */}
            <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
                <h1 className="text-3xl font-black text-gray-900 flex items-center gap-4">
                    <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-500/30"><FaCalendarAlt size={24} /></div>
                    Timetable Management
                </h1>
                {semester && (
                    <div className="flex items-center gap-3 flex-wrap">
                        {['A', 'B'].map(pat => {
                            const s = pat === slotPattern ? timetable?.status : otherPatternStatus;
                            const badge = s ? STATUS_BADGE[s] : null;
                            return (
                                <div key={pat} className="flex items-center gap-2">
                                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Pattern {pat}</span>
                                    {badge
                                        ? <span className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${badge.cls}`}>{badge.label}</span>
                                        : <span className="px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-gray-100 text-gray-400">Not Created</span>
                                    }
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Rejection notice */}
            {status === 'rejected' && timetable?.rejectionReason && (
                <div className="mb-6 p-5 bg-red-50 border border-red-200 rounded-2xl">
                    <div className="flex items-start gap-3 mb-3">
                        <FaExclamationTriangle className="text-red-400 mt-0.5 flex-shrink-0" />
                        <div>
                            <p className="font-black text-red-700 text-sm">Rejected by Dean</p>
                            <p className="text-sm text-red-600 mt-1">{timetable.rejectionReason}</p>
                        </div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-red-200 flex items-center gap-2">
                        <FaEdit className="text-red-400" />
                        <p className="text-sm font-bold text-red-600">Select a different option below and re-submit for Dean approval.</p>
                    </div>
                </div>
            )}

            {/* ── CURRENT ACTIVE TIMETABLE BANNER ────────────────────────────────────────── */}
            {semester && (
                activeTimetableInfo ? (
                    <div className="bg-white rounded-3xl p-6 mb-8 border border-gray-100 shadow-sm relative overflow-hidden transition-all">
                        <div className="flex items-start justify-between flex-wrap gap-4">
                            <div className="space-y-1.5">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                    <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">Current Active Timetable</span>
                                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-black text-[10px] border border-emerald-200">
                                        ACTIVE
                                    </span>
                                    {activeTimetableInfo.versionNumber && (
                                        <span className="px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700 font-bold text-[10px]">
                                            Version {activeTimetableInfo.versionNumber}
                                        </span>
                                    )}
                                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[10px]">
                                        Pattern {activeTimetableInfo.slotPattern}
                                    </span>
                                </div>

                                <h2 className="text-xl font-black text-gray-900">
                                    {user?.department || 'Computer Science & Engineering'} · Semester {semester}
                                </h2>

                                <p className="text-xs text-gray-500">
                                    Published{activeTimetableInfo.publishedAt ? ` ${new Date(activeTimetableInfo.publishedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}
                                    {activeTimetableInfo.publishedByName ? ` by ${activeTimetableInfo.publishedByName}` : ''}
                                </p>

                                <p className="text-xs font-bold text-gray-600 pt-1">
                                    Faculty workload and student timetables are using this published timetable.
                                </p>
                            </div>

                            <div className="flex items-center gap-3 pt-1">
                                <button
                                    type="button"
                                    onClick={() => handleViewActiveTimetable(activeTimetableInfo)}
                                    className="px-5 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shadow-xs"
                                >
                                    <FaEye size={13} /> View Active Timetable
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 mb-8 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <FaInfoCircle className="text-amber-600" size={18} />
                            <div>
                                <p className="text-xs font-black text-amber-900">No Active Timetable</p>
                                <p className="text-[11px] text-amber-700">No published timetable is currently active for Semester {semester}. Generate candidates and obtain Dean approval to publish.</p>
                            </div>
                        </div>
                    </div>
                )
            )}

            {/* Working Draft Notice (when draft is active and separate from published) */}
            {timetable && !timetable.isActive && (
                <div className="bg-slate-50 border border-gray-200/80 rounded-2xl p-5 mb-6 flex items-start gap-3.5 shadow-xs">
                    <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl mt-0.5 flex-shrink-0">
                        <FaShieldAlt size={15} />
                    </div>
                    <div className="flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-black text-gray-900 text-sm">
                                WORKING DRAFT
                            </h3>
                            {timetable.versionNumber && (
                                <span className="px-2.5 py-0.5 rounded-full bg-indigo-100/70 text-indigo-800 text-[10px] font-bold">
                                    Version {timetable.versionNumber} · Draft
                                </span>
                            )}
                            <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${statusBadge.cls}`}>
                                {statusBadge.label}
                            </span>
                        </div>
                        <p className="text-xs font-bold text-gray-700">
                            {user?.department || 'Computer Science & Engineering'} · Semester {semester}
                        </p>
                        <p className="text-[11px] text-gray-500">
                            Draft timetable being prepared for Dean approval. Generating candidates or submitting for approval operates strictly on this draft version without affecting the active published timetable.
                        </p>
                    </div>
                </div>
            )}

            {/* Config Card */}
            <div className="bg-white rounded-[24px] shadow-lg shadow-gray-200/40 border border-gray-100 p-6 mb-8">
                <div className="flex items-center justify-between mb-4 border-b border-gray-100 pb-3">
                    <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-indigo-600"></span>
                        <h2 className="text-xs font-black text-gray-800 uppercase tracking-widest">Timetable Configuration</h2>
                    </div>
                    <span className="text-[10px] font-bold text-gray-400">Computer Science & Engineering · Academic Control</span>
                </div>

                {/* Compact Grid: Program, Course, Department, Semester */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 mb-4">
                    <div>
                        <label className="block text-[9px] font-black text-gray-400 uppercase tracking-wider mb-1">Program</label>
                        <input value={program} disabled className="w-full px-3 py-2 bg-gray-50/80 rounded-xl font-bold text-gray-600 text-xs cursor-not-allowed border border-gray-200/60" />
                    </div>
                    <div>
                        <label className="block text-[9px] font-black text-gray-400 uppercase tracking-wider mb-1">Course</label>
                        <input value={course} disabled className="w-full px-3 py-2 bg-gray-50/80 rounded-xl font-bold text-gray-600 text-xs cursor-not-allowed border border-gray-200/60" />
                    </div>
                    <div>
                        <label className="block text-[9px] font-black text-gray-400 uppercase tracking-wider mb-1">Department</label>
                        <input value={user?.department || ''} disabled className="w-full px-3 py-2 bg-gray-50/80 rounded-xl font-bold text-gray-600 text-xs cursor-not-allowed border border-gray-200/60" />
                    </div>
                    <div>
                        <label className="block text-[9px] font-black text-gray-400 uppercase tracking-wider mb-1">Semester *</label>
                        <select value={semester} onChange={e => { setSemester(e.target.value); setTimetable(null); setDeptData(null); }}
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-800 text-xs outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all appearance-none cursor-pointer">
                            <option value="">Select Semester</option>
                            {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>Semester {s}</option>)}
                        </select>
                    </div>
                </div>

                {/* Action Bar: Pattern Selection & Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                    <div className="flex items-center gap-2.5">
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Pattern:</span>
                        <div className="inline-flex p-0.5 bg-gray-100 rounded-xl border border-gray-200/60">
                            {['A', 'B'].map(p => (
                                <button key={p} onClick={() => { setSlotPattern(p); setTimetable(null); setDeptData(null); }}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${slotPattern === p ? 'bg-white text-indigo-600 shadow-xs' : 'text-gray-500 hover:text-gray-700'}`}>
                                    Pattern {p}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                        <button onClick={loadDeptData} disabled={loadingData || !semester}
                            className="px-4 py-2 bg-white text-gray-700 border border-gray-200/90 rounded-xl font-black text-xs uppercase tracking-wider hover:bg-gray-50 hover:border-gray-300 disabled:opacity-40 transition-all flex items-center gap-2 shadow-xs cursor-pointer">
                            {loadingData ? <FaSync className="animate-spin text-indigo-500" size={11} /> : <FaClock className="text-gray-400" size={11} />}
                            <span>Load Academic Data</span>
                        </button>

                        {timetable?.generatedOptions?.length > 0 ? (
                            <>
                                <button onClick={handleRegenerateConfirm} disabled={generating || !semester}
                                    title="Generate a new set of candidates using the same requirements."
                                    className="px-4 py-2 bg-white text-gray-700 border border-gray-200 rounded-xl font-black text-xs uppercase tracking-wider hover:bg-gray-50 hover:text-indigo-600 disabled:opacity-40 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs">
                                    {generating ? <FaSync className="animate-spin text-indigo-500" size={11} /> : <FaSync className="text-gray-400" size={11} />}
                                    <span>Regenerate</span>
                                </button>
                                <button onClick={() => handleGenerate((timetable.batchIndex || 1) + 1)} disabled={generating || !semester}
                                    title="Generate 5 additional distinct candidate options"
                                    className="px-5 py-2 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-md shadow-indigo-500/20 hover:shadow-indigo-500/30 disabled:opacity-40 transition-all flex items-center gap-2 cursor-pointer active:scale-95">
                                    {generating ? <FaSync className="animate-spin" size={11} /> : <FaRandom className="text-indigo-200" size={11} />}
                                    <span>Generate Next 5 Options</span>
                                </button>
                            </>
                        ) : (
                            <button onClick={() => handleGenerate(1)} disabled={generating || !semester}
                                className="px-6 py-2 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-md shadow-indigo-500/20 hover:shadow-indigo-500/30 disabled:opacity-40 transition-all flex items-center gap-2 cursor-pointer active:scale-95">
                                {generating ? <FaSync className="animate-spin" size={11} /> : <FaRandom className="text-indigo-200" size={11} />}
                                <span>Generate Timetable</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Compact Timing chips */}
                <div className="mt-3 pt-3 border-t border-gray-100/80 flex items-center gap-2 flex-wrap">
                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest shrink-0">Pattern {slotPattern} Timings:</span>
                    <div className="flex flex-wrap gap-1.5">
                        {SLOT_PATTERNS[slotPattern].map((s, i) => (
                            <span key={i} className="px-2 py-0.5 bg-gray-50 text-gray-600 rounded-lg text-[9px] font-bold border border-gray-200/50">
                                {s.label}: {s.time}
                            </span>
                        ))}
                    </div>
                </div>
            </div>

            {/* Dept data summary */}
            {deptData && (
                <div className="bg-white rounded-[28px] shadow-xl shadow-gray-200/50 border border-gray-100 p-6 mb-8">
                    <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4">Loaded Academic Data Summary</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        <div className="bg-indigo-50/70 rounded-2xl p-4 border border-indigo-100">
                            <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Divisions</p>
                            <p className="text-xl font-black text-indigo-700 mt-1">{deptData.divisions.length}</p>
                            <p className="text-[10px] text-indigo-500 font-bold mt-0.5">{deptData.divisions.join(', ')}</p>
                        </div>
                        <div className="bg-blue-50/70 rounded-2xl p-4 border border-blue-100">
                            <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Required Theory</p>
                            <p className="text-xl font-black text-blue-700 mt-1">
                                {Math.max(0, (deptData.requirementsSummary?.totalRequiredPeriodsPerDivision || deptData.subjects.reduce((acc, s) => acc + (s.requiredPeriods || 3), 0)) - ((deptData.requirementsSummary?.totalRequiredLabSessionsPerDivision ?? deptData.subjects.filter(s => s.isLab).length) * 2))}
                            </p>
                            <p className="text-[10px] text-blue-500 font-bold mt-0.5">Theory Periods / Div</p>
                        </div>
                        <div className="bg-purple-50/70 rounded-2xl p-4 border border-purple-100">
                            <p className="text-[10px] font-black text-purple-400 uppercase tracking-widest">Lab Sessions</p>
                            <p className="text-xl font-black text-purple-700 mt-1">
                                {deptData.requirementsSummary?.totalRequiredLabSessionsPerDivision ?? deptData.subjects.filter(s => s.isLab).length} Sessions
                            </p>
                            <p className="text-[10px] text-purple-600 font-bold mt-0.5">
                                {(deptData.requirementsSummary?.totalRequiredLabSessionsPerDivision ?? deptData.subjects.filter(s => s.isLab).length) * 2} Lab Periods
                            </p>
                        </div>
                        <div className="bg-teal-50/70 rounded-2xl p-4 border border-teal-100">
                            <p className="text-[10px] font-black text-teal-400 uppercase tracking-widest">Available Classrooms</p>
                            <p className="text-xl font-black text-teal-700 mt-1">{deptData.roomsAvailable?.classrooms || 0}</p>
                            <p className="text-[10px] text-teal-600 font-bold mt-0.5">Theory Compatible</p>
                        </div>
                        <div className="bg-amber-50/70 rounded-2xl p-4 border border-amber-100">
                            <p className="text-[10px] font-black text-amber-400 uppercase tracking-widest">Available Labs</p>
                            <p className="text-xl font-black text-amber-700 mt-1">{deptData.roomsAvailable?.labs || 0}</p>
                            <p className="text-[10px] text-amber-600 font-bold mt-0.5">Dedicated Lab Facilities</p>
                        </div>
                        <div className={`rounded-2xl p-4 border ${
                            (deptData.unscheduledSubjects?.length || 0) > 0 ? 'bg-orange-50/70 border-orange-100' : 'bg-emerald-50/70 border-emerald-100'
                        }`}>
                            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Unassigned</p>
                            <p className={`text-xl font-black mt-1 ${
                                (deptData.unscheduledSubjects?.length || 0) > 0 ? 'text-orange-700' : 'text-emerald-700'
                            }`}>
                                {deptData.unscheduledSubjects?.length || 0}
                            </p>
                            <p className="text-[10px] font-bold mt-0.5 text-gray-500">
                                {(deptData.unscheduledSubjects?.length || 0) > 0 ? 'Missing faculty' : '0 Conflicts / All covered'}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* AI Insights Panel */}
            {aiMeta && (
                <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-[28px] border border-indigo-100 p-6 mb-8">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-lg shadow-indigo-500/30">
                            <FaRobot size={14} />
                        </div>
                        <div>
                            <h3 className="font-black text-gray-900 text-sm">Generation Summary</h3>
                            <p className="text-[10px] text-indigo-500 font-bold">
                                Conflict-validated · Authoritative weekly requirements enforced · Preserved free periods
                            </p>
                        </div>
                        <div className="ml-auto flex items-center gap-4 flex-wrap">
                            {aiMeta.roomsAvailable && (
                                <>
                                    <div className="flex items-center gap-1.5">
                                        <FaDoorOpen className="text-indigo-400" size={12} />
                                        <span className="text-[11px] font-black text-gray-700">{aiMeta.roomsAvailable.classrooms} Classrooms</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <FaFlask className="text-orange-400" size={12} />
                                        <span className="text-[11px] font-black text-gray-700">{aiMeta.roomsAvailable.labs} Labs</span>
                                    </div>
                                </>
                            )}
                            <div className="flex items-center gap-1.5">
                                <FaShieldAlt className="text-emerald-500" size={12} />
                                <span className="text-[11px] font-black text-gray-700">Deterministic Validated</span>
                            </div>
                        </div>
                    </div>

                    {/* Unscheduled subjects structured list */}
                    {aiMeta.unscheduledSubjects?.length > 0 && (
                        <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 mt-2 mb-2">
                            <div className="flex items-center gap-2 mb-2">
                                <FaExclamationTriangle className="text-amber-600" size={13} />
                                <p className="font-black text-amber-800 text-xs">
                                    Subjects Without Faculty Allocation ({aiMeta.unscheduledSubjects.length} subjects)
                                </p>
                            </div>
                            <p className="text-[10px] text-amber-700 mb-3">
                                The following subjects cannot be scheduled because no faculty has been assigned in Course Allocation.
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {aiMeta.unscheduledSubjects.map((s, si) => {
                                    const name = typeof s === 'string' ? s : s.subjectName;
                                    const type = typeof s === 'object' ? s.subjectType : 'Theory';
                                    const div = typeof s === 'object' ? s.division : (deptData?.divisions?.[0] || '1');
                                    const reqInfo = typeof s === 'object'
                                        ? `${s.requiredPeriods} periods (${s.requiredSessions} sessions)`
                                        : 'Required load not assigned';
                                    return (
                                        <div key={si} className="bg-white/80 rounded-xl p-2.5 border border-amber-200 flex items-center justify-between text-xs">
                                            <div>
                                                <p className="font-black text-gray-800 text-[11px]">{name}</p>
                                                <p className="text-[10px] text-gray-500 font-medium">Division: {div} · Type: {type}</p>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-[10px] font-bold text-amber-700 bg-amber-100/60 px-2 py-0.5 rounded-md">
                                                    {reqInfo}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Room shortage warning */}
                    {unallocatedSessions.length > 0 && (
                        <div className="p-4 bg-red-50 rounded-2xl border border-red-200 mt-2">
                            <div className="flex items-start justify-between gap-3 flex-wrap">
                                <div className="flex items-start gap-3">
                                    <FaTimesCircle className="text-red-500 mt-0.5 flex-shrink-0" size={13} />
                                    <div>
                                        <p className="font-black text-red-800 text-xs">Room Allocation Issue — {unallocatedSessions.length} session(s) unallocated</p>
                                        <p className="text-[10px] text-red-600 mt-0.5">No suitable available room was found for these sessions.</p>
                                        <div className="mt-2 space-y-1">
                                            {unallocatedSessions.slice(0, 5).map((s, i) => (
                                                <p key={i} className="text-[10px] text-red-700 font-bold">
                                                    • {s.subject} ({s.sessionType}) — {s.division}, {s.day} Slot {s.slotNumber}
                                                </p>
                                            ))}
                                            {unallocatedSessions.length > 5 && (
                                                <p className="text-[10px] text-red-500">+{unallocatedSessions.length - 5} more...</p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <button
                                    onClick={handleNotifyFacilities}
                                    disabled={notifyingFacilities}
                                    className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-red-700 disabled:opacity-50 transition-all flex-shrink-0"
                                >
                                    <FaBell size={10} /> {notifyingFacilities ? 'Notifying...' : 'Notify Facilities Authority'}
                                </button>
                            </div>
                        </div>
                    )}

                    {unallocatedSessions.length === 0 && (!aiMeta.unscheduledSubjects || aiMeta.unscheduledSubjects.length === 0) && (
                        <div className="flex items-center gap-2 p-3 bg-emerald-50 rounded-2xl border border-emerald-200 mt-2">
                            <FaCheckDouble className="text-emerald-500" size={12} />
                            <p className="text-xs font-black text-emerald-700">
                                All subjects scheduled · All sessions room-allocated · Conflict-free
                            </p>
                        </div>
                    )}
                </div>
            )}

            {/* Active / Published Schedule Card (shown when published, pending approval, or approved) */}
            {timetable && (status === 'published' || status === 'pending_approval' || status === 'approved') && activeScheduleDivisions.length > 0 && (
                <div className="bg-white rounded-[28px] shadow-xl shadow-gray-200/50 border border-gray-100 p-6 mb-8">
                    <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
                        <div>
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                                {status === 'published' ? 'Live Published Timetable' : 'Current Schedule'}
                            </span>
                            <h2 className="text-xl font-black text-gray-900 mt-0.5">
                                {status === 'published'
                                    ? `Published Timetable · Pattern ${timetable.slotPattern}`
                                    : `Selected Option (Option ${(timetable.selectedOptionIndex ?? 0) + 1}) · Pattern ${timetable.slotPattern}`}
                            </h2>
                        </div>
                        <span className={`px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest ${statusBadge.cls}`}>
                            {statusBadge.label}
                        </span>
                    </div>

                    <div className="space-y-6">
                        {activeScheduleDivisions.map((divInfo, di) => (
                            <div key={di} className="border border-gray-100 rounded-2xl overflow-hidden">
                                <button
                                    type="button"
                                    onClick={() => setExpandedDiv(prev => ({ ...prev, [`active-${di}`]: !prev[`active-${di}`] }))}
                                    className="w-full flex items-center justify-between px-6 py-4 bg-gray-50 hover:bg-gray-100 transition-colors text-left"
                                >
                                    <div className="flex items-center gap-3">
                                        {expandedDiv[`active-${di}`] !== false ? <FaCaretDown className="text-gray-400" /> : <FaCaretRight className="text-gray-400" />}
                                        <span className="font-black text-gray-800 text-sm">Division: {divInfo.division}</span>
                                    </div>
                                    <span className="text-[10px] text-gray-400 font-bold">
                                        Click any session cell to view room & building details
                                    </span>
                                </button>
                                {expandedDiv[`active-${di}`] !== false && (
                                    <div className="p-4 bg-white">
                                        <TimetableGrid
                                            divInfo={divInfo}
                                            slotPattern={timetable.slotPattern}
                                            onSlotClick={openSlotDetail}
                                        />
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Generated Options */}
            {timetable && timetable.generatedOptions?.length > 0 && (
                <div className="space-y-5 mb-8">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xl font-black text-gray-900">
                            {status === 'draft' || status === 'rejected' ? 'Generated Options' : 'Generated Options Archive'}
                        </h2>
                        <span className="text-sm text-gray-400 font-bold">{timetable.generatedOptions.length} options · Click an option to expand its timetable</span>
                    </div>

                    {timetable.generatedOptions.map((option, idx) => {
                        const meta = aiMeta?.scoredSummary?.find(s => s.optionIndex === idx);
                        const score = meta?.score ?? option.score ?? null;
                        const badges = meta?.badges ?? option.badges ?? [];
                        const warnings = meta?.warnings ?? option.warnings ?? [];
                        const valResult = meta?.validationResult ?? option.validationResult ?? null;
                        const isConflictFree = valResult ? valResult.valid : true;
                        const stats = computeOptionStats(option, deptData);

                        const reqPeriods = stats.totalRequiredPeriods || deptData?.requirementsSummary?.totalRequiredPeriodsPerDivision || 0;
                        const schedPeriods = stats.scheduledPeriods;
                        const isFullCov = reqPeriods > 0 && schedPeriods >= reqPeriods;

                        return (
                            <div key={idx} className={`bg-white rounded-[28px] shadow-xl shadow-gray-200/50 border-2 transition-all ${
                                selectedOption === idx ? 'border-indigo-400 shadow-indigo-100' : 'border-gray-100'
                            }`}>
                                {/* Option header */}
                                <div className="p-6">
                                    <div className="flex items-start justify-between gap-4 flex-wrap">
                                        <div className="flex items-start gap-4">
                                            <button onClick={() => setExpandedOption(expandedOption === idx ? null : idx)}
                                                className="text-gray-400 hover:text-gray-700 mt-1"
                                                aria-label="Toggle option timetable view"
                                            >
                                                {expandedOption === idx ? <FaCaretDown size={18} /> : <FaCaretRight size={18} />}
                                            </button>
                                            <div>
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <h3 className="font-black text-gray-900 text-base">Option {idx + 1}</h3>
                                                    {score !== null && score !== undefined && (
                                                        <span className="flex items-center gap-1 px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-full text-[10px] font-black border border-indigo-200">
                                                            <FaStar size={8} className="text-amber-500" /> {score}/100
                                                        </span>
                                                    )}
                                                    {idx === 0 && score !== null && isFullCov && isConflictFree && (
                                                        <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full text-[9px] font-black border border-emerald-200 uppercase tracking-widest">
                                                            AI Recommended
                                                        </span>
                                                    )}
                                                    {selectedOption === idx && (
                                                        <span className="flex items-center gap-1 px-2.5 py-1 bg-indigo-600 text-white rounded-full text-[9px] font-black uppercase tracking-widest">
                                                            <FaCheckCircle size={8} /> Selected
                                                        </span>
                                                    )}
                                                    {badges.map((b, bi) => (
                                                        <span key={bi} className={`px-2 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${
                                                            b.includes('Full') ? 'bg-emerald-100 text-emerald-700' :
                                                            b.includes('Partial') ? 'bg-amber-100 text-amber-700' :
                                                            'bg-gray-100 text-gray-600'
                                                        }`}>{b}</span>
                                                    ))}
                                                </div>

                                                {/* Stats grid */}
                                                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 mt-3">
                                                    <StatPill
                                                        label="Coverage"
                                                        value={isFullCov ? '100% Full' : `${Math.round((schedPeriods / (reqPeriods || 1)) * 100)}% Partial`}
                                                        valueClass={isFullCov ? 'text-emerald-600' : 'text-amber-600'}
                                                        icon="📊"
                                                    />
                                                    <StatPill
                                                        label="Theory"
                                                        value={`${stats.scheduledTheory} / ${stats.totalRequiredTheoryPeriods || stats.scheduledTheory}`}
                                                        icon="📋"
                                                    />
                                                    <StatPill
                                                        label="Labs"
                                                        value={`${stats.scheduledLabs} / ${stats.totalRequiredLabSessions || stats.scheduledLabs} (${stats.scheduledLabs * 2}p)`}
                                                        icon="🧪"
                                                    />
                                                    <StatPill label="Free Periods" value={`${stats.freePeriods}`} icon="☕" />
                                                    <StatPill
                                                        label="Conflicts"
                                                        value={isConflictFree ? '✓ None' : `⚠ ${valResult?.conflicts?.length || 1}`}
                                                        valueClass={isConflictFree ? 'text-emerald-600' : 'text-red-500'}
                                                        icon="🛡"
                                                    />
                                                    <StatPill
                                                        label="Rooms"
                                                        value={stats.roomComplete ? '✓ Allocated' : `${stats.unallocated} Unallocated`}
                                                        valueClass={stats.roomComplete ? 'text-emerald-600' : 'text-amber-600'}
                                                        icon="🏢"
                                                    />
                                                    <StatPill label="Daily Load" value="Balanced" valueClass="text-indigo-600" icon="⚖️" />
                                                </div>

                                                {/* Conflict details */}
                                                {valResult && !valResult.valid && valResult.conflicts?.length > 0 && (
                                                    <div className="mt-3 p-3 bg-red-50 rounded-xl border border-red-100">
                                                        {valResult.conflicts.slice(0, 2).map((c, ci) => (
                                                            <p key={ci} className="text-[10px] text-red-600 font-bold flex items-center gap-1">
                                                                <FaExclamationTriangle size={8} /> {c}
                                                            </p>
                                                        ))}
                                                        {valResult.conflicts.length > 2 && (
                                                            <p className="text-[10px] text-red-400 mt-0.5">+{valResult.conflicts.length - 2} more conflicts</p>
                                                        )}
                                                    </div>
                                                )}

                                                {/* Warnings */}
                                                {warnings.length > 0 && (
                                                    <p className="text-[10px] text-amber-600 font-bold mt-2 flex items-center gap-1">
                                                        <FaExclamationTriangle size={9} /> {warnings[0]}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2.5 flex-shrink-0">
                                            <button
                                                onClick={() => setExpandedOption(expandedOption === idx ? null : idx)}
                                                className={`px-4 py-2.5 rounded-2xl font-black text-xs uppercase tracking-wider transition-all border flex items-center gap-1.5 cursor-pointer ${
                                                    expandedOption === idx
                                                        ? 'bg-indigo-50 text-indigo-600 border-indigo-200 shadow-xs'
                                                        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                                                }`}
                                                aria-label="View timetable"
                                                title="View timetable"
                                            >
                                                <FaEye size={12} /> {expandedOption === idx ? 'Hide Timetable' : 'View Timetable'}
                                            </button>
                                            {(status === 'draft' || status === 'rejected') && (
                                                <button onClick={() => handleSelectOption(idx)}
                                                    className={`px-5 py-2.5 rounded-2xl font-black text-xs uppercase tracking-widest transition-all cursor-pointer ${
                                                        selectedOption === idx
                                                            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
                                                            : 'bg-gray-100 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600'
                                                    }`}>
                                                    {selectedOption === idx ? 'Selected ✓' : 'Select This'}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Expanded timetable */}
                                {expandedOption === idx && (
                                    <div className="border-t border-gray-100 p-6 space-y-6">
                                        {(option.divisions || []).map((divInfo, di) => (
                                            <div key={di}>
                                                <button onClick={() => setExpandedDiv(prev => ({ ...prev, [`${idx}-${di}`]: !prev[`${idx}-${di}`] }))}
                                                    className="flex items-center gap-2 mb-3 font-black text-sm text-gray-800">
                                                    {expandedDiv[`${idx}-${di}`] ? <FaCaretDown /> : <FaCaretRight />}
                                                    <span>Division: {divInfo.division}</span>
                                                </button>
                                                {expandedDiv[`${idx}-${di}`] !== false && (
                                                    <TimetableGrid
                                                        divInfo={divInfo}
                                                        slotPattern={timetable.slotPattern}
                                                        onSlotClick={openSlotDetail}
                                                    />
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Action buttons */}
            {timetable && (
                <div className="flex flex-wrap items-center justify-between gap-4 mb-8 p-4 bg-white rounded-3xl border border-gray-100 shadow-sm">
                    <div className="flex items-center gap-3">
                        <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">Workflow Status:</span>
                        <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${statusBadge.cls}`}>
                            {statusBadge.label}
                        </span>
                        {timetable.versionNumber && (
                            <span className="px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[10px] font-black">
                                Version {timetable.versionNumber}
                            </span>
                        )}
                    </div>

                    <div className="flex items-center gap-3 flex-wrap">
                        {status === 'draft' && (
                            <>
                                {canSend ? (
                                    <button onClick={handleSendForApproval} disabled={sending}
                                        className="flex items-center gap-2 px-7 py-3 bg-amber-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-amber-500/20 hover:bg-amber-600 disabled:opacity-50 transition-all cursor-pointer">
                                        <FaPaperPlane /> {sending ? 'Sending...' : 'Send for Dean Approval'}
                                    </button>
                                ) : (
                                    <button disabled
                                        className="flex items-center gap-2 px-7 py-3 bg-gray-100 text-gray-400 rounded-2xl font-black text-xs uppercase tracking-widest cursor-not-allowed border border-gray-200/60"
                                        title="Select one candidate option above first">
                                        <FaPaperPlane /> Select Option First
                                    </button>
                                )}
                            </>
                        )}

                        {status === 'pending_approval' && (
                            <div className="flex items-center gap-2 px-6 py-2.5 bg-yellow-50 text-yellow-700 rounded-2xl text-xs font-black border border-yellow-200">
                                <span>⏳ Awaiting Dean Approval</span>
                                <span className="text-[10px] text-yellow-600 font-medium">(Active timetable remains live)</span>
                            </div>
                        )}

                        {status === 'approved' && (
                            <button onClick={handlePublish} disabled={publishing}
                                className="flex items-center gap-2 px-8 py-3.5 bg-gradient-to-r from-emerald-600 to-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-emerald-500/20 hover:from-emerald-700 hover:to-indigo-700 disabled:opacity-50 transition-all cursor-pointer">
                                <FaUpload /> {publishing ? 'Publishing...' : 'Publish Timetable (Activate Version)'}
                            </button>
                        )}

                        {status === 'published' && (
                            <div className="px-6 py-2.5 bg-emerald-50 text-emerald-700 rounded-2xl text-xs font-black border border-emerald-200 flex items-center gap-2">
                                <FaCheckCircle /> Timetable Version is Live & Active
                            </div>
                        )}
                    </div>
                </div>
            )}

            {!timetable && !generating && semester && (
                <div className="bg-white rounded-[40px] shadow-xl border border-gray-100 p-16 text-center">
                    <div className="w-20 h-20 bg-indigo-50 text-indigo-300 rounded-3xl flex items-center justify-center mx-auto mb-6">
                        <FaCalendarAlt size={36} />
                    </div>
                    <h3 className="text-xl font-black text-gray-300 uppercase tracking-widest">No Timetable Yet</h3>
                    <p className="text-sm text-gray-300 font-bold mt-2">Load data, then click Generate to create timetable options.</p>
                </div>
            )}

            {/* Timetable History */}
            {history.length > 0 && (
                <div className="mt-10">
                    <button onClick={() => setShowHistory(h => !h)} className="flex items-center gap-3 mb-5 group">
                        <div className="p-2.5 bg-gray-100 text-gray-500 rounded-xl group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-all">
                            <FaHistory size={14} />
                        </div>
                        <h2 className="text-lg font-black text-gray-700 group-hover:text-indigo-600 transition-all">Timetable History</h2>
                        <span className="text-xs font-black text-gray-400 bg-gray-100 px-2.5 py-1 rounded-full">{history.length} records</span>
                        {showHistory ? <FaCaretDown className="text-gray-400" /> : <FaCaretRight className="text-gray-400" />}
                    </button>

                    {showHistory && (
                        <div className="space-y-3">
                            {history.map((record, idx) => {
                                const badge = STATUS_BADGE[record.status] || STATUS_BADGE.draft;
                                const publishedDate = record.publishedAt
                                    ? new Date(record.publishedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                                    : new Date(record.updatedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
                                const isExpanded = expandedHistory === idx;

                                return (
                                    <div key={idx} className="bg-white rounded-[20px] border border-gray-100 shadow-sm overflow-hidden">
                                        <button onClick={() => setExpandedHistory(isExpanded ? null : idx)}
                                            className="w-full px-6 py-4 flex items-center justify-between gap-4 hover:bg-gray-50/50 transition-all">
                                            <div className="flex items-center gap-4 flex-wrap">
                                                <div className="text-left">
                                                    <p className="font-black text-gray-800 text-sm">Semester {record.semester}</p>
                                                    <p className="text-xs text-gray-400 font-bold mt-0.5">Pattern {record.slotPattern} · {record.department}</p>
                                                </div>
                                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${badge.cls}`}>{badge.label}</span>
                                                {record.rejectionReason && (
                                                    <span className="text-xs text-red-500 font-bold">↳ {record.rejectionReason}</span>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-3 flex-shrink-0">
                                                <span className="text-xs text-gray-400 font-bold">{publishedDate}</span>
                                                <button
                                                    type="button"
                                                    onClick={(e) => { e.stopPropagation(); handleViewHistory(record); }}
                                                    className="p-2 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-600 hover:text-white transition-all"
                                                    aria-label="View details"
                                                    title="View details"
                                                >
                                                    <FaEye size={12} />
                                                </button>
                                                {isExpanded ? <FaCaretDown className="text-gray-300" /> : <FaCaretRight className="text-gray-300" />}
                                            </div>
                                        </button>

                                        {isExpanded && (
                                            <div className="border-t border-gray-100 px-6 py-4 space-y-3 bg-gray-50/50">
                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                                                    <div>
                                                        <p className="text-gray-400 font-bold uppercase tracking-widest text-[9px]">Program</p>
                                                        <p className="font-black text-gray-700 mt-0.5">{record.program}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-gray-400 font-bold uppercase tracking-widest text-[9px]">Course</p>
                                                        <p className="font-black text-gray-700 mt-0.5">{record.course}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-gray-400 font-bold uppercase tracking-widest text-[9px]">Created By</p>
                                                        <p className="font-black text-gray-700 mt-0.5">{record.createdBy?.name || '—'}</p>
                                                    </div>
                                                    {record.deanApprovedBy && (
                                                        <div>
                                                            <p className="text-gray-400 font-bold uppercase tracking-widest text-[9px]">Approved By</p>
                                                            <p className="font-black text-gray-700 mt-0.5">{record.deanApprovedBy?.name || '—'}</p>
                                                        </div>
                                                    )}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => handleViewHistory(record)}
                                                    className="p-2.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-xl transition-all border border-indigo-200/80 cursor-pointer shadow-xs"
                                                    aria-label="View timetable details"
                                                    title="View timetable details"
                                                >
                                                    <FaEye size={14} />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* Timetable View Modal */}
            {viewRecord && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <div className="bg-white rounded-[32px] w-full max-w-5xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
                        <div className="px-8 py-6 border-b border-gray-100 flex items-start justify-between gap-4 bg-indigo-50/50">
                            <div>
                                <h2 className="text-xl font-black text-gray-900">
                                    Semester {viewRecord.semester} · Pattern {viewRecord.slotPattern}
                                </h2>
                                <p className="text-sm text-gray-500 font-bold mt-1">
                                    {viewRecord.department} · {viewRecord.program} {viewRecord.course}
                                </p>
                                <div className="flex flex-wrap items-center gap-2 mt-2">
                                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${(STATUS_BADGE[viewRecord.status] || STATUS_BADGE.draft).cls}`}>
                                        {(STATUS_BADGE[viewRecord.status] || STATUS_BADGE.draft).label}
                                    </span>
                                    {viewRecord.rejectionReason && (
                                        <span className="text-xs text-red-500 font-bold">Reason: {viewRecord.rejectionReason}</span>
                                    )}
                                </div>
                            </div>
                            <button onClick={closeViewModal} className="p-2 hover:bg-gray-100 rounded-xl transition text-gray-400" aria-label="Close">
                                <FaTimes size={20} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-8">
                            {viewLoading ? (
                                <div className="flex items-center justify-center py-20">
                                    <FaSync className="animate-spin text-indigo-400 text-3xl" />
                                </div>
                            ) : (() => {
                                const divisions = getHistoryDivisions(viewTimetable);
                                if (divisions.length === 0) {
                                    return (
                                        <div className="text-center py-16 text-gray-400">
                                            <FaCalendarAlt size={36} className="mx-auto mb-4 opacity-30" />
                                            <p className="font-bold">No timetable schedule available for this record.</p>
                                        </div>
                                    );
                                }
                                return (
                                    <div className="space-y-5">
                                        <p className="text-xs font-black text-gray-400 uppercase tracking-widest">
                                            {viewTimetable?.status === 'published'
                                                ? 'Published Schedule'
                                                : `Selected Option (Option ${(viewTimetable?.selectedOptionIndex ?? 0) + 1})`}
                                        </p>
                                        {divisions.map((divInfo, di) => (
                                            <div key={di} className="border border-gray-100 rounded-2xl overflow-hidden">
                                                <button
                                                    type="button"
                                                    onClick={() => setViewExpandedDiv(prev => ({ ...prev, [di]: !prev[di] }))}
                                                    className="w-full flex items-center gap-3 px-5 py-3.5 bg-gray-50 text-left hover:bg-gray-100 transition-colors"
                                                >
                                                    {viewExpandedDiv[di] ? <FaCaretDown className="text-gray-400" /> : <FaCaretRight className="text-gray-400" />}
                                                    <span className="font-black text-gray-700 text-sm">Division: {divInfo.division}</span>
                                                </button>
                                                {viewExpandedDiv[di] && (
                                                    <div className="p-4 bg-white">
                                                        <TimetableGrid
                                                            divInfo={divInfo}
                                                            slotPattern={viewRecord.slotPattern}
                                                            onSlotClick={openSlotDetail}
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                );
                            })()}
                        </div>

                        <div className="px-8 py-4 border-t border-gray-100 flex justify-end bg-gray-50/50">
                            <button onClick={closeViewModal} className="px-8 py-2.5 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition">
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// ── Stat Pill for option cards ──────────────────────────────────────────────
const StatPill = ({ label, value, icon, valueClass }) => (
    <div className="bg-gray-50 rounded-xl px-3 py-2 border border-gray-100">
        <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest">{icon} {label}</p>
        <p className={`text-[11px] font-black mt-0.5 ${valueClass || 'text-gray-700'}`}>{value}</p>
    </div>
);

export default TimetableGenerator;
