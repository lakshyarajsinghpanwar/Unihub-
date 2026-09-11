import { useState, useEffect } from 'react';
import { FaCalendarAlt, FaSync, FaFlask } from 'react-icons/fa';
import axios from 'axios';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';

const API = 'http://localhost:5001/api/timetable';

const SLOT_PATTERNS = {
    A: ['7:30–8:20','8:20–9:10','9:30–10:25','10:25–11:20','12:20–1:15','1:15–2:10'],
    B: ['9:30–10:25','10:25–11:20','12:20–1:15','1:15–2:10','2:30–3:25','3:25–4:20']
};

const DAY_ORDER = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

const FacultyTimetable = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const auth = { headers: { Authorization: `Bearer ${token}` } };

    const [slots, setSlots] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const load = async () => {
            try {
                const res = await axios.get(`${API}/faculty-view`, auth);
                setSlots(res.data);
            } catch (e) {
                setError(e.response?.data?.message || 'No published timetable found for your department.');
            }
            setLoading(false);
        };
        load();
    }, []);

    if (loading) return <div className="flex items-center justify-center h-64"><FaSync className="animate-spin text-indigo-400 text-3xl" /></div>;

    if (error || slots.length === 0) return (
        <div className="max-w-3xl mx-auto py-20 text-center">
            <div className="w-20 h-20 bg-indigo-50 text-indigo-300 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <FaCalendarAlt size={36} />
            </div>
            <h3 className="text-xl font-black text-gray-400">{error || 'No timetable assigned to you yet.'}</h3>
        </div>
    );

    // Group by day
    const byDay = {};
    for (const day of DAY_ORDER) byDay[day] = [];
    for (const slot of slots) {
        if (!byDay[slot.day]) byDay[slot.day] = [];
        byDay[slot.day].push(slot);
    }

    const pattern = slots[0]?.slotPattern || 'A';
    const timings = SLOT_PATTERNS[pattern] || SLOT_PATTERNS.A;

    return (
        <div className="max-w-4xl mx-auto py-10 px-4">
            <div className="flex items-center gap-4 mb-8">
                <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-500/30"><FaCalendarAlt size={24} /></div>
                <div>
                    <h1 className="text-3xl font-black text-gray-900">My Timetable</h1>
                    <p className="text-sm text-gray-400 font-bold">{user?.name} — {user?.department}</p>
                </div>
            </div>

            {/* Legend */}
            <div className="bg-white rounded-[24px] shadow-lg border border-gray-100 p-5 mb-8">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Pattern {pattern} — Timings</p>
                <div className="flex flex-wrap gap-2">
                    {timings.map((t, i) => (
                        <span key={i} className="px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-xl text-[10px] font-black border border-indigo-100">
                            Slot {i + 1}: {t}
                        </span>
                    ))}
                </div>
            </div>

            {/* Day-by-day view */}
            <div className="space-y-4">
                {DAY_ORDER.map(day => {
                    const daySlots = byDay[day];
                    if (!daySlots || daySlots.length === 0) return null;
                    return (
                        <div key={day} className="bg-white rounded-[24px] shadow-lg border border-gray-100 overflow-hidden">
                            <div className="px-6 py-4 bg-indigo-600 text-white">
                                <h3 className="font-black text-sm uppercase tracking-widest">{day}</h3>
                            </div>
                            <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {daySlots.sort((a, b) => a.slotIndex - b.slotIndex).map((s, i) => (
                                    <div key={i} className={`p-4 rounded-2xl border ${s.isLab ? 'bg-orange-50 border-orange-200' : 'bg-blue-50 border-blue-100'}`}>
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
                                                Slot {s.slotIndex + 1} · {timings[s.slotIndex] || ''}
                                            </span>
                                            {s.isLab && <span className="flex items-center gap-1 text-[9px] font-black text-orange-500 uppercase"><FaFlask size={8} /> Lab</span>}
                                        </div>
                                        <p className="font-black text-gray-900 text-sm">{s.subject?.split(' (cont')[0]}</p>
                                        <p className="text-xs text-gray-500 font-bold mt-1">Div: {s.division} · Sem {s.semester}</p>
                                        {s.roomName && (
                                            <p className="text-xs text-indigo-600 font-bold mt-1">
                                                Room: {s.roomName}{s.buildingName ? ` · ${s.buildingName}` : ''}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default FacultyTimetable;
