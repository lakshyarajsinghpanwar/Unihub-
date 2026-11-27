import { useEffect, useState, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaBus, FaSpinner, FaCheckCircle, FaTimesCircle, FaUserTie, FaPhone,
    FaMapMarkerAlt, FaClock, FaCircle
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    PLACEMENT_API, TRANSPORT_STATUSES, StatusPill, formatDate,
    useAuthConfig, StatCard, inputCls, labelCls, btnPrimary, btnGhost, modalBackdrop, modalPanel, EmptyState
} from './PlacementShared';

const TRANSPORT_API = `${API_BASE_URL}/api/transport`;

const CompanyTransport = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [requests, setRequests] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [drivers, setDrivers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [approveModal, setApproveModal] = useState(null);
    const [rejectModal, setRejectModal] = useState(null);
    const [vehicleId, setVehicleId] = useState('');
    const [driverId, setDriverId] = useState('');
    const [notes, setNotes] = useState('');
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [reqRes, vehRes, driRes] = await Promise.all([
                axios.get(`${PLACEMENT_API}/tm/transport-requests`, config),
                axios.get(`${TRANSPORT_API}/vehicles`, { ...config, params: { status: 'Active' } }).catch(() => ({ data: [] })),
                axios.get(`${TRANSPORT_API}/drivers`, { ...config, params: { status: 'Active' } }).catch(() => ({ data: [] }))
            ]);
            setRequests(Array.isArray(reqRes.data) ? reqRes.data : []);
            setVehicles(Array.isArray(vehRes.data) ? vehRes.data.filter(v => v.status === 'Active') : []);
            setDrivers(Array.isArray(driRes.data) ? driRes.data.filter(d => d.status === 'Active') : []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load transport requests');
        } finally {
            setLoading(false);
        }
    }, [config]);

    useEffect(() => { load(); }, [load]);

    const openApprove = (r) => {
        setVehicleId(r.vehicle?._id || '');
        setDriverId(r.driver?._id || '');
        setNotes('');
        setApproveModal(r);
    };

    const submitDecision = async (status) => {
        const body = { status, notes };
        if (status === 'Approved') {
            if (!vehicleId) { toast.error('Assign a vehicle'); return; }
            if (!driverId) { toast.error('Assign a driver'); return; }
            body.vehicleId = vehicleId;
            body.driverId = driverId;
        }
        setSaving(true);
        try {
            await axios.patch(`${PLACEMENT_API}/tm/transport-requests/${(approveModal || rejectModal)._id}`, body, config);
            toast.success(status === 'Approved' ? 'Transport request approved' : 'Transport request rejected');
            setApproveModal(null);
            setRejectModal(null);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || `Failed to ${status.toLowerCase()} request`);
        } finally {
            setSaving(false);
        }
    };

    const pending = requests.filter(r => r.status === 'Pending');
    const approved = requests.filter(r => r.status === 'Approved');

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">Company Transport</h1>
                <p className="text-sm text-gray-500">Placement transport requests awaiting review ({user?.name || ''})</p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Pending" value={pending.length} icon={<FaClock />} tone="bg-amber-50 text-amber-600" />
                <StatCard label="Approved" value={approved.length} icon={<FaCheckCircle />} tone="bg-emerald-50 text-emerald-600" />
                <StatCard label="Total" value={requests.length} icon={<FaBus />} />
                <StatCard label="Active Vehicles" value={vehicles.length} icon={<FaCircle />} tone="bg-sky-50 text-sky-600" />
            </div>

            <div className="bg-white border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">Transport Requests ({requests.length})</div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-gray-400">Loading requests…</div>
                ) : requests.length === 0 ? (
                    <EmptyState icon={FaBus} title="No transport requests" sub="Requests raised by the Placement Officer for company visits appear here." />
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                <th className="px-4 py-3">Company Visit</th>
                                <th className="px-4 py-3">Pickup / Drop</th>
                                <th className="px-4 py-3">Timings</th>
                                <th className="px-4 py-3">Vehicle</th>
                                <th className="px-4 py-3">Requested By</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {requests.map(r => (
                                <tr key={r._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-gray-800">{r.visit?.company?.name || '—'}</div>
                                        <div className="text-xs text-gray-400">{formatDate(r.visit?.visitDate)} · {r.visit?.venue || r.visit?.startTime || ''}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-1.5 text-gray-700"><FaMapMarkerAlt className="text-xs text-rose-500" /> {r.pickupLocation || '—'}</div>
                                        <div className="flex items-center gap-1.5 text-gray-500 text-xs mt-0.5"><FaMapMarkerAlt className="text-xs text-emerald-500" /> {r.dropLocation || '—'}</div>
                                    </td>
                                    <td className="px-4 py-3 text-gray-600">
                                        <div><FaClock className="inline text-xs text-gray-400 mr-1" />{r.approximateArrivalTime || 'TBD'}</div>
                                        <div className="text-xs text-gray-400 mt-0.5">{r.approximateDepartureTime ? 'dep ' + r.approximateDepartureTime : ''}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="font-medium">{r.preferredVehicleType} · {r.requiredSeating || 0} seats</div>
                                        {r.status === 'Approved' && (
                                            <div className="text-xs text-emerald-600 mt-0.5">
                                                {r.assignedVehicleNumber || r.vehicle?.registrationNumber || 'vehicle assigned'}
                                                {r.assignedDriver || r.driver?.name ? ' · ' + (r.assignedDriver || r.driver?.name) : ''}
                                            </div>
                                        )}
                                        {r.driverPhone ? <div className="text-xs text-gray-400 mt-0.5 flex items-center gap-1"><FaPhone /> {r.driverPhone}</div> : null}
                                    </td>
                                    <td className="px-4 py-3 text-gray-600">{r.requestedBy?.name || '—'}</td>
                                    <td className="px-4 py-3"><StatusPill status={r.status} /></td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-end gap-1.5">
                                            {r.status === 'Pending' && (
                                                <>
                                                    <button onClick={() => openApprove(r)} className="p-2 text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md" title="Approve">
                                                        <FaCheckCircle />
                                                    </button>
                                                    <button onClick={() => { setNotes(''); setRejectModal(r); }} className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md" title="Reject">
                                                        <FaTimesCircle />
                                                    </button>
                                                </>
                                            )}
                                            <span className="text-xs text-gray-400 flex items-center gap-1"><FaUserTie /> {r.reviewedBy?.name || '—'}</span>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {approveModal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between mb-1">
                            <h2 className="text-lg font-bold text-gray-800">Approve Transport Request</h2>
                            <button onClick={() => setApproveModal(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <div className="text-sm text-gray-500 mb-4">
                            {approveModal.visit?.company?.name} · {formatDate(approveModal.visit?.visitDate)} · {approveModal.pickupLocation} → {approveModal.dropLocation || 'campus'}
                        </div>
                        <form onSubmit={e => { e.preventDefault(); submitDecision('Approved'); }} className="space-y-4">
                            <div>
                                <label className={labelCls}>Assign Vehicle *</label>
                                <select required value={vehicleId} onChange={e => setVehicleId(e.target.value)} className={inputCls}>
                                    <option value="">Select a vehicle...</option>
                                    {vehicles.map(v => (
                                        <option key={v._id} value={v._id}>{v.registrationNumber}</option>
                                    ))}
                                </select>
                                {(approveModal.preferredVehicleType && vehicles.length > 0) && (
                                    <div className="text-xs text-gray-400 mt-1">Officer preferred {approveModal.preferredVehicleType}{approveModal.requiredSeating ? ` · ${approveModal.requiredSeating} seats` : ''}</div>
                                )}
                            </div>
                            <div>
                                <label className={labelCls}>Assign Driver *</label>
                                <select required value={driverId} onChange={e => setDriverId(e.target.value)} className={inputCls}>
                                    <option value="">Select a driver...</option>
                                    {drivers.map(d => (
                                        <option key={d._id} value={d._id}>{d.name}{d.phone ? ' · ' + d.phone : ''}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className={labelCls}>Notes</label>
                                <textarea value={notes} onChange={e => setNotes(e.target.value)} rows="2" className={inputCls} />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setApproveModal(null)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin" />} <FaCheckCircle /> Approve & Assign
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {rejectModal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between mb-1">
                            <h2 className="text-lg font-bold text-gray-800">Reject Transport Request</h2>
                            <button onClick={() => setRejectModal(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <div className="text-sm text-gray-500 mb-4">
                            {rejectModal.visit?.company?.name} · {formatDate(rejectModal.visit?.visitDate)}
                        </div>
                        <form onSubmit={e => { e.preventDefault(); submitDecision('Rejected'); }} className="space-y-4">
                            <div>
                                <label className={labelCls}>Reason</label>
                                <textarea value={notes} onChange={e => setNotes(e.target.value)} rows="2" className={inputCls} />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setRejectModal(null)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50">
                                    {saving && <FaSpinner className="animate-spin" />} <FaTimesCircle /> Reject Request
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CompanyTransport;