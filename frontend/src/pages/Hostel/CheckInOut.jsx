import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSearch, FaSignInAlt, FaSignOutAlt, FaBed, FaUsers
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
    btnPrimary
} from './HostelShared';

const CheckInOut = () => {
    const [data, setData] = useState({ students: [], scope: null });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');
    const [togglingId, setTogglingId] = useState(null);

    const config = useAuthConfig();

    const fetchStudents = useCallback(async (isManual = false) => {
        if (isManual) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const params = {};
            if (search.trim()) params.search = search.trim();
            const res = await axios.get(`${HOSTEL_API}/students`, { ...config, params });
            setData(res.data);
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load resident presence logs.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [search]);

    useEffect(() => {
        fetchStudents();
    }, [fetchStudents]);

    const handleToggle = async (student, targetAction) => {
        if (togglingId) return;
        setTogglingId(student._id);
        try {
            const endpoint = targetAction === 'in' ? 'checkin' : 'checkout';
            await axios.post(`${HOSTEL_API}/${endpoint}`, { studentId: student._id }, config);
            toast.success(targetAction === 'in' ? `Checked in ${student.name}` : `Checked out ${student.name}`);
            await fetchStudents(false);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Operation failed');
        } finally {
            setTogglingId(null);
        }
    };

    const presentCount = (data.students || []).filter(s => s.hostelStatus === 'CheckedIn').length;
    const allocatedCount = (data.students || []).filter(s => s.hostelStatus === 'Allocated' || !s.hostelStatus).length;
    const outCount = (data.students || []).filter(s => s.hostelStatus === 'Out').length;

    const summaryItems = [
        {
            label: 'Present',
            value: presentCount,
            sub: 'on premise',
            icon: <FaSignInAlt />,
            helper: 'Checked in now',
            helperClass: 'text-emerald-600'
        },
        {
            label: 'Allocated',
            value: allocatedCount,
            sub: 'residents',
            icon: <FaBed />,
            helper: 'Awaiting arrival',
            helperClass: 'text-blue-600'
        },
        {
            label: 'Signed Out',
            value: outCount,
            sub: 'out of campus',
            icon: <FaSignOutAlt />,
            helper: 'Recorded out',
            helperClass: 'text-rose-600'
        },
        {
            label: 'Total Residents',
            value: data.students?.length || 0,
            sub: 'assigned',
            icon: <FaUsers />,
            helper: 'All assigned floors',
            helperClass: 'text-gray-500'
        }
    ];

    const filteredStudents = (data.students || []).filter(s => {
        if (statusFilter === 'All') return true;
        if (statusFilter === 'Present') return s.hostelStatus === 'CheckedIn';
        if (statusFilter === 'Allocated') return s.hostelStatus === 'Allocated' || !s.hostelStatus;
        if (statusFilter === 'Out') return s.hostelStatus === 'Out';
        return true;
    });

    return (
        <div className="space-y-4">
            {/* Compact Header */}
            <HostelPageHeader
                title="Check-in / Check-out"
                subtitle="Daily resident physical presence and tracking for your assigned floors."
                section="Hostel Management"
                onRefresh={() => fetchStudents(true)}
                refreshing={refreshing}
            />

            {/* Compact Summary Strip */}
            <HostelSummaryStrip items={summaryItems} />

            {/* Filter Toolbar */}
            <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-2xs">
                <form
                    onSubmit={(e) => { e.preventDefault(); fetchStudents(); }}
                    className="flex flex-col sm:flex-row items-center gap-2"
                >
                    <div className="relative flex-1 w-full">
                        <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                        <input
                            type="text"
                            placeholder="Search name, enrollment, room number..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className={`${inputCls} pl-8`}
                        />
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className={`${selectCls} sm:w-40`}
                        >
                            <option value="All">All Statuses ({data.students?.length || 0})</option>
                            <option value="Present">Present ({presentCount})</option>
                            <option value="Allocated">Allocated ({allocatedCount})</option>
                            <option value="Out">Out ({outCount})</option>
                        </select>

                        <button type="submit" className={btnPrimary}>
                            Search
                        </button>
                    </div>
                </form>
            </div>

            {/* Residents Presence Table */}
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                    <div>
                        <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                            Resident Roster ({filteredStudents.length})
                        </h2>
                        <p className="text-[11px] text-gray-500">
                            Perform immediate presence check-in or check-out
                        </p>
                    </div>
                </div>

                {loading ? (
                    <HostelLoadingState message="Loading resident presence data..." />
                ) : error ? (
                    <HostelErrorState message={error} onRetry={() => fetchStudents(true)} />
                ) : filteredStudents.length === 0 ? (
                    <HostelEmptyState
                        title="No residents found"
                        message="No resident records match your current search or status filter."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-50/70 text-gray-600 font-semibold border-b border-gray-200">
                                    <th className="py-2.5 px-3">Resident</th>
                                    <th className="py-2.5 px-3">Enrollment</th>
                                    <th className="py-2.5 px-3">Floor &amp; Room</th>
                                    <th className="py-2.5 px-3">Status</th>
                                    <th className="py-2.5 px-3 text-right">Presence Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filteredStudents.map((s) => {
                                    const isCheckedIn = s.hostelStatus === 'CheckedIn';
                                    const isToggling = togglingId === s._id;
                                    return (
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
                                                    Floor {s.floorNumber || '—'} · Room {s.roomNumber || '—'}
                                                </div>
                                                <div className="text-[11px] text-gray-500">Bed {s.bedNumber || '—'}</div>
                                            </td>
                                            <td className="py-2 px-3">
                                                <HostelStatusPill status={s.hostelStatus} />
                                            </td>
                                            <td className="py-2 px-3 text-right">
                                                {isCheckedIn ? (
                                                    <button
                                                        onClick={() => handleToggle(s, 'out')}
                                                        disabled={isToggling}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md transition-colors disabled:opacity-50"
                                                    >
                                                        <FaSignOutAlt className="text-[10px]" />
                                                        <span>{isToggling ? 'Updating...' : 'Check Out'}</span>
                                                    </button>
                                                ) : (
                                                    <button
                                                        onClick={() => handleToggle(s, 'in')}
                                                        disabled={isToggling}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors disabled:opacity-50"
                                                    >
                                                        <FaSignInAlt className="text-[10px]" />
                                                        <span>{isToggling ? 'Updating...' : 'Check In'}</span>
                                                    </button>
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
        </div>
    );
};

export default CheckInOut;
