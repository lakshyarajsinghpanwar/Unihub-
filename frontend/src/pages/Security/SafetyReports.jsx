import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaHardHat, FaPlus, FaSearch, FaTimes, FaEye, FaSpinner,
    FaMapMarkerAlt, FaTools
} from 'react-icons/fa';
import {
    SECURITY_API,
    HAZARD_TYPES,
    SEVERITIES,
    StatusPill,
    SeverityPill,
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

const SAFETY_STATUSES = [
    'Reported',
    'Inspection In Progress',
    'Action Ordered',
    'Resolved',
    'False Alarm'
];

const SafetyReports = () => {
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [severityFilter, setSeverityFilter] = useState('ALL');
    const [hazardFilter, setHazardFilter] = useState('ALL');
    const [showModal, setShowModal] = useState(false);
    const [selectedReport, setSelectedReport] = useState(null);
    const [showUpdateModal, setShowUpdateModal] = useState(false);
    const [updateStatus, setUpdateStatus] = useState('');
    const [correctiveAction, setCorrectiveAction] = useState('');
    const [updating, setUpdating] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [form, setForm] = useState({
        title: '',
        hazardType: 'Fire Hazard / Extinguisher Defect',
        location: '',
        locationDetails: '',
        severity: 'High',
        description: '',
        recommendedAction: ''
    });

    const authConfig = useAuthConfig();

    const fetchReports = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const params = {};
            if (statusFilter !== 'ALL') params.status = statusFilter;
            if (severityFilter !== 'ALL') params.severity = severityFilter;
            if (hazardFilter !== 'ALL') params.hazardType = hazardFilter;
            if (search) params.search = search;

            const res = await axios.get(`${SECURITY_API}/safety-reports`, { ...authConfig, params });
            setReports(res.data);
        } catch (err) {
            console.error('Failed to fetch safety reports:', err);
            setError(err.response?.data?.message || 'Failed to load safety reports');
            toast.error(err.response?.data?.message || 'Failed to load safety reports');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, severityFilter, hazardFilter, search, authConfig]);

    useEffect(() => {
        fetchReports();
    }, [fetchReports]);

    // Operational summary calculations
    const summaryItems = useMemo(() => {
        const total = reports.length;
        const open = reports.filter(r => ['Reported', 'Inspection In Progress', 'Action Ordered'].includes(r.status)).length;
        const criticalOrHigh = reports.filter(r => ['Critical', 'High'].includes(r.severity)).length;
        const resolved = reports.filter(r => r.status === 'Resolved').length;
        return [
            { label: 'Total Hazards Logged', value: total, color: 'text-slate-800' },
            { label: 'Open Hazards', value: open, color: 'text-amber-600' },
            { label: 'Critical / High Severity', value: criticalOrHigh, color: 'text-rose-600' },
            { label: 'Resolved / Remediated', value: resolved, color: 'text-emerald-600' }
        ];
    }, [reports]);

    const handleCreateReport = async (e) => {
        e.preventDefault();
        if (!form.title.trim() || !form.location.trim() || !form.description.trim()) {
            toast.error('Please fill in title, location, and description');
            return;
        }

        try {
            setSubmitting(true);
            await axios.post(`${SECURITY_API}/safety-reports`, form, authConfig);
            toast.success(`Safety hazard report "${form.title}" submitted successfully`);
            setShowModal(false);
            setForm({
                title: '',
                hazardType: 'Fire Hazard / Extinguisher Defect',
                location: '',
                locationDetails: '',
                severity: 'High',
                description: '',
                recommendedAction: ''
            });
            fetchReports();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to submit safety report');
        } finally {
            setSubmitting(false);
        }
    };

    const handleUpdateStatus = async () => {
        if (!updateStatus) return;
        if (updateStatus === 'Resolved' && (!correctiveAction || correctiveAction.trim().length < 5)) {
            toast.error('Corrective action details (min 5 characters) are required to mark hazard as resolved');
            return;
        }

        try {
            setUpdating(true);
            await axios.patch(`${SECURITY_API}/safety-reports/${selectedReport._id}`, {
                status: updateStatus,
                correctiveActionTaken: correctiveAction.trim()
            }, authConfig);
            toast.success(`Safety report status updated to ${updateStatus}`);
            setShowUpdateModal(false);
            setCorrectiveAction('');
            fetchReports();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update safety report');
        } finally {
            setUpdating(false);
        }
    };

    const handleResetFilters = () => {
        setSearch('');
        setStatusFilter('ALL');
        setSeverityFilter('ALL');
        setHazardFilter('ALL');
    };

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
            {/* Standard ERP Page Header */}
            <SecurityPageHeader
                icon={FaHardHat}
                title="Campus Safety & Hazard Reports"
                subtitle="Identify, inspect, and track preventive remediation for physical, fire, electrical, and structural hazards."
                action={
                    <button
                        onClick={() => setShowModal(true)}
                        className={btnPrimary}
                    >
                        <FaPlus className="text-xs" />
                        Report Safety Hazard
                    </button>
                }
            />

            {/* Operational Metrics Ribbon */}
            <SummaryStrip items={summaryItems} />

            {/* Filter Toolbar */}
            <div className="bg-white p-3 sm:p-4 rounded-xl shadow-2xs border border-slate-200/90 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                <div className="relative sm:col-span-2">
                    <FaSearch className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search hazard report #, title, location..."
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
                        <option value="ALL">All Statuses</option>
                        {SAFETY_STATUSES.map(s => (
                            <option key={s} value={s}>{s}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <select
                        value={severityFilter}
                        onChange={(e) => setSeverityFilter(e.target.value)}
                        className={selectCls}
                    >
                        <option value="ALL">All Severities</option>
                        {SEVERITIES.map(s => (
                            <option key={s} value={s}>{s}</option>
                        ))}
                    </select>
                </div>
                <div className="flex items-center gap-2">
                    <select
                        value={hazardFilter}
                        onChange={(e) => setHazardFilter(e.target.value)}
                        className={`${selectCls} flex-1`}
                    >
                        <option value="ALL">All Hazard Categories</option>
                        {HAZARD_TYPES.map(h => (
                            <option key={h} value={h}>{h}</option>
                        ))}
                    </select>
                    {(search || statusFilter !== 'ALL' || severityFilter !== 'ALL' || hazardFilter !== 'ALL') && (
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

            {/* Safety Hazards Table */}
            <div className="bg-white rounded-xl shadow-2xs border border-slate-200/90 overflow-hidden">
                {loading ? (
                    <LoadingState message="Loading safety reports…" />
                ) : error ? (
                    <ErrorState message={error} onRetry={fetchReports} />
                ) : reports.length === 0 ? (
                    <EmptyState
                        icon={FaHardHat}
                        title="No safety hazards found"
                        sub="All inspected campus facilities are currently passing safety compliance standards."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                                <tr>
                                    <th className="py-2.5 px-3.5">Report #</th>
                                    <th className="py-2.5 px-3.5">Hazard &amp; Title</th>
                                    <th className="py-2.5 px-3.5">Location</th>
                                    <th className="py-2.5 px-3.5">Severity</th>
                                    <th className="py-2.5 px-3.5">Status</th>
                                    <th className="py-2.5 px-3.5">Logged On</th>
                                    <th className="py-2.5 px-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                {reports.map((rep) => (
                                    <tr key={rep._id} className="hover:bg-slate-50/75 transition-colors">
                                        <td className="py-2.5 px-3.5 font-mono font-bold text-amber-800 text-xs">
                                            {rep.reportNumber}
                                        </td>
                                        <td className="py-2.5 px-3.5 max-w-xs">
                                            <div className="font-semibold text-slate-900 truncate" title={rep.title}>{rep.title}</div>
                                            <div className="text-[11px] text-slate-500">{rep.hazardType}</div>
                                        </td>
                                        <td className="py-2.5 px-3.5">
                                            <div className="flex items-center gap-1.5 text-slate-800">
                                                <FaMapMarkerAlt className="text-slate-400 text-[10px] shrink-0" />
                                                <span className="font-medium">{rep.location}</span>
                                            </div>
                                            {rep.locationDetails && (
                                                <div className="text-[11px] text-slate-400">{rep.locationDetails}</div>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3.5">
                                            <SeverityPill severity={rep.severity} />
                                        </td>
                                        <td className="py-2.5 px-3.5">
                                            <StatusPill status={rep.status} />
                                        </td>
                                        <td className="py-2.5 px-3.5 text-[11px] text-slate-600">
                                            {formatDate(rep.createdAt)}
                                        </td>
                                        <td className="py-2.5 px-3.5 text-right">
                                            <button
                                                onClick={() => {
                                                    setSelectedReport(rep);
                                                    setUpdateStatus(rep.status);
                                                    setCorrectiveAction(rep.correctiveActionTaken || '');
                                                    setShowUpdateModal(true);
                                                }}
                                                className={btnActionEye}
                                                title="View & Inspect Hazard"
                                                aria-label="View & Inspect Hazard"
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

            {/* Create Safety Hazard Modal */}
            {showModal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/75">
                            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <FaHardHat className="text-amber-600" />
                                Report Campus Safety Hazard
                            </h2>
                            <button
                                onClick={() => setShowModal(false)}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>
                        <form onSubmit={handleCreateReport} className="p-5 space-y-3.5 overflow-y-auto flex-1 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="sm:col-span-2">
                                    <label className={labelCls}>Hazard Title *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Blocked Fire Exit Corridor on 2nd Floor, Electrical Panel Sparking"
                                        value={form.title}
                                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Hazard Category *</label>
                                    <select
                                        value={form.hazardType}
                                        onChange={(e) => setForm({ ...form, hazardType: e.target.value })}
                                        className={selectCls}
                                    >
                                        {HAZARD_TYPES.map(h => (
                                            <option key={h} value={h}>{h}</option>
                                        ))}
                                    </select>
                                </div>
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
                                    <label className={labelCls}>Campus Location *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Sardar Bhawan, Block B"
                                        value={form.location}
                                        onChange={(e) => setForm({ ...form, location: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Location Details (Room/Corridor)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. 2nd Floor East Staircase"
                                        value={form.locationDetails}
                                        onChange={(e) => setForm({ ...form, locationDetails: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className={labelCls}>Hazard Description * (min 5 characters)</label>
                                    <textarea
                                        required
                                        rows={3}
                                        placeholder="Describe the physical condition, potential risk to students/staff, and any observed damage..."
                                        value={form.description}
                                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className={labelCls}>Recommended Preventive / Corrective Action</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Clear obstruction immediately, Dispatch electrician, Replace fire extinguisher"
                                        value={form.recommendedAction}
                                        onChange={(e) => setForm({ ...form, recommendedAction: e.target.value })}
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
                                    Log Safety Report
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Inspection & Remediation Details Modal */}
            {showUpdateModal && selectedReport && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/75">
                            <div>
                                <div className="text-[10px] font-mono font-bold text-amber-800">{selectedReport.reportNumber}</div>
                                <h2 className="text-sm font-bold text-slate-900">{selectedReport.title}</h2>
                            </div>
                            <button
                                onClick={() => setShowUpdateModal(false)}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>
                        <div className="p-5 space-y-3.5 overflow-y-auto flex-1 text-xs text-slate-700">
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Category</span>
                                    <span className="font-semibold text-slate-800">{selectedReport.hazardType}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Severity</span>
                                    <SeverityPill severity={selectedReport.severity} />
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Status</span>
                                    <StatusPill status={selectedReport.status} />
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Location</span>
                                    <span className="font-medium text-slate-800">{selectedReport.location} {selectedReport.locationDetails ? `(${selectedReport.locationDetails})` : ''}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Reported On</span>
                                    <span className="text-slate-700">{formatDate(selectedReport.createdAt)}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Reported By</span>
                                    <span className="font-semibold text-slate-800">{selectedReport.reportedBy?.name || 'Security Officer'}</span>
                                </div>
                            </div>

                            <div>
                                <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wide mb-1">Hazard Condition:</h4>
                                <p className="bg-slate-50 p-3 rounded-lg border border-slate-200/70 text-slate-800 leading-relaxed whitespace-pre-wrap">{selectedReport.description}</p>
                            </div>

                            {selectedReport.recommendedAction && (
                                <div>
                                    <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wide mb-1">Recommended Remediation:</h4>
                                    <p className="bg-slate-50 p-2.5 rounded-lg border border-slate-200/70 text-slate-700">{selectedReport.recommendedAction}</p>
                                </div>
                            )}

                            {selectedReport.correctiveActionTaken && (
                                <div>
                                    <h4 className="font-bold text-emerald-800 text-[11px] uppercase tracking-wide mb-1">Remediation Completed:</h4>
                                    <p className="bg-emerald-50 text-emerald-900 p-2.5 rounded-lg border border-emerald-200">{selectedReport.correctiveActionTaken}</p>
                                </div>
                            )}

                            {/* Inspection Action Form */}
                            <div className="border-t border-slate-200 pt-3.5 space-y-2.5">
                                <h4 className="font-bold text-slate-900 text-xs">Update Inspection &amp; Action Status:</h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <div>
                                        <label className={labelCls}>Status</label>
                                        <select
                                            value={updateStatus}
                                            onChange={(e) => setUpdateStatus(e.target.value)}
                                            className={selectCls}
                                        >
                                            {SAFETY_STATUSES.map(s => (
                                                <option key={s} value={s}>{s}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className={labelCls}>
                                            Corrective Action Taken {updateStatus === 'Resolved' && <span className="text-rose-600">*</span>}
                                        </label>
                                        <input
                                            type="text"
                                            placeholder={updateStatus === 'Resolved' ? 'Required for resolution...' : 'e.g. Electrician repaired wiring'}
                                            value={correctiveAction}
                                            onChange={(e) => setCorrectiveAction(e.target.value)}
                                            className={inputCls}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="px-5 py-3 border-t border-slate-200 flex justify-end gap-2 bg-slate-50/75">
                            <button
                                type="button"
                                onClick={() => setShowUpdateModal(false)}
                                className={btnGhost}
                            >
                                Close
                            </button>
                            <button
                                type="button"
                                disabled={updating || (updateStatus === selectedReport.status && correctiveAction === (selectedReport.correctiveActionTaken || ''))}
                                onClick={handleUpdateStatus}
                                className={btnPrimary}
                            >
                                {updating && <FaSpinner className="animate-spin text-xs" />}
                                Save Inspection Update
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SafetyReports;
