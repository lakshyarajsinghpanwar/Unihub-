import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
    FaBed, FaDoorOpen, FaPercent, FaBuilding, FaCheckCircle
} from 'react-icons/fa';
import {
    HOSTEL_API,
    HostelPageHeader,
    HostelSummaryStrip,
    HostelEmptyState,
    HostelLoadingState,
    HostelErrorState,
    useAuthConfig
} from './HostelShared';

const RoomAvailability = () => {
    const [data, setData] = useState({ floors: [], totalBeds: 0, occupied: 0, available: 0 });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);

    const config = useAuthConfig();

    const fetchData = useCallback(async (isManual = false) => {
        if (isManual) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const res = await axios.get(`${HOSTEL_API}/availability`, config);
            setData(res.data);
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load bed and room availability.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const pct = data.totalBeds ? Math.round((data.occupied / data.totalBeds) * 100) : 0;

    const summaryItems = [
        {
            label: 'Total Beds',
            value: data.totalBeds || 0,
            sub: 'capacity',
            icon: <FaBed />,
            helper: 'Assigned floors',
            helperClass: 'text-gray-500'
        },
        {
            label: 'Occupied',
            value: data.occupied || 0,
            sub: 'resident beds',
            icon: <FaBuilding />,
            helper: 'Allocated now',
            helperClass: 'text-blue-600'
        },
        {
            label: 'Available',
            value: data.available || 0,
            sub: 'vacant beds',
            icon: <FaDoorOpen />,
            helper: 'Ready for allocation',
            helperClass: 'text-emerald-600'
        },
        {
            label: 'Occupancy Rate',
            value: `${pct}%`,
            sub: 'capacity utilized',
            icon: <FaPercent />,
            helper: pct > 80 ? 'High occupancy' : 'Normal capacity',
            helperClass: pct > 80 ? 'text-amber-600' : 'text-blue-600'
        }
    ];

    return (
        <div className="space-y-4">
            {/* Compact Header */}
            <HostelPageHeader
                title="Room Availability"
                subtitle="Live bed occupancy for your assigned floors (read-only)."
                section="Hostel Management"
                actions={
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-gray-100 text-gray-600 border border-gray-200">
                        <FaCheckCircle className="text-[10px] text-gray-500" /> Read-Only
                    </span>
                }
                onRefresh={() => fetchData(true)}
                refreshing={refreshing}
            />

            {/* Compact Summary Strip */}
            <HostelSummaryStrip items={summaryItems} />

            {/* Compact Occupancy Progress Bar */}
            <div className="bg-white p-3.5 rounded-lg border border-gray-200 shadow-2xs">
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                    <span className="text-gray-800">Overall Assigned Floors Occupancy</span>
                    <span className="text-blue-700 font-mono font-bold">{data.occupied} / {data.totalBeds} beds ({pct}%)</span>
                </div>
                <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-blue-600 rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                    />
                </div>
            </div>

            {loading ? (
                <HostelLoadingState message="Calculating real-time bed availability..." />
            ) : error ? (
                <HostelErrorState message={error} onRetry={() => fetchData(true)} />
            ) : !data.floors || data.floors.length === 0 ? (
                <HostelEmptyState
                    title="No assigned floors found"
                    message="You do not have any active floor assignments or rooms configured."
                />
            ) : (
                <div className="space-y-3">
                    {data.floors.map((floor) => {
                        const floorPct = floor.totalBeds ? Math.round((floor.occupied / floor.totalBeds) * 100) : 0;
                        return (
                            <div
                                key={floor._id || floor.floorNumber}
                                className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-2xs"
                            >
                                {/* Floor Header */}
                                <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wide">
                                                Floor {floor.floorNumber} {floor.floorName ? `· ${floor.floorName}` : ''}
                                            </h3>
                                            <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                {floor.status || 'Active'}
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-gray-500 mt-0.5">
                                            {floor.occupied} / {floor.totalBeds} beds occupied · {floor.available} available
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden hidden sm:block">
                                            <div
                                                className="h-full bg-blue-600 rounded-full"
                                                style={{ width: `${floorPct}%` }}
                                            />
                                        </div>
                                        <span className="text-xs font-mono font-bold text-gray-700">{floorPct}%</span>
                                    </div>
                                </div>

                                {/* Compact Room Tiles Grid */}
                                <div className="p-3">
                                    {!floor.rooms || floor.rooms.length === 0 ? (
                                        <div className="p-4 text-center text-gray-400 text-xs">
                                            No rooms configured on this floor.
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2">
                                            {floor.rooms.map((room, rIdx) => {
                                                const isFullyOccupied = room.available === 0;
                                                const isPartiallyOccupied = room.occupied > 0 && room.available > 0;
                                                return (
                                                    <div
                                                        key={rIdx}
                                                        className={`p-2 rounded-md border text-xs transition-colors ${
                                                            isFullyOccupied
                                                                ? 'bg-rose-50/50 border-rose-200'
                                                                : isPartiallyOccupied
                                                                ? 'bg-amber-50/40 border-amber-200'
                                                                : 'bg-white border-gray-200'
                                                        }`}
                                                    >
                                                        <div className="flex items-center justify-between">
                                                            <span className="font-bold text-gray-900">
                                                                Room {room.roomNumber}
                                                            </span>
                                                        </div>
                                                        <div className="mt-1 flex items-baseline justify-between text-[11px]">
                                                            <span className={isFullyOccupied ? 'text-rose-700 font-semibold' : 'text-gray-600'}>
                                                                {room.available}/{room.totalBeds} free
                                                            </span>
                                                            <span className="text-[10px] text-gray-400">
                                                                {room.occupied} occ
                                                            </span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default RoomAvailability;