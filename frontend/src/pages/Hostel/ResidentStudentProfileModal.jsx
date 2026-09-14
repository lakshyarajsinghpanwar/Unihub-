import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
    FaTimes, FaEnvelope, FaPhone, FaUserFriends,
    FaBed, FaDoorOpen, FaHistory, FaUserSecret, FaCalendarAlt,
    FaBuilding, FaCheckCircle
} from 'react-icons/fa';
import {
    HOSTEL_API,
    HostelStatusPill,
    HostelLoadingState,
    HostelErrorState,
    useAuthConfig,
    modalBackdrop
} from './HostelShared';

const ACTION_COLORS = {
    Allocate: 'bg-blue-50 text-blue-700 border-blue-200',
    Reallocate: 'bg-purple-50 text-purple-700 border-purple-200',
    Release: 'bg-rose-50 text-rose-700 border-rose-200',
    CheckIn: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    CheckOut: 'bg-amber-50 text-amber-700 border-amber-200',
};

const ResidentStudentProfileModal = ({ studentId, onClose }) => {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const config = useAuthConfig();

    // Close on Escape key press
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    // Prevent body scrolling when modal is active
    useEffect(() => {
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, []);

    const fetchDetails = async () => {
        if (!studentId) return;
        setLoading(true);
        setError(null);

        try {
            const res = await axios.get(`${HOSTEL_API}/students/${studentId}`, config);
            setData(res.data);
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load resident student profile.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDetails();
    }, [studentId]);

    const InfoCard = ({ icon, label, value }) => (
        <div className="p-2.5 bg-gray-50/70 rounded-lg border border-gray-100">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                {icon && <span className="text-gray-400">{icon}</span>}
                <span>{label}</span>
            </div>
            <div className="text-xs font-semibold text-gray-900 mt-0.5 truncate">
                {value || '—'}
            </div>
        </div>
    );

    return (
        <div
            className={modalBackdrop}
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-student-profile-title"
        >
            <div
                className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden my-6 transition-all"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Modal Header */}
                <div className="px-5 py-3.5 border-b border-gray-200 bg-gray-50/70 flex items-start justify-between gap-3 shrink-0">
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                                Resident Student Profile
                            </span>
                            {data && (
                                <>
                                    <HostelStatusPill status={data.current.hostelStatus} />
                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        {data.student.studentStatus || 'Active'}
                                    </span>
                                </>
                            )}
                        </div>

                        {data ? (
                            <div className="mt-1.5">
                                <h2 id="modal-student-profile-title" className="text-base font-bold text-gray-900 tracking-tight">
                                    {data.student.name}
                                </h2>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gray-600 mt-0.5">
                                    <span className="font-mono font-bold text-blue-700">
                                        {data.student.enrollmentNo || 'No ID'}
                                    </span>
                                    <span>•</span>
                                    <span>{data.student.course} {data.student.year ? `· Year ${data.student.year}` : ''}</span>
                                    <span>•</span>
                                    <span>{data.student.department}</span>
                                    {data.student.division && (
                                        <>
                                            <span>•</span>
                                            <span>Division {data.student.division}</span>
                                        </>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <h2 id="modal-student-profile-title" className="text-sm font-bold text-gray-800 mt-1">
                                Loading Student Record...
                            </h2>
                        )}
                    </div>

                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-700 hover:bg-gray-100 p-1.5 rounded-md transition-colors shrink-0"
                        title="Close profile modal"
                        aria-label="Close resident profile modal"
                    >
                        <FaTimes size={14} />
                    </button>
                </div>

                {/* Modal Body with Internal Scrolling */}
                <div className="p-5 overflow-y-auto space-y-4 flex-1">
                    {loading ? (
                        <HostelLoadingState message="Loading resident student profile..." />
                    ) : error ? (
                        <HostelErrorState message={error} onRetry={fetchDetails} />
                    ) : data ? (
                        <>
                            {/* Section 1: Contact & Student Information */}
                            <div>
                                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                    <FaEnvelope className="text-blue-600 text-xs" />
                                    Contact &amp; Student Information
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                                    <InfoCard
                                        icon={<FaEnvelope />}
                                        label="Student Email"
                                        value={data.student.email}
                                    />
                                    <InfoCard
                                        icon={<FaPhone />}
                                        label="Student Mobile"
                                        value={data.student.phoneNumber}
                                    />
                                    <InfoCard
                                        icon={<FaUserFriends />}
                                        label="Parent Mobile"
                                        value={data.student.parentPhoneNumber}
                                    />
                                    <InfoCard
                                        icon={<FaCalendarAlt />}
                                        label="Admission Year"
                                        value={data.student.admissionBatch ? new Date(data.student.admissionBatch).getUTCFullYear() : '2026'}
                                    />
                                </div>
                            </div>

                            {/* Section 2: Current Bed Allocation */}
                            <div>
                                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                    <FaBed className="text-indigo-600 text-xs" />
                                    Current Bed Allocation
                                </h3>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    <InfoCard
                                        icon={<FaBuilding />}
                                        label="Hostel"
                                        value={data.current.hostelName || 'Boys Hostel'}
                                    />
                                    <InfoCard
                                        icon={<FaDoorOpen />}
                                        label="Floor"
                                        value={`Floor ${data.current.floorNumber || '—'}`}
                                    />
                                    <InfoCard
                                        icon={<FaBed />}
                                        label="Room Number"
                                        value={`Room ${data.current.roomNumber || '—'}`}
                                    />
                                    <InfoCard
                                        icon={<FaBed />}
                                        label="Bed Number"
                                        value={`Bed ${data.current.bedNumber || '—'}`}
                                    />
                                </div>
                            </div>

                            {/* Section 3: Allocation & Check-in History */}
                            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-2xs">
                                <div className="px-3.5 py-2 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                                    <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wide flex items-center gap-1.5">
                                        <FaHistory className="text-blue-600" />
                                        Allocation &amp; Check-In History ({data.history?.length || 0})
                                    </h4>
                                    <span className="text-[11px] text-gray-500 font-medium">Audit logs</span>
                                </div>
                                {!data.history || data.history.length === 0 ? (
                                    <div className="p-6 text-center text-gray-400 text-xs">
                                        No allocation history recorded for this resident.
                                    </div>
                                ) : (
                                    <div className="divide-y divide-gray-100 max-h-48 overflow-y-auto">
                                        {data.history.map((h) => (
                                            <div key={h._id} className="p-2.5 hover:bg-gray-50 transition-colors flex items-center justify-between text-xs gap-3">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold border shrink-0 ${ACTION_COLORS[h.action] || 'bg-gray-50 text-gray-700 border-gray-200'}`}>
                                                        {h.action}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <div className="font-semibold text-gray-900 truncate">
                                                            Room {h.roomNumber || '—'} · Bed {h.bedNumber || '—'}
                                                            {h.previousRoom ? ` (from ${h.previousRoom})` : ''}
                                                        </div>
                                                        <div className="text-[10px] text-gray-500">
                                                            By {h.performedBy?.name || 'Warden'} {h.note ? `• ${h.note}` : ''}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="text-right shrink-0">
                                                    <div className="text-[11px] text-gray-600 font-medium">
                                                        {new Date(h.createdAt).toLocaleDateString()}
                                                    </div>
                                                    <div className="text-[10px] text-gray-400">
                                                        {new Date(h.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Section 4: Resident Visitor History */}
                            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-2xs">
                                <div className="px-3.5 py-2 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                                    <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wide flex items-center gap-1.5">
                                        <FaUserSecret className="text-blue-600" />
                                        Resident Visitor History ({data.visitors?.length || 0})
                                    </h4>
                                    <span className="text-[11px] text-gray-500 font-medium">Recorded guest access</span>
                                </div>
                                {!data.visitors || data.visitors.length === 0 ? (
                                    <div className="p-6 text-center text-gray-400 text-xs">
                                        No visitor history logged for this resident.
                                    </div>
                                ) : (
                                    <div className="divide-y divide-gray-100 max-h-48 overflow-y-auto">
                                        {data.visitors.map((v) => (
                                            <div key={v._id} className="p-2.5 hover:bg-gray-50 transition-colors flex items-center justify-between text-xs gap-3">
                                                <div>
                                                    <div className="font-semibold text-gray-900 flex items-center gap-1.5">
                                                        <span>{v.visitorName}</span>
                                                        {v.relation && (
                                                            <span className="text-[10px] font-medium bg-gray-100 text-gray-600 px-1 py-0.2 rounded border border-gray-200">
                                                                {v.relation}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-[10px] text-gray-500 mt-0.5">
                                                        Purpose: {v.purpose} {v.phone ? `• Ph: ${v.phone}` : ''}
                                                    </div>
                                                </div>
                                                <div className="text-right shrink-0">
                                                    <div className="text-[11px] text-gray-700 font-medium">
                                                        In: {new Date(v.checkInTime).toLocaleDateString()} {new Date(v.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </div>
                                                    {v.checkOutTime && (
                                                        <div className="text-[10px] text-gray-400">
                                                            Out: {new Date(v.checkOutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </>
                    ) : null}
                </div>

                {/* Modal Footer */}
                <div className="px-5 py-3 border-t border-gray-200 bg-gray-50/70 flex items-center justify-end shrink-0">
                    <button
                        onClick={onClose}
                        className="px-3.5 py-1.5 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-100 border border-gray-300 rounded-md transition-colors"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ResidentStudentProfileModal;
