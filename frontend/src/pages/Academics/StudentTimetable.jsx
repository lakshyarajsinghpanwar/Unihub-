import { useState, useEffect } from 'react';
import { FaCalendarAlt, FaSync, FaFlask } from 'react-icons/fa';
import axios from 'axios';
import useAuth from '../../hooks/useAuth';

const API = 'http://localhost:5001/api/timetable';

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

const SLOT_COLORS = [
    'from-blue-50 to-blue-100 border-blue-200 text-blue-700',
    'from-violet-50 to-violet-100 border-violet-200 text-violet-700',
    'from-emerald-50 to-emerald-100 border-emerald-200 text-emerald-700',
    'from-orange-50 to-orange-100 border-orange-200 text-orange-700',
    'from-rose-50 to-rose-100 border-rose-200 text-rose-700',
    'from-cyan-50 to-cyan-100 border-cyan-200 text-cyan-700'
];

const StudentTimetable = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const auth = { headers: { Authorization: `Bearer ${token}` } };

    const [timetable, setTimetable] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const load = async () => {
            try {
                const res = await axios.get(`${API}/student-view`, auth);
                setTimetable(res.data);
            } catch (e) {
                setError(e.response?.data?.message || 'No timetable available for your class yet.');
            }
            setLoading(false);
        };
        load();
    }, []);

    if (loading) return (
        <div className="flex items-center justify-center h-64">
            <FaSync className="animate-spin text-indigo-400 text-3xl" />
        </div>
    );

    if (error) return (
        <div className="max-w-3xl mx-auto py-20 text-center">
            <div className="w-20 h-20 bg-indigo-50 text-indigo-300 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <FaCalendarAlt size={36} />
            </div>
            <h3 className="text-xl font-black text-gray-400">{error}</h3>
            <p className="text-sm text-gray-300 mt-2">Check again once your HOD publishes the timetable.</p>
        </div>
    );

    const slots = SLOT_PATTERNS[timetable?.slotPattern] || SLOT_PATTERNS.A;

    return (
        <div className="max-w-full py-10 px-4">
            {/* Header */}
            <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
                <h1 className="text-3xl font-black text-gray-900 flex items-center gap-4">
                    <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-500/30">
                        <FaCalendarAlt size={24} />
                    </div>
                    My Timetable
                </h1>
                <div className="flex items-center gap-6">
                    <div className="text-right">
                        <p className="text-xs font-black text-gray-400 uppercase tracking-widest">Division</p>
                        <p className="text-xl font-black text-indigo-600">{timetable?.division}</p>
                    </div>
                    <div className="text-right">
                        <p className="text-xs font-black text-gray-400 uppercase tracking-widest">Semester</p>
                        <p className="text-xl font-black text-gray-900">{timetable?.semester}</p>
                    </div>
                </div>
            </div>

            {/* Slot pattern legend */}
            <div className="bg-white rounded-[24px] shadow-lg shadow-gray-200/50 border border-gray-100 p-5 mb-8">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">
                    Pattern {timetable?.slotPattern} — Timings
                </p>
                <div className="flex flex-wrap gap-2">
                    {slots.map((s, i) => (
                        <span key={i} className={`px-3 py-1.5 rounded-xl text-[10px] font-black border bg-gradient-to-br ${SLOT_COLORS[i]}`}>
                            {s.label}: {s.time}
                        </span>
                    ))}
                </div>
            </div>

            {/* Timetable Grid */}
            <div className="bg-white rounded-[28px] shadow-xl shadow-gray-200/50 border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[800px]">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-100">
                                <th className="px-6 py-5 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest w-32">Day</th>
                                {slots.map((s, i) => (
                                    <th key={i} className="px-3 py-5 text-center">
                                        <div className="text-[11px] font-black uppercase tracking-wide text-gray-600">{s.label}</div>
                                        <div className="text-[10px] text-gray-400 font-bold mt-0.5">{s.time}</div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {(timetable?.schedule || []).map(dayObj => (
                                <tr key={dayObj.day} className="hover:bg-gray-50/40 transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="font-black text-gray-900 text-sm">{dayObj.day}</div>
                                        {dayObj.day === 'Saturday' && (
                                            <div className="text-[9px] text-gray-400 font-bold">Even week only</div>
                                        )}
                                    </td>
                                    {(dayObj.slots || []).map((slot, si) => (
                                        <td key={si} className="px-2 py-3">
                                            {slot.isEmpty || !slot.subject ? (
                                                <div className="text-center text-gray-200 text-[11px] py-4">—</div>
                                            ) : (
                                                <div className={`rounded-2xl border p-3 text-center min-h-[70px] flex flex-col items-center justify-center bg-gradient-to-br ${SLOT_COLORS[si % SLOT_COLORS.length]}`}>
                                                    {slot.isLab && (
                                                        <span className="flex items-center gap-1 text-[8px] font-black text-orange-500 uppercase tracking-widest mb-1">
                                                            <FaFlask size={7} /> Lab
                                                        </span>
                                                    )}
                                                    <p className="text-[11px] font-black leading-tight">
                                                        {slot.subject?.split(' (cont')[0]}
                                                    </p>
                                                    <p className="text-[10px] font-bold text-gray-500 mt-0.5">
                                                        {slot.teachingStaffName}
                                                    </p>
                                                </div>
                                            )}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default StudentTimetable;
