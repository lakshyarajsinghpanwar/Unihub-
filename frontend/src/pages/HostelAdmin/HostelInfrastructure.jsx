import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSync, FaBuilding, FaLayerGroup, FaDoorOpen, FaBed, FaPlus, FaTimes,
    FaExclamationTriangle, FaEdit, FaBan, FaTrash, FaCheck, FaExclamationCircle,
    FaUserGraduate, FaArrowRight
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const TABS = [
    { id: 'hostels', label: 'Hostels', icon: <FaBuilding /> },
    { id: 'blocks', label: 'Blocks', icon: <FaLayerGroup /> },
    { id: 'floors', label: 'Floors', icon: <FaDoorOpen /> },
    { id: 'rooms', label: 'Rooms', icon: <FaBed /> },
    { id: 'beds', label: 'Beds', icon: <FaBed /> },
];

const HostelInfrastructure = () => {
    const navigate = useNavigate();
    const [tab, setTab] = useState('hostels');
    const [auth, setAuth] = useState(null);
    const [baseData, setBaseData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [saving, setSaving] = useState(false);

    // Single item delete state
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);
    const [deleteDependencies, setDeleteDependencies] = useState(null);
    const [depLoading, setDepLoading] = useState(false);
    const [deleting, setDeleting] = useState(false);

    // Bulk infrastructure delete state ("Remove All Infrastructure")
    const [bulkModalOpen, setBulkModalOpen] = useState(false);
    const [bulkSummary, setBulkSummary] = useState(null);
    const [bulkLoading, setBulkLoading] = useState(false);
    const [bulkConfirmText, setBulkConfirmText] = useState('');
    const [bulkDeleting, setBulkDeleting] = useState(false);

    // Hostel-level Delete All Beds state
    const [hostelBedModalOpen, setHostelBedModalOpen] = useState(false);
    const [selectedHostelForBeds, setSelectedHostelForBeds] = useState(null);
    const [hostelBedSummary, setHostelBedSummary] = useState(null);
    const [hostelBedLoading, setHostelBedLoading] = useState(false);
    const [hostelBedConfirmText, setHostelBedConfirmText] = useState('');
    const [deletingHostelBeds, setDeletingHostelBeds] = useState(false);

    // Refresh trigger for TabView
    const [refreshIndex, setRefreshIndex] = useState(0);

    const getAuthConfig = () => {
        const token = localStorage.getItem('token');
        return { headers: { Authorization: `Bearer ${token}` } };
    };

    const fetchAll = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await axios.get(`${API}/api/hostel-admin/hostels`, getAuthConfig());
            setBaseData(res.data);
            setAuth(true);
        } catch (e) {
            if (e.response?.status === 403) setAuth(false);
            setError(e.response?.data?.message || 'Failed to load infrastructure.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchAll(); }, [fetchAll]);

    const openCreate = () => { setEditing(null); setFormOpen(true); };
    const openEdit = (item) => { setEditing(item); setFormOpen(true); };

    const submit = async (payload) => {
        setSaving(true);
        try {
            if (editing) {
                await axios.put(`${API}/api/hostel-admin/${tab}/${editing._id}`, payload, getAuthConfig());
                toast.success(`${tab.slice(0, -1)} updated`);
            } else {
                await axios.post(`${API}/api/hostel-admin/${tab}`, payload, getAuthConfig());
                toast.success(`${tab.slice(0, -1)} created`);
            }
            setFormOpen(false);
            fetchAll();
            setRefreshIndex(prev => prev + 1);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Save failed');
        } finally {
            setSaving(false);
        }
    };

    const deactivate = async (item) => {
        const isInactive = item.status === 'Inactive';
        const actionWord = isInactive ? 'Activate' : 'Deactivate';
        if (!window.confirm(`${actionWord} this ${tab.slice(0, -1)}?`)) return;
        try {
            if (isInactive) {
                await axios.put(`${API}/api/hostel-admin/${tab}/${item._id}`, { status: 'Active' }, getAuthConfig());
                toast.success('Activated');
            } else {
                await axios.patch(`${API}/api/hostel-admin/${tab}/${item._id}/deactivate`, {}, getAuthConfig());
                toast.success('Deactivated');
            }
            fetchAll();
            setRefreshIndex(prev => prev + 1);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Action failed');
        }
    };

    // Open Single Item Delete Confirmation Modal with live dependency lookup
    const openDeleteModal = async (item) => {
        setItemToDelete(item);
        setDeleteModalOpen(true);
        setDepLoading(true);
        setDeleteDependencies(null);
        try {
            const res = await axios.get(`${API}/api/hostel-admin/dependency-summary/${tab}/${item._id}`, getAuthConfig());
            setDeleteDependencies(res.data);
        } catch (err) {
            console.error('Error fetching dependencies:', err);
        } finally {
            setDepLoading(false);
        }
    };

    const confirmDelete = async () => {
        if (!itemToDelete) return;
        setDeleting(true);
        try {
            const res = await axios.delete(`${API}/api/hostel-admin/${tab}/${itemToDelete._id}`, getAuthConfig());
            toast.success(res.data?.message || `${tab.slice(0, -1)} removed successfully.`);
            setDeleteModalOpen(false);
            setItemToDelete(null);
            fetchAll();
            setRefreshIndex(prev => prev + 1);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete operation failed.');
        } finally {
            setDeleting(false);
        }
    };

    // Open Bulk Infrastructure Delete Modal ("Remove All Infrastructure")
    const openBulkModal = async () => {
        setBulkModalOpen(true);
        setBulkLoading(true);
        setBulkConfirmText('');
        setBulkSummary(null);
        try {
            const res = await axios.get(`${API}/api/hostel-admin/infrastructure/summary`, getAuthConfig());
            setBulkSummary(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to fetch infrastructure summary.');
        } finally {
            setBulkLoading(false);
        }
    };

    const confirmBulkDelete = async () => {
        if (bulkConfirmText !== 'REMOVE ALL') {
            toast.error('Please type REMOVE ALL to confirm');
            return;
        }
        setBulkDeleting(true);
        try {
            const res = await axios.delete(`${API}/api/hostel-admin/infrastructure/bulk-delete`, {
                ...getAuthConfig(),
                data: { confirmationPhrase: 'REMOVE ALL' }
            });
            toast.success(res.data?.message || 'All hostel infrastructure removed successfully.');
            setBulkModalOpen(false);
            setBulkConfirmText('');
            fetchAll();
            setRefreshIndex(prev => prev + 1);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Bulk deletion failed.');
        } finally {
            setBulkDeleting(false);
        }
    };

    // Fetch and switch summary for hostel-level bed bulk deletion
    const fetchHostelBedBreakdown = async (hostelId) => {
        if (!hostelId) return;
        setSelectedHostelForBeds(hostelId);
        setHostelBedLoading(true);
        setHostelBedConfirmText('');
        try {
            const res = await axios.get(`${API}/api/hostel-admin/hostels/${hostelId}/bed-summary`, getAuthConfig());
            setHostelBedSummary(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to fetch hostel bed breakdown.');
        } finally {
            setHostelBedLoading(false);
        }
    };

    // Open Hostel-level "Delete All Beds" modal
    const openHostelBedBulkDeleteModal = async (hostelId) => {
        let targetHostel = hostelId;
        if (!targetHostel && baseData && baseData.length > 0) {
            targetHostel = baseData[0]._id;
        }
        if (!targetHostel) {
            toast.warn('No hostels found in infrastructure.');
            return;
        }
        setHostelBedModalOpen(true);
        await fetchHostelBedBreakdown(targetHostel);
    };

    const confirmHostelBedBulkDelete = async () => {
        if (!selectedHostelForBeds) return;
        if (hostelBedConfirmText.trim() !== 'DELETE ALL BEDS') {
            toast.error('Please type DELETE ALL BEDS to confirm');
            return;
        }
        setDeletingHostelBeds(true);
        try {
            const res = await axios.delete(`${API}/api/hostel-admin/hostels/${selectedHostelForBeds}/beds/bulk-delete`, {
                ...getAuthConfig(),
                data: { confirmationPhrase: 'DELETE ALL BEDS' }
            });
            toast.success(res.data?.message || `All beds from ${res.data?.hostel || 'hostel'} were removed successfully.`);
            setHostelBedModalOpen(false);
            setHostelBedConfirmText('');
            fetchAll();
            setRefreshIndex(prev => prev + 1);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to delete hostel beds.');
        } finally {
            setDeletingHostelBeds(false);
        }
    };

    const renderHeader = () => (
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <span className="text-xs font-black uppercase tracking-widest text-blue-200">Administrative Officer</span>
                    <h1 className="text-3xl font-black tracking-tight mt-1">Hostel Infrastructure</h1>
                    <p className="text-blue-100 text-sm mt-1">Manage hostels, blocks, floors, rooms, and beds. Allocations are managed separately.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={openBulkModal}
                        className="flex items-center gap-2 px-4 py-3 bg-red-600 hover:bg-red-700 border border-red-400/40 rounded-2xl text-xs font-bold text-white transition-all shadow-lg hover:shadow-red-600/40 cursor-pointer active:scale-95"
                        title="Permanently remove all hostel infrastructure"
                    >
                        <FaTrash className="text-xs" /> Remove All Infrastructure
                    </button>
                    <button
                        type="button"
                        onClick={() => { fetchAll(); setRefreshIndex(prev => prev + 1); }}
                        className="flex items-center gap-2 px-4 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-xs font-bold transition-all cursor-pointer"
                    >
                        <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                    <button
                        type="button"
                        onClick={openCreate}
                        className="flex items-center gap-2 px-4 py-3 bg-white text-blue-700 hover:bg-blue-50 rounded-2xl text-xs font-bold transition-all shadow cursor-pointer"
                    >
                        <FaPlus /> New {tab.slice(0, -1)}
                    </button>
                </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                <Stat label="Hostels" value={baseData?.length ?? 0} />
                <Stat label="Total Beds" value={baseData?.reduce((s, h) => s + (h.bedCount || 0), 0) ?? '-'} />
                <Stat label="Active Allocations" value={baseData?.reduce((s, h) => s + (h.activeAlloc || 0), 0) ?? '-'} />
            </div>
        </div>
    );

    const tabsBar = (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-2 flex gap-1 overflow-x-auto">
            {TABS.map(t => (
                <button
                    key={t.id}
                    type="button"
                    onClick={() => { setTab(t.id); }}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${tab === t.id ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20' : 'text-gray-600 hover:bg-gray-100'}`}
                >
                    {t.icon} {t.label}
                </button>
            ))}
        </div>
    );

    if (!auth && error) {
        return (
            <div className="space-y-6">
                {renderHeader()}
                <div className="bg-red-50 border border-red-200 rounded-2xl p-12 text-center">
                    <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                    <h3 className="text-xl font-bold text-red-800">Access Forbidden</h3>
                    <p className="text-sm text-red-600 mt-1">{error}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {renderHeader()}
            {tabsBar}
            {loading ? (
                <div className="p-20 text-center text-gray-400">
                    <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-sm font-bold">Loading infrastructure...</p>
                </div>
            ) : error ? (
                <div className="bg-white rounded-2xl p-12 text-center text-red-500 font-bold">{error}</div>
            ) : (
                <TabView
                    key={`${tab}-${refreshIndex}`}
                    tab={tab}
                    hostelsList={baseData || []}
                    getAuthConfig={getAuthConfig}
                    onEdit={openEdit}
                    onDeactivate={deactivate}
                    onDelete={openDeleteModal}
                    onBulkDeleteBeds={openHostelBedBulkDeleteModal}
                />
            )}

            {formOpen && (
                <FormModal
                    tab={tab}
                    editing={editing}
                    getAuthConfig={getAuthConfig}
                    onClose={() => setFormOpen(false)}
                    onSubmit={submit}
                    saving={saving}
                />
            )}

            {deleteModalOpen && (
                <ItemDeleteModal
                    tab={tab}
                    item={itemToDelete}
                    dependencies={deleteDependencies}
                    loading={depLoading}
                    deleting={deleting}
                    onClose={() => { setDeleteModalOpen(false); setItemToDelete(null); }}
                    onConfirm={confirmDelete}
                />
            )}

            {bulkModalOpen && (
                <BulkDeleteModal
                    summary={bulkSummary}
                    loading={bulkLoading}
                    confirmText={bulkConfirmText}
                    setConfirmText={setBulkConfirmText}
                    deleting={bulkDeleting}
                    onNavigateAllocations={() => { setBulkModalOpen(false); navigate('/staff/hostel-allocation'); }}
                    onClose={() => setBulkModalOpen(false)}
                    onConfirm={confirmBulkDelete}
                />
            )}

            {hostelBedModalOpen && (
                <HostelBedBulkDeleteModal
                    hostelsList={baseData || []}
                    selectedHostelId={selectedHostelForBeds}
                    onSelectHostel={fetchHostelBedBreakdown}
                    hostelSummary={hostelBedSummary}
                    loading={hostelBedLoading}
                    confirmText={hostelBedConfirmText}
                    setConfirmText={setHostelBedConfirmText}
                    deleting={deletingHostelBeds}
                    onNavigateAllocations={() => { setHostelBedModalOpen(false); navigate('/staff/hostel-allocation'); }}
                    onClose={() => setHostelBedModalOpen(false)}
                    onConfirm={confirmHostelBedBulkDelete}
                />
            )}
        </div>
    );
};

const Stat = ({ label, value }) => (
    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
        <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">{label}</p>
        <p className="text-2xl font-black mt-1">{value}</p>
    </div>
);

const TabView = ({ tab, hostelsList, getAuthConfig, onEdit, onDeactivate, onDelete, onBulkDeleteBeds }) => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({ hostel: '', block: '', floor: '', status: '' });

    const endpoint = {
        hostels: '/api/hostel-admin/hostels',
        blocks: '/api/hostel-admin/blocks',
        floors: '/api/hostel-admin/floors',
        rooms: '/api/hostel-admin/rooms',
        beds: '/api/hostel-admin/beds',
    }[tab];

    useEffect(() => {
        const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
        axios.get(`${API}${endpoint}`, {
            ...getAuthConfig(),
            params
        }).then(r => {
            setData(Array.isArray(r.data) ? r.data : []);
        }).catch(e => {
            toast.error(e.response?.data?.message || 'Failed to load records');
        }).finally(() => setLoading(false));
    }, [tab, endpoint, filters]);

    const cols = {
        hostels: ['Name', 'Code', 'Gender', 'Capacity', 'Blocks', 'Floors', 'Rooms', 'Beds', 'Active Alloc', 'Status', 'Actions'],
        blocks: ['Block', 'Code', 'Hostel', 'Floors', 'Status', 'Actions'],
        floors: ['Floor', 'Name', 'Hostel', 'Block', 'Rooms', 'Status', 'Actions'],
        rooms: ['Room', 'Type', 'Floor', 'Hostel', 'Capacity', 'Beds', 'Occupied', 'Status', 'Actions'],
        beds: ['Bed', 'Room', 'Floor', 'Hostel', 'Status', 'Occupant', 'Actions'],
    }[tab];

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex flex-wrap gap-3 items-center">
                <h2 className="text-base font-black text-gray-900 mr-auto">{tab.charAt(0).toUpperCase() + tab.slice(1)} ({data.length})</h2>

                {tab !== 'hostels' && (
                    <FilterSelect
                        options={hostelsList.length ? hostelsList.map(h => ({ _id: h._id, name: h.name })) : data}
                        label="Hostel"
                        value={filters.hostel}
                        onChange={(v) => { setLoading(true); setFilters({ ...filters, hostel: v }); }}
                        param="hostel"
                    />
                )}

                {tab === 'rooms' && (
                    <FilterSelect
                        options={data}
                        label="Block"
                        value={filters.block}
                        onChange={(v) => { setLoading(true); setFilters({ ...filters, block: v }); }}
                        param="block"
                    />
                )}

                {tab === 'beds' && (
                    <button
                        type="button"
                        onClick={() => onBulkDeleteBeds(filters.hostel)}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer active:scale-95 bg-red-600 hover:bg-red-700 text-white shadow-red-600/20"
                        title="Delete all beds for a hostel"
                    >
                        <FaTrash className="text-[10px]" /> Delete All Beds
                    </button>
                )}
            </div>
            {loading ? (
                <div className="p-16 text-center text-gray-400"><div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" /></div>
            ) : data.length === 0 ? (
                <div className="p-16 text-center text-gray-400">
                    <FaBuilding className="mx-auto text-4xl mb-3 text-gray-300" />
                    <p className="text-base font-bold text-gray-700">No {tab} yet</p>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse min-w-[640px]">
                        <thead>
                            <tr className="bg-gray-50/80 text-gray-500 font-black uppercase tracking-wider text-[10px] border-b border-gray-100">
                                {cols.map(c => <th key={c} className="py-3 px-4">{c}</th>)}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                            {data.map(item => (
                                <Row
                                    key={item._id}
                                    tab={tab}
                                    item={item}
                                    onEdit={() => onEdit(item)}
                                    onDeactivate={() => onDeactivate(item)}
                                    onDelete={() => onDelete(item)}
                                />
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

const FilterSelect = ({ options, label, value, onChange, param }) => {
    let items = [];
    if (Array.isArray(options)) {
        if (options.length > 0 && options[0]._id && options[0].name && !options[0].hostel) {
            items = options;
        } else {
            items = [...new Map(options.map(o => [param === 'hostel' ? o.hostel?._id : o.block?._id, param === 'hostel' ? o.hostel?.name : o.block?.name])).entries()]
                .filter(([k, v]) => k && v)
                .map(([k, v]) => ({ _id: k, name: v }));
        }
    }

    return (
        <select value={value} onChange={(e) => onChange(e.target.value)} className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700">
            <option value="">All {label}s</option>
            {items.map(item => <option key={item._id} value={item._id}>{item.name}</option>)}
        </select>
    );
};

const Row = ({ tab, item, onEdit, onDeactivate, onDelete }) => {
    const statusBadge = (st) => (
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${st === 'Active' ? 'bg-green-100 text-green-700' : st === 'Occupied' ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-600'}`}>{st}</span>
    );
    return (
        <tr className="hover:bg-blue-50/50 transition-colors">
            {tab === 'hostels' && (
                <>
                    <Cell bold>{item.name}</Cell>
                    <Cell mono>{item.code}</Cell>
                    <Cell>{item.gender}</Cell>
                    <Cell>{item.capacity}</Cell>
                    <Cell>{item.blockCount}</Cell>
                    <Cell>{item.floorCount}</Cell>
                    <Cell>{item.roomCount}</Cell>
                    <Cell>{item.bedCount}</Cell>
                    <Cell>{item.activeAlloc}</Cell>
                    <Cell>{statusBadge(item.status)}</Cell>
                </>
            )}
            {tab === 'blocks' && (
                <>
                    <Cell bold>{item.name}</Cell>
                    <Cell mono>{item.code}</Cell>
                    <Cell>{item.hostel?.name}</Cell>
                    <Cell>{item.floorCount}</Cell>
                    <Cell>{statusBadge(item.status)}</Cell>
                </>
            )}
            {tab === 'floors' && (
                <>
                    <Cell bold>Floor {item.floorNumber}</Cell>
                    <Cell>{item.floorName || `Floor ${item.floorNumber}`}</Cell>
                    <Cell>{item.hostel?.name}</Cell>
                    <Cell>{item.block?.name}</Cell>
                    <Cell>{item.roomCount}</Cell>
                    <Cell>{statusBadge(item.status)}</Cell>
                </>
            )}
            {tab === 'rooms' && (
                <>
                    <Cell bold>{item.roomNumber}</Cell>
                    <Cell>{item.roomType}</Cell>
                    <Cell>Floor {item.floor?.floorNumber}</Cell>
                    <Cell>{item.hostel?.name}</Cell>
                    <Cell>{item.capacity}</Cell>
                    <Cell>{item.bedCount}</Cell>
                    <Cell>{item.occupiedBeds}</Cell>
                    <Cell>{statusBadge(item.status)}</Cell>
                </>
            )}
            {tab === 'beds' && (
                <>
                    <Cell bold>Bed {item.bedNumber}</Cell>
                    <Cell>{item.room?.roomNumber}</Cell>
                    <Cell>Floor {item.floor?.floorNumber}</Cell>
                    <Cell>{item.hostel?.name}</Cell>
                    <Cell>{statusBadge(item.status)}</Cell>
                    <Cell>{item.occupiedBy ? `${item.occupiedBy.name} (${item.occupiedBy.enrollmentNo})` : '—'}</Cell>
                </>
            )}
            <td className="py-3 px-4">
                <div className="flex items-center gap-1.5">
                    <button type="button" onClick={onEdit} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer" title="Edit">
                        <FaEdit />
                    </button>
                    {(tab === 'rooms' || tab === 'beds') && (
                        <button
                            type="button"
                            onClick={onDeactivate}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${item.status === 'Inactive' ? 'text-amber-600 hover:bg-amber-50' : 'text-gray-500 hover:bg-gray-100'}`}
                            title={item.status === 'Inactive' ? 'Activate' : 'Deactivate'}
                        >
                            <FaBan />
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onDelete}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        title={`Remove ${tab.slice(0, -1)}`}
                    >
                        <FaTrash />
                    </button>
                </div>
            </td>
        </tr>
    );
};

const Cell = ({ children, bold, mono }) => (
    <td className="py-3 px-4">
        <span className={`${bold ? 'font-bold text-gray-900' : ''} ${mono ? 'font-mono text-blue-600' : ''}`}>{children}</span>
    </td>
);

// Individual Item Deletion Confirmation Modal
const ItemDeleteModal = ({ tab, item, dependencies, loading, deleting, onClose, onConfirm }) => {
    if (!item) return null;
    const entityName = tab.slice(0, -1);
    const label = item.name || item.floorName || (item.roomNumber ? `Room ${item.roomNumber}` : item.floorNumber ? `Floor ${item.floorNumber}` : item.bedNumber ? `Bed ${item.bedNumber}` : entityName);

    const hasActiveAlloc = (dependencies?.activeAllocations || 0) > 0 || item.occupiedBy || (tab === 'beds' && item.status === 'Occupied');

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-gray-100 animate-in fade-in zoom-in-95 duration-150" onClick={(e) => e.stopPropagation()}>
                <div className="p-5 bg-gradient-to-r from-red-600 to-rose-700 text-white flex justify-between items-center">
                    <div className="flex items-center gap-2">
                        <FaExclamationTriangle className="text-xl text-yellow-300" />
                        <div>
                            <span className="text-[10px] font-black uppercase tracking-widest text-red-200">Remove Infrastructure</span>
                            <h3 className="text-lg font-black mt-0.5">Remove {label}?</h3>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-all cursor-pointer">
                        <FaTimes size={16} />
                    </button>
                </div>

                <div className="p-6 space-y-4">
                    {loading ? (
                        <div className="py-8 text-center text-gray-400">
                            <div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                            <p className="text-xs font-semibold">Verifying dependencies...</p>
                        </div>
                    ) : hasActiveAlloc ? (
                        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-red-700 text-xs space-y-2">
                            <div className="flex items-center gap-2 font-bold text-red-800 text-sm">
                                <FaExclamationCircle className="text-base" /> Active Allocations Detected
                            </div>
                            <p>
                                This {entityName} cannot be removed because it has active student allocations ({dependencies?.activeAllocations || 1} student(s) currently allocated).
                            </p>
                            <p className="font-semibold text-red-900">
                                Please reassign/remove the active allocations before deleting this infrastructure.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <p className="text-sm font-medium text-gray-700">
                                Are you sure you want to permanently remove <strong className="text-gray-900">{label}</strong>?
                            </p>

                            {dependencies && (
                                <div className="bg-gray-50 rounded-2xl p-4 text-xs text-gray-600 space-y-1.5 border border-gray-100">
                                    <p className="font-bold text-gray-800 uppercase text-[10px] tracking-wider mb-2">Scope of Removal:</p>
                                    {dependencies.blocks > 0 && <p className="flex items-center gap-2">• <strong>{dependencies.blocks}</strong> block(s)</p>}
                                    {dependencies.floors > 0 && <p className="flex items-center gap-2">• <strong>{dependencies.floors}</strong> floor(s)</p>}
                                    {dependencies.rooms > 0 && <p className="flex items-center gap-2">• <strong>{dependencies.rooms}</strong> room(s)</p>}
                                    {dependencies.beds > 0 && <p className="flex items-center gap-2">• <strong>{dependencies.beds}</strong> bed(s)</p>}
                                    <p className="text-[11px] text-gray-500 italic mt-2">All child records belonging exclusively to this {entityName} will be permanently removed.</p>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={loading || hasActiveAlloc || deleting}
                            onClick={onConfirm}
                            className="flex items-center gap-1.5 px-5 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-red-600/20 cursor-pointer"
                        >
                            {deleting ? 'Removing...' : `Remove ${entityName}`}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Bulk Infrastructure Deletion Modal ("Remove All Infrastructure")
const BulkDeleteModal = ({ summary, loading, confirmText, setConfirmText, deleting, onNavigateAllocations, onClose, onConfirm }) => {
    const hasActiveAlloc = (summary?.activeAllocations || 0) > 0;
    const isConfirmValid = confirmText.trim() === 'REMOVE ALL';

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden border border-red-200 animate-in fade-in zoom-in-95 duration-150" onClick={(e) => e.stopPropagation()}>
                <div className="p-6 bg-gradient-to-r from-red-700 via-rose-700 to-red-900 text-white flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <FaExclamationTriangle className="text-2xl text-yellow-300" />
                        <div>
                            <span className="text-[10px] font-black uppercase tracking-widest text-red-200">Destructive Bulk Action</span>
                            <h3 className="text-xl font-black mt-0.5">Remove All Hostel Infrastructure</h3>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-all cursor-pointer">
                        <FaTimes size={18} />
                    </button>
                </div>

                <div className="p-6 space-y-4">
                    {loading ? (
                        <div className="py-12 text-center text-gray-400">
                            <div className="w-8 h-8 border-4 border-red-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                            <p className="text-xs font-semibold">Calculating live infrastructure breakdown...</p>
                        </div>
                    ) : (
                        <>
                            {/* Breakdown Card */}
                            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-xs space-y-2">
                                <p className="font-bold text-gray-800 uppercase text-[10px] tracking-wider mb-2">Live Infrastructure Breakdown:</p>
                                <div className="grid grid-cols-3 gap-2 text-center font-bold text-gray-700">
                                    <div className="bg-white p-2.5 rounded-xl border border-gray-100">
                                        <span className="text-gray-400 text-[10px] block font-semibold">Hostels</span>
                                        <span className="text-base text-gray-900">{summary?.hostels ?? 0}</span>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-xl border border-gray-100">
                                        <span className="text-gray-400 text-[10px] block font-semibold">Blocks</span>
                                        <span className="text-base text-gray-900">{summary?.blocks ?? 0}</span>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-xl border border-gray-100">
                                        <span className="text-gray-400 text-[10px] block font-semibold">Floors</span>
                                        <span className="text-base text-gray-900">{summary?.floors ?? 0}</span>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-xl border border-gray-100">
                                        <span className="text-gray-400 text-[10px] block font-semibold">Rooms</span>
                                        <span className="text-base text-gray-900">{summary?.rooms ?? 0}</span>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-xl border border-gray-100">
                                        <span className="text-gray-400 text-[10px] block font-semibold">Beds</span>
                                        <span className="text-base text-gray-900">{summary?.beds ?? 0}</span>
                                    </div>
                                    <div className={`p-2.5 rounded-xl border ${hasActiveAlloc ? 'bg-red-50 border-red-200 text-red-700' : 'bg-green-50 border-green-200 text-green-700'}`}>
                                        <span className="text-[10px] block font-semibold">Active Allocations</span>
                                        <span className="text-base">{summary?.activeAllocations ?? 0}</span>
                                    </div>
                                </div>
                            </div>

                            {hasActiveAlloc ? (
                                <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-red-800 text-xs space-y-3">
                                    <div className="flex items-center gap-2 font-bold text-sm">
                                        <FaExclamationCircle className="text-base text-red-600" /> Bulk Removal Blocked by Active Allocations
                                    </div>
                                    <p>
                                        Bulk removal is unavailable because <strong>{summary?.activeAllocations}</strong> student(s) currently have active hostel allocations.
                                    </p>
                                    <p className="text-gray-600">
                                        To protect student residency records, all active student allocations must be released before deleting the infrastructure.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={onNavigateAllocations}
                                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs transition-all shadow cursor-pointer"
                                    >
                                        <FaUserGraduate /> Manage & Release Allocations <FaArrowRight className="text-[10px]" />
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-xs text-amber-900">
                                        <p className="font-bold flex items-center gap-1.5 mb-1">
                                            <FaExclamationTriangle className="text-amber-600" /> Caution: Irreversible Action
                                        </p>
                                        <p>
                                            This will permanently delete all Hostels, Blocks, Floors, Rooms, and Beds. Student accounts, fees, and general academic data will remain safe.
                                        </p>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="block text-[11px] font-bold uppercase text-gray-600">
                                            Type <strong className="text-red-700 font-mono">REMOVE ALL</strong> to confirm:
                                        </label>
                                        <input
                                            type="text"
                                            value={confirmText}
                                            onChange={(e) => setConfirmText(e.target.value)}
                                            placeholder="REMOVE ALL"
                                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm font-mono font-bold text-gray-900 focus:bg-white focus:border-red-500 focus:ring-1 focus:ring-red-500"
                                        />
                                    </div>
                                </div>
                            )}
                        </>
                    )}

                    <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={loading || hasActiveAlloc || !isConfirmValid || deleting}
                            onClick={onConfirm}
                            className="flex items-center gap-2 px-6 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-lg shadow-red-600/30 cursor-pointer"
                        >
                            {deleting ? 'Removing All...' : 'Delete All Infrastructure'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Modal for Deleting ALL Beds for a Specific Hostel
const HostelBedBulkDeleteModal = ({
    hostelsList,
    selectedHostelId,
    onSelectHostel,
    hostelSummary,
    loading,
    confirmText,
    setConfirmText,
    deleting,
    onNavigateAllocations,
    onClose,
    onConfirm
}) => {
    const hasActiveAlloc = (hostelSummary?.occupiedBeds || 0) > 0 || (hostelSummary?.activeAllocations || 0) > 0;
    const isConfirmValid = confirmText.trim() === 'DELETE ALL BEDS';

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden border border-red-200 animate-in fade-in zoom-in-95 duration-150" onClick={(e) => e.stopPropagation()}>
                <div className="p-6 bg-gradient-to-r from-red-600 via-rose-700 to-red-800 text-white flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <FaExclamationTriangle className="text-2xl text-yellow-300" />
                        <div>
                            <span className="text-[10px] font-black uppercase tracking-widest text-red-200">Hostel Bed Bulk Action</span>
                            <h3 className="text-xl font-black mt-0.5">Delete All Beds: {hostelSummary?.hostelName || 'Hostel'}</h3>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-all cursor-pointer">
                        <FaTimes size={18} />
                    </button>
                </div>

                <div className="p-6 space-y-4">
                    {/* Hostel selector if multiple hostels exist */}
                    {hostelsList && hostelsList.length > 1 && (
                        <div className="bg-gray-50 border border-gray-200 p-3 rounded-2xl flex items-center justify-between gap-3">
                            <label className="text-xs font-bold text-gray-700 whitespace-nowrap">Select Hostel:</label>
                            <select
                                value={selectedHostelId || ''}
                                onChange={(e) => onSelectHostel(e.target.value)}
                                className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-xl text-xs font-semibold text-gray-900"
                            >
                                {hostelsList.map(h => (
                                    <option key={h._id} value={h._id}>{h.name} ({h.code})</option>
                                ))}
                            </select>
                        </div>
                    )}

                    {loading ? (
                        <div className="py-12 text-center text-gray-400">
                            <div className="w-8 h-8 border-4 border-red-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                            <p className="text-xs font-semibold">Calculating hostel bed breakdown...</p>
                        </div>
                    ) : (
                        <>
                            {/* Summary Card */}
                            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-xs space-y-2">
                                <p className="font-bold text-gray-800 uppercase text-[10px] tracking-wider mb-2">
                                    Bed Breakdown for {hostelSummary?.hostelName}:
                                </p>
                                <div className="grid grid-cols-3 gap-2 text-center font-bold text-gray-700">
                                    <div className="bg-white p-2.5 rounded-xl border border-gray-100">
                                        <span className="text-gray-400 text-[10px] block font-semibold">Total Beds</span>
                                        <span className="text-base text-gray-900">{hostelSummary?.totalBeds ?? 0}</span>
                                    </div>
                                    <div className={`p-2.5 rounded-xl border ${hasActiveAlloc ? 'bg-red-50 border-red-200 text-red-700' : 'bg-gray-50 border-gray-100'}`}>
                                        <span className="text-[10px] block font-semibold">Occupied Beds</span>
                                        <span className="text-base">{hostelSummary?.occupiedBeds ?? 0}</span>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-xl border border-gray-100">
                                        <span className="text-gray-400 text-[10px] block font-semibold">Available Beds</span>
                                        <span className="text-base text-green-700">{hostelSummary?.availableBeds ?? 0}</span>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-xl border border-gray-100">
                                        <span className="text-gray-400 text-[10px] block font-semibold">Rooms Affected</span>
                                        <span className="text-base text-gray-900">{hostelSummary?.roomsAffected ?? 0}</span>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-xl border border-gray-100">
                                        <span className="text-gray-400 text-[10px] block font-semibold">Floors Affected</span>
                                        <span className="text-base text-gray-900">{hostelSummary?.floorsAffected ?? 0}</span>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-xl border border-gray-100">
                                        <span className="text-gray-400 text-[10px] block font-semibold">Blocks Affected</span>
                                        <span className="text-base text-gray-900">{hostelSummary?.blocksAffected ?? 0}</span>
                                    </div>
                                </div>
                            </div>

                            {hasActiveAlloc ? (
                                <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-red-800 text-xs space-y-3">
                                    <div className="flex items-center gap-2 font-bold text-sm">
                                        <FaExclamationCircle className="text-base text-red-600" /> Bed Deletion Blocked by Active Allocations
                                    </div>
                                    <p>
                                        Cannot delete all beds because <strong>{hostelSummary?.occupiedBeds}</strong> bed(s) in {hostelSummary?.hostelName} are currently occupied or linked to active hostel allocations.
                                    </p>
                                    <p className="text-gray-600">
                                        Please release or reassign these active allocations before deleting the beds.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={onNavigateAllocations}
                                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs transition-all shadow cursor-pointer"
                                    >
                                        <FaUserGraduate /> Manage & Release Allocations <FaArrowRight className="text-[10px]" />
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-xs text-amber-900">
                                        <p className="font-bold flex items-center gap-1.5 mb-1">
                                            <FaExclamationTriangle className="text-amber-600" /> Caution: Irreversible Action
                                        </p>
                                        <p>
                                            This action will permanently remove all {hostelSummary?.totalBeds} beds belonging to <strong>{hostelSummary?.hostelName}</strong> across all {hostelSummary?.roomsAffected} room(s). Hostels, blocks, floors, and rooms will remain intact.
                                        </p>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="block text-[11px] font-bold uppercase text-gray-600">
                                            Type <strong className="text-red-700 font-mono">DELETE ALL BEDS</strong> to confirm:
                                        </label>
                                        <input
                                            type="text"
                                            value={confirmText}
                                            onChange={(e) => setConfirmText(e.target.value)}
                                            placeholder="DELETE ALL BEDS"
                                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm font-mono font-bold text-gray-900 focus:bg-white focus:border-red-500 focus:ring-1 focus:ring-red-500"
                                        />
                                    </div>
                                </div>
                            )}
                        </>
                    )}

                    <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={loading || hasActiveAlloc || !isConfirmValid || deleting}
                            onClick={onConfirm}
                            className="flex items-center gap-2 px-6 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-lg shadow-red-600/30 cursor-pointer"
                        >
                            {deleting ? 'Deleting Beds...' : 'Delete All Beds'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

const FormModal = ({ tab, editing, getAuthConfig, onClose, onSubmit, saving }) => {
    const [hostels, setHostels] = useState([]);
    const [blocks, setBlocks] = useState([]);
    const [floors, setFloors] = useState([]);
    const [rooms, setRooms] = useState([]);
    const [form, setForm] = useState({});

    useEffect(() => { fetchOptions(); }, [tab]);

    const fetchOptions = async () => {
        try {
            const [h, b, f, r] = await Promise.all([
                axios.get(`${API}/api/hostel-admin/hostels`, getAuthConfig()),
                axios.get(`${API}/api/hostel-admin/blocks`, getAuthConfig()),
                axios.get(`${API}/api/hostel-admin/floors`, getAuthConfig()),
                axios.get(`${API}/api/hostel-admin/rooms`, getAuthConfig()),
            ]);
            setHostels(h.data || []);
            setBlocks(b.data || []);
            setFloors(f.data || []);
            setRooms(r.data || []);
            setForm(editing ? { ...editing, hostel: editing.hostel?._id || editing.hostel || '', block: editing.block?._id || editing.block || '', floor: editing.floor?._id || editing.floor || '', room: editing.room?._id || editing.room || '' } : {});
        } catch {
            toast.error('Failed to load options');
        }
    };

    const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

    const input = (k, label, ph, type = 'text', req = true) => (
        <div>
            <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">{label} {req && '*'}</label>
            <input type={type} value={form[k] || ''} onChange={set(k)} required={req} placeholder={ph}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700" />
        </div>
    );

    const select = (k, label, options, opts, req = true) => (
        <div>
            <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">{label} {req && '*'}</label>
            <select value={form[k] || ''} onChange={(e) => { const v = e.target.value; setForm({ ...form, [k]: v }); if (k === 'hostel') setForm(f => ({ ...f, block: '', floor: '' })); if (k === 'block') setForm(f => ({ ...f, floor: '' })); }} required={req} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700">
                <option value="">Select {label}</option>
                {(Array.isArray(options) ? options : []).map(o => {
                    const item = opts(o, form) || {};
                    return <option key={item._id} value={item._id}>{item.name || item.floorName || `Floor ${item.floorNumber}` || item.roomNumber}</option>;
                })}
            </select>
        </div>
    );

    const renderBody = () => {
        switch (tab) {
            case 'hostels':
                return (<>
                    <div className="grid grid-cols-2 gap-3">
                        {input('name', 'Hostel Name', 'e.g. Sardar Bhawan')}
                        {input('code', 'Code', 'e.g. SB')}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div><label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Gender *</label>
                            <select value={form.gender || ''} onChange={set('gender')} required className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700">
                                <option value="">Select</option>
                                <option>Boys Hostel</option><option>Girls Hostel</option>
                            </select></div>
                        {input('capacity', 'Capacity (beds)', 'e.g. 240', 'number', true)}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        {input('locationArea', 'Location Area', 'Main Campus', 'text', false)}
                        <div><label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Status</label>
                            <select value={form.status || 'Active'} onChange={set('status')} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700">
                                <option>Active</option><option>Inactive</option>
                            </select></div>
                    </div>
                    {input('description', 'Description', 'Optional', 'text', false)}
                </>);
            case 'blocks':
                return (<>
                    {select('hostel', 'Hostel', hostels, (o) => o)}
                    <div className="grid grid-cols-2 gap-3">
                        {input('name', 'Block Name', 'e.g. Block A')}
                        {input('code', 'Code', 'e.g. A', 'text', false)}
                    </div>
                    {input('description', 'Description', 'Optional', 'text', false)}
                    <div><label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Status</label>
                        <select value={form.status || 'Active'} onChange={set('status')} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700">
                            <option>Active</option><option>Inactive</option>
                        </select></div>
                </>);
            case 'floors':
                return (<>
                    {select('hostel', 'Hostel', hostels, (o) => o)}
                    {select('block', 'Block', blocks.filter(b => !form.hostel || b.hostel?._id === form.hostel || b.hostel === form.hostel), (o) => o)}
                    <div className="grid grid-cols-2 gap-3">
                        {input('floorNumber', 'Floor Number', 'e.g. 6', 'number')}
                        {input('floorName', 'Floor Name', 'e.g. Sixth Floor', 'text', false)}
                    </div>
                    <div><label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Status</label>
                        <select value={form.status || 'Active'} onChange={set('status')} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700">
                            <option>Active</option><option>Inactive</option>
                        </select></div>
                </>);
            case 'rooms':
                return (<>
                    {select('hostel', 'Hostel', hostels, (o) => o)}
                    {select('block', 'Block', blocks.filter(b => !form.hostel || b.hostel?._id === form.hostel || b.hostel === form.hostel), (o) => o)}
                    {select('floor', 'Floor', floors.filter(f => !form.block || f.block?._id === form.block || f.block === form.block), (o) => ({ ...o, name: `Floor ${o.floorNumber}` }))}
                    <div className="grid grid-cols-2 gap-3">
                        {input('roomNumber', 'Room Number', 'e.g. 616')}
                        {input('capacity', 'Capacity (beds)', 'e.g. 2', 'number')}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div><label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Room Type</label>
                            <select value={form.roomType || 'Shared'} onChange={set('roomType')} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700">
                                <option>Shared</option><option>Private</option><option>Dormitory</option>
                            </select></div>
                        <div><label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Status</label>
                            <select value={form.status || 'Active'} onChange={set('status')} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700">
                                <option>Active</option><option>Inactive</option>
                            </select></div>
                    </div>
                </>);
            case 'beds':
                return (<>
                    {select('room', 'Room', rooms, (o) => ({ ...o, name: o.roomNumber }))}
                    {input('bedNumber', 'Bed Number', 'e.g. 1')}
                </>);
        }
    };

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150" onClick={(e) => e.stopPropagation()}>
                <div className="p-5 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex justify-between items-center">
                    <div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-blue-100">Hostel Infrastructure</span>
                        <h3 className="text-lg font-black mt-0.5">{editing ? `Edit ${tab.slice(0, -1)}` : `Create ${tab.slice(0, -1)}`}</h3>
                    </div>
                    <button type="button" onClick={onClose} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-all cursor-pointer"><FaTimes size={16} /></button>
                </div>
                <form onSubmit={(e) => { e.preventDefault(); onSubmit({ ...form }); }} className="p-6 bg-gray-50/50 space-y-4 max-h-[70vh] overflow-y-auto">
                    {renderBody()}
                    <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer">Cancel</button>
                        <button type="submit" disabled={saving} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all cursor-pointer">
                            {saving ? 'Saving...' : editing ? 'Save' : 'Create'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default HostelInfrastructure;