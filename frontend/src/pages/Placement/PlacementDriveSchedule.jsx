import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaPlus, FaSpinner, FaEdit, FaTrash, FaCalendarAlt, FaMapMarkedAlt, FaUserGraduate,
    FaExclamationTriangle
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
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState(emptyForm);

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

    const upcoming = drives.filter(d => d.status === 'Scheduled' && new Date(d.driveDate) >= new Date()).sort((a, b) => new Date(a.driveDate) - new Date(b.driveDate));
    const completed = drives.filter(d => d.status === 'Completed' || d.status === 'Cancelled' || (d.status === 'Scheduled' && new Date(d.driveDate) < new Date()));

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
        setSaving(true);
        try {
            const payload = { ...form, seats: Number(form.seats) || 0, rounds: Number(form.rounds) || 1 };
            if (modal?.mode === 'edit') {
                await axios.patch(`${PLACEMENT_API}/drives/${modal.item._id}`, payload, config);
                toast.success('Drive updated');
            } else {
                await axios.post(`${PLACEMENT_API}/drives`, payload, config);
                toast.success('Drive scheduled');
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
        if (!window.confirm(`Delete drive "${d.title}"?`)) return;
        try {
            await axios.delete(`${PLACEMENT_API}/drives/${d._id}`, config);
            toast.success('Drive removed');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        }
    };

    const blockedForForm = venueData.blocked.filter(b => b.venue === form.venue);

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Placement Drive Schedule</h1>
                    <p className="text-sm text-gray-500">On-campus placement drives ({user?.name || ''})</p>
                </div>
                <button onClick={openCreate} className={btnPrimary}><FaPlus /> Schedule Drive</button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Total Drives" value={drives.length} icon={<FaCalendarAlt />} />
                <StatCard label="Upcoming" value={upcoming.length} icon={<FaUserGraduate />} tone="bg-sky-50 text-sky-600" />
                <StatCard label="Completed" value={completed.length} icon={<FaCalendarAlt />} tone="bg-emerald-50 text-emerald-600" />
                <StatCard label="Venues in Use" value={venueData.blocked.length} icon={<FaMapMarkedAlt />} tone="bg-amber-50 text-amber-600" />
            </div>

            {venueData.blocked.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <div className="flex items-center gap-2 text-amber-700 font-bold text-sm mb-2">
                        <FaExclamationTriangle /> Venue availability alerts
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 text-xs text-amber-700">
                        {venueData.blocked.slice(0, 12).map((b, i) => (
                            <div key={i} className="bg-white/60 border border-amber-100 rounded-lg px-3 py-2">
                                <span className="font-semibold">{b.venue}</span> — {formatDate(b.date)} ({b.reason})
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="bg-white border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">Upcoming Drives ({upcoming.length})</div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-gray-400">Loading schedule…</div>
                ) : upcoming.length === 0 ? (
                    <EmptyState icon={FaCalendarAlt} title="No upcoming drives" sub="Schedule a placement drive to begin." />
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                <th className="px-4 py-3">Drive</th>
                                <th className="px-4 py-3">Company</th>
                                <th className="px-4 py-3">Date &amp; Time</th>
                                <th className="px-4 py-3">Venue</th>
                                <th className="px-4 py-3">Seats</th>
                                <th className="px-4 py-3">Mode</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {upcoming.map(d => (
                                <tr key={d._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-gray-800">{d.title}</div>
                                        <div className="text-xs text-gray-400">{d.rounds ? `${d.rounds} round(s)` : ''}</div>
                                    </td>
                                    <td className="px-4 py-3 font-medium">{d.company?.name || '—'}</td>
                                    <td className="px-4 py-3">
                                        <div>{formatDate(d.driveDate)}</div>
                                        <div className="text-xs text-gray-400">{d.startTime} – {d.endTime}</div>
                                    </td>
                                    <td className="px-4 py-3">{d.venue || '—'}</td>
                                    <td className="px-4 py-3">{d.seats ?? '—'}</td>
                                    <td className="px-4 py-3">{d.mode}</td>
                                    <td className="px-4 py-3"><StatusPill status={d.status} /></td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <button title="Edit" onClick={() => openEdit(d)} className="p-2 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md"><FaEdit /></button>
                                            <button title="Delete" onClick={() => handleDelete(d)} className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"><FaTrash /></button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {modal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold text-gray-800">{modal.mode === 'edit' ? 'Edit Drive' : 'Schedule Drive'}</h2>
                            <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <form onSubmit={handleSave} className="space-y-4">
                            <div>
                                <label className={labelCls}>Company *</label>
                                <select required value={form.company} onChange={e => setForm({ ...form, company: e.target.value })} className={inputCls}>
                                    <option value="">Select company</option>
                                    {(companies || []).map(c => <option key={c._id} value={c._id}>{c.name}{c.location ? ' — ' + c.location : ''}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className={labelCls}>Drive Title *</label>
                                <input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. TecPro Campus Drive 2026" className={inputCls} />
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                                <div>
                                    <label className={labelCls}>Start Time</label>
                                    <input type="time" value={form.startTime} onChange={e => setForm({ ...form, startTime: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>End Time</label>
                                    <input type="time" value={form.endTime} onChange={e => setForm({ ...form, endTime: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Seats</label>
                                    <input type="number" min="0" value={form.seats} onChange={e => setForm({ ...form, seats: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Rounds</label>
                                    <input type="number" min="1" value={form.rounds} onChange={e => setForm({ ...form, rounds: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Status</label>
                                    <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className={inputCls}>
                                        {DRIVE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className={labelCls}>Venue</label>
                                <input value={form.venue} list="placement-venues" onChange={e => setForm({ ...form, venue: e.target.value })} placeholder="Venue name or room, e.g. Seminar Hall 1" className={inputCls} />
                                <datalist id="placement-venues">
                                    {(venueData.rooms || []).map(r => <option key={r._id} value={r.label} />)}
                                </datalist>
                                {blockedForForm.length > 0 && (
                                    <div className="mt-2 text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                                        This venue is already booked on the following dates:
                                        {blockedForForm.map((b, i) => <div key={i}>• {formatDate(b.date)} — {b.reason}</div>)}
                                    </div>
                                )}
                            </div>
                            <div>
                                <label className={labelCls}>Description</label>
                                <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows="2" className={inputCls} />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin" />} {modal.mode === 'edit' ? 'Save Changes' : 'Schedule Drive'}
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