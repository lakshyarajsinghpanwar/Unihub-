import { useEffect, useState, useCallback, useMemo } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaSearch, FaEye, FaCheckCircle, FaTimes, FaBan,
    FaClipboardCheck, FaRedo, FaUserGraduate, FaUserTie
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    TRANSPORT_API, REG_STATUSES, StatusPill, formatDate,
    TransportPageHeader, SummaryStrip, useAuthConfig, inputCls, labelCls, btnPrimary, btnGhost,
    btnActionEye, btnActionEdit, btnActionDanger, btnActionSuccess,
    modalBackdrop, modalPanel, EmptyState, LoadingState, ErrorState
} from './TransportShared';

const BusRegistration = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [regs, setRegs] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [statusFilter, setStatusFilter] = useState('');
    const [routeFilter, setRouteFilter] = useState('');
    const [search, setSearch] = useState('');
    const [detail, setDetail] = useState(null);
    const [saving, setSaving] = useState(false);
    const [review, setReview] = useState(null); // { mode: 'approve' | 'reject', item }
    const [reviewForm, setReviewForm] = useState({ vehicle: '', stop: '', pickupTime: '', reviewNote: '' });

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const params = {};
            if (statusFilter) params.status = statusFilter;
            if (routeFilter) params.route = routeFilter;
            if (search.trim()) params.search = search.trim();

            const [regsRes, routesRes, vehiclesRes] = await Promise.all([
                axios.get(`${TRANSPORT_API}/registrations`, { ...config, params }),
                axios.get(`${TRANSPORT_API}/routes`, config),
                axios.get(`${TRANSPORT_API}/vehicles`, { ...config, params: { status: 'Active' } })
            ]);
            setRegs(Array.isArray(regsRes.data) ? regsRes.data : []);
            setRoutes(Array.isArray(routesRes.data) ? routesRes.data : []);
            setVehicles(Array.isArray(vehiclesRes.data) ? vehiclesRes.data : []);
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to load registrations';
            setError(msg);
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    }, [config, statusFilter, routeFilter, search]);

    useEffect(() => {
        const timer = setTimeout(() => load(), 200);
        return () => clearTimeout(timer);
    }, [load]);

    const openReview = (mode, item) => {
        setReviewForm({
            vehicle: item.vehicle?._id || '',
            stop: item.stop || '',
            pickupTime: item.pickupTime || '',
            reviewNote: item.reviewNote || ''
        });
        setReview({ mode, item });
    };

    const submitReview = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const payload = {
                status: review.mode === 'approve' ? 'Approved' : 'Rejected',
                reviewNote: reviewForm.reviewNote.trim() || undefined
            };
            if (review.mode === 'approve') {
                payload.vehicle = reviewForm.vehicle || undefined;
                payload.stop = reviewForm.stop;
                payload.pickupTime = reviewForm.pickupTime || undefined;
            }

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

    const quickPatch = async (item, status, label) => {
        if (!window.confirm(`${label} registration for ${item.user?.name || 'this user'}?`)) return;
        try {
            await axios.patch(`${TRANSPORT_API}/registrations/${item._id}`, { status }, config);
            toast.success(`Registration marked ${status.toLowerCase()}`);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
    };

    const summaryItems = useMemo(() => {
        const total = regs.length;
        const pending = regs.filter(r => r.status === 'Pending').length;
        const approved = regs.filter(r => r.status === 'Approved' || r.status === 'Active').length;
        const rejected = regs.filter(r => r.status === 'Rejected').length;
        const cancelled = regs.filter(r => r.status === 'Cancelled').length;
        return [
            { label: 'Total Applications', value: total },
            { label: 'Pending Review', value: pending, color: pending > 0 ? 'text-amber-700' : 'text-slate-700' },
            { label: 'Approved & Active', value: approved, color: 'text-emerald-700' },
            { label: 'Rejected', value: rejected, color: 'text-rose-700' },
            { label: 'Cancelled', value: cancelled, color: 'text-slate-500' }
        ];
    }, [regs]);

    return (
        <div className="space-y-4">
            <TransportPageHeader
                title="Transport Registration"
                subtitle="Review and process student and staff transit service applications."
            />

            {/* Compact Summary Strip */}
            <SummaryStrip items={summaryItems} />

            {/* Compact Filter Toolbar */}
            <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <div className="flex flex-1 flex-wrap items-center gap-2">
                    <div className="relative flex-1 max-w-sm">
                        <FaSearch className="absolute left-3 top-2.5 text-slate-400 text-xs" />
                        <input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search applicant name, enrollment no..."
                            className={`${inputCls} pl-8 py-1.5 text-xs`}
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 sm:w-36"
                    >
                        <option value="">All Statuses</option>
                        {REG_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select
                        value={routeFilter}
                        onChange={e => setRouteFilter(e.target.value)}
                        className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 sm:w-44"
                    >
                        <option value="">All Routes</option>
                        {routes.map(r => (
                            <option key={r._id} value={r._id}>{r.routeNumber} — {r.routeName || r.origin}</option>
                        ))}
                    </select>
                </div>
                <div className="flex items-center justify-end gap-2 shrink-0">
                    <button onClick={load} className={btnGhost} title="Refresh registrations" aria-label="Refresh registrations">
                        <FaRedo className={`text-[11px] ${loading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                </div>
            </div>

            {/* Registrations Table */}
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Applicant Requests ({regs.length})
                    </span>
                </div>

                {loading ? (
                    <LoadingState message="Loading transit registrations from database…" />
                ) : error ? (
                    <ErrorState message={error} onRetry={load} />
                ) : regs.length === 0 ? (
                    <EmptyState
                        icon={FaClipboardCheck}
                        title="No transport requests found"
                        sub="When students or staff submit bus registration applications, they will appear here for review."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                            <thead className="text-[11px] text-slate-500 uppercase bg-slate-50/80 border-b border-slate-200 font-bold">
                                <tr>
                                    <th className="px-4 py-3">Applicant</th>
                                    <th className="px-4 py-3">Affiliation</th>
                                    <th className="px-4 py-3">Route</th>
                                    <th className="px-4 py-3">Pickup Stop</th>
                                    <th className="px-4 py-3">Academic Year</th>
                                    <th className="px-4 py-3">Applied On</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {regs.map(r => (
                                    <tr key={r._id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="px-4 py-3">
                                            {r.user?.isMissing ? (
                                                <div>
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                                        Unlinked Applicant
                                                    </span>
                                                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                                                        Ref: {r.user.rawId ? r.user.rawId.slice(-6) : '—'}
                                                    </div>
                                                </div>
                                            ) : (
                                                <div>
                                                    <div className="font-bold text-slate-900">{r.user?.name || '—'}</div>
                                                    <div className="text-[11px] font-mono text-slate-500">
                                                        {r.user?.enrollmentNo || r.user?.email || '—'}
                                                    </div>
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            {r.user?.isMissing ? (
                                                <span className="text-slate-400 text-[11px] italic">Unresolved profile</span>
                                            ) : (
                                                <div>
                                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                                        r.user?.role === 'student'
                                                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                                                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                    }`}>
                                                        {r.user?.role === 'student' ? <FaUserGraduate className="text-[9px]" /> : <FaUserTie className="text-[9px]" />}
                                                        {r.user?.role === 'staff' && r.user?.staffPosition ? r.user.staffPosition : (r.user?.role ? r.user.role.toUpperCase() : 'USER')}
                                                    </span>
                                                    <div className="text-[10px] text-slate-400 mt-0.5">{r.user?.department || ''}</div>
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-slate-800">
                                            {r.route ? (
                                                <div>
                                                    <div className="font-semibold text-slate-900">{r.route.routeNumber}</div>
                                                    <div className="text-[11px] text-slate-500 truncate max-w-xs">{r.route.origin} → {r.route.destination}</div>
                                                </div>
                                            ) : (
                                                <span className="text-slate-400">—</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-slate-700">
                                            <div className="font-medium text-slate-800">{r.stop || 'Designated Stop'}</div>
                                            {r.pickupTime && (
                                                <div className="text-[11px] font-mono text-slate-500">{r.pickupTime}</div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-slate-700 font-medium">
                                            {r.academicYear || '2026-2027'}
                                        </td>
                                        <td className="px-4 py-3 text-slate-500">
                                            {formatDate(r.createdAt)}
                                        </td>
                                        <td className="px-4 py-3">
                                            <StatusPill status={r.status} />
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                    onClick={() => setDetail(r)}
                                                    className={btnActionEye}
                                                    title="View registration details"
                                                    aria-label="View registration details"
                                                >
                                                    <FaEye className="text-xs" />
                                                </button>

                                                {r.status === 'Pending' && (
                                                    <>
                                                        <button
                                                            onClick={() => openReview('approve', r)}
                                                            className={btnActionSuccess}
                                                            title="Approve registration"
                                                            aria-label="Approve registration"
                                                        >
                                                            <FaCheckCircle className="text-xs" />
                                                        </button>
                                                        <button
                                                            onClick={() => openReview('reject', r)}
                                                            className={btnActionDanger}
                                                            title="Reject registration"
                                                            aria-label="Reject registration"
                                                        >
                                                            <FaTimes className="text-xs" />
                                                        </button>
                                                    </>
                                                )}

                                                {(r.status === 'Approved' || r.status === 'Active') && (
                                                    <button
                                                        onClick={() => quickPatch(r, 'Cancelled', 'Cancel')}
                                                        className={btnActionDanger}
                                                        title="Cancel service"
                                                        aria-label="Cancel service"
                                                    >
                                                        <FaBan className="text-xs" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Read-Only Registration Details Modal (Eye Action) */}
            {detail && (
                <div className={modalBackdrop}>
                    <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    Transport Request Details
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {detail.user?.name || 'Applicant'} · Route {detail.route?.routeNumber || 'Transit Line'}
                                </p>
                            </div>
                            <button
                                onClick={() => setDetail(null)}
                                className="text-slate-400 hover:text-slate-700 p-1"
                                title="Close modal"
                                aria-label="Close modal"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 overflow-y-auto text-xs text-slate-700">
                            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Applicant Name</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">{detail.user?.name || '—'}</div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Enrollment / Email</span>
                                    <div className="font-semibold text-slate-800 mt-0.5 font-mono">
                                        {detail.user?.enrollmentNo || detail.user?.email || '—'}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Affiliation / Role</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">
                                        {detail.user?.role === 'staff' && detail.user?.staffPosition
                                            ? `${detail.user.staffPosition} (Staff)`
                                            : detail.user?.role ? detail.user.role.toUpperCase() : 'USER'}
                                        {detail.user?.department ? ` · ${detail.user.department}` : ''}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Application Status</span>
                                    <div className="mt-1">
                                        <StatusPill status={detail.status} />
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Requested Route</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">
                                        {detail.route ? `${detail.route.routeNumber} (${detail.route.origin} → ${detail.route.destination})` : '—'}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Designated Stop</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">
                                        {detail.stop || '—'} {detail.pickupTime ? `· ${detail.pickupTime}` : ''}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Allocated Vehicle</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">
                                        {detail.vehicle ? `${detail.vehicle.registrationNumber} (${detail.vehicle.modelName || detail.vehicle.type || 'Bus'})` : 'Pending Allocation'}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Academic Year</span>
                                    <div className="font-semibold text-slate-800 mt-0.5">{detail.academicYear || '2026-2027'}</div>
                                </div>
                            </div>

                            {detail.reviewNote && (
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Reviewer Remarks</span>
                                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-slate-700 mt-1 whitespace-pre-wrap">
                                        {detail.reviewNote}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
                            <button onClick={() => setDetail(null)} className={btnGhost}>
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Review / Approval Modal */}
            {review && (
                <div className={modalBackdrop}>
                    <div className={`${modalPanel} max-w-lg`}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    {review.mode === 'approve' ? 'Approve Transit Request' : 'Reject Transit Request'}
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Applicant: {review.item?.user?.name || 'Applicant'} · Route {review.item?.route?.routeNumber}
                                </p>
                            </div>
                            <button
                                onClick={() => setReview(null)}
                                className="text-slate-400 hover:text-slate-700 p-1"
                                title="Close modal"
                                aria-label="Close modal"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>

                        <form onSubmit={submitReview} className="flex flex-col flex-1 overflow-hidden">
                            <div className="p-5 space-y-3.5 overflow-y-auto flex-1 text-xs">
                                {review.mode === 'approve' ? (
                                    <>
                                        <div>
                                            <label className={labelCls}>Assign Bus / Vehicle</label>
                                            <select
                                                value={reviewForm.vehicle}
                                                onChange={e => setReviewForm({ ...reviewForm, vehicle: e.target.value })}
                                                className={inputCls}
                                            >
                                                <option value="">Route Default / Unassigned</option>
                                                {vehicles.map(v => (
                                                    <option key={v._id} value={v._id}>
                                                        {v.registrationNumber} ({v.type}) {v.seatingCapacity ? `· Cap: ${v.seatingCapacity}` : ''}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div>
                                            <label className={labelCls}>Designated Pickup Stop *</label>
                                            {review.item?.route?.stops && review.item.route.stops.length > 0 ? (
                                                <select
                                                    required
                                                    value={reviewForm.stop}
                                                    onChange={e => setReviewForm({ ...reviewForm, stop: e.target.value })}
                                                    className={inputCls}
                                                >
                                                    <option value="">Select Route Stop</option>
                                                    {review.item.route.stops.map((s, idx) => (
                                                        <option key={s._id || idx} value={s.name}>
                                                            {idx + 1}. {s.name} {s.departureTime ? `(${s.departureTime})` : ''}
                                                        </option>
                                                    ))}
                                                    {review.item.stop && !review.item.route.stops.some(s => s.name === review.item.stop) && (
                                                        <option value={review.item.stop}>{review.item.stop} (Requested)</option>
                                                    )}
                                                </select>
                                            ) : (
                                                <input
                                                    required
                                                    value={reviewForm.stop}
                                                    onChange={e => setReviewForm({ ...reviewForm, stop: e.target.value })}
                                                    className={inputCls}
                                                    placeholder="Confirmed boarding stop"
                                                />
                                            )}
                                        </div>

                                        <div>
                                            <label className={labelCls}>Confirmed Pickup Time</label>
                                            <input
                                                type="time"
                                                value={reviewForm.pickupTime}
                                                onChange={e => setReviewForm({ ...reviewForm, pickupTime: e.target.value })}
                                                className={`${inputCls} font-mono`}
                                            />
                                        </div>
                                    </>
                                ) : (
                                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs">
                                        Are you sure you want to reject this transport application? The applicant will be notified of the decision.
                                    </div>
                                )}

                                <div>
                                    <label className={labelCls}>Review Remarks / Note</label>
                                    <textarea
                                        rows="2"
                                        value={reviewForm.reviewNote}
                                        onChange={e => setReviewForm({ ...reviewForm, reviewNote: e.target.value })}
                                        placeholder={review.mode === 'approve' ? 'Optional boarding instructions, bus card collection details...' : 'Reason for rejection (e.g. Route capacity full)...'}
                                        className={inputCls}
                                    />
                                </div>
                            </div>

                            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
                                <button type="button" onClick={() => setReview(null)} className={btnGhost}>
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className={review.mode === 'approve' ? btnPrimary : 'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-2xs'}
                                >
                                    {saving ? 'Processing…' : review.mode === 'approve' ? 'Confirm Approval' : 'Confirm Rejection'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BusRegistration;