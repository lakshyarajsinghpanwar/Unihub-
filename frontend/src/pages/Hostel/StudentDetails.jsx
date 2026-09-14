import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    FaArrowLeft, FaEnvelope, FaPhone, FaUserFriends,
    FaBed, FaDoorOpen, FaHistory, FaUserSecret, FaCalendarAlt, FaBuilding, FaUserGraduate
} from 'react-icons/fa';
import {
    HOSTEL_API,
    HostelPageHeader,
    HostelStatusPill,
    HostelLoadingState,
    HostelErrorState,
    useAuthConfig,
    btnSecondary
} from './HostelShared';

const ACTION_COLORS = {
    Allocate: 'bg-blue-50 text-blue-700 border-blue-200',
    Reallocate: 'bg-purple-50 text-purple-700 border-purple-200',
    Release: 'bg-rose-50 text-rose-700 border-rose-200',
    CheckIn: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    CheckOut: 'bg-amber-50 text-amber-700 border-amber-200',
};

const StudentDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);

    const config = useAuthConfig();

    const fetchDetails = async (isManual = false) => {
        if (isManual) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const res = await axios.get(`${HOSTEL_API}/students/${id}`, config);
            setData(res.data);
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load resident student details.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchDetails();
    }, [id]);

    const InfoRow = ({ icon, label, value }) => (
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
        <div className="space-y-4">
            {/* Compact Header with Back Button */}
            <HostelPageHeader
                title="Resident Student Profile"
                subtitle="Detailed residential record, allocations, and visitation history."
                section="Hostel Management"
                actions={
                    <button
                        onClick={() => navigate('/staff/hostel-students')}
                        className={btnSecondary}
                    >
                        <FaArrowLeft className="text-xs" />
                        <span>All Residents</span>
                    </button>
                }
                onRefresh={() => fetchDetails(true)}
                refreshing={refreshing}
            />

            {loading ? (
                <HostelLoadingState message="Loading resident details..." />
            ) : error ? (
                <HostelErrorState message={error} onRetry={() => fetchDetails(true)} />
            ) : data ? (
                <>
                    {/* Compact Profile Header Card */}
                    <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-2xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2 className="text-lg font-black text-gray-900 tracking-tight">
                                        {data.student.name}
                                    </h2>
                                    <HostelStatusPill status={data.current.hostelStatus} />
                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        {data.student.studentStatus || 'Enrolled'}
                                    </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-gray-600">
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
                        </div>
                    </div>

                    {/* Contact & Current Allocation 2-Column Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {/* Contact Information */}
                        <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-2xs">
                            <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                                <FaEnvelope className="text-blue-600 text-xs" /> Contact &amp; Student Information
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <InfoRow
                                    icon={<FaEnvelope />}
                                    label="Student Email"
                                    value={data.student.email}
                                />
                                <InfoRow
                                    icon={<FaPhone />}
                                    label="Student Mobile"
                                    value={data.student.phoneNumber}
                                />
                                <InfoRow
                                    icon={<FaUserFriends />}
                                    label="Parent Mobile"
                                    value={data.student.parentPhoneNumber}
                                />
                                <InfoRow
                                    icon={<FaCalendarAlt />}
                                    label="Admission Year"
                                    value={data.student.admissionBatch ? new Date(data.student.admissionBatch).getUTCFullYear() : '2026'}
                                />
                            </div>
                        </div>

                        {/* Current Room / Bed Allocation */}
                        <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-2xs">
                            <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                                <FaBed className="text-indigo-600 text-xs" /> Current Bed Allocation
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <InfoRow
                                    icon={<FaBuilding />}
                                    label="Hostel"
                                    value={data.current.hostelName || 'Boys Hostel'}
                                />
                                <InfoRow
                                    icon={<FaDoorOpen />}
                                    label="Floor"
                                    value={`Floor ${data.current.floorNumber || '—'}`}
                                />
                                <InfoRow
                                    icon={<FaBed />}
                                    label="Room Number"
                                    value={`Room ${data.current.roomNumber || '—'}`}
                                />
                                <InfoRow
                                    icon={<FaBed />}
                                    label="Bed Number"
                                    value={`Bed ${data.current.bedNumber || '—'}`}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Activity History Panel */}
                    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-2xs">
                        <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                            <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide flex items-center gap-1.5">
                                <FaHistory className="text-blue-600" />
                                Allocation &amp; Check-in History ({data.history?.length || 0})
                            </h3>
                            <span className="text-[11px] text-gray-500 font-medium">Logged changes &amp; movements</span>
                        </div>
                        {!data.history || data.history.length === 0 ? (
                            <div className="p-8 text-center text-gray-400 text-xs">
                                No activity recorded for this student.
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-100 max-h-72 overflow-y-auto">
                                {data.history.map((h) => (
                                    <div key={h._id} className="p-3 hover:bg-gray-50 transition-colors flex items-center justify-between text-xs gap-3">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 ${ACTION_COLORS[h.action] || 'bg-gray-50 text-gray-700 border-gray-200'}`}>
                                                {h.action}
                                            </span>
                                            <div className="min-w-0">
                                                <div className="font-semibold text-gray-900 truncate">
                                                    Room {h.roomNumber || '—'} · Bed {h.bedNumber || '—'}
                                                    {h.previousRoom ? ` (from ${h.previousRoom})` : ''}
                                                </div>
                                                <div className="text-[11px] text-gray-500">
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

                    {/* Visitor History Panel */}
                    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-2xs">
                        <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                            <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide flex items-center gap-1.5">
                                <FaUserSecret className="text-blue-600" />
                                Resident Visitor History ({data.visitors?.length || 0})
                            </h3>
                            <span className="text-[11px] text-gray-500 font-medium">Recorded guest check-ins</span>
                        </div>
                        {!data.visitors || data.visitors.length === 0 ? (
                            <div className="p-8 text-center text-gray-400 text-xs">
                                No visitors logged for this resident.
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-100 max-h-72 overflow-y-auto">
                                {data.visitors.map((v) => (
                                    <div key={v._id} className="p-3 hover:bg-gray-50 transition-colors flex items-center justify-between text-xs gap-3">
                                        <div>
                                            <div className="font-semibold text-gray-900 flex items-center gap-2">
                                                <span>{v.visitorName}</span>
                                                {v.relation && (
                                                    <span className="text-[10px] font-medium bg-gray-100 text-gray-600 px-1.5 py-0.2 rounded border border-gray-200">
                                                        {v.relation}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-[11px] text-gray-500 mt-0.5">
                                                Purpose: {v.purpose} {v.phone ? `• Ph: ${v.phone}` : ''}
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <div className="text-[11px] text-gray-700 font-medium">
                                                In: {new Date(v.checkInTime).toLocaleDateString()} at {new Date(v.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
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
    );
};

export default StudentDetails;