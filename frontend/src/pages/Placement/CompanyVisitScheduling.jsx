import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaPlus, FaSpinner, FaEdit, FaTrash, FaBus, FaHandshake, FaCheckCircle, FaCalendarAlt
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    PLACEMENT_API, VISIT_STATUSES, VEHICLE_TYPES, StatusPill, formatDate, toDateInput,
    useAuthConfig, StatCard, inputCls, labelCls, btnPrimary, btnGhost, modalBackdrop, modalPanel, EmptyState
} from './PlacementShared';

const emptyForm = {
    company: '', purpose: 'Recruitment', visitDate: '', startTime: '09:00', endTime: '17:00',
    venue: '', agenda: '', expectedAttendees: 20, status: 'Proposed',
    contactPerson: { name: '', email: '', phone: '', designation: '' },
    convenor: '', convenorContact: '', coordinator: '', notes: ''
};

const emptyTransport = {
    pickupLocation: 'Campus Main Gate', dropLocation: '', approximateArrivalTime: '', approximateDepartureTime: '',
    requiredSeating: 20, preferredVehicleType: 'Bus', driverPhone: '', notes: ''
};

const CompanyVisitScheduling = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [visits, setVisits] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [venueData, setVenueData] = useState({ rooms: [], blocked: [] });
    const [transportMap, setTransportMap] = useState({});
    const [loading, setLoading] = useState(true);
    const [modal, setModal] = useState(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [transportModal, setTransportModal] = useState(null);
    const [transportForm, setTransportForm] = useState(emptyTransport);
    const [transportSaving, setTransportSaving] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [visitsRes, coRes, venuesRes, trRes] = await Promise.all([
                axios.get(`${PLACEMENT_API}/visits`, config),
                axios.get(`${PLACEMENT_API}/companies`, config),
                axios.get(`${PLACEMENT_API}/venues`, config),
                axios.get(`${PLACEMENT_API}/transport-requests`, config).catch(() => ({ data: [] }))
            ]);
            setVisits(Array.isArray(visitsRes.data) ? visitsRes.data : []);
            setCompanies(Array.isArray(coRes.data) ? coRes.data.filter(c => c.status === 'Active') : []);
            setVenueData({
                rooms: venuesRes.data?.rooms || [],
                blocked: venuesRes.data?.blocked || []
            });
            const map = {};
            (Array.isArray(trRes.data) ? trRes.data : []).forEach(t => {
                const vid = t.visit?._id || t.visit;
                if (vid) map[vid] = t;
            });
            setTransportMap(map);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load company visits');
        } finally {
            setLoading(false);
        }
    }, [config]);

    useEffect(() => { load(); }, [load]);

    const upcoming = visits.filter(v => ['Proposed', 'Confirmed'].includes(v.status)).sort((a, b) => new Date(a.visitDate) - new Date(b.visitDate));
    const past = visits.filter(v => ['Completed', 'Cancelled'].includes(v.status));

    const openCreate = () => {
        setForm(emptyForm);
        setModal({ mode: 'create' });
    };

    const openEdit = (v) => {
        setForm({
            company: v.company?._id || v.company || '',
            purpose: v.purpose || 'Recruitment',
            visitDate: toDateInput(v.visitDate),
            startTime: v.startTime || '09:00',
            endTime: v.endTime || '17:00',
            venue: v.venue || '',
            agenda: v.agenda || '',
            expectedAttendees: v.expectedAttendees ?? 20,
            status: v.status || 'Proposed',
            contactPerson: {
                name: v.contactPerson?.name || '',
                email: v.contactPerson?.email || '',
                phone: v.contactPerson?.phone || '',
                designation: v.contactPerson?.designation || ''
            },
            convenor: v.convenor || '',
            convenorContact: v.convenorContact || '',
            coordinator: v.coordinator || '',
            notes: v.notes || ''
        });
        setModal({ mode: 'edit', item: v });
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.company || !form.visitDate) {
            toast.error('Company and visit date are required');
            return;
        }
        setSaving(true);
        try {
            if (modal?.mode === 'edit') {
                await axios.patch(`${PLACEMENT_API}/visits/${modal.item._id}`, form, config);
                toast.success('Visit updated');
            } else {
                await axios.post(`${PLACEMENT_API}/visits`, form, config);
                toast.success('Company visit scheduled');
            }
            setModal(null);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save visit');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (v) => {
        if (!window.confirm(`Delete the visit for ${v.company?.name}?`)) return;
        try {
            await axios.delete(`${PLACEMENT_API}/visits/${v._id}`, config);
            toast.success('Visit removed');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        }
    };

    const openTransport = (v) => {
        setTransportForm({ ...emptyTransport });
        setTransportModal({ item: v });
    };

    const submitTransport = async (e) => {
        e.preventDefault();
        setTransportSaving(true);
        try {
            const res = await axios.post(`${PLACEMENT_API}/visits/${transportModal.item._id}/transport`, transportForm, config);
            toast.success('Transport request forwarded to the Transport Manager');
            setTransportModal(null);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to raise transport request');
        } finally {
            setTransportSaving(false);
        }
    };

    const blockedForForm = venueData.blocked.filter(b => b.venue === form.venue);

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Company Visit Scheduling</h1>
                    <p className="text-sm text-gray-500">Recruiter visits and their transport coordination ({user?.name || ''})</p>
                </div>
                <button onClick={openCreate} className={btnPrimary}><FaPlus /> Schedule Visit</button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Upcoming Visits" value={upcoming.length} icon={<FaHandshake />} />
                <StatCard label="Confirmed" value={visits.filter(v => v.status === 'Confirmed').length} icon={<FaCheckCircle />} tone="bg-emerald-50 text-emerald-600" />
                <StatCard label="Transport Requests" value={Object.keys(transportMap).length} icon={<FaBus />} tone="bg-sky-50 text-sky-600" />
                <StatCard label="Completed" value={past.length} icon={<FaCalendarAlt />} tone="bg-amber-50 text-amber-600" />
            </div>

            <div className="bg-white border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">Upcoming Visits ({upcoming.length})</div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-gray-400">Loading visits…</div>
                ) : upcoming.length === 0 ? (
                    <EmptyState icon={FaHandshake} title="No upcoming company visits" sub="Schedule a recruiter visit to coordinate the contact face." />
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                <th className="px-4 py-3">Company</th>
                                <th className="px-4 py-3">Visit</th>
                                <th className="px-4 py-3">Agenda</th>
                                <th className="px-4 py-3">Contact</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Transport</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {upcoming.map(v => {
                                const tr = transportMap[v._id];
                                return (
                                    <tr key={v._id} className="border-b hover:bg-gray-50">
                                        <td className="px-4 py-3">
                                            <div className="font-semibold text-gray-800">{v.company?.name || '—'}</div>
                                            <div className="text-xs text-gray-400">{v.company?.location || ''}</div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div>{formatDate(v.visitDate)}</div>
                                            <div className="text-xs text-gray-400">{v.startTime} – {v.endTime} · {v.venue || 'TBD'}</div>
                                        </td>
                                        <td className="px-4 py-3 max-w-xs">
                                            <div className="text-gray-700">{v.agenda || '—'}</div>
                                            <div className="text-xs text-gray-400">Purpose: {v.purpose || '—'} · {(v.expectedAttendees ?? 0) > 0 && `${v.expectedAttendees} attendees`}</div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="font-medium">{v.contactPerson?.name || '—'}</div>
                                            <div className="text-xs text-gray-400">
                                                {v.contactPerson?.phone ? `${v.contactPerson.phone}` : ''}
                                                {v.contactPerson?.email ? ` · ${v.contactPerson.email}` : ''}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3"><StatusPill status={v.status} /></td>
                                        <td className="px-4 py-3">
                                            {tr ? (
                                                <div>
                                                    <StatusPill status={tr.status} />
                                                    {tr.status === 'Approved' && tr.assignedVehicleNumber && (
                                                        <div className="text-xs text-gray-500 mt-1">{tr.assignedVehicleNumber}{tr.assignedDriver ? ' · ' + tr.assignedDriver : ''}</div>
                                                    )}
                                                </div>
                                            ) : (
                                                <button onClick={() => openTransport(v)} className={`${btnPrimary} !px-3 !py-1.5 !text-xs`}>
                                                    <FaBus /> Request Transport
                                                </button>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button title="Edit" onClick={() => openEdit(v)} className="p-2 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md"><FaEdit /></button>
                                                <button title="Delete" onClick={() => handleDelete(v)} className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"><FaTrash /></button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

            {past.length > 0 && (
                <div className="bg-white border rounded-xl overflow-hidden">
                    <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">Past Visits ({past.length})</div>
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                <th className="px-4 py-3">Company</th>
                                <th className="px-4 py-3">Date</th>
                                <th className="px-4 py-3">Agenda</th>
                                <th className="px-4 py-3">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {past.map(v => (
                                <tr key={v._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3 font-semibold text-gray-800">{v.company?.name || '—'}</td>
                                    <td className="px-4 py-3">{formatDate(v.visitDate)}</td>
                                    <td className="px-4 py-3 text-gray-600">{v.agenda || '—'}</td>
                                    <td className="px-4 py-3"><StatusPill status={v.status} /></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {modal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold text-gray-800">{modal.mode === 'edit' ? 'Edit Company Visit' : 'Schedule Company Visit'}</h2>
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
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className={labelCls}>Visit Date *</label>
                                    <input required type="date" value={form.visitDate} onChange={e => setForm({ ...form, visitDate: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Status</label>
                                    <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className={inputCls}>
                                        {VISIT_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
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
                                    <label className={labelCls}>Purpose</label>
                                    <select value={form.purpose} onChange={e => setForm({ ...form, purpose: e.target.value })} className={inputCls}>
                                        <option value="Recruitment">Recruitment</option>
                                        <option value="Pre-Placement Talk">Pre-Placement Talk</option>
                                        <option value="Interview">Interview</option>
                                        <option value="Internship">Internship</option>
                                        <option value="Industry Collaboration">Industry Collaboration</option>
                                        <option value="Workshop">Workshop</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Expected Attendees</label>
                                    <input type="number" min="0" value={form.expectedAttendees} onChange={e => setForm({ ...form, expectedAttendees: e.target.value })} className={inputCls} />
                                </div>
                            </div>
                            <div>
                                <label className={labelCls}>Venue</label>
                                <input value={form.venue} list="placement-visit-venues" onChange={e => setForm({ ...form, venue: e.target.value })} placeholder="Venue name or room" className={inputCls} />
                                <datalist id="placement-visit-venues">
                                    {(venueData.rooms || []).map(r => <option key={r._id} value={r.label} />)}
                                </datalist>
                                {blockedForForm.length > 0 && (
                                    <div className="mt-2 text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                                        This venue is already booked on:
                                        {blockedForForm.map((b, i) => <div key={i}>• {formatDate(b.date)} — {b.reason}</div>)}
                                    </div>
                                )}
                            </div>
                            <div>
                                <label className={labelCls}>Agenda</label>
                                <textarea value={form.agenda} onChange={e => setForm({ ...form, agenda: e.target.value })} rows="2" className={inputCls} />
                            </div>
                            <div className="bg-gray-50 rounded-lg p-4 border space-y-3">
                                <div className="text-xs font-bold text-gray-500 uppercase">Contact Person</div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div><label className={labelCls}>Name</label><input value={form.contactPerson.name} onChange={e => setForm({ ...form, contactPerson: { ...form.contactPerson, name: e.target.value } })} className={inputCls} /></div>
                                    <div><label className={labelCls}>Designation</label><input value={form.contactPerson.designation} onChange={e => setForm({ ...form, contactPerson: { ...form.contactPerson, designation: e.target.value } })} className={inputCls} /></div>
                                    <div><label className={labelCls}>Email</label><input type="email" value={form.contactPerson.email} onChange={e => setForm({ ...form, contactPerson: { ...form.contactPerson, email: e.target.value } })} className={inputCls} /></div>
                                    <div><label className={labelCls}>Phone</label><input value={form.contactPerson.phone} onChange={e => setForm({ ...form, contactPerson: { ...form.contactPerson, phone: e.target.value } })} className={inputCls} /></div>
                                    <div><label className={labelCls}>Convener</label><input value={form.convenor} onChange={e => setForm({ ...form, convenor: e.target.value })} className={inputCls} /></div>
                                    <div><label className={labelCls}>Convener Contact</label><input value={form.convenorContact} onChange={e => setForm({ ...form, convenorContact: e.target.value })} className={inputCls} /></div>
                                    <div><label className={labelCls}>Campus Coordinator</label><input value={form.coordinator} onChange={e => setForm({ ...form, coordinator: e.target.value })} className={inputCls} /></div>
                                </div>
                            </div>
                            <div>
                                <label className={labelCls}>Notes</label>
                                <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows="2" className={inputCls} />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin" />} {modal.mode === 'edit' ? 'Save Changes' : 'Schedule Visit'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {transportModal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between mb-1">
                            <h2 className="text-lg font-bold text-gray-800">Request Transport <span className="text-sm font-normal text-gray-400">→ Transport Manager</span></h2>
                            <button onClick={() => setTransportModal(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <div className="text-sm text-gray-500 mb-4">
                            {transportModal.item.company?.name} visit on {formatDate(transportModal.item.visitDate)} · {transportModal.item.venue || transportModal.item.startTime || ''}
                        </div>
                        <form onSubmit={submitTransport} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className={labelCls}>Approximation · Arrival Time</label>
                                    <input type="time" value={transportForm.approximateArrivalTime} onChange={e => setTransportForm({ ...transportForm, approximateArrivalTime: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Approximation · Departure Time</label>
                                    <input type="time" value={transportForm.approximateDepartureTime} onChange={e => setTransportForm({ ...transportForm, approximateDepartureTime: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Pickup Location</label>
                                    <input value={transportForm.pickupLocation} onChange={e => setTransportForm({ ...transportForm, pickupLocation: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Drop Location</label>
                                    <input value={transportForm.dropLocation} onChange={e => setTransportForm({ ...transportForm, dropLocation: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Required Seating</label>
                                    <input type="number" min="1" value={transportForm.requiredSeating} onChange={e => setTransportForm({ ...transportForm, requiredSeating: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Vehicle Type</label>
                                    <select value={transportForm.preferredVehicleType} onChange={e => setTransportForm({ ...transportForm, preferredVehicleType: e.target.value })} className={inputCls}>
                                        {VEHICLE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Driver Phone (if known)</label>
                                    <input value={transportForm.driverPhone} onChange={e => setTransportForm({ ...transportForm, driverPhone: e.target.value })} className={inputCls} />
                                </div>
                            </div>
                            <div>
                                <label className={labelCls}>Notes</label>
                                <textarea value={transportForm.notes} onChange={e => setTransportForm({ ...transportForm, notes: e.target.value })} rows="2" className={inputCls} />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setTransportModal(null)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={transportSaving} className={btnPrimary}>
                                    {transportSaving && <FaSpinner className="animate-spin" />} <FaBus /> Request Transport
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CompanyVisitScheduling;