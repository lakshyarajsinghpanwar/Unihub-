import { useState, useEffect, useCallback, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBuilding, FaLayerGroup, FaDoorOpen, FaBed, FaSearch, FaPlus,
    FaEdit, FaTrash, FaBan, FaSync, FaExclamationTriangle, FaExclamationCircle,
    FaCheck, FaTimes, FaUserGraduate, FaArrowRight, FaFilter
} from 'react-icons/fa';

import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import AdminMetricCard from '../../components/Admin/AdminMetricCard';
import AdminStatusBadge from '../../components/Admin/AdminStatusBadge';
import AdminModal from '../../components/Admin/AdminModal';

const API = `${API_BASE_URL}`;

const TABS = [
    { id: 'hostels', label: 'Hostels', icon: FaBuilding },
    { id: 'blocks', label: 'Blocks', icon: FaLayerGroup },
    { id: 'floors', label: 'Floors', icon: FaLayerGroup },
    { id: 'rooms', label: 'Rooms', icon: FaDoorOpen },
    { id: 'beds', label: 'Beds', icon: FaBed },
];

const ROOM_TYPES = ['Shared', 'Private', 'Dormitory'];
const STATUS_OPTIONS = ['Active', 'Inactive', 'Maintenance'];

const HostelInfrastructure = () => {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('hostels');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [auth, setAuth] = useState(true);

    // Live infrastructure summary
    const [summary, setSummary] = useState(null);

    // Entity collections
    const [hostels, setHostels] = useState([]);
    const [blocks, setBlocks] = useState([]);
    const [floors, setFloors] = useState([]);
    const [rooms, setRooms] = useState([]);
    const [beds, setBeds] = useState([]);

    // Selection state for multi-select & bulk operations
    const [selectedIds, setSelectedIds] = useState(new Set());

    // Filter states
    const [searchQuery, setSearchQuery] = useState('');
    const [hostelFilter, setHostelFilter] = useState('all');
    const [blockFilter, setBlockFilter] = useState('all');
    const [floorFilter, setFloorFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [roomTypeFilter, setRoomTypeFilter] = useState('all');

    // ── Unified Creation Modals ──
    const [createHostelModalOpen, setCreateHostelModalOpen] = useState(false);
    const [addBlockModalOpen, setAddBlockModalOpen] = useState(false);
    const [addFloorsModalOpen, setAddFloorsModalOpen] = useState(false);
    const [addRoomsModalOpen, setAddRoomsModalOpen] = useState(false);
    const [addBedsModalOpen, setAddBedsModalOpen] = useState(false);

    // ── Single Row Edit Modal ──
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [savingEdit, setSavingEdit] = useState(false);

    // ── Bulk Edit Modal ──
    const [bulkEditModalOpen, setBulkEditModalOpen] = useState(false);

    // ── Deletion Modals ──
    const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState(false);
    const [bulkDepCheck, setBulkDepCheck] = useState(null);
    const [bulkDepLoading, setBulkDepLoading] = useState(false);
    const [bulkDeleting, setBulkDeleting] = useState(false);

    const [singleDeleteModalOpen, setSingleDeleteModalOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);
    const [singleDepCheck, setSingleDepCheck] = useState(null);
    const [singleDepLoading, setSingleDepLoading] = useState(false);
    const [singleDeleting, setSingleDeleting] = useState(false);

    const [removeAllModalOpen, setRemoveAllModalOpen] = useState(false);
    const [removeAllSummary, setRemoveAllSummary] = useState(null);
    const [removeAllLoading, setRemoveAllLoading] = useState(false);
    const [removeAllConfirmText, setRemoveAllConfirmText] = useState('');
    const [removeAllExecuting, setRemoveAllExecuting] = useState(false);

    const [hostelBedModalOpen, setHostelBedModalOpen] = useState(false);
    const [selectedHostelForBeds, setSelectedHostelForBeds] = useState(null);
    const [hostelBedSummary, setHostelBedSummary] = useState(null);
    const [hostelBedLoading, setHostelBedLoading] = useState(false);
    const [hostelBedConfirmText, setHostelBedConfirmText] = useState('');
    const [deletingHostelBeds, setDeletingHostelBeds] = useState(false);

    const getAuthConfig = useCallback(() => {
        const token = localStorage.getItem('token');
        return { headers: { Authorization: `Bearer ${token}` } };
    }, []);

    // Clear selection on tab switch
    useEffect(() => {
        setSelectedIds(new Set());
        setSearchQuery('');
        setHostelFilter('all');
        setBlockFilter('all');
        setFloorFilter('all');
        setStatusFilter('all');
        setRoomTypeFilter('all');
    }, [activeTab]);

    // Fetch all infrastructure
    const loadAll = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const config = getAuthConfig();
            const [sumRes, hRes, bRes, fRes, rRes, bedRes] = await Promise.all([
                axios.get(`${API}/api/hostel-admin/infrastructure/summary`, config).catch(() => ({ data: null })),
                axios.get(`${API}/api/hostel-admin/hostels`, config),
                axios.get(`${API}/api/hostel-admin/blocks`, config),
                axios.get(`${API}/api/hostel-admin/floors`, config),
                axios.get(`${API}/api/hostel-admin/rooms`, config),
                axios.get(`${API}/api/hostel-admin/beds`, config)
            ]);

            setSummary(sumRes.data);
            setHostels(Array.isArray(hRes.data) ? hRes.data : []);
            setBlocks(Array.isArray(bRes.data) ? bRes.data : []);
            setFloors(Array.isArray(fRes.data) ? fRes.data : []);
            setRooms(Array.isArray(rRes.data) ? rRes.data : []);
            setBeds(Array.isArray(bedRes.data) ? bedRes.data : []);
            setAuth(true);
        } catch (err) {
            if (err.response?.status === 403) setAuth(false);
            setError(err.response?.data?.message || 'Failed to load hostel infrastructure');
        } finally {
            setLoading(false);
        }
    }, [getAuthConfig]);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    // Selection helpers
    const handleToggleSelect = (id) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const handleSelectAll = (currentFilteredItems) => {
        if (selectedIds.size === currentFilteredItems.length && currentFilteredItems.length > 0) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(currentFilteredItems.map(item => item._id)));
        }
    };

    const handleClearSelection = () => {
        setSelectedIds(new Set());
    };

    // Edit handler
    const handleOpenEdit = (item) => {
        setEditingItem(item);
        setEditModalOpen(true);
    };

    const handleSaveEdit = async (formData) => {
        setSavingEdit(true);
        try {
            const config = getAuthConfig();
            await axios.put(`${API}/api/hostel-admin/${activeTab}/${editingItem._id}`, formData, config);
            toast.success(`${activeTab.slice(0, -1)} updated successfully`);
            setEditModalOpen(false);
            setEditingItem(null);
            loadAll();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update record');
        } finally {
            setSavingEdit(false);
        }
    };

    // Status toggle (Active/Inactive)
    const handleToggleStatus = async (item) => {
        const isInactive = item.status === 'Inactive';
        const actionWord = isInactive ? 'Activate' : 'Deactivate';
        if (!window.confirm(`Are you sure you want to ${actionWord.toLowerCase()} this ${activeTab.slice(0, -1)}?`)) return;

        try {
            const config = getAuthConfig();
            if (isInactive) {
                await axios.put(`${API}/api/hostel-admin/${activeTab}/${item._id}`, { status: 'Active' }, config);
                toast.success(`${activeTab.slice(0, -1)} activated`);
            } else {
                await axios.patch(`${API}/api/hostel-admin/${activeTab}/${item._id}/deactivate`, {}, config);
                toast.success(`${activeTab.slice(0, -1)} deactivated`);
            }
            loadAll();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Action failed');
        }
    };

    // Single item delete
    const handleOpenSingleDelete = async (item) => {
        setItemToDelete(item);
        setSingleDeleteModalOpen(true);
        setSingleDepLoading(true);
        setSingleDepCheck(null);
        try {
            const config = getAuthConfig();
            const res = await axios.get(`${API}/api/hostel-admin/dependency-summary/${activeTab}/${item._id}`, config);
            setSingleDepCheck(res.data);
        } catch (err) {
            console.error('Dependency lookup error:', err);
        } finally {
            setSingleDepLoading(false);
        }
    };

    const handleConfirmSingleDelete = async () => {
        if (!itemToDelete) return;
        setSingleDeleting(true);
        try {
            const config = getAuthConfig();
            const res = await axios.delete(`${API}/api/hostel-admin/${activeTab}/${itemToDelete._id}`, config);
            toast.success(res.data?.message || 'Record removed successfully');
            setSingleDeleteModalOpen(false);
            setItemToDelete(null);
            loadAll();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete operation failed');
        } finally {
            setSingleDeleting(false);
        }
    };

    // Bulk delete
    const handleOpenBulkDelete = async () => {
        if (selectedIds.size === 0) return;
        setBulkDeleteModalOpen(true);
        setBulkDepLoading(true);
        setBulkDepCheck(null);
        try {
            const config = getAuthConfig();
            const res = await axios.post(`${API}/api/hostel-admin/dependency-check/bulk`, {
                type: activeTab,
                ids: Array.from(selectedIds)
            }, config);
            setBulkDepCheck(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to verify dependencies');
        } finally {
            setBulkDepLoading(false);
        }
    };

    const handleConfirmBulkDelete = async () => {
        if (selectedIds.size === 0) return;
        setBulkDeleting(true);
        try {
            const config = getAuthConfig();
            const res = await axios.post(`${API}/api/hostel-admin/${activeTab}/bulk-delete`, {
                ids: Array.from(selectedIds)
            }, config);
            toast.success(res.data?.message || `Removed ${selectedIds.size} ${activeTab}`);
            setBulkDeleteModalOpen(false);
            setSelectedIds(new Set());
            loadAll();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Bulk delete failed');
        } finally {
            setBulkDeleting(false);
        }
    };

    // Remove all infrastructure
    const handleOpenRemoveAll = async () => {
        setRemoveAllModalOpen(true);
        setRemoveAllLoading(true);
        setRemoveAllConfirmText('');
        setRemoveAllSummary(null);
        try {
            const config = getAuthConfig();
            const res = await axios.get(`${API}/api/hostel-admin/infrastructure/summary`, config);
            setRemoveAllSummary(res.data);
        } catch (err) {
            console.error('Summary error:', err);
        } finally {
            setRemoveAllLoading(false);
        }
    };

    const handleConfirmRemoveAll = async () => {
        if (removeAllConfirmText.trim() !== 'REMOVE ALL') {
            toast.error('Type REMOVE ALL to confirm');
            return;
        }
        setRemoveAllExecuting(true);
        try {
            const config = getAuthConfig();
            const res = await axios.delete(`${API}/api/hostel-admin/infrastructure/bulk-delete`, {
                ...config,
                data: { confirmationPhrase: 'REMOVE ALL' }
            });
            toast.success(res.data?.message || 'All hostel infrastructure removed');
            setRemoveAllModalOpen(false);
            loadAll();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to remove infrastructure');
        } finally {
            setRemoveAllExecuting(false);
        }
    };

    // Delete all beds for a hostel
    const handleOpenHostelBedsDelete = async (hostelId) => {
        const targetId = hostelId || (hostels[0]?._id);
        if (!targetId) {
            toast.warn('No hostels available');
            return;
        }
        setSelectedHostelForBeds(targetId);
        setHostelBedModalOpen(true);
        setHostelBedLoading(true);
        setHostelBedConfirmText('');
        setHostelBedSummary(null);
        try {
            const config = getAuthConfig();
            const res = await axios.get(`${API}/api/hostel-admin/hostels/${targetId}/bed-summary`, config);
            setHostelBedSummary(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to fetch hostel bed breakdown');
        } finally {
            setHostelBedLoading(false);
        }
    };

    const handleConfirmHostelBedsDelete = async () => {
        if (!selectedHostelForBeds) return;
        if (hostelBedConfirmText.trim() !== 'DELETE ALL BEDS') {
            toast.error('Type DELETE ALL BEDS to confirm');
            return;
        }
        setDeletingHostelBeds(true);
        try {
            const config = getAuthConfig();
            const res = await axios.delete(`${API}/api/hostel-admin/hostels/${selectedHostelForBeds}/beds/bulk-delete`, {
                ...config,
                data: { confirmationPhrase: 'DELETE ALL BEDS' }
            });
            toast.success(res.data?.message || 'Hostel beds removed');
            setHostelBedModalOpen(false);
            loadAll();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to delete hostel beds');
        } finally {
            setDeletingHostelBeds(false);
        }
    };

    // Filtered lists
    const filteredHostels = useMemo(() => {
        return hostels.filter(h => {
            const q = searchQuery.toLowerCase();
            const matchesSearch = (h.name || '').toLowerCase().includes(q) || (h.code || '').toLowerCase().includes(q);
            const matchesStatus = statusFilter === 'all' || h.status === statusFilter;
            return matchesSearch && matchesStatus;
        });
    }, [hostels, searchQuery, statusFilter]);

    const filteredBlocks = useMemo(() => {
        return blocks.filter(b => {
            const q = searchQuery.toLowerCase();
            const matchesSearch = (b.name || '').toLowerCase().includes(q) || (b.code || '').toLowerCase().includes(q);
            const matchesHostel = hostelFilter === 'all' || String(b.hostel?._id || b.hostel) === hostelFilter;
            const matchesStatus = statusFilter === 'all' || b.status === statusFilter;
            return matchesSearch && matchesHostel && matchesStatus;
        });
    }, [blocks, searchQuery, hostelFilter, statusFilter]);

    const filteredFloors = useMemo(() => {
        return floors.filter(f => {
            const q = searchQuery.toLowerCase();
            const matchesSearch = String(f.floorNumber).includes(q) || (f.floorName || '').toLowerCase().includes(q);
            const matchesHostel = hostelFilter === 'all' || String(f.hostel?._id || f.hostel) === hostelFilter;
            const matchesBlock = blockFilter === 'all' || String(f.block?._id || f.block) === blockFilter;
            const matchesStatus = statusFilter === 'all' || f.status === statusFilter;
            return matchesSearch && matchesHostel && matchesBlock && matchesStatus;
        });
    }, [floors, searchQuery, hostelFilter, blockFilter, statusFilter]);

    const filteredRooms = useMemo(() => {
        return rooms.filter(r => {
            const q = searchQuery.toLowerCase();
            const matchesSearch = (r.roomNumber || '').toLowerCase().includes(q);
            const matchesHostel = hostelFilter === 'all' || String(r.hostel?._id || r.hostel) === hostelFilter;
            const matchesBlock = blockFilter === 'all' || String(r.block?._id || r.block) === blockFilter;
            const matchesFloor = floorFilter === 'all' || String(r.floor?._id || r.floor) === floorFilter;
            const matchesType = roomTypeFilter === 'all' || r.roomType === roomTypeFilter;
            const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
            return matchesSearch && matchesHostel && matchesBlock && matchesFloor && matchesType && matchesStatus;
        });
    }, [rooms, searchQuery, hostelFilter, blockFilter, floorFilter, roomTypeFilter, statusFilter]);

    const filteredBeds = useMemo(() => {
        return beds.filter(b => {
            const q = searchQuery.toLowerCase();
            const matchesSearch = (b.bedNumber || '').toLowerCase().includes(q) ||
                (b.room?.roomNumber || '').toLowerCase().includes(q) ||
                (b.occupiedBy?.name || '').toLowerCase().includes(q) ||
                (b.occupiedBy?.enrollmentNo || '').toLowerCase().includes(q);
            const matchesHostel = hostelFilter === 'all' || String(b.hostel?._id || b.hostel) === hostelFilter;
            const matchesBlock = blockFilter === 'all' || String(b.block?._id || b.block) === blockFilter;
            const matchesFloor = floorFilter === 'all' || String(b.floor?._id || b.floor) === floorFilter;
            const matchesStatus = statusFilter === 'all' || b.status === statusFilter;
            return matchesSearch && matchesHostel && matchesBlock && matchesFloor && matchesStatus;
        });
    }, [beds, searchQuery, hostelFilter, blockFilter, floorFilter, statusFilter]);

    const activeItems = useMemo(() => {
        switch (activeTab) {
            case 'hostels': return filteredHostels;
            case 'blocks': return filteredBlocks;
            case 'floors': return filteredFloors;
            case 'rooms': return filteredRooms;
            case 'beds': return filteredBeds;
            default: return [];
        }
    }, [activeTab, filteredHostels, filteredBlocks, filteredFloors, filteredRooms, filteredBeds]);

    const activeHostelsCount = hostels.filter(h => h.status === 'Active').length;
    const totalRoomsCount = summary?.rooms ?? rooms.length;
    const activeRoomsCount = rooms.filter(r => r.status === 'Active').length;
    const totalBedsCount = summary?.beds ?? beds.length;
    const activeAllocCount = summary?.activeAllocations ?? beds.filter(b => b.status === 'Occupied').length;
    const availableBedsCount = Math.max(0, totalBedsCount - activeAllocCount);

    if (!auth && error) {
        return (
            <div className="space-y-6">
                <AdminPageHeader
                    category="HOSTEL INFRASTRUCTURE"
                    title="Hostel Infrastructure"
                    subtitle="Centralized university residential hierarchy: Hostels, Blocks, Floors, Rooms, and Beds."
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
            {/* Header: Clean unified action buttons */}
            <AdminPageHeader
                category="HOSTEL INFRASTRUCTURE"
                title="Hostel Infrastructure"
                subtitle="Centralized university residential hierarchy: Hostels, Blocks, Floors, Rooms, and Beds."
                actions={
                    <>
                        <button
                            type="button"
                            onClick={() => setCreateHostelModalOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition cursor-pointer"
                        >
                            <FaPlus size={11} />
                            <span>New Hostel</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setAddFloorsModalOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold border border-gray-200/90 rounded-xl shadow-xs transition cursor-pointer"
                            title="Add one or multiple floors"
                        >
                            <FaLayerGroup size={11} className="text-indigo-600" />
                            <span>Add Floors</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setAddRoomsModalOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold border border-gray-200/90 rounded-xl shadow-xs transition cursor-pointer"
                            title="Add one or multiple rooms"
                        >
                            <FaDoorOpen size={11} className="text-emerald-600" />
                            <span>Add Rooms</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setAddBedsModalOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold border border-gray-200/90 rounded-xl shadow-xs transition cursor-pointer"
                            title="Add one or multiple beds"
                        >
                            <FaBed size={11} className="text-purple-600" />
                            <span>Add Beds</span>
                        </button>
                        <button
                            type="button"
                            onClick={loadAll}
                            disabled={loading}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold border border-gray-200/90 rounded-xl shadow-xs transition cursor-pointer"
                        >
                            <FaSync size={11} className={loading ? 'animate-spin' : ''} />
                            <span>Refresh</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleOpenRemoveAll}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold border border-red-200 rounded-xl shadow-xs transition cursor-pointer"
                            title="Safely remove all infrastructure if zero allocations exist"
                        >
                            <FaTrash size={10} className="text-red-600" />
                            <span>Remove All</span>
                        </button>
                    </>
                }
            />

            {/* Metrics Overview Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <AdminMetricCard
                    label="Active Hostels"
                    value={activeHostelsCount}
                    subtitle={`${hostels.length} total registered`}
                    icon={<FaBuilding size={16} />}
                    iconColorClass="bg-blue-50 text-blue-600"
                    badge={`${activeHostelsCount} Active`}
                />
                <AdminMetricCard
                    label="Blocks & Floors"
                    value={`${blocks.length} / ${floors.length}`}
                    subtitle="Residential blocks & levels"
                    icon={<FaLayerGroup size={16} />}
                    iconColorClass="bg-indigo-50 text-indigo-600"
                    badge="Structure"
                />
                <AdminMetricCard
                    label="Operational Rooms"
                    value={totalRoomsCount}
                    subtitle={`${activeRoomsCount} active`}
                    icon={<FaDoorOpen size={16} />}
                    iconColorClass="bg-emerald-50 text-emerald-600"
                    badge={`${activeRoomsCount} Active`}
                />
                <AdminMetricCard
                    label="Total Bed Capacity"
                    value={totalBedsCount}
                    subtitle={`${activeAllocCount} Occupied • ${availableBedsCount} Free`}
                    icon={<FaBed size={16} />}
                    iconColorClass="bg-purple-50 text-purple-600"
                    badge={`${availableBedsCount} Free`}
                />
            </div>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-2">
                {TABS.map(t => {
                    const Icon = t.icon;
                    const active = activeTab === t.id;
                    const count = {
                        hostels: hostels.length,
                        blocks: blocks.length,
                        floors: floors.length,
                        rooms: rooms.length,
                        beds: beds.length
                    }[t.id];

                    return (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveTab(t.id)}
                            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                                active
                                    ? 'bg-primary text-white shadow-xs'
                                    : 'text-gray-600 bg-white border border-gray-200 hover:bg-gray-50 hover:text-gray-900'
                            }`}
                        >
                            <Icon size={12} className={active ? 'text-white' : 'text-gray-400'} />
                            <span>{t.label}</span>
                            {count !== undefined && (
                                <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-bold ${
                                    active ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'
                                }`}>
                                    {count}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            {/* Compact Search, Filters & Bulk Action Toolbar */}
            <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5 justify-between items-stretch sm:items-center">
                    {/* Search and Filters */}
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                        <div className="relative min-w-[200px] flex-1 max-w-xs">
                            <FaSearch className="absolute left-3 top-2.5 text-gray-400 text-xs" />
                            <input
                                type="text"
                                placeholder={`Search ${activeTab}...`}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-primary focus:outline-none"
                            />
                        </div>

                        {activeTab !== 'hostels' && (
                            <select
                                value={hostelFilter}
                                onChange={(e) => {
                                    setHostelFilter(e.target.value);
                                    setBlockFilter('all');
                                    setFloorFilter('all');
                                }}
                                className="px-2.5 py-1.5 border border-gray-300 rounded-xl text-xs bg-white focus:outline-none"
                            >
                                <option value="all">All Hostels</option>
                                {hostels.map(h => (
                                    <option key={h._id} value={h._id}>{h.name} ({h.code})</option>
                                ))}
                            </select>
                        )}

                        {(activeTab === 'floors' || activeTab === 'rooms' || activeTab === 'beds') && (
                            <select
                                value={blockFilter}
                                onChange={(e) => {
                                    setBlockFilter(e.target.value);
                                    setFloorFilter('all');
                                }}
                                className="px-2.5 py-1.5 border border-gray-300 rounded-xl text-xs bg-white focus:outline-none"
                            >
                                <option value="all">All Blocks</option>
                                {blocks
                                    .filter(b => hostelFilter === 'all' || String(b.hostel?._id || b.hostel) === hostelFilter)
                                    .map(b => (
                                        <option key={b._id} value={b._id}>{b.name}</option>
                                    ))}
                            </select>
                        )}

                        {(activeTab === 'rooms' || activeTab === 'beds') && (
                            <select
                                value={floorFilter}
                                onChange={(e) => setFloorFilter(e.target.value)}
                                className="px-2.5 py-1.5 border border-gray-300 rounded-xl text-xs bg-white focus:outline-none"
                            >
                                <option value="all">All Floors</option>
                                {floors
                                    .filter(f => (hostelFilter === 'all' || String(f.hostel?._id || f.hostel) === hostelFilter) &&
                                                 (blockFilter === 'all' || String(f.block?._id || f.block) === blockFilter))
                                    .map(f => (
                                        <option key={f._id} value={f._id}>Floor {f.floorNumber} ({f.floorName})</option>
                                    ))}
                            </select>
                        )}

                        {activeTab === 'rooms' && (
                            <select
                                value={roomTypeFilter}
                                onChange={(e) => setRoomTypeFilter(e.target.value)}
                                className="px-2.5 py-1.5 border border-gray-300 rounded-xl text-xs bg-white focus:outline-none"
                            >
                                <option value="all">All Types</option>
                                {ROOM_TYPES.map(t => (
                                    <option key={t} value={t}>{t}</option>
                                ))}
                            </select>
                        )}

                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="px-2.5 py-1.5 border border-gray-300 rounded-xl text-xs bg-white focus:outline-none"
                        >
                            <option value="all">All Status</option>
                            {STATUS_OPTIONS.map(s => (
                                <option key={s} value={s}>{s}</option>
                            ))}
                            {activeTab === 'beds' && <option value="Occupied">Occupied</option>}
                            {activeTab === 'beds' && <option value="Available">Available</option>}
                        </select>
                    </div>

                    {/* Contextual Quick Action Button */}
                    <div className="flex items-center gap-2 shrink-0">
                        {activeTab === 'hostels' && (
                            <button
                                type="button"
                                onClick={() => setCreateHostelModalOpen(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded-xl transition cursor-pointer"
                            >
                                <FaPlus size={10} /> <span>Add Hostel</span>
                            </button>
                        )}
                        {activeTab === 'blocks' && (
                            <button
                                type="button"
                                onClick={() => setAddBlockModalOpen(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded-xl transition cursor-pointer"
                            >
                                <FaPlus size={10} /> <span>Add Block</span>
                            </button>
                        )}
                        {activeTab === 'floors' && (
                            <button
                                type="button"
                                onClick={() => setAddFloorsModalOpen(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-xl transition cursor-pointer"
                            >
                                <FaPlus size={10} /> <span>Add Floors</span>
                            </button>
                        )}
                        {activeTab === 'rooms' && (
                            <button
                                type="button"
                                onClick={() => setAddRoomsModalOpen(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-xl transition cursor-pointer"
                            >
                                <FaPlus size={10} /> <span>Add Rooms</span>
                            </button>
                        )}
                        {activeTab === 'beds' && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setAddBedsModalOpen(true)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold rounded-xl transition cursor-pointer"
                                >
                                    <FaPlus size={10} /> <span>Add Beds</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleOpenHostelBedsDelete(hostelFilter !== 'all' ? hostelFilter : null)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold rounded-xl transition cursor-pointer"
                                    title="Delete all beds for a selected hostel"
                                >
                                    <FaTrash size={10} /> <span>Clear Hostel Beds</span>
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {/* Compact Floating Bulk Action Toolbar */}
                {selectedIds.size > 0 && (
                    <div className="flex items-center justify-between bg-blue-50/90 border border-blue-200/90 px-4 py-2 rounded-xl shadow-2xs text-xs animate-in fade-in duration-150">
                        <div className="flex items-center gap-2 font-semibold text-blue-900">
                            <span className="bg-primary text-white px-2 py-0.5 rounded-md text-[11px] font-bold">
                                {selectedIds.size}
                            </span>
                            <span>{activeTab} selected</span>
                        </div>
                        <div className="flex items-center gap-2">
                            {(activeTab === 'rooms' || activeTab === 'beds') && (
                                <button
                                    type="button"
                                    onClick={() => setBulkEditModalOpen(true)}
                                    className="inline-flex items-center gap-1 px-3 py-1 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-lg text-xs font-semibold shadow-2xs transition cursor-pointer"
                                >
                                    <FaEdit size={10} /> <span>Bulk Edit</span>
                                </button>
                            )}
                            {activeTab === 'rooms' && (
                                <button
                                    type="button"
                                    onClick={() => setAddBedsModalOpen(true)}
                                    className="inline-flex items-center gap-1 px-3 py-1 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-lg text-xs font-semibold shadow-2xs transition cursor-pointer"
                                >
                                    <FaPlus size={10} /> <span>Add Beds</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleOpenBulkDelete}
                                className="inline-flex items-center gap-1 px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition cursor-pointer"
                            >
                                <FaTrash size={10} /> <span>Remove Selected</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleClearSelection}
                                className="px-2 py-1 text-gray-500 hover:text-gray-800 text-xs font-semibold transition cursor-pointer"
                            >
                                Clear
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Table Presentation */}
            <div className="bg-white rounded-2xl border border-gray-200/90 shadow-2xs overflow-hidden">
                {loading ? (
                    <div className="p-16 text-center text-gray-400">
                        <div className="w-7 h-7 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        <p className="text-xs font-semibold">Loading {activeTab} data...</p>
                    </div>
                ) : activeItems.length === 0 ? (
                    <div className="p-12 text-center text-gray-400">
                        <FaBuilding size={28} className="mx-auto mb-2 text-gray-300" />
                        <p className="text-sm font-bold text-gray-700">No {activeTab} found</p>
                        <p className="text-xs text-gray-500 mt-1">
                            {searchQuery || hostelFilter !== 'all' ? 'Try adjusting your search filters.' : `Click the action button above to add records.`}
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead className="bg-gray-50/90 text-gray-600 font-bold uppercase tracking-wider text-[10px] border-b border-gray-200">
                                <tr>
                                    <th className="p-3 w-10 text-center">
                                        <input
                                            type="checkbox"
                                            checked={selectedIds.size === activeItems.length && activeItems.length > 0}
                                            onChange={() => handleSelectAll(activeItems)}
                                            className="rounded text-primary focus:ring-primary cursor-pointer"
                                        />
                                    </th>
                                    {activeTab === 'hostels' && (
                                        <>
                                            <th className="p-3">Hostel Name</th>
                                            <th className="p-3">Code</th>
                                            <th className="p-3">Gender</th>
                                            <th className="p-3">Capacity</th>
                                            <th className="p-3">Blocks</th>
                                            <th className="p-3">Floors</th>
                                            <th className="p-3">Rooms</th>
                                            <th className="p-3">Beds</th>
                                            <th className="p-3">Active Alloc</th>
                                            <th className="p-3">Status</th>
                                        </>
                                    )}
                                    {activeTab === 'blocks' && (
                                        <>
                                            <th className="p-3">Block Name</th>
                                            <th className="p-3">Code</th>
                                            <th className="p-3">Hostel</th>
                                            <th className="p-3">Floors</th>
                                            <th className="p-3">Status</th>
                                        </>
                                    )}
                                    {activeTab === 'floors' && (
                                        <>
                                            <th className="p-3">Floor</th>
                                            <th className="p-3">Floor Name</th>
                                            <th className="p-3">Hostel</th>
                                            <th className="p-3">Block</th>
                                            <th className="p-3">Rooms</th>
                                            <th className="p-3">Status</th>
                                        </>
                                    )}
                                    {activeTab === 'rooms' && (
                                        <>
                                            <th className="p-3">Room</th>
                                            <th className="p-3">Type</th>
                                            <th className="p-3">Floor</th>
                                            <th className="p-3">Hostel & Block</th>
                                            <th className="p-3">Capacity</th>
                                            <th className="p-3">Beds</th>
                                            <th className="p-3">Occupied</th>
                                            <th className="p-3">Status</th>
                                        </>
                                    )}
                                    {activeTab === 'beds' && (
                                        <>
                                            <th className="p-3">Bed No</th>
                                            <th className="p-3">Room</th>
                                            <th className="p-3">Floor & Block</th>
                                            <th className="p-3">Hostel</th>
                                            <th className="p-3">Status</th>
                                            <th className="p-3">Resident / Allocation</th>
                                        </>
                                    )}
                                    <th className="p-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                {activeItems.map(item => {
                                    const isSelected = selectedIds.has(item._id);
                                    return (
                                        <tr
                                            key={item._id}
                                            className={`hover:bg-blue-50/40 transition-colors ${isSelected ? 'bg-blue-50/60' : ''}`}
                                        >
                                            <td className="p-3 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={() => handleToggleSelect(item._id)}
                                                    className="rounded text-primary focus:ring-primary cursor-pointer"
                                                />
                                            </td>

                                            {activeTab === 'hostels' && (
                                                <>
                                                    <td className="p-3 font-bold text-gray-900">{item.name}</td>
                                                    <td className="p-3 font-mono font-bold text-blue-700">{item.code}</td>
                                                    <td className="p-3">{item.gender}</td>
                                                    <td className="p-3 font-semibold">{item.capacity}</td>
                                                    <td className="p-3">{item.blockCount || 0}</td>
                                                    <td className="p-3">{item.floorCount || 0}</td>
                                                    <td className="p-3">{item.roomCount || 0}</td>
                                                    <td className="p-3 font-bold text-gray-900">{item.bedCount || 0}</td>
                                                    <td className="p-3">
                                                        <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded-md text-[11px] font-bold">
                                                            {item.activeAlloc || 0}
                                                        </span>
                                                    </td>
                                                    <td className="p-3"><AdminStatusBadge status={item.status} /></td>
                                                </>
                                            )}

                                            {activeTab === 'blocks' && (
                                                <>
                                                    <td className="p-3 font-bold text-gray-900">{item.name}</td>
                                                    <td className="p-3 font-mono font-bold text-blue-700">{item.code || '—'}</td>
                                                    <td className="p-3">{item.hostel?.name || '—'}</td>
                                                    <td className="p-3">
                                                        <span className="px-2 py-0.5 bg-gray-100 rounded-md text-[11px] font-bold text-gray-800">
                                                            {item.floorCount || 0} Floors
                                                        </span>
                                                    </td>
                                                    <td className="p-3"><AdminStatusBadge status={item.status} /></td>
                                                </>
                                            )}

                                            {activeTab === 'floors' && (
                                                <>
                                                    <td className="p-3 font-mono font-bold text-blue-700">Floor {item.floorNumber}</td>
                                                    <td className="p-3 font-semibold text-gray-900">{item.floorName || `Floor ${item.floorNumber}`}</td>
                                                    <td className="p-3">{item.hostel?.name || '—'}</td>
                                                    <td className="p-3">{item.block?.name || '—'}</td>
                                                    <td className="p-3">
                                                        <span className="px-2 py-0.5 bg-gray-100 rounded-md text-[11px] font-bold text-gray-800">
                                                            {item.roomCount || 0} Rooms
                                                        </span>
                                                    </td>
                                                    <td className="p-3"><AdminStatusBadge status={item.status} /></td>
                                                </>
                                            )}

                                            {activeTab === 'rooms' && (
                                                <>
                                                    <td className="p-3 font-mono font-bold text-blue-700">{item.roomNumber}</td>
                                                    <td className="p-3">
                                                        <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded-md text-[11px] font-semibold">
                                                            {item.roomType}
                                                        </span>
                                                    </td>
                                                    <td className="p-3">Floor {item.floor?.floorNumber}</td>
                                                    <td className="p-3">{item.hostel?.name} • {item.block?.name}</td>
                                                    <td className="p-3 font-semibold">{item.capacity}</td>
                                                    <td className="p-3 font-bold text-gray-900">{item.bedCount || 0}</td>
                                                    <td className="p-3">
                                                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                                            (item.occupiedBeds || 0) > 0 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
                                                        }`}>
                                                            {item.occupiedBeds || 0}
                                                        </span>
                                                    </td>
                                                    <td className="p-3"><AdminStatusBadge status={item.status} /></td>
                                                </>
                                            )}

                                            {activeTab === 'beds' && (
                                                <>
                                                    <td className="p-3 font-mono font-bold text-blue-700">Bed {item.bedNumber}</td>
                                                    <td className="p-3 font-semibold text-gray-900">Room {item.room?.roomNumber}</td>
                                                    <td className="p-3">Floor {item.floor?.floorNumber} • {item.block?.name}</td>
                                                    <td className="p-3">{item.hostel?.name}</td>
                                                    <td className="p-3"><AdminStatusBadge status={item.status} /></td>
                                                    <td className="p-3">
                                                        {item.occupiedBy ? (
                                                            <div className="flex items-center gap-1.5 text-xs text-blue-900 font-semibold">
                                                                <FaUserGraduate size={11} className="text-primary" />
                                                                <span>{item.occupiedBy.name} ({item.occupiedBy.enrollmentNo})</span>
                                                            </div>
                                                        ) : (
                                                            <span className="text-gray-400">—</span>
                                                        )}
                                                    </td>
                                                </>
                                            )}

                                            <td className="p-3 text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenEdit(item)}
                                                        className="p-1.5 text-gray-500 hover:text-primary hover:bg-gray-100 rounded-lg transition cursor-pointer"
                                                        title="Edit"
                                                    >
                                                        <FaEdit size={12} />
                                                    </button>
                                                    {(activeTab === 'rooms' || activeTab === 'beds') && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleToggleStatus(item)}
                                                            className={`p-1.5 rounded-lg transition cursor-pointer ${
                                                                item.status === 'Inactive'
                                                                    ? 'text-amber-600 hover:bg-amber-50'
                                                                    : 'text-gray-400 hover:text-amber-600 hover:bg-gray-100'
                                                            }`}
                                                            title={item.status === 'Inactive' ? 'Activate' : 'Deactivate'}
                                                        >
                                                            <FaBan size={12} />
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenSingleDelete(item)}
                                                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                                                        title="Delete"
                                                    >
                                                        <FaTrash size={12} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* ── UNIFIED MODAL: Create Hostel ── */}
            {createHostelModalOpen && (
                <CreateHostelModal
                    onClose={() => setCreateHostelModalOpen(false)}
                    onSuccess={() => { setCreateHostelModalOpen(false); loadAll(); }}
                    getAuthConfig={getAuthConfig}
                />
            )}

            {/* ── UNIFIED MODAL: Add Block ── */}
            {addBlockModalOpen && (
                <AddBlockModal
                    hostels={hostels}
                    onClose={() => setAddBlockModalOpen(false)}
                    onSuccess={() => { setAddBlockModalOpen(false); loadAll(); }}
                    getAuthConfig={getAuthConfig}
                />
            )}

            {/* ── UNIFIED MODAL: Add Floors (1 or multiple) ── */}
            {addFloorsModalOpen && (
                <AddFloorsModal
                    hostels={hostels}
                    blocks={blocks}
                    onClose={() => setAddFloorsModalOpen(false)}
                    onSuccess={() => { setAddFloorsModalOpen(false); loadAll(); }}
                    getAuthConfig={getAuthConfig}
                />
            )}

            {/* ── UNIFIED MODAL: Add Rooms (1 or multiple) ── */}
            {addRoomsModalOpen && (
                <AddRoomsModal
                    hostels={hostels}
                    blocks={blocks}
                    floors={floors}
                    onClose={() => setAddRoomsModalOpen(false)}
                    onSuccess={() => { setAddRoomsModalOpen(false); loadAll(); }}
                    getAuthConfig={getAuthConfig}
                />
            )}

            {/* ── UNIFIED MODAL: Add Beds (1 room/bed or multiple) ── */}
            {addBedsModalOpen && (
                <AddBedsModal
                    rooms={rooms}
                    preSelectedRoomIds={activeTab === 'rooms' ? Array.from(selectedIds) : []}
                    onClose={() => setAddBedsModalOpen(false)}
                    onSuccess={() => { setAddBedsModalOpen(false); loadAll(); }}
                    getAuthConfig={getAuthConfig}
                />
            )}

            {/* ── Edit Row Modal ── */}
            {editModalOpen && editingItem && (
                <EditRecordModal
                    tab={activeTab}
                    item={editingItem}
                    hostels={hostels}
                    blocks={blocks}
                    floors={floors}
                    rooms={rooms}
                    saving={savingEdit}
                    onClose={() => { setEditModalOpen(false); setEditingItem(null); }}
                    onSubmit={handleSaveEdit}
                />
            )}

            {/* ── Bulk Edit Modal ── */}
            {bulkEditModalOpen && (
                <BulkEditModal
                    tab={activeTab}
                    selectedCount={selectedIds.size}
                    selectedIds={Array.from(selectedIds)}
                    onClose={() => setBulkEditModalOpen(false)}
                    onSuccess={() => { setBulkEditModalOpen(false); loadAll(); }}
                    getAuthConfig={getAuthConfig}
                />
            )}

            {/* ── Bulk Delete Modal ── */}
            {bulkDeleteModalOpen && (
                <BulkDeleteModal
                    tab={activeTab}
                    selectedCount={selectedIds.size}
                    depCheck={bulkDepCheck}
                    loading={bulkDepLoading}
                    deleting={bulkDeleting}
                    onClose={() => setBulkDeleteModalOpen(false)}
                    onConfirm={handleConfirmBulkDelete}
                    onNavigateAllocations={() => { setBulkDeleteModalOpen(false); navigate('/staff/hostel-allocation'); }}
                />
            )}

            {/* ── Single Delete Modal ── */}
            {singleDeleteModalOpen && (
                <SingleDeleteModal
                    tab={activeTab}
                    item={itemToDelete}
                    depCheck={singleDepCheck}
                    loading={singleDepLoading}
                    deleting={singleDeleting}
                    onClose={() => { setSingleDeleteModalOpen(false); setItemToDelete(null); }}
                    onConfirm={handleConfirmSingleDelete}
                    onNavigateAllocations={() => { setSingleDeleteModalOpen(false); navigate('/staff/hostel-allocation'); }}
                />
            )}

            {/* ── Remove All Infrastructure Modal ── */}
            {removeAllModalOpen && (
                <RemoveAllModal
                    summary={removeAllSummary}
                    loading={removeAllLoading}
                    confirmText={removeAllConfirmText}
                    setConfirmText={setRemoveAllConfirmText}
                    executing={removeAllExecuting}
                    onClose={() => setRemoveAllModalOpen(false)}
                    onConfirm={handleConfirmRemoveAll}
                    onNavigateAllocations={() => { setRemoveAllModalOpen(false); navigate('/staff/hostel-allocation'); }}
                />
            )}

            {/* ── Hostel Bed Bulk Delete Modal ── */}
            {hostelBedModalOpen && (
                <HostelBedBulkDeleteModal
                    hostels={hostels}
                    selectedHostelId={selectedHostelForBeds}
                    onSelectHostel={handleOpenHostelBedsDelete}
                    summary={hostelBedSummary}
                    loading={hostelBedLoading}
                    confirmText={hostelBedConfirmText}
                    setConfirmText={setHostelBedConfirmText}
                    deleting={deletingHostelBeds}
                    onClose={() => setHostelBedModalOpen(false)}
                    onConfirm={handleConfirmHostelBedsDelete}
                    onNavigateAllocations={() => { setHostelBedModalOpen(false); navigate('/staff/hostel-allocation'); }}
                />
            )}
        </div>
    );
};

// ─────────────────────────────────────────────────────────────────────────────
// MODAL COMPONENTS: Clean, Professional, Light ERP Styling
// ─────────────────────────────────────────────────────────────────────────────

// Create Hostel Modal
const CreateHostelModal = ({ onClose, onSuccess, getAuthConfig }) => {
    const [form, setForm] = useState({
        name: '',
        code: '',
        gender: 'Boys Hostel',
        capacity: 240,
        locationArea: 'Main Campus',
        status: 'Active',
        description: ''
    });
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const config = getAuthConfig();
            await axios.post(`${API}/api/hostel-admin/hostels`, form, config);
            toast.success('Hostel created successfully');
            onSuccess();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create hostel');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="HOSTEL INFRASTRUCTURE"
            title="Create Hostel"
            subtitle="Register a new residential building facility."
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
                        disabled={submitting}
                        onClick={handleSubmit}
                        className="px-5 py-2 bg-primary hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
                    >
                        {submitting ? 'Creating...' : 'Create Hostel'}
                    </button>
                </>
            }
        >
            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Hostel Name *</label>
                        <input
                            type="text"
                            required
                            placeholder="e.g. Sardar Bhawan"
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:outline-none"
                        />
                    </div>
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Code *</label>
                        <input
                            type="text"
                            required
                            placeholder="e.g. SB"
                            value={form.code}
                            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl uppercase font-mono focus:ring-2 focus:ring-primary focus:outline-none"
                        />
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Gender *</label>
                        <select
                            value={form.gender}
                            onChange={(e) => setForm({ ...form, gender: e.target.value })}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                        >
                            <option value="Boys Hostel">Boys Hostel</option>
                            <option value="Girls Hostel">Girls Hostel</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Capacity (beds) *</label>
                        <input
                            type="number"
                            required
                            min="1"
                            value={form.capacity}
                            onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl font-mono focus:ring-2 focus:ring-primary focus:outline-none"
                        />
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Location Area</label>
                        <input
                            type="text"
                            placeholder="Main Campus"
                            value={form.locationArea}
                            onChange={(e) => setForm({ ...form, locationArea: e.target.value })}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:outline-none"
                        />
                    </div>
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Status</label>
                        <select
                            value={form.status}
                            onChange={(e) => setForm({ ...form, status: e.target.value })}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                        >
                            <option value="Active">Active</option>
                            <option value="Inactive">Inactive</option>
                        </select>
                    </div>
                </div>
                <div>
                    <label className="block text-gray-700 font-bold mb-1">Description</label>
                    <textarea
                        rows="2"
                        placeholder="Optional description..."
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        className="w-full px-3 py-1.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:outline-none"
                    />
                </div>
            </form>
        </AdminModal>
    );
};

// Add Block Modal
const AddBlockModal = ({ hostels, onClose, onSuccess, getAuthConfig }) => {
    const [form, setForm] = useState({
        hostel: hostels[0]?._id || '',
        name: '',
        code: '',
        status: 'Active',
        description: ''
    });
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.hostel || !form.name) {
            toast.error('Hostel and Block Name are required');
            return;
        }
        setSubmitting(true);
        try {
            const config = getAuthConfig();
            await axios.post(`${API}/api/hostel-admin/blocks`, form, config);
            toast.success('Block created successfully');
            onSuccess();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create block');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="HOSTEL INFRASTRUCTURE"
            title="Add Block"
            subtitle="Create a residential wing or block within a hostel."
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
                        disabled={submitting}
                        onClick={handleSubmit}
                        className="px-5 py-2 bg-primary hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
                    >
                        {submitting ? 'Creating...' : 'Create Block'}
                    </button>
                </>
            }
        >
            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                <div>
                    <label className="block text-gray-700 font-bold mb-1">Hostel *</label>
                    <select
                        required
                        value={form.hostel}
                        onChange={(e) => setForm({ ...form, hostel: e.target.value })}
                        className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                    >
                        <option value="">Select Hostel</option>
                        {hostels.map(h => <option key={h._id} value={h._id}>{h.name} ({h.code})</option>)}
                    </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Block Name *</label>
                        <input
                            type="text"
                            required
                            placeholder="e.g. Block A"
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:outline-none"
                        />
                    </div>
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Code</label>
                        <input
                            type="text"
                            placeholder="e.g. A"
                            value={form.code}
                            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl uppercase font-mono focus:ring-2 focus:ring-primary focus:outline-none"
                        />
                    </div>
                </div>
                <div>
                    <label className="block text-gray-700 font-bold mb-1">Status</label>
                    <select
                        value={form.status}
                        onChange={(e) => setForm({ ...form, status: e.target.value })}
                        className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                    >
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                    </select>
                </div>
            </form>
        </AdminModal>
    );
};

// Unified Add Floors Modal (Supports 1 or multiple floors)
const AddFloorsModal = ({ hostels, blocks, onClose, onSuccess, getAuthConfig }) => {
    const [hostel, setHostel] = useState(hostels[0]?._id || '');
    const [block, setBlock] = useState('');
    const [startFloor, setStartFloor] = useState(1);
    const [count, setCount] = useState(1);
    const [namingPrefix, setNamingPrefix] = useState('Floor');
    const [submitting, setSubmitting] = useState(false);

    const availableBlocks = useMemo(() => {
        return blocks.filter(b => !hostel || String(b.hostel?._id || b.hostel) === String(hostel));
    }, [blocks, hostel]);

    useEffect(() => {
        if (availableBlocks.length > 0 && (!block || !availableBlocks.some(b => b._id === block))) {
            setBlock(availableBlocks[0]._id);
        }
    }, [availableBlocks, block]);

    const numCount = Math.max(1, parseInt(count, 10) || 1);
    const sFloor = parseInt(startFloor, 10) || 1;

    const previewFloors = useMemo(() => {
        const list = [];
        const c = Math.min(numCount, 50);
        for (let i = 0; i < c; i++) {
            const num = sFloor + i;
            list.push(namingPrefix ? `${namingPrefix} ${num}` : `Floor ${num}`);
        }
        return list;
    }, [sFloor, numCount, namingPrefix]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!hostel || !block) {
            toast.error('Hostel and Block are required');
            return;
        }
        setSubmitting(true);
        try {
            const config = getAuthConfig();
            const res = await axios.post(`${API}/api/hostel-admin/floors/bulk`, {
                hostel,
                block,
                startFloor: Number(sFloor),
                count: Number(numCount),
                namingPrefix
            }, config);
            toast.success(res.data?.message || (numCount === 1 ? 'Floor created successfully' : `${numCount} floors created`));
            onSuccess();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to add floor(s)');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="HOSTEL INFRASTRUCTURE"
            title="Add Floors"
            subtitle="Create a single floor or multiple contiguous floors for a block."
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
                        disabled={submitting || !block}
                        onClick={handleSubmit}
                        className="px-5 py-2 bg-primary hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
                    >
                        {submitting
                            ? 'Creating...'
                            : numCount === 1
                            ? 'Create Floor'
                            : `Create ${numCount} Floors`}
                    </button>
                </>
            }
        >
            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Hostel *</label>
                        <select
                            value={hostel}
                            onChange={(e) => setHostel(e.target.value)}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                            required
                        >
                            {hostels.map(h => (
                                <option key={h._id} value={h._id}>{h.name} ({h.code})</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Block *</label>
                        <select
                            value={block}
                            onChange={(e) => setBlock(e.target.value)}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                            required
                        >
                            {availableBlocks.length === 0 && <option value="">No blocks found</option>}
                            {availableBlocks.map(b => (
                                <option key={b._id} value={b._id}>{b.name}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Starting Floor No. *</label>
                        <input
                            type="number"
                            value={startFloor}
                            onChange={(e) => setStartFloor(e.target.value)}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl font-mono focus:outline-none"
                            min="0"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Number of Floors *</label>
                        <input
                            type="number"
                            value={count}
                            onChange={(e) => setCount(e.target.value)}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl font-mono focus:outline-none"
                            min="1"
                            max="50"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Naming Prefix</label>
                        <input
                            type="text"
                            value={namingPrefix}
                            onChange={(e) => setNamingPrefix(e.target.value)}
                            placeholder="Floor"
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl focus:outline-none"
                        />
                    </div>
                </div>

                {/* Summary / Preview Box */}
                <div className="bg-gray-50 border border-gray-200/90 rounded-xl p-3 space-y-1.5">
                    <span className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block">
                        Summary: {numCount === 1 ? '1 Floor' : `${numCount} Floors`}
                    </span>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                        {previewFloors.map((fl, idx) => (
                            <span key={idx} className="px-2 py-0.5 bg-white border border-gray-200 rounded-md text-[11px] font-semibold text-gray-700">
                                {fl}
                            </span>
                        ))}
                    </div>
                </div>
            </form>
        </AdminModal>
    );
};

// Unified Add Rooms Modal (Supports 1 or multiple rooms)
const AddRoomsModal = ({ hostels, blocks, floors, onClose, onSuccess, getAuthConfig }) => {
    const [hostel, setHostel] = useState(hostels[0]?._id || '');
    const [block, setBlock] = useState('');
    const [floor, setFloor] = useState('');
    const [startNumber, setStartNumber] = useState(101);
    const [count, setCount] = useState(1);
    const [prefix, setPrefix] = useState('');
    const [roomType, setRoomType] = useState('Shared');
    const [capacity, setCapacity] = useState(2);
    const [createBeds, setCreateBeds] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const availableBlocks = useMemo(() => {
        return blocks.filter(b => !hostel || String(b.hostel?._id || b.hostel) === String(hostel));
    }, [blocks, hostel]);

    useEffect(() => {
        if (availableBlocks.length > 0 && (!block || !availableBlocks.some(b => b._id === block))) {
            setBlock(availableBlocks[0]._id);
        }
    }, [availableBlocks, block]);

    const availableFloors = useMemo(() => {
        return floors.filter(f => !block || String(f.block?._id || f.block) === String(block));
    }, [floors, block]);

    useEffect(() => {
        if (availableFloors.length > 0 && (!floor || !availableFloors.some(f => f._id === floor))) {
            setFloor(availableFloors[0]._id);
        }
    }, [availableFloors, floor]);

    const numCount = Math.max(1, parseInt(count, 10) || 1);
    const sNum = parseInt(startNumber, 10) || 101;
    const pfx = prefix ? prefix.trim().toUpperCase() : '';

    const previewRooms = useMemo(() => {
        const list = [];
        const c = Math.min(numCount, 100);
        for (let i = 0; i < c; i++) {
            list.push(pfx ? `${pfx}${sNum + i}` : String(sNum + i));
        }
        return list;
    }, [sNum, numCount, pfx]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!hostel || !block || !floor) {
            toast.error('Hostel, Block, and Floor are required');
            return;
        }
        setSubmitting(true);
        try {
            const config = getAuthConfig();
            const res = await axios.post(`${API}/api/hostel-admin/rooms/bulk`, {
                hostel,
                block,
                floor,
                startNumber: Number(sNum),
                count: Number(numCount),
                prefix: pfx,
                roomType,
                capacity: Number(capacity),
                createBeds
            }, config);
            toast.success(res.data?.message || (numCount === 1 ? 'Room created successfully' : `${numCount} rooms created`));
            onSuccess();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to add room(s)');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="HOSTEL INFRASTRUCTURE"
            title="Add Rooms"
            subtitle="Create a single room or multiple rooms with optional bed provisioning."
            size="lg"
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
                        disabled={submitting || !floor}
                        onClick={handleSubmit}
                        className="px-5 py-2 bg-primary hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
                    >
                        {submitting
                            ? 'Creating...'
                            : numCount === 1
                            ? 'Create Room'
                            : `Create ${numCount} Rooms`}
                    </button>
                </>
            }
        >
            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                {/* Location Selection */}
                <div className="grid grid-cols-3 gap-2.5">
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Hostel *</label>
                        <select
                            value={hostel}
                            onChange={(e) => setHostel(e.target.value)}
                            className="w-full px-2.5 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                            required
                        >
                            {hostels.map(h => <option key={h._id} value={h._id}>{h.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Block *</label>
                        <select
                            value={block}
                            onChange={(e) => setBlock(e.target.value)}
                            className="w-full px-2.5 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                            required
                        >
                            {availableBlocks.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Floor *</label>
                        <select
                            value={floor}
                            onChange={(e) => setFloor(e.target.value)}
                            className="w-full px-2.5 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                            required
                        >
                            {availableFloors.map(f => (
                                <option key={f._id} value={f._id}>Floor {f.floorNumber} ({f.floorName})</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Sequence Settings */}
                <div className="grid grid-cols-3 gap-3">
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Start Room No. *</label>
                        <input
                            type="number"
                            value={startNumber}
                            onChange={(e) => setStartNumber(e.target.value)}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl font-mono focus:outline-none"
                            min="1"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Number of Rooms *</label>
                        <input
                            type="number"
                            value={count}
                            onChange={(e) => setCount(e.target.value)}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl font-mono focus:outline-none"
                            min="1"
                            max="100"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Prefix (Optional)</label>
                        <input
                            type="text"
                            value={prefix}
                            onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                            placeholder="e.g. R-"
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl uppercase font-mono focus:outline-none"
                        />
                    </div>
                </div>

                {/* Room Specs */}
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Room Type</label>
                        <select
                            value={roomType}
                            onChange={(e) => setRoomType(e.target.value)}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                        >
                            {ROOM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Capacity (Beds per Room) *</label>
                        <input
                            type="number"
                            value={capacity}
                            onChange={(e) => setCapacity(e.target.value)}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl font-mono focus:outline-none"
                            min="1"
                            max="12"
                            required
                        />
                    </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                    <input
                        type="checkbox"
                        id="createBedsCheckbox"
                        checked={createBeds}
                        onChange={(e) => setCreateBeds(e.target.checked)}
                        className="rounded text-primary focus:ring-primary cursor-pointer"
                    />
                    <label htmlFor="createBedsCheckbox" className="text-gray-700 font-semibold cursor-pointer">
                        Auto-generate {capacity} bed(s) per room (Total: {numCount * capacity} beds)
                    </label>
                </div>

                {/* Summary / Preview */}
                <div className="bg-gray-50 border border-gray-200/90 rounded-xl p-3 space-y-1.5">
                    <span className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block">
                        Summary: {numCount === 1 ? `1 Room (${previewRooms[0]})` : `${numCount} Rooms (${previewRooms[0]} to ${previewRooms[previewRooms.length - 1]})`}
                    </span>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                        {previewRooms.map((rNum, idx) => (
                            <span key={idx} className="px-2 py-0.5 bg-white border border-gray-200 rounded-md text-[11px] font-mono font-bold text-blue-700">
                                {rNum}
                            </span>
                        ))}
                    </div>
                </div>
            </form>
        </AdminModal>
    );
};

// Unified Add Beds Modal (Supports 1 room/bed or multiple)
const AddBedsModal = ({ rooms, preSelectedRoomIds, onClose, onSuccess, getAuthConfig }) => {
    const [selectedRoomIds, setSelectedRoomIds] = useState(() => {
        if (preSelectedRoomIds.length > 0) return preSelectedRoomIds;
        return rooms[0]?._id ? [rooms[0]._id] : [];
    });
    const [bedsPerRoom, setBedsPerRoom] = useState(1);
    const [submitting, setSubmitting] = useState(false);

    const handleToggleRoom = (id) => {
        setSelectedRoomIds(prev => {
            if (prev.includes(id)) return prev.filter(x => x !== id);
            return [...prev, id];
        });
    };

    const handleSelectAllRooms = () => {
        if (selectedRoomIds.length === rooms.length) {
            setSelectedRoomIds([]);
        } else {
            setSelectedRoomIds(rooms.map(r => r._id));
        }
    };

    const countPerRoom = Math.max(1, parseInt(bedsPerRoom, 10) || 1);
    const isSingle = selectedRoomIds.length === 1 && countPerRoom === 1;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (selectedRoomIds.length === 0) {
            toast.error('Select at least one room');
            return;
        }
        setSubmitting(true);
        try {
            const config = getAuthConfig();
            const res = await axios.post(`${API}/api/hostel-admin/beds/bulk`, {
                roomIds: selectedRoomIds,
                bedsPerRoom: Number(countPerRoom)
            }, config);
            toast.success(res.data?.message || (isSingle ? 'Bed created successfully' : 'Beds provisioned successfully'));
            onSuccess();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to add bed(s)');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="HOSTEL INFRASTRUCTURE"
            title="Add Beds"
            subtitle="Provision one bed or multiple beds within room capacity."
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
                        disabled={submitting || selectedRoomIds.length === 0}
                        onClick={handleSubmit}
                        className="px-5 py-2 bg-primary hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
                    >
                        {submitting
                            ? 'Adding...'
                            : isSingle
                            ? 'Create Bed'
                            : `Add ${selectedRoomIds.length * countPerRoom} Bed(s)`}
                    </button>
                </>
            }
        >
            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                <div>
                    <label className="block text-gray-700 font-bold mb-1">Beds to Add per Room *</label>
                    <input
                        type="number"
                        min="1"
                        max="8"
                        value={bedsPerRoom}
                        onChange={(e) => setBedsPerRoom(e.target.value)}
                        className="w-full px-3 py-1.5 border border-gray-300 rounded-xl font-mono focus:outline-none"
                        required
                    />
                </div>

                <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                        <label className="text-gray-700 font-bold">
                            Target Rooms ({selectedRoomIds.length} of {rooms.length} selected):
                        </label>
                        <button
                            type="button"
                            onClick={handleSelectAllRooms}
                            className="text-primary hover:underline font-semibold"
                        >
                            {selectedRoomIds.length === rooms.length ? 'Deselect All' : 'Select All'}
                        </button>
                    </div>

                    <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-xl p-2 divide-y divide-gray-100 bg-white">
                        {rooms.map(r => {
                            const isChecked = selectedRoomIds.includes(r._id);
                            return (
                                <label key={r._id} className="flex items-center justify-between py-1.5 px-2 hover:bg-gray-50 rounded-lg cursor-pointer">
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={() => handleToggleRoom(r._id)}
                                            className="rounded text-primary focus:ring-primary cursor-pointer"
                                        />
                                        <span className="font-mono font-bold text-gray-900">Room {r.roomNumber}</span>
                                        <span className="text-[11px] text-gray-500">
                                            ({r.hostel?.name} • Floor {r.floor?.floorNumber})
                                        </span>
                                    </div>
                                    <span className="text-[10px] text-gray-500 font-semibold">
                                        {r.bedCount || 0}/{r.capacity} beds
                                    </span>
                                </label>
                            );
                        })}
                    </div>
                </div>
            </form>
        </AdminModal>
    );
};

// Edit Record Modal
const EditRecordModal = ({ tab, item, hostels, blocks, floors, rooms, saving, onClose, onSubmit }) => {
    const [form, setForm] = useState(() => ({
        ...item,
        hostel: item.hostel?._id || item.hostel || '',
        block: item.block?._id || item.block || '',
        floor: item.floor?._id || item.floor || '',
        room: item.room?._id || item.room || ''
    }));

    const setField = (k, v) => setForm(prev => ({ ...prev, [k]: v }));

    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="HOSTEL INFRASTRUCTURE"
            title={`Edit ${tab.slice(0, -1)}`}
            subtitle={`Update existing ${tab.slice(0, -1)} parameters.`}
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
                        disabled={saving}
                        onClick={() => onSubmit(form)}
                        className="px-5 py-2 bg-primary hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
                    >
                        {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                </>
            }
        >
            <form onSubmit={(e) => { e.preventDefault(); onSubmit(form); }} className="space-y-3.5 text-xs">
                {tab === 'hostels' && (
                    <>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-gray-700 font-bold mb-1">Hostel Name</label>
                                <input
                                    type="text"
                                    value={form.name || ''}
                                    onChange={(e) => setField('name', e.target.value)}
                                    className="w-full px-3 py-1.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-gray-700 font-bold mb-1">Code</label>
                                <input
                                    type="text"
                                    value={form.code || ''}
                                    onChange={(e) => setField('code', e.target.value.toUpperCase())}
                                    className="w-full px-3 py-1.5 border border-gray-300 rounded-xl uppercase font-mono focus:ring-2 focus:ring-primary focus:outline-none"
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-gray-700 font-bold mb-1">Capacity (beds)</label>
                                <input
                                    type="number"
                                    min="1"
                                    value={form.capacity || ''}
                                    onChange={(e) => setField('capacity', e.target.value)}
                                    className="w-full px-3 py-1.5 border border-gray-300 rounded-xl font-mono focus:ring-2 focus:ring-primary focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-gray-700 font-bold mb-1">Status</label>
                                <select
                                    value={form.status || 'Active'}
                                    onChange={(e) => setField('status', e.target.value)}
                                    className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                                >
                                    <option value="Active">Active</option>
                                    <option value="Inactive">Inactive</option>
                                </select>
                            </div>
                        </div>
                    </>
                )}

                {tab === 'blocks' && (
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-gray-700 font-bold mb-1">Block Name</label>
                            <input
                                type="text"
                                value={form.name || ''}
                                onChange={(e) => setField('name', e.target.value)}
                                className="w-full px-3 py-1.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-gray-700 font-bold mb-1">Status</label>
                            <select
                                value={form.status || 'Active'}
                                onChange={(e) => setField('status', e.target.value)}
                                className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                            >
                                <option value="Active">Active</option>
                                <option value="Inactive">Inactive</option>
                            </select>
                        </div>
                    </div>
                )}

                {tab === 'floors' && (
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-gray-700 font-bold mb-1">Floor Name</label>
                            <input
                                type="text"
                                value={form.floorName || ''}
                                onChange={(e) => setField('floorName', e.target.value)}
                                className="w-full px-3 py-1.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-gray-700 font-bold mb-1">Status</label>
                            <select
                                value={form.status || 'Active'}
                                onChange={(e) => setField('status', e.target.value)}
                                className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                            >
                                <option value="Active">Active</option>
                                <option value="Inactive">Inactive</option>
                            </select>
                        </div>
                    </div>
                )}

                {tab === 'rooms' && (
                    <>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-gray-700 font-bold mb-1">Room Number</label>
                                <input
                                    type="text"
                                    value={form.roomNumber || ''}
                                    onChange={(e) => setField('roomNumber', e.target.value.toUpperCase())}
                                    className="w-full px-3 py-1.5 border border-gray-300 rounded-xl font-mono focus:ring-2 focus:ring-primary focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-gray-700 font-bold mb-1">Capacity</label>
                                <input
                                    type="number"
                                    min="1"
                                    max="12"
                                    value={form.capacity || ''}
                                    onChange={(e) => setField('capacity', e.target.value)}
                                    className="w-full px-3 py-1.5 border border-gray-300 rounded-xl font-mono focus:ring-2 focus:ring-primary focus:outline-none"
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-gray-700 font-bold mb-1">Room Type</label>
                                <select
                                    value={form.roomType || 'Shared'}
                                    onChange={(e) => setField('roomType', e.target.value)}
                                    className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                                >
                                    {ROOM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-gray-700 font-bold mb-1">Status</label>
                                <select
                                    value={form.status || 'Active'}
                                    onChange={(e) => setField('status', e.target.value)}
                                    className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                                >
                                    {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                        </div>
                    </>
                )}

                {tab === 'beds' && (
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-gray-700 font-bold mb-1">Bed Number</label>
                            <input
                                type="text"
                                value={form.bedNumber || ''}
                                onChange={(e) => setField('bedNumber', e.target.value)}
                                className="w-full px-3 py-1.5 border border-gray-300 rounded-xl font-mono focus:ring-2 focus:ring-primary focus:outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-gray-700 font-bold mb-1">Status</label>
                            <select
                                value={form.status || 'Available'}
                                onChange={(e) => setField('status', e.target.value)}
                                className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                            >
                                <option value="Available">Available</option>
                                <option value="Maintenance">Maintenance</option>
                                <option value="Inactive">Inactive</option>
                            </select>
                        </div>
                    </div>
                )}
            </form>
        </AdminModal>
    );
};

// Bulk Edit Modal
const BulkEditModal = ({ tab, selectedCount, selectedIds, onClose, onSuccess, getAuthConfig }) => {
    const [roomType, setRoomType] = useState('');
    const [status, setStatus] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const payload = { ids: selectedIds };
        if (roomType) payload.roomType = roomType;
        if (status) payload.status = status;

        if (!roomType && !status) {
            toast.warn('Select at least one attribute to modify');
            return;
        }

        setSubmitting(true);
        try {
            const config = getAuthConfig();
            const endpoint = tab === 'rooms' ? '/api/hostel-admin/rooms/bulk-update' : '/api/hostel-admin/beds/bulk-update';
            const res = await axios.patch(`${API}${endpoint}`, payload, config);
            toast.success(res.data?.message || 'Updated successfully');
            onSuccess();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Bulk edit failed');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="BULK OPERATIONS"
            title={`Bulk Edit ${selectedCount} ${tab}`}
            subtitle="Apply attribute updates simultaneously to all selected records."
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
                        disabled={submitting}
                        onClick={handleSubmit}
                        className="px-5 py-2 bg-primary hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
                    >
                        {submitting ? 'Applying...' : 'Apply Changes'}
                    </button>
                </>
            }
        >
            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                {tab === 'rooms' && (
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Room Type</label>
                        <select
                            value={roomType}
                            onChange={(e) => setRoomType(e.target.value)}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                        >
                            <option value="">-- Leave Unchanged --</option>
                            {ROOM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                    </div>
                )}

                <div>
                    <label className="block text-gray-700 font-bold mb-1">Status</label>
                    <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                    >
                        <option value="">-- Leave Unchanged --</option>
                        {tab === 'rooms' ? (
                            STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)
                        ) : (
                            <>
                                <option value="Available">Available</option>
                                <option value="Maintenance">Maintenance</option>
                                <option value="Inactive">Inactive</option>
                            </>
                        )}
                    </select>
                </div>
            </form>
        </AdminModal>
    );
};

// Bulk Delete Modal
const BulkDeleteModal = ({ tab, selectedCount, depCheck, loading, deleting, onClose, onConfirm, onNavigateAllocations }) => {
    const hasActiveAlloc = (depCheck?.activeAllocations || 0) > 0;

    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="DANGER ZONE"
            title={`Remove ${selectedCount} Selected ${tab}?`}
            subtitle="Dependency checking ensures records with active student residency remain protected."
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
                        disabled={loading || hasActiveAlloc || deleting}
                        onClick={onConfirm}
                        className="px-5 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
                    >
                        {deleting ? 'Removing...' : `Permanently Delete ${selectedCount} ${tab}`}
                    </button>
                </>
            }
        >
            <div className="space-y-3.5 text-xs">
                {loading ? (
                    <div className="py-8 text-center text-gray-400">
                        <div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        <p className="font-semibold">Verifying residency dependencies across database...</p>
                    </div>
                ) : hasActiveAlloc ? (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-red-800 space-y-2">
                        <div className="flex items-center gap-2 font-bold text-red-900">
                            <FaExclamationCircle className="text-red-600" />
                            <span>Deletion Blocked by Active Student Allocations</span>
                        </div>
                        <p className="text-[11px] leading-relaxed">
                            Cannot remove the selected {tab} because <strong>{depCheck?.activeAllocations}</strong> student allocation(s) are currently active in these units.
                        </p>
                        {depCheck?.conflicts && depCheck.conflicts.length > 0 && (
                            <div className="bg-white/80 rounded-lg p-2 border border-red-200 text-[11px] space-y-1">
                                <span className="font-bold text-red-900 block">Occupied Units:</span>
                                {depCheck.conflicts.map((c, idx) => (
                                    <div key={idx} className="flex items-center justify-between text-gray-700">
                                        <span>• Room {c.roomNumber}, Bed {c.bedNumber}</span>
                                        <span className="font-semibold">{c.studentName} ({c.enrollmentNo})</span>
                                    </div>
                                ))}
                            </div>
                        )}
                        <p className="text-[11px] text-gray-600">
                            Please release or reassign these active allocations before deleting the infrastructure.
                        </p>
                        <button
                            type="button"
                            onClick={onNavigateAllocations}
                            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 bg-primary hover:bg-blue-700 text-white rounded-lg font-bold text-xs transition cursor-pointer"
                        >
                            <FaUserGraduate size={11} /> <span>Manage & Release Allocations</span> <FaArrowRight size={10} />
                        </button>
                    </div>
                ) : (
                    <div className="space-y-3">
                        <p className="text-gray-700">
                            Are you sure you want to permanently remove <strong>{selectedCount}</strong> {tab}?
                        </p>
                        {depCheck?.childCounts && (
                            <div className="bg-gray-50 border border-gray-200/90 rounded-xl p-3 text-[11px] text-gray-700 space-y-1.5">
                                <span className="font-bold uppercase text-[10px] text-gray-500 tracking-wider block">Scope of Cascading Removal:</span>
                                {depCheck.childCounts.rooms > 0 && <div>• <strong>{depCheck.childCounts.rooms}</strong> dependent room(s)</div>}
                                {depCheck.childCounts.beds > 0 && <div>• <strong>{depCheck.childCounts.beds}</strong> dependent bed(s)</div>}
                                <p className="text-gray-500 italic mt-1">Zero active student allocations detected. It is safe to proceed.</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </AdminModal>
    );
};

// Single Delete Modal
const SingleDeleteModal = ({ tab, item, depCheck, loading, deleting, onClose, onConfirm, onNavigateAllocations }) => {
    if (!item) return null;
    const entityName = tab.slice(0, -1);
    const label = item.name || item.floorName || (item.roomNumber ? `Room ${item.roomNumber}` : item.bedNumber ? `Bed ${item.bedNumber}` : entityName);
    const hasActiveAlloc = (depCheck?.activeAllocations || 0) > 0 || (tab === 'beds' && (item.status === 'Occupied' || item.occupiedBy));

    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="DANGER ZONE"
            title={`Remove ${label}?`}
            subtitle={`Confirm permanent removal of this ${entityName}.`}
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
                        disabled={loading || hasActiveAlloc || deleting}
                        onClick={onConfirm}
                        className="px-5 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
                    >
                        {deleting ? 'Removing...' : `Remove ${entityName}`}
                    </button>
                </>
            }
        >
            <div className="space-y-3 text-xs">
                {loading ? (
                    <div className="py-6 text-center text-gray-400">
                        <div className="w-5 h-5 border-2 border-red-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        <p className="font-semibold">Checking dependency integrity...</p>
                    </div>
                ) : hasActiveAlloc ? (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-red-800 space-y-2">
                        <div className="flex items-center gap-1.5 font-bold text-red-900">
                            <FaExclamationCircle className="text-red-600" />
                            <span>Active Allocation Detected</span>
                        </div>
                        <p className="text-[11px] leading-relaxed">
                            This {entityName} cannot be removed because it is linked to active student allocations.
                        </p>
                        <button
                            type="button"
                            onClick={onNavigateAllocations}
                            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-blue-700 text-white rounded-lg font-bold text-xs transition cursor-pointer"
                        >
                            <FaUserGraduate size={11} /> <span>Manage Allocations</span> <FaArrowRight size={10} />
                        </button>
                    </div>
                ) : (
                    <div className="space-y-2">
                        <p className="text-gray-700">
                            Are you sure you want to permanently delete <strong className="text-gray-900">{label}</strong>?
                        </p>
                        {depCheck && (
                            <div className="bg-gray-50 border border-gray-200/90 rounded-xl p-2.5 text-[11px] text-gray-600 space-y-1">
                                <span className="font-bold text-gray-700 block uppercase text-[10px]">Cascading Scope:</span>
                                {depCheck.blocks > 0 && <div>• {depCheck.blocks} block(s)</div>}
                                {depCheck.floors > 0 && <div>• {depCheck.floors} floor(s)</div>}
                                {depCheck.rooms > 0 && <div>• {depCheck.rooms} room(s)</div>}
                                {depCheck.beds > 0 && <div>• {depCheck.beds} bed(s)</div>}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </AdminModal>
    );
};

// Remove All Infrastructure Modal
const RemoveAllModal = ({ summary, loading, confirmText, setConfirmText, executing, onClose, onConfirm, onNavigateAllocations }) => {
    const hasActiveAlloc = (summary?.activeAllocations || 0) > 0;
    const isValid = confirmText.trim() === 'REMOVE ALL';

    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="IRREVERSIBLE ACTION"
            title="Remove All Hostel Infrastructure"
            subtitle="Permanently wipes all hostels, blocks, floors, rooms, and beds across the system."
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
                        disabled={loading || hasActiveAlloc || !isValid || executing}
                        onClick={onConfirm}
                        className="px-5 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
                    >
                        {executing ? 'Removing All...' : 'Remove All Infrastructure'}
                    </button>
                </>
            }
        >
            <div className="space-y-3.5 text-xs">
                {loading ? (
                    <div className="py-8 text-center text-gray-400">
                        <div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        <p className="font-semibold">Calculating live infrastructure breakdown...</p>
                    </div>
                ) : hasActiveAlloc ? (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-red-800 space-y-2.5">
                        <div className="flex items-center gap-2 font-bold text-red-900">
                            <FaExclamationCircle className="text-red-600" />
                            <span>Action Blocked by Active Student Allocations</span>
                        </div>
                        <p className="text-[11px] leading-relaxed">
                            System contains <strong>{summary?.activeAllocations}</strong> active student allocation(s). Total wipeout is prohibited until all student residencies are released.
                        </p>
                        <button
                            type="button"
                            onClick={onNavigateAllocations}
                            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 bg-primary hover:bg-blue-700 text-white rounded-lg font-bold text-xs transition cursor-pointer"
                        >
                            <FaUserGraduate size={11} /> <span>Manage & Release Allocations</span> <FaArrowRight size={10} />
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-3 gap-2 text-center">
                            <div className="bg-gray-50 border border-gray-200 rounded-xl p-2 font-bold">
                                <span className="text-[10px] text-gray-500 block font-semibold">Hostels</span>
                                <span className="text-sm text-gray-900">{summary?.hostels ?? 0}</span>
                            </div>
                            <div className="bg-gray-50 border border-gray-200 rounded-xl p-2 font-bold">
                                <span className="text-[10px] text-gray-500 block font-semibold">Rooms</span>
                                <span className="text-sm text-gray-900">{summary?.rooms ?? 0}</span>
                            </div>
                            <div className="bg-gray-50 border border-gray-200 rounded-xl p-2 font-bold">
                                <span className="text-[10px] text-gray-500 block font-semibold">Beds</span>
                                <span className="text-sm text-gray-900">{summary?.beds ?? 0}</span>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-gray-700 font-bold">
                                Type <span className="font-mono text-red-700">REMOVE ALL</span> to confirm:
                            </label>
                            <input
                                type="text"
                                value={confirmText}
                                onChange={(e) => setConfirmText(e.target.value)}
                                placeholder="REMOVE ALL"
                                className="w-full px-3 py-1.5 border border-gray-300 rounded-xl font-mono text-center focus:ring-2 focus:ring-red-500 focus:outline-none"
                            />
                        </div>
                    </>
                )}
            </div>
        </AdminModal>
    );
};

// Hostel Bed Bulk Delete Modal
const HostelBedBulkDeleteModal = ({ hostels, selectedHostelId, onSelectHostel, summary, loading, confirmText, setConfirmText, deleting, onClose, onConfirm, onNavigateAllocations }) => {
    const hasActiveAlloc = (summary?.occupiedBeds || 0) > 0 || (summary?.activeAllocations || 0) > 0;
    const isValid = confirmText.trim() === 'DELETE ALL BEDS';

    return (
        <AdminModal
            isOpen={true}
            onClose={onClose}
            category="BED MANAGEMENT"
            title={`Delete All Beds: ${summary?.hostelName || 'Hostel'}`}
            subtitle="Remove all bed records belonging to this hostel while preserving rooms and floors."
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
                        disabled={loading || hasActiveAlloc || !isValid || deleting}
                        onClick={onConfirm}
                        className="px-5 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
                    >
                        {deleting ? 'Deleting Beds...' : 'Delete All Beds'}
                    </button>
                </>
            }
        >
            <div className="space-y-3.5 text-xs">
                {hostels.length > 1 && (
                    <div>
                        <label className="block text-gray-700 font-bold mb-1">Select Hostel:</label>
                        <select
                            value={selectedHostelId || ''}
                            onChange={(e) => onSelectHostel(e.target.value)}
                            className="w-full px-3 py-1.5 border border-gray-300 rounded-xl bg-white focus:outline-none"
                        >
                            {hostels.map(h => (
                                <option key={h._id} value={h._id}>{h.name} ({h.code})</option>
                            ))}
                        </select>
                    </div>
                )}

                {loading ? (
                    <div className="py-8 text-center text-gray-400">
                        <div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        <p className="font-semibold">Calculating hostel bed allocations...</p>
                    </div>
                ) : hasActiveAlloc ? (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-red-800 space-y-2.5">
                        <div className="flex items-center gap-2 font-bold text-red-900">
                            <FaExclamationCircle className="text-red-600" />
                            <span>Occupied Beds Detected</span>
                        </div>
                        <p className="text-[11px] leading-relaxed">
                            Cannot delete beds because <strong>{summary?.occupiedBeds}</strong> bed(s) are occupied by students in {summary?.hostelName}.
                        </p>
                        <button
                            type="button"
                            onClick={onNavigateAllocations}
                            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 bg-primary hover:bg-blue-700 text-white rounded-lg font-bold text-xs transition cursor-pointer"
                        >
                            <FaUserGraduate size={11} /> <span>Manage Allocations</span> <FaArrowRight size={10} />
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-center">
                            <span className="text-[11px] text-gray-500 font-semibold block">Total Beds to Remove:</span>
                            <span className="text-lg font-bold text-gray-900">{summary?.totalBeds ?? 0} Beds</span>
                            <span className="text-[11px] text-gray-500 block mt-0.5">Across {summary?.roomsAffected ?? 0} rooms</span>
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-gray-700 font-bold">
                                Type <span className="font-mono text-red-700">DELETE ALL BEDS</span> to confirm:
                            </label>
                            <input
                                type="text"
                                value={confirmText}
                                onChange={(e) => setConfirmText(e.target.value)}
                                placeholder="DELETE ALL BEDS"
                                className="w-full px-3 py-1.5 border border-gray-300 rounded-xl font-mono text-center focus:ring-2 focus:ring-red-500 focus:outline-none"
                            />
                        </div>
                    </>
                )}
            </div>
        </AdminModal>
    );
};

export default HostelInfrastructure;