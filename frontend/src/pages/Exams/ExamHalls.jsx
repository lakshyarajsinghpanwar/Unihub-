import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaBuilding, FaUserCheck, FaTrash, FaPaperPlane, FaDoorOpen, FaCalendarAlt, FaLock, FaUnlock } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { HALLS_API, FACILITIES_API, TypeBadge, StatusPill, formatDate, formatTime } from './ExamShared';

const ExamHalls = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [exams, setExams] = useState([]);
    const [stats, setStats] = useState(null);
    const [rooms, setRooms] = useState([]);
    const [availableHalls, setAvailableHalls] = useState([]);
    const [selectedId, setSelectedId] = useState('');
    const [plan, setPlan] = useState(null);
    const [candidates, setCandidates] = useState([]);
    const [loadingExams, setLoadingExams] = useState(true);
    const [loadingPlan, setLoadingPlan] = useState(false);

    const [allocRoom, setAllocRoom] = useState('');
    const [selectedStudents, setSelectedStudents] = useState([]);
    const [allocating, setAllocating] = useState(false);

    const loadExams = async () => {
        setLoadingExams(true);
        try {
            const res = await axios.get(`${HALLS_API}/exams`, config);
            setExams(res.data.exams);
            setStats(res.data.stats);
        } catch (err) {
            toast.error('Failed to load exams for hall seating');
        } finally {
            setLoadingExams(false);
        }
    };

    const loadPlan = async (id) => {
        if (!id) { setPlan(null); setCandidates([]); setAvailableHalls([]); return; }
        setLoadingPlan(true);
        try {
            const [planRes, candRes, hallRes] = await Promise.all([
                axios.get(`${HALLS_API}/${id}`, config),
                axios.get(`${HALLS_API}/${id}/candidates`, config),
                axios.get(`${HALLS_API}/exams/${id}/halls`, config),
            ]);
            setPlan(planRes.data);
            setCandidates(candRes.data.students || []);
            setAvailableHalls(hallRes.data.halls || []);
            setSelectedStudents([]);
            setAllocRoom('');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load seating');
        } finally {
            setLoadingPlan(false);
        }
    };

    useEffect(() => {
        loadExams();
        (async () => {
            try {
                const res = await axios.get(`${FACILITIES_API}/rooms`, config);
                setRooms(res.data || []);
            } catch (e) { /* optional */ }
        })();
    }, []);

    const selectExam = (id) => {
        setSelectedId(id);
        loadPlan(id);
    };

    const toggleStudent = (sid) => {
        setSelectedStudents(prev => prev.includes(sid) ? prev.filter(x => x !== sid) : [...prev, sid]);
    };

    const allocate = async () => {
        if (!allocRoom) { toast.error('Select an exam hall first'); return; }
        if (selectedStudents.length === 0) { toast.error('Select at least one student'); return; }
        setAllocating(true);
        try {
            const res = await axios.post(`${HALLS_API}/${selectedId}/allocate`, { roomId: allocRoom, studentIds: selectedStudents }, config);
            toast.success(res.data.message);
            setSelectedStudents([]);
            setAllocRoom('');
            loadPlan(selectedId);
            loadExams();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Allocation failed');
        } finally {
            setAllocating(false);
        }
    };

    const allocateAll = async (roomId) => {
        const unallocated = candidates.filter(c => !c.allocated);
        if (unallocated.length === 0) { toast.error('No unseated students left for this exam'); return; }
        const room = rooms.find(r => r._id === roomId) || availableHalls.find(r => r._id === roomId);
        if (!room) return;
        const batch = unallocated.slice(0, room.capacity);
        setAllocating(true);
        try {
            const res = await axios.post(`${HALLS_API}/${selectedId}/allocate`, { roomId, studentIds: batch.map(s => s._id) }, config);
            toast.success(res.data.message);
            loadPlan(selectedId);
            loadExams();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Bulk allocation failed');
        } finally {
            setAllocating(false);
        }
    };

    // Auto-fill every free hall (checked for the exam date/time) until the roster is seated
    const fillAllHalls = async () => {
        const unallocated = candidates.filter(c => !c.allocated);
        if (unallocated.length === 0) { toast.error('No unseated students left for this exam'); return; }
        const freeHalls = availableHalls.filter(h => h.availableSlots > 0);
        if (freeHalls.length === 0) { toast.error('No hall has free seats at this exam slot'); return; }
        setAllocating(true);
        try {
            let remaining = unallocated;
            let seatedNow = 0;
            for (const hall of freeHalls) {
                if (remaining.length === 0) break;
                const batch = remaining.slice(0, hall.availableSlots);
                if (batch.length === 0) continue;
                await axios.post(`${HALLS_API}/${selectedId}/allocate`, { roomId: hall._id, studentIds: batch.map(s => s._id) }, config);
                seatedNow += batch.length;
                remaining = remaining.slice(batch.length);
            }
            toast.success(remaining.length === 0 ? 'All roster students seated across available halls' : `Seated ${seatedNow} student(s); ${remaining.length} still need a hall`);
            loadPlan(selectedId);
            loadExams();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Bulk allocation failed');
        } finally {
            setAllocating(false);
        }
    };

    const reopenSeating = async () => {
        try {
            const res = await axios.post(`${HALLS_API}/${selectedId}/reopen`, {}, config);
            toast.success(res.data.message);
            loadExams();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to reopen seating');
        }
    };

    const removeSeat = async (allocationId) => {
        try {
            await axios.delete(`${HALLS_API}/${selectedId}/allocations/${allocationId}`, config);
            toast.success('Seat allocation removed');
            loadPlan(selectedId);
            loadExams();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to remove seat');
        }
    };

    const clearAll = async () => {
        if (!window.confirm(`Clear all ${plan?.totalAllocated || 0} seat allocations for ${plan?.exam.subject}?`)) return;
        try {
            const res = await axios.delete(`${HALLS_API}/${selectedId}`, config);
            toast.success(res.data.message);
            loadPlan(selectedId);
            loadExams();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to clear seating');
        }
    };

    const publish = async () => {
        try {
            const res = await axios.post(`${HALLS_API}/${selectedId}/publish`, {}, config);
            toast.success(res.data.message);
            await loadExams();
            await loadPlan(selectedId);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Publish failed');
        }
    };

    const unseatedCount = candidates.filter(c => !c.allocated).length;
    const activeRooms = rooms.filter(r => r.status === 'Active');
    const examMeta = exams.find(x => x._id === selectedId);
    const locked = examMeta?.seatingStatus === 'published';
    const missingSeats = unseatedCount;
    const publishReady = !locked && plan && plan.totalAllocated > 0 && missingSeats === 0;

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">Exam Halls & Seating</h1>
                <p className="text-sm text-gray-500">Allocate campus exam halls to scheduled examinations for {user?.name || ''}</p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                    { label: 'Scheduled Exams', value: stats?.total ?? 0, icon: <FaBuilding />, color: 'text-indigo-600' },
                    { label: 'Upcoming', value: stats?.upcoming ?? 0, icon: <FaCalendarAlt />, color: 'text-emerald-600' },
                    { label: 'Students Seated', value: stats?.seated ?? 0, icon: <FaUserCheck />, color: 'text-sky-600' },
                    { label: 'Available Halls', value: activeRooms.length, icon: <FaDoorOpen />, color: 'text-amber-600' },
                ].map(card => (
                    <div key={card.label} className="bg-white border rounded-xl p-4 flex items-center gap-3">
                        <div className={`text-2xl ${card.color}`}>{card.icon}</div>
                        <div>
                            <div className="text-sm font-semibold text-gray-800">{card.value}</div>
                            <div className="text-xs uppercase tracking-wide text-gray-500">{card.label}</div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="grid lg:grid-cols-5 gap-6">
                {/* Exam list */}
                <div className="lg:col-span-2 bg-white border rounded-xl overflow-hidden h-max">
                    <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">Examinations</div>
                    {loadingExams ? (
                        <div className="p-6 text-sm text-gray-500">Loading exams…</div>
                    ) : exams.length === 0 ? (
                        <div className="p-6 text-sm text-gray-500">No scheduled exams. Add exams from the Exam Timetable or Exam Schedule first.</div>
                    ) : (
                        <div className="divide-y max-h-[520px] overflow-y-auto">
                            {exams.map(e => (
                                <button key={e._id} onClick={() => selectExam(e._id)} className={`w-full text-left px-4 py-3 hover:bg-gray-50 ${selectedId === e._id ? 'bg-indigo-50' : ''}`}>
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-gray-700">{formatDate(e.examDate)}</span>
                                        <span className={`text-[10px] font-semibold rounded-full px-2 py-0.5 ${e.complete ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-100 text-indigo-700'}`}>
                                            {e.allocated}/{e.totalStudents} seated
                                        </span>
                                    </div>
                                    <p className="text-sm font-semibold text-gray-800 mt-1">{e.subject} <span className="text-xs text-gray-400">({e.subjectCode})</span></p>
                                    <div className="flex items-center gap-2 mt-1">
                                        <TypeBadge type={e.examType} />
                                        <StatusPill status={e.status} />
                                        {e.seatingStatus === 'published' && <span className="flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5"><FaLock /> LOCKED</span>}
                                    </div>
                                    <p className="text-xs text-gray-500 mt-1">{e.division} · Sem {e.semester} · {formatTime(e.startTime)}</p>
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Detail + allocation */}
                <div className="lg:col-span-3 space-y-6">
                    {!selectedId ? (
                        <div className="bg-white border border-dashed rounded-xl p-10 text-center text-sm text-gray-500">
                            Select an examination to manage its hall seating plan.
                        </div>
                    ) : loadingPlan ? (
                        <div className="bg-white border rounded-xl p-10 text-center text-sm text-gray-500">Loading seating plan…</div>
                    ) : plan ? (
                        <>
                            {/* Exam header */}
                            <div className="bg-white border rounded-xl p-5">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h2 className="text-lg font-bold text-gray-800">{plan.exam.subject}</h2>
                                            <TypeBadge type={plan.exam.examType} />
                                        </div>
                                        <p className="text-sm text-gray-500 mt-1">{plan.exam.examType} · {plan.exam.division} · Sem {plan.exam.semester} · {plan.exam.department}</p>
                                        <p className="text-sm text-gray-500">{formatDate(plan.exam.examDate)} · {formatTime(plan.exam.startTime)} - {formatTime(plan.exam.endTime)} · {plan.exam.academicYear}</p>
                                    </div>
                                    <div className="flex gap-2">
                                        {locked && (
                                            <button onClick={reopenSeating} className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg">
                                                <FaUnlock /> Reopen Seating
                                            </button>
                                        )}
                                        <button onClick={publish} disabled={!publishReady}
                                            className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-40"
                                            title={!locked && missingSeats > 0 ? `Seat ${missingSeats} more student(s) before publishing` : ''}>
                                            <FaPaperPlane /> Publish Seating
                                        </button>
                                        <button onClick={clearAll} disabled={locked || plan.totalAllocated === 0} className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg disabled:opacity-40">
                                            <FaTrash /> Clear All
                                        </button>
                                    </div>
                                </div>
                                {locked ? (
                                    <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                                        <FaLock /> Seating plan is published and locked for this examination. Reopen it before making changes.
                                    </div>
                                ) : missingSeats > 0 ? (
                                    <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                                        <FaUserCheck /> {missingSeats} roster student(s) still need a seat before the plan can be published.
                                    </div>
                                ) : (
                                    <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                                        <FaUserCheck /> Complete seating (all roster students allocated) — ready to publish.
                                    </div>
                                )}
                                <div className="flex gap-6 mt-4 text-sm">
                                    <span><b className="text-gray-800">{plan.totalAllocated}</b> <span className="text-gray-500"> seated</span></span>
                                    <span><b className="text-gray-800">{missingSeats}</b> <span className="text-gray-500"> unseated</span></span>
                                    <span><b className="text-gray-800">{plan.rooms.length}</b> <span className="text-gray-500"> halls used</span></span>
                                </div>
                            </div>

                            {/* Allocate box */}
                            <div className="bg-white border rounded-xl p-5">
                                <h3 className="font-bold text-gray-800 text-sm mb-3 flex items-center gap-2"><FaUserCheck className="text-indigo-600" /> Allocate Students to a Hall</h3>
                                {locked ? (
                                    <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                                        Allocation is locked. Use "Reopen Seating" to adjust the plan.
                                    </p>
                                ) : availableHalls.length === 0 ? (
                                    <p className="text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                                        No hall is free at this exam's date/time, or halls have no remaining capacity. Check other examinations sharing this slot.
                                    </p>
                                ) : (
                                    <>
                                        <div className="grid md:grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-xs font-semibold text-gray-600">Exam Hall (free at this slot)</label>
                                                <select value={allocRoom} onChange={e => setAllocRoom(e.target.value)} className="mt-1 w-full border rounded-lg p-2 text-sm">
                                                    <option value="">Select an available hall</option>
                                                    {availableHalls.map(r => <option key={r._id} value={r._id}>{r.roomNumber} · Cap {r.capacity} · {r.availableSlots} free</option>)}
                                                </select>
                                            </div>
                                            <div className="flex items-end gap-2">
                                                <button onClick={allocate} disabled={allocating || selectedStudents.length === 0} className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-40">
                                                    {allocating ? 'Allocating…' : `Seat ${selectedStudents.length} Student(s)`}
                                                </button>
                                                <button onClick={fillAllHalls} disabled={allocating || unseatedCount === 0} className="px-4 py-2 text-sm font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg disabled:opacity-40">
                                                    Auto-fill all free halls
                                                </button>
                                            </div>
                                        </div>
                                    </>
                                )}
                                {candidates.length > 0 && (
                                    <div className="mt-3">
                                        <div className="flex items-center gap-1.5 text-sm">
                                            <button disabled={locked} onClick={() => {
                                                const un = candidates.filter(c => !c.allocated);
                                                setSelectedStudents(prev => prev.length === un.length && un.length > 0 ? [] : un.map(s => s._id));
                                            }} className="text-xs font-semibold text-indigo-600 hover:underline disabled:opacity-40 disabled:cursor-not-allowed">
                                                {selectedStudents.length === candidates.filter(c => !c.allocated).length && candidates.filter(c => !c.allocated).length > 0 ? 'Deselect unseated' : 'Select all unseated'}
                                            </button>
                                        </div>
                                        <div className="mt-2 flex flex-wrap gap-2">
                                            {candidates.map(c => (
                                                <button key={c._id} onClick={() => toggleStudent(c._id)} disabled={c.allocated || locked}
                                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${c.allocated || locked ? 'bg-emerald-50 text-emerald-700 border-emerald-200 cursor-not-allowed' : selectedStudents.includes(c._id) ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}>
                                                    {c.name} {c.allocated && <span className="ml-1">✓</span>}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Seating plan per room */}
                            <div>
                                <h3 className="font-bold text-gray-800 text-sm mb-3 flex items-center gap-2"><FaBuilding className="text-sky-600" /> Seating Plan ({plan.rooms.length} halls)</h3>
                                {plan.rooms.length === 0 ? (
                                    <div className="bg-white border border-dashed rounded-xl p-8 text-center text-sm text-gray-500">No students seated yet for this examination.</div>
                                ) : (
                                    <div className="grid md:grid-cols-2 gap-4">
                                        {plan.rooms.map(grp => (
                                            <div key={grp.room._id} className="bg-white border rounded-xl overflow-hidden">
                                                <div className="px-4 py-3 bg-gray-50 border-b flex items-center justify-between">
                                                    <div>
                                                        <span className="font-bold text-gray-800 text-sm">{grp.room.roomNumber}</span>
                                                        <span className="text-xs text-gray-500 ml-2">{grp.room.roomType}</span>
                                                    </div>
                                                    <span className="text-xs font-semibold text-gray-600">{grp.allocated}/{grp.capacity} capacity</span>
                                                </div>
                                                <div className="p-3 grid grid-cols-2 gap-1.5">
                                                    {grp.seats.map(s => (
                                                        <div key={s.allocationId} className="flex items-center justify-between bg-gray-50 border rounded-lg px-2 py-1.5 text-xs">
                                                            <span className="text-gray-800">
                                                                <span className="font-semibold">{s.seatNumber}</span> · {s.student.name}
                                                            </span>
                                                            <button onClick={() => removeSeat(s.allocationId)} disabled={locked} className="text-red-500 hover:text-red-700 disabled:opacity-30"><FaTrash /></button>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </>
                    ) : null}
                </div>
            </div>
        </div>
    );
};

export default ExamHalls;