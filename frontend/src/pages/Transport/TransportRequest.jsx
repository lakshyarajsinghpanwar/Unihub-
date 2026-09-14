import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaSpinner, FaBus, FaPaperPlane, FaMapMarkerAlt,
    FaClock, FaCalendarAlt, FaRoute, FaExclamationCircle,
    FaEye, FaTimes, FaRedo, FaUser, FaBuilding, FaBan
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, StatusPill, formatDate, useAuthConfig
} from './TransportShared';

const TransportRequest = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [routes, setRoutes] = useState([]);
    const [mine, setMine] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [saving, setSaving] = useState(false);
    const [cancellingId, setCancellingId] = useState(null);
    const [detailItem, setDetailItem] = useState(null);
    const [form, setForm] = useState({
        route: '',
        stop: '',
        pickupTime: '',
        academicYear: '2026-2027'
    });

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [routesRes, mineRes] = await Promise.all([
                axios.get(`${TRANSPORT_API}/public/routes`, { ...config }),
                axios.get(`${TRANSPORT_API}/public/registrations`, { ...config })
            ]);
            setRoutes(Array.isArray(routesRes.data) ? routesRes.data : []);
            setMine(Array.isArray(mineRes.data) ? mineRes.data : []);
        } catch (err) {
            const errMsg = err.response?.data?.message || 'Failed to load transport data';
            setError(errMsg);
            toast.error(errMsg);
        } finally {
            setLoading(false);
        }
    }, [config]);

    useEffect(() => { load(); }, [load]);

    const selectedRoute = (routes || []).find(r => r._id === form.route);
    const stops = (selectedRoute?.stops || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));

    const handleStopChange = (stopName) => {
        const matchingStop = stops.find(s => s.name === stopName);
        setForm(prev => ({
            ...prev,
            stop: stopName,
            pickupTime: matchingStop?.departureTime || prev.pickupTime
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.route) {
            toast.error('Please select a bus route');
            return;
        }
        if (!form.stop) {
            toast.error('Please select a designated pickup stop');
            return;
        }

        setSaving(true);
        try {
            await axios.post(`${TRANSPORT_API}/registrations`, {
                route: form.route,
                stop: form.stop,
                pickupTime: form.pickupTime || undefined,
                academicYear: form.academicYear || undefined
            }, config);
            toast.success('Transport request submitted successfully');
            setForm({ route: '', stop: '', pickupTime: '', academicYear: '2026-2027' });
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to submit transport request');
        } finally {
            setSaving(false);
        }
    };

    const handleCancel = async (item) => {
        if (!window.confirm(`Are you sure you want to cancel your transport request for Route ${item.route?.routeNumber || ''}?`)) {
            return;
        }
        setCancellingId(item._id);
        try {
            await axios.post(`${TRANSPORT_API}/public/registrations/${item._id}/cancel`, {}, config);
            toast.success('Transport request cancelled successfully');
            if (detailItem?._id === item._id) {
                setDetailItem(null);
            }
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to cancel transport request');
        } finally {
            setCancellingId(null);
        }
    };

    const requesterName = user?.name || 'Authorized User';
    const requesterPosition = user?.staffPosition || (user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'Staff');
    const requesterEmail = user?.email || '—';
    const requesterDept = user?.department || 'University Staff';

    return (
        <div className="p-4 sm:p-6 max-w-[1400px] mx-auto space-y-5">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-4">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center text-lg shadow-sm">
                        <FaBus />
                    </div>
                    <div>
                        <h1 className="text-xl sm:text-2xl font-black text-gray-900 leading-tight">
                            Request Transport
                        </h1>
                        <p className="text-xs text-gray-500 mt-0.5">
                            Request campus transport for approved university activities and track pass status.
                        </p>
                    </div>
                </div>

                {/* Read-only Requester Pill */}
                <div className="flex items-center gap-2.5 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs text-gray-700">
                    <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                        <FaUser size={11} />
                    </div>
                    <div>
                        <div className="font-bold text-gray-900 leading-none">{requesterName}</div>
                        <div className="text-[11px] text-gray-500 mt-0.5">{requesterPosition} · {requesterEmail}</div>
                    </div>
                </div>
            </div>

            {/* Main Content Area */}
            {loading ? (
                <div className="bg-white border border-gray-200 rounded-xl p-12 text-center space-y-3">
                    <FaSpinner className="animate-spin text-blue-600 text-2xl mx-auto" />
                    <p className="text-xs font-semibold text-gray-500">Loading university transport routes & requests...</p>
                </div>
            ) : error ? (
                <div className="bg-white border border-rose-200 rounded-xl p-8 text-center space-y-3">
                    <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                        <FaExclamationCircle size={18} />
                    </div>
                    <div className="text-sm font-bold text-gray-900">Unable to load transport data</div>
                    <p className="text-xs text-rose-600 max-w-md mx-auto">{error}</p>
                    <button
                        onClick={load}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition"
                    >
                        <FaRedo size={10} /> Retry
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    {/* Left Column: Request Form (5 cols on lg) */}
                    <div className="lg:col-span-5 bg-white border border-gray-200 rounded-xl p-5 shadow-2xs space-y-4">
                        <div className="border-b border-gray-100 pb-3">
                            <h2 className="text-sm font-black text-gray-900 uppercase tracking-wider flex items-center gap-2">
                                <FaRoute className="text-blue-600" /> New Transport Request
                            </h2>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Requisitions are reviewed by the Transport Manager.
                            </p>
                        </div>

                        {routes.length === 0 ? (
                            <div className="p-6 bg-gray-50 border border-gray-200 rounded-lg text-center space-y-1.5">
                                <FaBus className="text-gray-400 mx-auto text-xl" />
                                <p className="text-xs font-bold text-gray-700">No Active Routes Available</p>
                                <p className="text-[11px] text-gray-500">Please contact the Transport Office to configure routes.</p>
                            </div>
                        ) : (
                            <form onSubmit={handleSubmit} className="space-y-3.5">
                                {/* Route Selector */}
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                                        Select Bus Route <span className="text-rose-500">*</span>
                                    </label>
                                    <select
                                        required
                                        value={form.route}
                                        onChange={e => setForm({ ...form, route: e.target.value, stop: '', pickupTime: '' })}
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-xs font-medium text-gray-800 focus:outline-none focus:bg-white focus:ring-1 focus:ring-blue-600 focus:border-blue-600 transition"
                                    >
                                        <option value="">-- Choose Route --</option>
                                        {routes.map(r => (
                                            <option key={r._id} value={r._id}>
                                                Route {r.routeNumber}: {r.origin} → {r.destination}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Selected Route Information */}
                                {selectedRoute && (
                                    <div className="bg-blue-50/60 border border-blue-100 rounded-lg p-3 text-xs space-y-1">
                                        <div className="font-bold text-blue-900 flex items-center gap-1.5">
                                            <FaBus size={10} /> Route {selectedRoute.routeNumber}
                                        </div>
                                        <div className="text-blue-800 text-[11px]">
                                            <span className="font-semibold">{selectedRoute.origin}</span> to <span className="font-semibold">{selectedRoute.destination}</span>
                                            {selectedRoute.totalDistanceKm ? ` · ${selectedRoute.totalDistanceKm} km` : ''}
                                            {selectedRoute.estimatedDurationMinutes ? ` · ~${selectedRoute.estimatedDurationMinutes} mins` : ''}
                                        </div>
                                    </div>
                                )}

                                {/* Designated Pickup Stop */}
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                                        Designated Pickup Stop <span className="text-rose-500">*</span>
                                    </label>
                                    <select
                                        required
                                        value={form.stop}
                                        onChange={e => handleStopChange(e.target.value)}
                                        disabled={!form.route}
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-xs font-medium text-gray-800 focus:outline-none focus:bg-white focus:ring-1 focus:ring-blue-600 focus:border-blue-600 transition disabled:opacity-50"
                                    >
                                        <option value="">{form.route ? '-- Select Designated Stop --' : 'First select a route above'}</option>
                                        {stops.map((s, idx) => (
                                            <option key={idx} value={s.name}>
                                                {s.name} {s.departureTime ? `(${s.departureTime})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                    {form.route && stops.length === 0 && (
                                        <p className="text-[11px] text-amber-600 mt-1 font-medium flex items-center gap-1">
                                            <FaExclamationCircle size={9} /> Point-to-point route. Pickup at {selectedRoute?.origin}.
                                        </p>
                                    )}
                                </div>

                                {/* Pickup Time and Academic Session */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1 flex items-center gap-1">
                                            <FaClock size={10} className="text-gray-400" /> Pickup Time
                                        </label>
                                        <input
                                            type="time"
                                            value={form.pickupTime}
                                            onChange={e => setForm({ ...form, pickupTime: e.target.value })}
                                            className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-xs font-medium text-gray-800 focus:outline-none focus:bg-white focus:ring-1 focus:ring-blue-600 focus:border-blue-600 transition"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1 flex items-center gap-1">
                                            <FaCalendarAlt size={10} className="text-gray-400" /> Academic Session
                                        </label>
                                        <select
                                            value={form.academicYear}
                                            onChange={e => setForm({ ...form, academicYear: e.target.value })}
                                            className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-xs font-medium text-gray-800 focus:outline-none focus:bg-white focus:ring-1 focus:ring-blue-600 focus:border-blue-600 transition"
                                        >
                                            <option value="2025-2026">2025-2026</option>
                                            <option value="2026-2027">2026-2027 (Current)</option>
                                            <option value="2027-2028">2027-2028</option>
                                        </select>
                                    </div>
                                </div>

                                {/* Submit Button */}
                                <div className="pt-2">
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-xs shadow-xs transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                                    >
                                        {saving ? (
                                            <>
                                                <FaSpinner className="animate-spin" /> Submitting Request...
                                            </>
                                        ) : (
                                            <>
                                                <FaPaperPlane size={11} /> Submit Transport Request
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>

                    {/* Right Column: My Requests Table (7 cols on lg) */}
                    <div className="lg:col-span-7 bg-white border border-gray-200 rounded-xl overflow-hidden shadow-2xs">
                        <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-black text-gray-800 uppercase tracking-wider">
                                    My Transport Requests
                                </span>
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                    {mine.length}
                                </span>
                            </div>
                            <button
                                onClick={load}
                                title="Refresh requests"
                                className="text-xs font-semibold text-gray-500 hover:text-blue-600 flex items-center gap-1 transition"
                            >
                                <FaRedo size={10} /> Refresh
                            </button>
                        </div>

                        {mine.length === 0 ? (
                            <div className="p-10 text-center space-y-2">
                                <div className="w-10 h-10 rounded-full bg-gray-50 text-gray-400 flex items-center justify-center mx-auto">
                                    <FaBus size={18} />
                                </div>
                                <div className="text-xs font-bold text-gray-700">No transport requests yet.</div>
                                <p className="text-[11px] text-gray-400 max-w-sm mx-auto">
                                    Submit the form on the left to request transport pass or shuttle service.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-gray-50/80 text-gray-500 font-bold text-[11px] uppercase tracking-wider border-b border-gray-200">
                                            <th className="py-2.5 px-3">Route</th>
                                            <th className="py-2.5 px-3">Pickup</th>
                                            <th className="py-2.5 px-3">Destination</th>
                                            <th className="py-2.5 px-3">Status</th>
                                            <th className="py-2.5 px-3">Submitted</th>
                                            <th className="py-2.5 px-3 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 text-gray-700">
                                        {mine.map(reg => (
                                            <tr key={reg._id} className="hover:bg-gray-50/70 transition-colors">
                                                <td className="py-2.5 px-3 font-semibold text-gray-900">
                                                    <div>
                                                        <span className="font-bold text-blue-700">
                                                            {reg.route?.routeNumber ? `Route ${reg.route.routeNumber}` : 'Transit'}
                                                        </span>
                                                    </div>
                                                    <div className="text-[11px] text-gray-500 truncate max-w-[150px]">
                                                        {reg.route?.routeName || reg.route?.origin || 'Campus'}
                                                    </div>
                                                </td>
                                                <td className="py-2.5 px-3">
                                                    <div className="font-medium text-gray-900">{reg.stop || '—'}</div>
                                                    {reg.pickupTime && (
                                                        <div className="text-[11px] text-gray-400 flex items-center gap-1">
                                                            <FaClock size={9} /> {reg.pickupTime}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="py-2.5 px-3 text-gray-600 font-medium">
                                                    {reg.route?.destination || 'Campus'}
                                                </td>
                                                <td className="py-2.5 px-3 whitespace-nowrap">
                                                    <StatusPill status={reg.status} />
                                                </td>
                                                <td className="py-2.5 px-3 text-[11px] text-gray-500 whitespace-nowrap">
                                                    {formatDate(reg.createdAt)}
                                                </td>
                                                <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                                    <button
                                                        type="button"
                                                        onClick={() => setDetailItem(reg)}
                                                        title="View transport request"
                                                        aria-label="View transport request"
                                                        className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                    >
                                                        <FaEye size={13} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Read-Only Details Modal */}
            {detailItem && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden border border-gray-200">
                        {/* Modal Header */}
                        <div className="px-5 py-3.5 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <FaBus className="text-blue-600" />
                                <h3 className="text-sm font-bold text-gray-900">Transport Request Details</h3>
                            </div>
                            <button
                                onClick={() => setDetailItem(null)}
                                className="text-gray-400 hover:text-gray-600 p-1 rounded transition"
                                aria-label="Close modal"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-5 space-y-4 text-xs">
                            {/* Status Header */}
                            <div className="flex items-center justify-between bg-gray-50 p-3 rounded-lg border border-gray-200">
                                <div>
                                    <div className="text-[11px] font-bold text-gray-400 uppercase">Request Status</div>
                                    <div className="mt-0.5"><StatusPill status={detailItem.status} /></div>
                                </div>
                                <div className="text-right">
                                    <div className="text-[11px] font-bold text-gray-400 uppercase">Submitted On</div>
                                    <div className="text-gray-700 font-semibold mt-0.5">
                                        {formatDate(detailItem.createdAt)}
                                    </div>
                                </div>
                            </div>

                            {/* Requester Profile */}
                            <div className="space-y-1.5 border-b border-gray-100 pb-3">
                                <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Requester Information</div>
                                <div className="grid grid-cols-2 gap-2 text-gray-700">
                                    <div>
                                        <span className="text-gray-400">Name:</span> <span className="font-semibold text-gray-900">{requesterName}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400">Position:</span> <span className="font-semibold text-gray-900">{requesterPosition}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400">Department:</span> <span className="font-semibold text-gray-900">{requesterDept}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400">Email:</span> <span className="font-semibold text-gray-900">{requesterEmail}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Route & Transit Details */}
                            <div className="space-y-1.5 border-b border-gray-100 pb-3">
                                <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Transit Details</div>
                                <div className="grid grid-cols-2 gap-2 text-gray-700">
                                    <div>
                                        <span className="text-gray-400">Route Number:</span>{' '}
                                        <span className="font-semibold text-gray-900">{detailItem.route?.routeNumber || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400">Route Name:</span>{' '}
                                        <span className="font-semibold text-gray-900">{detailItem.route?.routeName || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400">Origin:</span>{' '}
                                        <span className="font-semibold text-gray-900">{detailItem.route?.origin || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400">Destination:</span>{' '}
                                        <span className="font-semibold text-gray-900">{detailItem.route?.destination || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400">Pickup Stop:</span>{' '}
                                        <span className="font-semibold text-blue-700">{detailItem.stop || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400">Pickup Time:</span>{' '}
                                        <span className="font-semibold text-gray-900">{detailItem.pickupTime || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400">Academic Session:</span>{' '}
                                        <span className="font-semibold text-gray-900">{detailItem.academicYear || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400">Assigned Vehicle:</span>{' '}
                                        <span className="font-semibold text-gray-900">
                                            {detailItem.vehicle?.registrationNumber
                                                ? `${detailItem.vehicle.registrationNumber} (${detailItem.vehicle.modelName || 'Bus'})`
                                                : 'Pending Allocation'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Coordinator Remark / Notes if available */}
                            {detailItem.reviewNote && (
                                <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-3 space-y-1">
                                    <div className="font-bold text-amber-900 text-[11px] uppercase">
                                        Transport Coordinator Remark
                                    </div>
                                    <p className="text-amber-800 text-xs">{detailItem.reviewNote}</p>
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="px-5 py-3 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
                            {detailItem.status === 'Pending' ? (
                                <button
                                    type="button"
                                    onClick={() => handleCancel(detailItem)}
                                    disabled={cancellingId === detailItem._id}
                                    className="px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                                >
                                    <FaBan size={11} /> {cancellingId === detailItem._id ? 'Cancelling...' : 'Cancel Request'}
                                </button>
                            ) : <div />}

                            <button
                                type="button"
                                onClick={() => setDetailItem(null)}
                                className="px-4 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-200 bg-gray-100 rounded-lg transition cursor-pointer"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TransportRequest;