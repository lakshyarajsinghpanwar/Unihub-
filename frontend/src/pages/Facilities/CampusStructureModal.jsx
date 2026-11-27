import { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBuilding, FaLayerGroup, FaDoorOpen, FaPlus, FaTrash, FaCopy,
    FaMagic, FaEye, FaArrowLeft, FaCheck, FaTimes, FaChevronDown,
    FaChevronRight, FaExclamationTriangle, FaEdit
} from 'react-icons/fa';

const API = import.meta.env.VITE_API_URL || `${API_BASE_URL}/api`;

const ROOM_TYPES = [
    'Classroom',
    'Laboratory',
    'Seminar Hall',
    'Auditorium',
    'Office',
    'Conference Room',
    'Other'
];

const STATUS_OPTIONS = ['Active', 'Inactive', 'Maintenance'];

const CampusStructureModal = ({
    isOpen,
    mode = 'create', // 'create' | 'edit'
    buildingId = null,
    onClose,
    onSuccess
}) => {
    const [loadingStructure, setLoadingStructure] = useState(false);
    const [saving, setSaving] = useState(false);
    const [conflicts, setConflicts] = useState(null);

    // Form state
    const [buildingData, setBuildingData] = useState({
        name: '',
        code: '',
        locationArea: 'Main Campus',
        status: 'Active',
        description: ''
    });

    // Floors state: array of floor objects with rooms (STARTS EMPTY IN CREATE MODE!)
    const [floors, setFloors] = useState([]);

    // Quick generator popover state
    const [generatorFloorIndex, setGeneratorFloorIndex] = useState(null);
    const [genStartNum, setGenStartNum] = useState('101');
    const [genCount, setGenCount] = useState(5);
    const [genCapacity, setGenCapacity] = useState(60);
    const [genRoomType, setGenRoomType] = useState('Classroom');

    const fetchStructure = useCallback(async (id) => {
        setLoadingStructure(true);
        try {
            const res = await axios.get(`${API}/facilities/buildings/${id}/structure`);
            const data = res.data;

            setBuildingData({
                _id: data._id,
                name: data.name || '',
                code: data.code || '',
                locationArea: data.locationArea || 'Main Campus',
                status: data.status || 'Active',
                description: data.description || ''
            });

            const mappedFloors = (data.floors || []).map(f => ({
                localId: `f_${f._id || Date.now()}`,
                _id: f._id,
                floorNumber: f.floorNumber,
                floorName: f.floorName || `Floor ${f.floorNumber}`,
                status: f.status || 'Active',
                description: f.description || '',
                isCollapsed: false,
                selectedRooms: new Set(),
                rooms: (f.rooms || []).map(r => ({
                    localId: `r_${r._id || Date.now()}`,
                    _id: r._id,
                    roomNumber: r.roomNumber || '',
                    roomType: r.roomType || 'Classroom',
                    capacity: r.capacity || 72,
                    status: r.status || 'Active',
                    department: r.department || '',
                    facilities: Array.isArray(r.facilities) ? r.facilities.join(', ') : (r.facilities || ''),
                    description: r.description || ''
                }))
            }));

            setFloors(mappedFloors);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load building structure');
            onClose();
        } finally {
            setLoadingStructure(false);
        }
    }, [onClose]);

    // Explicit state initialization on modal open / close / mode change
    useEffect(() => {
        if (!isOpen) {
            // Clean up state when modal closes
            setConflicts(null);
            setBuildingData({
                name: '',
                code: '',
                locationArea: 'Main Campus',
                status: 'Active',
                description: ''
            });
            setFloors([]);
            setLoadingStructure(false);
            setGeneratorFloorIndex(null);
            return;
        }

        setConflicts(null);
        setGeneratorFloorIndex(null);

        if (mode === 'edit' && buildingId) {
            // EDIT MODE: Immediately clear previous floors to prevent stale flash, then load only selected building
            setBuildingData({
                name: '',
                code: '',
                locationArea: 'Main Campus',
                status: 'Active',
                description: ''
            });
            setFloors([]);
            fetchStructure(buildingId);
        } else {
            // CREATE MODE: MUST ALWAYS START 100% EMPTY! (0 floors, 0 rooms)
            setBuildingData({
                name: '',
                code: '',
                locationArea: 'Main Campus',
                status: 'Active',
                description: ''
            });
            setFloors([]); // ZERO floors! Admin will click + Add Floor
            setLoadingStructure(false);
        }
    }, [isOpen, mode, buildingId, fetchStructure]);

    // ── Floor Operations ──
    const handleAddFloor = () => {
        const nextFloorNum = floors.length > 0 ? Math.max(...floors.map(f => Number(f.floorNumber) || 0)) + 1 : 1;
        const newFloor = {
            localId: `f_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            floorNumber: nextFloorNum,
            floorName: nextFloorNum === 0 ? 'Ground Floor' : `Floor ${nextFloorNum}`,
            status: 'Active',
            description: '',
            isCollapsed: false,
            selectedRooms: new Set(),
            rooms: [] // ZERO ROOMS initially! Admin will click + Add Room or use generator
        };
        setFloors(prev => [...prev, newFloor]);
    };

    const handleDeleteFloor = (floorIdx) => {
        const updated = floors.filter((_, idx) => idx !== floorIdx);
        setFloors(updated);
    };

    const toggleFloorCollapse = (floorIdx) => {
        const updated = [...floors];
        updated[floorIdx].isCollapsed = !updated[floorIdx].isCollapsed;
        setFloors(updated);
    };

    const updateFloorField = (floorIdx, field, value) => {
        const updated = [...floors];
        updated[floorIdx][field] = value;
        setFloors(updated);
    };

    // ── Room Operations ──
    const handleAddRoom = (floorIdx) => {
        const floor = floors[floorIdx];
        const floorNum = Number(floor.floorNumber) || 1;
        const count = floor.rooms.length;
        const suggestedNum = `${floorNum * 100 + count + 1}`;

        const newRoom = {
            localId: `r_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            roomNumber: suggestedNum,
            roomType: 'Classroom',
            capacity: 60,
            status: 'Active',
            department: '',
            facilities: 'Projector, AC, Whiteboard',
            description: ''
        };

        const updated = [...floors];
        updated[floorIdx].rooms.push(newRoom);
        setFloors(updated);
    };

    const handleDuplicateRoom = (floorIdx, roomIdx) => {
        const floor = floors[floorIdx];
        const room = floor.rooms[roomIdx];
        const parsed = parseInt(room.roomNumber, 10);
        const nextNum = !isNaN(parsed) ? `${parsed + 1}` : `${room.roomNumber}_copy`;

        const cloned = {
            ...room,
            localId: `r_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            _id: undefined, // New entity
            roomNumber: nextNum
        };

        const updated = [...floors];
        updated[floorIdx].rooms.splice(roomIdx + 1, 0, cloned);
        setFloors(updated);
    };

    const handleDeleteRoom = (floorIdx, roomIdx) => {
        const updated = [...floors];
        updated[floorIdx].rooms.splice(roomIdx, 1);
        setFloors(updated);
    };

    const updateRoomField = (floorIdx, roomIdx, field, value) => {
        const updated = [...floors];
        updated[floorIdx].rooms[roomIdx][field] = value;
        setFloors(updated);
    };

    const handleToggleSelectRoom = (floorIdx, roomLocalId) => {
        const updated = [...floors];
        const set = new Set(updated[floorIdx].selectedRooms);
        if (set.has(roomLocalId)) {
            set.delete(roomLocalId);
        } else {
            set.add(roomLocalId);
        }
        updated[floorIdx].selectedRooms = set;
        setFloors(updated);
    };

    const handleSelectAllRoomsOnFloor = (floorIdx) => {
        const updated = [...floors];
        const floor = updated[floorIdx];
        if (floor.selectedRooms.size === floor.rooms.length) {
            floor.selectedRooms = new Set();
        } else {
            floor.selectedRooms = new Set(floor.rooms.map(r => r.localId));
        }
        setFloors(updated);
    };

    const handleDeleteSelectedRooms = (floorIdx) => {
        const updated = [...floors];
        const floor = updated[floorIdx];
        const toDeleteCount = floor.selectedRooms.size;
        if (toDeleteCount === 0) return;

        floor.rooms = floor.rooms.filter(r => !floor.selectedRooms.has(r.localId));
        floor.selectedRooms = new Set();
        setFloors(updated);
        toast.info(`Removed ${toDeleteCount} selected room(s)`);
    };

    // ── Quick Room Generator Assistant ──
    const handleOpenGenerator = (floorIdx) => {
        const f = floors[floorIdx];
        const fNum = Number(f.floorNumber) || 1;
        setGeneratorFloorIndex(floorIdx);
        setGenStartNum(`${fNum * 100 + 1}`);
        setGenCount(5);
        setGenCapacity(60);
        setGenRoomType('Classroom');
    };

    const handleApplyGenerator = () => {
        if (generatorFloorIndex === null) return;
        const startInt = parseInt(genStartNum, 10);
        if (isNaN(startInt)) {
            toast.error('Start room must be a valid number');
            return;
        }
        const count = Number(genCount) || 1;

        const newRooms = [];
        for (let i = 0; i < count; i++) {
            newRooms.push({
                localId: `r_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 5)}`,
                roomNumber: `${startInt + i}`,
                roomType: genRoomType,
                capacity: Number(genCapacity) || 60,
                status: 'Active',
                department: '',
                facilities: 'Projector, AC, Whiteboard',
                description: ''
            });
        }

        const updated = [...floors];
        updated[generatorFloorIndex].rooms = [...updated[generatorFloorIndex].rooms, ...newRooms];
        setFloors(updated);
        toast.success(`Generated ${count} rooms for ${floors[generatorFloorIndex].floorName}`);
        setGeneratorFloorIndex(null);
    };

    // ── Validation & Step Navigation ──
    const validateStructure = () => {
        if (!buildingData.name.trim()) {
            toast.error('Building Name is required');
            return false;
        }
        if (!buildingData.code.trim()) {
            toast.error('Building Code is required');
            return false;
        }
        if (floors.length === 0) {
            toast.error('Please add at least 1 floor using "+ Add Floor"');
            return false;
        }

        const floorNums = new Set();
        const roomNums = new Set();

        for (let i = 0; i < floors.length; i++) {
            const f = floors[i];
            if (f.floorNumber === '' || f.floorNumber === null || isNaN(Number(f.floorNumber))) {
                toast.error(`Floor #${i + 1} must have a valid floor number`);
                return false;
            }
            const fNum = Number(f.floorNumber);
            if (floorNums.has(fNum)) {
                toast.error(`Duplicate floor number ${fNum} in structure`);
                return false;
            }
            floorNums.add(fNum);

            if (!f.floorName.trim()) {
                toast.error(`Floor ${fNum} name cannot be empty`);
                return false;
            }

            for (let j = 0; j < f.rooms.length; j++) {
                const r = f.rooms[j];
                if (!r.roomNumber.trim()) {
                    toast.error(`Room #${j + 1} on ${f.floorName} must have a room number`);
                    return false;
                }
                const rNum = r.roomNumber.trim().toUpperCase();
                if (roomNums.has(rNum)) {
                    toast.error(`Duplicate room number "${rNum}" found across the building structure`);
                    return false;
                }
                roomNums.add(rNum);

                if (!r.capacity || Number(r.capacity) < 1) {
                    toast.error(`Room "${rNum}" capacity must be at least 1`);
                    return false;
                }
            }
        }

        return true;
    };

    // ── Final Submission ──
    const handleSaveStructure = async () => {
        if (!validateStructure()) return;

        setSaving(true);
        setConflicts(null);

        // Explicitly isolate create mode vs edit mode payloads:
        // In create mode, NO existing _ids are ever passed!
        const payload = {
            building: {
                ...(mode === 'edit' && buildingData._id ? { _id: buildingData._id } : {}),
                name: buildingData.name.trim(),
                code: buildingData.code.trim().toUpperCase(),
                locationArea: buildingData.locationArea.trim(),
                status: buildingData.status,
                description: buildingData.description.trim(),
                numberOfFloors: floors.length
            },
            floors: floors.map(f => ({
                ...(mode === 'edit' && f._id ? { _id: f._id } : {}),
                floorNumber: Number(f.floorNumber),
                floorName: f.floorName.trim(),
                status: f.status,
                description: f.description.trim(),
                rooms: f.rooms.map(r => ({
                    ...(mode === 'edit' && r._id ? { _id: r._id } : {}),
                    roomNumber: r.roomNumber.trim().toUpperCase(),
                    roomType: r.roomType,
                    capacity: Number(r.capacity),
                    status: r.status,
                    department: r.department.trim(),
                    facilities: r.facilities
                        ? (Array.isArray(r.facilities) ? r.facilities : r.facilities.split(',').map(s => s.trim()).filter(Boolean))
                        : [],
                    description: r.description.trim()
                }))
            }))
        };

        try {
            if (mode === 'create') {
                const res = await axios.post(`${API}/facilities/buildings/structure`, payload);
                toast.success(res.data.message || 'Building structure created successfully!');
            } else {
                const res = await axios.put(`${API}/facilities/buildings/${buildingData._id}/structure`, payload);
                toast.success(res.data.message || 'Building structure updated successfully!');
            }
            onSuccess();
            onClose();
        } catch (err) {
            const errData = err.response?.data;
            if (errData?.conflicts && errData.conflicts.length > 0) {
                setConflicts(errData.conflicts);
                toast.error(errData.message || 'Active dependencies prevent this structure modification');
            } else {
                toast.error(errData?.message || 'Failed to save building structure');
            }
        } finally {
            setSaving(false);
        }
    };

    // Computations for preview and header stats
    const totalFloorsCount = floors.length;
    const totalRoomsCount = floors.reduce((sum, f) => sum + f.rooms.length, 0);
    const totalCapacityCount = floors.reduce((sum, f) => {
        return sum + f.rooms.reduce((rSum, r) => rSum + (Number(r.capacity) || 0), 0);
    }, 0);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-6xl w-full shadow-2xl flex flex-col max-h-[92vh] border border-gray-200 animate-in fade-in zoom-in-95 duration-200 my-auto">
                {/* ── HEADER ── */}
                <div className="p-5 sm:p-6 border-b border-gray-200 flex items-center justify-between bg-gray-50/70 rounded-t-2xl">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-primary">
                            <FaBuilding size={18} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-50 text-blue-700">
                                    {mode === 'create' ? 'Create Structure' : 'Edit Structure'}
                                </span>
                                {buildingData.code && (
                                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-gray-100 text-gray-700">
                                        {buildingData.code}
                                    </span>
                                )}
                            </div>
                            <h2 className="text-base sm:text-lg font-bold text-gray-900 mt-0.5">
                                {mode === 'create' ? 'New Building Structure' : (buildingData.name || 'Building Structure')}
                            </h2>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-white rounded-lg border border-gray-200 text-xs font-medium text-gray-600">
                            <span>{totalFloorsCount} Floors</span>
                            <span className="text-gray-300">·</span>
                            <span>{totalRoomsCount} Rooms</span>
                            <span className="text-gray-300">·</span>
                            <span>{totalCapacityCount.toLocaleString()} Seats</span>
                        </div>
                        <button
                            onClick={onClose}
                            className="p-2 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-200/60 transition"
                        >
                            <FaTimes size={16} />
                        </button>
                    </div>
                </div>

                {/* ── CONFLICT BANNER IF BLOCKED ── */}
                {conflicts && conflicts.length > 0 && (
                    <div className="mx-6 mt-4 p-4 bg-red-50 border border-red-200 rounded-xl space-y-2">
                        <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
                            <FaExclamationTriangle /> Changes Blocked by Active Dependencies ({conflicts.length})
                        </div>
                        <p className="text-xs text-red-600 font-medium">
                            Some removed or reconfigured rooms have active references that cannot be dropped:
                        </p>
                        <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1 text-xs">
                            {conflicts.map((c, i) => (
                                <div key={i} className="p-2 bg-white rounded-lg border border-red-100 text-gray-800">
                                    <span className="font-bold text-red-700 uppercase mr-1">[{c.type}]</span>
                                    {c.detail}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* ── BODY ── */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {loadingStructure ? (
                        <div className="p-16 text-center text-gray-400">
                            <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-3" />
                            <p className="font-semibold text-sm">Loading building structure...</p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {/* SECTION A: BUILDING INFORMATION */}
                            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs space-y-4">
                                <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                                    <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
                                        <FaBuilding className="text-primary" /> Building Information
                                    </h3>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Building Name *</label>
                                        <input
                                            type="text"
                                            placeholder="e.g. L - Block, Science Wing"
                                            value={buildingData.name}
                                            onChange={(e) => setBuildingData({ ...buildingData, name: e.target.value })}
                                            className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:outline-none font-medium"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Building Code *</label>
                                        <input
                                            type="text"
                                            placeholder="e.g. L, ENG, SCI"
                                            value={buildingData.code}
                                            onChange={(e) => setBuildingData({ ...buildingData, code: e.target.value.toUpperCase() })}
                                            className="w-full p-2.5 border border-gray-300 rounded-xl text-sm font-mono uppercase focus:ring-2 focus:ring-primary focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Campus / Location</label>
                                        <input
                                            type="text"
                                            placeholder="e.g. Main Campus, North Zone"
                                            value={buildingData.locationArea}
                                            onChange={(e) => setBuildingData({ ...buildingData, locationArea: e.target.value })}
                                            className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Status</label>
                                        <select
                                            value={buildingData.status}
                                            onChange={(e) => setBuildingData({ ...buildingData, status: e.target.value })}
                                            className="w-full p-2.5 border border-gray-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-primary focus:outline-none font-medium"
                                        >
                                            {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Description</label>
                                    <input
                                        type="text"
                                        placeholder="Optional description, department occupants, or facilities summary..."
                                        value={buildingData.description}
                                        onChange={(e) => setBuildingData({ ...buildingData, description: e.target.value })}
                                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                                    />
                                </div>
                            </div>

                            {/* SECTION B: FLOORS & ROOMS HIERARCHY */}
                            <div className="space-y-4">
                                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                                    <div>
                                        <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                                            <FaLayerGroup className="text-indigo-600" /> Floors & Rooms Structure ({floors.length} Floors, {totalRoomsCount} Rooms)
                                        </h3>
                                        <p className="text-xs text-gray-500 font-medium">
                                            Add floors and configure rooms. All fields can be edited directly.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleAddFloor}
                                        className="flex items-center gap-1.5 px-4 py-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold rounded-xl text-xs transition shadow-2xs"
                                    >
                                        <FaPlus size={11} /> Add Floor
                                    </button>
                                </div>

                                {/* Empty State when no floors exist */}
                                {floors.length === 0 ? (
                                    <div className="p-12 text-center bg-slate-50/60 rounded-2xl border-2 border-dashed border-gray-200">
                                        <div className="w-12 h-12 bg-blue-50 text-primary rounded-2xl flex items-center justify-center mx-auto mb-3">
                                            <FaLayerGroup size={22} />
                                        </div>
                                        <h4 className="text-base font-black text-gray-900">No floors added yet</h4>
                                        <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1 mb-4 font-medium">
                                            Start building your facility hierarchy by adding the first floor, then add rooms to each floor.
                                        </p>
                                        <button
                                            type="button"
                                            onClick={handleAddFloor}
                                            className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white font-bold rounded-xl text-xs shadow hover:bg-blue-700 transition"
                                        >
                                            <FaPlus size={11} /> Add First Floor
                                        </button>
                                    </div>
                                ) : (
                                    floors.map((floor, floorIdx) => {
                                        const floorCapacity = floor.rooms.reduce((s, r) => s + (Number(r.capacity) || 0), 0);
                                        const selectedCount = floor.selectedRooms?.size || 0;

                                        return (
                                            <div
                                                key={floor.localId}
                                                className="bg-white rounded-2xl border border-gray-200 shadow-2xs overflow-hidden transition-all duration-200"
                                            >
                                                {/* Floor Header */}
                                                <div className="p-4 bg-slate-50/70 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                                                    <div className="flex items-center gap-3 flex-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleFloorCollapse(floorIdx)}
                                                            className="p-1.5 text-gray-500 hover:text-gray-900 rounded-lg hover:bg-gray-200/50 transition"
                                                            title={floor.isCollapsed ? 'Expand Floor' : 'Collapse Floor'}
                                                        >
                                                            {floor.isCollapsed ? <FaChevronRight size={14} /> : <FaChevronDown size={14} />}
                                                        </button>
                                                        <div className="flex items-center gap-2 flex-1 max-w-md">
                                                            <input
                                                                type="text"
                                                                placeholder="Floor Name"
                                                                value={floor.floorName}
                                                                onChange={(e) => updateFloorField(floorIdx, 'floorName', e.target.value)}
                                                                className="px-3 py-1.5 bg-white border border-gray-300 rounded-xl text-sm font-bold text-gray-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none flex-1"
                                                                title="Floor Name"
                                                            />
                                                            <div className="flex items-center gap-1">
                                                                <span className="text-xs font-bold text-gray-500 uppercase">#</span>
                                                                <input
                                                                    type="number"
                                                                    value={floor.floorNumber}
                                                                    onChange={(e) => updateFloorField(floorIdx, 'floorNumber', e.target.value)}
                                                                    className="w-16 px-2 py-1.5 bg-white border border-gray-300 rounded-xl text-sm font-mono text-center font-bold focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                                                    title="Floor Number"
                                                                />
                                                            </div>
                                                            <select
                                                                value={floor.status}
                                                                onChange={(e) => updateFloorField(floorIdx, 'status', e.target.value)}
                                                                className="px-2 py-1.5 bg-white border border-gray-300 rounded-xl text-xs font-bold text-gray-700 focus:outline-none"
                                                                title="Floor Status"
                                                            >
                                                                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                                                            </select>
                                                        </div>
                                                    </div>

                                                    {/* Floor Badges and Actions */}
                                                    <div className="flex items-center gap-2 self-end md:self-center">
                                                        <span className="px-2.5 py-1 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-700">
                                                            {floor.rooms.length} Rooms
                                                        </span>
                                                        <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-black">
                                                            {floorCapacity} Seats
                                                        </span>

                                                        <button
                                                            type="button"
                                                            onClick={() => handleOpenGenerator(floorIdx)}
                                                            className="flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 text-amber-800 hover:bg-amber-100 rounded-xl text-xs font-bold transition"
                                                            title="Room Numbering Assistant"
                                                        >
                                                            <FaMagic size={11} /> Auto-Generate
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteFloor(floorIdx)}
                                                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition"
                                                            title="Delete Floor"
                                                        >
                                                            <FaTrash size={12} />
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Floor Content: Rooms list */}
                                                {!floor.isCollapsed && (
                                                    <div className="p-4 space-y-3">
                                                        {/* Bulk Room Action Toolbar inside Floor */}
                                                        <div className="flex items-center justify-between text-xs pb-2 border-b border-gray-100">
                                                            <div className="flex items-center gap-2">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={floor.rooms.length > 0 && floor.selectedRooms?.size === floor.rooms.length}
                                                                    onChange={() => handleSelectAllRoomsOnFloor(floorIdx)}
                                                                    className="w-4 h-4 rounded text-primary focus:ring-primary"
                                                                    title="Select All Rooms on Floor"
                                                                />
                                                                <span className="font-bold text-gray-600">
                                                                    {selectedCount > 0 ? `${selectedCount} rooms selected` : 'Select All'}
                                                                </span>
                                                                {selectedCount > 0 && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDeleteSelectedRooms(floorIdx)}
                                                                        className="flex items-center gap-1 px-2.5 py-1 bg-red-100 text-red-700 hover:bg-red-200 rounded-lg text-xs font-black transition ml-2"
                                                                    >
                                                                        <FaTrash size={10} /> Delete Selected ({selectedCount})
                                                                    </button>
                                                                )}
                                                            </div>

                                                            <button
                                                                type="button"
                                                                onClick={() => handleAddRoom(floorIdx)}
                                                                className="flex items-center gap-1 px-3 py-1 bg-primary text-white hover:bg-blue-700 font-bold rounded-lg text-xs shadow-2xs transition"
                                                            >
                                                                <FaPlus size={10} /> Add Room
                                                            </button>
                                                        </div>

                                                        {/* Rooms Table */}
                                                        {floor.rooms.length === 0 ? (
                                                            <div className="p-8 text-center bg-gray-50 rounded-xl text-gray-400">
                                                                <FaDoorOpen size={24} className="mx-auto mb-1 opacity-40" />
                                                                <p className="text-xs font-bold">No rooms on this floor yet</p>
                                                                <div className="flex items-center justify-center gap-3 mt-2">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleAddRoom(floorIdx)}
                                                                        className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
                                                                    >
                                                                        <FaPlus size={10} /> Add Room
                                                                    </button>
                                                                    <span className="text-gray-300">|</span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleOpenGenerator(floorIdx)}
                                                                        className="text-xs font-bold text-amber-600 hover:underline flex items-center gap-1"
                                                                    >
                                                                        <FaMagic size={10} /> Auto-Generate
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div className="overflow-x-auto">
                                                                <table className="w-full text-left text-xs">
                                                                    <thead>
                                                                        <tr className="text-gray-400 font-bold uppercase border-b border-gray-100">
                                                                            <th className="py-2 px-2 w-8"></th>
                                                                            <th className="py-2 px-2">Room Number *</th>
                                                                            <th className="py-2 px-2">Type</th>
                                                                            <th className="py-2 px-2">Capacity *</th>
                                                                            <th className="py-2 px-2">Status</th>
                                                                            <th className="py-2 px-2">Dept / Notes</th>
                                                                            <th className="py-2 px-2 text-right">Actions</th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody className="divide-y divide-gray-50">
                                                                        {floor.rooms.map((room, roomIdx) => {
                                                                            const isSelected = floor.selectedRooms?.has(room.localId);

                                                                            return (
                                                                                <tr
                                                                                    key={room.localId}
                                                                                    className={`hover:bg-slate-50/70 transition ${isSelected ? 'bg-blue-50/40' : ''}`}
                                                                                >
                                                                                    <td className="py-2 px-2">
                                                                                        <input
                                                                                            type="checkbox"
                                                                                            checked={isSelected}
                                                                                            onChange={() => handleToggleSelectRoom(floorIdx, room.localId)}
                                                                                            className="w-4 h-4 rounded text-primary focus:ring-primary"
                                                                                        />
                                                                                    </td>
                                                                                    <td className="py-2 px-2">
                                                                                        <input
                                                                                            type="text"
                                                                                            required
                                                                                            placeholder="e.g. 101"
                                                                                            value={room.roomNumber}
                                                                                            onChange={(e) => updateRoomField(floorIdx, roomIdx, 'roomNumber', e.target.value.toUpperCase())}
                                                                                            className="w-24 px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-mono uppercase font-bold focus:ring-2 focus:ring-primary focus:outline-none"
                                                                                        />
                                                                                    </td>
                                                                                    <td className="py-2 px-2">
                                                                                        <select
                                                                                            value={room.roomType}
                                                                                            onChange={(e) => updateRoomField(floorIdx, roomIdx, 'roomType', e.target.value)}
                                                                                            className="px-2 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-medium focus:ring-2 focus:ring-primary focus:outline-none"
                                                                                        >
                                                                                            {ROOM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                                                                        </select>
                                                                                    </td>
                                                                                    <td className="py-2 px-2">
                                                                                        <input
                                                                                            type="number"
                                                                                            min="1"
                                                                                            max="1000"
                                                                                            required
                                                                                            value={room.capacity}
                                                                                            onChange={(e) => updateRoomField(floorIdx, roomIdx, 'capacity', e.target.value)}
                                                                                            className="w-16 px-2 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-bold text-center focus:ring-2 focus:ring-primary focus:outline-none"
                                                                                        />
                                                                                    </td>
                                                                                    <td className="py-2 px-2">
                                                                                        <select
                                                                                            value={room.status}
                                                                                            onChange={(e) => updateRoomField(floorIdx, roomIdx, 'status', e.target.value)}
                                                                                            className="px-2 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-medium focus:outline-none"
                                                                                        >
                                                                                            {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                                                                                        </select>
                                                                                    </td>
                                                                                    <td className="py-2 px-2">
                                                                                        <input
                                                                                            type="text"
                                                                                            placeholder="e.g. CSE, Projector"
                                                                                            value={room.department}
                                                                                            onChange={(e) => updateRoomField(floorIdx, roomIdx, 'department', e.target.value)}
                                                                                            className="w-32 px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg text-xs focus:outline-none"
                                                                                        />
                                                                                    </td>
                                                                                    <td className="py-2 px-2 text-right">
                                                                                        <div className="flex items-center justify-end gap-1">
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => handleDuplicateRoom(floorIdx, roomIdx)}
                                                                                                className="p-1.5 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition"
                                                                                                title="Duplicate Room"
                                                                                            >
                                                                                                <FaCopy size={11} />
                                                                                            </button>
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => handleDeleteRoom(floorIdx, roomIdx)}
                                                                                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                                                                                                title="Delete Room"
                                                                                            >
                                                                                                <FaTrash size={11} />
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
                                                )}
                                            </div>
                                        );
                                    })
                                )}

                                <button
                                    type="button"
                                    onClick={handleAddFloor}
                                    className="w-full py-3.5 border-2 border-dashed border-gray-300 hover:border-primary text-gray-500 hover:text-primary rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition bg-slate-50/50 hover:bg-blue-50/30"
                                >
                                    <FaPlus /> Add Floor to Structure
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* ── FOOTER ACTIONS ── */}
                <div className="p-4 sm:p-5 border-t border-gray-200 flex items-center justify-between bg-gray-50/70 rounded-b-2xl">
                    <div className="flex items-center gap-2 text-xs font-semibold text-gray-600">
                        <span className="px-2.5 py-1 bg-white border border-gray-200 rounded-lg shadow-2xs">
                            {totalFloorsCount} Floors
                        </span>
                        <span className="px-2.5 py-1 bg-white border border-gray-200 rounded-lg shadow-2xs">
                            {totalRoomsCount} Rooms
                        </span>
                        <span className="px-2.5 py-1 bg-white border border-gray-200 rounded-lg shadow-2xs font-mono">
                            {totalCapacityCount.toLocaleString()} Seats
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-200/60 rounded-xl transition"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleSaveStructure}
                            disabled={saving}
                            className="flex items-center gap-2 px-6 py-2 bg-primary text-white font-semibold rounded-xl text-sm shadow hover:bg-blue-700 transition disabled:opacity-50"
                        >
                            {saving ? (
                                <>
                                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                    <span>{mode === 'create' ? 'Creating Structure...' : 'Saving Changes...'}</span>
                                </>
                            ) : (
                                <>
                                    <FaCheck size={13} />
                                    <span>{mode === 'create' ? 'Create Structure' : 'Save Changes'}</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            {/* ── QUICK ROOM NUMBERING GENERATOR POPOVER MODAL ── */}
            {generatorFloorIndex !== null && (
                <div className="fixed inset-0 bg-black/50 z-60 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-amber-200 animate-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between">
                            <h4 className="text-base font-black text-gray-900 flex items-center gap-2">
                                <FaMagic className="text-amber-500" /> Room Numbering Assistant
                            </h4>
                            <button
                                onClick={() => setGeneratorFloorIndex(null)}
                                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>
                        <p className="text-xs text-gray-500 font-medium">
                            Automatically batch-generate sequential room numbers for <span className="font-bold text-gray-800">{floors[generatorFloorIndex]?.floorName}</span>.
                        </p>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Start Room #</label>
                                <input
                                    type="number"
                                    value={genStartNum}
                                    onChange={(e) => setGenStartNum(e.target.value)}
                                    className="w-full p-2 border border-gray-300 rounded-xl text-sm font-mono font-bold"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Number of Rooms</label>
                                <input
                                    type="number"
                                    min="1"
                                    max="50"
                                    value={genCount}
                                    onChange={(e) => setGenCount(e.target.value)}
                                    className="w-full p-2 border border-gray-300 rounded-xl text-sm font-bold"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Room Capacity</label>
                                <input
                                    type="number"
                                    min="1"
                                    value={genCapacity}
                                    onChange={(e) => setGenCapacity(e.target.value)}
                                    className="w-full p-2 border border-gray-300 rounded-xl text-sm font-bold"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Room Type</label>
                                <select
                                    value={genRoomType}
                                    onChange={(e) => setGenRoomType(e.target.value)}
                                    className="w-full p-2 border border-gray-300 rounded-xl text-xs font-bold bg-white"
                                >
                                    {ROOM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                            </div>
                        </div>

                        <div className="p-3 bg-amber-50 rounded-xl text-xs text-amber-800">
                            <span className="font-bold">Preview: </span>
                            {genStartNum}, {parseInt(genStartNum, 10) + 1 || ''}, ... {parseInt(genStartNum, 10) + (Number(genCount) - 1) || ''} ({genCount} rooms with {genCapacity} seats)
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setGeneratorFloorIndex(null)}
                                className="px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleApplyGenerator}
                                className="px-4 py-2 text-xs font-black bg-amber-500 text-white hover:bg-amber-600 rounded-xl shadow"
                            >
                                Generate & Add Rooms
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CampusStructureModal;
