import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSync, FaBuilding, FaLayerGroup, FaDoorOpen, FaBed, FaPlus, FaTimes,
    FaExclamationTriangle, FaEdit, FaBan, FaUniversity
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
    const [tab, setTab] = useState('hostels');
    const [auth, setAuth] = useState(null);
    const [baseData, setBaseData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [saving, setSaving] = useState(false);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchAll = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await axios.get(`${API}/api/hostel-admin/hostels`, config);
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
                await axios.put(`${API}/api/hostel-admin/${tab}/${editing._id}`, payload, config);
                toast.success(`${tab.slice(0, -1)} updated`);
            } else {
                await axios.post(`${API}/api/hostel-admin/${tab}`, payload, config);
                toast.success(`${tab.slice(0, -1)} created`);
            }
            setFormOpen(false);
            fetchAll();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Save failed');
        } finally {
            setSaving(false);
        }
    };

    const deactivate = async (item) => {
        if (!window.confirm(`Deactivate this ${tab.slice(0, -1)}?`)) return;
        try {
            await axios.patch(`${API}/api/hostel-admin/${tab}/${item._id}/deactivate`, {}, config);
            toast.success('Deactivated');
            fetchAll();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Action failed');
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
                <div className="flex gap-2">
                    <button onClick={fetchAll} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm font-bold transition-all">
                        <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                    <button onClick={openCreate} className="flex items-center gap-2 px-5 py-3 bg-white text-blue-700 hover:bg-blue-50 rounded-2xl text-sm font-bold transition-all shadow">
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
                <button key={t.id} onClick={() => { setTab(t.id); }} className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${tab === t.id ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20' : 'text-gray-600 hover:bg-gray-100'}`}>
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
                    key={tab}
                    tab={tab}
                    config={config}
                    onEdit={openEdit}
                    onDeactivate={deactivate}
                />
            )}

            {formOpen && (
                <FormModal
                    tab={tab}
                    editing={editing}
                    config={config}
                    onClose={() => setFormOpen(false)}
                    onSubmit={submit}
                    saving={saving}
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

const TabView = ({ tab, config, onEdit, onDeactivate }) => {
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
            ...config,
            params
        }).then(r => {
            setData(Array.isArray(r.data) ? r.data : []);
        }).catch(e => {
            toast.error(e.response?.data?.message || 'Failed to load records');
        }).finally(() => setLoading(false));
        // eslint-disable-next-line react-hooks/exhaustive-deps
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
                {tab !== 'hostels' && <FilterSelect options={data} label="Hostel" value={filters.hostel} onChange={(v) => { setLoading(true); setFilters({ ...filters, hostel: v }); }} param="hostel" />}
                {tab === 'rooms' && <FilterSelect options={data} label="Block" value={filters.block} onChange={(v) => { setLoading(true); setFilters({ ...filters, block: v }); }} param="block" />}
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
                            {data.map(item => <Row key={item._id} tab={tab} item={item} onEdit={() => onEdit(item)} onDeactivate={() => onDeactivate(item)} />)}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

const FilterSelect = ({ options, label, value, onChange, param }) => (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700">
        <option value="">All {label}s</option>
        {[...new Map(options.map(o => [param === 'hostel' ? o.hostel?._id : o.block?._id, param === 'hostel' ? o.hostel?.name : o.block?.name])).entries()]
            .filter(([k, v]) => k && v)
            .map(([k, v]) => <option key={k} value={k}>{v}</option>)}
    </select>
);

const Row = ({ tab, item, onEdit, onDeactivate }) => {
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
                    <Cell>{item.floorName}</Cell>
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
                <div className="flex gap-1.5">
                    <button onClick={onEdit} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg" title="Edit"><FaEdit /></button>
                    {['Active', 'Available'].includes(item.status) && !item.occupiedBy && (
                        <button onClick={onDeactivate} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg" title="Deactivate"><FaBan /></button>
                    )}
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

const FormModal = ({ tab, editing, config, onClose, onSubmit, saving }) => {
    const [hostels, setHostels] = useState([]);
    const [blocks, setBlocks] = useState([]);
    const [floors, setFloors] = useState([]);
    const [rooms, setRooms] = useState([]);
    const [form, setForm] = useState({});

    useEffect(() => { fetchOptions(); }, [tab]);

    const fetchOptions = async () => {
        try {
            const [h, b, f, r] = await Promise.all([
                axios.get(`${API}/api/hostel-admin/hostels`, config),
                axios.get(`${API}/api/hostel-admin/blocks`, config),
                axios.get(`${API}/api/hostel-admin/floors`, config),
                axios.get(`${API}/api/hostel-admin/rooms`, config),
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
            <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden">
                <div className="p-5 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex justify-between items-center">
                    <div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-blue-100">Hostel Infrastructure</span>
                        <h3 className="text-lg font-black mt-0.5">{editing ? `Edit ${tab.slice(0, -1)}` : `Create ${tab.slice(0, -1)}`}</h3>
                    </div>
                    <button onClick={onClose} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-all"><FaTimes size={16} /></button>
                </div>
                <form onSubmit={(e) => { e.preventDefault(); onSubmit({ ...form }); }} className="p-6 bg-gray-50/50 space-y-4 max-h-[70vh] overflow-y-auto">
                    {renderBody()}
                    <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold transition-all">Cancel</button>
                        <button type="submit" disabled={saving} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all">
                            {saving ? 'Saving...' : editing ? 'Save' : 'Create'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default HostelInfrastructure;