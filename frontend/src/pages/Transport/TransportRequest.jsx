import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import { FaSpinner, FaBus, FaPaperPlane, FaListAlt, FaMapMarkerAlt, FaClock, FaCalendarAlt, FaRoute, FaCheckCircle, FaExclamationCircle } from 'react-icons/fa';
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
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({ route: '', stop: '', pickupTime: '', academicYear: '2026-2027' });

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [routesRes, mineRes] = await Promise.all([
                axios.get(`${TRANSPORT_API}/public/routes`, { ...config }),
                axios.get(`${TRANSPORT_API}/public/registrations`, { ...config })
            ]);
            setRoutes(Array.isArray(routesRes.data) ? routesRes.data : []);
            setMine(Array.isArray(mineRes.data) ? mineRes.data : []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load transport data');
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
        if (!form.route) { toast.error('Please select a route'); return; }
        if (!form.stop) { toast.error('Please select a pickup stop'); return; }
        setSaving(true);
        try {
            await axios.post(`${TRANSPORT_API}/registrations`, {
                route: form.route,
                stop: form.stop,
                pickupTime: form.pickupTime || undefined,
                academicYear: form.academicYear || undefined
            }, config);
            toast.success('Transport request submitted for approval');
            setForm({ route: '', stop: '', pickupTime: '', academicYear: '2026-2027' });
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to submit request');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="p-4 sm:p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            <div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 flex items-center gap-2.5">
                    <span className="p-2.5 bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-xl shadow-md shadow-indigo-100">
                        <FaBus size={20} />
                    </span>
                    Transport Pass & Service Request
                </h1>
                <p className="text-slate-500 mt-1 text-xs sm:text-sm font-medium">
                    Register for daily university shuttle service, manage pickup points, and track pass approvals ({user?.name || 'Student'}).
                </p>
            </div>

            {loading ? (
                <div className="p-12 max-w-4xl mx-auto text-center space-y-3">
                    <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs font-semibold text-slate-500">Loading university transport routes...</p>
                </div>
            ) : routes.length === 0 ? (
                <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center shadow-sm">
                    <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center mx-auto mb-3">
                        <FaBus size={26} />
                    </div>
                    <h3 className="text-base font-bold text-slate-800">No Active Bus Routes</h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                        There are currently no active transport routes published. Please check back later or contact the campus transport desk.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left: Request Form (5 cols on lg) */}
                    <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
                        <div className="flex items-center gap-2 mb-1">
                            <span className="w-2 h-2 rounded-full bg-indigo-600" />
                            <h2 className="font-extrabold text-slate-900 text-base">New Route Registration</h2>
                        </div>
                        <p className="text-xs text-slate-500 mb-5">
                            Submit a registration pass request for the university fleet. Review takes 24-48 hours.
                        </p>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                                    <FaRoute size={11} className="text-indigo-500" /> Select Bus Route *
                                </label>
                                <select
                                    required
                                    value={form.route}
                                    onChange={e => setForm({ ...form, route: e.target.value, stop: '', pickupTime: '' })}
                                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition"
                                >
                                    <option value="">-- Choose Route --</option>
                                    {routes.map(r => (
                                        <option key={r._id} value={r._id}>
                                            Route {r.routeNumber}: {r.origin} → {r.destination}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {selectedRoute && (
                                <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-3 text-xs space-y-1">
                                    <div className="font-bold text-indigo-900 flex items-center gap-1.5">
                                        <FaBus size={11} /> Route {selectedRoute.routeNumber} Overview
                                    </div>
                                    <div className="text-indigo-700 font-medium">
                                        {selectedRoute.origin} to {selectedRoute.destination}
                                        {selectedRoute.totalDistanceKm ? ` · ${selectedRoute.totalDistanceKm} km` : ''}
                                        {selectedRoute.estimatedDurationMinutes ? ` · ~${selectedRoute.estimatedDurationMinutes} mins` : ''}
                                    </div>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                                    <FaMapMarkerAlt size={11} className="text-indigo-500" /> Designated Pickup Stop *
                                </label>
                                <select
                                    required
                                    value={form.stop}
                                    onChange={e => handleStopChange(e.target.value)}
                                    disabled={!form.route}
                                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition disabled:opacity-50"
                                >
                                    <option value="">{form.route ? '-- Select Your Designated Stop --' : 'First choose a route above'}</option>
                                    {stops.map((s, i) => (
                                        <option key={i} value={s.name}>
                                            {s.name} {s.departureTime ? `(Scheduled: ${s.departureTime})` : ''}
                                        </option>
                                    ))}
                                </select>
                                {form.route && stops.length === 0 && (
                                    <p className="text-xs text-amber-600 mt-1.5 font-medium flex items-center gap-1">
                                        <FaExclamationCircle size={10} /> This route operates point-to-point without intermediate stops. Pickup will be at {selectedRoute?.origin}.
                                    </p>
                                )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                                        <FaClock size={11} className="text-indigo-500" /> Pickup Time
                                    </label>
                                    <input
                                        type="time"
                                        value={form.pickupTime}
                                        onChange={e => setForm({ ...form, pickupTime: e.target.value })}
                                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                                        <FaCalendarAlt size={11} className="text-indigo-500" /> Academic Session
                                    </label>
                                    <select
                                        value={form.academicYear}
                                        onChange={e => setForm({ ...form, academicYear: e.target.value })}
                                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition"
                                    >
                                        <option value="2025-2026">2025-2026</option>
                                        <option value="2026-2027">2026-2027 (Current)</option>
                                        <option value="2027-2028">2027-2028</option>
                                    </select>
                                </div>
                            </div>

                            <div className="pt-2">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs sm:text-sm shadow-md shadow-indigo-100 transition flex items-center justify-center gap-2"
                                >
                                    {saving ? <FaSpinner className="animate-spin" /> : <FaPaperPlane size={12} />}
                                    Submit Transport Registration
                                </button>
                            </div>
                        </form>
                    </div>

                    {/* Right: Request History (6 cols on lg) */}
                    <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-sm">
                        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                            <div className="flex items-center gap-2 font-extrabold text-slate-900 text-sm">
                                <FaListAlt className="text-indigo-500" />
                                <span>My Pass Requests</span>
                            </div>
                            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                                {mine.length} Total
                            </span>
                        </div>

                        {mine.length === 0 ? (
                            <div className="p-10 text-center text-slate-400 space-y-2">
                                <div className="w-12 h-12 rounded-xl bg-slate-50 text-slate-300 flex items-center justify-center mx-auto">
                                    <FaBus size={22} />
                                </div>
                                <p className="text-xs font-semibold text-slate-600">No transport requests submitted</p>
                                <p className="text-[11px] text-slate-400">Fill out the form to request a bus pass for the ongoing semester.</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
                                {mine.map(reg => (
                                    <div key={reg._id} className="p-4 sm:p-5 hover:bg-slate-50/50 transition-colors space-y-2">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="space-y-0.5">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-bold px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded-md border border-indigo-100">
                                                        Route {reg.route?.routeNumber || '—'}
                                                    </span>
                                                    {reg.academicYear && (
                                                        <span className="text-[11px] text-slate-400 font-medium">
                                                            {reg.academicYear}
                                                        </span>
                                                    )}
                                                </div>
                                                <h3 className="font-bold text-slate-900 text-sm mt-1">
                                                    {reg.route?.origin || 'Origin'} → {reg.route?.destination || 'Destination'}
                                                </h3>
                                            </div>
                                            <StatusPill status={reg.status} />
                                        </div>

                                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 font-medium pt-1">
                                            <span className="flex items-center gap-1.5 text-slate-700">
                                                <FaMapMarkerAlt size={10} className="text-indigo-500" />
                                                Stop: <span className="font-bold">{reg.stop || '—'}</span>
                                            </span>
                                            {reg.pickupTime && (
                                                <span className="flex items-center gap-1.5">
                                                    <FaClock size={10} className="text-slate-400" />
                                                    Pickup: <span className="font-semibold">{reg.pickupTime}</span>
                                                </span>
                                            )}
                                            <span className="text-slate-400 text-[11px]">
                                                Requested on {formatDate(reg.createdAt)}
                                            </span>
                                        </div>

                                        {reg.reviewNote && (
                                            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5 text-xs text-slate-600 mt-2">
                                                <span className="font-bold text-slate-800">Coordinator Remark:</span> {reg.reviewNote}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default TransportRequest;