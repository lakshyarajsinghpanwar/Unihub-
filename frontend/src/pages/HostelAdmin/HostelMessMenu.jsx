import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSync, FaUtensils, FaTimes, FaPlus, FaCheck, FaExclamationTriangle, FaBullhorn, FaTrash
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MEALS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];

const HostelMessMenu = () => {
    const [hostels, setHostels] = useState([]);
    const [selectedHostel, setSelectedHostel] = useState('');
    const [menu, setMenu] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [auth, setAuth] = useState(null);
    const [edit, setEdit] = useState(null);
    const [form, setForm] = useState({ itemsInput: '', note: '', published: false });
    const [saving, setSaving] = useState(false);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchHostels = useCallback(async () => {
        try {
            const res = await axios.get(`${API}/api/hostel-admin/hostels`, config);
            setHostels(res.data || []);
            const first = res.data?.[0];
            if (first && !selectedHostel) setSelectedHostel(first._id);
            setAuth(true);
        } catch (e) {
            if (e.response?.status === 403) setAuth(false);
            setError(e.response?.data?.message || 'Failed to load hostels.');
        }
    }, []);

    useEffect(() => { fetchHostels(); }, [fetchHostels]);

    const fetchMenu = useCallback(async () => {
        if (!selectedHostel) return;
        setLoading(true);
        try {
            const res = await axios.get(`${API}/api/hostel-admin/mess`, {
                ...config, params: { hostel: selectedHostel }
            });
            setMenu(res.data || []);
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load menu.');
        } finally {
            setLoading(false);
        }
    }, [selectedHostel]);

    useEffect(() => { if (selectedHostel) fetchMenu(); }, [fetchMenu, selectedHostel]);

    const entryFor = (dayOfWeek, meal) => menu.find(m => m.dayOfWeek === dayOfWeek && m.meal === meal);

    const openEdit = (dayOfWeek, meal) => {
        const existing = entryFor(dayOfWeek, meal);
        setForm({ itemsInput: existing ? existing.items.join(', ') : '', note: existing?.note || '', published: existing?.published || false });
        setEdit({ dayOfWeek, meal, id: existing?._id });
    };

    const submit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const items = form.itemsInput.split(',').map(i => i.trim()).filter(Boolean);
            await axios.post(`${API}/api/hostel-admin/mess`, {
                hostel: selectedHostel,
                dayOfWeek: edit.dayOfWeek,
                meal: edit.meal,
                items,
                note: form.note,
                published: form.published,
            }, config);
            toast.success('Menu saved');
            setEdit(null);
            fetchMenu();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Save failed');
        } finally { setSaving(false); }
    };

    const publishAll = async () => {
        if (!window.confirm(`Publish the full ${hostels.find(h => h._id === selectedHostel)?.name || ''} menu to students?`)) return;
        try {
            await axios.post(`${API}/api/hostel-admin/mess/publish`, { hostel: selectedHostel }, config);
            toast.success('Menu published');
            fetchMenu();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Publish failed');
        }
    };

    const removeEntry = async () => {
        if (!edit?.id) return;
        if (!window.confirm('Delete this menu entry?')) return;
        try {
            await axios.delete(`${API}/api/hostel-admin/mess/${edit.id}`, config);
            toast.success('Entry removed');
            setEdit(null);
            fetchMenu();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Delete failed');
        }
    };

    if (!auth && error) {
        return (
            <div>
                <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl mb-6">
                    <span className="text-xs font-black uppercase tracking-widest text-blue-200">Administrative Officer</span>
                    <h1 className="text-3xl font-black tracking-tight mt-1">Hostel Mess Menu</h1>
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
                        <h1 className="text-3xl font-black tracking-tight mt-1">Hostel Mess Menu</h1>
                        <p className="text-blue-100 text-sm mt-1">Maintain weekly menus and publish them. Warden view is read-only.</p>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={fetchMenu} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm font-bold transition-all">
                            <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                        </button>
                        <button onClick={publishAll} className="flex items-center gap-2 px-5 py-3 bg-white text-blue-700 hover:bg-blue-50 rounded-2xl text-sm font-bold transition-all shadow">
                            <FaBullhorn /> Publish Menu
                        </button>
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex flex-col md:flex-row gap-4 items-end">
                <div className="flex-1">
                    <label className="block text-[11px] font-black uppercase text-gray-400 mb-1">Hostel</label>
                    <select value={selectedHostel} onChange={(e) => setSelectedHostel(e.target.value)} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-700">
                        {hostels.map(h => <option key={h._id} value={h._id}>{h.name} ({h.code})</option>)}
                    </select>
                </div>
                <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-xs text-blue-700 font-semibold flex-1">
                    Click any cell to set or edit menu items. Use <b>Publish Menu</b> to make the whole week visible to students.
                </div>
            </div>

            {error && loading === false && (
                <div className="bg-white rounded-2xl p-12 text-center text-red-500 font-bold">{error}</div>
            )}

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-5 border-b border-gray-100">
                    <h2 className="text-base font-black text-gray-900">Weekly Menu</h2>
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
                                            return (
                                                <td key={day} className="py-3 px-2 text-center align-top">
                                                    <button
                                                        onClick={() => openEdit(di, meal)}
                                                        className={`w-full min-h-[64px] p-2 rounded-xl border text-left transition-all ${
                                                            entry ? (entry.published ? 'bg-green-50 border-green-100 hover:bg-green-100' : 'bg-blue-50 border-blue-100 hover:bg-blue-100') : 'bg-gray-50 border-transparent hover:bg-blue-50 hover:border-blue-200'
                                                        }`}
                                                    >
                                                        {entry && entry.items.length > 0 ? (
                                                            <div>
                                                                {entry.items.slice(0, 4).map((it, i) => (
                                                                    <div key={i} className="text-[10px] font-semibold text-gray-700 leading-tight">{it}</div>
                                                                ))}
                                                                {entry.items.length > 4 && <div className="text-[9px] text-gray-400 mt-0.5">+{entry.items.length - 4} more</div>}
                                                                {entry.published && <div className="text-[9px] font-bold text-green-600 mt-0.5">Published</div>}
                                                            </div>
                                                        ) : (
                                                            <div className="text-[10px] text-gray-400 font-semibold flex items-center gap-1"><FaPlus size={9} /> Add</div>
                                                        )}
                                                    </button>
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

            {edit && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden">
                        <div className="p-5 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex justify-between items-center">
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-blue-100">Mess Menu</span>
                                <h3 className="text-lg font-black mt-0.5">{DAYS[edit.dayOfWeek]} · {edit.meal}</h3>
                            </div>
                            <button onClick={() => setEdit(null)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-all"><FaTimes size={16} /></button>
                        </div>
                        <form onSubmit={submit} className="p-6 bg-gray-50/50 space-y-4">
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Items (comma-separated)</label>
                                <textarea value={form.itemsInput} onChange={(e) => setForm({ ...form, itemsInput: e.target.value })} rows={4} placeholder="e.g. Paneer, Roti, Rice, Salad"
                                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700" />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Note</label>
                                <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Optional note"
                                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700" />
                            </div>
                            <label className="flex items-center gap-2 text-xs font-bold text-gray-700">
                                <input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} />
                                Publish this entry immediately
                            </label>
                            <div className="flex justify-end gap-2 pt-2">
                                {edit.id && (
                                    <button type="button" onClick={removeEntry} className="flex items-center gap-1 px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-xs font-bold transition-all">
                                        <FaTrash size={11} /> Delete
                                    </button>
                                )}
                                <button type="button" onClick={() => setEdit(null)} className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold transition-all">Cancel</button>
                                <button type="submit" disabled={saving} className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all">
                                    <FaCheck size={12} /> {saving ? 'Saving...' : 'Save'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default HostelMessMenu;