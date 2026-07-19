import { useState, useEffect } from 'react';
import { FaRandom, FaCheckCircle, FaPaperPlane, FaUpload, FaCalendarAlt, FaClock, FaSync, FaFlask, FaCaretDown, FaCaretRight, FaExclamationTriangle, FaHistory, FaEdit, FaEye, FaTimes } from 'react-icons/fa';
import axios from 'axios';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';

const API = 'http://localhost:5001/api/timetable';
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

const SlotCell = ({ slot }) => {
    if (!slot || slot.isEmpty) return <div className="text-[10px] text-gray-300 text-center py-4">—</div>;
    return (
        <div className={`text-center px-2 py-3 rounded-2xl flex flex-col items-center justify-center min-h-[80px] transition-all shadow-sm ${slot.isLab ? 'bg-orange-50 border border-orange-200' : 'bg-blue-50 border border-blue-100'}`}>
            {slot.isLab && (
                <span className="text-[8px] font-black text-orange-500 uppercase tracking-widest flex items-center justify-center gap-1 mb-1.5">
                    <FaFlask size={7} /> Lab Session
                </span>
            )}
            <p className="text-[11px] font-black text-gray-900 leading-tight">
                {slot.subject?.split(' (cont')[0]}
            </p>
            <div className="w-4 h-[1px] bg-gray-300 my-1.5 opacity-50"></div>
            <p className="text-[10px] text-gray-500 font-bold leading-tight">
                {slot.teachingStaffName}
            </p>
        </div>
    );
};

