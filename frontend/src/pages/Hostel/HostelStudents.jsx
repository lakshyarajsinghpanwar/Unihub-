import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    FaSearch, FaEye, FaUsers, FaDoorOpen, FaBed, FaSignInAlt, FaSignOutAlt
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
    btnPrimary,
    btnActionEye
} from './HostelShared';
import ResidentStudentProfileModal from './ResidentStudentProfileModal';

const HostelStudents = () => {
    const [data, setData] = useState({ students: [], scope: null, total: 0 });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');
    const [floorFilter, setFloorFilter] = useState('All');
    const [selectedStudentId, setSelectedStudentId] = useState(null);

    const config = useAuthConfig();

    const fetchStudents = useCallback(async (isManualRefresh = false) => {
        if (isManualRefresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const params = {};
            if (search.trim()) params.search = search.trim();
            if (statusFilter !== 'All') params.status = statusFilter;
            if (floorFilter !== 'All') params.floor = floorFilter;

            const res = await axios.get(`${HOSTEL_API}/students`, { ...config, params });
            setData(res.data);
        } catch (e) {
            if (e.response?.status === 403) {
                setError('Access denied: You are not authorized to view hostel students.');
            } else {
                setError(e.response?.data?.message || 'Failed to load resident students.');
            }
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [search, statusFilter, floorFilter]);

    useEffect(() => {
        fetchStudents();
    }, [fetchStudents]);

    // Unique floor numbers available in scope
    const availableFloors = Array.from(
        new Set((data.students || []).map(s => s.floorNumber).filter(Boolean))
    ).sort((a, b) => a - b);

    const checkedInCount = (data.students || []).filter(s => s.hostelStatus === 'CheckedIn').length;
    const allocatedCount = (data.students || []).filter(s => s.hostelStatus === 'Allocated' || !s.hostelStatus).length;
    const outCount = (data.students || []).filter(s => s.hostelStatus === 'Out').length;

    const summaryItems = [
        {
            label: 'Residents',
            value: data.total ?? (data.students?.length || 0),
            sub: 'enrolled',
            icon: <FaUsers />,
            helper: 'Assigned scope',
            helperClass: 'text-blue-600'
        },
        {
            label: 'Floors',
            value: data.scope?.floorCount ?? availableFloors.length ?? '—',
            sub: 'assigned',
            icon: <FaDoorOpen />,
            helper: 'Active floors',
            helperClass: 'text-gray-500'
        },
        {
            label: 'Present',
            value: checkedInCount,
            sub: 'in hostel',
            icon: <FaSignInAlt />,
            helper: 'Checked In',
            helperClass: 'text-emerald-600'
        },
        {
            label: 'Allocated',
            value: allocatedCount,
            sub: 'beds',
            icon: <FaBed />,
            helper: 'Assigned beds',
            helperClass: 'text-blue-600'
        },
        {
            label: 'Out',
            value: outCount,
            sub: 'signed out',
            icon: <FaSignOutAlt />,
            helper: 'Temporarily out',
            helperClass: 'text-rose-600'
        },
        {
            label: 'Hostels',
            value: data.scope?.hostelCount ?? 1,
            sub: 'building',
            helper: 'Campus Boys/Girls',
            helperClass: 'text-gray-500'
        }
    ];

    return (
        <div className="space-y-4">
            {/* Compact ERP Header */}
            <HostelPageHeader
                title="Hostel Students"
                subtitle="Resident students assigned to your authorized floors."
                section="Hostel Management"
                onRefresh={() => fetchStudents(true)}
                refreshing={refreshing}
            />

            {/* Compact Summary Strip */}
            <HostelSummaryStrip items={summaryItems} />

            {/* Compact Filter Toolbar */}
            <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-2xs">
                <form
                    onSubmit={(e) => { e.preventDefault(); fetchStudents(); }}
                    className="flex flex-col sm:flex-row items-center gap-2"
                >
                    <div className="relative flex-1 w-full">
                        <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                        <input
                            type="text"
                            placeholder="Search name, enrollment, room, department..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className={`${inputCls} pl-8`}
                        />
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className={`${selectCls} sm:w-36`}
                        >
                            <option value="All">All Statuses</option>
                            <option value="CheckedIn">Checked In</option>
                            <option value="Allocated">Allocated</option>
                            <option value="Out">Out</option>
                        </select>

                        {availableFloors.length > 0 && (
                            <select
                                value={floorFilter}
                                onChange={(e) => setFloorFilter(e.target.value)}
                                className={`${selectCls} sm:w-32`}
                            >
                                <option value="All">All Floors</option>
                                {availableFloors.map(f => (
                                    <option key={f} value={f}>Floor {f}</option>
                                ))}
                            </select>
                        )}

                        <button type="submit" className={btnPrimary}>
                            Search
                        </button>
                    </div>
                </form>
            </div>

            {/* Residents Table Panel */}
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                    <div>
                        <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                            Resident Students ({data.total ?? data.students?.length ?? 0})
                        </h2>
                        <p className="text-[11px] text-gray-500">
                            Students actively allocated to your authorized floors
                        </p>
                    </div>
                </div>

                {loading ? (
                    <HostelLoadingState message="Loading resident students..." />
                ) : error ? (
                    <HostelErrorState message={error} onRetry={() => fetchStudents(true)} />
                ) : !data.students || data.students.length === 0 ? (
                    <HostelEmptyState
                        title="No resident students found"
                        message="No students match the current filter or are allocated to your assigned floors."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/70 text-gray-600 font-semibold border-b border-gray-200">
                                    <th className="py-2.5 px-3">Student</th>
                                    <th className="py-2.5 px-3">Enrollment</th>
                                    <th className="py-2.5 px-3">Course / Dept</th>
                                    <th className="py-2.5 px-3">Floor</th>
                                    <th className="py-2.5 px-3">Room / Bed</th>
                                    <th className="py-2.5 px-3">Status</th>
                                    <th className="py-2.5 px-3 text-center w-16">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {data.students.map((s) => (
                                    <tr key={s._id} className="hover:bg-gray-50/80 transition-colors">
                                        <td className="py-2 px-3">
                                            <div className="font-semibold text-gray-900">{s.name}</div>
                                            <div className="text-[11px] text-gray-500 font-normal truncate max-w-xs">{s.email}</div>
                                        </td>
                                        <td className="py-2 px-3 font-mono font-bold text-blue-700">
                                            {s.enrollmentNo || '—'}
                                        </td>
                                        <td className="py-2 px-3">
                                            <div className="font-medium text-gray-800">
                                                {s.course || 'Degree'} {s.year ? `· Y${s.year}` : ''}
                                            </div>
                                            <div className="text-[11px] text-gray-500 font-normal truncate max-w-[180px]">
                                                {s.department || '—'}
                                            </div>
                                        </td>
                                        <td className="py-2 px-3 font-semibold text-gray-700">
                                            Floor {s.floorNumber || '—'}
                                        </td>
                                        <td className="py-2 px-3 font-medium text-gray-800">
                                            <span className="font-semibold">Room {s.roomNumber || '—'}</span>
                                            <span className="text-gray-400 mx-1">·</span>
                                            <span className="text-gray-600">Bed {s.bedNumber || '—'}</span>
                                        </td>
                                        <td className="py-2 px-3">
                                            <HostelStatusPill status={s.hostelStatus} />
                                        </td>
                                        <td className="py-2 px-3 text-center">
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setSelectedStudentId(s._id);
                                                }}
                                                className={btnActionEye}
                                                title="View student profile"
                                                aria-label="View student profile"
                                            >
                                                <FaEye size={13} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Resident Student Profile Modal */}
            {selectedStudentId && (
                <ResidentStudentProfileModal
                    studentId={selectedStudentId}
                    onClose={() => setSelectedStudentId(null)}
                />
            )}
        </div>
    );
};

export default HostelStudents;
