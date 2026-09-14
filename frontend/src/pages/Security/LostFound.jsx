import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBoxOpen, FaPlus, FaSearch, FaHandshake,
    FaTimes, FaEye, FaSpinner, FaMapMarkerAlt
} from 'react-icons/fa';
import {
    SECURITY_API,
    LOST_FOUND_CATEGORIES,
    StatusPill,
    formatDate,
    SecurityPageHeader,
    SummaryStrip,
    inputCls,
    selectCls,
    labelCls,
    btnPrimary,
    btnGhost,
    btnActionEye,
    modalBackdrop,
    modalPanel,
    EmptyState,
    LoadingState,
    ErrorState,
    useAuthConfig
} from './SecurityShared';

const LostFound = () => {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [categoryFilter, setCategoryFilter] = useState('ALL');
    const [showModal, setShowModal] = useState(false);
    const [selectedItem, setSelectedItem] = useState(null);
    const [showHandoverModal, setShowHandoverModal] = useState(false);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [handoverData, setHandoverData] = useState({
        claimantName: '',
        claimantContact: '',
        claimantIdProof: '',
        handoverRemarks: ''
    });
    const [processingHandover, setProcessingHandover] = useState(false);
    const [submitting, setSubmitting] = useState(false);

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

    const authConfig = useAuthConfig();

    const fetchItems = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const params = {};
            if (statusFilter !== 'ALL') params.status = statusFilter;
            if (categoryFilter !== 'ALL') params.category = categoryFilter;
            if (search) params.search = search;

            const res = await axios.get(`${SECURITY_API}/lost-found`, { ...authConfig, params });
            setItems(res.data);
        } catch (err) {
            console.error('Failed to fetch lost & found items:', err);
            setError(err.response?.data?.message || 'Failed to load lost & found catalog');
            toast.error(err.response?.data?.message || 'Failed to load lost & found catalog');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, categoryFilter, search, authConfig]);

    useEffect(() => {
        fetchItems();
    }, [fetchItems]);

    // Operational summary calculations
    const summaryItems = useMemo(() => {
        const total = items.length;
        const inCustody = items.filter(i => i.status === 'Held in Security Office').length;
        const claimPending = items.filter(i => i.status === 'Claim Pending').length;
        const handedOver = items.filter(i => ['Claimed', 'Returned'].includes(i.status)).length;
        return [
            { label: 'Total Articles', value: total, color: 'text-slate-800' },
            { label: 'In Security Custody', value: inCustody, color: 'text-amber-600' },
            { label: 'Claims Pending', value: claimPending, color: 'text-purple-600' },
            { label: 'Claimed & Handed Over', value: handedOver, color: 'text-emerald-600' }
        ];
    }, [items]);

    const handleCreateItem = async (e) => {
        e.preventDefault();
        if (!form.itemName.trim() || !form.foundLocation.trim() || !form.description.trim()) {
            toast.error('Please fill in item name, location, and description');
            return;
        }

        try {
            setSubmitting(true);
            await axios.post(`${SECURITY_API}/lost-found`, form, authConfig);
            toast.success(`Recovered article "${form.itemName}" logged into security custody`);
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
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to register item');
        } finally {
            setSubmitting(false);
        }
    };

    const handleHandover = async (e) => {
        e.preventDefault();
        if (!handoverData.claimantName.trim() || !handoverData.claimantContact.trim()) {
            toast.error('Please specify claimant name and contact');
            return;
        }

        const cleanPhone = handoverData.claimantContact.replace(/\D/g, '');
        if (cleanPhone.length < 10) {
            toast.error('Please provide a valid 10-digit contact number for claimant');
            return;
        }

        try {
            setProcessingHandover(true);
            await axios.patch(`${SECURITY_API}/lost-found/${selectedItem._id}`, {
                status: 'Claimed',
                claimantName: handoverData.claimantName.trim(),
                claimantContact: handoverData.claimantContact.trim(),
                claimantIdProof: handoverData.claimantIdProof.trim(),
                handoverRemarks: handoverData.handoverRemarks.trim()
            }, authConfig);
            toast.success(`Article successfully handed over to ${handoverData.claimantName}`);
            setShowHandoverModal(false);
            setHandoverData({
                claimantName: '',
                claimantContact: '',
                claimantIdProof: '',
                handoverRemarks: ''
            });
            fetchItems();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to process handover');
        } finally {
            setProcessingHandover(false);
        }
    };

    const handleResetFilters = () => {
        setSearch('');
        setStatusFilter('ALL');
        setCategoryFilter('ALL');
    };

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
            {/* Standard ERP Page Header */}
            <SecurityPageHeader
                icon={FaBoxOpen}
                title="Lost & Found Custody Portal"
                subtitle="Catalog recovered articles, verify claims with ID verification, and record custody handovers."
                action={
                    <button
                        onClick={() => setShowModal(true)}
                        className={btnPrimary}
                    >
                        <FaPlus className="text-xs" />
                        Register Recovered Item
                    </button>
                }
            />

            {/* Operational Metrics Ribbon */}
            <SummaryStrip items={summaryItems} />

            {/* Filter Toolbar */}
            <div className="bg-white p-3 sm:p-4 rounded-xl shadow-2xs border border-slate-200/90 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="relative">
                    <FaSearch className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search item, location, claimant..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className={`${inputCls} pl-8.5`}
                    />
                </div>
                <div>
                    <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className={selectCls}
                    >
                        <option value="ALL">All Categories</option>
                        {LOST_FOUND_CATEGORIES.map(c => (
                            <option key={c} value={c}>{c}</option>
                        ))}
                    </select>
                </div>
                <div className="flex items-center gap-2">
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className={`${selectCls} flex-1`}
                    >
                        <option value="ALL">All Statuses</option>
                        <option value="Held in Security Office">Held in Custody</option>
                        <option value="Found">Found</option>
                        <option value="Claim Pending">Claim Pending</option>
                        <option value="Claimed">Claimed / Handed Over</option>
                    </select>
                    {(search || statusFilter !== 'ALL' || categoryFilter !== 'ALL') && (
                        <button
                            onClick={handleResetFilters}
                            className={`${btnGhost} shrink-0`}
                            title="Reset filters"
                        >
                            Reset
                        </button>
                    )}
                </div>
            </div>

            {/* Dense Professional ERP Table */}
            <div className="bg-white rounded-xl shadow-2xs border border-slate-200/90 overflow-hidden">
                {loading ? (
                    <LoadingState message="Loading custody catalog…" />
                ) : error ? (
                    <ErrorState message={error} onRetry={fetchItems} />
                ) : items.length === 0 ? (
                    <EmptyState
                        icon={FaBoxOpen}
                        title="No articles found"
                        sub="There are currently no items matching the selected catalog filters."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                                <tr>
                                    <th className="py-2.5 px-3.5">Item #</th>
                                    <th className="py-2.5 px-3.5">Article &amp; Category</th>
                                    <th className="py-2.5 px-3.5">Found Location</th>
                                    <th className="py-2.5 px-3.5">Found Date &amp; Time</th>
                                    <th className="py-2.5 px-3.5">Custody Status</th>
                                    <th className="py-2.5 px-3.5">Claimant / Turn-in</th>
                                    <th className="py-2.5 px-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                {items.map((it) => (
                                    <tr key={it._id} className="hover:bg-slate-50/75 transition-colors">
                                        <td className="py-2.5 px-3.5 font-mono font-bold text-teal-700 text-xs">
                                            {it.itemNumber}
                                        </td>
                                        <td className="py-2.5 px-3.5 max-w-xs">
                                            <div className="font-semibold text-slate-900 truncate" title={it.itemName}>{it.itemName}</div>
                                            <div className="text-[11px] text-slate-500">{it.category}</div>
                                        </td>
                                        <td className="py-2.5 px-3.5">
                                            <div className="flex items-center gap-1.5 text-slate-800">
                                                <FaMapMarkerAlt className="text-slate-400 text-[10px] shrink-0" />
                                                <span className="font-medium">{it.foundLocation}</span>
                                            </div>
                                        </td>
                                        <td className="py-2.5 px-3.5 text-[11px] text-slate-600">
                                            <div>{formatDate(it.foundDate)}</div>
                                            <div className="text-slate-400">{it.foundTime || '—'}</div>
                                        </td>
                                        <td className="py-2.5 px-3.5">
                                            <StatusPill status={it.status} />
                                        </td>
                                        <td className="py-2.5 px-3.5 text-[11px]">
                                            {it.status === 'Claimed' || it.status === 'Returned' ? (
                                                <div className="text-emerald-700 font-semibold">
                                                    <div>{it.claimantName}</div>
                                                    <div className="text-[10px] text-slate-400 font-normal">Contact: {it.claimantContact}</div>
                                                </div>
                                            ) : it.finderName ? (
                                                <div className="text-slate-600">
                                                    <div>Found by: {it.finderName}</div>
                                                </div>
                                            ) : (
                                                <span className="text-slate-400">Security Office Custody</span>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3.5 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                    onClick={() => {
                                                        setSelectedItem(it);
                                                        setShowDetailModal(true);
                                                    }}
                                                    className={btnActionEye}
                                                    title="View Item Details"
                                                    aria-label="View Item Details"
                                                >
                                                    <FaEye className="text-xs" />
                                                </button>
                                                {it.status !== 'Claimed' && it.status !== 'Returned' && (
                                                    <button
                                                        onClick={() => {
                                                            setSelectedItem(it);
                                                            setHandoverData({
                                                                claimantName: '',
                                                                claimantContact: '',
                                                                claimantIdProof: '',
                                                                handoverRemarks: ''
                                                            });
                                                            setShowHandoverModal(true);
                                                        }}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors shadow-2xs"
                                                        title="Process Claim & Handover"
                                                    >
                                                        <FaHandshake className="text-[10px]" />
                                                        Handover
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Register Item Modal */}
            {showModal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/75">
                            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <FaBoxOpen className="text-teal-600" />
                                Register Recovered Article in Custody
                            </h2>
                            <button
                                onClick={() => setShowModal(false)}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>
                        <form onSubmit={handleCreateItem} className="p-5 space-y-3.5 overflow-y-auto flex-1 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="sm:col-span-2">
                                    <label className={labelCls}>Item Name *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Dell Laptop Charger, Black Leather Wallet, Scientific Calculator"
                                        value={form.itemName}
                                        onChange={(e) => setForm({ ...form, itemName: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Category *</label>
                                    <select
                                        value={form.category}
                                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                                        className={selectCls}
                                    >
                                        {LOST_FOUND_CATEGORIES.map(c => (
                                            <option key={c} value={c}>{c}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Found Location *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Central Library 2nd Floor, Canteen Area"
                                        value={form.foundLocation}
                                        onChange={(e) => setForm({ ...form, foundLocation: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Date Found *</label>
                                    <input
                                        type="date"
                                        required
                                        value={form.foundDate}
                                        onChange={(e) => setForm({ ...form, foundDate: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Time Found</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. 02:15 PM"
                                        value={form.foundTime}
                                        onChange={(e) => setForm({ ...form, foundTime: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Finder / Turned In By</label>
                                    <input
                                        type="text"
                                        placeholder="Name of student, guard or staff"
                                        value={form.finderName}
                                        onChange={(e) => setForm({ ...form, finderName: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Finder Contact Number</label>
                                    <input
                                        type="tel"
                                        placeholder="Mobile number"
                                        value={form.finderContact}
                                        onChange={(e) => setForm({ ...form, finderContact: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className={labelCls}>Description &amp; Identifying Marks *</label>
                                    <textarea
                                        required
                                        rows={3}
                                        placeholder="Color, brand, contents, distinct stickers or serial marks..."
                                        value={form.description}
                                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                            </div>
                            <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className={btnGhost}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className={btnPrimary}
                                >
                                    {submitting && <FaSpinner className="animate-spin text-xs" />}
                                    Log into Custody
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Handover Modal */}
            {showHandoverModal && selectedItem && (
                <div className={modalBackdrop}>
                    <div className="bg-white rounded-xl border border-slate-200/90 shadow-xl w-full max-w-lg p-5 space-y-3.5 text-xs">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                                <FaHandshake className="text-teal-600" />
                                Custody Handover: {selectedItem.itemNumber}
                            </h3>
                            <button onClick={() => setShowHandoverModal(false)} className="text-slate-400 hover:text-slate-600">
                                <FaTimes className="text-xs" />
                            </button>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-slate-700">
                            <div className="font-bold text-slate-900">{selectedItem.itemName}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">{selectedItem.category} · Found at {selectedItem.foundLocation}</div>
                        </div>
                        <form onSubmit={handleHandover} className="space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className={labelCls}>Claimant Full Name *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="Full legal name"
                                        value={handoverData.claimantName}
                                        onChange={(e) => setHandoverData({ ...handoverData, claimantName: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Claimant Phone (10-Digit) *</label>
                                    <input
                                        type="tel"
                                        required
                                        placeholder="e.g. 9876543210"
                                        value={handoverData.claimantContact}
                                        onChange={(e) => setHandoverData({ ...handoverData, claimantContact: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className={labelCls}>ID Proof Verified (Aadhaar / Student ID / Driving License)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Student ID #20261050012 or Aadhaar verified"
                                        value={handoverData.claimantIdProof}
                                        onChange={(e) => setHandoverData({ ...handoverData, claimantIdProof: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className={labelCls}>Handover Remarks / Verification Notes</label>
                                    <textarea
                                        rows={2}
                                        placeholder="Verification of item ownership (e.g. unlocked with passcode, identified contents)..."
                                        value={handoverData.handoverRemarks}
                                        onChange={(e) => setHandoverData({ ...handoverData, handoverRemarks: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                            </div>
                            <div className="pt-3 flex justify-end gap-2 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setShowHandoverModal(false)}
                                    className={btnGhost}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={processingHandover}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-lg text-xs transition-colors shadow-2xs disabled:opacity-50"
                                >
                                    {processingHandover && <FaSpinner className="animate-spin text-xs" />}
                                    Confirm Handover
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Item Details Modal */}
            {showDetailModal && selectedItem && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/75">
                            <div>
                                <div className="text-[10px] font-mono font-bold text-teal-700">{selectedItem.itemNumber}</div>
                                <h2 className="text-sm font-bold text-slate-900">{selectedItem.itemName}</h2>
                            </div>
                            <button
                                onClick={() => setShowDetailModal(false)}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded"
                            >
                                <FaTimes className="text-xs" />
                            </button>
                        </div>
                        <div className="p-5 space-y-3.5 overflow-y-auto flex-1 text-xs text-slate-700">
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Category</span>
                                    <span className="font-semibold text-slate-800">{selectedItem.category}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Status</span>
                                    <StatusPill status={selectedItem.status} />
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Found Location</span>
                                    <span className="font-medium text-slate-800">{selectedItem.foundLocation}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Found Date &amp; Time</span>
                                    <span className="text-slate-700">{formatDate(selectedItem.foundDate)} · {selectedItem.foundTime || '—'}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Turned In By</span>
                                    <span className="text-slate-700">{selectedItem.finderName || 'Anonymous / Security Guard'} {selectedItem.finderContact ? `(${selectedItem.finderContact})` : ''}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Logged By</span>
                                    <span className="font-semibold text-slate-800">{selectedItem.loggedBy?.name || 'Security Officer'}</span>
                                </div>
                            </div>

                            <div>
                                <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wide mb-1">Description &amp; Marks:</h4>
                                <p className="bg-slate-50 p-3 rounded-lg border border-slate-200/70 text-slate-800 leading-relaxed whitespace-pre-wrap">{selectedItem.description}</p>
                            </div>

                            {(selectedItem.status === 'Claimed' || selectedItem.status === 'Returned') && (
                                <div className="bg-emerald-50 text-emerald-900 p-3 rounded-lg border border-emerald-200 space-y-1.5">
                                    <h4 className="font-bold text-xs">Custody Handover Record:</h4>
                                    <div><strong>Claimant Name:</strong> {selectedItem.claimantName}</div>
                                    <div><strong>Contact Number:</strong> {selectedItem.claimantContact}</div>
                                    {selectedItem.claimantIdProof && <div><strong>ID Verification:</strong> {selectedItem.claimantIdProof}</div>}
                                    {selectedItem.handoverRemarks && <div><strong>Remarks:</strong> {selectedItem.handoverRemarks}</div>}
                                    <div className="text-[11px] text-emerald-700 pt-1 border-t border-emerald-200 mt-1">
                                        Handed over on {formatDate(selectedItem.claimDate)} by {selectedItem.handedOverBy?.name || 'Security Officer'}
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="px-5 py-3 border-t border-slate-200 flex justify-end bg-slate-50/75">
                            <button
                                type="button"
                                onClick={() => setShowDetailModal(false)}
                                className={btnGhost}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default LostFound;
