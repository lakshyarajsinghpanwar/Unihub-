import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaExchangeAlt, FaPlus, FaSearch, FaSignInAlt, FaSignOutAlt,
    FaCar, FaTimes, FaEye, FaSpinner, FaMapMarkerAlt
} from 'react-icons/fa';
import {
    SECURITY_API,
    GATES,
    PERSON_CATEGORIES,
    VEHICLE_TYPES,
    StatusPill,
    formatDate,
    SecurityPageHeader,
    SummaryStrip,
    inputCls,
    selectCls,
    labelCls,
    btnPrimary,
    btnGhost,
    btnActionEye,
    modalBackdrop,
    modalPanel,
    EmptyState,
    LoadingState,
    ErrorState,
    useAuthConfig
} from './SecurityShared';

const GateLogs = () => {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [gateFilter, setGateFilter] = useState('ALL');
    const [typeFilter, setTypeFilter] = useState('ALL');
    const [categoryFilter, setCategoryFilter] = useState('ALL');
    const [dateFilter, setDateFilter] = useState(new Date().toISOString().split('T')[0]);
    const [showModal, setShowModal] = useState(false);
    const [selectedLog, setSelectedLog] = useState(null);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [form, setForm] = useState({
        gate: 'Gate 1 (Main Gate)',
        entryType: 'Entry',
        personCategory: 'Student',
        personName: '',
        personId: '',
        vehicleType: 'Pedestrian / None',
        vehicleNumber: '',
        purpose: '',
        remarks: ''
    });

    const authConfig = useAuthConfig();

    const fetchLogs = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const params = {};
            if (gateFilter !== 'ALL') params.gate = gateFilter;
            if (typeFilter !== 'ALL') params.entryType = typeFilter;
            if (categoryFilter !== 'ALL') params.personCategory = categoryFilter;
            if (dateFilter) params.date = dateFilter;
            if (search) params.search = search;

            const res = await axios.get(`${SECURITY_API}/gate-logs`, { ...authConfig, params });
            setLogs(res.data);
        } catch (err) {
            console.error('Failed to fetch gate logs:', err);
            setError(err.response?.data?.message || 'Failed to load gate logs');
            toast.error(err.response?.data?.message || 'Failed to load gate logs');
        } finally {
            setLoading(false);
        }
    }, [gateFilter, typeFilter, categoryFilter, dateFilter, search, authConfig]);

    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    // Operational summary calculations
    const summaryItems = useMemo(() => {
        const total = logs.length;
        const entries = logs.filter(l => l.entryType === 'Entry').length;
        const exits = logs.filter(l => l.entryType === 'Exit').length;
        const students = logs.filter(l => l.personCategory === 'Student').length;
        const staffAndOthers = logs.filter(l => l.personCategory !== 'Student').length;
        return [
            { label: 'Total Movements', value: total, color: 'text-slate-800' },
            { label: 'Entries', value: entries, color: 'text-emerald-600' },
            { label: 'Exits', value: exits, color: 'text-amber-600' },
            { label: 'Students', value: students, color: 'text-blue-600' },
            { label: 'Staff & Guests', value: staffAndOthers, color: 'text-indigo-600' }
        ];
    }, [logs]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.personName.trim()) {
            toast.error('Please specify person name');
            return;
        }

        if (form.vehicleType !== 'Pedestrian / None' && !form.vehicleNumber.trim()) {
            toast.error('Please enter the vehicle registration number');
            return;
        }

        try {
            setSubmitting(true);
            await axios.post(`${SECURITY_API}/gate-logs`, form, authConfig);
            toast.success(`Gate ${form.entryType.toLowerCase()} recorded for ${form.personName}`);
            setShowModal(false);
            setForm({
                gate: 'Gate 1 (Main Gate)',
                entryType: 'Entry',
                personCategory: 'Student',
                personName: '',
                personId: '',
                vehicleType: 'Pedestrian / None',
                vehicleNumber: '',
                purpose: '',
                remarks: ''
            });
            fetchLogs();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to record gate movement');
        } finally {
            setSubmitting(false);
        }
    };

    const handleResetFilters = () => {
        setSearch('');
        setGateFilter('ALL');
        setTypeFilter('ALL');
        setCategoryFilter('ALL');
        setDateFilter(new Date().toISOString().split('T')[0]);
    };

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
            {/* Standard ERP Page Header */}
            <SecurityPageHeader
                icon={FaExchangeAlt}
                title="Campus Gate Entry / Exit Logs"
                subtitle="Monitor campus entry and exit activity across university gates."
                action={
                    <button
                        onClick={() => setShowModal(true)}
                        className={btnPrimary}
                    >
                        <FaPlus className="text-xs" />
                        Record Checkpoint Movement
                    </button>
                }
            />

            {/* Operational Metrics Ribbon */}
            <SummaryStrip items={summaryItems} />

            {/* Filter Toolbar */}
            <div className="bg-white p-3 sm:p-4 rounded-xl shadow-2xs border border-slate-200/90 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                <div className="relative">
                    <FaSearch className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search name, ID, vehicle..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className={`${inputCls} pl-8.5`}
                    />
                </div>
                <div>
                    <select
                        value={gateFilter}
                        onChange={(e) => setGateFilter(e.target.value)}
                        className={selectCls}
                    >
                        <option value="ALL">All Gates</option>
                        {GATES.map(g => (
                            <option key={g} value={g}>{g}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <select
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        className={selectCls}
                    >
                        <option value="ALL">All Movements (Entry &amp; Exit)</option>
                        <option value="Entry">Entry Only</option>
                        <option value="Exit">Exit Only</option>
                    </select>
                </div>
                <div>
                    <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className={selectCls}
                    >
                        <option value="ALL">All Categories</option>
                        {PERSON_CATEGORIES.map(c => (
                            <option key={c} value={c}>{c}</option>
                        ))}
                    </select>
                </div>
                <div className="flex items-center gap-2">
                    <input
                        type="date"
                        value={dateFilter}
                        onChange={(e) => setDateFilter(e.target.value)}
                        className={`${inputCls} flex-1`}
                    />
                    {(search || gateFilter !== 'ALL' || typeFilter !== 'ALL' || categoryFilter !== 'ALL') && (
                        <button
                            onClick={handleResetFilters}
                            className={`${btnGhost} shrink-0`}
                            title="Reset filters"
                        >
                            Reset
                        </button>
                    )}
                </div>
            </div>

            {/* Logs Table */}
            <div className="bg-white rounded-xl shadow-2xs border border-slate-200/90 overflow-hidden">
                {loading ? (
                    <LoadingState message="Loading checkpoint activity…" />
                ) : error ? (
                    <ErrorState message={error} onRetry={fetchLogs} />
                ) : logs.length === 0 ? (
                    <EmptyState
                        icon={FaExchangeAlt}
                        title="No gate activity logged"
                        sub="There are no movement logs recorded matching the selected filter criteria."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                                <tr>
                                    <th className="py-2.5 px-3.5">Time</th>
                                    <th className="py-2.5 px-3.5">Movement</th>
                                    <th className="py-2.5 px-3.5">Gate</th>
                                    <th className="py-2.5 px-3.5">Person &amp; ID</th>
                                    <th className="py-2.5 px-3.5">Category</th>
                                    <th className="py-2.5 px-3.5">Vehicle</th>
                                    <th className="py-2.5 px-3.5">Purpose / Remarks</th>
                                    <th className="py-2.5 px-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                {logs.map((log) => (
                                    <tr key={log._id} className="hover:bg-slate-50/75 transition-colors">
                                        <td className="py-2.5 px-3.5 text-slate-600 font-mono text-[11px]">
                                            <div>{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                            <div className="text-[10px] text-slate-400">{formatDate(log.timestamp)}</div>
                                        </td>
                                        <td className="py-2.5 px-3.5">
                                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                                log.entryType === 'Entry'
                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                            }`}>
                                                {log.entryType === 'Entry' ? <FaSignInAlt className="text-[9px]" /> : <FaSignOutAlt className="text-[9px]" />}
                                                {log.entryType}
                                            </span>
                                        </td>
                                        <td className="py-2.5 px-3.5 font-medium text-slate-800">
                                            {log.gate}
                                        </td>
                                        <td className="py-2.5 px-3.5">
                                            <div className="font-semibold text-slate-900">{log.personName}</div>
                                            {log.personId && (
                                                <div className="text-[10px] text-slate-500 font-mono mt-0.5">{log.personId}</div>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3.5">
                                            <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px] font-medium">
                                                {log.personCategory}
                                            </span>
                                        </td>
                                        <td className="py-2.5 px-3.5 text-[11px]">
                                            {log.vehicleNumber ? (
                                                <div className="font-mono text-indigo-700 font-semibold flex items-center gap-1">
                                                    <FaCar className="text-[9px] text-indigo-500" /> {log.vehicleNumber}
                                                </div>
                                            ) : (
                                                <span className="text-slate-400">Pedestrian</span>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3.5 text-[11px] text-slate-600 max-w-xs truncate">
                                            {log.purpose || log.remarks || '—'}
                                        </td>
                                        <td className="py-2.5 px-3.5 text-right">
                                            <button
                                                onClick={() => {
                                                    setSelectedLog(log);
                                                    setShowDetailModal(true);
                                                }}
                                                className={btnActionEye}
                                                title="View Movement Details"
                                                aria-label="View Movement Details"
                                            >
                                                <FaEye className="text-xs" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Record Movement Modal */}
            {showModal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/75">
                            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <FaExchangeAlt className="text-indigo-600" />
                                Record Checkpoint Movement
                            </h2>
                            <button
                                onClick={() => setShowModal(false)}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 overflow-y-auto flex-1 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div>
                                    <label className={labelCls}>Gate Location *</label>
                                    <select
                                        value={form.gate}
                                        onChange={(e) => setForm({ ...form, gate: e.target.value })}
                                        className={selectCls}
                                    >
                                        {GATES.map(g => (
                                            <option key={g} value={g}>{g}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Movement Type *</label>
                                    <select
                                        value={form.entryType}
                                        onChange={(e) => setForm({ ...form, entryType: e.target.value })}
                                        className={`${selectCls} font-bold text-indigo-700`}
                                    >
                                        <option value="Entry">Entry (Entering Campus)</option>
                                        <option value="Exit">Exit (Leaving Campus)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Person Category *</label>
                                    <select
                                        value={form.personCategory}
                                        onChange={(e) => setForm({ ...form, personCategory: e.target.value })}
                                        className={selectCls}
                                    >
                                        {PERSON_CATEGORIES.map(c => (
                                            <option key={c} value={c}>{c}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Person Name *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="Full name"
                                        value={form.personName}
                                        onChange={(e) => setForm({ ...form, personName: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>ID / Enrollment # (Optional)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. 20261050001 or Staff ID"
                                        value={form.personId}
                                        onChange={(e) => setForm({ ...form, personId: e.target.value })}
                                        className={`${inputCls} font-mono`}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Vehicle Type *</label>
                                    <select
                                        value={form.vehicleType}
                                        onChange={(e) => {
                                            const vType = e.target.value;
                                            setForm({
                                                ...form,
                                                vehicleType: vType,
                                                vehicleNumber: vType === 'Pedestrian / None' ? '' : form.vehicleNumber
                                            });
                                        }}
                                        className={selectCls}
                                    >
                                        {VEHICLE_TYPES.map(v => (
                                            <option key={v} value={v}>{v}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>
                                        Vehicle Number {form.vehicleType !== 'Pedestrian / None' && <span className="text-rose-600">*</span>}
                                    </label>
                                    <input
                                        type="text"
                                        disabled={form.vehicleType === 'Pedestrian / None'}
                                        required={form.vehicleType !== 'Pedestrian / None'}
                                        placeholder={form.vehicleType === 'Pedestrian / None' ? 'N/A for Pedestrian' : 'e.g. GJ-05-AB-1234'}
                                        value={form.vehicleNumber}
                                        onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
                                        className={`${inputCls} font-mono uppercase disabled:bg-slate-100 disabled:text-slate-400`}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Purpose / Destination</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Academic Block, Hostel Outpass, Delivery"
                                        value={form.purpose}
                                        onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className={labelCls}>Remarks</label>
                                    <input
                                        type="text"
                                        placeholder="Optional observation notes..."
                                        value={form.remarks}
                                        onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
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
                                    className={btnPrimary}
                                >
                                    {submitting && <FaSpinner className="animate-spin text-xs" />}
                                    Log Movement
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Movement Details Modal */}
            {showDetailModal && selectedLog && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/75">
                            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <FaExchangeAlt className="text-indigo-600" />
                                Checkpoint Movement Details
                            </h2>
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
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Movement</span>
                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                        selectedLog.entryType === 'Entry'
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : 'bg-amber-50 text-amber-700 border-amber-200'
                                    }`}>
                                        {selectedLog.entryType === 'Entry' ? <FaSignInAlt className="text-[9px]" /> : <FaSignOutAlt className="text-[9px]" />}
                                        {selectedLog.entryType}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Gate</span>
                                    <span className="font-semibold text-slate-800">{selectedLog.gate}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Timestamp</span>
                                    <span className="text-slate-700">{formatDate(selectedLog.timestamp)} at {new Date(selectedLog.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Person Name</span>
                                    <span className="font-semibold text-slate-900">{selectedLog.personName}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Category</span>
                                    <span className="font-medium text-slate-800">{selectedLog.personCategory}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">ID / Enrollment #</span>
                                    <span className="font-mono text-slate-800">{selectedLog.personId || 'None'}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Vehicle Type</span>
                                    <span className="text-slate-700">{selectedLog.vehicleType}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Vehicle Number</span>
                                    <span className="font-mono font-semibold text-indigo-700">{selectedLog.vehicleNumber || 'Pedestrian'}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Recorded By</span>
                                    <span className="font-semibold text-slate-800">{selectedLog.loggedBy?.name || 'Security Officer'}</span>
                                    {selectedLog.loggedBy?.staffPosition && (
                                        <span className="text-[10px] text-slate-400 block">{selectedLog.loggedBy.staffPosition}</span>
                                    )}
                                </div>
                            </div>

                            {selectedLog.purpose && (
                                <div>
                                    <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wide mb-1">Purpose / Destination:</h4>
                                    <p className="bg-slate-50 p-2.5 rounded-lg border border-slate-200/70 text-slate-700">{selectedLog.purpose}</p>
                                </div>
                            )}

                            {selectedLog.remarks && (
                                <div>
                                    <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wide mb-1">Remarks &amp; Observations:</h4>
                                    <p className="bg-slate-50 p-2.5 rounded-lg border border-slate-200/70 text-slate-700">{selectedLog.remarks}</p>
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

export default GateLogs;
