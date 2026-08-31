import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBuilding, FaLayerGroup, FaDoorOpen, FaSearch, FaPlus,
    FaEdit, FaTrash, FaCheckCircle, FaTimesCircle, FaExclamationTriangle,
    FaCalendarCheck, FaClock, FaUsers, FaTools, FaFilter, FaSync
} from 'react-icons/fa';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

const ROOM_TYPES = ['Classroom', 'Laboratory', 'Seminar Hall', 'Auditorium', 'Office', 'Other'];
const STATUS_OPTIONS = ['Active', 'Inactive', 'Maintenance'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SLOTS = [
    { number: 1, label: 'Slot 1 (07:30 - 08:30 / 09:30 - 10:25)' },
    { number: 2, label: 'Slot 2 (08:30 - 09:30 / 10:25 - 11:20)' },
    { number: 3, label: 'Slot 3 (09:45 - 10:45 / 11:30 - 12:25)' },
    { number: 4, label: 'Slot 4 (10:45 - 11:45 / 12:25 - 01:20)' },
    { number: 5, label: 'Slot 5 (12:00 - 01:00 / 02:00 - 02:55)' },
    { number: 6, label: 'Slot 6 (01:00 - 02:00 / 02:55 - 03:50)' },
];

const CampusFacilities = () => {
    const [activeTab, setActiveTab] = useState('buildings');
    const [overview, setOverview] = useState(null);
    const [loading, setLoading] = useState(true);

    // Data lists
    const [buildings, setBuildings] = useState([]);
    const [floors, setFloors] = useState([]);
    const [rooms, setRooms] = useState([]);

    // Filters
    const [buildingSearch, setBuildingSearch] = useState('');
    const [buildingFilter, setBuildingFilter] = useState('all');
    const [roomSearch, setRoomSearch] = useState('');
    const [roomTypeFilter, setRoomTypeFilter] = useState('all');
    const [roomBuildingFilter, setRoomBuildingFilter] = useState('all');
    const [roomStatusFilter, setRoomStatusFilter] = useState('all');

    // Modals
    const [showBuildingModal, setShowBuildingModal] = useState(false);
    const [editingBuilding, setEditingBuilding] = useState(null);
    const [buildingFormData, setBuildingFormData] = useState({
        name: '', code: '', numberOfFloors: 1, locationArea: 'Main Campus', status: 'Active', description: ''
    });

    const [showFloorModal, setShowFloorModal] = useState(false);
    const [editingFloor, setEditingFloor] = useState(null);
    const [floorFormData, setFloorFormData] = useState({
        building: '', floorNumber: 0, floorName: '', status: 'Active', description: ''
    });

    const [showRoomModal, setShowRoomModal] = useState(false);
    const [editingRoom, setEditingRoom] = useState(null);
    const [roomFormData, setRoomFormData] = useState({
        roomNumber: '', building: '', floor: '', roomType: 'Classroom', capacity: 72,
        status: 'Active', department: '', facilities: '', description: ''
    });

    // Inspector
    const [inspectRoomId, setInspectRoomId] = useState('');
    const [inspectDay, setInspectDay] = useState('Monday');
    const [inspectSlot, setInspectSlot] = useState('1');
    const [inspectDate, setInspectDate] = useState('');
    const [inspectStart, setInspectStart] = useState('09:30');
    const [inspectEnd, setInspectEnd] = useState('11:30');
    const [inspectResult, setInspectResult] = useState(null);
    const [inspecting, setInspecting] = useState(false);

    // Fetch Overview & Data
    const fetchOverview = async () => {
        try {
            const res = await axios.get(`${API}/facilities/overview`);
            setOverview(res.data);
        } catch (err) {
            console.error('Error loading facilities overview:', err);
        }
    };

    const fetchBuildings = async () => {
        try {
            const res = await axios.get(`${API}/facilities/buildings`);
            setBuildings(res.data);
        } catch (err) {
            toast.error('Failed to load buildings');
        }
    };

    const fetchFloors = async () => {
        try {
            const res = await axios.get(`${API}/facilities/floors`);
            setFloors(res.data);
        } catch (err) {
            toast.error('Failed to load floors');
        }
    };

    const fetchRooms = async () => {
        try {
            const res = await axios.get(`${API}/facilities/rooms`);
            setRooms(res.data);
        } catch (err) {
            toast.error('Failed to load rooms');
        }
    };

    const loadAll = async () => {
        setLoading(true);
        await Promise.all([fetchOverview(), fetchBuildings(), fetchFloors(), fetchRooms()]);
        setLoading(false);
    };

    useEffect(() => {
        loadAll();
    }, []);

    // ── Building Handlers ──
    const handleOpenBuildingModal = (b = null) => {
        if (b) {
            setEditingBuilding(b);
            setBuildingFormData({
                name: b.name,
                code: b.code,
                numberOfFloors: b.numberOfFloors || 1,
                locationArea: b.locationArea || 'Main Campus',
                status: b.status || 'Active',
                description: b.description || ''
            });
        } else {
            setEditingBuilding(null);
            setBuildingFormData({
                name: '', code: '', numberOfFloors: 1, locationArea: 'Main Campus', status: 'Active', description: ''
            });
        }
        setShowBuildingModal(true);
    };

    const handleSaveBuilding = async (e) => {
        e.preventDefault();
        try {
            if (editingBuilding) {
                await axios.put(`${API}/facilities/buildings/${editingBuilding._id}`, buildingFormData);
                toast.success('Building updated successfully');
            } else {
                await axios.post(`${API}/facilities/buildings`, buildingFormData);
                toast.success('Building and default floors created successfully');
            }
            setShowBuildingModal(false);
            loadAll();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save building');
        }
    };

    const handleDeleteBuilding = async (b) => {
        if (window.confirm(`Are you sure you want to delete building "${b.name}" (${b.code})?`)) {
            try {
                await axios.delete(`${API}/facilities/buildings/${b._id}`);
                toast.success('Building deleted');
                loadAll();
            } catch (err) {
                toast.error(err.response?.data?.message || 'Failed to delete building');
            }
        }
    };

    // ── Floor Handlers ──
    const handleOpenFloorModal = (f = null) => {
        if (f) {
            setEditingFloor(f);
            setFloorFormData({
                building: f.building?._id || f.building || '',
                floorNumber: f.floorNumber,
                floorName: f.floorName,
                status: f.status || 'Active',
                description: f.description || ''
            });
        } else {
            setEditingFloor(null);
            setFloorFormData({
                building: buildings[0]?._id || '',
                floorNumber: 0,
                floorName: '',
                status: 'Active',
                description: ''
            });
        }
        setShowFloorModal(true);
    };

    const handleSaveFloor = async (e) => {
        e.preventDefault();
        try {
            if (editingFloor) {
                await axios.put(`${API}/facilities/floors/${editingFloor._id}`, floorFormData);
                toast.success('Floor updated successfully');
            } else {
                await axios.post(`${API}/facilities/floors`, floorFormData);
                toast.success('Floor added successfully');
            }
            setShowFloorModal(false);
            loadAll();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save floor');
        }
    };

    const handleDeleteFloor = async (f) => {
        if (window.confirm(`Are you sure you want to delete floor "${f.floorName}"?`)) {
            try {
                await axios.delete(`${API}/facilities/floors/${f._id}`);
                toast.success('Floor deleted');
                loadAll();
            } catch (err) {
                toast.error(err.response?.data?.message || 'Failed to delete floor');
            }
        }
    };

    // ── Room Handlers ──
    const handleOpenRoomModal = (r = null) => {
        if (r) {
            setEditingRoom(r);
            setRoomFormData({
                roomNumber: r.roomNumber,
                building: r.building?._id || r.building || '',
                floor: r.floor?._id || r.floor || '',
                roomType: r.roomType || 'Classroom',
                capacity: r.capacity || 72,
                status: r.status || 'Active',
                department: r.department || '',
                facilities: Array.isArray(r.facilities) ? r.facilities.join(', ') : '',
                description: r.description || ''
            });
        } else {
            setEditingRoom(null);
            const defaultB = buildings[0]?._id || '';
            const matchingFloors = floors.filter(fl => String(fl.building?._id || fl.building) === String(defaultB));
            setRoomFormData({
                roomNumber: '',
                building: defaultB,
                floor: matchingFloors[0]?._id || '',
                roomType: 'Classroom',
                capacity: 72,
                status: 'Active',
                department: '',
                facilities: 'Projector, AC, Whiteboard',
                description: ''
            });
        }
        setShowRoomModal(true);
    };

    const handleSaveRoom = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                ...roomFormData,
                capacity: Number(roomFormData.capacity),
                facilities: roomFormData.facilities ? roomFormData.facilities.split(',').map(s => s.trim()).filter(Boolean) : []
            };

            if (editingRoom) {
                await axios.put(`${API}/facilities/rooms/${editingRoom._id}`, payload);
                toast.success('Room updated successfully');
            } else {
                await axios.post(`${API}/facilities/rooms`, payload);
                toast.success('Room created successfully');
            }
            setShowRoomModal(false);
            loadAll();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save room');
        }
    };

    const handleDeleteRoom = async (r) => {
        if (window.confirm(`Are you sure you want to delete room "${r.roomNumber}"?`)) {
            try {
                await axios.delete(`${API}/facilities/rooms/${r._id}`);
                toast.success('Room deleted');
                loadAll();
            } catch (err) {
                toast.error(err.response?.data?.message || 'Failed to delete room');
            }
        }
    };

    // ── Inspector Handler ──
    const handleCheckAvailability = async (e) => {
        e.preventDefault();
        if (!inspectRoomId) {
            toast.error('Please select a room to check');
            return;
        }

        setInspecting(true);
        setInspectResult(null);
        try {
            const params = {
                roomId: inspectRoomId,
                day: inspectDay,
                slotNumber: inspectSlot,
                date: inspectDate,
                startTime: inspectStart,
                endTime: inspectEnd
            };
            const res = await axios.get(`${API}/facilities/availability`, { params });
            setInspectResult(res.data);
        } catch (err) {
            toast.error('Failed to check availability');
        } finally {
            setInspecting(false);
        }
    };

    // Filtered lists
    const filteredBuildings = buildings.filter(b => {
        const query = buildingSearch.toLowerCase();
        const name = (b.name || b.code || '').toLowerCase();
        const code = (b.code || '').toLowerCase();
        const matchesSearch = name.includes(query) || code.includes(query);
        const matchesStatus = buildingFilter === 'all' || b.status === buildingFilter;
        return matchesSearch && matchesStatus;
    });

    const filteredRooms = rooms.filter(r => {
        const matchesSearch = r.roomNumber.toLowerCase().includes(roomSearch.toLowerCase()) ||
            (r.department && r.department.toLowerCase().includes(roomSearch.toLowerCase()));
        const matchesType = roomTypeFilter === 'all' || r.roomType === roomTypeFilter;
        const matchesBuilding = roomBuildingFilter === 'all' || String(r.building?._id || r.building) === roomBuildingFilter;
        const matchesStatus = roomStatusFilter === 'all' || r.status === roomStatusFilter;
        return matchesSearch && matchesType && matchesBuilding && matchesStatus;
    });

    const availableFloorsForSelectedBuilding = floors.filter(
        fl => String(fl.building?._id || fl.building) === String(roomFormData.building)
    );

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-gray-900">Campus Facilities Management</h1>
                    <p className="text-sm text-gray-500 font-medium mt-1">
                        Centralized university location hierarchy: Buildings, Floors, and Rooms.
                    </p>
                </div>
                <button
                    onClick={loadAll}
                    disabled={loading}
                    className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 bg-white rounded-xl text-sm font-semibold hover:bg-gray-50 transition shadow-sm self-start"
                >
                    <FaSync className={loading ? 'animate-spin' : ''} />
                    Refresh
                </button>
            </div>

            {/* Metrics Overview Cards */}
            {overview && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-3">
                        <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                            <FaBuilding size={20} />
                        </div>
                        <div>
                            <p className="text-xs text-gray-400 font-bold uppercase">Buildings</p>
                            <p className="text-xl font-black text-gray-900">{overview.metrics.totalBuildings}</p>
                        </div>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-3">
                        <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
                            <FaLayerGroup size={20} />
                        </div>
                        <div>
                            <p className="text-xs text-gray-400 font-bold uppercase">Floors</p>
                            <p className="text-xl font-black text-gray-900">{overview.metrics.totalFloors}</p>
                        </div>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-3">
                        <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
                            <FaDoorOpen size={20} />
                        </div>
                        <div>
                            <p className="text-xs text-gray-400 font-bold uppercase">Total Rooms</p>
                            <p className="text-xl font-black text-gray-900">{overview.metrics.totalRooms}</p>
                        </div>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-3">
                        <div className="p-3 bg-teal-50 text-teal-600 rounded-xl">
                            <FaCheckCircle size={20} />
                        </div>
                        <div>
                            <p className="text-xs text-gray-400 font-bold uppercase">Active Rooms</p>
                            <p className="text-xl font-black text-gray-900">{overview.metrics.activeRooms}</p>
                        </div>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-3 col-span-2">
                        <div className="p-3 bg-purple-50 text-purple-600 rounded-xl">
                            <FaUsers size={20} />
                        </div>
                        <div>
                            <p className="text-xs text-gray-400 font-bold uppercase">Total Student Capacity</p>
                            <p className="text-xl font-black text-gray-900">{overview.metrics.totalActiveCapacity.toLocaleString()} Seats</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Navigation Tabs */}
            <div className="flex border-b border-gray-200 bg-white rounded-2xl p-1 shadow-sm gap-2">
                <button
                    onClick={() => setActiveTab('buildings')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition ${
                        activeTab === 'buildings' ? 'bg-primary text-white shadow-md' : 'text-gray-600 hover:bg-gray-50'
                    }`}
                >
                    <FaBuilding /> Buildings ({buildings.length})
                </button>
                <button
                    onClick={() => setActiveTab('floors')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition ${
                        activeTab === 'floors' ? 'bg-primary text-white shadow-md' : 'text-gray-600 hover:bg-gray-50'
                    }`}
                >
                    <FaLayerGroup /> Floors ({floors.length})
                </button>
                <button
                    onClick={() => setActiveTab('rooms')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition ${
                        activeTab === 'rooms' ? 'bg-primary text-white shadow-md' : 'text-gray-600 hover:bg-gray-50'
                    }`}
                >
                    <FaDoorOpen /> Rooms ({rooms.length})
                </button>
                <button
                    onClick={() => setActiveTab('inspector')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition ${
                        activeTab === 'inspector' ? 'bg-primary text-white shadow-md' : 'text-gray-600 hover:bg-gray-50'
                    }`}
                >
                    <FaCalendarCheck /> Availability Inspector
                </button>
            </div>

            {/* ── TAB 1: BUILDINGS ─────────────────────────────────────── */}
            {activeTab === 'buildings' && (
                <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row gap-3 justify-between">
                        <div className="flex gap-2 flex-1 max-w-md">
                            <div className="relative flex-1">
                                <FaSearch className="absolute left-3 top-3 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search building name or code..."
                                    value={buildingSearch}
                                    onChange={(e) => setBuildingSearch(e.target.value)}
                                    className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                                />
                            </div>
                            <select
                                value={buildingFilter}
                                onChange={(e) => setBuildingFilter(e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-xl text-sm bg-white focus:outline-none"
                            >
                                <option value="all">All Status</option>
                                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                        <button
                            onClick={() => handleOpenBuildingModal()}
                            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white font-bold rounded-xl text-sm shadow hover:bg-blue-700 transition"
                        >
                            <FaPlus /> Add Building
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {filteredBuildings.map(b => (
                            <div key={b._id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col justify-between hover:shadow-md transition">
                                <div>
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <span className="px-2.5 py-1 bg-blue-50 text-blue-700 text-xs font-black rounded-lg uppercase">
                                                Code: {b.code}
                                            </span>
                                            <h3 className="text-xl font-black text-gray-900 mt-2">{b.name}</h3>
                                            <p className="text-xs text-gray-500 font-medium">{b.locationArea || 'Main Campus'}</p>
                                        </div>
                                        <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${
                                            b.status === 'Active' ? 'bg-green-100 text-green-700' :
                                            b.status === 'Maintenance' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-700'
                                        }`}>
                                            {b.status}
                                        </span>
                                    </div>
                                    {b.description && (
                                        <p className="text-xs text-gray-600 mt-3 line-clamp-2">{b.description}</p>
                                    )}

                                    <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-gray-100 text-center">
                                        <div>
                                            <p className="text-xs text-gray-400 font-bold">Floors</p>
                                            <p className="text-base font-black text-gray-800">{b.floorCount || b.numberOfFloors}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-gray-400 font-bold">Rooms</p>
                                            <p className="text-base font-black text-gray-800">{b.roomCount || 0}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-gray-400 font-bold">Capacity</p>
                                            <p className="text-base font-black text-indigo-600">{b.totalCapacity || 0}</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-end gap-2 mt-5 pt-3 border-t border-gray-50">
                                    <button
                                        onClick={() => handleOpenBuildingModal(b)}
                                        className="p-2 text-gray-600 hover:text-primary hover:bg-blue-50 rounded-lg transition"
                                        title="Edit Building"
                                    >
                                        <FaEdit />
                                    </button>
                                    <button
                                        onClick={() => handleDeleteBuilding(b)}
                                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                                        title="Delete Building"
                                    >
                                        <FaTrash />
                                    </button>
                                </div>
                            </div>
                        ))}
                        {filteredBuildings.length === 0 && (
                            <div className="col-span-full bg-white p-12 rounded-2xl text-center text-gray-400">
                                <FaBuilding size={32} className="mx-auto mb-2 opacity-40" />
                                <p className="font-semibold">No buildings found matching filters</p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ── TAB 2: FLOORS ────────────────────────────────────────── */}
            {activeTab === 'floors' && (
                <div className="space-y-4">
                    <div className="flex justify-between items-center">
                        <h2 className="text-lg font-black text-gray-900">Building Floors</h2>
                        <button
                            onClick={() => handleOpenFloorModal()}
                            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white font-bold rounded-xl text-sm shadow hover:bg-blue-700 transition"
                        >
                            <FaPlus /> Add Floor
                        </button>
                    </div>

                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50 text-gray-600 font-bold border-b border-gray-100">
                                <tr>
                                    <th className="p-4">Building</th>
                                    <th className="p-4">Floor Number</th>
                                    <th className="p-4">Floor Name</th>
                                    <th className="p-4">Rooms</th>
                                    <th className="p-4">Status</th>
                                    <th className="p-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 font-medium text-gray-700">
                                {floors.map(f => (
                                    <tr key={f._id} className="hover:bg-gray-50">
                                        <td className="p-4 font-bold text-gray-900">
                                            {f.building?.name} ({f.building?.code})
                                        </td>
                                        <td className="p-4 font-mono font-bold text-blue-600">{f.floorNumber}</td>
                                        <td className="p-4">{f.floorName}</td>
                                        <td className="p-4">
                                            <span className="px-2.5 py-1 bg-gray-100 rounded-lg text-xs font-black text-gray-800">
                                                {f.roomCount || 0} Rooms
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${
                                                f.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                                            }`}>
                                                {f.status}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right">
                                            <button
                                                onClick={() => handleOpenFloorModal(f)}
                                                className="p-1.5 text-gray-500 hover:text-primary mr-2"
                                                title="Edit"
                                            >
                                                <FaEdit />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteFloor(f)}
                                                className="p-1.5 text-gray-400 hover:text-red-600"
                                                title="Delete"
                                            >
                                                <FaTrash />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {floors.length === 0 && (
                                    <tr>
                                        <td colSpan="6" className="p-8 text-center text-gray-400">No floors found.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ── TAB 3: ROOMS ─────────────────────────────────────────── */}
            {activeTab === 'rooms' && (
                <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row gap-3 justify-between">
                        <div className="flex flex-wrap gap-2 flex-1">
                            <div className="relative min-w-[200px] flex-1">
                                <FaSearch className="absolute left-3 top-3 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search room number or dept..."
                                    value={roomSearch}
                                    onChange={(e) => setRoomSearch(e.target.value)}
                                    className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                                />
                            </div>
                            <select
                                value={roomBuildingFilter}
                                onChange={(e) => setRoomBuildingFilter(e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-xl text-sm bg-white focus:outline-none"
                            >
                                <option value="all">All Buildings</option>
                                {buildings.map(b => <option key={b._id} value={b._id}>{b.name} ({b.code})</option>)}
                            </select>
                            <select
                                value={roomTypeFilter}
                                onChange={(e) => setRoomTypeFilter(e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-xl text-sm bg-white focus:outline-none"
                            >
                                <option value="all">All Types</option>
                                {ROOM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                            <select
                                value={roomStatusFilter}
                                onChange={(e) => setRoomStatusFilter(e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-xl text-sm bg-white focus:outline-none"
                            >
                                <option value="all">All Status</option>
                                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                        <button
                            onClick={() => handleOpenRoomModal()}
                            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white font-bold rounded-xl text-sm shadow hover:bg-blue-700 transition self-start"
                        >
                            <FaPlus /> Add Room
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {filteredRooms.map(r => (
                            <div key={r._id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex flex-col justify-between hover:shadow-md transition">
                                <div>
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 text-xs font-black rounded-lg">
                                                {r.roomType}
                                            </span>
                                            <h3 className="text-xl font-black text-gray-900 mt-2">{r.roomNumber}</h3>
                                            <p className="text-xs text-gray-500 font-medium">
                                                {r.building?.name} · {r.floor?.floorName}
                                            </p>
                                        </div>
                                        <span className={`px-2 py-0.5 text-[11px] font-bold rounded-full ${
                                            r.status === 'Active' ? 'bg-green-100 text-green-700' :
                                            r.status === 'Maintenance' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-700'
                                        }`}>
                                            {r.status}
                                        </span>
                                    </div>

                                    <div className="mt-4 flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                                        <span className="text-xs font-bold text-gray-500">Seating Capacity</span>
                                        <span className="text-sm font-black text-primary flex items-center gap-1">
                                            <FaUsers size={12} /> {r.capacity} Seats
                                        </span>
                                    </div>

                                    {r.department && (
                                        <div className="mt-2 text-xs text-gray-500">
                                            <span className="font-bold">Dept:</span> {r.department}
                                        </div>
                                    )}

                                    {r.facilities && r.facilities.length > 0 && (
                                        <div className="mt-3 flex flex-wrap gap-1">
                                            {r.facilities.map((fac, idx) => (
                                                <span key={idx} className="px-2 py-0.5 bg-gray-100 text-gray-600 text-[10px] font-semibold rounded-md">
                                                    {fac}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-gray-50">
                                    <button
                                        onClick={() => handleOpenRoomModal(r)}
                                        className="p-2 text-gray-600 hover:text-primary hover:bg-blue-50 rounded-lg transition"
                                        title="Edit Room"
                                    >
                                        <FaEdit />
                                    </button>
                                    <button
                                        onClick={() => handleDeleteRoom(r)}
                                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                                        title="Delete Room"
                                    >
                                        <FaTrash />
                                    </button>
                                </div>
                            </div>
                        ))}
                        {filteredRooms.length === 0 && (
                            <div className="col-span-full bg-white p-12 rounded-2xl text-center text-gray-400">
                                <FaDoorOpen size={32} className="mx-auto mb-2 opacity-40" />
                                <p className="font-semibold">No rooms found matching filters</p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ── TAB 4: AVAILABILITY INSPECTOR ───────────────────────── */}
            {activeTab === 'inspector' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                        <h2 className="text-lg font-black text-gray-900 mb-4 flex items-center gap-2">
                            <FaSearch className="text-primary" /> Room Availability Query
                        </h2>
                        <form onSubmit={handleCheckAvailability} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Select Room</label>
                                <select
                                    value={inspectRoomId}
                                    onChange={(e) => setInspectRoomId(e.target.value)}
                                    required
                                    className="w-full p-2.5 border border-gray-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-primary focus:outline-none"
                                >
                                    <option value="">-- Choose a Room --</option>
                                    {rooms.map(r => (
                                        <option key={r._id} value={r._id}>
                                            {r.roomNumber} ({r.building?.name || 'Building'} - Cap: {r.capacity})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-3">
                                <p className="text-xs font-bold text-gray-700 uppercase">Check by Timetable Slot</p>
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Day of Week</label>
                                    <select
                                        value={inspectDay}
                                        onChange={(e) => setInspectDay(e.target.value)}
                                        className="w-full p-2 border border-gray-300 rounded-lg text-sm bg-white"
                                    >
                                        {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Slot</label>
                                    <select
                                        value={inspectSlot}
                                        onChange={(e) => setInspectSlot(e.target.value)}
                                        className="w-full p-2 border border-gray-300 rounded-lg text-sm bg-white"
                                    >
                                        {SLOTS.map(s => <option key={s.number} value={s.number}>{s.label}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-3">
                                <p className="text-xs font-bold text-gray-700 uppercase">Check by Date &amp; Time (Exam / Event)</p>
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Date</label>
                                    <input
                                        type="date"
                                        value={inspectDate}
                                        onChange={(e) => setInspectDate(e.target.value)}
                                        className="w-full p-2 border border-gray-300 rounded-lg text-sm"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className="block text-xs text-gray-500 mb-1">Start Time</label>
                                        <input
                                            type="time"
                                            value={inspectStart}
                                            onChange={(e) => setInspectStart(e.target.value)}
                                            className="w-full p-2 border border-gray-300 rounded-lg text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-gray-500 mb-1">End Time</label>
                                        <input
                                            type="time"
                                            value={inspectEnd}
                                            onChange={(e) => setInspectEnd(e.target.value)}
                                            className="w-full p-2 border border-gray-300 rounded-lg text-sm"
                                        />
                                    </div>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={inspecting}
                                className="w-full py-3 bg-primary text-white font-bold rounded-xl text-sm shadow hover:bg-blue-700 transition flex items-center justify-center gap-2"
                            >
                                {inspecting ? <FaSync className="animate-spin" /> : <FaSearch />}
                                Check Real-Time Availability
                            </button>
                        </form>
                    </div>

                    <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                        <h2 className="text-lg font-black text-gray-900 mb-4">Availability Results</h2>

                        {!inspectResult && (
                            <div className="h-64 flex flex-col items-center justify-center text-gray-400">
                                <FaCalendarCheck size={40} className="mb-2 opacity-30" />
                                <p className="font-semibold text-sm">Select a room and parameters on the left to inspect availability.</p>
                            </div>
                        )}

                        {inspectResult && (
                            <div className="space-y-4">
                                <div className={`p-4 rounded-xl border flex items-center gap-4 ${
                                    inspectResult.isAvailable
                                        ? 'bg-green-50 border-green-200 text-green-800'
                                        : 'bg-red-50 border-red-200 text-red-800'
                                }`}>
                                    {inspectResult.isAvailable ? (
                                        <FaCheckCircle className="text-green-500 text-3xl shrink-0" />
                                    ) : (
                                        <FaTimesCircle className="text-red-500 text-3xl shrink-0" />
                                    )}
                                    <div>
                                        <h3 className="text-lg font-black">
                                            {inspectResult.isAvailable ? 'Room is Available' : 'Room is Unavailable / Conflict Detected'}
                                        </h3>
                                        <p className="text-xs mt-0.5">
                                            Room: <strong className="font-bold">{inspectResult.room?.roomNumber}</strong> ({inspectResult.room?.buildingName}) · Capacity: {inspectResult.room?.capacity} Seats · Status: {inspectResult.room?.status}
                                        </p>
                                    </div>
                                </div>

                                {inspectResult.conflicts && inspectResult.conflicts.length > 0 && (
                                    <div className="space-y-2 mt-4">
                                        <h4 className="text-xs font-bold uppercase text-gray-500">Detected Conflicts ({inspectResult.conflicts.length})</h4>
                                        {inspectResult.conflicts.map((conf, idx) => (
                                            <div key={idx} className="p-4 bg-red-50 border border-red-100 rounded-xl flex items-start gap-3">
                                                <FaExclamationTriangle className="text-red-500 shrink-0 mt-0.5" />
                                                <div>
                                                    <span className="px-2 py-0.5 bg-red-100 text-red-700 font-black text-[10px] rounded uppercase mr-2">
                                                        {conf.type} Conflict
                                                    </span>
                                                    <p className="text-sm font-bold text-gray-900 mt-1">{conf.message}</p>
                                                    {conf.faculty && (
                                                        <p className="text-xs text-gray-600 mt-0.5">Faculty: {conf.faculty}</p>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ── MODAL: ADD / EDIT BUILDING ──────────────────────────── */}
            {showBuildingModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
                        <h2 className="text-xl font-black text-gray-900">
                            {editingBuilding ? 'Edit Building' : 'Add New Building'}
                        </h2>
                        <form onSubmit={handleSaveBuilding} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Building Name *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. D-Block, Bhagat Singh Building"
                                    value={buildingFormData.name}
                                    onChange={(e) => setBuildingFormData({ ...buildingFormData, name: e.target.value })}
                                    className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Building Code *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. D, BS, A"
                                        value={buildingFormData.code}
                                        onChange={(e) => setBuildingFormData({ ...buildingFormData, code: e.target.value })}
                                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm font-mono uppercase focus:ring-2 focus:ring-primary focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Number of Floors *</label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="50"
                                        required
                                        value={buildingFormData.numberOfFloors}
                                        onChange={(e) => setBuildingFormData({ ...buildingFormData, numberOfFloors: e.target.value })}
                                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Location / Area</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. North Campus"
                                        value={buildingFormData.locationArea}
                                        onChange={(e) => setBuildingFormData({ ...buildingFormData, locationArea: e.target.value })}
                                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Status</label>
                                    <select
                                        value={buildingFormData.status}
                                        onChange={(e) => setBuildingFormData({ ...buildingFormData, status: e.target.value })}
                                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-primary focus:outline-none"
                                    >
                                        {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Description</label>
                                <textarea
                                    rows="2"
                                    placeholder="Optional notes or facilities available..."
                                    value={buildingFormData.description}
                                    onChange={(e) => setBuildingFormData({ ...buildingFormData, description: e.target.value })}
                                    className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:outline-none resize-none"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setShowBuildingModal(false)}
                                    className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-xl text-sm font-semibold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-5 py-2 bg-primary text-white font-bold rounded-xl text-sm shadow hover:bg-blue-700"
                                >
                                    Save Building
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── MODAL: ADD / EDIT FLOOR ─────────────────────────────── */}
            {showFloorModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
                        <h2 className="text-xl font-black text-gray-900">
                            {editingFloor ? 'Edit Floor' : 'Add Floor to Building'}
                        </h2>
                        <form onSubmit={handleSaveFloor} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Building *</label>
                                <select
                                    disabled={!!editingFloor}
                                    value={floorFormData.building}
                                    onChange={(e) => setFloorFormData({ ...floorFormData, building: e.target.value })}
                                    required
                                    className="w-full p-2.5 border border-gray-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-primary focus:outline-none disabled:bg-gray-100"
                                >
                                    {buildings.map(b => <option key={b._id} value={b._id}>{b.name} ({b.code})</option>)}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Floor Number *</label>
                                    <input
                                        type="number"
                                        required
                                        placeholder="0, 1, 2..."
                                        value={floorFormData.floorNumber}
                                        onChange={(e) => setFloorFormData({ ...floorFormData, floorNumber: e.target.value })}
                                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Floor Name *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Ground Floor, Floor 1"
                                        value={floorFormData.floorName}
                                        onChange={(e) => setFloorFormData({ ...floorFormData, floorName: e.target.value })}
                                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Status</label>
                                <select
                                    value={floorFormData.status}
                                    onChange={(e) => setFloorFormData({ ...floorFormData, status: e.target.value })}
                                    className="w-full p-2.5 border border-gray-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-primary focus:outline-none"
                                >
                                    {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>

                            <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setShowFloorModal(false)}
                                    className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-xl text-sm font-semibold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-5 py-2 bg-primary text-white font-bold rounded-xl text-sm shadow hover:bg-blue-700"
                                >
                                    Save Floor
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── MODAL: ADD / EDIT ROOM ──────────────────────────────── */}
            {showRoomModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
                        <h2 className="text-xl font-black text-gray-900">
                            {editingRoom ? 'Edit Room' : 'Add New Room'}
                        </h2>
                        <form onSubmit={handleSaveRoom} className="space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Building *</label>
                                    <select
                                        value={roomFormData.building}
                                        onChange={(e) => {
                                            const bId = e.target.value;
                                            const matchFloors = floors.filter(fl => String(fl.building?._id || fl.building) === String(bId));
                                            setRoomFormData({
                                                ...roomFormData,
                                                building: bId,
                                                floor: matchFloors[0]?._id || ''
                                            });
                                        }}
                                        required
                                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-primary focus:outline-none"
                                    >
                                        {buildings.map(b => <option key={b._id} value={b._id}>{b.name} ({b.code})</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Floor *</label>
                                    <select
                                        value={roomFormData.floor}
                                        onChange={(e) => setRoomFormData({ ...roomFormData, floor: e.target.value })}
                                        required
                                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-primary focus:outline-none"
                                    >
                                        {availableFloorsForSelectedBuilding.map(fl => (
                                            <option key={fl._id} value={fl._id}>{fl.floorName} (Floor {fl.floorNumber})</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Room Code / No *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. D-404, CSE-LAB-01"
                                        value={roomFormData.roomNumber}
                                        onChange={(e) => setRoomFormData({ ...roomFormData, roomNumber: e.target.value })}
                                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm font-mono uppercase focus:ring-2 focus:ring-primary focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Room Type *</label>
                                    <select
                                        value={roomFormData.roomType}
                                        onChange={(e) => setRoomFormData({ ...roomFormData, roomType: e.target.value })}
                                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-primary focus:outline-none"
                                    >
                                        {ROOM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Capacity (Seats) *</label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="500"
                                        required
                                        value={roomFormData.capacity}
                                        onChange={(e) => setRoomFormData({ ...roomFormData, capacity: e.target.value })}
                                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Status</label>
                                    <select
                                        value={roomFormData.status}
                                        onChange={(e) => setRoomFormData({ ...roomFormData, status: e.target.value })}
                                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-primary focus:outline-none"
                                    >
                                        {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Department / Metadata</label>
                                <input
                                    type="text"
                                    placeholder="Optional designated dept or shared usage"
                                    value={roomFormData.department}
                                    onChange={(e) => setRoomFormData({ ...roomFormData, department: e.target.value })}
                                    className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Facilities / Equipment (comma separated)</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Projector, AC, Smart Board, Audio System"
                                    value={roomFormData.facilities}
                                    onChange={(e) => setRoomFormData({ ...roomFormData, facilities: e.target.value })}
                                    className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setShowRoomModal(false)}
                                    className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-xl text-sm font-semibold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-5 py-2 bg-primary text-white font-bold rounded-xl text-sm shadow hover:bg-blue-700"
                                >
                                    Save Room
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CampusFacilities;
