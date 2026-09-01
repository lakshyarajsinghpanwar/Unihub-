import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBoxOpen, FaPlus, FaSearch, FaFilter, FaCheckCircle,
    FaHandshake, FaTimes, FaMapMarkerAlt, FaCalendarAlt,
    FaUser, FaSpinner
} from 'react-icons/fa';

const API_BASE = 'http://localhost:5001/api/security';

const LostFound = () => {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [categoryFilter, setCategoryFilter] = useState('ALL');
    const [showModal, setShowModal] = useState(false);
    const [selectedItem, setSelectedItem] = useState(null);
    const [showHandoverModal, setShowHandoverModal] = useState(false);
    const [handoverData, setHandoverData] = useState({
        claimantName: '',
        claimantContact: '',
        claimantIdProof: '',
        handoverRemarks: ''
    });
    const [processingHandover, setProcessingHandover] = useState(false);

    const [form, setForm] = useState({
        itemName: '',
        category: 'Electronics & Gadgets',
        foundLocation: '',
        foundDate: new Date().toISOString().split('T')[0],
        foundTime: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
        description: '',
        finderName: '',
        finderContact: '',
        status: 'Held in Security Office'
    });

    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };

    const fetchItems = useCallback(async () => {
        try {
            setLoading(true);
            const params = {};
            if (statusFilter !== 'ALL') params.status = statusFilter;
            if (categoryFilter !== 'ALL') params.category = categoryFilter;
            if (search) params.search = search;

            const res = await axios.get(`${API_BASE}/lost-found`, { ...authConfig, params });
            setItems(res.data);
        } catch (error) {
            console.error('Failed to fetch lost & found items:', error);
            toast.error(error.response?.data?.message || 'Failed to load lost & found items');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, categoryFilter, search]);

    useEffect(() => {
        fetchItems();
    }, [fetchItems]);

    const handleCreateItem = async (e) => {
        e.preventDefault();
        if (!form.itemName || !form.foundLocation || !form.description) {
            toast.error('Please fill in item name, found location, and description');
            return;
        }

        try {
            await axios.post(`${API_BASE}/lost-found`, form, authConfig);
            toast.success(`Lost & found item "${form.itemName}" registered in custody`);
            setShowModal(false);
            setForm({
                itemName: '',
                category: 'Electronics & Gadgets',
                foundLocation: '',
                foundDate: new Date().toISOString().split('T')[0],
                foundTime: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
                description: '',
                finderName: '',
                finderContact: '',
                status: 'Held in Security Office'
            });
            fetchItems();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to register item');
        }
    };

    const handleHandover = async (e) => {
        e.preventDefault();
        if (!handoverData.claimantName || !handoverData.claimantContact) {
            toast.error('Please specify claimant name and contact');
            return;
        }

        try {
            setProcessingHandover(true);
            await axios.patch(`${API_BASE}/lost-found/${selectedItem._id}`, {
                status: 'Claimed',
                claimantName: handoverData.claimantName,
                claimantContact: handoverData.claimantContact,
                claimantIdProof: handoverData.claimantIdProof,
                handoverRemarks: handoverData.handoverRemarks
            }, authConfig);
            toast.success(`Item handed over to ${handoverData.claimantName}`);
            setShowHandoverModal(false);
            setHandoverData({
                claimantName: '',
                claimantContact: '',
                claimantIdProof: '',
                handoverRemarks: ''
            });
            fetchItems();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to process handover');
        } finally {
            setProcessingHandover(false);
        }
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'Held in Security Office': return 'bg-amber-100 text-amber-800 border-amber-300';
            case 'Found': return 'bg-blue-100 text-blue-800 border-blue-300';
            case 'Claim Pending': return 'bg-purple-100 text-purple-800 border-purple-300';
            case 'Claimed': return 'bg-emerald-100 text-emerald-800 border-emerald-300';
            case 'Returned': return 'bg-teal-100 text-teal-800 border-teal-300';
            case 'Archived': return 'bg-gray-100 text-gray-800 border-gray-300';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                        <span className="p-2.5 bg-teal-50 text-teal-600 rounded-xl">
                            <FaBoxOpen />
                        </span>
                        Lost & Found Custody Portal
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Catalog recovered articles, verify claims with ID verification, and record custody handovers.
                    </p>
                </div>
                <button
                    onClick={() => setShowModal(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-xl shadow-sm transition-all hover:shadow"
                >
                    <FaPlus className="text-sm" />
                    Register Found Item
                </button>
            </div>

            {/* Filters */}
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div className="relative">
                    <FaSearch className="absolute left-3.5 top-3.5 text-gray-400 text-xs" />
                    <input
                        type="text"
                        placeholder="Search item, location, claimant..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                </div>
                <div>
                    <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                        <option value="ALL">All Categories</option>
                        <option value="Electronics & Gadgets">Electronics & Gadgets</option>
                        <option value="Identity Cards & Wallets">Identity Cards & Wallets</option>
                        <option value="Keys & Locks">Keys & Locks</option>
                        <option value="Books & Stationery">Books & Stationery</option>
                        <option value="Clothing & Accessories">Clothing & Accessories</option>
                        <option value="Bags & Backpacks">Bags & Backpacks</option>
                        <option value="Watches & Jewelry">Watches & Jewelry</option>
                        <option value="Documents & Certificates">Documents & Certificates</option>
                        <option value="Other">Other</option>
                    </select>
                </div>
                <div>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 font-semibold"
                    >
                        <option value="ALL">All Statuses</option>
                        <option value="Held in Security Office">Held in Custody</option>
                        <option value="Found">Found</option>
                        <option value="Claim Pending">Claim Pending</option>
                        <option value="Claimed">Claimed / Handed Over</option>
                    </select>
                </div>
            </div>

            {/* Items Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {loading ? (
                    <div className="col-span-full p-12 text-center text-gray-500 bg-white rounded-2xl shadow-sm flex flex-col items-center gap-3">
                        <FaSpinner className="animate-spin text-2xl text-teal-600" />
                        <span>Loading custody catalog...</span>
                    </div>
                ) : items.length === 0 ? (
                    <div className="col-span-full p-12 text-center text-gray-500 bg-white rounded-2xl shadow-sm border border-gray-100">
                        <FaBoxOpen className="text-4xl text-gray-300 mx-auto mb-3" />
                        <p className="font-medium text-gray-700">No items found</p>
                        <p className="text-sm text-gray-400 mt-1">There are no matching items currently logged in custody.</p>
                    </div>
                ) : (
                    items.map((it) => (
                        <div
                            key={it._id}
                            className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow"
                        >
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="font-mono font-bold text-xs text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                                        {it.itemNumber}
                                    </span>
                                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getStatusBadge(it.status)}`}>
                                        {it.status}
                                    </span>
                                </div>

                                <h3 className="text-base font-bold text-gray-900 leading-snug">{it.itemName}</h3>
                                <span className="inline-block bg-gray-100 text-gray-700 text-xs px-2 py-0.5 rounded font-medium">
                                    {it.category}
                                </span>

                                <p className="text-gray-600 text-xs line-clamp-2 leading-relaxed">{it.description}</p>

                                <div className="space-y-1 text-xs text-gray-500 pt-2 border-t border-gray-100">
                                    <div className="flex items-center gap-1.5">
                                        <FaMapMarkerAlt className="text-red-400 text-[11px]" />
                                        <span>Found at: <strong>{it.foundLocation}</strong></span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <FaCalendarAlt className="text-blue-400 text-[11px]" />
                                        <span>Date: {new Date(it.foundDate).toLocaleDateString('en-IN')} {it.foundTime ? `(${it.foundTime})` : ''}</span>
                                    </div>
                                    {it.finderName && (
                                        <div className="flex items-center gap-1.5">
                                            <FaUser className="text-gray-400 text-[11px]" />
                                            <span>Turned in by: {it.finderName} {it.finderContact ? `(${it.finderContact})` : ''}</span>
                                        </div>
                                    )}
                                </div>

                                {it.status === 'Claimed' && it.claimantName && (
                                    <div className="bg-emerald-50 text-emerald-900 p-2.5 rounded-xl text-xs border border-emerald-200 mt-2">
                                        <div><strong>Claimed by:</strong> {it.claimantName}</div>
                                        <div className="text-[10px] text-emerald-700">Contact: {it.claimantContact} | ID: {it.claimantIdProof || 'Verified'}</div>
                                    </div>
                                )}
                            </div>

                            {it.status !== 'Claimed' && it.status !== 'Returned' && (
                                <div className="pt-2">
                                    <button
                                        onClick={() => {
                                            setSelectedItem(it);
                                            setShowHandoverModal(true);
                                        }}
                                        className="w-full py-2 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                                    >
                                        <FaHandshake />
                                        Process Claim & Handover
                                    </button>
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>

            {/* Register Item Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-xl rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-teal-50/50">
                            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                <FaBoxOpen className="text-teal-600" />
                                Register Recovered Item in Custody
                            </h2>
                            <button
                                onClick={() => setShowModal(false)}
                                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg"
                            >
                                <FaTimes />
                            </button>
                        </div>
                        <form onSubmit={handleCreateItem} className="p-6 space-y-4 overflow-y-auto flex-1 text-sm">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="md:col-span-2">
                                    <label className="block font-semibold text-gray-700 mb-1">Item Name *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Dell Laptop Charger, Black Wallet, Silver Watch"
                                        value={form.itemName}
                                        onChange={(e) => setForm({ ...form, itemName: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Category *</label>
                                    <select
                                        value={form.category}
                                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                                    >
                                        <option value="Electronics & Gadgets">Electronics & Gadgets</option>
                                        <option value="Identity Cards & Wallets">Identity Cards & Wallets</option>
                                        <option value="Keys & Locks">Keys & Locks</option>
                                        <option value="Books & Stationery">Books & Stationery</option>
                                        <option value="Clothing & Accessories">Clothing & Accessories</option>
                                        <option value="Bags & Backpacks">Bags & Backpacks</option>
                                        <option value="Watches & Jewelry">Watches & Jewelry</option>
                                        <option value="Documents & Certificates">Documents & Certificates</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Found Location *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Library 2nd Floor, Room 302, Cafeteria"
                                        value={form.foundLocation}
                                        onChange={(e) => setForm({ ...form, foundLocation: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Date Found *</label>
                                    <input
                                        type="date"
                                        required
                                        value={form.foundDate}
                                        onChange={(e) => setForm({ ...form, foundDate: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Time Found</label>
                                    <input
                                        type="text"
                                        value={form.foundTime}
                                        onChange={(e) => setForm({ ...form, foundTime: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block font-semibold text-gray-700 mb-1">Physical Description *</label>
                                    <textarea
                                        required
                                        rows={2}
                                        placeholder="Color, brand, distinguishing marks, condition, contents..."
                                        value={form.description}
                                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Turned in By (Finder Name)</label>
                                    <input
                                        type="text"
                                        placeholder="Name of person who found it"
                                        value={form.finderName}
                                        onChange={(e) => setForm({ ...form, finderName: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-gray-700 mb-1">Finder Contact Phone</label>
                                    <input
                                        type="text"
                                        placeholder="Mobile number"
                                        value={form.finderContact}
                                        onChange={(e) => setForm({ ...form, finderContact: e.target.value })}
                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                                    />
                                </div>
                            </div>
                            <div className="pt-4 flex justify-end gap-3 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-xl shadow-sm"
                                >
                                    Register Item
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Handover Modal */}
            {showHandoverModal && selectedItem && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl p-6 space-y-4">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <div>
                                <span className="text-xs font-mono font-bold text-teal-600">{selectedItem.itemNumber}</span>
                                <h3 className="text-lg font-bold text-gray-900">Handover: {selectedItem.itemName}</h3>
                            </div>
                            <button
                                onClick={() => setShowHandoverModal(false)}
                                className="text-gray-400 hover:text-gray-600"
                            >
                                <FaTimes />
                            </button>
                        </div>
                        <form onSubmit={handleHandover} className="space-y-3 text-sm">
                            <div>
                                <label className="block font-semibold text-gray-700 mb-1">Claimant Full Name *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="Name of owner receiving item"
                                    value={handoverData.claimantName}
                                    onChange={(e) => setHandoverData({ ...handoverData, claimantName: e.target.value })}
                                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="block font-semibold text-gray-700 mb-1">Claimant Contact Phone *</label>
                                <input
                                    type="tel"
                                    required
                                    placeholder="Mobile number"
                                    value={handoverData.claimantContact}
                                    onChange={(e) => setHandoverData({ ...handoverData, claimantContact: e.target.value })}
                                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="block font-semibold text-gray-700 mb-1">ID Proof Verified (Student ID / Aadhaar / DL)</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Student ID # 20261050001"
                                    value={handoverData.claimantIdProof}
                                    onChange={(e) => setHandoverData({ ...handoverData, claimantIdProof: e.target.value })}
                                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="block font-semibold text-gray-700 mb-1">Handover Remarks</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Unlocked phone with passcode in presence of officer"
                                    value={handoverData.handoverRemarks}
                                    onChange={(e) => setHandoverData({ ...handoverData, handoverRemarks: e.target.value })}
                                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                                />
                            </div>
                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setShowHandoverModal(false)}
                                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-semibold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={processingHandover}
                                    className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-sm font-semibold shadow-sm flex items-center gap-2"
                                >
                                    {processingHandover && <FaSpinner className="animate-spin" />}
                                    Confirm Handover
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default LostFound;
