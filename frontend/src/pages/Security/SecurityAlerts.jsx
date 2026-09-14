import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBroadcastTower, FaPlus, FaSearch, FaCheckCircle,
    FaTimes, FaMapMarkerAlt, FaUsers, FaSpinner, FaEye, FaExclamationCircle
} from 'react-icons/fa';
import {
    SECURITY_API,
    ALERT_CATEGORIES,
    SEVERITIES,
    StatusPill,
    SeverityPill,
    formatDate,
    SecurityPageHeader,
    SummaryStrip,
    inputCls,
    selectCls,
    labelCls,
    btnAmber,
    btnGhost,
    btnActionEye,
    modalBackdrop,
    modalPanel,
    EmptyState,
    LoadingState,
    ErrorState,
    useAuthConfig
} from './SecurityShared';

const SecurityAlerts = () => {
    const [alerts, setAlerts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('Active');
    const [severityFilter, setSeverityFilter] = useState('ALL');
    const [showModal, setShowModal] = useState(false);
    const [selectedAlert, setSelectedAlert] = useState(null);
    const [showResolveModal, setShowResolveModal] = useState(false);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [resolutionNotes, setResolutionNotes] = useState('');
    const [resolving, setResolving] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [form, setForm] = useState({
        title: '',
        message: '',
        severity: 'High',
        category: 'General Security',
        affectedLocation: 'Entire Campus',
        targetAudience: 'All Campus'
    });

    const authConfig = useAuthConfig();

    const fetchAlerts = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const params = {};
            if (statusFilter !== 'ALL') params.status = statusFilter;
            if (severityFilter !== 'ALL') params.severity = severityFilter;

            const res = await axios.get(`${SECURITY_API}/alerts`, { ...authConfig, params });
            setAlerts(res.data);
        } catch (err) {
            console.error('Failed to fetch security alerts:', err);
            setError(err.response?.data?.message || 'Failed to load security alerts');
            toast.error(err.response?.data?.message || 'Failed to load security alerts');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, severityFilter, authConfig]);

    useEffect(() => {
        fetchAlerts();
    }, [fetchAlerts]);

    // Filter alerts by search term
    const filteredAlerts = useMemo(() => {
        if (!search.trim()) return alerts;
        const q = search.toLowerCase();
        return alerts.filter(a =>
            a.alertCode?.toLowerCase().includes(q) ||
            a.title?.toLowerCase().includes(q) ||
            a.message?.toLowerCase().includes(q) ||
            a.affectedLocation?.toLowerCase().includes(q) ||
            a.category?.toLowerCase().includes(q)
        );
    }, [alerts, search]);

    // Operational summary calculations
    const summaryItems = useMemo(() => {
        const total = alerts.length;
        const active = alerts.filter(a => a.status === 'Active').length;
        const critical = alerts.filter(a => a.severity === 'Critical').length;
        const high = alerts.filter(a => a.severity === 'High').length;
        const resolved = alerts.filter(a => a.status === 'Resolved').length;
        return [
            { label: 'Active Alerts', value: active, color: 'text-amber-600' },
            { label: 'Critical / Emergency', value: critical, color: 'text-rose-600' },
            { label: 'High Priority', value: high, color: 'text-orange-600' },
            { label: 'Resolved History', value: resolved, color: 'text-emerald-600' },
            { label: 'Total Recorded', value: total, color: 'text-slate-800' }
        ];
    }, [alerts]);

    const handleCreateAlert = async (e) => {
        e.preventDefault();
        if (!form.title.trim() || !form.message.trim()) {
            toast.error('Please provide alert title and message');
            return;
        }

        try {
            setSubmitting(true);
            await axios.post(`${SECURITY_API}/alerts`, form, authConfig);
            toast.success(`Security alert "${form.title}" published`);
            setShowModal(false);
            setForm({
                title: '',
                message: '',
                severity: 'High',
                category: 'General Security',
                affectedLocation: 'Entire Campus',
                targetAudience: 'All Campus'
            });
            fetchAlerts();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to publish security alert');
        } finally {
            setSubmitting(false);
        }
    };

    const handleResolve = async () => {
        if (!resolutionNotes || resolutionNotes.trim().length < 3) {
            toast.error('Please provide resolution or all-clear notes');
            return;
        }

        try {
            setResolving(true);
            await axios.patch(`${SECURITY_API}/alerts/${selectedAlert._id}`, {
                status: 'Resolved',
                resolutionNotes: resolutionNotes.trim()
            }, authConfig);
            toast.success('Security alert marked as resolved');
            setShowResolveModal(false);
            setResolutionNotes('');
            fetchAlerts();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to resolve alert');
        } finally {
            setResolving(false);
        }
    };

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
            {/* Standard ERP Page Header */}
            <SecurityPageHeader
                icon={FaBroadcastTower}
                title="Security Alerts & Advisories"
                subtitle="Publish targeted security alerts, emergency advisories, and campus warnings."
                action={
                    <button
                        onClick={() => setShowModal(true)}
                        className={btnAmber}
                    >
                        <FaPlus className="text-xs" />
                        Issue Security Alert
                    </button>
                }
            />

            {/* Operational Metrics Ribbon */}
            <SummaryStrip items={summaryItems} />

            {/* Filter Toolbar */}
            <div className="bg-white p-3 sm:p-4 rounded-xl shadow-2xs border border-slate-200/90 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="relative">
                    <FaSearch className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search alert code, headline, area..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className={`${inputCls} pl-8.5`}
                    />
                </div>
                <div>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className={selectCls}
                    >
                        <option value="Active">Active Alerts Only</option>
                        <option value="Resolved">Resolved Alert History</option>
                        <option value="ALL">All Alerts</option>
                    </select>
                </div>
                <div className="flex items-center gap-2">
                    <select
                        value={severityFilter}
                        onChange={(e) => setSeverityFilter(e.target.value)}
                        className={`${selectCls} flex-1`}
                    >
                        <option value="ALL">All Severities</option>
                        {SEVERITIES.map(s => (
                            <option key={s} value={s}>{s}</option>
                        ))}
                    </select>
                    {(search || statusFilter !== 'Active' || severityFilter !== 'ALL') && (
                        <button
                            onClick={() => {
                                setSearch('');
                                setStatusFilter('Active');
                                setSeverityFilter('ALL');
                            }}
                            className={`${btnGhost} shrink-0`}
                            title="Reset filters"
                        >
                            Reset
                        </button>
                    )}
                </div>
            </div>

            {/* Alert List */}
            <div className="space-y-3">
                {loading ? (
                    <LoadingState message="Loading security alerts…" />
                ) : error ? (
                    <ErrorState message={error} onRetry={fetchAlerts} />
                ) : filteredAlerts.length === 0 ? (
                    <EmptyState
                        icon={FaBroadcastTower}
                        title="No security alerts found"
                        sub="There are currently no active alerts matching your selection. Campus conditions are reporting normal."
                    />
                ) : (
                    filteredAlerts.map((al) => (
                        <div
                            key={al._id}
                            className={`bg-white p-4 rounded-xl shadow-2xs border transition-all text-xs ${
                                al.status === 'Active' && al.severity === 'Critical'
                                    ? 'border-rose-300 ring-1 ring-rose-100 bg-rose-50/20'
                                    : al.status === 'Active' && al.severity === 'High'
                                    ? 'border-amber-300 ring-1 ring-amber-100 bg-amber-50/15'
                                    : 'border-slate-200/90'
                            }`}
                        >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                <div className="space-y-1.5 flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-mono font-bold text-[11px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                            {al.alertCode}
                                        </span>
                                        <SeverityPill severity={al.severity} />
                                        <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full text-[11px] font-medium">
                                            {al.category}
                                        </span>
                                        <StatusPill status={al.status} />
                                    </div>

                                    <h3 className="text-sm font-bold text-slate-900 leading-snug">{al.title}</h3>
                                    <p className="text-slate-700 leading-relaxed">{al.message}</p>

                                    <div className="flex flex-wrap items-center gap-3.5 text-[11px] text-slate-500 pt-1.5 border-t border-slate-100">
                                        <span className="flex items-center gap-1">
                                            <FaMapMarkerAlt className="text-rose-400" />
                                            <strong className="text-slate-700">Area:</strong> {al.affectedLocation}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <FaUsers className="text-blue-500" />
                                            <strong className="text-slate-700">Audience:</strong> {al.targetAudience}
                                        </span>
                                        <span>
                                            <strong className="text-slate-700">Issued:</strong> {formatDate(al.createdAt)} at {new Date(al.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                        <span>
                                            <strong className="text-slate-700">Officer:</strong> {al.createdBy?.name || 'Security Officer'}
                                        </span>
                                    </div>

                                    {al.resolutionNotes && (
                                        <div className="bg-emerald-50 text-emerald-900 p-2.5 rounded-lg text-[11px] border border-emerald-200 mt-2">
                                            <strong>Resolution / All Clear:</strong> {al.resolutionNotes}
                                        </div>
                                    )}
                                </div>

                                <div className="flex items-center gap-1.5 self-end sm:self-start shrink-0">
                                    <button
                                        onClick={() => {
                                            setSelectedAlert(al);
                                            setShowDetailModal(true);
                                        }}
                                        className={btnActionEye}
                                        title="View Full Advisory"
                                        aria-label="View Full Advisory"
                                    >
                                        <FaEye className="text-xs" />
                                    </button>
                                    {al.status === 'Active' && (
                                        <button
                                            onClick={() => {
                                                setSelectedAlert(al);
                                                setResolutionNotes('');
                                                setShowResolveModal(true);
                                            }}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors shadow-2xs"
                                            title="Mark Alert as Resolved"
                                        >
                                            <FaCheckCircle className="text-[10px]" />
                                            Resolve
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Create Alert Modal */}
            {showModal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/75">
                            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <FaBroadcastTower className="text-amber-600" />
                                Issue Security Alert / Advisory
                            </h2>
                            <button
                                onClick={() => setShowModal(false)}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>
                        <form onSubmit={handleCreateAlert} className="p-5 space-y-3.5 overflow-y-auto flex-1 text-xs">
                            <div>
                                <label className={labelCls}>Alert Headline *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Gate 3 Temporary Closure for Pipeline Repairs"
                                    value={form.title}
                                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                                    className={inputCls}
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div>
                                    <label className={labelCls}>Severity Level *</label>
                                    <select
                                        value={form.severity}
                                        onChange={(e) => setForm({ ...form, severity: e.target.value })}
                                        className={selectCls}
                                    >
                                        {SEVERITIES.map(s => (
                                            <option key={s} value={s}>{s}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Category *</label>
                                    <select
                                        value={form.category}
                                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                                        className={selectCls}
                                    >
                                        {ALERT_CATEGORIES.map(c => (
                                            <option key={c} value={c}>{c}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Affected Campus Location *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Gate 3, North Perimeter, All Campus"
                                        value={form.affectedLocation}
                                        onChange={(e) => setForm({ ...form, affectedLocation: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Target Audience *</label>
                                    <select
                                        value={form.targetAudience}
                                        onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
                                        className={selectCls}
                                    >
                                        <option value="Security Team">Security Team Only (Internal Advisory)</option>
                                        <option value="Staff Only">Staff Only</option>
                                        <option value="Students Only">Students Only</option>
                                        <option value="Hostel Residents">Hostel Residents</option>
                                        <option value="All Campus">All Campus (Broadcast)</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className={labelCls}>Alert Message Details *</label>
                                <textarea
                                    required
                                    rows={4}
                                    placeholder="Provide clear operational instructions, safety guidelines, detours, or expected resolution time..."
                                    value={form.message}
                                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                                    className={inputCls}
                                />
                            </div>
                            <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className={btnGhost}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className={btnAmber}
                                >
                                    {submitting && <FaSpinner className="animate-spin text-xs" />}
                                    Publish Alert
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Resolve Modal */}
            {showResolveModal && selectedAlert && (
                <div className={modalBackdrop}>
                    <div className="bg-white rounded-xl border border-slate-200/90 shadow-xl w-full max-w-md p-5 space-y-3.5 text-xs">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                            <h3 className="font-bold text-slate-900 text-sm">Resolve Alert: {selectedAlert.alertCode}</h3>
                            <button onClick={() => setShowResolveModal(false)} className="text-slate-400 hover:text-slate-600">
                                <FaTimes className="text-xs" />
                            </button>
                        </div>
                        <p className="text-slate-600 font-medium">{selectedAlert.title}</p>
                        <div>
                            <label className={labelCls}>Resolution / All Clear Notes *</label>
                            <textarea
                                rows={3}
                                placeholder="e.g. Repairs complete, normal traffic restored at Gate 3..."
                                value={resolutionNotes}
                                onChange={(e) => setResolutionNotes(e.target.value)}
                                className={inputCls}
                            />
                        </div>
                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => setShowResolveModal(false)}
                                className={btnGhost}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={resolving}
                                onClick={handleResolve}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs transition-colors shadow-2xs disabled:opacity-50"
                            >
                                {resolving && <FaSpinner className="animate-spin text-xs" />}
                                Confirm Resolved
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Alert Details Modal */}
            {showDetailModal && selectedAlert && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/75">
                            <div>
                                <div className="text-[10px] font-mono font-bold text-amber-800">{selectedAlert.alertCode}</div>
                                <h2 className="text-sm font-bold text-slate-900">{selectedAlert.title}</h2>
                            </div>
                            <button
                                onClick={() => setShowDetailModal(false)}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>
                        <div className="p-5 space-y-3.5 overflow-y-auto flex-1 text-xs text-slate-700">
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Severity</span>
                                    <SeverityPill severity={selectedAlert.severity} />
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Category</span>
                                    <span className="font-semibold text-slate-800">{selectedAlert.category}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Status</span>
                                    <StatusPill status={selectedAlert.status} />
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Affected Area</span>
                                    <span className="font-medium text-slate-800">{selectedAlert.affectedLocation}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Target Audience</span>
                                    <span className="font-medium text-slate-800">{selectedAlert.targetAudience}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Issued By</span>
                                    <span className="font-semibold text-slate-800">{selectedAlert.createdBy?.name || 'Security Officer'}</span>
                                </div>
                            </div>

                            <div>
                                <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wide mb-1">Message Details:</h4>
                                <p className="bg-slate-50 p-3 rounded-lg border border-slate-200/70 text-slate-800 leading-relaxed whitespace-pre-wrap">{selectedAlert.message}</p>
                            </div>

                            {selectedAlert.resolutionNotes && (
                                <div>
                                    <h4 className="font-bold text-emerald-800 text-[11px] uppercase tracking-wide mb-1">Resolution Notes:</h4>
                                    <p className="bg-emerald-50 text-emerald-900 p-2.5 rounded-lg border border-emerald-200">{selectedAlert.resolutionNotes}</p>
                                </div>
                            )}
                        </div>
                        <div className="px-5 py-3 border-t border-slate-200 flex justify-end bg-slate-50/75">
                            <button
                                type="button"
                                onClick={() => setShowDetailModal(false)}
                                className={btnGhost}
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

export default SecurityAlerts;
