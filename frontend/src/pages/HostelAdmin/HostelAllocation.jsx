import { useState, useEffect, useCallback, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBuilding, FaLayerGroup, FaDoorOpen, FaBed, FaSearch, FaPlus,
    FaSync, FaExclamationTriangle, FaUndo, FaSignOutAlt, FaHistory,
    FaUserGraduate, FaCalendarAlt, FaCheck, FaTimes, FaEye, FaArrowRight,
    FaInfoCircle, FaCheckCircle
} from 'react-icons/fa';

import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';
import AdminStatusBadge from '../../components/Admin/AdminStatusBadge';
import AdminModal from '../../components/Admin/AdminModal';

const API = `${API_BASE_URL}`;

const HostelAllocation = () => {
    const [auth, setAuth] = useState(true);
    const [tree, setTree] = useState([]);
    const [allocations, setAllocations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Active subview: 'grid' (Interactive Bed Grid) | 'table' (Active Allocations Table)
    const [viewMode, setViewMode] = useState('grid');

    // Filter states for bed grid
    const [selectedHostelId, setSelectedHostelId] = useState('');
    const [selectedBlockId, setSelectedBlockId] = useState('all');
    const [selectedFloorId, setSelectedFloorId] = useState('all');

    // Filter states for allocations table
    const [tableSearch, setTableSearch] = useState('');
    const [tableHostelFilter, setTableHostelFilter] = useState('all');
    const [tableFloorFilter, setTableFloorFilter] = useState('all');

    // Modals
    // 1. Allocate Modal
    const [allocModalOpen, setAllocModalOpen] = useState(false);
    const [selectedBedForAlloc, setSelectedBedForAlloc] = useState(null);

    // 2. Occupied Bed Details Modal
    const [bedDetailsModalOpen, setBedDetailsModalOpen] = useState(false);
    const [selectedOccupiedBed, setSelectedOccupiedBed] = useState(null);

    // 3. Reallocate Modal
    const [reallocModalOpen, setReallocModalOpen] = useState(false);
    const [studentToReallocate, setStudentToReallocate] = useState(null);

    // 4. Release Modal
    const [releaseModalOpen, setReleaseModalOpen] = useState(false);
    const [allocationToRelease, setAllocationToRelease] = useState(null);
    const [releasing, setReleasing] = useState(false);

    // 5. History Modal
    const [historyModalOpen, setHistoryModalOpen] = useState(false);
    const [historyData, setHistoryData] = useState(null);
    const [historyLoading, setHistoryLoading] = useState(false);

    const getAuthConfig = useCallback(() => {
        const token = localStorage.getItem('token');
        return { headers: { Authorization: `Bearer ${token}` } };
    }, []);

    // Fetch availability tree and allocations
    const fetchAll = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const config = getAuthConfig();
            const [tRes, aRes] = await Promise.all([
                axios.get(`${API}/api/hostel-admin/availability`, config),
                axios.get(`${API}/api/hostel-admin/allocations`, config)
            ]);

            const tData = Array.isArray(tRes.data) ? tRes.data : [];
            const aData = Array.isArray(aRes.data) ? aRes.data : [];

            setTree(tData);
            setAllocations(aData);
            setAuth(true);

            // Default selected hostel to first available if none selected
            if (tData.length > 0 && !selectedHostelId) {
                setSelectedHostelId(tData[0]._id);
            }
        } catch (err) {
            if (err.response?.status === 403) setAuth(false);
            setError(err.response?.data?.message || 'Failed to load allocation data');
        } finally {
            setLoading(false);
        }
    }, [getAuthConfig, selectedHostelId]);

    useEffect(() => {
        fetchAll();
    }, [fetchAll]);

    // ─────────────────────────────────────────────────────────────────────────
    // Derived Metric Counts
    // ─────────────────────────────────────────────────────────────────────────
    const { totalBedsCount, occupiedBedsCount, availableBedsCount } = useMemo(() => {
        let total = 0;
        let occupied = 0;
        for (const h of tree) {
            for (const b of h.blocks || []) {
                for (const f of b.floors || []) {
                    for (const r of f.rooms || []) {
                        total += (r.totalBeds || (r.beds ? r.beds.length : 0));
                        occupied += (r.occupied || 0);
                    }
                }
            }
        }
        return {
            totalBedsCount: total,
            occupiedBedsCount: occupied,
            availableBedsCount: Math.max(0, total - occupied)
        };
    }, [tree]);

    const occupancyRate = totalBedsCount > 0 ? Math.round((occupiedBedsCount / totalBedsCount) * 100) : 0;

    // Selected hostel object
    const currentHostel = useMemo(() => {
        return tree.find(h => h._id === selectedHostelId) || tree[0] || null;
    }, [tree, selectedHostelId]);

    // Available blocks for currently selected hostel
    const availableBlocks = useMemo(() => {
        return currentHostel?.blocks || [];
    }, [currentHostel]);

    // Filtered blocks according to block filter
    const displayedBlocks = useMemo(() => {
        if (!currentHostel) return [];
        let blks = currentHostel.blocks || [];
        if (selectedBlockId !== 'all') {
            blks = blks.filter(b => b._id === selectedBlockId);
        }
        return blks;
    }, [currentHostel, selectedBlockId]);

    // ─────────────────────────────────────────────────────────────────────────
    // Bed Click Handlers
    // ─────────────────────────────────────────────────────────────────────────
    const handleBedClick = (bed, room, floor, block, hostel) => {
        if (bed.status === 'Available') {
            setSelectedBedForAlloc({
                ...bed,
                roomId: room._id,
                roomNumber: room.roomNumber,
                floorNumber: floor.floorNumber,
                floorName: floor.floorName,
                blockName: block.name,
                hostelName: hostel.name,
                hostelId: hostel._id
            });
            setAllocModalOpen(true);
        } else if (bed.status === 'Occupied' || bed.occupiedBy) {
            // Find allocation record if available
            const matchingAlloc = allocations.find(a =>
                String(a.bed?._id || a.bed) === String(bed._id) ||
                (a.roomNumber === room.roomNumber && a.bedNumber === bed.bedNumber && String(a.hostel?._id || a.hostel) === String(hostel._id))
            );

            setSelectedOccupiedBed({
                bed,
                room,
                floor,
                block,
                hostel,
                allocation: matchingAlloc || null,
                occupiedBy: bed.occupiedBy || matchingAlloc?.student || null
            });
            setBedDetailsModalOpen(true);
        }
    };

    // ── Open Reallocate Modal ──
    const handleOpenReallocate = (student, currentAlloc) => {
        setBedDetailsModalOpen(false);
        setStudentToReallocate({
            student,
            currentAlloc
        });
        setReallocModalOpen(true);
    };

    // ── Open Release Modal ──
    const handleOpenRelease = (alloc) => {
        setBedDetailsModalOpen(false);
        setAllocationToRelease(alloc);
        setReleaseModalOpen(true);
    };

    const handleConfirmRelease = async () => {
        if (!allocationToRelease) return;
        setReleasing(true);
        try {
            const config = getAuthConfig();
            const studentId = allocationToRelease.student?._id || allocationToRelease.student;
            await axios.post(`${API}/api/hostel-admin/release`, { studentId }, config);
            toast.success('Bed allocation released successfully');
            setReleaseModalOpen(false);
            setAllocationToRelease(null);
            fetchAll();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to release allocation');
        } finally {
            setReleasing(false);
        }
    };

    // ── Open History Modal ──
    const handleOpenHistory = async (student) => {
        const studentId = student?._id || student;
        if (!studentId) return;
        setHistoryLoading(true);
        setHistoryModalOpen(true);
        setHistoryData(null);
        try {
            const config = getAuthConfig();
            const res = await axios.get(`${API}/api/hostel-admin/allocation-history`, {
                ...config,
                params: { studentId }
            });
            setHistoryData({
                student,
                rows: Array.isArray(res.data) ? res.data : []
            });
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load allocation history');
        } finally {
            setHistoryLoading(false);
        }
    };

    // ─────────────────────────────────────────────────────────────────────────
    // Filtered Active Allocations Table
    // ─────────────────────────────────────────────────────────────────────────
    const filteredAllocations = useMemo(() => {
        return allocations.filter(a => {
            const q = tableSearch.toLowerCase();
            const studentName = (a.student?.name || '').toLowerCase();
            const enrollNo = (a.student?.enrollmentNo || '').toLowerCase();
            const roomNo = String(a.roomNumber || '').toLowerCase();
            const matchesSearch = studentName.includes(q) || enrollNo.includes(q) || roomNo.includes(q);

            const matchesHostel = tableHostelFilter === 'all' ||
                String(a.hostel?._id || a.hostel) === tableHostelFilter ||
                (a.hostelName && a.hostelName === tableHostelFilter);

            const matchesFloor = tableFloorFilter === 'all' ||
                String(a.floorNumber) === tableFloorFilter;

            return matchesSearch && matchesHostel && matchesFloor;
        });
    }, [allocations, tableSearch, tableHostelFilter, tableFloorFilter]);

    if (!auth && error) {
        return (
            <div className="space-y-6">
                <AdminPageHeader
                    category="ADMINISTRATIVE OFFICER"
                    title="Hostel Allocation"
                    subtitle="Allocate, reallocate, and release hostel beds."
                />
                <div className="bg-red-50 border border-red-200 rounded-2xl p-10 text-center">
                    <FaExclamationTriangle className="mx-auto text-3xl text-red-500 mb-3" />
                    <h3 className="text-lg font-bold text-red-800">Access Restricted</h3>
                    <p className="text-xs text-red-600 mt-1">{error}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Standard AdminPageHeader with Clean Light Background */}
            <AdminPageHeader
                category="ADMINISTRATIVE OFFICER"
                title="Hostel Allocation"
                subtitle="Allocate, reallocate, and release hostel beds."
                actions={
                    <>
                        <div className="inline-flex items-center bg-gray-100 p-1 rounded-xl border border-gray-200">
                            <button
                                type="button"
                                onClick={() => setViewMode('grid')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                    viewMode === 'grid'
                                        ? 'bg-white text-primary shadow-2xs font-bold'
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                Bed Matrix
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('table')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                    viewMode === 'table'
                                        ? 'bg-white text-primary shadow-2xs font-bold'
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                Active Allocations ({allocations.length})
                            </button>
                        </div>
                        <button
                            type="button"
                            onClick={fetchAll}
                            disabled={loading}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold border border-gray-200/90 rounded-xl shadow-xs transition cursor-pointer"
                        >
                            <FaSync size={11} className={loading ? 'animate-spin' : ''} />
                            <span>Refresh</span>
                        </button>
                    </>
                }
            />

            {/* Compact Metric Summary Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <AdminMetricCard
                    label="Hostels"
                    value={tree.length}
                    subtitle="Residential properties"
                    icon={<FaBuilding size={16} />}
                    iconColorClass="bg-blue-50 text-blue-600"
                    badge="Properties"
                />
                <AdminMetricCard
                    label="Active Allocations"
                    value={allocations.length}
                    subtitle="Students housed"
                    icon={<FaUserGraduate size={16} />}
                    iconColorClass="bg-indigo-50 text-indigo-600"
                    badge={`${allocations.length} Housed`}
                />
                <AdminMetricCard
                    label="Occupied Beds"
                    value={occupiedBedsCount}
                    subtitle={`${occupancyRate}% occupancy`}
                    icon={<FaBed size={16} />}
                    iconColorClass="bg-amber-50 text-amber-600"
                    badge="Occupied"
                />
                <AdminMetricCard
                    label="Available Beds"
                    value={availableBedsCount}
                    subtitle="Ready for allocation"
                    icon={<FaBed size={16} />}
                    iconColorClass="bg-emerald-50 text-emerald-600"
                    badge={`${availableBedsCount} Free`}
                />
            </div>

            {loading ? (
                <div className="p-16 text-center text-gray-400 bg-white rounded-2xl border border-gray-200/90 shadow-2xs">
                    <div className="w-7 h-7 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <p className="text-xs font-semibold">Loading hostel allocations...</p>
                </div>
            ) : error ? (
                <div className="p-12 text-center text-red-500 bg-white rounded-2xl border border-red-200 shadow-2xs">
                    <FaExclamationTriangle size={28} className="mx-auto mb-2 text-red-400" />
                    <p className="text-sm font-bold">{error}</p>
                    <button
                        type="button"
                        onClick={fetchAll}
                        className="mt-3 px-4 py-1.5 bg-red-600 text-white rounded-xl text-xs font-semibold hover:bg-red-700 transition cursor-pointer"
                    >
                        Retry
                    </button>
                </div>
            ) : viewMode === 'grid' ? (
                /* ── VIEW MODE 1: INTERACTIVE BED MATRIX ────────────────────────── */
                <div className="space-y-4">
                    {/* Hostel Selection Pills */}
                    {tree.length > 1 && (
                        <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-2">
                            {tree.map(h => (
                                <button
                                    key={h._id}
                                    type="button"
                                    onClick={() => {
                                        setSelectedHostelId(h._id);
                                        setSelectedBlockId('all');
                                        setSelectedFloorId('all');
                                    }}
                                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                                        selectedHostelId === h._id
                                            ? 'bg-primary text-white shadow-xs'
                                            : 'text-gray-600 bg-white border border-gray-200 hover:bg-gray-50'
                                    }`}
                                >
                                    <FaBuilding size={12} className={selectedHostelId === h._id ? 'text-white' : 'text-gray-400'} />
                                    <span>{h.name} ({h.code})</span>
                                    <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-bold ${
                                        selectedHostelId === h._id ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'
                                    }`}>
                                        {h.gender}
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Filter toolbar within selected hostel */}
                    {currentHostel && (
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-white p-3 rounded-2xl border border-gray-200/90 shadow-2xs">
                            <div className="flex items-center gap-2 text-xs">
                                <span className="font-bold text-gray-900">{currentHostel.name} ({currentHostel.code})</span>
                                <span className="text-gray-400">•</span>
                                <span className="text-gray-600 font-medium">{currentHostel.gender}</span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                {/* Block Filter */}
                                <select
                                    value={selectedBlockId}
                                    onChange={(e) => {
                                        setSelectedBlockId(e.target.value);
                                        setSelectedFloorId('all');
                                    }}
                                    className="px-2.5 py-1.5 border border-gray-300 rounded-xl text-xs bg-white focus:outline-none"
                                >
                                    <option value="all">All Blocks</option>
                                    {availableBlocks.map(b => (
                                        <option key={b._id} value={b._id}>{b.name}</option>
                                    ))}
                                </select>

                                {/* Floor Filter */}
                                <select
                                    value={selectedFloorId}
                                    onChange={(e) => setSelectedFloorId(e.target.value)}
                                    className="px-2.5 py-1.5 border border-gray-300 rounded-xl text-xs bg-white focus:outline-none"
                                >
                                    <option value="all">All Floors</option>
                                    {availableBlocks
                                        .flatMap(b => b.floors || [])
                                        .filter((f, idx, self) => self.findIndex(x => x.floorNumber === f.floorNumber) === idx)
                                        .sort((a, b) => a.floorNumber - b.floorNumber)
                                        .map(f => (
                                            <option key={f._id} value={String(f.floorNumber)}>
                                                Floor {f.floorNumber} {f.floorName ? `(${f.floorName})` : ''}
                                            </option>
                                        ))}
                                </select>

                                {/* Color Legend */}
                                <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-gray-200 text-[11px]">
                                    <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                                        <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> Available
                                    </span>
                                    <span className="flex items-center gap-1 text-blue-700 font-semibold">
                                        <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" /> Occupied
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Hierarchy Display */}
                    {!currentHostel || displayedBlocks.length === 0 ? (
                        <div className="p-12 text-center text-gray-400 bg-white rounded-2xl border border-gray-200 shadow-2xs">
                            <FaBed size={28} className="mx-auto mb-2 text-gray-300" />
                            <p className="text-sm font-bold text-gray-700">No rooms configured in this hostel</p>
                            <p className="text-xs text-gray-500 mt-1">Configure blocks, floors, and rooms in Hostel Infrastructure.</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {displayedBlocks.map(b => {
                                const displayedFloors = (b.floors || []).filter(f =>
                                    selectedFloorId === 'all' || String(f.floorNumber) === selectedFloorId
                                );

                                if (displayedFloors.length === 0) return null;

                                return (
                                    <div key={b._id} className="bg-white rounded-2xl border border-gray-200/90 shadow-2xs overflow-hidden">
                                        <div className="px-4 py-2.5 bg-gray-50/80 border-b border-gray-200 flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <FaLayerGroup size={12} className="text-indigo-600" />
                                                <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">{b.name}</h3>
                                            </div>
                                            <span className="text-[11px] text-gray-500 font-semibold">
                                                {displayedFloors.length} Level(s)
                                            </span>
                                        </div>

                                        <div className="p-4 space-y-4">
                                            {displayedFloors.map(f => (
                                                <div key={f._id} className="space-y-2">
                                                    <div className="flex items-center justify-between border-b border-gray-100 pb-1">
                                                        <span className="text-xs font-bold text-gray-700">
                                                            Floor {f.floorNumber} {f.floorName ? `· ${f.floorName}` : ''}
                                                        </span>
                                                        <span className="text-[10px] text-gray-400 font-semibold">
                                                            {f.rooms?.length || 0} Rooms
                                                        </span>
                                                    </div>

                                                    {/* Compact Room Grid */}
                                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                                                        {(f.rooms || []).map(r => {
                                                            const isFullyOccupied = r.available === 0;
                                                            return (
                                                                <div
                                                                    key={r._id}
                                                                    className="p-2.5 rounded-xl border border-gray-200 bg-white hover:border-blue-300 hover:shadow-2xs transition flex flex-col justify-between"
                                                                >
                                                                    <div>
                                                                        <div className="flex items-center justify-between gap-1">
                                                                            <span className="font-mono font-bold text-xs text-gray-900">
                                                                                {r.roomNumber}
                                                                            </span>
                                                                            <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-md ${
                                                                                isFullyOccupied
                                                                                    ? 'bg-blue-50 text-blue-700'
                                                                                    : 'bg-emerald-50 text-emerald-700'
                                                                            }`}>
                                                                                {r.available}/{r.totalBeds} free
                                                                            </span>
                                                                        </div>
                                                                        <span className="text-[9px] text-gray-400 block mt-0.5">
                                                                            {r.roomType || 'Shared'}
                                                                        </span>
                                                                    </div>

                                                                    {/* Bed Action Pills */}
                                                                    <div className="flex flex-wrap gap-1 mt-2">
                                                                        {(r.beds || []).map(bd => {
                                                                            const isAvailable = bd.status === 'Available';
                                                                            const isOccupied = bd.status === 'Occupied' || bd.occupiedBy;
                                                                            return (
                                                                                <button
                                                                                    key={bd._id}
                                                                                    type="button"
                                                                                    onClick={() => handleBedClick(bd, r, f, b, currentHostel)}
                                                                                    className={`px-2 py-1 rounded-lg text-[10px] font-bold font-mono transition cursor-pointer ${
                                                                                        isAvailable
                                                                                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 shadow-2xs'
                                                                                            : isOccupied
                                                                                            ? 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 shadow-2xs'
                                                                                            : 'bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed'
                                                                                    }`}
                                                                                    title={
                                                                                        isAvailable
                                                                                            ? `Bed ${bd.bedNumber}: Available (Click to allocate)`
                                                                                            : isOccupied
                                                                                            ? `Bed ${bd.bedNumber}: Occupied by ${bd.occupiedBy?.name || 'Student'} (Click to view details)`
                                                                                            : `Bed ${bd.bedNumber}: ${bd.status}`
                                                                                    }
                                                                                >
                                                                                    {bd.bedNumber}
                                                                                </button>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            ) : (
                /* ── VIEW MODE 2: ACTIVE ALLOCATIONS TABLE ──────────────────────── */
                <div className="space-y-3">
                    {/* Search and Filters Toolbar */}
                    <div className="flex flex-col sm:flex-row gap-2.5 justify-between items-stretch sm:items-center">
                        <div className="flex flex-wrap items-center gap-2 flex-1">
                            <div className="relative min-w-[200px] flex-1 max-w-xs">
                                <FaSearch className="absolute left-3 top-2.5 text-gray-400 text-xs" />
                                <input
                                    type="text"
                                    placeholder="Search student, enrollment, or room..."
                                    value={tableSearch}
                                    onChange={(e) => setTableSearch(e.target.value)}
                                    className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-primary focus:outline-none"
                                />
                            </div>

                            <select
                                value={tableHostelFilter}
                                onChange={(e) => setTableHostelFilter(e.target.value)}
                                className="px-2.5 py-1.5 border border-gray-300 rounded-xl text-xs bg-white focus:outline-none"
                            >
                                <option value="all">All Hostels</option>
                                {tree.map(h => <option key={h._id} value={h._id}>{h.name}</option>)}
                            </select>

                            <select
                                value={tableFloorFilter}
                                onChange={(e) => setTableFloorFilter(e.target.value)}
                                className="px-2.5 py-1.5 border border-gray-300 rounded-xl text-xs bg-white focus:outline-none"
                            >
                                <option value="all">All Floors</option>
                                {[...new Set(allocations.map(a => String(a.floorNumber)).filter(Boolean))].sort().map(fl => (
                                    <option key={fl} value={fl}>Floor {fl}</option>
                                ))}
                            </select>
                        </div>

                        <span className="text-xs text-gray-500 font-semibold self-end sm:self-center">
                            Showing {filteredAllocations.length} of {allocations.length} allocations
                        </span>
                    </div>

                    {/* Compact Table */}
                    <div className="bg-white rounded-2xl border border-gray-200/90 shadow-2xs overflow-hidden">
                        {filteredAllocations.length === 0 ? (
                            <div className="p-12 text-center text-gray-400">
                                <FaBed size={28} className="mx-auto mb-2 text-gray-300" />
                                <p className="text-sm font-bold text-gray-700">No active allocations match the filter</p>
                                <p className="text-xs text-gray-500 mt-1">Try clearing search terms or filter selections.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead className="bg-gray-50/90 text-gray-600 font-bold uppercase tracking-wider text-[10px] border-b border-gray-200">
                                        <tr>
                                            <th className="p-3">Student Name</th>
                                            <th className="p-3">Enrollment No.</th>
                                            <th className="p-3">Room / Bed</th>
                                            <th className="p-3">Hostel & Block</th>
                                            <th className="p-3">Floor</th>
                                            <th className="p-3">Allocated Date</th>
                                            <th className="p-3 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                        {filteredAllocations.map(a => (
                                            <tr key={a._id} className="hover:bg-blue-50/40 transition-colors">
                                                <td className="p-3 font-bold text-gray-900">
                                                    {a.student?.name || 'Student'}
                                                </td>
                                                <td className="p-3 font-mono font-bold text-blue-700">
                                                    {a.student?.enrollmentNo || '—'}
                                                </td>
                                                <td className="p-3 font-semibold text-gray-900">
                                                    Room {a.roomNumber} · Bed {a.bedNumber}
                                                </td>
                                                <td className="p-3">
                                                    {a.hostelName || a.hostel?.name} {a.blockName ? `• ${a.blockName}` : ''}
                                                </td>
                                                <td className="p-3">
                                                    Floor {a.floorNumber}
                                                </td>
                                                <td className="p-3 text-gray-500">
                                                    {new Date(a.createdAt).toLocaleDateString()}
                                                </td>
                                                <td className="p-3 text-right">
                                                    <div className="flex items-center justify-end gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleOpenHistory(a.student)}
                                                            className="p-1.5 text-gray-500 hover:text-primary hover:bg-gray-100 rounded-lg transition cursor-pointer"
                                                            title="View History"
                                                            aria-label="View History"
                                                        >
                                                            <FaEye size={12} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleOpenReallocate(a.student, a)}
                                                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                                                            title="Reallocate Student"
                                                            aria-label="Reallocate Student"
                                                        >
                                                            <FaUndo size={11} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleOpenRelease(a)}
                                                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                                                            title="Release Bed"
                                                            aria-label="Release Bed"
                                                        >
                                                            <FaSignOutAlt size={11} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ── MODAL 1: ALLOCATE BED MODAL ──────────────────────────────── */}
            {allocModalOpen && selectedBedForAlloc && (
                <AllocateBedModal
                    bedInfo={selectedBedForAlloc}
                    onClose={() => { setAllocModalOpen(false); setSelectedBedForAlloc(null); }}
                    onSuccess={() => { setAllocModalOpen(false); setSelectedBedForAlloc(null); fetchAll(); }}
                    getAuthConfig={getAuthConfig}
                />
            )}

            {/* ── MODAL 2: OCCUPIED BED DETAILS MODAL ───────────────────────── */}
            {bedDetailsModalOpen && selectedOccupiedBed && (
                <OccupiedBedDetailsModal
                    details={selectedOccupiedBed}
                    onClose={() => { setBedDetailsModalOpen(false); setSelectedOccupiedBed(null); }}
                    onReallocate={() => handleOpenReallocate(selectedOccupiedBed.occupiedBy, selectedOccupiedBed.allocation)}
                    onRelease={() => handleOpenRelease(selectedOccupiedBed.allocation || {
                        student: selectedOccupiedBed.occupiedBy,
                        roomNumber: selectedOccupiedBed.room.roomNumber,
                        bedNumber: selectedOccupiedBed.bed.bedNumber,
                        hostelName: selectedOccupiedBed.hostel.name
                    })}
                    onHistory={() => handleOpenHistory(selectedOccupiedBed.occupiedBy)}
                />
            )}

            {/* ── MODAL 3: REALLOCATE STUDENT MODAL ────────────────────────── */}
            {reallocModalOpen && studentToReallocate && (
                <ReallocateModal
                    studentData={studentToReallocate}
                    tree={tree}
                    onClose={() => { setReallocModalOpen(false); setStudentToReallocate(null); }}
                    onSuccess={() => { setReallocModalOpen(false); setStudentToReallocate(null); fetchAll(); }}
                    getAuthConfig={getAuthConfig}
                />
            )}

            {/* ── MODAL 4: RELEASE CONFIRMATION MODAL ──────────────────────── */}
            {releaseModalOpen && allocationToRelease && (
                <ReleaseBedModal
                    allocation={allocationToRelease}
                    releasing={releasing}
                    onClose={() => { setReleaseModalOpen(false); setAllocationToRelease(null); }}
                    onConfirm={handleConfirmRelease}
                />
            )}

            {/* ── MODAL 5: ALLOCATION HISTORY MODAL ────────────────────────── */}
            {historyModalOpen && (
                <AllocationHistoryModal
                    history={historyData}
                    loading={historyLoading}
                    onClose={() => { setHistoryModalOpen(false); setHistoryData(null); }}
                />
            )}
        </div>
    );
};

// ─────────────────────────────────────────────────────────────────────────────
// SUB-MODAL COMPONENTS (Clean ERP Styling, White Headers, Zero Heavy Gradients)
// ─────────────────────────────────────────────────────────────────────────────

// Modal 1: Allocate Bed Modal
const AllocateBedModal = ({ bedInfo, onClose, onSuccess, getAuthConfig }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [candidates, setCandidates] = useState([]);
    const [searching, setSearching] = useState(false);
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [note, setNote] = useState('');
    const [submitting, setSubmitting] = useState(false);

    // Initial search for active unallocated students
    const runSearch = useCallback(async (query = '') => {
        setSearching(true);
        try {
            const config = getAuthConfig();
            const res = await axios.get(`${API}/api/hostel-admin/candidates`, {
                ...config,
                params: { search: query.trim() || undefined }
            });
            setCandidates(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to search candidates');
        } finally {
            setSearching(false);
        }
    }, [getAuthConfig]);

    useEffect(() => {
        runSearch('');
    }, [runSearch]);

    const handleAllocate = async (e) => {
        e.preventDefault();
        if (!selectedStudent) {
            toast.warn('Please select an eligible student');
            return;
        }
        setSubmitting(true);
        try {
            const config = getAuthConfig();
            await axios.post(`${API}/api/hostel-admin/allocate`, {
                bedId: bedInfo._id,
                studentId: selectedStudent._id,
                note: note.trim() || undefined
            }, config);
            toast.success(`Bed ${bedInfo.bedNumber} successfully allocated to ${selectedStudent.name}`);
            onSuccess();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Bed allocation failed');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="BED ALLOCATION"
            title="Allocate Bed"
            subtitle={`Room ${bedInfo.roomNumber} · Bed ${bedInfo.bedNumber} (${bedInfo.hostelName} - ${bedInfo.blockName} - Floor ${bedInfo.floorNumber})`}
            size="md"
            footer={
                <>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 rounded-xl text-xs font-semibold transition cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={submitting || !selectedStudent}
                        onClick={handleAllocate}
                        className="px-5 py-2 bg-primary hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
                    >
                        {submitting ? 'Allocating...' : 'Allocate Bed'}
                    </button>
                </>
            }
        >
            <form onSubmit={handleAllocate} className="space-y-3.5 text-xs">
                {/* Search Bar */}
                <div className="space-y-1">
                    <label className="block text-gray-700 font-bold">Search Eligible Student *</label>
                    <div className="flex gap-2">
                        <div className="relative flex-1">
                            <FaSearch className="absolute left-3 top-2.5 text-gray-400 text-xs" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); runSearch(searchQuery); } }}
                                placeholder="Search by name, enrollment no, or dept..."
                                className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-primary focus:outline-none"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={() => runSearch(searchQuery)}
                            disabled={searching}
                            className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition cursor-pointer"
                        >
                            {searching ? 'Searching...' : 'Search'}
                        </button>
                    </div>
                </div>

                {/* Candidate Selection List */}
                <div className="space-y-1">
                    <span className="text-[11px] text-gray-500 font-semibold block">
                        Eligible Students without active hostel allocation ({candidates.length}):
                    </span>
                    <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-xl p-1.5 divide-y divide-gray-100 bg-white">
                        {candidates.length === 0 ? (
                            <div className="p-4 text-center text-gray-400 text-xs">
                                {searching ? 'Searching students...' : 'No eligible students found'}
                            </div>
                        ) : (
                            candidates.map(s => {
                                const isSelected = selectedStudent?._id === s._id;
                                return (
                                    <button
                                        key={s._id}
                                        type="button"
                                        onClick={() => setSelectedStudent(s)}
                                        className={`w-full text-left p-2 rounded-lg transition flex items-center justify-between cursor-pointer ${
                                            isSelected ? 'bg-blue-50 border border-blue-200' : 'hover:bg-gray-50'
                                        }`}
                                    >
                                        <div>
                                            <span className="font-bold text-gray-900 block">{s.name}</span>
                                            <span className="text-[10px] font-mono text-blue-700">{s.enrollmentNo}</span>
                                            <span className="text-[10px] text-gray-500 ml-1.5">{s.department || s.course}</span>
                                        </div>
                                        {isSelected && (
                                            <span className="px-2 py-0.5 bg-primary text-white rounded-md text-[10px] font-bold">
                                                Selected
                                            </span>
                                        )}
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* Selected Student Summary Card */}
                {selectedStudent && (
                    <div className="bg-blue-50/70 border border-blue-200/90 rounded-xl p-3 flex items-center justify-between">
                        <div>
                            <span className="text-[10px] font-bold text-blue-800 uppercase tracking-wider block">Selected Resident:</span>
                            <span className="font-bold text-gray-900 text-xs">{selectedStudent.name}</span>
                            <span className="text-[11px] font-mono text-blue-700 ml-1.5">({selectedStudent.enrollmentNo})</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setSelectedStudent(null)}
                            className="text-gray-400 hover:text-gray-700 text-xs p-1"
                            title="Clear selection"
                        >
                            <FaTimes />
                        </button>
                    </div>
                )}

                {/* Optional Note */}
                <div>
                    <label className="block text-gray-700 font-bold mb-1">Administrative Note (Optional)</label>
                    <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="e.g. Regular semester allocation"
                        className="w-full px-3 py-1.5 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-primary focus:outline-none"
                    />
                </div>
            </form>
        </AdminModal>
    );
};

// Modal 2: Occupied Bed Details Modal
const OccupiedBedDetailsModal = ({ details, onClose, onReallocate, onRelease, onHistory }) => {
    const { bed, room, floor, block, hostel, allocation, occupiedBy } = details;

    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="BED DETAILS"
            title={`Bed ${bed.bedNumber} · Room ${room.roomNumber}`}
            subtitle={`${hostel.name} • ${block.name} • Floor ${floor.floorNumber}`}
            size="sm"
            footer={
                <>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 rounded-xl text-xs font-semibold transition cursor-pointer"
                    >
                        Close
                    </button>
                    <button
                        type="button"
                        onClick={onHistory}
                        className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition cursor-pointer"
                        title="View student allocation history"
                    >
                        <FaEye size={11} className="inline mr-1" /> History
                    </button>
                    <button
                        type="button"
                        onClick={onReallocate}
                        className="px-4 py-2 bg-primary hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition cursor-pointer shadow-xs"
                    >
                        <FaUndo size={10} className="inline mr-1" /> Reallocate
                    </button>
                    <button
                        type="button"
                        onClick={onRelease}
                        className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold transition cursor-pointer shadow-xs"
                    >
                        <FaSignOutAlt size={10} className="inline mr-1" /> Release
                    </button>
                </>
            }
        >
            <div className="space-y-3.5 text-xs">
                {/* Resident Details Card */}
                <div className="bg-gray-50 border border-gray-200/90 rounded-xl p-3 space-y-2">
                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">Resident Student:</span>
                    {occupiedBy ? (
                        <div className="space-y-1">
                            <div className="flex items-center justify-between">
                                <span className="font-bold text-gray-900 text-sm">{occupiedBy.name}</span>
                                <span className="px-2 py-0.5 bg-blue-50 text-blue-700 font-mono font-bold text-[10px] rounded-md">
                                    {occupiedBy.enrollmentNo || '—'}
                                </span>
                            </div>
                            {occupiedBy.department && (
                                <p className="text-[11px] text-gray-600">Department: {occupiedBy.department}</p>
                            )}
                            {occupiedBy.email && (
                                <p className="text-[11px] text-gray-500">{occupiedBy.email}</p>
                            )}
                        </div>
                    ) : (
                        <p className="text-gray-500 italic">Occupancy record not found.</p>
                    )}
                </div>

                {/* Allocation Metadata */}
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2.5 bg-white border border-gray-200 rounded-xl">
                        <span className="text-gray-400 block font-semibold">Status</span>
                        <span className="font-bold text-blue-700">Occupied (Active)</span>
                    </div>
                    <div className="p-2.5 bg-white border border-gray-200 rounded-xl">
                        <span className="text-gray-400 block font-semibold">Allocated On</span>
                        <span className="font-bold text-gray-800">
                            {allocation?.createdAt ? new Date(allocation.createdAt).toLocaleDateString() : 'Active'}
                        </span>
                    </div>
                </div>
            </div>
        </AdminModal>
    );
};

// Modal 3: Reallocate Student Modal
const ReallocateModal = ({ studentData, tree, onClose, onSuccess, getAuthConfig }) => {
    const { student, currentAlloc } = studentData;

    // Target Selection State
    const [targetHostelId, setTargetHostelId] = useState(tree[0]?._id || '');
    const [targetBlockId, setTargetBlockId] = useState('');
    const [targetFloorId, setTargetFloorId] = useState('');
    const [targetBedId, setTargetBedId] = useState('');
    const [note, setNote] = useState('');
    const [submitting, setSubmitting] = useState(false);

    // Filtered blocks for target hostel
    const targetHostel = useMemo(() => {
        return tree.find(h => h._id === targetHostelId) || tree[0] || null;
    }, [tree, targetHostelId]);

    const targetBlocks = useMemo(() => {
        return targetHostel?.blocks || [];
    }, [targetHostel]);

    useEffect(() => {
        if (targetBlocks.length > 0 && (!targetBlockId || !targetBlocks.some(b => b._id === targetBlockId))) {
            setTargetBlockId(targetBlocks[0]._id);
        }
    }, [targetBlocks, targetBlockId]);

    // Target floors
    const targetBlock = useMemo(() => {
        return targetBlocks.find(b => b._id === targetBlockId) || null;
    }, [targetBlocks, targetBlockId]);

    const targetFloors = useMemo(() => {
        return targetBlock?.floors || [];
    }, [targetBlock]);

    useEffect(() => {
        if (targetFloors.length > 0 && (!targetFloorId || !targetFloors.some(f => f._id === targetFloorId))) {
            setTargetFloorId(targetFloors[0]._id);
        }
    }, [targetFloors, targetFloorId]);

    // Available beds in target floor
    const targetFloor = useMemo(() => {
        return targetFloors.find(f => f._id === targetFloorId) || null;
    }, [targetFloors, targetFloorId]);

    const availableBedsList = useMemo(() => {
        if (!targetFloor) return [];
        const beds = [];
        for (const r of targetFloor.rooms || []) {
            for (const bd of r.beds || []) {
                if (bd.status === 'Available') {
                    beds.push({
                        ...bd,
                        roomNumber: r.roomNumber
                    });
                }
            }
        }
        return beds;
    }, [targetFloor]);

    useEffect(() => {
        if (availableBedsList.length > 0 && (!targetBedId || !availableBedsList.some(b => b._id === targetBedId))) {
            setTargetBedId(availableBedsList[0]._id);
        } else if (availableBedsList.length === 0) {
            setTargetBedId('');
        }
    }, [availableBedsList, targetBedId]);

    const handleReallocate = async (e) => {
        e.preventDefault();
        if (!targetBedId) {
            toast.warn('Please select an available destination bed');
            return;
        }
        setSubmitting(true);
        try {
            const config = getAuthConfig();
            await axios.post(`${API}/api/hostel-admin/reallocate`, {
                studentId: student._id,
                bedId: targetBedId,
                note: note.trim() || undefined
            }, config);
            toast.success(`Successfully reallocated ${student.name}`);
            onSuccess();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Reallocation failed');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="BED ALLOCATION"
            title="Reallocate Student"
            subtitle="Move student to another available bed safely preserving historical records."
            size="md"
            footer={
                <>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 rounded-xl text-xs font-semibold transition cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={submitting || !targetBedId}
                        onClick={handleReallocate}
                        className="px-5 py-2 bg-primary hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
                    >
                        {submitting ? 'Reallocating...' : 'Confirm Reallocation'}
                    </button>
                </>
            }
        >
            <form onSubmit={handleReallocate} className="space-y-3.5 text-xs">
                {/* Current Allocation Card */}
                <div className="bg-gray-50 border border-gray-200/90 rounded-xl p-3 space-y-1">
                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">Current Residence:</span>
                    <p className="font-bold text-gray-900">{student.name} <span className="font-mono text-blue-700 font-semibold">({student.enrollmentNo})</span></p>
                    {currentAlloc && (
                        <p className="text-[11px] text-gray-600">
                            Currently in: <strong>Room {currentAlloc.roomNumber} · Bed {currentAlloc.bedNumber}</strong> ({currentAlloc.hostelName || currentAlloc.hostel?.name})
                        </p>
                    )}
                </div>

                {/* Destination Selector */}
                <div className="space-y-2">
                    <span className="text-[11px] font-bold text-gray-700 block">Select New Destination:</span>
                    <div className="grid grid-cols-3 gap-2">
                        <div>
                            <label className="block text-[10px] font-semibold text-gray-500 mb-0.5">Hostel</label>
                            <select
                                value={targetHostelId}
                                onChange={(e) => setTargetHostelId(e.target.value)}
                                className="w-full px-2 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                            >
                                {tree.map(h => <option key={h._id} value={h._id}>{h.name}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-semibold text-gray-500 mb-0.5">Block</label>
                            <select
                                value={targetBlockId}
                                onChange={(e) => setTargetBlockId(e.target.value)}
                                className="w-full px-2 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                            >
                                {targetBlocks.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-semibold text-gray-500 mb-0.5">Floor</label>
                            <select
                                value={targetFloorId}
                                onChange={(e) => setTargetFloorId(e.target.value)}
                                className="w-full px-2 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                            >
                                {targetFloors.map(f => (
                                    <option key={f._id} value={f._id}>Floor {f.floorNumber}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-[10px] font-semibold text-gray-500 mb-0.5">Available Destination Bed *</label>
                        <select
                            value={targetBedId}
                            onChange={(e) => setTargetBedId(e.target.value)}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none font-mono"
                            required
                        >
                            {availableBedsList.length === 0 ? (
                                <option value="">No available beds on this floor</option>
                            ) : (
                                availableBedsList.map(bd => (
                                    <option key={bd._id} value={bd._id}>
                                        Room {bd.roomNumber} · Bed {bd.bedNumber} (Available)
                                    </option>
                                ))
                            )}
                        </select>
                    </div>
                </div>

                <div>
                    <label className="block text-gray-700 font-bold mb-1">Reason / Note (Optional)</label>
                    <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="e.g. Student room change request"
                        className="w-full px-3 py-1.5 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-primary focus:outline-none"
                    />
                </div>
            </form>
        </AdminModal>
    );
};

// Modal 4: Release Bed Confirmation Modal
const ReleaseBedModal = ({ allocation, releasing, onClose, onConfirm }) => {
    const studentName = allocation.student?.name || 'Student';
    const roomNumber = allocation.roomNumber || '—';
    const bedNumber = allocation.bedNumber || '—';
    const hostelName = allocation.hostelName || allocation.hostel?.name || 'Hostel';

    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="RELEASE BED"
            title="Release Hostel Allocation?"
            subtitle="Release the bed and return it to the available inventory immediately."
            size="sm"
            footer={
                <>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 rounded-xl text-xs font-semibold transition cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={releasing}
                        onClick={onConfirm}
                        className="px-5 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
                    >
                        {releasing ? 'Releasing...' : 'Release Bed'}
                    </button>
                </>
            }
        >
            <div className="space-y-3 text-xs">
                <div className="bg-gray-50 border border-gray-200/90 rounded-xl p-3 space-y-1">
                    <p className="font-bold text-gray-900">{studentName}</p>
                    <p className="text-[11px] text-gray-600">
                        Current Bed: <strong>Room {roomNumber} · Bed {bedNumber}</strong> ({hostelName})
                    </p>
                </div>
                <p className="text-gray-600 leading-relaxed">
                    This will release the current bed and make it available for another student. Historical residency records will remain preserved for administrative reporting.
                </p>
            </div>
        </AdminModal>
    );
};

// Modal 5: Allocation History Modal
const AllocationHistoryModal = ({ history, loading, onClose }) => {
    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="AUDIT & HISTORY"
            title={`Allocation History`}
            subtitle={history?.student ? `${history.student.name} · ${history.student.enrollmentNo}` : 'Student Trail'}
            size="md"
            footer={
                <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                    Close
                </button>
            }
        >
            <div className="space-y-2 text-xs">
                {loading ? (
                    <div className="py-8 text-center text-gray-400">
                        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        <p className="font-semibold">Loading history records...</p>
                    </div>
                ) : !history?.rows || history.rows.length === 0 ? (
                    <div className="p-8 text-center text-gray-400">
                        <FaHistory size={24} className="mx-auto mb-2 text-gray-300" />
                        <p className="font-semibold">No historical records found for this student</p>
                    </div>
                ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                        {history.rows.map(h => (
                            <div key={h._id} className="p-2.5 bg-gray-50 border border-gray-200/90 rounded-xl flex items-center justify-between">
                                <div>
                                    <div className="flex items-center gap-1.5 font-bold text-gray-900">
                                        <span>{h.action}</span>
                                        <span className="text-gray-400">•</span>
                                        <span className="text-blue-700 font-mono">Room {h.roomNumber} · Bed {h.bedNumber}</span>
                                    </div>
                                    <div className="text-[10px] text-gray-400 mt-0.5">
                                        By {h.performedBy?.name || 'Administrative Officer'}
                                    </div>
                                </div>
                                <div className="text-right">
                                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                        h.action === 'Release'
                                            ? 'bg-red-50 text-red-700'
                                            : h.action === 'Reallocate'
                                            ? 'bg-purple-50 text-purple-700'
                                            : 'bg-emerald-50 text-emerald-700'
                                    }`}>
                                        {h.status || h.action}
                                    </span>
                                    <div className="text-[10px] text-gray-400 mt-0.5">
                                        {new Date(h.createdAt).toLocaleString()}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </AdminModal>
    );
};

export default HostelAllocation;