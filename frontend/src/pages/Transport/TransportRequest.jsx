import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import { FaSpinner, FaBus, FaPaperPlane, FaListAlt } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, StatusPill, formatDate, useAuthConfig, inputCls, labelCls, btnPrimary, btnGhost
} from './TransportShared';

const TransportRequest = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [routes, setRoutes] = useState([]);
    const [mine, setMine] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({ route: '', stop: '', pickupTime: '', academicYear: '' });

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

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.route) { toast.error('Please select a route'); return; }
        if (!form.stop) { toast.error('Please select a stop'); return; }
        setSaving(true);
        try {
            await axios.post(`${TRANSPORT_API}/registrations`, {
                route: form.route,
                stop: form.stop,
                pickupTime: form.pickupTime || undefined,
                academicYear: form.academicYear || undefined
            }, config);
            toast.success('Transport request submitted for approval');
            setForm({ route: '', stop: '', pickupTime: '', academicYear: '' });
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to submit request');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">Request Transport</h1>
                <p className="text-sm text-gray-500">Choose a running bus route, your stop and pickup time ({user?.name || ''})</p>
            </div>

            {loading ? (
                <div className="px-4 py-10 text-center text-gray-400">Loading routes…</div>
            ) : routes.length === 0 ? (
                <div className="bg-white border rounded-xl px-4 py-12 text-center text-gray-400">
                    <div className="text-3xl mb-2"><FaBus className="mx-auto opacity-40" /></div>
                    No active bus routes are available right now. Please check back with the Transport Department.
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-white border rounded-xl p-5">
                        <h2 className="font-bold text-gray-800 mb-1">New Request</h2>
                        <p className="text-xs text-gray-400 mb-4">Your request will be reviewed by the Transport Manager.</p>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className={labelCls}>Route *</label>
                                <select required value={form.route} onChange={e => setForm({ ...form, route: e.target.value, stop: '' })} className={inputCls}>
                                    <option value="">Select route</option>
                                    {(routes || []).map(r => (
                                        <option key={r._id} value={r._id}>{r.routeNumber} — {r.origin} → {r.destination}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className={labelCls}>Pickup Stop *</label>
                                <select required value={form.stop} onChange={e => setForm({ ...form, stop: e.target.value })} className={inputCls} disabled={!form.route}>
                                    <option value="">{form.route ? 'Select stop' : 'Select a route first'}</option>
                                    {stops.map((s, i) => (
                                        <option key={i} value={s.name}>{s.name}{s.departureTime ? ' · ' + s.departureTime : ''}</option>
                                    ))}
                                </select>
                                {form.route && stops.length === 0 && (
                                    <p className="text-xs text-amber-600 mt-1">This route has no stops defined — the pickup point will be the origin.</p>
                                )}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className={labelCls}>Pickup Time</label>
                                    <input type="time" value={form.pickupTime} onChange={e => setForm({ ...form, pickupTime: e.target.value })} className={inputCls} />
                                </div>
                                <div>
                                    <label className={labelCls}>Academic Year</label>
                                    <input value={form.academicYear} onChange={e => setForm({ ...form, academicYear: e.target.value })} placeholder="e.g. 2026-2027" className={inputCls} />
                                </div>
                            </div>
                            <div className="flex justify-end">
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving ? <FaSpinner className="animate-spin" /> : <FaPaperPlane />} Submit Request
                                </button>
                            </div>
                        </form>
                    </div>

                    <div className="bg-white border rounded-xl overflow-hidden">
                        <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm flex items-center gap-2"><FaListAlt /> My Transport Requests ({mine.length})</div>
                        {mine.length === 0 ? (
                            <div className="px-4 py-10 text-center text-gray-400">
                                <div className="text-3xl mb-2"><FaBus className="mx-auto opacity-40" /></div>
                                You have not requested transport yet.
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-100 max-h-[420px] overflow-y-auto">
                                {mine.map(reg => (
                                    <div key={reg._id} className="p-4 px-5 hover:bg-gray-50">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex-1">
                                                <h3 className="font-semibold text-gray-900">{reg.route?.routeNumber || 'Route'}</h3>
                                                <p className="text-xs text-gray-500 mt-0.5">{reg.route?.origin || ''} → {reg.route?.destination || ''} · Stop: {reg.stop || '—'}</p>
                                                <div className="text-xs text-gray-400 mt-1">{reg.pickupTime ? 'Pickup ' + reg.pickupTime + ' · ' : ''}{formatDate(reg.createdAt)}</div>
                                            </div>
                                            <StatusPill status={reg.status} />
                                        </div>
                                        {reg.reviewNote && <p className="text-xs text-gray-500 bg-gray-50 rounded-md p-2 mt-2">Note: {reg.reviewNote}</p>}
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