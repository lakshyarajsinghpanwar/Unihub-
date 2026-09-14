import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaUserFriends, FaPlus, FaSearch, FaSignOutAlt, FaIdCard,
    FaTimes, FaPhone, FaCar, FaSpinner, FaEye
} from 'react-icons/fa';
import {
    SECURITY_API,
    GATES,
    VISIT_PURPOSES,
    ID_PROOF_TYPES,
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

const VisitorManagement = () => {
    const [visitors, setVisitors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('Checked In'); // default show active guests
    const [gateFilter, setGateFilter] = useState('ALL');
    const [showCheckInModal, setShowCheckInModal] = useState(false);
    const [selectedVisitor, setSelectedVisitor] = useState(null);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [checkingOutId, setCheckingOutId] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    const [form, setForm] = useState({
        visitorName: '',
        phoneNumber: '',
        idProofType: 'Government ID',
        idProofNumber: '',
        personToVisit: '',
        hostDepartment: '',
        purpose: 'Official Meeting',
        gateNumber: 'Gate 1 (Main Gate)',
        badgeNumber: '',
        vehicleNumber: '',
        notes: ''
    });

    const authConfig = useAuthConfig();

    const fetchVisitors = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const params = {};
            if (statusFilter !== 'ALL') params.status = statusFilter;
            if (gateFilter !== 'ALL') params.gateNumber = gateFilter;
            if (search) params.search = search;

            const res = await axios.get(`${SECURITY_API}/visitors`, { ...authConfig, params });
            setVisitors(res.data);
        } catch (err) {
            console.error('Failed to fetch visitors:', err);
            setError(err.response?.data?.message || 'Failed to load visitor records');
            toast.error(err.response?.data?.message || 'Failed to load visitor records');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, gateFilter, search, authConfig]);

    useEffect(() => {
        fetchVisitors();
    }, [fetchVisitors]);

    // Operational summary calculations
    const summaryItems = useMemo(() => {
        const activeInside = visitors.filter(v => v.status === 'Checked In').length;
        const checkedOut = visitors.filter(v => v.status === 'Checked Out').length;
        const total = visitors.length;
        const mainGateActive = visitors.filter(v => v.status === 'Checked In' && v.gateNumber?.includes('Gate 1')).length;
        return [
            { label: 'Active Guests Inside', value: activeInside, color: 'text-emerald-600' },
            { label: 'Checked Out History', value: checkedOut, color: 'text-slate-600' },
            { label: 'Main Gate Active', value: mainGateActive, color: 'text-blue-600' },
            { label: 'Total Logs', value: total, color: 'text-slate-800' }
        ];
    }, [visitors]);

    const handleCheckIn = async (e) => {
        e.preventDefault();
        if (!form.visitorName.trim() || !form.phoneNumber.trim() || !form.idProofNumber.trim() || !form.personToVisit.trim()) {
            toast.error('Please fill in all required fields');
            return;
        }

        const cleanPhone = form.phoneNumber.replace(/\D/g, '');
        if (cleanPhone.length < 10) {
            toast.error('Please enter a valid 10-digit mobile number');
            return;
        }

        try {
            setSubmitting(true);
            await axios.post(`${SECURITY_API}/visitors/check-in`, form, authConfig);
            toast.success(`Visitor pass issued for ${form.visitorName}`);
            setShowCheckInModal(false);
            setForm({
                visitorName: '',
                phoneNumber: '',
                idProofType: 'Government ID',
                idProofNumber: '',
                personToVisit: '',
                hostDepartment: '',
                purpose: 'Official Meeting',
                gateNumber: 'Gate 1 (Main Gate)',
                badgeNumber: '',
                vehicleNumber: '',
                notes: ''
            });
            fetchVisitors();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to check-in visitor');
        } finally {
            setSubmitting(false);
        }
    };

    const handleCheckOut = async (visitorId, name) => {
        try {
            setCheckingOutId(visitorId);
            await axios.post(`${SECURITY_API}/visitors/${visitorId}/check-out`, {}, authConfig);
            toast.success(`Visitor ${name} checked out successfully`);
            fetchVisitors();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to check out visitor');
        } finally {
            setCheckingOutId(null);
        }
    };

    const handleResetFilters = () => {
        setSearch('');
        setStatusFilter('ALL');
        setGateFilter('ALL');
    };

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
            {/* Standard ERP Page Header */}
            <SecurityPageHeader
                icon={FaUserFriends}
                title="Visitor Management System"
                subtitle="Register campus guests, monitor checked-in visitors, and manage gate passes."
                action={
                    <button
                        onClick={() => setShowCheckInModal(true)}
                        className={btnPrimary}
                    >
                        <FaPlus className="text-xs" />
                        New Visitor Check-In
                    </button>
                }
            />

            {/* Operational Metrics Ribbon */}
            <SummaryStrip items={summaryItems} />

            {/* Filter Toolbar */}
            <div className="bg-white p-3 sm:p-4 rounded-xl shadow-2xs border border-slate-200/90 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                <div className="relative sm:col-span-2">
                    <FaSearch className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search visitor name, host, phone, pass #, ID..."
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
                        <option value="Checked In">Active Visitors (Inside Campus)</option>
                        <option value="Checked Out">Checked Out History</option>
                        <option value="ALL">All Records</option>
                    </select>
                </div>
                <div className="flex items-center gap-2">
                    <select
                        value={gateFilter}
                        onChange={(e) => setGateFilter(e.target.value)}
                        className={`${selectCls} flex-1`}
                    >
                        <option value="ALL">All Gates</option>
                        {GATES.map(g => (
                            <option key={g} value={g}>{g}</option>
                        ))}
                    </select>
                    {(search || statusFilter !== 'Checked In' || gateFilter !== 'ALL') && (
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

            {/* Visitors Table */}
            <div className="bg-white rounded-xl shadow-2xs border border-slate-200/90 overflow-hidden">
                {loading ? (
                    <LoadingState message="Loading visitor records…" />
                ) : error ? (
                    <ErrorState message={error} onRetry={fetchVisitors} />
                ) : visitors.length === 0 ? (
                    <EmptyState
                        icon={FaUserFriends}
                        title="No visitors found"
                        sub="There are currently no visitor records matching the selected criteria."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                                <tr>
                                    <th className="py-2.5 px-3.5">Pass #</th>
                                    <th className="py-2.5 px-3.5">Visitor & Contact</th>
                                    <th className="py-2.5 px-3.5">Host / Department</th>
                                    <th className="py-2.5 px-3.5">Purpose</th>
                                    <th className="py-2.5 px-3.5">Check-In</th>
                                    <th className="py-2.5 px-3.5">Gate</th>
                                    <th className="py-2.5 px-3.5">Status</th>
                                    <th className="py-2.5 px-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                {visitors.map((v) => (
                                    <tr key={v._id} className="hover:bg-slate-50/75 transition-colors">
                                        <td className="py-2.5 px-3.5 font-mono font-bold text-blue-700 text-xs">
                                            {v.passNumber}
                                            {v.badgeNumber && (
                                                <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                                                    Badge: <span className="font-semibold text-slate-700">{v.badgeNumber}</span>
                                                </div>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3.5">
                                            <div className="font-semibold text-slate-900">{v.visitorName}</div>
                                            <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                                                <FaPhone className="text-[9px] text-slate-400" /> {v.phoneNumber}
                                            </div>
                                            <div className="text-[10px] text-slate-400 font-mono">
                                                {v.idProofType}: {v.idProofNumber}
                                            </div>
                                        </td>
                                        <td className="py-2.5 px-3.5">
                                            <div className="font-medium text-slate-800">{v.personToVisit}</div>
                                            {v.hostDepartment && (
                                                <div className="text-[11px] text-slate-400">{v.hostDepartment}</div>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3.5 text-[11px]">
                                            <span className="bg-slate-100 px-2 py-0.5 rounded font-medium text-slate-700 inline-block">
                                                {v.purpose}
                                            </span>
                                            {v.vehicleNumber && (
                                                <div className="text-[10px] text-slate-500 mt-1 flex items-center gap-1 font-mono">
                                                    <FaCar className="text-[9px]" /> {v.vehicleNumber}
                                                </div>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3.5 text-[11px] text-slate-600">
                                            <div>{formatDate(v.checkInTime)}</div>
                                            <div className="text-slate-400">{new Date(v.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                        </td>
                                        <td className="py-2.5 px-3.5 text-[11px] text-slate-600">
                                            {v.gateNumber}
                                        </td>
                                        <td className="py-2.5 px-3.5">
                                            <StatusPill status={v.status} />
                                        </td>
                                        <td className="py-2.5 px-3.5 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                    onClick={() => {
                                                        setSelectedVisitor(v);
                                                        setShowDetailModal(true);
                                                    }}
                                                    className={btnActionEye}
                                                    title="View Pass Details"
                                                    aria-label="View Pass Details"
                                                >
                                                    <FaEye className="text-xs" />
                                                </button>
                                                {v.status === 'Checked In' && (
                                                    <button
                                                        disabled={checkingOutId === v._id}
                                                        onClick={() => handleCheckOut(v._id, v.visitorName)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors shadow-2xs disabled:opacity-50"
                                                        title="Check Out Visitor"
                                                    >
                                                        {checkingOutId === v._id ? (
                                                            <FaSpinner className="animate-spin text-[10px]" />
                                                        ) : (
                                                            <FaSignOutAlt className="text-[10px]" />
                                                        )}
                                                        Check Out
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

            {/* New Visitor Check-In Modal */}
            {showCheckInModal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/75">
                            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <FaUserFriends className="text-blue-600" />
                                Visitor Gate Pass Registration
                            </h2>
                            <button
                                onClick={() => setShowCheckInModal(false)}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>
                        <form onSubmit={handleCheckIn} className="p-5 space-y-3.5 overflow-y-auto flex-1 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div>
                                    <label className={labelCls}>Visitor Full Name *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Rajesh Sharma"
                                        value={form.visitorName}
                                        onChange={(e) => setForm({ ...form, visitorName: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Phone Number (10-Digit) *</label>
                                    <input
                                        type="tel"
                                        required
                                        placeholder="e.g. 9876543210"
                                        value={form.phoneNumber}
                                        onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>ID Proof Type *</label>
                                    <select
                                        value={form.idProofType}
                                        onChange={(e) => setForm({ ...form, idProofType: e.target.value })}
                                        className={selectCls}
                                    >
                                        {ID_PROOF_TYPES.map(t => (
                                            <option key={t} value={t}>{t}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>ID Proof Number *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. XXXX-XXXX-1234"
                                        value={form.idProofNumber}
                                        onChange={(e) => setForm({ ...form, idProofNumber: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Person / Host to Visit *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Dr. Manshi Singh / Registrar Office"
                                        value={form.personToVisit}
                                        onChange={(e) => setForm({ ...form, personToVisit: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Host Department</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Computer Science / Admin"
                                        value={form.hostDepartment}
                                        onChange={(e) => setForm({ ...form, hostDepartment: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Visit Purpose *</label>
                                    <select
                                        value={form.purpose}
                                        onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                                        className={selectCls}
                                    >
                                        {VISIT_PURPOSES.map(p => (
                                            <option key={p} value={p}>{p}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Entry Gate *</label>
                                    <select
                                        value={form.gateNumber}
                                        onChange={(e) => setForm({ ...form, gateNumber: e.target.value })}
                                        className={selectCls}
                                    >
                                        {GATES.map(g => (
                                            <option key={g} value={g}>{g}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Visitor Badge # (Optional)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. V-104"
                                        value={form.badgeNumber}
                                        onChange={(e) => setForm({ ...form, badgeNumber: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Vehicle Number (If any)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. GJ-05-AB-1234"
                                        value={form.vehicleNumber}
                                        onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className={labelCls}>Notes / Remarks</label>
                                    <textarea
                                        rows={2}
                                        placeholder="Any materials carried or special instructions..."
                                        value={form.notes}
                                        onChange={(e) => setForm({ ...form, notes: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                            </div>
                            <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setShowCheckInModal(false)}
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
                                    Issue Pass &amp; Check In
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Visitor Details Modal */}
            {showDetailModal && selectedVisitor && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/75">
                            <div>
                                <div className="text-[10px] font-mono font-bold text-blue-700">{selectedVisitor.passNumber}</div>
                                <h2 className="text-sm font-bold text-slate-900">{selectedVisitor.visitorName}</h2>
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
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Status</span>
                                    <StatusPill status={selectedVisitor.status} />
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Badge #</span>
                                    <span className="font-semibold text-slate-800">{selectedVisitor.badgeNumber || 'None'}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Phone</span>
                                    <span className="font-semibold text-slate-800">{selectedVisitor.phoneNumber}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">ID Proof</span>
                                    <span className="font-medium text-slate-800">{selectedVisitor.idProofType}: {selectedVisitor.idProofNumber}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Host / Destination</span>
                                    <span className="font-medium text-slate-800">{selectedVisitor.personToVisit} {selectedVisitor.hostDepartment ? `(${selectedVisitor.hostDepartment})` : ''}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Purpose</span>
                                    <span className="font-medium text-slate-800">{selectedVisitor.purpose}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Gate</span>
                                    <span className="text-slate-800">{selectedVisitor.gateNumber}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Check-In Time</span>
                                    <span className="text-slate-800">{formatDate(selectedVisitor.checkInTime)} at {new Date(selectedVisitor.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Check-Out Time</span>
                                    <span className="text-slate-800">{selectedVisitor.checkOutTime ? `${formatDate(selectedVisitor.checkOutTime)} at ${new Date(selectedVisitor.checkOutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Currently On Campus'}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Vehicle Number</span>
                                    <span className="font-mono text-slate-800">{selectedVisitor.vehicleNumber || 'Pedestrian'}</span>
                                </div>
                                <div className="sm:col-span-2">
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Processed By</span>
                                    <span className="font-semibold text-slate-800">{selectedVisitor.loggedBy?.name || 'Security Officer'}</span>
                                    {selectedVisitor.loggedBy?.staffPosition && (
                                        <span className="text-[10px] text-slate-400 block">{selectedVisitor.loggedBy.staffPosition}</span>
                                    )}
                                </div>
                            </div>

                            {selectedVisitor.notes && (
                                <div>
                                    <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wide mb-1">Notes &amp; Remarks:</h4>
                                    <p className="bg-slate-50 p-2.5 rounded-lg border border-slate-200/70 text-slate-700">{selectedVisitor.notes}</p>
                                </div>
                            )}
                        </div>
                        <div className="px-5 py-3 border-t border-slate-200 flex justify-end gap-2 bg-slate-50/75">
                            <button
                                type="button"
                                onClick={() => setShowDetailModal(false)}
                                className={btnGhost}
                            >
                                Close
                            </button>
                            {selectedVisitor.status === 'Checked In' && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowDetailModal(false);
                                        handleCheckOut(selectedVisitor._id, selectedVisitor.visitorName);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg text-xs transition-colors shadow-2xs"
                                >
                                    <FaSignOutAlt />
                                    Check Out Visitor
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default VisitorManagement;