const TimetableGrid = ({ divInfo, slotPattern }) => {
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
                                    <SlotCell slot={slot} />
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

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
    // Track status of whichever pattern is NOT currently selected (for the dual badge)
    const [otherPatternStatus, setOtherPatternStatus] = useState(null);

    // Helper: fetch timetable for a given pattern and return it
    const fetchTimetableForPattern = (pat) =>
        axios.get(`${API}/my`, { params: { department: user?.department, semester, program, course, slotPattern: pat }, ...auth })
            .then(r => r.data)
            .catch(() => null);

    // Load history whenever department/program/course is available
    useEffect(() => {
        if (!user?.department || !program || !course) return;
        axios.get(`${API}/hod-history`, { params: { department: user.department, program, course }, ...auth })
            .then(r => setHistory(r.data)).catch(() => setHistory([]));
    }, [program, course, user?.department]);

    // Load timetable + sibling-pattern status whenever semester OR pattern changes
    useEffect(() => {
        if (!user?.department || !semester || !program || !course) return;
        setTimetable(null);
        setSelectedOption(null);
        const otherPat = slotPattern === 'A' ? 'B' : 'A';

        Promise.all([
            fetchTimetableForPattern(slotPattern),
            fetchTimetableForPattern(otherPat),
        ]).then(([current, other]) => {
            if (current) {
                setTimetable(current);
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

    const handleGenerate = async () => {
        if (!semester) { toast.error('Select a semester'); return; }
        setGenerating(true);
        try {
            const res = await axios.post(`${API}/generate`, {
                program, course, department: user.department, semester: parseInt(semester), slotPattern
            }, auth);
            setTimetable(res.data);
            setSelectedOption(null);
            setExpandedOption(0);
            toast.success(`Generated ${res.data.generatedOptions.length} timetable options!`);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Generation failed');
        }
        setGenerating(false);
    };

    const handleSelectOption = async (idx) => {
        try {
            await axios.patch(`${API}/select-option`, { program, course, department: user.department, semester: parseInt(semester), optionIndex: idx, slotPattern }, auth);
            setSelectedOption(idx);
            toast.success(`Option ${idx + 1} selected`);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to select option');
        }
    };

    const handleSendForApproval = async () => {
        if (selectedOption === null) { toast.error('Please select an option first'); return; }
        setSending(true);
        try {
            const res = await axios.patch(`${API}/send-for-approval`, { program, course, department: user.department, semester: parseInt(semester), slotPattern }, auth);
            setTimetable(res.data.timetable);
            toast.success('Sent for Dean approval!');
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to send');
        }
        setSending(false);
    };

    const handlePublish = async () => {
        setPublishing(true);
        try {
            const res = await axios.patch(`${API}/publish`, { program, course, department: user.department, semester: parseInt(semester), slotPattern }, auth);
            setTimetable(res.data.timetable);
            toast.success('Timetable published!');
        } catch (e) {
            toast.error(e.response?.data?.message || 'Publish failed');
        }
        setPublishing(false);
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
                    slotPattern: record.slotPattern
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

    const closeViewModal = () => {
        setViewRecord(null);
        setViewTimetable(null);
        setViewExpandedDiv({});
    };

    const getHistoryDivisions = (tt) => {
        if (!tt) return [];
        if (tt.status === 'published' && tt.publishedSchedule?.length > 0) {
            return tt.publishedSchedule;
        }
        if (tt.selectedOptionIndex !== null && tt.selectedOptionIndex !== undefined && tt.generatedOptions?.[tt.selectedOptionIndex]) {
            return tt.generatedOptions[tt.selectedOptionIndex].divisions || [];
        }
        return [];
    };

    const status = timetable?.status;
    const statusBadge = STATUS_BADGE[status] || STATUS_BADGE.draft;
    const canSend = status === 'draft' && selectedOption !== null;
    const canPublish = status === 'approved';

    return (
        <div className="max-w-full py-10 px-4">
            {/* Header */}
            <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
                <h1 className="text-3xl font-black text-gray-900 flex items-center gap-4">
                    <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-500/30"><FaCalendarAlt size={24} /></div>
                    Timetable Management
                </h1>
                {/* Dual pattern status badges */}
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
                        <p className="text-sm font-bold text-red-600">
                            Select a different option from the Generated Options below and re-submit for Dean approval.
                        </p>
                    </div>
                </div>
            )}

            {/* Config Card */}
            <div className="bg-white rounded-[28px] shadow-xl shadow-gray-200/50 border border-gray-100 p-8 mb-8">
                <h2 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-6">Configuration</h2>
                <div className="space-y-6">
                    {/* Row 1: Primary Info */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        <div>
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Program</label>
                            <input value={program} disabled className="w-full px-4 py-3.5 bg-gray-50 rounded-2xl font-bold text-gray-500 text-sm cursor-not-allowed border border-gray-100" />
                        </div>
                        <div>
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Course</label>
                            <input value={course} disabled className="w-full px-4 py-3.5 bg-gray-50 rounded-2xl font-bold text-gray-500 text-sm cursor-not-allowed border border-gray-100" />
                        </div>
                        <div>
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Department</label>
                            <input value={user?.department || ''} disabled className="w-full px-4 py-3.5 bg-gray-50 rounded-2xl font-bold text-gray-500 text-sm cursor-not-allowed border border-gray-100" />
                        </div>
                        <div>
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Semester *</label>
                            <select value={semester} onChange={e => { setSemester(e.target.value); setTimetable(null); setDeptData(null); }}
                                className="w-full px-4 py-3.5 bg-white border border-gray-200 rounded-2xl font-bold text-gray-700 text-sm outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all appearance-none cursor-pointer">
                                <option value="">Select Semester</option>
                                {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>Semester {s}</option>)}
                            </select>
                        </div>
                    </div>

                    {/* Row 2: Pattern & Actions */}
                    <div className="flex flex-wrap items-end gap-6 pt-2">
                        <div className="flex-1 min-w-[240px]">
                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Slot Pattern</label>
                            <div className="flex p-1 bg-gray-50 rounded-2xl border border-gray-100">
                                {['A', 'B'].map(p => (
                                    <button key={p} onClick={() => { setSlotPattern(p); setTimetable(null); setDeptData(null); }}
                                        className={`flex-1 py-3 rounded-xl text-sm font-black transition-all ${slotPattern === p ? 'bg-white text-indigo-600 shadow-sm border border-gray-100' : 'text-gray-400 hover:text-gray-600'}`}>
                                        Pattern {p}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="flex gap-4">
                            <button onClick={loadDeptData} disabled={loadingData || !semester}
                                className="px-8 py-4 bg-gray-900 text-white rounded-2xl font-black text-xs uppercase tracking-[0.15em] hover:bg-black disabled:opacity-40 transition-all flex items-center gap-3 shadow-xl shadow-gray-900/10">
                                {loadingData ? <FaSync className="animate-spin" /> : <FaClock className="text-gray-400" />} Load Data
                            </button>
                            <button onClick={handleGenerate} disabled={generating || !semester}
                                className="px-10 py-4 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white rounded-2xl font-black text-xs uppercase tracking-[0.15em] shadow-xl shadow-indigo-500/30 hover:shadow-indigo-500/40 disabled:opacity-40 transition-all flex items-center gap-3">
                                {generating ? <FaSync className="animate-spin" /> : <FaRandom className="text-indigo-200" />} Generate Timetable
                            </button>
                        </div>
                    </div>
                </div>

                {/* Slot timings legend */}
                <div className="mt-6 pt-5 border-t border-gray-100">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Pattern {slotPattern} Timings</p>
                    <div className="flex flex-wrap gap-2">
                        {SLOT_PATTERNS[slotPattern].map((s, i) => (
                            <span key={i} className="px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-xl text-[10px] font-black border border-indigo-100">
                                {s.label}: {s.time}
                            </span>
                        ))}
                    </div>
                </div>
            </div>

            {/* Dept data summary */}
            {deptData && (
                <div className="bg-white rounded-[28px] shadow-xl shadow-gray-200/50 border border-gray-100 p-6 mb-8">
                    <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4">Loaded Data Summary</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-indigo-50 rounded-2xl p-4 border border-indigo-100">
                            <p className="text-xs font-black text-indigo-400 uppercase tracking-widest">Divisions</p>
                            <p className="text-2xl font-black text-indigo-700 mt-1">{deptData.divisions.length}</p>
                            <p className="text-xs text-indigo-500 mt-1">{deptData.divisions.join(', ')}</p>
                        </div>
                        <div className="bg-emerald-50 rounded-2xl p-4 border border-emerald-100">
                            <p className="text-xs font-black text-emerald-400 uppercase tracking-widest">Subjects</p>
                            <p className="text-2xl font-black text-emerald-700 mt-1">{deptData.subjects.length}</p>
                            <p className="text-xs text-emerald-500 mt-1">{deptData.subjects.filter(s => s.isLab).length} labs included</p>
                        </div>
                        <div className="bg-orange-50 rounded-2xl p-4 border border-orange-100">
                            <p className="text-xs font-black text-orange-400 uppercase tracking-widest">Subjects w/ Faculty</p>
                            <p className="text-2xl font-black text-orange-700 mt-1">
                                {Object.values(deptData.facultyBySubject).filter(f => f.length > 0).length}
                            </p>
                            <p className="text-xs text-orange-500 mt-1">Ready for generation</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Generated Options */}
            {timetable && timetable.generatedOptions?.length > 0 && (status === 'draft' || status === 'rejected') && (
                <div className="space-y-5 mb-8">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xl font-black text-gray-900">Generated Options</h2>
                        <span className="text-sm text-gray-400 font-bold">{timetable.generatedOptions.length} options</span>
                    </div>

                    {timetable.generatedOptions.map((option, idx) => (
                        <div key={idx} className={`bg-white rounded-[28px] shadow-xl shadow-gray-200/50 border-2 transition-all ${selectedOption === idx ? 'border-indigo-400 shadow-indigo-100' : 'border-gray-100'}`}>
                            <div className="p-6 flex items-center justify-between flex-wrap gap-3">
                                <div className="flex items-center gap-4">
                                    <button onClick={() => setExpandedOption(expandedOption === idx ? null : idx)}
                                        className="text-gray-400 hover:text-gray-700">
                                        {expandedOption === idx ? <FaCaretDown size={18} /> : <FaCaretRight size={18} />}
                                    </button>
                                    <div>
                                        <h3 className="font-black text-gray-900">Option {idx + 1}</h3>
                                        <p className="text-xs text-gray-400 font-bold">{option.divisions?.length} divisions</p>
                                    </div>
                                    {selectedOption === idx && (
                                        <span className="flex items-center gap-1.5 px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-[10px] font-black uppercase tracking-widest border border-indigo-200">
                                            <FaCheckCircle size={9} /> Selected
                                        </span>
                                    )}
                                </div>
                                {(status === 'draft' || status === 'rejected') && (
                                    <button onClick={() => handleSelectOption(idx)}
                                        className={`px-6 py-2.5 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
                                            selectedOption === idx
                                                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
                                                : 'bg-gray-100 text-gray-600 hover:bg-indigo-50 hover:text-indigo-600'
                                        }`}>
                                        {selectedOption === idx ? 'Selected' : 'Select This'}
                                    </button>
                                )}
                            </div>

                            {expandedOption === idx && (
                                <div className="border-t border-gray-100 p-6 space-y-6">
                                    {(option.divisions || []).map((divInfo, di) => (
                                        <div key={di}>
                                            <button onClick={() => setExpandedDiv(prev => ({ ...prev, [`${idx}-${di}`]: !prev[`${idx}-${di}`] }))}
                                                className="flex items-center gap-2 mb-3 font-black text-sm text-gray-800">
                                                {expandedDiv[`${idx}-${di}`] ? <FaCaretDown /> : <FaCaretRight />}
                                                Division: {divInfo.division}
                                            </button>
                                            {expandedDiv[`${idx}-${di}`] && (
                                                <div className="bg-gray-50 rounded-2xl p-4">
                                                    <TimetableGrid divInfo={divInfo} slotPattern={timetable.slotPattern} />
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Action buttons */}
            {timetable && (
                <div className="flex flex-wrap items-center justify-end gap-4">
                    {canSend && (
                        <button onClick={handleSendForApproval} disabled={sending}
                            className="flex items-center gap-2 px-8 py-3.5 bg-amber-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-amber-500/20 hover:bg-amber-600 disabled:opacity-50 transition-all">
                            <FaPaperPlane /> {sending ? 'Sending...' : 'Send for Dean Approval'}
                        </button>
                    )}
                    {canPublish && (
                        <button onClick={handlePublish} disabled={publishing}
                            className="flex items-center gap-2 px-8 py-3.5 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-indigo-500/20 hover:from-indigo-700 hover:to-indigo-800 disabled:opacity-50 transition-all">
                            <FaUpload /> {publishing ? 'Publishing...' : 'Publish Timetable'}
                        </button>
                    )}
                    {status === 'pending_approval' && (
                        <div className="px-6 py-3 bg-yellow-50 text-yellow-700 rounded-2xl text-xs font-black border border-yellow-200">
                            ⏳ Awaiting Dean Approval
                        </div>
                    )}
                    {status === 'published' && (
                        <div className="px-6 py-3 bg-green-50 text-green-700 rounded-2xl text-xs font-black border border-green-200 flex items-center gap-2">
                            <FaCheckCircle /> Timetable is Live
                        </div>
                    )}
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

            {/* ── Timetable History ───────────────────────────────────────── */}
            {history.length > 0 && (
                <div className="mt-10">
                    <button
                        onClick={() => setShowHistory(h => !h)}
                        className="flex items-center gap-3 mb-5 group"
                    >
                        <div className="p-2.5 bg-gray-100 text-gray-500 rounded-xl group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-all">
                            <FaHistory size={14} />
                        </div>
                        <h2 className="text-lg font-black text-gray-700 group-hover:text-indigo-600 transition-all">
                            Timetable History
                        </h2>
                        <span className="text-xs font-black text-gray-400 bg-gray-100 px-2.5 py-1 rounded-full">
                            {history.length} records
                        </span>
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
                                    <div key={idx} className="bg-white rounded-[20px] border border-gray-100 shadow-sm shadow-gray-100 overflow-hidden">
                                        <button
                                            onClick={() => setExpandedHistory(isExpanded ? null : idx)}
                                            className="w-full px-6 py-4 flex items-center justify-between gap-4 hover:bg-gray-50/50 transition-all"
                                        >
                                            <div className="flex items-center gap-4 flex-wrap">
                                                <div className="text-left">
                                                    <p className="font-black text-gray-800 text-sm">Semester {record.semester}</p>
                                                    <p className="text-xs text-gray-400 font-bold mt-0.5">
                                                        Pattern {record.slotPattern} · {record.department}
                                                    </p>
                                                </div>
                                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${badge.cls}`}>
                                                    {badge.label}
                                                </span>
                                                {record.rejectionReason && (
                                                    <span className="text-xs text-red-500 font-bold">↳ {record.rejectionReason}</span>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-3 flex-shrink-0">
                                                <span className="text-xs text-gray-400 font-bold">{publishedDate}</span>
                                                <button
                                                    type="button"
                                                    onClick={(e) => { e.stopPropagation(); handleViewHistory(record); }}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-indigo-600 hover:text-white transition-all"
                                                >
                                                    <FaEye size={10} /> View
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
                                                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-700 transition-all"
                                                >
                                                    <FaEye size={12} /> View Timetable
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
                            <button onClick={closeViewModal} className="p-2 hover:bg-gray-100 rounded-xl transition text-gray-400">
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
                                                        <TimetableGrid divInfo={divInfo} slotPattern={viewRecord.slotPattern} />
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                );
                            })()}
                        </div>

                        <div className="px-8 py-4 border-t border-gray-100 flex justify-end bg-gray-50/50">
                            <button
                                onClick={closeViewModal}
                                className="px-8 py-2.5 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition"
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

export default TimetableGenerator;
