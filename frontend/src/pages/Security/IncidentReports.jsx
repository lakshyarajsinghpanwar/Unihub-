import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaShieldAlt, FaPlus, FaSearch, FaExclamationTriangle,
    FaTimes, FaEye, FaMapMarkerAlt, FaSpinner, FaHistory
} from 'react-icons/fa';
import {
    SECURITY_API,
    INCIDENT_TYPES,
    INCIDENT_STATUSES,
    SEVERITIES,
    StatusPill,
    SeverityPill,
    formatDate,
    SecurityPageHeader,
    SummaryStrip,
    inputCls,
    selectCls,
    labelCls,
    btnDanger,
    btnGhost,
    btnActionEye,
    modalBackdrop,
    modalPanel,
    EmptyState,
    LoadingState,
    ErrorState,
    useAuthConfig
} from './SecurityShared';

const IncidentReports = () => {
    const [incidents, setIncidents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [severityFilter, setSeverityFilter] = useState('ALL');
    const [typeFilter, setTypeFilter] = useState('ALL');
    const [showModal, setShowModal] = useState(false);
    const [selectedIncident, setSelectedIncident] = useState(null);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [updatingStatus, setUpdatingStatus] = useState(false);
    const [statusNote, setStatusNote] = useState('');
    const [newStatus, setNewStatus] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const [form, setForm] = useState({
        title: '',
        incidentType: 'Unauthorized Access',
        incidentDate: new Date().toISOString().split('T')[0],
        incidentTime: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
        location: '',
        locationDetails: '',
        severity: 'Medium',
        description: '',
        peopleInvolved: '',
        witnesses: '',
        immediateActionTaken: ''
    });

    const authConfig = useAuthConfig();

    const fetchIncidents = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const params = {};
            if (statusFilter !== 'ALL') params.status = statusFilter;
            if (severityFilter !== 'ALL') params.severity = severityFilter;
            if (typeFilter !== 'ALL') params.incidentType = typeFilter;
            if (search) params.search = search;

            const res = await axios.get(`${SECURITY_API}/incidents`, { ...authConfig, params });
            setIncidents(res.data);
        } catch (err) {
            console.error('Failed to fetch incidents:', err);
            setError(err.response?.data?.message || 'Failed to load incident reports');
            toast.error(err.response?.data?.message || 'Failed to load incident reports');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, severityFilter, typeFilter, search, authConfig]);

    useEffect(() => {
        fetchIncidents();
    }, [fetchIncidents]);

    // Operational summary calculations
    const summaryItems = useMemo(() => {
        const total = incidents.length;
        const reported = incidents.filter(i => i.status === 'Reported').length;
        const underInvestigation = incidents.filter(i => i.status === 'Under Investigation').length;
        const escalated = incidents.filter(i => i.status === 'Escalated').length;
        const resolved = incidents.filter(i => ['Resolved', 'Closed'].includes(i.status)).length;
        return [
            { label: 'Total Incidents', value: total, color: 'text-slate-800' },
            { label: 'Reported', value: reported, color: 'text-blue-600' },
            { label: 'Under Investigation', value: underInvestigation, color: 'text-purple-600' },
            { label: 'Escalated', value: escalated, color: 'text-rose-600' },
            { label: 'Resolved / Closed', value: resolved, color: 'text-emerald-600' }
        ];
    }, [incidents]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.title.trim() || !form.location.trim() || !form.description.trim()) {
            toast.error('Please fill in all required fields');
            return;
        }

        try {
            setSubmitting(true);
            await axios.post(`${SECURITY_API}/incidents`, form, authConfig);
            toast.success('Security incident report logged successfully');
            setShowModal(false);
            setForm({
                title: '',
                incidentType: 'Unauthorized Access',
                incidentDate: new Date().toISOString().split('T')[0],
                incidentTime: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
                location: '',
                locationDetails: '',
                severity: 'Medium',
                description: '',
                peopleInvolved: '',
                witnesses: '',
                immediateActionTaken: ''
            });
            fetchIncidents();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create incident report');
        } finally {
            setSubmitting(false);
        }
    };

    const handleUpdateStatus = async () => {
        if (!newStatus) return;
        if (['Resolved', 'Closed'].includes(newStatus) && (!statusNote || statusNote.trim().length < 5)) {
            toast.error(`Resolution notes (min 5 characters) are required to mark an incident as ${newStatus}`);
            return;
        }

        try {
            setUpdatingStatus(true);
            await axios.patch(`${SECURITY_API}/incidents/${selectedIncident._id}`, {
                status: newStatus,
                resolutionNotes: statusNote
            }, authConfig);
            toast.success(`Incident status updated to ${newStatus}`);
            setShowDetailModal(false);
            setStatusNote('');
            setNewStatus('');
            fetchIncidents();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update status');
        } finally {
            setUpdatingStatus(false);
        }
    };

    const handleResetFilters = () => {
        setSearch('');
        setStatusFilter('ALL');
        setSeverityFilter('ALL');
        setTypeFilter('ALL');
    };

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
            {/* Standard ERP Page Header */}
            <SecurityPageHeader
                icon={FaShieldAlt}
                title="Security Incident Reports"
                subtitle="Log, investigate, and resolve campus security occurrences and emergencies."
                action={
                    <button
                        onClick={() => setShowModal(true)}
                        className={btnDanger}
                    >
                        <FaPlus className="text-xs" />
                        Log Incident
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
                        placeholder="Search incident ID, title, location, people..."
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
                        {INCIDENT_STATUSES.map(s => (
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
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        className={`${selectCls} flex-1`}
                    >
                        <option value="ALL">All Incident Types</option>
                        {INCIDENT_TYPES.map(t => (
                            <option key={t} value={t}>{t}</option>
                        ))}
                    </select>
                    {(search || statusFilter !== 'ALL' || severityFilter !== 'ALL' || typeFilter !== 'ALL') && (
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

            {/* Incidents Table */}
            <div className="bg-white rounded-xl shadow-2xs border border-slate-200/90 overflow-hidden">
                {loading ? (
                    <LoadingState message="Loading security incidents…" />
                ) : error ? (
                    <ErrorState message={error} onRetry={fetchIncidents} />
                ) : incidents.length === 0 ? (
                    <EmptyState
                        icon={FaShieldAlt}
                        title="No security incidents found"
                        sub="There are no security records matching the current filter criteria."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                                <tr>
                                    <th className="py-2.5 px-3.5">Incident ID</th>
                                    <th className="py-2.5 px-3.5">Title & Type</th>
                                    <th className="py-2.5 px-3.5">Location</th>
                                    <th className="py-2.5 px-3.5">Date & Time</th>
                                    <th className="py-2.5 px-3.5">Severity</th>
                                    <th className="py-2.5 px-3.5">Status</th>
                                    <th className="py-2.5 px-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                {incidents.map((inc) => (
                                    <tr key={inc._id} className="hover:bg-slate-50/75 transition-colors">
                                        <td className="py-2.5 px-3.5 font-mono font-bold text-rose-700 text-xs">
                                            {inc.incidentNumber}
                                        </td>
                                        <td className="py-2.5 px-3.5 max-w-xs">
                                            <div className="font-semibold text-slate-900 truncate" title={inc.title}>{inc.title}</div>
                                            <div className="text-[11px] text-slate-500">{inc.incidentType}</div>
                                        </td>
                                        <td className="py-2.5 px-3.5">
                                            <div className="flex items-center gap-1.5 text-slate-800">
                                                <FaMapMarkerAlt className="text-slate-400 text-[10px] shrink-0" />
                                                <span className="font-medium">{inc.location}</span>
                                            </div>
                                            {inc.locationDetails && (
                                                <div className="text-[11px] text-slate-400">{inc.locationDetails}</div>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3.5 text-[11px] text-slate-600">
                                            <div>{formatDate(inc.incidentDate)}</div>
                                            <div className="text-slate-400">{inc.incidentTime}</div>
                                        </td>
                                        <td className="py-2.5 px-3.5">
                                            <SeverityPill severity={inc.severity} />
                                        </td>
                                        <td className="py-2.5 px-3.5">
                                            <StatusPill status={inc.status} />
                                        </td>
                                        <td className="py-2.5 px-3.5 text-right">
                                            <button
                                                onClick={() => {
                                                    setSelectedIncident(inc);
                                                    setNewStatus(inc.status);
                                                    setStatusNote(inc.resolutionNotes || '');
                                                    setShowDetailModal(true);
                                                }}
                                                className={btnActionEye}
                                                title="View & Update Incident"
                                                aria-label="View & Update Incident"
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

            {/* Create Incident Modal */}
            {showModal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/75">
                            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <FaShieldAlt className="text-rose-600" />
                                Log New Security Incident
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
                                <div className="sm:col-span-2">
                                    <label className={labelCls}>Incident Title *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Unauthorized entry attempt at Gate 3"
                                        value={form.title}
                                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Incident Type *</label>
                                    <select
                                        value={form.incidentType}
                                        onChange={(e) => setForm({ ...form, incidentType: e.target.value })}
                                        className={selectCls}
                                    >
                                        {INCIDENT_TYPES.map(t => (
                                            <option key={t} value={t}>{t}</option>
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
                                    <label className={labelCls}>Incident Date *</label>
                                    <input
                                        type="date"
                                        required
                                        value={form.incidentDate}
                                        onChange={(e) => setForm({ ...form, incidentDate: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Incident Time</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. 10:30 AM"
                                        value={form.incidentTime}
                                        onChange={(e) => setForm({ ...form, incidentTime: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Campus Location *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Gate 3 (Service Gate)"
                                        value={form.location}
                                        onChange={(e) => setForm({ ...form, location: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Location Details (Floor/Room)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Near Loading Dock"
                                        value={form.locationDetails}
                                        onChange={(e) => setForm({ ...form, locationDetails: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className={labelCls}>Detailed Description * (min 10 characters)</label>
                                    <textarea
                                        required
                                        rows={3}
                                        placeholder="Describe what occurred, factual timeline, persons or vehicles observed..."
                                        value={form.description}
                                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>People Involved / Suspects</label>
                                    <input
                                        type="text"
                                        placeholder="Names, descriptions, vehicle numbers..."
                                        value={form.peopleInvolved}
                                        onChange={(e) => setForm({ ...form, peopleInvolved: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Witnesses</label>
                                    <input
                                        type="text"
                                        placeholder="Names and contact details"
                                        value={form.witnesses}
                                        onChange={(e) => setForm({ ...form, witnesses: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className={labelCls}>Immediate Action Taken</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Gate secured, Guard dispatched, Area inspected"
                                        value={form.immediateActionTaken}
                                        onChange={(e) => setForm({ ...form, immediateActionTaken: e.target.value })}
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
                                    className={btnDanger}
                                >
                                    {submitting && <FaSpinner className="animate-spin text-xs" />}
                                    Submit Report
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Incident Details & Audit Timeline Modal */}
            {showDetailModal && selectedIncident && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/75">
                            <div>
                                <div className="text-[10px] font-mono font-bold text-rose-700">{selectedIncident.incidentNumber}</div>
                                <h2 className="text-sm font-bold text-slate-900">{selectedIncident.title}</h2>
                            </div>
                            <button
                                onClick={() => setShowDetailModal(false)}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>
                        <div className="p-5 space-y-3.5 overflow-y-auto flex-1 text-xs text-slate-700">
                            {/* Metadata Grid */}
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Type</span>
                                    <span className="font-semibold text-slate-800">{selectedIncident.incidentType}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Severity</span>
                                    <SeverityPill severity={selectedIncident.severity} />
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Status</span>
                                    <StatusPill status={selectedIncident.status} />
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Location</span>
                                    <span className="font-medium text-slate-800">{selectedIncident.location} {selectedIncident.locationDetails ? `(${selectedIncident.locationDetails})` : ''}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Occurred On</span>
                                    <span className="text-slate-700">{formatDate(selectedIncident.incidentDate)} · {selectedIncident.incidentTime}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Reported By</span>
                                    <span className="font-semibold text-slate-800">{selectedIncident.reportedBy?.name || 'Security Officer'}</span>
                                    {selectedIncident.reportedBy?.staffPosition && (
                                        <span className="text-[10px] text-slate-400 block">{selectedIncident.reportedBy.staffPosition}</span>
                                    )}
                                </div>
                            </div>

                            {/* Description */}
                            <div>
                                <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wide mb-1">Description:</h4>
                                <p className="bg-slate-50 p-3 rounded-lg border border-slate-200/70 text-slate-800 leading-relaxed whitespace-pre-wrap">{selectedIncident.description}</p>
                            </div>

                            {selectedIncident.peopleInvolved && (
                                <div>
                                    <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wide mb-1">People Involved / Suspects:</h4>
                                    <p className="bg-slate-50 p-2.5 rounded-lg border border-slate-200/70 text-slate-700">{selectedIncident.peopleInvolved}</p>
                                </div>
                            )}

                            {selectedIncident.immediateActionTaken && (
                                <div>
                                    <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wide mb-1">Immediate Action Taken:</h4>
                                    <p className="bg-slate-50 p-2.5 rounded-lg border border-slate-200/70 text-slate-700">{selectedIncident.immediateActionTaken}</p>
                                </div>
                            )}

                            {selectedIncident.resolutionNotes && (
                                <div>
                                    <h4 className="font-bold text-emerald-800 text-[11px] uppercase tracking-wide mb-1">Resolution Notes:</h4>
                                    <p className="bg-emerald-50 text-emerald-900 p-2.5 rounded-lg border border-emerald-200">{selectedIncident.resolutionNotes}</p>
                                </div>
                            )}

                            {/* Audit Timeline */}
                            {selectedIncident.timeline?.length > 0 && (
                                <div>
                                    <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                        <FaHistory className="text-slate-400" /> Audit Timeline:
                                    </h4>
                                    <div className="space-y-2 border-l-2 border-slate-200 pl-3.5 ml-1.5 text-xs">
                                        {selectedIncident.timeline.map((t, idx) => (
                                            <div key={idx} className="relative">
                                                <div className="font-semibold text-slate-800">{t.action}</div>
                                                <div className="text-[11px] text-slate-400">
                                                    {new Date(t.time).toLocaleString('en-IN')} · {t.officer || 'Security Officer'}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Status Workflow Updater */}
                            <div className="border-t border-slate-200 pt-3.5 space-y-2.5">
                                <h4 className="font-bold text-slate-900 text-xs">Update Incident Status:</h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <div>
                                        <label className={labelCls}>New Status</label>
                                        <select
                                            value={newStatus}
                                            onChange={(e) => setNewStatus(e.target.value)}
                                            className={selectCls}
                                        >
                                            {INCIDENT_STATUSES.map(s => (
                                                <option key={s} value={s}>{s}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className={labelCls}>
                                            Resolution / Action Note {['Resolved', 'Closed'].includes(newStatus) && <span className="text-rose-600">*</span>}
                                        </label>
                                        <input
                                            type="text"
                                            placeholder={['Resolved', 'Closed'].includes(newStatus) ? 'Required for resolution...' : 'Optional notes...'}
                                            value={statusNote}
                                            onChange={(e) => setStatusNote(e.target.value)}
                                            className={inputCls}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="px-5 py-3 border-t border-slate-200 flex justify-end gap-2 bg-slate-50/75">
                            <button
                                type="button"
                                onClick={() => setShowDetailModal(false)}
                                className={btnGhost}
                            >
                                Close
                            </button>
                            <button
                                type="button"
                                disabled={updatingStatus || newStatus === selectedIncident.status}
                                onClick={handleUpdateStatus}
                                className={btnDanger}
                            >
                                {updatingStatus && <FaSpinner className="animate-spin text-xs" />}
                                Update Status
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default IncidentReports;
