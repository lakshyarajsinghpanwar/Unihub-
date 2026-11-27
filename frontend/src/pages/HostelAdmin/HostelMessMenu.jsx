import { useState, useEffect, useCallback, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSync, FaUtensils, FaPlus, FaCheck, FaExclamationTriangle,
    FaBullhorn, FaTrash, FaInfoCircle, FaCheckCircle, FaLayerGroup,
    FaBuilding, FaCheckSquare, FaSquare, FaFilter
} from 'react-icons/fa';

import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminModal from '../../components/Admin/AdminModal';

const API = `${API_BASE_URL}`;

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MEALS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];

// Deterministic, accessible, low-saturation subtle colors for each day
const DAY_COLOR_STYLES = {
    Sunday: {
        headerBg: 'bg-blue-50/70',
        badgeBg: 'bg-blue-100/70 text-blue-800 border-blue-200/80',
        rowTint: 'hover:bg-blue-50/20',
        dotColor: 'bg-blue-500'
    },
    Monday: {
        headerBg: 'bg-emerald-50/70',
        badgeBg: 'bg-emerald-100/70 text-emerald-800 border-emerald-200/80',
        rowTint: 'hover:bg-emerald-50/20',
        dotColor: 'bg-emerald-500'
    },
    Tuesday: {
        headerBg: 'bg-amber-50/70',
        badgeBg: 'bg-amber-100/70 text-amber-800 border-amber-200/80',
        rowTint: 'hover:bg-amber-50/20',
        dotColor: 'bg-amber-500'
    },
    Wednesday: {
        headerBg: 'bg-purple-50/70',
        badgeBg: 'bg-purple-100/70 text-purple-800 border-purple-200/80',
        rowTint: 'hover:bg-purple-50/20',
        dotColor: 'bg-purple-500'
    },
    Thursday: {
        headerBg: 'bg-cyan-50/70',
        badgeBg: 'bg-cyan-100/70 text-cyan-800 border-cyan-200/80',
        rowTint: 'hover:bg-cyan-50/20',
        dotColor: 'bg-cyan-500'
    },
    Friday: {
        headerBg: 'bg-orange-50/70',
        badgeBg: 'bg-orange-100/70 text-orange-800 border-orange-200/80',
        rowTint: 'hover:bg-orange-50/20',
        dotColor: 'bg-orange-500'
    },
    Saturday: {
        headerBg: 'bg-rose-50/70',
        badgeBg: 'bg-rose-100/70 text-rose-800 border-rose-200/80',
        rowTint: 'hover:bg-rose-50/20',
        dotColor: 'bg-rose-500'
    }
};

