import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import { FaGavel, FaCheckCircle, FaTimesCircle, FaCalendarAlt, FaCaretDown, FaCaretRight, FaSync, FaFlask, FaDoorOpen, FaBuilding, FaStar, FaEye, FaShieldAlt } from 'react-icons/fa';
import axios from 'axios';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';

const API = `${API_BASE_URL}/api/timetable`;
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const formatRequestDate = (dateStr) => {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    return {
        date: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
        time: d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    };
};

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

const SlotCell = ({ slot }) => {
    if (!slot || slot.isEmpty) return <td className="px-1 py-2 text-center text-gray-200 text-[10px]">—</td>;
    return (
        <td className="px-1 py-2">
            <div className={`text-center px-2 py-2.5 rounded-2xl flex flex-col items-center justify-center min-h-[88px] transition-all shadow-sm ${
                slot.isLab ? 'bg-orange-50 border border-orange-200' : 'bg-indigo-50 border border-indigo-100'
            }`}>
                {slot.isLab && (
                    <span className="text-[7px] font-black text-orange-500 uppercase tracking-widest flex items-center justify-center gap-1 mb-1">
                        <FaFlask size={6} /> Lab
                    </span>
                )}
                {/* Subject */}
                <p className="text-[10px] font-black text-gray-900 leading-tight">
                    {slot.subject?.split(' (cont')[0]}
                </p>
                {/* Faculty */}
                <p className="text-[9px] text-gray-500 font-bold leading-tight mt-0.5">
                    {slot.teachingStaffName}
                </p>
                {/* Room */}
                {slot.roomName && (
                    <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[8px] font-black mt-1.5 ${
                        slot.isLab ? 'bg-orange-100 text-orange-700' : 'bg-indigo-100 text-indigo-700'
                    }`}>
                        <FaDoorOpen size={6} />{slot.roomName}
                    </span>
                )}
                {/* Building */}
                {slot.buildingName && (
                    <p className="text-[7px] text-gray-400 font-bold leading-tight mt-0.5 flex items-center gap-0.5">
                        <FaBuilding size={5} /> {slot.buildingName}
                    </p>
                )}
            </div>
        </td>
    );
};

const DeanApproval = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const auth = { headers: { Authorization: `Bearer ${token}` } };

    const [pending, setPending] = useState([]);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [selectedTT, setSelectedTT] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');
    const [acting, setActing] = useState(false);
    const [expandedDiv, setExpandedDiv] = useState({});

    const loadData = async () => {
        setLoading(true);
        setHistoryLoading(true);
        try {
            const [pendingRes, historyRes] = await Promise.all([
                axios.get(`${API}/pending-approvals`, auth),
                axios.get(`${API}/approval-history`, auth)
            ]);
            setPending(pendingRes.data);
            setHistory(historyRes.data);
        } catch (e) {
            toast.error('Failed to load data');
        }
        setLoading(false);
        setHistoryLoading(false);
    };

    useEffect(() => { loadData(); }, []);

    const openDetail = async (tt) => {
        setDetailLoading(true);
        setRejectionReason(''); // Reset reason when switching
        try {
            const res = await axios.get(`${API}/dean-view`, { 
                params: { 
                    program: tt.program,
                    course: tt.course,
                    department: tt.department, 
                    semester: tt.semester,
                    slotPattern: tt.slotPattern,
                    timetableId: tt._id
                }, 
                ...auth 
            });
            setSelectedTT(res.data);
        } catch (e) {
            toast.error('Failed to load timetable detail');
        }
        setDetailLoading(false);
    };

    const handleAction = async (action) => {
        if (!selectedTT) return;
        if (action === 'reject' && !rejectionReason.trim()) {
            return toast.warning('Please provide a rejection reason');
        }
        setActing(true);
        try {
            await axios.patch(`${API}/dean-action`, {
                program: selectedTT.program,
                course: selectedTT.course,
                department: selectedTT.department,
                semester: selectedTT.semester,
                slotPattern: selectedTT.slotPattern,
                timetableId: selectedTT._id,
                action,
                rejectionReason: rejectionReason || undefined
            }, auth);
            toast.success(`Timetable ${action}d successfully!`);
            setSelectedTT(null);
            setRejectionReason('');
            loadData();
        } catch (e) {
            toast.error(e.response?.data?.message || `Failed to ${action}`);
        }
        setActing(false);
    };

    const selectedOption = selectedTT?.generatedOptions?.[selectedTT.selectedOptionIndex];

    return (
        <div className="max-w-5xl mx-auto py-10 px-4">
            <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-purple-600 text-white rounded-2xl shadow-lg shadow-purple-500/30">
                        <FaGavel size={24} />
                    </div>
                    <div>
                        <h1 className="text-3xl font-black text-gray-900">Timetable Approvals</h1>
                        <p className="text-sm text-gray-400 font-bold">Review and approve HOD timetable submissions</p>
                    </div>
                </div>
                <button onClick={loadData} disabled={loading}
                    className="flex items-center gap-2 px-5 py-2.5 bg-gray-100 text-gray-600 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-gray-200 disabled:opacity-40 transition-all">
                    <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                </button>
            </div>

            {/* Pending list */}
            {loading ? (
                <div className="flex items-center justify-center py-20"><FaSync className="animate-spin text-purple-400 text-3xl" /></div>
            ) : pending.length === 0 && !selectedTT ? (
                <div className="bg-white rounded-[32px] shadow-xl border border-gray-100 p-16 mb-8">
                    <div className="flex flex-col items-center justify-center text-center gap-4">
                        <FaCheckCircle size={40} className="text-green-300" />
                        <h3 className="text-xl font-black text-gray-300">All caught up! No pending semester calendars.</h3>
                    </div>
                </div>
            ) : pending.length > 0 ? (
                <div className="space-y-4 mb-8">
                    {pending.map((tt) => {
                        const submitted = formatRequestDate(tt.submittedAt || tt.updatedAt);
                        return (
                        <div key={tt._id} className="bg-white rounded-[24px] shadow-lg shadow-gray-200/50 border border-gray-100 p-6 flex items-center justify-between flex-wrap gap-4">
                            <div>
                                <h3 className="font-black text-gray-900">{tt.department}</h3>
                                <p className="text-sm text-gray-500 font-bold">
                                    {tt.program} {tt.course} • Semester {tt.semester} • Pattern {tt.slotPattern} • Submitted by {tt.createdBy?.name || 'HOD'}
                                </p>
                                {submitted && (
                                    <p className="text-xs text-gray-400 font-bold mt-1">
                                        Requested on {submitted.date} at {submitted.time}
                                    </p>
                                )}
                            </div>
                            <div className="flex items-center gap-3">
                                <span className="px-3 py-1 bg-yellow-100 text-yellow-700 rounded-full text-[10px] font-black uppercase tracking-widest">Pending Review</span>
                                <button onClick={() => openDetail(tt)}
                                    className="px-6 py-2.5 bg-purple-600 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-purple-700 transition-all">
                                    {detailLoading ? 'Loading...' : 'Review'}
                                </button>
                            </div>
                        </div>
                        );
                    })}
                </div>
            ) : null}

            {/* Detail pane */}
            {selectedTT && (
                <div className="bg-white rounded-[32px] shadow-2xl shadow-gray-200/50 border border-gray-100 p-8 mt-8 mb-8">
                    <div className="flex items-start justify-between mb-6">
                        <div>
                            <h2 className="text-xl font-black text-gray-900">{selectedTT.department} — {selectedTT.program} {selectedTT.course} — Semester {selectedTT.semester}</h2>
                            <p className="text-sm text-gray-400 font-bold mt-1">
                                Slot Pattern {selectedTT.slotPattern} • Submitted by {selectedTT.createdBy?.name}
                                {(() => {
                                    const submitted = formatRequestDate(selectedTT.submittedAt || selectedTT.updatedAt);
                                    return submitted ? ` • Requested on ${submitted.date} at ${submitted.time}` : '';
                                })()}
                            </p>
                        </div>
                        <button onClick={() => setSelectedTT(null)} className="text-gray-300 hover:text-gray-600">✕</button>
                    </div>

                    {/* Slot pattern legend */}
                    <div className="flex flex-wrap gap-2 mb-6">
                        {(SLOT_PATTERNS[selectedTT.slotPattern] || SLOT_PATTERNS.A).map((s, i) => (
                            <span key={i} className="px-3 py-1.5 bg-purple-50 text-purple-700 rounded-xl text-[10px] font-black border border-purple-100">
                                {s.label}: {s.time}
                            </span>
                        ))}
                    </div>

                    {/* Selected option timetable view */}
                    {selectedOption ? (
                        <div className="space-y-5 mb-8">
                            <div className="flex items-center gap-3 flex-wrap">
                                <h3 className="text-sm font-black text-gray-700 uppercase tracking-widest">Selected Option (Option {selectedTT.selectedOptionIndex + 1})</h3>
                                {/* AI score from stored option */}
                                {selectedOption.score !== undefined && (
                                    <span className="flex items-center gap-1 px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-full text-[10px] font-black border border-indigo-200">
                                        <FaStar size={8} className="text-amber-500" /> {selectedOption.score} pts
                                    </span>
                                )}
                                {(selectedOption.badges || []).map((b, bi) => (
                                    <span key={bi} className="px-2 py-1 bg-gray-100 text-gray-600 rounded-full text-[9px] font-black uppercase tracking-widest">{b}</span>
                                ))}
                                {selectedOption.validationResult?.valid === true && (
                                    <span className="flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-black border border-emerald-200">
                                        <FaShieldAlt size={8} /> Conflict-Free
                                    </span>
                                )}
                            </div>
                            {(selectedOption.divisions || []).map((divInfo, di) => (
                                <div key={di} className="border border-gray-100 rounded-2xl overflow-hidden">
                                    <button
                                        onClick={() => setExpandedDiv(prev => ({ ...prev, [di]: !prev[di] }))}
                                        className="w-full flex items-center gap-3 px-5 py-3.5 bg-gray-50 text-left hover:bg-gray-100 transition-colors">
                                        {expandedDiv[di] ? <FaCaretDown className="text-gray-400" /> : <FaCaretRight className="text-gray-400" />}
                                        <span className="font-black text-gray-700 text-sm">Division: {divInfo.division}</span>
                                    </button>
                                        <div className="p-3 overflow-x-auto">
                                            {(() => {
                                                const slotList = SLOT_PATTERNS[selectedTT.slotPattern] || SLOT_PATTERNS.A;
                                                const scheduleDays = (divInfo.schedule || []).map(d => d.day);
                                                const displayDays = scheduleDays.length > 0 ? scheduleDays : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

                                                return (
                                                    <table className="w-full min-w-[700px] border-collapse text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
                                                        <thead>
                                                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                                                                <th className="w-32 px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-500 border-r border-slate-200">
                                                                    DAY
                                                                </th>
                                                                {slotList.map((slotMeta, si) => (
                                                                    <th key={si} className="px-2.5 py-2 text-center text-xs font-bold border-r last:border-r-0 border-slate-200 text-slate-700">
                                                                        <div className="text-[11px] font-extrabold uppercase tracking-wider">{slotMeta.label}</div>
                                                                        <div className="text-[10px] font-mono text-slate-400 font-normal mt-0.5 whitespace-nowrap">{slotMeta.time}</div>
                                                                    </th>
                                                                ))}
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {displayDays.map(day => {
                                                                const dayObj = (divInfo.schedule || []).find(d => d.day === day);
                                                                return (
                                                                    <tr key={day} className="border-b last:border-b-0 border-slate-200 hover:bg-slate-50/30">
                                                                        <td className="px-3 py-2.5 bg-slate-50/70 border-r border-slate-200 align-top font-bold text-slate-800 text-xs">
                                                                            <span className="uppercase tracking-wider">{day}</span>
                                                                        </td>
                                                                        {slotList.map((slotMeta, si) => {
                                                                            const slot = dayObj?.slots?.[si];

                                                                            if (!slot || slot.isEmpty || !slot.subject) {
                                                                                return (
                                                                                    <td key={si} className="px-2 py-2 text-center align-middle border-r last:border-r-0 border-slate-200 text-slate-300">
                                                                                        —
                                                                                    </td>
                                                                                );
                                                                            }

                                                                            return (
                                                                                <td key={si} className="p-1.5 align-top border-r last:border-r-0 border-slate-200">
                                                                                    <div className={`p-2 rounded-md border text-left ${
                                                                                        slot.isLab
                                                                                            ? 'bg-amber-50/70 border-amber-200 border-l-[3px] border-l-amber-500 text-slate-800'
                                                                                            : 'bg-white border-slate-200 border-l-[3px] border-l-blue-600 text-slate-800 shadow-2xs'
                                                                                    }`}>
                                                                                        <div className="flex items-start justify-between gap-1 mb-1">
                                                                                            <h4 className="text-xs font-bold text-slate-900 leading-tight truncate" title={slot.subject}>
                                                                                                {slot.subject.replace(/\s*\(cont\.?\)/i, '')}
                                                                                            </h4>
                                                                                            {slot.isLab && (
                                                                                                <span className="shrink-0 text-[8px] font-black uppercase px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-300">
                                                                                                    LAB
                                                                                                </span>
                                                                                            )}
                                                                                        </div>
                                                                                        {slot.teachingStaffName && (
                                                                                            <div className="text-[10px] text-slate-600 truncate">
                                                                                                {slot.teachingStaffName}
                                                                                            </div>
                                                                                        )}
                                                                                        {slot.roomName && (
                                                                                            <div className="text-[9px] text-slate-500 truncate mt-0.5">
                                                                                                {slot.roomName}{slot.buildingName ? ` · ${slot.buildingName}` : ''}
                                                                                            </div>
                                                                                        )}
                                                                                    </div>
                                                                                </td>
                                                                            );
                                                                        })}
                                                                    </tr>
                                                                );
                                                            })}
                                                        </tbody>
                                                    </table>
                                                );
                                            })()}
                                        </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="p-6 bg-gray-50 rounded-2xl text-center text-gray-400 text-sm font-bold mb-8">No option selected by HOD</div>
                    )}
                    {/* Rejection reason & Actions (only for pending) */}
                    {selectedTT.status === 'pending_approval' && (
                        <>
                            <div className="mb-5">
                                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Rejection Reason (if rejecting)</label>
                                <textarea rows={2} value={rejectionReason} onChange={e => setRejectionReason(e.target.value)}
                                    placeholder="State the reason for rejection to help the HOD revise..."
                                    className="w-full px-4 py-3 border border-gray-200 rounded-2xl text-sm font-medium text-gray-700 outline-none focus:ring-2 focus:ring-purple-400/20 focus:border-purple-400 resize-none" />
                            </div>

                            <div className="flex gap-4 justify-end">
                                <button onClick={() => handleAction('reject')} disabled={acting}
                                    className="flex items-center gap-2 px-8 py-3.5 bg-red-50 text-red-600 border border-red-200 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-red-100 disabled:opacity-40 transition-all">
                                    <FaTimesCircle /> Reject
                                </button>
                                <button onClick={() => handleAction('approve')} disabled={acting}
                                    className="flex items-center gap-2 px-8 py-3.5 bg-green-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-green-500/20 hover:bg-green-700 disabled:opacity-40 transition-all">
                                    <FaCheckCircle /> {acting ? 'Processing...' : 'Approve'}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* History section */}
            <div className="mt-16">
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 bg-gray-100 text-gray-400 rounded-xl flex items-center justify-center">
                        <FaCalendarAlt size={18} />
                    </div>
                    <div>
                        <h2 className="text-xl font-black text-gray-900">Approval History</h2>
                        <p className="text-xs text-gray-400 font-bold">Past approval decisions and status</p>
                    </div>
                </div>

                {historyLoading ? (
                    <div className="flex items-center justify-center py-10"><FaSync className="animate-spin text-gray-300 text-2xl" /></div>
                ) : history.length === 0 ? (
                    <div className="bg-gray-50/50 rounded-[28px] border border-dashed border-gray-200 p-10 text-center">
                        <p className="text-sm font-bold text-gray-400">No approval history yet.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {history.map((tt) => (
                            <div key={tt._id} className="bg-white rounded-[24px] shadow-sm border border-gray-100 p-5 hover:border-purple-200 transition-all group">
                                <div className="flex items-start justify-between mb-4">
                                    <div>
                                        <h4 className="font-black text-gray-900 group-hover:text-purple-600 transition-colors">{tt.department}</h4>
                                        <p className="text-[11px] font-bold text-gray-400">{tt.program} {tt.course} · Semester {tt.semester} · Option {tt.selectedOptionIndex + 1}</p>
                                    </div>
                                    <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${
                                        tt.status === 'published' ? 'bg-green-100 text-green-700' :
                                        tt.status === 'approved' ? 'bg-blue-100 text-blue-700' :
                                        'bg-red-100 text-red-700'
                                    }`}>
                                        {tt.status}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between mt-auto">
                                    <div className="text-[10px] text-gray-400 font-bold">
                                        {(() => {
                                            const submitted = formatRequestDate(tt.submittedAt || tt.updatedAt);
                                            return submitted
                                                ? `Requested ${submitted.date} · ${submitted.time}`
                                                : `${new Date(tt.updatedAt).toLocaleDateString()} · ${new Date(tt.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
                                        })()}
                                    </div>
                                    <button onClick={() => openDetail(tt)} className="p-2 text-purple-500 hover:text-purple-700 hover:bg-purple-50 rounded-xl transition-all" title="Review">
                                        <FaEye size={14} />
                                    </button>
                                </div>
                                {tt.status === 'rejected' && tt.rejectionReason && (
                                    <div className="mt-3 p-3 bg-red-50 rounded-xl">
                                        <p className="text-[10px] font-bold text-red-600">Reason: {tt.rejectionReason}</p>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default DeanApproval;
