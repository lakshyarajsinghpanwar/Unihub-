import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSync, FaBed, FaPlus, FaTimes, FaHistory, FaSearch, FaUserGraduate,
    FaExclamationTriangle, FaUndo, FaSignOutAlt, FaBuilding
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const HostelAllocation = () => {
    const [auth, setAuth] = useState(null);
    const [tree, setTree] = useState([]);
    const [allocations, setAllocations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [allocOpen, setAllocOpen] = useState(false);
    const [selectedBed, setSelectedBed] = useState(null);
    const [students, setStudents] = useState([]);
    const [studentSearch, setStudentSearch] = useState('');
    const [selectedStudent, setSelectedStudent] = useState('');
    const [note, setNote] = useState('');
    const [saving, setSaving] = useState(false);
    const [history, setHistory] = useState(null);
    const [reallocating, setReallocating] = useState(null);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchAll = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [t, a] = await Promise.all([
                axios.get(`${API}/api/hostel-admin/availability`, config),
                axios.get(`${API}/api/hostel-admin/allocations`, config),
            ]);
            setTree(t.data || []);
            setAllocations(a.data || []);
            setAuth(true);
        } catch (e) {
            if (e.response?.status === 403) setAuth(false);
            setError(e.response?.data?.message || 'Failed to load allocation data.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchAll(); }, [fetchAll]);

    const openAllocate = (bed, room) => {
        setSelectedBed({ ...bed, roomNumber: room.roomNumber, roomId: room._id });
        setSelectedStudent('');
        setStudentSearch('');
        setNote('');
        setStudents([]);
        setAllocOpen(true);
    };

    const searchStudents = async (e) => {
        e.preventDefault();
        try {
            const res = await axios.get(`${API}/api/hostel-admin/candidates`, {
                ...config,
                params: { search: studentSearch.trim() || undefined }
            });
            setStudents(res.data || []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to search students');
        }
    };

    const allocate = async (e) => {
        e.preventDefault();
        if (!selectedStudent) { toast.error('Select a student'); return; }
        setSaving(true);
        try {
            await axios.post(`${API}/api/hostel-admin/allocate`, {
                bedId: selectedBed._id,
                studentId: selectedStudent,
                note: note || undefined,
            }, config);
            toast.success('Bed allocated');
            setAllocOpen(false);
            fetchAll();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Allocation failed');
        } finally { setSaving(false); }
    };

    const openReallocate = (alloc) => {
        if (!window.confirm(`Start reallocating ${alloc.student.name} from Room ${alloc.roomNumber} · Bed ${alloc.bedNumber}? Click an available (green) bed to choose the new room.`)) return;
        setReallocating(alloc.student);
    };

    const reallocateTo = async (bed, room) => {
        if (!window.confirm(`Move ${reallocating.name} to Room ${room.roomNumber} · Bed ${bed.bedNumber}?`)) return;
        setSaving(true);
        try {
            await axios.post(`${API}/api/hostel-admin/reallocate`, {
                studentId: reallocating._id,
                bedId: bed._id,
            }, config);
            toast.success('Allocation updated');
            setReallocating(null);
            fetchAll();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Reallocation failed');
        } finally { setSaving(false); }
    };

    const release = async (alloc) => {
        if (!window.confirm(`Release ${alloc.student.name} from ${alloc.roomNumber}?`)) return;
        try {
            await axios.post(`${API}/api/hostel-admin/release`, { studentId: alloc.student._id }, config);
            toast.success('Allocation released');
            fetchAll();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Release failed');
        }
    };

    const showHistory = async (alloc) => {
        try {
            const res = await axios.get(`${API}/api/hostel-admin/allocation-history`, {
                ...config,
                params: { studentId: alloc.student._id }
            });
            setHistory({ student: alloc.student, rows: res.data || [] });
        } catch {
            toast.error('Failed to load history');
        }
    };

    if (!auth && error) {
        return (
            <div className="space-y-6">
                <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                    <span className="text-xs font-black uppercase tracking-widest text-blue-200">Administrative Officer</span>
                    <h1 className="text-3xl font-black tracking-tight mt-1">Hostel Allocation</h1>
                </div>
                <div className="bg-red-50 border border-red-200 rounded-2xl p-12 text-center">
                    <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                    <h3 className="text-xl font-bold text-red-800">Access Forbidden</h3>
                    <p className="text-sm text-red-600 mt-1">{error}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-blue-200">Administrative Officer</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Hostel Allocation</h1>
                        <p className="text-blue-100 text-sm mt-1">Allocate / reallocate / release beds. Source of truth is the active allocation.</p>
                    </div>
                    <button onClick={fetchAll} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm font-bold transition-all">
                        <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <Stat label="Hostels" value={tree.length} />
                    <Stat label="Active Allocations" value={allocations.length} />
                    <Stat label="Students Housed" value={allocations.length} />
                </div>
            </div>

            {reallocating && (
                <div className="p-4 bg-purple-50 border border-purple-200 rounded-2xl flex items-center justify-between gap-4">
                    <p className="text-sm font-bold text-purple-800">
                        Reallocating <span className="font-black">{reallocating.name}</span> — click an available <span className="px-1.5 py-0.5 bg-green-100 text-green-700 rounded text-[10px]">green</span> bed to choose the new room.
                    </p>
                    <button onClick={() => setReallocating(null)} className="shrink-0 px-4 py-2 bg-white border border-purple-200 hover:bg-purple-100 text-purple-700 rounded-xl text-xs font-bold transition-all">Cancel</button>
                </div>
            )}

            {loading ? (
                <div className="p-20 text-center text-gray-400">
                    <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-sm font-bold">Loading...</p>
                </div>
            ) : (
                <>
                    {/* Allocation tree */}
                    {tree.map((h) => (
                        <div key={h._id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                                <div>
                                    <h2 className="text-base font-black text-gray-900 flex items-center gap-2"><FaBuilding className="text-blue-500" />{h.name} ({h.code})</h2>
                                    <p className="text-xs text-gray-500 font-medium">{h.gender}</p>
                                </div>
                            </div>
                            {h.blocks.map((b) => (
                                <div key={b._id} className="px-5 py-2">
                                    <h3 className="text-xs font-black uppercase tracking-wider text-gray-400">Block {b.name}</h3>
                                    {b.floors.map((f) => (
                                        <div key={f._id} className="mt-3">
                                            <h4 className="text-sm font-black text-gray-700">Floor {f.floorNumber} {f.floorName ? `· ${f.floorName}` : ''}</h4>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 mt-2">
                                                {f.rooms.map((r) => (
                                                    <div key={r._id} className="p-3 bg-gray-50 rounded-2xl border border-gray-100">
                                                        <div className="flex items-center justify-between">
                                                            <span className="font-black text-gray-900 text-sm">Room {r.roomNumber} <span className="text-[10px] text-gray-400 font-bold">({r.available}/{r.totalBeds} free)</span></span>
                                                        </div>
                                                        <div className="flex flex-wrap gap-1.5 mt-2">
                                                            {r.beds.map((bd) => (
                                                                <button key={bd._id}
                                                                    onClick={() => reallocating
                                                                        ? bd.status === 'Available' && reallocateTo(bd, r)
                                                                        : bd.status === 'Available' && openAllocate(bd, r)}
                                                                    disabled={bd.status !== 'Available'}
                                                                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${bd.status === 'Available' ? 'bg-green-100 text-green-700 hover:bg-green-200' : bd.status === 'Inactive' ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-blue-600 text-white cursor-not-allowed'}`}
                                                                    title={reallocating ? (bd.status === 'Available' ? `Reallocate to Bed ${bd.bedNumber}` : `Bed ${bd.bedNumber}: ${bd.status}`) : (bd.status === 'Available' ? `Allocate Bed ${bd.bedNumber}` : `Bed ${bd.bedNumber}: ${bd.status}`)}>
                                                                    {bd.bedNumber}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>
                    ))}

                    {/* Allocations list */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-5 border-b border-gray-100">
                            <h2 className="text-base font-black text-gray-900">Active Allocations ({allocations.length})</h2>
                            <p className="text-xs text-gray-500 font-medium">Click Release to vacate a bed; History shows a student's full trail.</p>
                        </div>
                        {allocations.length === 0 ? (
                            <div className="p-12 text-center text-gray-400">
                                <FaBed className="mx-auto text-4xl mb-3 text-gray-300" />
                                <p className="text-base font-bold text-gray-700">No active allocations</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse min-w-[640px]">
                                    <thead>
                                        <tr className="bg-gray-50/80 text-gray-500 font-black uppercase tracking-wider text-[10px] border-b border-gray-100">
                                            <th className="py-3 px-4">Student</th>
                                            <th className="py-3 px-4">Room</th>
                                            <th className="py-3 px-4">Hostel / Floor</th>
                                            <th className="py-3 px-4">Allocated At</th>
                                            <th className="py-3 px-4 text-center">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                        {allocations.map((a) => (
                                            <tr key={a._id} className="hover:bg-blue-50/50">
                                                <td className="py-3 px-4">
                                                    <div className="font-bold text-gray-900">{a.student?.name}</div>
                                                    <div className="text-[10px] font-mono text-blue-600">{a.student?.enrollmentNo}</div>
                                                </td>
                                                <td className="py-3 px-4"><FaBed className="inline text-blue-500 mr-1" />{a.roomNumber} · Bed {a.bedNumber}</td>
                                                <td className="py-3 px-4">{a.hostelName} · Floor {a.floorNumber}</td>
                                                <td className="py-3 px-4 text-gray-500">{new Date(a.createdAt).toLocaleDateString()}</td>
                                                <td className="py-3 px-4">
                                                    <div className="flex justify-center gap-2">
                                                        <button onClick={() => showHistory(a)} className="flex items-center gap-1 px-3 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-[11px] font-bold transition-all"><FaHistory /> History</button>
                                                        <button onClick={() => openReallocate(a)} className="flex items-center gap-1 px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold transition-all"><FaUndo /> Reallocate</button>
                                                        <button onClick={() => release(a)} className="flex items-center gap-1 px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[11px] font-bold transition-all"><FaSignOutAlt /> Release</button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            )}

            {allocOpen && (
                <AllocateModal
                    bed={selectedBed}
                    students={students}
                    studentSearch={studentSearch}
                    selectedStudent={selectedStudent}
                    note={note}
                    saving={saving}
                    setStudentSearch={setStudentSearch}
                    setSelectedStudent={setSelectedStudent}
                    setNote={setNote}
                    searchStudents={searchStudents}
                    onClose={() => setAllocOpen(false)}
                    onSubmit={allocate}
                />
            )}

            {history && (
                <HistoryModal history={history} onClose={() => setHistory(null)} />
            )}
        </div>
    );
};

const Stat = ({ label, value }) => (
    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
        <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">{label}</p>
        <p className="text-2xl font-black mt-1">{value}</p>
    </div>
);

const AllocateModal = ({ bed, students, studentSearch, selectedStudent, note, saving, setStudentSearch, setSelectedStudent, setNote, searchStudents, onClose, onSubmit }) => (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
        <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex justify-between items-center">
                <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-blue-100">Bed {bed.bedNumber}</span>
                    <h3 className="text-lg font-black mt-0.5">Allocate Room {bed.roomNumber}</h3>
                </div>
                <button onClick={onClose} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-all"><FaTimes size={16} /></button>
            </div>
            <form onSubmit={onSubmit} className="p-6 bg-gray-50/50 space-y-4">
                {bed.reallocateOf ? (
                    <div className="p-3 bg-purple-50 border border-purple-100 rounded-xl">
                        <p className="text-[11px] text-purple-700 font-bold">Reallocating {bed.reallocateOf.name}</p>
                    </div>
                ) : (
                    <>
                        <div className="relative">
                            <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                            <input value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} placeholder="Search eligible student (no active allocation)..."
                                className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700" />
                        </div>
                        <button type="button" onClick={searchStudents} className="w-full py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-bold transition-all">
                            <FaUserGraduate className="inline mr-1" /> Search Students
                        </button>
                        {students.length > 0 && (
                            <div className="max-h-44 overflow-y-auto border border-gray-200 rounded-xl bg-white">
                                {students.map((s) => (
                                    <button key={s._id} type="button" onClick={() => setSelectedStudent(s._id)}
                                        className={`w-full text-left px-3 py-2 text-xs font-semibold border-b border-gray-50 last:border-0 transition-all ${selectedStudent === s._id ? 'bg-blue-600 text-white' : 'hover:bg-blue-50'}`}>
                                        {s.name} · <span className="font-mono">{s.enrollmentNo}</span> · {s.department}
                                    </button>
                                ))}
                            </div>
                        )}
                    </>
                )}
                <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Note</label>
                    <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note"
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700" />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                    <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold transition-all">Cancel</button>
                    <button type="submit" disabled={saving} className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all">
                        <FaPlus size={12} /> {saving ? 'Allocating...' : bed.reallocateOf ? 'Reallocate' : 'Allocate'}
                    </button>
                </div>
            </form>
        </div>
    </div>
);

const HistoryModal = ({ history, onClose }) => (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
        <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex justify-between items-center">
                <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-blue-100">Allocation History</span>
                    <h3 className="text-lg font-black mt-0.5">{history.student?.name} · {history.student?.enrollmentNo}</h3>
                </div>
                <button onClick={onClose} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-all"><FaTimes size={16} /></button>
            </div>
            <div className="p-4 max-h-[60vh] overflow-y-auto space-y-2">
                {history.rows.length === 0 ? (
                    <div className="p-8 text-center text-gray-400 font-bold text-sm">No history</div>
                ) : history.rows.map((h) => (
                    <div key={h._id} className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between text-xs">
                        <div>
                            <span className="font-black text-gray-800">{h.action}</span>
                            <span className="text-gray-500 ml-2">Room {h.roomNumber} · Bed {h.bedNumber} {h.previousRoom ? `← ${h.previousRoom}` : ''}</span>
                            <div className="text-[10px] text-gray-400 mt-0.5">By {h.performedBy?.name || '—'}</div>
                        </div>
                        <div className="text-right">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${h.status === 'Allocated' ? 'bg-blue-100 text-blue-700' : h.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>{h.status}</span>
                            <div className="text-[10px] text-gray-400 mt-1">{new Date(h.createdAt).toLocaleString()}</div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    </div>
);

export default HostelAllocation;