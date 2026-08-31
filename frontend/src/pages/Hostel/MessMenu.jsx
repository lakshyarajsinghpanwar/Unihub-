import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
    FaSync, FaUtensils, FaExclamationTriangle, FaCheckCircle, FaClock
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MEALS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];

const MessMenu = () => {
    const [menu, setMenu] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [unauthorized, setUnauthorized] = useState(false);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchMenu = useCallback(async () => {
        setLoading(true);
        setError(null);
        setUnauthorized(false);
        try {
            const res = await axios.get(`${API}/api/hostel/mess`, config);
            setMenu(res.data);
        } catch (e) {
            if (e.response?.status === 403) { setUnauthorized(true); setError('Not authorized'); }
            else setError(e.response?.data?.message || 'Failed to load mess menu.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchMenu(); }, [fetchMenu]);

    const entryFor = (dayOfWeek, meal) =>
        menu.find(m => m.dayOfWeek === dayOfWeek && m.meal === meal);

    const hostels = [...new Set((menu || []).map(m => m.hostel?.name).filter(Boolean))];

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-blue-200">Hostel Warden</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Mess Menu</h1>
                        <p className="text-blue-100 text-sm mt-1">
                            {hostels.length ? `Weekly mess menu · ${hostels.join(', ')}` : 'Weekly mess menu for your assigned hostels (read-only).'}
                        </p>
                    </div>
                    <button onClick={fetchMenu} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm font-bold transition-all">
                        <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                </div>
            </div>

            {unauthorized ? (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-12 text-center">
                    <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                    <h3 className="text-xl font-bold text-red-800">Access Forbidden</h3>
                </div>
            ) : error && loading === false ? (
                <div className="bg-white rounded-2xl p-12 text-center text-red-500 font-bold">{error}</div>
            ) : (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-black text-gray-900">Weekly Menu</h2>
                            <p className="text-xs text-gray-500 font-medium">Published by the Administrative Officer. Read-only for Hostel Warden.</p>
                        </div>
                        <span className="px-2 py-1 rounded-full text-[10px] font-black bg-blue-100 text-blue-700 flex items-center gap-1"><FaCheckCircle /> Read-only</span>
                    </div>
                    {loading ? (
                        <div className="p-16 text-center text-gray-400">
                            <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                            <p className="text-sm font-bold">Loading...</p>
                        </div>
                    ) : (
                        <div className="p-5 overflow-x-auto">
                            <table className="w-full text-left text-xs border-collapse min-w-[760px]">
                                <thead>
                                    <tr className="bg-gray-50/80">
                                        <th className="py-3 px-4 text-gray-500 font-black uppercase tracking-wider text-[10px] border-b border-gray-100">Meal</th>
                                        {DAYS.map(d => (
                                            <th key={d} className="py-3 px-4 text-gray-500 font-black uppercase tracking-wider text-[10px] border-b border-gray-100 text-center">{d}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {MEALS.map(meal => (
                                        <tr key={meal}>
                                            <td className="py-3 px-4 font-black text-gray-800"><FaUtensils className="inline text-blue-500 mr-1.5" />{meal}</td>
                                            {DAYS.map((day, di) => {
                                                const entry = entryFor(di, meal);
                                                const published = entry && entry.published;
                                                return (
                                                    <td key={day} className="py-3 px-2 text-center align-top">
                                                        <div className={`w-full min-h-[64px] p-2 rounded-xl border text-left ${entry ? (published ? 'bg-blue-50 border-blue-100' : 'bg-gray-50 border-gray-100') : 'bg-gray-50 border-transparent'}`}>
                                                            {entry && entry.items.length > 0 ? (
                                                                <div>
                                                                    {entry.items.slice(0, 4).map((it, i) => (
                                                                        <div key={i} className="text-[10px] font-semibold text-gray-700 leading-tight">{it}</div>
                                                                    ))}
                                                                    {entry.items.length > 4 && <div className="text-[9px] text-gray-400 mt-0.5">+{entry.items.length - 4} more</div>}
                                                                    {published && <div className="text-[9px] font-bold text-green-600 mt-1 flex items-center gap-0.5"><FaCheckCircle size={8} /> Published</div>}
                                                                    {!published && <div className="text-[9px] font-bold text-gray-400 mt-1 flex items-center gap-0.5"><FaClock size={8} /> Draft</div>}
                                                                </div>
                                                            ) : (
                                                                <div className="text-[10px] text-gray-400 font-semibold">—</div>
                                                            )}
                                                        </div>
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default MessMenu;