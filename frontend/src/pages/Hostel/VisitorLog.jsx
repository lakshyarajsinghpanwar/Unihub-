import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaPlus, FaTimes, FaUserSecret, FaSignOutAlt, FaSearch, FaPhone, FaBuilding
} from 'react-icons/fa';
import {
    HOSTEL_API,
    HostelPageHeader,
    HostelSummaryStrip,
    HostelStatusPill,
    HostelEmptyState,
    HostelLoadingState,
    HostelErrorState,
    useAuthConfig,
    inputCls,
    selectCls,
    labelCls,
    btnPrimary,
    btnSecondary,
    modalBackdrop,
    modalPanel
} from './HostelShared';

const VisitorLog = () => {
    const [visitors, setVisitors] = useState([]);
    const [residents, setResidents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');

    // Modal state
    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState({
        visitorName: '',
        phone: '',
        purpose: '',
        vehicleNo: '',
        relation: '',
        studentId: '',
        note: ''
    });
    const [submitting, setSubmitting] = useState(false);
    const [checkingOutId, setCheckingOutId] = useState(null);

    const config = useAuthConfig();

    const fetchVisitors = useCallback(async (isManual = false) => {
        if (isManual) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const [visRes, resRes] = await Promise.all([
                axios.get(`${HOSTEL_API}/visitors`, config),
                axios.get(`${HOSTEL_API}/students`, config).catch(() => ({ data: { students: [] } }))
            ]);
            setVisitors(visRes.data || []);
            setResidents(resRes.data?.students || []);
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load hostel visitor records.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchVisitors();
    }, [fetchVisitors]);

    const handleCheckInVisitor = async (e) => {
        e.preventDefault();
        const trimmedName = form.visitorName.trim();
        const trimmedPhone = form.phone.trim();
        const trimmedPurpose = form.purpose.trim();

        if (!trimmedName || !trimmedPhone || !trimmedPurpose) {
            toast.error('Visitor name, phone, and purpose are required');
            return;
        }

        const cleanPhone = trimmedPhone.replace(/[\s\-()]/g, '');
        if (!/^\d{10}$/.test(cleanPhone)) {
            toast.error('Please enter a valid 10-digit mobile number');
            return;
        }

        setSubmitting(true);
        try {
            await axios.post(`${HOSTEL_API}/visitors`, {
                ...form,
                visitorName: trimmedName,
                phone: cleanPhone,
                purpose: trimmedPurpose,
                vehicleNo: form.vehicleNo.trim(),
                relation: form.relation.trim(),
                note: form.note.trim()
            }, config);

            toast.success('Visitor checked in successfully');
            setModalOpen(false);
            setForm({
                visitorName: '',
                phone: '',
                purpose: '',
                vehicleNo: '',
                relation: '',
                studentId: '',
                note: ''
            });
            fetchVisitors(false);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to check in visitor');
        } finally {
            setSubmitting(false);
        }
    };

    const handleCheckOut = async (visitorId) => {
        if (checkingOutId) return;
        setCheckingOutId(visitorId);
        try {
            await axios.put(`${HOSTEL_API}/visitors/${visitorId}/checkout`, {}, config);
            toast.success('Visitor checked out successfully');
            fetchVisitors(false);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Check-out failed');
        } finally {
            setCheckingOutId(null);
        }
    };

    const checkedInCount = visitors.filter(v => v.status === 'Checked In').length;

    const summaryItems = [
        {
            label: 'Active On-Campus',
            value: checkedInCount,
            sub: 'visitors',
            icon: <FaUserSecret />,
            helper: 'Currently inside',
            helperClass: 'text-blue-600'
        },
        {
            label: 'Total Visits Logged',
            value: visitors.length,
            sub: 'historical',
            helper: 'Assigned floors',
            helperClass: 'text-gray-500'
        }
    ];

    const filteredVisitors = visitors.filter(v => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
            v.visitorName?.toLowerCase().includes(q) ||
            v.phone?.includes(q) ||
            v.purpose?.toLowerCase().includes(q) ||
            v.student?.name?.toLowerCase().includes(q) ||
            v.roomNumber?.toLowerCase().includes(q)
        );
    });

    return (
        <div className="space-y-4">
            {/* Compact Header with + Check-in Visitor */}
            <HostelPageHeader
                title="Hostel Visitor Log"
                subtitle="Track and verify guests visiting hostel residents."
                section="Hostel Management"
                actions={
                    <button
                        onClick={() => setModalOpen(true)}
                        className={btnPrimary}
                    >
                        <FaPlus className="text-xs" />
                        <span>Check-in Visitor</span>
                    </button>
                }
                onRefresh={() => fetchVisitors(true)}
                refreshing={refreshing}
            />

            {/* Compact Summary Strip */}
            <HostelSummaryStrip items={summaryItems} />

            {/* Search Toolbar */}
            <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-2xs">
                <div className="relative w-full">
                    <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                    <input
                        type="text"
                        placeholder="Search visitor name, phone, purpose, resident..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className={`${inputCls} pl-8`}
                    />
                </div>
            </div>

            {/* Visitors Table Panel */}
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                    <div>
                        <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                            Guest Movements ({filteredVisitors.length})
                        </h2>
                        <p className="text-[11px] text-gray-500">
                            Logged entry and exit events for resident guests
                        </p>
                    </div>
                </div>

                {loading ? (
                    <HostelLoadingState message="Loading visitor log records..." />
                ) : error ? (
                    <HostelErrorState message={error} onRetry={() => fetchVisitors(true)} />
                ) : filteredVisitors.length === 0 ? (
                    <HostelEmptyState
                        icon={<FaUserSecret className="mx-auto text-3xl text-gray-300 mb-2" />}
                        title="No visitors recorded"
                        message="No guest visits found matching your search or logged for your assigned floors."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/70 text-gray-600 font-semibold border-b border-gray-200">
                                    <th className="py-2.5 px-3">Visitor Name</th>
                                    <th className="py-2.5 px-3">Phone</th>
                                    <th className="py-2.5 px-3">Purpose &amp; Relation</th>
                                    <th className="py-2.5 px-3">Visiting Resident</th>
                                    <th className="py-2.5 px-3">Check-in Time</th>
                                    <th className="py-2.5 px-3">Status</th>
                                    <th className="py-2.5 px-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filteredVisitors.map((v) => {
                                    const isCheckedIn = v.status === 'Checked In';
                                    const isExiting = checkingOutId === v._id;
                                    return (
                                        <tr key={v._id} className="hover:bg-gray-50/80 transition-colors">
                                            <td className="py-2 px-3 font-semibold text-gray-900">
                                                {v.visitorName}
                                            </td>
                                            <td className="py-2 px-3 font-mono text-gray-600">
                                                {v.phone || '—'}
                                            </td>
                                            <td className="py-2 px-3">
                                                <div className="font-medium text-gray-800">{v.purpose}</div>
                                                {v.relation && (
                                                    <span className="text-[10px] text-gray-500">
                                                        Relation: {v.relation}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-2 px-3">
                                                {v.student ? (
                                                    <div>
                                                        <div className="font-semibold text-gray-900">{v.student.name}</div>
                                                        <div className="text-[10px] text-gray-500 font-mono">
                                                            {v.student.enrollmentNo ? `${v.student.enrollmentNo} · ` : ''}
                                                            Room {v.roomNumber || v.student.roomNumber || '—'}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <span className="text-gray-400 italic">Room {v.roomNumber || '—'}</span>
                                                )}
                                            </td>
                                            <td className="py-2 px-3 text-gray-600 whitespace-nowrap">
                                                {new Date(v.checkInTime).toLocaleDateString()} at {new Date(v.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </td>
                                            <td className="py-2 px-3">
                                                <HostelStatusPill status={v.status} />
                                            </td>
                                            <td className="py-2 px-3 text-right">
                                                {isCheckedIn ? (
                                                    <button
                                                        onClick={() => handleCheckOut(v._id)}
                                                        disabled={isExiting}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md transition-colors disabled:opacity-50"
                                                    >
                                                        <FaSignOutAlt className="text-[10px]" />
                                                        <span>{isExiting ? 'Checking out...' : 'Check Out'}</span>
                                                    </button>
                                                ) : (
                                                    <span className="text-[11px] text-gray-400 font-medium">
                                                        {v.checkOutTime ? `Out: ${new Date(v.checkOutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Completed'}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Professional ERP New Visitor Check-In Modal */}
            {modalOpen && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-gray-900">
                                    New Visitor Check-In
                                </h3>
                                <p className="text-xs text-gray-500">
                                    Log guest access for resident students on assigned floors
                                </p>
                            </div>
                            <button
                                onClick={() => setModalOpen(false)}
                                className="text-gray-400 hover:text-gray-600 p-1 rounded-md"
                            >
                                <FaTimes />
                            </button>
                        </div>

                        <form onSubmit={handleCheckInVisitor} className="p-5 space-y-4">
                            {/* Verification Warning Notice */}
                            <div className="p-2.5 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-900">
                                <strong>Security Notice:</strong> Verify government photo ID and resident identity before admitting guests.
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className={labelCls}>Visitor Full Name *</label>
                                    <input
                                        type="text"
                                        value={form.visitorName}
                                        onChange={(e) => setForm({ ...form, visitorName: e.target.value })}
                                        placeholder="e.g. Rajesh Sharma"
                                        className={inputCls}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>10-Digit Mobile Number *</label>
                                    <input
                                        type="tel"
                                        value={form.phone}
                                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                                        placeholder="e.g. 9876543210"
                                        maxLength={10}
                                        className={inputCls}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className={labelCls}>Visit Purpose *</label>
                                    <input
                                        type="text"
                                        value={form.purpose}
                                        onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                                        placeholder="e.g. Personal visit / Document handover"
                                        className={inputCls}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Relationship to Resident</label>
                                    <input
                                        type="text"
                                        value={form.relation}
                                        onChange={(e) => setForm({ ...form, relation: e.target.value })}
                                        placeholder="e.g. Father, Mother, Guardian, Friend"
                                        className={inputCls}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className={labelCls}>Visiting Resident (Assigned Floors)</label>
                                    <select
                                        value={form.studentId}
                                        onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                                        className={selectCls}
                                    >
                                        <option value="">Select resident student...</option>
                                        {residents.map((r) => (
                                            <option key={r._id} value={r._id}>
                                                {r.name} ({r.enrollmentNo}) · Room {r.roomNumber}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Vehicle Number (Optional)</label>
                                    <input
                                        type="text"
                                        value={form.vehicleNo}
                                        onChange={(e) => setForm({ ...form, vehicleNo: e.target.value })}
                                        placeholder="e.g. DL 01 AB 1234"
                                        className={inputCls}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className={labelCls}>Additional Notes</label>
                                <input
                                    type="text"
                                    value={form.note}
                                    onChange={(e) => setForm({ ...form, note: e.target.value })}
                                    placeholder="Luggage details or specific entry remarks..."
                                    className={inputCls}
                                />
                            </div>

                            {/* Actions */}
                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-200">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className={btnSecondary}
                                    disabled={submitting}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className={btnPrimary}
                                    disabled={submitting}
                                >
                                    {submitting ? 'Checking In...' : 'Check In Visitor'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default VisitorLog;
