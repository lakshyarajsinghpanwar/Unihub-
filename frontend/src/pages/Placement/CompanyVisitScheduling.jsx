import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaPlus, FaSpinner, FaEdit, FaTrash, FaBus, FaHandshake, FaCheckCircle, FaCalendarAlt, FaEye, FaSyncAlt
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
    const [viewItem, setViewItem] = useState(null);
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
        if (!form.company) {
            toast.error('Please select a company');
            return;
        }
        if (!form.visitDate) {
            toast.error('Visit date is required');
            return;
        }
        if (!form.startTime || !form.endTime) {
            toast.error('Start time and end time are required');
            return;
        }
        if (form.endTime <= form.startTime) {
            toast.error('End time must be later than start time');
            return;
        }
        const attendees = Number(form.expectedAttendees);
        if (isNaN(attendees) || attendees < 0) {
            toast.error('Expected attendees must be a non-negative number');
            return;
        }
        if (form.contactPerson?.email && !/^\S+@\S+\.\S+$/.test(form.contactPerson.email)) {
            toast.error('Please enter a valid email address for the contact person');
            return;
        }

        setSaving(true);
        try {
            const payload = {
                ...form,
                expectedAttendees: attendees
            };
            if (modal?.mode === 'edit') {
                await axios.patch(`${PLACEMENT_API}/visits/${modal.item._id}`, payload, config);
                toast.success('Company visit updated');
            } else {
                await axios.post(`${PLACEMENT_API}/visits`, payload, config);
                toast.success('Company visit scheduled successfully');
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
        if (!window.confirm(`Delete company visit for ${v.company?.name || 'this company'} on ${formatDate(v.visitDate)}?`)) return;
        try {
            await axios.delete(`${PLACEMENT_API}/visits/${v._id}`, config);
            toast.success('Company visit removed');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        }
    };

    const openTransport = (v) => {
        setTransportForm({
            ...emptyTransport,
            pickupLocation: 'Campus Main Gate',
            approximateArrivalTime: v.startTime || '09:00',
            approximateDepartureTime: v.endTime || '17:00',
            requiredSeating: v.expectedAttendees > 0 ? v.expectedAttendees : 10
        });
        setTransportModal({ item: v });
    };

    const submitTransport = async (e) => {
        e.preventDefault();
        const seating = Number(transportForm.requiredSeating);
        if (isNaN(seating) || seating < 1) {
            toast.error('Required seating must be at least 1');
            return;
        }
        setTransportSaving(true);
        try {
            await axios.post(`${PLACEMENT_API}/visits/${transportModal.item._id}/transport`, {
                ...transportForm,
                requiredSeating: seating
            }, config);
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
            {/* Page Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Company Visit Scheduling</h1>
                    <p className="text-sm text-slate-500">Recruiter visits and campus transport coordination ({user?.name || 'Placement Officer'})</p>
                </div>
                <div className="flex items-center gap-2">
                    <button onClick={load} className={btnGhost} title="Refresh visits" aria-label="Refresh visits">
                        <FaSyncAlt className="text-xs text-slate-500" /> Refresh
                    </button>
                    <button onClick={openCreate} className={btnPrimary}>
                        <FaPlus className="text-xs" /> Schedule Visit
                    </button>
                </div>
            </div>

            {/* Summary Metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Upcoming Visits" value={upcoming.length} icon={<FaHandshake />} tone="bg-indigo-50 text-indigo-700 border-indigo-200" />
                <StatCard label="Confirmed" value={visits.filter(v => v.status === 'Confirmed').length} icon={<FaCheckCircle />} tone="bg-emerald-50 text-emerald-700 border-emerald-200" />
                <StatCard label="Transport Requests" value={Object.keys(transportMap).length} icon={<FaBus />} tone="bg-sky-50 text-sky-700 border-sky-200" />
                <StatCard label="Completed / Past" value={past.length} icon={<FaCalendarAlt />} tone="bg-amber-50 text-amber-700 border-amber-200" />
            </div>

            {/* Upcoming Visits Table */}
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-50/70">
                    <h3 className="font-bold text-slate-800 text-sm">Upcoming Visits ({upcoming.length})</h3>
                    <span className="text-xs text-slate-500 font-medium">Scheduled corporate campus visits</span>
                </div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-slate-400">Loading visits…</div>
                ) : upcoming.length === 0 ? (
                    <EmptyState icon={FaHandshake} title="No upcoming company visits" sub="Schedule a recruiter visit to coordinate the campus contact face." />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b bg-slate-50/80 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                                    <th className="px-4 py-3">Company</th>
                                    <th className="px-4 py-3">Visit Schedule</th>
                                    <th className="px-4 py-3 min-w-[220px]">Agenda &amp; Purpose</th>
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
                                        <tr key={v._id} className="border-b hover:bg-slate-50/60 transition-colors align-top">
                                            <td className="px-4 py-3">
                                                <div className="font-semibold text-slate-800">{v.company?.name || '—'}</div>
                                                <div className="text-xs text-slate-400 mt-0.5">{v.company?.location || ''}</div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="font-semibold text-slate-800">{formatDate(v.visitDate)}</div>
                                                <div className="text-xs text-slate-500 mt-0.5">{v.startTime} – {v.endTime}</div>
                                                <div className="text-xs text-slate-400 mt-0.5 font-medium">{v.venue || 'Venue TBD'}</div>
                                            </td>
                                            <td className="px-4 py-3 max-w-xs">
                                                <div className="text-slate-700 line-clamp-2">{v.agenda || '—'}</div>
                                                <div className="text-xs text-slate-400 mt-1">
                                                    Purpose: <span className="font-medium text-slate-600">{v.purpose || 'Recruitment'}</span>
                                                    {(v.expectedAttendees ?? 0) > 0 && ` · ${v.expectedAttendees} attendees`}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="font-semibold text-slate-800">{v.contactPerson?.name || '—'}</div>
                                                {v.contactPerson?.designation && (
                                                    <div className="text-xs text-slate-500">{v.contactPerson.designation}</div>
                                                )}
                                                <div className="text-xs text-slate-400 mt-0.5">
                                                    {v.contactPerson?.phone ? `${v.contactPerson.phone}` : ''}
                                                    {v.contactPerson?.email ? ` · ${v.contactPerson.email}` : ''}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3"><StatusPill status={v.status} /></td>
                                            <td className="px-4 py-3">
                                                {tr ? (
                                                    <div className="space-y-1">
                                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                                            tr.status === 'Approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                            tr.status === 'Pending' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                                            tr.status === 'Rejected' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                                            'bg-slate-100 text-slate-600 border-slate-200'
                                                        }`}>
                                                            {tr.status === 'Pending' ? 'Transport Requested' :
                                                             tr.status === 'Approved' ? 'Transport Allocated' :
                                                             tr.status === 'Rejected' ? 'Transport Rejected' : tr.status}
                                                        </span>
                                                        {tr.status === 'Approved' && (
                                                            <div className="text-xs text-slate-600">
                                                                {tr.assignedVehicleNumber && <span className="font-mono font-bold">{tr.assignedVehicleNumber}</span>}
                                                                {tr.assignedDriver && ` · ${tr.assignedDriver}`}
                                                            </div>
                                                        )}
                                                        {tr.status === 'Pending' && (
                                                            <div className="text-[11px] text-slate-400">Pending TM Review</div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <button
                                                        onClick={() => openTransport(v)}
                                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors shadow-2xs"
                                                    >
                                                        <FaBus className="text-[10px]" /> Request Transport
                                                    </button>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <button
                                                        title="View visit details"
                                                        aria-label="View visit details"
                                                        onClick={() => setViewItem(v)}
                                                        className="p-1.5 text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors shadow-2xs"
                                                    >
                                                        <FaEye className="text-xs" />
                                                    </button>
                                                    <button
                                                        title="Edit company visit"
                                                        aria-label="Edit company visit"
                                                        onClick={() => openEdit(v)}
                                                        className="p-1.5 text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors shadow-2xs"
                                                    >
                                                        <FaEdit className="text-xs" />
                                                    </button>
                                                    <button
                                                        title="Delete company visit"
                                                        aria-label="Delete company visit"
                                                        onClick={() => handleDelete(v)}
                                                        className="p-1.5 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors shadow-2xs"
                                                    >
                                                        <FaTrash className="text-xs" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Past Visits Table */}
            {past.length > 0 && (
                <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                    <div className="px-4 py-3 border-b bg-slate-50/70 font-bold text-slate-800 text-sm">
                        Past Visits ({past.length})
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b bg-slate-50/80 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                                    <th className="px-4 py-3">Company</th>
                                    <th className="px-4 py-3">Date</th>
                                    <th className="px-4 py-3">Purpose &amp; Agenda</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {past.map(v => (
                                    <tr key={v._id} className="border-b hover:bg-slate-50/60 transition-colors">
                                        <td className="px-4 py-3 font-semibold text-slate-800">{v.company?.name || '—'}</td>
                                        <td className="px-4 py-3 text-xs text-slate-600 font-medium">{formatDate(v.visitDate)}</td>
                                        <td className="px-4 py-3 text-xs text-slate-600">{v.agenda || v.purpose || '—'}</td>
                                        <td className="px-4 py-3"><StatusPill status={v.status} /></td>
                                        <td className="px-4 py-3 text-right">
                                            <button
                                                title="View visit details"
                                                aria-label="View visit details"
                                                onClick={() => setViewItem(v)}
                                                className="p-1.5 text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors shadow-2xs"
                                            >
                                                <FaEye className="text-xs" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Read-only Visit Details Modal */}
            {viewItem && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between px-6 py-4 border-b bg-slate-50/70">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">{viewItem.company?.name || 'Company Visit'}</h2>
                                <p className="text-xs text-slate-500">{formatDate(viewItem.visitDate)} · {viewItem.purpose || 'Recruitment'}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <StatusPill status={viewItem.status} />
                                <button
                                    onClick={() => setViewItem(null)}
                                    className="text-slate-400 hover:text-slate-700 text-lg p-1"
                                    aria-label="Close"
                                >
                                    ×
                                </button>
                            </div>
                        </div>
                        <div className="p-6 space-y-4 overflow-y-auto max-h-[calc(90vh-130px)]">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                                    <span className="text-[11px] font-bold text-slate-500 uppercase">Timing</span>
                                    <div className="text-sm font-bold text-slate-800 mt-0.5">{viewItem.startTime} – {viewItem.endTime}</div>
                                </div>
                                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                                    <span className="text-[11px] font-bold text-slate-500 uppercase">Venue</span>
                                    <div className="text-sm font-semibold text-slate-800 mt-0.5">{viewItem.venue || 'TBD'}</div>
                                </div>
                                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                                    <span className="text-[11px] font-bold text-slate-500 uppercase">Attendees</span>
                                    <div className="text-sm font-bold text-slate-800 mt-0.5">{viewItem.expectedAttendees ?? '—'}</div>
                                </div>
                                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                                    <span className="text-[11px] font-bold text-slate-500 uppercase">Transport</span>
                                    <div className="text-sm font-semibold text-slate-800 mt-0.5">
                                        {transportMap[viewItem._id]?.status || 'Not Requested'}
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                <div className="border border-slate-200/80 rounded-lg p-3 space-y-1.5">
                                    <div className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">Company Contact Person</div>
                                    <div className="text-slate-600"><span className="font-medium text-slate-500">Name:</span> {viewItem.contactPerson?.name || '—'}</div>
                                    <div className="text-slate-600"><span className="font-medium text-slate-500">Designation:</span> {viewItem.contactPerson?.designation || '—'}</div>
                                    <div className="text-slate-600"><span className="font-medium text-slate-500">Email:</span> {viewItem.contactPerson?.email || '—'}</div>
                                    <div className="text-slate-600"><span className="font-medium text-slate-500">Phone:</span> {viewItem.contactPerson?.phone || '—'}</div>
                                </div>
                                <div className="border border-slate-200/80 rounded-lg p-3 space-y-1.5">
                                    <div className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">Campus Coordination</div>
                                    <div className="text-slate-600"><span className="font-medium text-slate-500">Convener:</span> {viewItem.convenor || '—'}</div>
                                    <div className="text-slate-600"><span className="font-medium text-slate-500">Convener Contact:</span> {viewItem.convenorContact || '—'}</div>
                                    <div className="text-slate-600"><span className="font-medium text-slate-500">Coordinator:</span> {viewItem.coordinator || '—'}</div>
                                </div>
                            </div>

                            {viewItem.agenda && (
                                <div className="border border-slate-200/80 rounded-lg p-3 space-y-1 text-xs">
                                    <div className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">Agenda</div>
                                    <p className="text-slate-600 whitespace-pre-wrap">{viewItem.agenda}</p>
                                </div>
                            )}

                            {transportMap[viewItem._id] && (
                                <div className="border border-sky-200 bg-sky-50/50 rounded-lg p-3 space-y-1 text-xs">
                                    <div className="font-bold text-sky-800 uppercase tracking-wider text-[11px]">Transport Request Details</div>
                                    <div className="text-slate-600">
                                        <span className="font-medium">Route:</span> {transportMap[viewItem._id].pickupLocation || 'Main Gate'} → {transportMap[viewItem._id].dropLocation || 'Campus'}
                                    </div>
                                    <div className="text-slate-600">
                                        <span className="font-medium">Vehicle &amp; Seating:</span> {transportMap[viewItem._id].preferredVehicleType} ({transportMap[viewItem._id].requiredSeating} seats)
                                    </div>
                                    {transportMap[viewItem._id].assignedVehicleNumber && (
                                        <div className="text-emerald-700 font-medium">
                                            Assigned: {transportMap[viewItem._id].assignedVehicleNumber} {transportMap[viewItem._id].assignedDriver && `(${transportMap[viewItem._id].assignedDriver})`}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                        <div className="flex justify-end px-6 py-3 border-t bg-slate-50/70">
                            <button onClick={() => setViewItem(null)} className={btnGhost}>Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Schedule / Edit Visit Modal */}
            {modal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between px-6 py-4 border-b bg-slate-50/70">
                            <h2 className="text-base font-bold text-slate-800">
                                {modal.mode === 'edit' ? 'Edit Company Visit' : 'Schedule Company Visit'}
                            </h2>
                            <button onClick={() => setModal(null)} className="text-slate-400 hover:text-slate-700 text-lg p-1" aria-label="Close">×</button>
                        </div>

                        <form onSubmit={handleSave} className="flex-1 flex flex-col overflow-hidden">
                            <div className="p-6 space-y-4 overflow-y-auto max-h-[calc(90vh-130px)]">
                                {/* SECTION 1 — Visit Details */}
                                <div className="space-y-3">
                                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200/80 pb-1.5">
                                        1. Visit Details
                                    </h4>
                                    <div>
                                        <label className={labelCls}>Company *</label>
                                        <select
                                            required
                                            value={form.company}
                                            onChange={e => setForm({ ...form, company: e.target.value })}
                                            className={inputCls}
                                        >
                                            <option value="">Select company</option>
                                            {(companies || []).map(c => (
                                                <option key={c._id} value={c._id}>{c.name}{c.location ? ' — ' + c.location : ''}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className={labelCls}>Visit Date *</label>
                                            <input
                                                required
                                                type="date"
                                                value={form.visitDate}
                                                onChange={e => setForm({ ...form, visitDate: e.target.value })}
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Status</label>
                                            <select
                                                value={form.status}
                                                onChange={e => setForm({ ...form, status: e.target.value })}
                                                className={inputCls}
                                            >
                                                {VISIT_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className={labelCls}>Start Time *</label>
                                            <input
                                                required
                                                type="time"
                                                value={form.startTime}
                                                onChange={e => setForm({ ...form, startTime: e.target.value })}
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>End Time *</label>
                                            <input
                                                required
                                                type="time"
                                                value={form.endTime}
                                                onChange={e => setForm({ ...form, endTime: e.target.value })}
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Purpose</label>
                                            <select
                                                value={form.purpose}
                                                onChange={e => setForm({ ...form, purpose: e.target.value })}
                                                className={inputCls}
                                            >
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
                                            <input
                                                type="number"
                                                min="0"
                                                value={form.expectedAttendees}
                                                onChange={e => setForm({ ...form, expectedAttendees: e.target.value })}
                                                className={inputCls}
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className={labelCls}>Venue</label>
                                        <input
                                            value={form.venue}
                                            list="placement-visit-venues"
                                            onChange={e => setForm({ ...form, venue: e.target.value })}
                                            placeholder="Venue name or room (e.g. Auditorium A)"
                                            className={inputCls}
                                        />
                                        <datalist id="placement-visit-venues">
                                            {(venueData.rooms || []).map(r => <option key={r._id} value={r.label} />)}
                                        </datalist>
                                        {blockedForForm.length > 0 && (
                                            <div className="mt-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                                                <span className="font-bold">Venue Scheduling Conflict:</span> This venue is already booked:
                                                {blockedForForm.map((b, i) => (
                                                    <div key={i} className="mt-0.5">• {formatDate(b.date)} ({b.startTime} - {b.endTime}) — {b.reason}</div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* SECTION 2 — Visit Information */}
                                <div className="space-y-3 pt-1">
                                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200/80 pb-1.5">
                                        2. Visit Agenda &amp; Notes
                                    </h4>
                                    <div>
                                        <label className={labelCls}>Agenda</label>
                                        <textarea
                                            value={form.agenda}
                                            onChange={e => setForm({ ...form, agenda: e.target.value })}
                                            rows="2"
                                            placeholder="Overview of scheduled presentations, tests, or interview rounds…"
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Internal Notes</label>
                                        <textarea
                                            value={form.notes}
                                            onChange={e => setForm({ ...form, notes: e.target.value })}
                                            rows="2"
                                            placeholder="Special hospitality or audio-visual requirements…"
                                            className={inputCls}
                                        />
                                    </div>
                                </div>

                                {/* SECTION 3 — Contact Person */}
                                <div className="space-y-3 pt-1">
                                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200/80 pb-1.5">
                                        3. Contact Information
                                    </h4>
                                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div>
                                                <label className={labelCls}>Contact Person Name</label>
                                                <input
                                                    value={form.contactPerson.name}
                                                    onChange={e => setForm({ ...form, contactPerson: { ...form.contactPerson, name: e.target.value } })}
                                                    className={inputCls}
                                                />
                                            </div>
                                            <div>
                                                <label className={labelCls}>Designation</label>
                                                <input
                                                    value={form.contactPerson.designation}
                                                    onChange={e => setForm({ ...form, contactPerson: { ...form.contactPerson, designation: e.target.value } })}
                                                    className={inputCls}
                                                />
                                            </div>
                                            <div>
                                                <label className={labelCls}>Email</label>
                                                <input
                                                    type="email"
                                                    value={form.contactPerson.email}
                                                    onChange={e => setForm({ ...form, contactPerson: { ...form.contactPerson, email: e.target.value } })}
                                                    className={inputCls}
                                                />
                                            </div>
                                            <div>
                                                <label className={labelCls}>Phone</label>
                                                <input
                                                    value={form.contactPerson.phone}
                                                    onChange={e => setForm({ ...form, contactPerson: { ...form.contactPerson, phone: e.target.value } })}
                                                    className={inputCls}
                                                />
                                            </div>
                                            <div>
                                                <label className={labelCls}>Campus Convener</label>
                                                <input
                                                    value={form.convenor}
                                                    onChange={e => setForm({ ...form, convenor: e.target.value })}
                                                    className={inputCls}
                                                />
                                            </div>
                                            <div>
                                                <label className={labelCls}>Convener Contact</label>
                                                <input
                                                    value={form.convenorContact}
                                                    onChange={e => setForm({ ...form, convenorContact: e.target.value })}
                                                    className={inputCls}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Sticky Footer */}
                            <div className="flex justify-end gap-2.5 px-6 py-3 border-t bg-slate-50/70">
                                <button type="button" onClick={() => setModal(null)} className={btnGhost}>
                                    Cancel
                                </button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin text-xs" />}
                                    {modal.mode === 'edit' ? 'Save Changes' : 'Schedule Visit'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Request Transport Modal */}
            {transportModal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between px-6 py-4 border-b bg-slate-50/70">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    Request Transport <span className="text-xs font-normal text-slate-500">→ Transport Manager</span>
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {transportModal.item.company?.name} visit on {formatDate(transportModal.item.visitDate)} ({transportModal.item.startTime} – {transportModal.item.endTime})
                                </p>
                            </div>
                            <button onClick={() => setTransportModal(null)} className="text-slate-400 hover:text-slate-700 text-lg p-1" aria-label="Close">×</button>
                        </div>

                        <form onSubmit={submitTransport} className="flex-1 flex flex-col overflow-hidden">
                            <div className="p-6 space-y-4 overflow-y-auto max-h-[calc(90vh-130px)]">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className={labelCls}>Pickup Location *</label>
                                        <input
                                            required
                                            value={transportForm.pickupLocation}
                                            onChange={e => setTransportForm({ ...transportForm, pickupLocation: e.target.value })}
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Drop Location</label>
                                        <input
                                            value={transportForm.dropLocation}
                                            onChange={e => setTransportForm({ ...transportForm, dropLocation: e.target.value })}
                                            placeholder="e.g. Airport / Railway Station / Campus"
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Approx. Arrival Time</label>
                                        <input
                                            type="time"
                                            value={transportForm.approximateArrivalTime}
                                            onChange={e => setTransportForm({ ...transportForm, approximateArrivalTime: e.target.value })}
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Approx. Departure Time</label>
                                        <input
                                            type="time"
                                            value={transportForm.approximateDepartureTime}
                                            onChange={e => setTransportForm({ ...transportForm, approximateDepartureTime: e.target.value })}
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Required Seating *</label>
                                        <input
                                            type="number"
                                            min="1"
                                            required
                                            value={transportForm.requiredSeating}
                                            onChange={e => setTransportForm({ ...transportForm, requiredSeating: e.target.value })}
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Preferred Vehicle Type</label>
                                        <select
                                            value={transportForm.preferredVehicleType}
                                            onChange={e => setTransportForm({ ...transportForm, preferredVehicleType: e.target.value })}
                                            className={inputCls}
                                        >
                                            {VEHICLE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                        </select>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={labelCls}>Driver / Coordinator Phone (if known)</label>
                                        <input
                                            value={transportForm.driverPhone}
                                            onChange={e => setTransportForm({ ...transportForm, driverPhone: e.target.value })}
                                            className={inputCls}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className={labelCls}>Notes for Transport Manager</label>
                                    <textarea
                                        value={transportForm.notes}
                                        onChange={e => setTransportForm({ ...transportForm, notes: e.target.value })}
                                        rows="2"
                                        placeholder="Any specific instructions (e.g. AC vehicle preferred, luggage space, etc.)"
                                        className={inputCls}
                                    />
                                </div>
                            </div>

                            {/* Sticky Footer */}
                            <div className="flex justify-end gap-2.5 px-6 py-3 border-t bg-slate-50/70">
                                <button type="button" onClick={() => setTransportModal(null)} className={btnGhost}>
                                    Cancel
                                </button>
                                <button type="submit" disabled={transportSaving} className={btnPrimary}>
                                    {transportSaving && <FaSpinner className="animate-spin text-xs" />}
                                    <FaBus className="text-xs" /> Forward Transport Request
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