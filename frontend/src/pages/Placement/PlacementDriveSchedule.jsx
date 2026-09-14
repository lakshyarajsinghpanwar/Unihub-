import { useEffect, useState, useCallback, useMemo } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaPlus, FaSpinner, FaEdit, FaTrash, FaCalendarAlt, FaMapMarkedAlt, FaUserGraduate,
    FaExclamationTriangle, FaEye, FaSearch, FaRedo, FaCheckCircle, FaTimes
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    PLACEMENT_API, DRIVE_STATUSES, DRIVE_MODES, StatusPill, formatDate, toDateInput,
    useAuthConfig, StatCard, inputCls, labelCls, btnPrimary, btnGhost, modalBackdrop, modalPanel, EmptyState
} from './PlacementShared';

const emptyForm = {
    company: '', title: '', driveDate: '', startTime: '09:00', endTime: '17:00',
    venue: '', seats: 0, mode: 'On-Campus', rounds: 3, description: '', status: 'Scheduled'
};

const PlacementDriveSchedule = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [drives, setDrives] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [venueData, setVenueData] = useState({ rooms: [], blocked: [] });
    const [loading, setLoading] = useState(true);
    const [modal, setModal] = useState(null);
    const [viewItem, setViewItem] = useState(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState(emptyForm);

    // Filters
    const [search, setSearch] = useState('');
    const [modeFilter, setModeFilter] = useState('ALL');
    const [statusFilter, setStatusFilter] = useState('ALL');

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [drivesRes, coRes, venuesRes] = await Promise.all([
                axios.get(`${PLACEMENT_API}/drives`, config),
                axios.get(`${PLACEMENT_API}/companies`, config),
                axios.get(`${PLACEMENT_API}/venues`, config)
            ]);
            setDrives(Array.isArray(drivesRes.data) ? drivesRes.data : []);
            setCompanies(Array.isArray(coRes.data) ? coRes.data.filter(c => c.status === 'Active') : []);
            setVenueData({
                rooms: venuesRes.data?.rooms || [],
                blocked: venuesRes.data?.blocked || []
            });
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load drive schedule');
        } finally {
            setLoading(false);
        }
    }, [config]);

    useEffect(() => { load(); }, [load]);

    // Metrics calculations
    const now = new Date();
    const upcomingDrives = drives.filter(d => d.status === 'Scheduled' && new Date(d.driveDate) >= now);
    const completedDrives = drives.filter(d => d.status === 'Completed' || (d.status === 'Scheduled' && new Date(d.driveDate) < now));

    // Filtered list
    const filteredDrives = useMemo(() => {
        return drives.filter(d => {
            const matchSearch = !search.trim() ||
                (d.title || '').toLowerCase().includes(search.toLowerCase()) ||
                (d.company?.name || '').toLowerCase().includes(search.toLowerCase()) ||
                (d.venue || '').toLowerCase().includes(search.toLowerCase());
            const matchMode = modeFilter === 'ALL' || d.mode === modeFilter;
            const matchStatus = statusFilter === 'ALL' || d.status === statusFilter;
            return matchSearch && matchMode && matchStatus;
        }).sort((a, b) => new Date(a.driveDate) - new Date(b.driveDate));
    }, [drives, search, modeFilter, statusFilter]);

    const openCreate = () => {
        setForm(emptyForm);
        setModal({ mode: 'create' });
    };

    const openEdit = (d) => {
        setForm({
            company: d.company?._id || d.company || '',
            title: d.title || '',
            driveDate: toDateInput(d.driveDate),
            startTime: d.startTime || '09:00',
            endTime: d.endTime || '17:00',
            venue: d.venue || '',
            seats: d.seats ?? 0,
            mode: d.mode || 'On-Campus',
            rounds: d.rounds ?? 3,
            description: d.description || '',
            status: d.status || 'Scheduled'
        });
        setModal({ mode: 'edit', item: d });
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.company || !form.title.trim() || !form.driveDate) {
            toast.error('Company, title and drive date are required');
            return;
        }

        if (form.mode === 'On-Campus' && !form.venue.trim()) {
            toast.error('Physical venue is required for on-campus drives');
            return;
        }

        if (form.startTime && form.endTime && form.endTime <= form.startTime) {
            toast.error('End time must be after start time');
            return;
        }

        setSaving(true);
        try {
            const payload = { ...form, seats: Math.max(0, Number(form.seats) || 0), rounds: Math.max(1, Number(form.rounds) || 1) };
            if (modal?.mode === 'edit') {
                await axios.patch(`${PLACEMENT_API}/drives/${modal.item._id}`, payload, config);
                toast.success('Drive updated successfully');
            } else {
                await axios.post(`${PLACEMENT_API}/drives`, payload, config);
                toast.success('Drive scheduled successfully');
            }
            setModal(null);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save drive');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (d) => {
        if (!window.confirm(`Are you sure you want to delete drive "${d.title}"?`)) return;
        try {
            await axios.delete(`${PLACEMENT_API}/drives/${d._id}`, config);
            toast.success('Drive removed successfully');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        }
    };

    const blockedForForm = venueData.blocked.filter(b => b.venue && form.venue && b.venue.toLowerCase() === form.venue.toLowerCase());

    return (
        <div className="p-6 space-y-6 max-w-7xl mx-auto">
            {/* Page Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Placement Drive Schedule</h1>
                    <p className="text-xs text-slate-500 mt-0.5">On-campus placement drives ({user?.name || 'Placement Officer'})</p>
                </div>
                <button onClick={openCreate} className={btnPrimary}>
                    <FaPlus className="text-xs" /> Schedule Drive
                </button>
            </div>

            {/* Metric Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Total Drives" value={drives.length} icon={<FaCalendarAlt />} />
                <StatCard label="Upcoming" value={upcomingDrives.length} icon={<FaUserGraduate />} tone="bg-sky-50 text-sky-700 border-sky-200" />
                <StatCard label="Completed" value={completedDrives.length} icon={<FaCheckCircle />} tone="bg-emerald-50 text-emerald-700 border-emerald-200" />
                <StatCard label="Venues in Use" value={venueData.blocked.length} icon={<FaMapMarkedAlt />} tone="bg-amber-50 text-amber-700 border-amber-200" />
            </div>

            {/* Filter Toolbar */}
            <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-2xs">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    <div className="sm:col-span-6 relative">
                        <FaSearch className="absolute left-3 top-2.5 text-slate-400 text-xs" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search by drive title, company, venue..."
                            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                    </div>
                    <div className="sm:col-span-2">
                        <select
                            value={modeFilter}
                            onChange={(e) => setModeFilter(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-700"
                        >
                            <option value="ALL">All Modes</option>
                            {DRIVE_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                        </select>
                    </div>
                    <div className="sm:col-span-2">
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-700"
                        >
                            <option value="ALL">All Statuses</option>
                            {DRIVE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>
                    <div className="sm:col-span-2 flex justify-end">
                        <button onClick={load} className={btnGhost} title="Refresh drives">
                            <FaRedo className={`text-xs ${loading ? 'animate-spin' : ''}`} /> Refresh
                        </button>
                    </div>
                </div>
            </div>

            {/* Venue Availability / Conflict Banner */}
            {venueData.blocked.length > 0 ? (
                <div className="bg-amber-50/60 border border-amber-200/80 rounded-xl p-3.5 shadow-2xs">
                    <div className="flex items-center gap-2 text-amber-800 font-bold text-xs mb-2">
                        <FaExclamationTriangle className="text-amber-600" />
                        <span>Venue Availability Notices ({venueData.blocked.length})</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {venueData.blocked.slice(0, 6).map((b, i) => (
                            <div key={i} className="bg-white/80 border border-amber-200/60 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 flex items-center justify-between">
                                <span className="font-semibold text-slate-800">{b.venue}</span>
                                <span className="text-[11px] text-amber-700">{formatDate(b.date)} · {b.reason}</span>
                            </div>
                        ))}
                    </div>
                </div>
            ) : (
                <div className="bg-slate-50 border border-slate-200/60 rounded-xl px-4 py-2 text-xs text-slate-500 flex items-center gap-2">
                    <FaCheckCircle className="text-emerald-500 text-xs" />
                    <span>All campus placement venues are currently clear and available for scheduling.</span>
                </div>
            )}

            {/* Scheduled Drives Table */}
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
                    <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                        Scheduled Drives ({filteredDrives.length})
                    </span>
                    <span className="text-[11px] text-slate-400 font-medium">Campus hiring schedule</span>
                </div>

                {loading ? (
                    <div className="px-4 py-12 text-center text-slate-400 flex items-center justify-center gap-2">
                        <FaSpinner className="animate-spin text-sm" /> Loading drive schedule…
                    </div>
                ) : filteredDrives.length === 0 ? (
                    <EmptyState icon={FaCalendarAlt} title="No placement drives found" sub="Schedule a placement drive or adjust your search filters." />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                            <thead className="text-[11px] text-slate-500 uppercase bg-slate-50/80 border-b border-slate-200 font-bold">
                                <tr>
                                    <th className="px-4 py-3">Drive</th>
                                    <th className="px-4 py-3">Company</th>
                                    <th className="px-4 py-3">Date &amp; Time</th>
                                    <th className="px-4 py-3">Venue</th>
                                    <th className="px-4 py-3 text-center">Seats</th>
                                    <th className="px-4 py-3">Mode</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredDrives.map(d => (
                                    <tr key={d._id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="px-4 py-3">
                                            <div className="font-semibold text-slate-800">{d.title}</div>
                                            <div className="text-[11px] text-slate-500 mt-0.5">
                                                {d.rounds ? `${d.rounds} evaluation round(s)` : 'Rounds TBD'}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 font-medium text-slate-700">{d.company?.name || '—'}</td>
                                        <td className="px-4 py-3">
                                            <div className="font-semibold text-slate-800">{formatDate(d.driveDate)}</div>
                                            <div className="text-[11px] text-slate-500">{d.startTime} – {d.endTime}</div>
                                        </td>
                                        <td className="px-4 py-3 text-slate-700">{d.venue || '—'}</td>
                                        <td className="px-4 py-3 text-center font-semibold text-slate-700">{d.seats || '—'}</td>
                                        <td className="px-4 py-3">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                                {d.mode}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3"><StatusPill status={d.status} /></td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                    title="View drive details"
                                                    aria-label="View drive details"
                                                    onClick={() => setViewItem(d)}
                                                    className="p-1.5 text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors shadow-2xs"
                                                >
                                                    <FaEye className="text-xs" />
                                                </button>
                                                <button
                                                    title="Edit placement drive"
                                                    aria-label="Edit placement drive"
                                                    onClick={() => openEdit(d)}
                                                    className="p-1.5 text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors shadow-2xs"
                                                >
                                                    <FaEdit className="text-xs" />
                                                </button>
                                                <button
                                                    title="Delete placement drive"
                                                    aria-label="Delete placement drive"
                                                    onClick={() => handleDelete(d)}
                                                    className="p-1.5 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors shadow-2xs"
                                                >
                                                    <FaTrash className="text-xs" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Read-Only Drive Details Modal (FaEye only) */}
            {viewItem && (
                <div className={modalBackdrop}>
                    <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">{viewItem.title}</h2>
                                <p className="text-xs text-slate-500 mt-0.5">{viewItem.company?.name || 'Company'} · {viewItem.mode}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <StatusPill status={viewItem.status} />
                                <button onClick={() => setViewItem(null)} className="text-slate-400 hover:text-slate-700 p-1">
                                    <FaTimes className="text-xs" />
                                </button>
                            </div>
                        </div>
                        <div className="p-5 space-y-4 overflow-y-auto text-xs text-slate-700">
                            <div className="grid grid-cols-2 gap-3">
                                <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg">
                                    <div className="text-[10px] font-bold uppercase text-slate-400">Date &amp; Timing</div>
                                    <div className="font-bold text-slate-800 mt-0.5">{formatDate(viewItem.driveDate)}</div>
                                    <div className="text-slate-500">{viewItem.startTime} – {viewItem.endTime}</div>
                                </div>
                                <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg">
                                    <div className="text-[10px] font-bold uppercase text-slate-400">Venue &amp; Mode</div>
                                    <div className="font-bold text-slate-800 mt-0.5">{viewItem.venue || 'TBD'}</div>
                                    <div className="text-slate-500">{viewItem.mode}</div>
                                </div>
                                <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg">
                                    <div className="text-[10px] font-bold uppercase text-slate-400">Seating Capacity</div>
                                    <div className="font-bold text-slate-800 mt-0.5">{viewItem.seats ? `${viewItem.seats} candidates` : 'Unspecified'}</div>
                                </div>
                                <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg">
                                    <div className="text-[10px] font-bold uppercase text-slate-400">Rounds</div>
                                    <div className="font-bold text-slate-800 mt-0.5">{viewItem.rounds ? `${viewItem.rounds} round(s)` : '1'}</div>
                                </div>
                            </div>
                            {viewItem.description && (
                                <div className="border-t border-slate-200 pt-3">
                                    <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Drive Description</div>
                                    <p className="text-slate-600 whitespace-pre-wrap leading-relaxed">{viewItem.description}</p>
                                </div>
                            )}
                        </div>
                        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
                            <button onClick={() => setViewItem(null)} className={btnGhost}>Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Schedule / Edit Drive Modal */}
            {modal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">{modal.mode === 'edit' ? 'Edit Placement Drive' : 'Schedule Placement Drive'}</h2>
                                <p className="text-xs text-slate-500 mt-0.5">Configure corporate drive details, timing and venue</p>
                            </div>
                            <button onClick={() => setModal(null)} className="text-slate-400 hover:text-slate-700">
                                <FaTimes className="text-xs" />
                            </button>
                        </div>

                        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
                            {/* SECTION 1 — Drive Details */}
                            <div>
                                <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-3">1. Drive Details</div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className={labelCls}>Company *</label>
                                        <select required value={form.company} onChange={e => setForm({ ...form, company: e.target.value })} className={inputCls}>
                                            <option value="">Select company</option>
                                            {(companies || []).map(c => <option key={c._id} value={c._id}>{c.name}{c.location ? ` — ${c.location}` : ''}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className={labelCls}>Drive Title *</label>
                                        <input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. TCS Riff Campus Drive 2026" className={inputCls} />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Drive Date *</label>
                                        <input required type="date" value={form.driveDate} onChange={e => setForm({ ...form, driveDate: e.target.value })} className={inputCls} />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Mode</label>
                                        <select value={form.mode} onChange={e => setForm({ ...form, mode: e.target.value })} className={inputCls}>
                                            {DRIVE_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* SECTION 2 — Time & Capacity */}
                            <div className="border-t border-slate-200 pt-4">
                                <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-3">2. Time &amp; Capacity</div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                    <div>
                                        <label className={labelCls}>Start Time *</label>
                                        <input required type="time" value={form.startTime} onChange={e => setForm({ ...form, startTime: e.target.value })} className={inputCls} />
                                    </div>
                                    <div>
                                        <label className={labelCls}>End Time *</label>
                                        <input required type="time" value={form.endTime} onChange={e => setForm({ ...form, endTime: e.target.value })} className={inputCls} />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Seats / Capacity</label>
                                        <input type="number" min="0" value={form.seats} onChange={e => setForm({ ...form, seats: e.target.value })} className={inputCls} />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Evaluation Rounds</label>
                                        <input type="number" min="1" max="10" value={form.rounds} onChange={e => setForm({ ...form, rounds: e.target.value })} className={inputCls} />
                                    </div>
                                </div>
                            </div>

                            {/* SECTION 3 — Status & Venue */}
                            <div className="border-t border-slate-200 pt-4">
                                <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-3">3. Status &amp; Venue</div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className={labelCls}>Status</label>
                                        <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className={inputCls}>
                                            {DRIVE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className={labelCls}>Venue {form.mode === 'On-Campus' ? '*' : ''}</label>
                                        <input
                                            value={form.venue}
                                            list="placement-venues"
                                            onChange={e => setForm({ ...form, venue: e.target.value })}
                                            placeholder={form.mode === 'Virtual' ? 'Virtual / Online link' : 'e.g. Placement Hall 1, Seminar Hall'}
                                            className={inputCls}
                                        />
                                        <datalist id="placement-venues">
                                            {(venueData.rooms || []).map(r => <option key={r._id} value={r.label} />)}
                                        </datalist>
                                    </div>
                                </div>
                                {blockedForForm.length > 0 && (
                                    <div className="mt-2 text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                                        <span className="font-bold">Venue notice:</span> This venue has prior bookings on:
                                        {blockedForForm.map((b, i) => (
                                            <div key={i} className="mt-0.5">• {formatDate(b.date)} — {b.reason}</div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* SECTION 4 — Description */}
                            <div className="border-t border-slate-200 pt-4">
                                <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-2">4. Description &amp; Instructions</div>
                                <textarea
                                    value={form.description}
                                    onChange={e => setForm({ ...form, description: e.target.value })}
                                    rows="3"
                                    placeholder="Special instructions for students, required documents, dress code..."
                                    className={inputCls}
                                />
                            </div>

                            {/* Sticky Modal Footer */}
                            <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5 sticky bottom-0 bg-white">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin text-xs" />}
                                    {modal.mode === 'edit' ? 'Save Changes' : 'Schedule Drive'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PlacementDriveSchedule;