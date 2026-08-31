import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import { FaSpinner, FaSearch, FaEye, FaCheckCircle, FaTimesCircle, FaBan, FaPlay, FaBus } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, REG_STATUSES, StatusPill, formatDate, useAuthConfig,
    inputCls, labelCls, btnPrimary, btnGhost, modalBackdrop, modalPanel
} from './TransportShared';

const BusRegistration = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [regs, setRegs] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('');
    const [routeFilter, setRouteFilter] = useState('');
    const [search, setSearch] = useState('');
    const [detail, setDetail] = useState(null);
    const [saving, setSaving] = useState(false);
    const [review, setReview] = useState(null); // { mode: 'approve'|'reject', item }
    const [reviewForm, setReviewForm] = useState({ vehicle: '', stop: '', pickupTime: '', reviewNote: '' });

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (statusFilter) params.status = statusFilter;
            if (routeFilter) params.route = routeFilter;
            if (search) params.search = search;

            const [regsRes, routesRes, vehiclesRes] = await Promise.all([
                axios.get(`${TRANSPORT_API}/registrations`, { ...config, params }),
                axios.get(`${TRANSPORT_API}/routes`, { ...config }),
                axios.get(`${TRANSPORT_API}/vehicles`, { ...config, params: { status: 'Active' } })
            ]);
            setRegs(Array.isArray(regsRes.data) ? regsRes.data : []);
            setRoutes(Array.isArray(routesRes.data) ? routesRes.data : []);
            setVehicles(Array.isArray(vehiclesRes.data) ? vehiclesRes.data : []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load registrations');
        } finally {
            setLoading(false);
        }
    }, [config, statusFilter, routeFilter, search]);

    useEffect(() => { load(); }, [load]);

    const openReview = (mode, item) => {
        setReviewForm({ vehicle: item.vehicle?._id || '', stop: item.stop || '', pickupTime: item.pickupTime || '', reviewNote: '' });
        setReview({ mode, item });
    };

    const submitReview = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const payload = { status: review.mode === 'approve' ? 'Approved' : 'Rejected' };
            if (review.mode === 'approve') {
                payload.vehicle = reviewForm.vehicle || undefined;
                payload.stop = reviewForm.stop;
                payload.pickupTime = reviewForm.pickupTime || undefined;
            }
            payload.reviewNote = reviewForm.reviewNote;
            await axios.patch(`${TRANSPORT_API}/registrations/${review.item._id}`, payload, config);
            toast.success(review.mode === 'approve' ? 'Registration approved' : 'Registration rejected');
            setReview(null);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        } finally {
            setSaving(false);
        }
    };

    const quickPatch = async (item, status, message) => {
        if (!window.confirm(`${message} (${item.user?.name || 'user'})?`)) return;
        try {
            await axios.patch(`${TRANSPORT_API}/registrations/${item._id}`, { status }, config);
            toast.success(message.replace(/\s*$/, '').toLowerCase());
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
    };

    const stopList = (reg) => (reg.route?.stops || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Transport Registration</h1>
                    <p className="text-sm text-gray-500">Review transport requests submitted by students and staff ({user?.name || ''})</p>
                </div>
                <button onClick={load} className={btnGhost}><FaSearch className="mr-1" /> Refresh</button>
            </div>

            <div className="bg-white border rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div>
                    <label className={labelCls}>Status</label>
                    <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={inputCls}>
                        <option value="">All Statuses</option>
                        {REG_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                </div>
                <div>
                    <label className={labelCls}>Route</label>
                    <select value={routeFilter} onChange={e => setRouteFilter(e.target.value)} className={inputCls}>
                        <option value="">All Routes</option>
                        {(routes || []).map(r => <option key={r._id} value={r._id}>{r.routeNumber}</option>)}
                    </select>
                </div>
                <div>
                    <label className={labelCls}>Search user</label>
                    <div className="relative mt-1">
                        <FaSearch className="absolute left-3 top-3 text-gray-400 text-xs" />
                        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, email, enrollment no" className={`${inputCls} pl-8`} />
                    </div>
                </div>
            </div>

            <div className="bg-white border rounded-xl overflow-x-auto">
                <div className="px-4 py-3 border-b bg-gray-50 font-bold text-gray-800 text-sm">Registration Requests ({regs.length})</div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-gray-400">Loading registrations…</div>
                ) : regs.length === 0 ? (
                    <div className="px-4 py-10 text-center text-gray-400">
                        <div className="text-3xl mb-2"><FaBus className="mx-auto opacity-40" /></div>
                        No registration requests found.
                    </div>
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                <th className="px-4 py-3">User</th>
                                <th className="px-4 py-3">Route</th>
                                <th className="px-4 py-3">Stop / Pickup</th>
                                <th className="px-4 py-3">Requested</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {regs.map(reg => (
                                <tr key={reg._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-gray-800">{reg.user?.name || '—'}</div>
                                        <div className="text-xs text-gray-400">{reg.user?.email || ''} · {reg.user?.role || ''}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-gray-800">{reg.route?.routeNumber || '—'}</div>
                                        <div className="text-xs text-gray-400">{reg.route?.origin || ''} → {reg.route?.destination || ''}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div>{reg.stop || '—'}</div>
                                        <div className="text-xs text-gray-400">{reg.pickupTime || ''}</div>
                                    </td>
                                    <td className="px-4 py-3">{formatDate(reg.createdAt)}</td>
                                    <td className="px-4 py-3"><StatusPill status={reg.status} /></td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <button title="View" onClick={() => setDetail(reg)} className="p-2 text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md"><FaEye /></button>
                                            {reg.status === 'Pending' && (
                                                <>
                                                    <button title="Approve" onClick={() => openReview('approve', reg)} className="p-2 text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md"><FaCheckCircle /></button>
                                                    <button title="Reject" onClick={() => openReview('reject', reg)} className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"><FaTimesCircle /></button>
                                                </>
                                            )}
                                            {reg.status === 'Approved' && (
                                                <>
                                                    <button title="Activate" onClick={() => quickPatch(reg, 'Active', 'Activate registration')} className="p-2 text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md"><FaPlay /></button>
                                                    <button title="Cancel" onClick={() => quickPatch(reg, 'Cancelled', 'Cancel registration')} className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"><FaBan /></button>
                                                </>
                                            )}
                                            {reg.status === 'Active' && (
                                                <button title="Cancel" onClick={() => quickPatch(reg, 'Cancelled', 'Cancel registration')} className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"><FaBan /></button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {review && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold text-gray-800">{review.mode === 'approve' ? 'Approve Registration' : 'Reject Registration'}</h2>
                            <button onClick={() => setReview(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <form onSubmit={submitReview} className="space-y-4">
                            <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-600">
                                <span className="font-bold">{review.item.user?.name}</span> · {review.item.route?.routeNumber || ''} ({review.item.route?.origin || ''} → {review.item.route?.destination || ''}) · Stop: {review.item.stop || '—'}
                            </div>
                            {review.mode === 'approve' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className={labelCls}>Assign Vehicle</label>
                                        <select value={reviewForm.vehicle} onChange={e => setReviewForm({ ...reviewForm, vehicle: e.target.value })} className={inputCls}>
                                            <option value="">Not assigned</option>
                                            {(vehicles || []).map(v => <option key={v._id} value={v._id}>{v.registrationNumber}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className={labelCls}>Pickup Time</label>
                                        <input type="time" value={reviewForm.pickupTime} onChange={e => setReviewForm({ ...reviewForm, pickupTime: e.target.value })} className={inputCls} />
                                    </div>
                                </div>
                            )}
                            <div>
                                <label className={labelCls}>{review.mode === 'approve' ? 'Stop (optional)' : 'Reason (required for rejection clarity)'}</label>
                                {review.mode === 'approve' ? (
                                    <select value={reviewForm.stop} onChange={e => setReviewForm({ ...reviewForm, stop: e.target.value })} className={inputCls}>
                                        <option value="">Current stop</option>
                                        {stopList(review.item).map((s, i) => <option key={i} value={s.name}>{i + 1}. {s.name}</option>)}
                                    </select>
                                ) : (
                                    <input required value={reviewForm.reviewNote} onChange={e => setReviewForm({ ...reviewForm, reviewNote: e.target.value })} placeholder="e.g. Route capacity full for the semester" className={inputCls} />
                                )}
                            </div>
                            <div>
                                <label className={labelCls}>Note (visible to the applicant)</label>
                                <textarea value={reviewForm.reviewNote} onChange={e => setReviewForm({ ...reviewForm, reviewNote: e.target.value })} rows="2" className={inputCls} />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setReview(null)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin" />} {review.mode === 'approve' ? 'Approve' : 'Reject'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {detail && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold text-gray-800">Registration Details</h2>
                            <button onClick={() => setDetail(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <div className="space-y-3 text-sm">
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Applicant</span><span className="font-semibold">{detail.user?.name || '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Email</span><span className="font-semibold">{detail.user?.email || '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Role</span><span className="font-semibold">{detail.user?.role || '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Route</span><span className="font-semibold">{detail.route?.routeNumber || '—'} · {detail.route?.origin || ''} → {detail.route?.destination || ''}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Stop</span><span className="font-semibold">{detail.stop || '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Pickup Time</span><span className="font-semibold">{detail.pickupTime || '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Academic Year</span><span className="font-semibold">{detail.academicYear || '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Vehicle</span><span className="font-semibold">{detail.vehicle?.registrationNumber || '—'}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Status</span><span><StatusPill status={detail.status} /></span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Requested On</span><span className="font-semibold">{formatDate(detail.createdAt)}</span></div>
                            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Reviewer Note</span><span className="font-semibold">{detail.reviewNote || '—'}</span></div>
                        </div>
                        <div className="flex justify-end mt-5"><button onClick={() => setDetail(null)} className={btnPrimary}>Close</button></div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BusRegistration;