const HostelMessMenu = () => {
    const [hostels, setHostels] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [auth, setAuth] = useState(true);

    // Menu Scope State: 'all' | 'selected' | 'single'
    const [menuScope, setMenuScope] = useState('single');
    const [selectedHostelId, setSelectedHostelId] = useState('');
    const [selectedHostelIds, setSelectedHostelIds] = useState([]);

    // Effective Menu View Filter (for previewing resolved menus per hostel)
    const [viewHostelId, setViewHostelId] = useState('active_scope');

    // Menu Entries loaded from backend
    const [menu, setMenu] = useState([]);

    // Edit Modal State
    const [edit, setEdit] = useState(null);
    const [form, setForm] = useState({
        scope: 'single',
        hostel: '',
        hostels: [],
        itemsInput: '',
        note: '',
        published: false
    });
    const [saving, setSaving] = useState(false);

    // Publish Confirmation Modal State
    const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
    const [publishing, setPublishing] = useState(false);

    const getAuthConfig = useCallback(() => {
        const token = localStorage.getItem('token');
        return { headers: { Authorization: `Bearer ${token}` } };
    }, []);

    // 1. Fetch all hostels
    const fetchHostels = useCallback(async () => {
        try {
            const config = getAuthConfig();
            const res = await axios.get(`${API}/api/hostel-admin/hostels`, config);
            const data = Array.isArray(res.data) ? res.data : [];
            setHostels(data);
            if (data.length > 0) {
                if (!selectedHostelId) setSelectedHostelId(data[0]._id);
                if (selectedHostelIds.length === 0) setSelectedHostelIds([data[0]._id]);
            }
            setAuth(true);
        } catch (e) {
            if (e.response?.status === 403) setAuth(false);
            setError(e.response?.data?.message || 'Failed to load hostels.');
        }
    }, [getAuthConfig, selectedHostelId, selectedHostelIds.length]);

    useEffect(() => {
        fetchHostels();
    }, [fetchHostels]);

    // 2. Fetch Menu Entries according to Scope / View Filter
    const fetchMenu = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const config = getAuthConfig();
            const params = {};

            if (viewHostelId !== 'active_scope') {
                // Fetch effective menu resolved for this specific hostel
                params.viewHostel = viewHostelId;
            } else {
                if (menuScope === 'all') {
                    params.scope = 'all';
                } else if (menuScope === 'selected') {
                    params.scope = 'selected';
                } else {
                    if (selectedHostelId) params.hostel = selectedHostelId;
                }
            }

            const res = await axios.get(`${API}/api/hostel-admin/mess`, {
                ...config,
                params
            });
            setMenu(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load menu schedule.');
        } finally {
            setLoading(false);
        }
    }, [getAuthConfig, menuScope, selectedHostelId, viewHostelId]);

    useEffect(() => {
        fetchMenu();
    }, [fetchMenu]);

    // Helper to find entry for a specific day and meal slot
    const entryFor = (dayOfWeek, meal) => menu.find(m => m.dayOfWeek === dayOfWeek && m.meal === meal);

    // Multi-select toggle for hostels
    const toggleHostelSelection = (hostelId) => {
        setSelectedHostelIds(prev => {
            if (prev.includes(hostelId)) {
                if (prev.length === 1) return prev; // Keep at least one selected
                return prev.filter(id => id !== hostelId);
            } else {
                return [...prev, hostelId];
            }
        });
    };

    // Open Edit Modal for a cell
    const openEdit = (dayOfWeek, meal) => {
        const existing = entryFor(dayOfWeek, meal);
        const itemScope = existing?.scope || menuScope;
        const itemHostel = existing?.hostel?._id || existing?.hostel || selectedHostelId;
        const itemHostels = (existing?.hostels || []).map(h => h._id || h);

        setForm({
            scope: itemScope,
            hostel: itemHostel,
            hostels: itemHostels.length > 0 ? itemHostels : selectedHostelIds,
            itemsInput: existing ? existing.items.join(', ') : '',
            note: existing?.note || '',
            published: existing?.published || false
        });

        setEdit({
            dayOfWeek,
            meal,
            id: existing?._id || null
        });
    };

    // Save Meal Entry
    const submit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const config = getAuthConfig();
            const items = form.itemsInput.split(',').map(i => i.trim()).filter(Boolean);

            if (items.length === 0) {
                toast.error('Please enter at least one menu item');
                setSaving(false);
                return;
            }

            await axios.post(`${API}/api/hostel-admin/mess`, {
                id: edit.id,
                scope: form.scope,
                hostel: form.scope === 'single' ? form.hostel : undefined,
                hostels: form.scope === 'selected' ? form.hostels : [],
                dayOfWeek: edit.dayOfWeek,
                meal: edit.meal,
                items,
                note: form.note,
                published: form.published,
            }, config);

            toast.success('Meal menu updated successfully');
            setEdit(null);
            fetchMenu();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save menu entry');
        } finally {
            setSaving(false);
        }
    };

    // Delete Meal Entry
    const removeEntry = async () => {
        if (!edit?.id) return;
        if (!window.confirm(`Delete ${DAYS[edit.dayOfWeek]} ${edit.meal} entry?`)) return;
        try {
            const config = getAuthConfig();
            await axios.delete(`${API}/api/hostel-admin/mess/${edit.id}`, config);
            toast.success('Menu entry removed');
            setEdit(null);
            fetchMenu();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to delete entry');
        }
    };

    // Publish Menu
    const publishAll = async () => {
        setPublishing(true);
        try {
            const config = getAuthConfig();
            await axios.post(`${API}/api/hostel-admin/mess/publish`, {
                scope: menuScope,
                hostel: menuScope === 'single' ? selectedHostelId : undefined,
                hostels: menuScope === 'selected' ? selectedHostelIds : undefined
            }, config);

            toast.success('Weekly mess menu published successfully');
            setPublishConfirmOpen(false);
            fetchMenu();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to publish menu');
        } finally {
            setPublishing(false);
        }
    };

    // Scope Descriptor Text
    const scopeDescription = useMemo(() => {
        if (menuScope === 'all') {
            return 'All university hostels';
        }
        if (menuScope === 'selected') {
            const count = selectedHostelIds.length;
            const names = hostels.filter(h => selectedHostelIds.includes(h._id)).map(h => h.name).join(', ');
            return `${count} Selected Hostel${count > 1 ? 's' : ''} (${names || 'None'})`;
        }
        const singleObj = hostels.find(h => h._id === selectedHostelId);
        return singleObj ? `${singleObj.name} (${singleObj.code})` : 'Single Hostel';
    }, [menuScope, selectedHostelIds, hostels, selectedHostelId]);

    // Counts
    const publishedCount = menu.filter(m => m.published).length;
    const draftCount = menu.filter(m => !m.published).length;

    if (!auth && error) {
        return (
            <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
                <AdminPageHeader
                    category="ADMINISTRATIVE OFFICER"
                    title="Hostel Mess Menu"
                    subtitle="Maintain weekly hostel menus and publish them."
                />
                <div className="bg-red-50 border border-red-200 rounded-2xl p-10 text-center">
                    <FaExclamationTriangle className="mx-auto text-3xl text-red-500 mb-3" />
                    <h3 className="text-lg font-bold text-red-900">Access Restricted</h3>
                    <p className="text-sm text-red-700 mt-1 max-w-md mx-auto">{error}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
            {/* 1. Compact Page Header */}
            <AdminPageHeader
                category="ADMINISTRATIVE OFFICER"
                title="Hostel Mess Menu"
                subtitle="Weekly Dining Schedule"
                icon={<FaUtensils />}
                actions={
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={fetchMenu}
                            disabled={loading}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-60 cursor-pointer"
                        >
                            <FaSync className={loading ? 'animate-spin' : ''} size={11} />
                            <span>Refresh</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setPublishConfirmOpen(true)}
                            disabled={loading || menu.length === 0}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                        >
                            <FaBullhorn size={11} />
                            <span>Publish Menu</span>
                        </button>
                    </div>
                }
            />

            {/* 2. Menu Scope & Filter Toolbar */}
            <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-gray-200/80 shadow-xs space-y-3">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                    {/* Left: Menu Scope Selector */}
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2">
                            <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 shrink-0">
                                Menu Scope:
                            </label>
                            <select
                                value={menuScope}
                                onChange={(e) => setMenuScope(e.target.value)}
                                className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:bg-white focus:border-blue-500 outline-none cursor-pointer"
                            >
                                <option value="all">All Hostels (University-wide)</option>
                                <option value="selected">Selected Hostels (Multi-hostel)</option>
                                <option value="single">Single Hostel</option>
                            </select>
                        </div>

                        {/* Single Hostel Dropdown if scope is 'single' */}
                        {menuScope === 'single' && (
                            <div className="flex items-center gap-2">
                                <span className="text-gray-300">·</span>
                                <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 shrink-0">
                                    Hostel:
                                </label>
                                <select
                                    value={selectedHostelId}
                                    onChange={(e) => setSelectedHostelId(e.target.value)}
                                    className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:bg-white focus:border-blue-500 outline-none cursor-pointer min-w-[180px]"
                                >
                                    {hostels.map(h => (
                                        <option key={h._id} value={h._id}>
                                            {h.name} ({h.code})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {/* Effective Menu Resolution Preview Filter */}
                        <div className="flex items-center gap-2">
                            <span className="text-gray-300">·</span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-500">
                                <FaFilter size={10} className="text-gray-400" />
                                <span>Preview:</span>
                            </span>
                            <select
                                value={viewHostelId}
                                onChange={(e) => setViewHostelId(e.target.value)}
                                className="px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 focus:bg-white focus:border-blue-500 outline-none cursor-pointer"
                            >
                                <option value="active_scope">Active Scope View</option>
                                {hostels.map(h => (
                                    <option key={h._id} value={h._id}>
                                        Effective: {h.name} ({h.code})
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Right: Quick Stats & Scope Summary */}
                    <div className="flex items-center gap-3 text-xs shrink-0 self-start md:self-center">
                        <span className="text-[11px] font-bold text-gray-500">
                            Scope: <strong className="text-gray-800">{scopeDescription}</strong>
                        </span>
                        <span className="text-gray-300">·</span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-100">
                            {publishedCount} Published
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[11px] font-bold border border-amber-100">
                            {draftCount} Draft
                        </span>
                    </div>
                </div>

                {/* Multi-hostel checkbox selector when scope is 'selected' */}
                {menuScope === 'selected' && (
                    <div className="pt-2.5 border-t border-gray-100 flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mr-1">
                            Assign to Hostels:
                        </span>
                        {hostels.map(h => {
                            const isChecked = selectedHostelIds.includes(h._id);
                            return (
                                <button
                                    key={h._id}
                                    type="button"
                                    onClick={() => toggleHostelSelection(h._id)}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                                        isChecked
                                            ? 'bg-blue-50 border-blue-200 text-blue-800 ring-1 ring-blue-500/20'
                                            : 'bg-gray-50 border-gray-200 text-gray-600 hover:border-gray-300'
                                    }`}
                                >
                                    {isChecked ? (
                                        <FaCheckSquare className="text-blue-600" size={12} />
                                    ) : (
                                        <FaSquare className="text-gray-300" size={12} />
                                    )}
                                    <span>{h.name} ({h.code})</span>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Error banner if any */}
            {error && !loading && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-700 flex items-center justify-between">
                    <span>{error}</span>
                    <button onClick={fetchMenu} className="underline text-red-800 hover:text-red-900 cursor-pointer">Retry</button>
                </div>
            )}

            {/* 3. Main Weekly Menu Matrix (DAY as ROWS, MEALS as COLUMNS) — NO HORIZONTAL SCROLL */}
            <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
                <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                    <div className="flex items-center gap-2">
                        <h2 className="text-xs font-black uppercase tracking-wider text-gray-700">
                            Weekly Dining Matrix
                        </h2>
                        <span className="text-xs text-gray-400 font-medium">
                            (7 Days × 4 Meal Periods)
                        </span>
                    </div>
                    <span className="text-[11px] text-gray-500 font-semibold">
                        Click any meal cell to edit items & notes
                    </span>
                </div>

                {loading ? (
                    <div className="py-20 text-center text-gray-400">
                        <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                        <p className="text-xs font-bold text-gray-500">Loading weekly menu schedule...</p>
                    </div>
                ) : (
                    /* Desktop / Laptop Table Layout: Fits 100% width with NO horizontal scrolling */
                    <div className="w-full">
                        <table className="w-full table-fixed text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/80 border-b border-gray-200/80">
                                    <th className="w-[14%] py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px]">
                                        Day
                                    </th>
                                    {MEALS.map(meal => (
                                        <th key={meal} className="w-[21.5%] py-2.5 px-3 text-gray-600 font-black uppercase tracking-wider text-[10px] border-l border-gray-100">
                                            {meal}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {DAYS.map((dayName, di) => {
                                    const dayStyle = DAY_COLOR_STYLES[dayName] || DAY_COLOR_STYLES.Sunday;

                                    return (
                                        <tr key={dayName} className={`transition-colors ${dayStyle.rowTint}`}>
                                            {/* Day Column with deterministic subtle tint & badge */}
                                            <td className={`p-3 align-top ${dayStyle.headerBg} border-r border-gray-100/80`}>
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`w-2 h-2 rounded-full ${dayStyle.dotColor} shrink-0`} />
                                                        <span className="font-black text-gray-900 text-xs tracking-tight">
                                                            {dayName}
                                                        </span>
                                                    </div>
                                                    <span className={`inline-block px-1.5 py-0.5 text-[9px] font-bold rounded border ${dayStyle.badgeBg}`}>
                                                        Day {di + 1}
                                                    </span>
                                                </div>
                                            </td>

                                            {/* Meal Columns: Breakfast, Lunch, Snacks, Dinner */}
                                            {MEALS.map(meal => {
                                                const entry = entryFor(di, meal);
                                                const isPublished = entry?.published;

                                                return (
                                                    <td key={meal} className="p-2 align-top border-l border-gray-100">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEdit(di, meal)}
                                                            className={`w-full min-h-[78px] p-2 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer group ${
                                                                entry
                                                                    ? isPublished
                                                                        ? 'bg-emerald-50/40 border-emerald-200/80 hover:bg-emerald-50 hover:border-emerald-300'
                                                                        : 'bg-amber-50/40 border-amber-200/70 hover:bg-amber-50 hover:border-amber-300'
                                                                    : 'bg-gray-50/50 border-dashed border-gray-200 hover:bg-blue-50/40 hover:border-blue-300'
                                                            }`}
                                                        >
                                                            {entry && entry.items.length > 0 ? (
                                                                <div className="w-full space-y-1">
                                                                    <div className="space-y-0.5">
                                                                        {entry.items.slice(0, 3).map((it, i) => (
                                                                            <div key={i} className="text-[11px] font-semibold text-gray-800 leading-tight truncate">
                                                                                {it}
                                                                            </div>
                                                                        ))}
                                                                        {entry.items.length > 3 && (
                                                                            <div className="text-[10px] text-gray-400 font-medium">
                                                                                +{entry.items.length - 3} more
                                                                            </div>
                                                                        )}
                                                                    </div>

                                                                    {entry.note && (
                                                                        <div className="text-[10px] text-gray-500 italic truncate pt-0.5">
                                                                            {entry.note}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <div className="m-auto text-[11px] text-gray-400 font-bold flex items-center gap-1 group-hover:text-blue-600 transition-colors">
                                                                    <FaPlus size={9} />
                                                                    <span>Add</span>
                                                                </div>
                                                            )}

                                                            {/* Cell Footer with independent status indicator */}
                                                            {entry && (
                                                                <div className="pt-1.5 mt-1 border-t border-black/5 flex items-center justify-between text-[10px] w-full">
                                                                    <span className={`font-black ${isPublished ? 'text-emerald-700' : 'text-amber-700'}`}>
                                                                        {isPublished ? 'Published' : 'Draft'}
                                                                    </span>
                                                                    <span className="text-gray-400 text-[9px] group-hover:text-blue-600 font-semibold">
                                                                        Edit
                                                                    </span>
                                                                </div>
                                                            )}
                                                        </button>
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* 4. Compact Meal Edit Modal (AdminModal) */}
            {edit && (
                <AdminModal
                    isOpen={Boolean(edit)}
                    onClose={() => setEdit(null)}
                    title={`${DAYS[edit.dayOfWeek]} · ${edit.meal}`}
                    subtitle="Edit menu items, notes, and hostel scope for this schedule slot."
                    category="MESS MENU"
                    icon={<FaUtensils className="text-blue-600" />}
                    size="md"
                    footer={
                        <div className="flex items-center justify-between w-full">
                            <div>
                                {edit.id ? (
                                    <button
                                        type="button"
                                        onClick={removeEntry}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-xs font-bold transition-all border border-red-200/60 cursor-pointer"
                                    >
                                        <FaTrash size={11} />
                                        <span>Delete</span>
                                    </button>
                                ) : <div />}
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setEdit(null)}
                                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={submit}
                                    disabled={saving}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-60 cursor-pointer"
                                >
                                    <FaCheck size={11} />
                                    <span>{saving ? 'Saving...' : 'Save'}</span>
                                </button>
                            </div>
                        </div>
                    }
                >
                    <form onSubmit={submit} className="space-y-3.5">
                        {/* Scope Selector in Edit Modal */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                                Apply Menu To:
                            </label>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { key: 'all', label: 'All Hostels' },
                                    { key: 'selected', label: 'Selected Hostels' },
                                    { key: 'single', label: 'Single Hostel' }
                                ].map(s => (
                                    <button
                                        key={s.key}
                                        type="button"
                                        onClick={() => setForm({ ...form, scope: s.key })}
                                        className={`py-1.5 px-2 rounded-xl text-xs font-bold border transition-all text-center cursor-pointer ${
                                            form.scope === s.key
                                                ? 'bg-blue-50 border-blue-500 text-blue-700 ring-1 ring-blue-500/20'
                                                : 'bg-gray-50 border-gray-200 text-gray-600 hover:border-gray-300'
                                        }`}
                                    >
                                        {s.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* If single hostel chosen in modal */}
                        {form.scope === 'single' && (
                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                    Hostel
                                </label>
                                <select
                                    value={form.hostel}
                                    onChange={(e) => setForm({ ...form, hostel: e.target.value })}
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-blue-500 outline-none"
                                >
                                    {hostels.map(h => (
                                        <option key={h._id} value={h._id}>{h.name} ({h.code})</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {/* If selected hostels chosen in modal */}
                        {form.scope === 'selected' && (
                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                    Select Applicable Hostels
                                </label>
                                <div className="flex flex-wrap gap-2 p-2 bg-gray-50 rounded-xl border border-gray-200">
                                    {hostels.map(h => {
                                        const isSel = form.hostels.includes(h._id);
                                        return (
                                            <button
                                                key={h._id}
                                                type="button"
                                                onClick={() => {
                                                    const next = isSel
                                                        ? form.hostels.filter(id => id !== h._id)
                                                        : [...form.hostels, h._id];
                                                    setForm({ ...form, hostels: next });
                                                }}
                                                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                                                    isSel
                                                        ? 'bg-blue-600 text-white border-blue-600'
                                                        : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                                                }`}
                                            >
                                                {h.name} ({h.code})
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Menu Items Textarea */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                Menu Items (comma-separated) <span className="text-red-500">*</span>
                            </label>
                            <textarea
                                value={form.itemsInput}
                                onChange={(e) => setForm({ ...form, itemsInput: e.target.value })}
                                rows={3}
                                placeholder="e.g. Poha, Kachori, Tea / Milk, Fresh Fruit"
                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-blue-500 outline-none leading-relaxed"
                                required
                            />
                            <p className="text-[10px] text-gray-400 mt-0.5">Separate individual dishes with commas.</p>
                        </div>

                        {/* Note Input */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                Special Note (optional)
                            </label>
                            <input
                                type="text"
                                value={form.note}
                                onChange={(e) => setForm({ ...form, note: e.target.value })}
                                placeholder="e.g. Served hot with fresh seasonal chutney"
                                className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:bg-white focus:border-blue-500 outline-none"
                            />
                        </div>

                        {/* Immediate Publish Checkbox */}
                        <div className="pt-2 border-t border-gray-100">
                            <label className="flex items-center gap-2.5 text-xs font-bold text-gray-800 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={form.published}
                                    onChange={(e) => setForm({ ...form, published: e.target.checked })}
                                    className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                                <span>Publish this entry immediately</span>
                            </label>
                        </div>
                    </form>
                </AdminModal>
            )}

            {/* 5. Compact Publish Confirmation Dialog (AdminModal) */}
            {publishConfirmOpen && (
                <AdminModal
                    isOpen={publishConfirmOpen}
                    onClose={() => setPublishConfirmOpen(false)}
                    title="Publish Weekly Menu"
                    subtitle="Confirm publication scope for hostel residents."
                    category="CONFIRMATION"
                    icon={<FaBullhorn className="text-blue-600" />}
                    size="md"
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setPublishConfirmOpen(false)}
                                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={publishAll}
                                disabled={publishing}
                                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-60 cursor-pointer"
                            >
                                <FaBullhorn size={11} />
                                <span>{publishing ? 'Publishing...' : 'Confirm Publish'}</span>
                            </button>
                        </>
                    }
                >
                    <div className="space-y-3.5">
                        <div className="p-3.5 bg-blue-50/70 border border-blue-100 rounded-xl text-xs text-blue-900 space-y-1.5">
                            <p className="font-bold flex items-center gap-1.5">
                                <FaInfoCircle className="text-blue-600" />
                                <span>Target Scope</span>
                            </p>
                            <p>
                                You are publishing the menu for: <strong>{scopeDescription}</strong>.
                            </p>
                        </div>

                        <ul className="text-xs text-gray-600 space-y-1.5 pl-4 list-disc">
                            <li>All {menu.length} meal slots in this scope will be marked as <strong>Published</strong>.</li>
                            <li>Hostel students and wardens within this scope will immediately see the updated weekly dining plan.</li>
                            <li>You can still update individual meal slots at any time.</li>
                        </ul>
                    </div>
                </AdminModal>
            )}
        </div>
    );
};

export default HostelMessMenu;