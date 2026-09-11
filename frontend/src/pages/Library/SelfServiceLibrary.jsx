import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { FaBook, FaBookmark, FaClock, FaHistory, FaWallet, FaBell, FaSearch, FaSpinner, FaTimes, FaInfoCircle } from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, formatDate, toDateInput, userLabel,
    inputCls, btnPrimary, btnGhost, EmptyRow, LoadingRow, modalBackdrop, modalPanel
} from './LibraryShared';

const TABS = [
    { key: 'overview', label: 'Overview', icon: <FaInfoCircle className="mr-1" /> },
    { key: 'catalog', label: 'Catalog', icon: <FaBook className="mr-1" /> },
    { key: 'loans', label: 'My Loans', icon: <FaClock className="mr-1" /> },
    { key: 'history', label: 'History', icon: <FaHistory className="mr-1" /> },
    { key: 'reservations', label: 'Reservations', icon: <FaBookmark className="mr-1" /> },
    { key: 'fines', label: 'Fines', icon: <FaWallet className="mr-1" /> },
    { key: 'notifications', label: 'Notifications', icon: <FaBell className="mr-1" /> }
];

// Derived availability: full stock Available, partially checked-out Limited,
// nothing on the shelf Unavailable. Re-evaluated live by the backend whenever
// copies are issued or returned.
const availabilityOf = (b) => {
    if ((b.totalCopies || 0) === 0 || (b.availableCopies || 0) === 0) {
        return { label: 'Unavailable', cls: 'bg-rose-50 text-rose-700 border-rose-200' };
    }
    if ((b.availableCopies || 0) < (b.totalCopies || 0)) {
        return { label: 'Limited', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    }
    return { label: 'Available', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
};

const AvailabilityPill = ({ book }) => {
    const a = availabilityOf(book);
    return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${a.cls}`}>{a.label}</span>;
};

const SelfServiceLibrary = () => {
    const config = useAuthConfig();
    const [tab, setTab] = useState('overview');
    const [overview, setOverview] = useState(null);
    const [catalog, setCatalog] = useState(null);
    const [catalogSearch, setCatalogSearch] = useState('');
    const [catalogCategory, setCatalogCategory] = useState('');
    const [loans, setLoans] = useState([]);
    const [history, setHistory] = useState([]);
    const [reservations, setReservations] = useState([]);
    const [fines, setFines] = useState(null);
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [detail, setDetail] = useState(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const [ovr, ln, hst, rsv, fn, ntf] = await Promise.all([
                    fetch(`${LIBRARY_API}/me/overview`, config).then(r => r.json()),
                    fetch(`${LIBRARY_API}/me/loans`, config).then(r => r.json()),
                    fetch(`${LIBRARY_API}/me/history`, config).then(r => r.json()),
                    fetch(`${LIBRARY_API}/me/reservations`, config).then(r => r.json()),
                    fetch(`${LIBRARY_API}/me/fines`, config).then(r => r.json()),
                    fetch(`${LIBRARY_API}/me/notifications`, config).then(r => r.json())
                ]);
                setOverview(ovr);
                setLoans(Array.isArray(ln) ? ln : []);
                setHistory(Array.isArray(hst) ? hst : []);
                setReservations(Array.isArray(rsv) ? rsv : []);
                setFines(fn);
                setNotifications(Array.isArray(ntf) ? ntf : []);
            } catch (err) {
                toast.error(err.message || 'Failed to load library data');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [config]);

    const loadCatalog = useCallback(async () => {
        try {
            const params = new URLSearchParams();
            if (catalogSearch.trim()) params.set('search', catalogSearch.trim());
            if (catalogCategory) params.set('category', catalogCategory);
            params.set('perPage', '60');
            const res = await fetch(`${LIBRARY_API}/catalog?${params.toString()}`, config);
            const json = await res.json();
            setCatalog(json);
        } catch (err) {
            toast.error(err.message || 'Failed to load catalog');
        }
    }, [config, catalogSearch, catalogCategory]);

    useEffect(() => {
        if (tab === 'catalog') {
            const t = setTimeout(loadCatalog, 300);
            return () => clearTimeout(t);
        }
    }, [tab, loadCatalog]);

    const openDetail = async (id) => {
        try {
            const res = await fetch(`${LIBRARY_API}/catalog/${id}`, config);
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Failed to load book');
            setDetail(json);
        } catch (err) { toast.error(err.message); }
    };

    const reserve = async (bookId) => {
        setBusy(true);
        try {
            const res = await fetch(`${LIBRARY_API}/me/reservations`, {
                method: 'POST', ...config,
                headers: { 'Content-Type': 'application/json', ...config.headers },
                body: JSON.stringify({ book: bookId })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Reservation failed');
            toast.success('Book reserved. The library will notify you when a copy is ready.');
            setDetail(null);
            const rsv = await fetch(`${LIBRARY_API}/me/reservations`, config).then(r => r.json());
            setReservations(Array.isArray(rsv) ? rsv : []);
        } catch (err) { toast.error(err.message); } finally { setBusy(false); }
    };

    const cancelReservation = async (id) => {
        setBusy(true);
        try {
            const res = await fetch(`${LIBRARY_API}/me/reservations/${id}`, { method: 'DELETE', ...config });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json.message || 'Cancel failed');
            toast.success('Reservation cancelled');
            const rsv = await fetch(`${LIBRARY_API}/me/reservations`, config).then(r => r.json());
            setReservations(Array.isArray(rsv) ? rsv : []);
        } catch (err) { toast.error(err.message); } finally { setBusy(false); }
    };

    const isMember = overview && overview.member && overview.member.status === 'Active';

    return (
        <div className="p-4 sm:p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            <div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 flex items-center gap-2.5">
                    <span className="p-2.5 bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-xl shadow-md shadow-indigo-100">
                        <FaBook size={20} />
                    </span>
                    Digital Library & Academic Catalog
                </h1>
                <p className="text-slate-500 mt-1 text-xs sm:text-sm font-medium">
                    Search university book holdings, manage active loans, reserve titles, and track return schedules.
                </p>
            </div>

            {/* Navigation Tabs Bar */}
            <div className="flex bg-slate-100/80 p-1.5 rounded-2xl border border-slate-200/80 overflow-x-auto scrollbar-none gap-1">
                {TABS.map(t => (
                    <button
                        key={t.key}
                        onClick={() => setTab(t.key)}
                        className={`inline-flex items-center px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${tab === t.key ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                        {t.icon}
                        <span>{t.label}</span>
                    </button>
                ))}
            </div>

            {loading ? (
                <div className="p-12 max-w-4xl mx-auto text-center space-y-3">
                    <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs font-semibold text-slate-500">Connecting to Library catalog services...</p>
                </div>
            ) : (
                <>
                    {tab === 'overview' && overview && (
                        <div className="space-y-6">
                            {!overview.member || overview.member.status !== 'Active' ? (
                                <div className="bg-gradient-to-r from-blue-50 to-indigo-50/60 border border-indigo-100 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                                    <div className="flex items-start gap-3">
                                        <div className="p-2.5 bg-white text-indigo-600 rounded-xl shadow-xs shrink-0 mt-0.5">
                                            <FaInfoCircle size={18} />
                                        </div>
                                        <div>
                                            <h3 className="font-extrabold text-indigo-950 text-sm">Library Access Active</h3>
                                            <p className="text-xs text-indigo-800/80 mt-0.5 max-w-xl leading-relaxed">
                                                Your self-service privileges are active. When you place your first book reservation or borrow a copy at the front desk, your patron card will be automatically cataloged.
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setTab('catalog')}
                                        className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm transition whitespace-nowrap self-start sm:self-center"
                                    >
                                        Browse Book Catalog
                                    </button>
                                </div>
                            ) : null}

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Active Loans</div>
                                    <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
                                        {overview.activeLoans.length}
                                        <span className="text-xs text-slate-400 font-bold ml-1">/ {overview.borrowingLimit} max</span>
                                    </div>
                                    <div className="text-xs text-slate-400 mt-0.5">Books in your possession</div>
                                </div>
                                <div className="bg-gradient-to-br from-rose-50/70 to-pink-50/50 border border-rose-100 rounded-2xl p-4 shadow-sm">
                                    <div className="text-[11px] font-bold text-rose-700 uppercase tracking-wider">Overdue Books</div>
                                    <div className="text-2xl sm:text-3xl font-black text-rose-950 mt-1">{overview.overdueCount}</div>
                                    <div className="text-xs text-rose-600 mt-0.5 font-medium">Pending return past due date</div>
                                </div>
                                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Active Reservations</div>
                                    <div className="text-2xl sm:text-3xl font-black text-indigo-600 mt-1">{overview.activeReservations.length}</div>
                                    <div className="text-xs text-slate-400 mt-0.5">Queue requests placed</div>
                                </div>
                                <div className="bg-gradient-to-br from-amber-50/70 to-yellow-50/50 border border-amber-100 rounded-2xl p-4 shadow-sm">
                                    <div className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">Outstanding Dues</div>
                                    <div className="text-2xl sm:text-3xl font-black text-amber-950 mt-1">₹{overview.outstandingFine}</div>
                                    <div className="text-xs text-amber-700 mt-0.5 font-medium">Accumulated overdue fines</div>
                                </div>
                            </div>

                            <div className="flex gap-2 flex-wrap">
                                <button
                                    className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs shadow-md shadow-indigo-100 transition inline-flex items-center gap-1.5"
                                    onClick={() => setTab('catalog')}
                                >
                                    <FaBook size={12} /> Explore Book Catalog
                                </button>
                                <button
                                    className="px-4 py-2.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl font-bold text-xs shadow-sm transition inline-flex items-center gap-1.5"
                                    onClick={() => setTab('loans')}
                                >
                                    <FaClock size={12} className="text-indigo-500" /> View Borrowed Books ({loans.length})
                                </button>
                            </div>

                            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-2">
                                <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-full bg-indigo-600" />
                                    Circulation Guidelines & Due Dates
                                </h2>
                                <p className="text-xs text-slate-600 leading-relaxed">
                                    Standard loan period is <b className="text-slate-900">{overview.loanDurationDays} calendar days</b> per title. Students can borrow up to <b className="text-slate-900">{overview.borrowingLimit} concurrent titles</b>. Overdue charges accumulate at university-regulated rates per day past the due date.
                                </p>
                            </div>
                        </div>
                    )}

                    {tab === 'catalog' && (
                        <div className="space-y-4">
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                                <div className="relative flex-1">
                                    <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
                                    <input
                                        value={catalogSearch}
                                        onChange={e => setCatalogSearch(e.target.value)}
                                        placeholder="Search by title, author name, or ISBN..."
                                        className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition"
                                    />
                                </div>
                                <select
                                    value={catalogCategory}
                                    onChange={e => setCatalogCategory(e.target.value)}
                                    className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition sm:w-56"
                                >
                                    <option value="">All Subject Categories</option>
                                    {(catalog?.categories || []).map(c => <option key={c} value={c}>{c}</option>)}
                                </select>
                            </div>

                            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-xs sm:text-sm">
                                        <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wider font-bold text-slate-500 border-b border-slate-200">
                                            <tr>
                                                <th className="py-3 px-4">Title & Accession</th>
                                                <th className="py-3 px-4">Author</th>
                                                <th className="py-3 px-4">Category</th>
                                                <th className="py-3 px-4 text-center">Availability</th>
                                                <th className="py-3 px-4 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {(catalog?.books || []).length === 0 ? (
                                                <EmptyRow colSpan={5} message="No library books match your query." />
                                            ) : (
                                                catalog.books.map(b => (
                                                    <tr key={b._id} className="hover:bg-slate-50/60 transition-colors">
                                                        <td className="py-3 px-4">
                                                            <button
                                                                className="font-bold text-slate-900 hover:text-indigo-600 text-left transition-colors"
                                                                onClick={() => openDetail(b._id)}
                                                            >
                                                                {b.title}
                                                            </button>
                                                            <div className="text-[11px] font-mono text-slate-400 mt-0.5">{b.bookId}</div>
                                                        </td>
                                                        <td className="py-3 px-4 text-slate-600 font-medium">{b.author || '—'}</td>
                                                        <td className="py-3 px-4 text-slate-600 font-medium">{b.category || '—'}</td>
                                                        <td className="py-3 px-4 text-center">
                                                            <AvailabilityPill book={b} />
                                                            <div className="text-[10px] text-slate-400 mt-0.5 font-medium">
                                                                {b.availableCopies}/{b.totalCopies} shelf copies
                                                            </div>
                                                        </td>
                                                        <td className="py-3 px-4 text-right">
                                                            <button
                                                                disabled={busy}
                                                                onClick={() => reserve(b._id)}
                                                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-xl border border-indigo-200 transition"
                                                            >
                                                                <FaBookmark size={10} /> Reserve
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <p className="text-xs text-slate-400 px-1 font-medium">
                                Showing {catalog?.books?.length || 0} of {catalog?.total || 0} library titles. Click title for copy status and edition details.
                            </p>
                        </div>
                    )}

                    {tab === 'loans' && (
                        <div className="bg-white rounded-xl shadow-md overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                        <tr>
                                            <th className="px-4 py-3">Book</th>
                                            <th className="px-4 py-3">Copy</th>
                                            <th className="px-4 py-3">Issued</th>
                                            <th className="px-4 py-3">Due</th>
                                            <th className="px-4 py-3">Renewals</th>
                                            <th className="px-4 py-3">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {loans.length === 0 ? <EmptyRow colSpan={6} message="No active loans." /> :
                                            loans.map(l => (
                                                <tr key={l._id} className="hover:bg-gray-50">
                                                    <td className="px-4 py-3"><div className="font-semibold">{l.book ? l.book.title : '—'}</div><div className="text-xs text-gray-500">{l.book ? l.book.shelfLocation : ''}</div></td>
                                                    <td className="px-4 py-3 font-mono text-xs">{l.copy ? l.copy.copyCode : ''}</td>
                                                    <td className="px-4 py-3">{formatDate(l.issueDate)}</td>
                                                    <td className="px-4 py-3">
                                                        <div><span className={l.overdue ? 'text-rose-600 font-bold' : ''}>{formatDate(l.dueDate)}</span></div>
                                                        <div className={`text-xs font-semibold ${l.overdue ? 'text-rose-500' : 'text-emerald-600'}`}>
                                                            {l.overdue ? `Overdue by ${l.overdueDays}d` : `${l.daysRemaining}d left`}
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3">{l.renewals}<div className="text-xs text-gray-400">{l.renewalsLeft > 0 ? `${l.renewalsLeft} renewal(s) left` : 'No renewals left'}</div></td>
                                                    <td className="px-4 py-3">{l.overdue ? <StatusPill status="Overdue" /> : <StatusPill status="Active" />}</td>
                                                </tr>
                                            ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {tab === 'history' && (
                        <div className="bg-white rounded-xl shadow-md overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                        <tr>
                                            <th className="px-4 py-3">Book</th>
                                            <th className="px-4 py-3">Copy</th>
                                            <th className="px-4 py-3">Issued</th>
                                            <th className="px-4 py-3">Returned</th>
                                            <th className="px-4 py-3">Condition</th>
                                            <th className="px-4 py-3">Fine</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {history.length === 0 ? <EmptyRow colSpan={6} message="No borrowing history yet." /> :
                                            history.map(l => (
                                                <tr key={l._id} className="hover:bg-gray-50">
                                                    <td className="px-4 py-3"><div className="font-semibold">{l.book ? l.book.title : '—'}</div></td>
                                                    <td className="px-4 py-3 font-mono text-xs">{l.copy ? l.copy.copyCode : ''}</td>
                                                    <td className="px-4 py-3">{formatDate(l.issueDate)}</td>
                                                    <td className="px-4 py-3">{formatDate(l.returnedDate)}</td>
                                                    <td className="px-4 py-3"><StatusPill status={l.returnCondition || 'Good'} /></td>
                                                    <td className="px-4 py-3">
                                                        {(l.fines || []).length === 0 ? <span className="text-xs text-gray-300">—</span> : l.fines.map(f => (
                                                            <div key={f._id} className="flex items-center gap-1 text-xs">
                                                                <span className="font-bold">₹{f.amount}</span>
                                                                <StatusPill status={f.status} />
                                                            </div>
                                                        ))}
                                                    </td>
                                                </tr>
                                            ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {tab === 'reservations' && (
                        <div className="bg-white rounded-xl shadow-md overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                        <tr>
                                            <th className="px-4 py-3">Book</th>
                                            <th className="px-4 py-3 text-center">Queue</th>
                                            <th className="px-4 py-3">Copy</th>
                                            <th className="px-4 py-3">Requested</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-4 py-3 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {reservations.length === 0 ? <EmptyRow colSpan={6} message="No reservations." /> :
                                            reservations.map(r => (
                                                <tr key={r._id} className="hover:bg-gray-50">
                                                    <td className="px-4 py-3"><div className="font-semibold">{r.book ? r.book.title : '—'}</div><div className="text-xs text-gray-500">{r.book ? r.book.author : ''}</div></td>
                                                    <td className="px-4 py-3 text-center">{r.queuePosition ? <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-indigo-50 text-indigo-600 text-xs font-bold">{r.queuePosition}</span> : '—'}</td>
                                                    <td className="px-4 py-3 font-mono text-xs">{r.copy ? r.copy.copyCode : '—'}</td>
                                                    <td className="px-4 py-3">{formatDate(r.createdAt)}</td>
                                                    <td className="px-4 py-3">{r.status === 'Approved' && r.expiryDate ? <><StatusPill status={r.status} /> <span className="text-xs text-gray-400">by {formatDate(r.expiryDate)}</span></> : <StatusPill status={r.status} />}</td>
                                                    <td className="px-4 py-3 text-right">
                                                        {['Pending', 'Approved'].includes(r.status) && (
                                                            <button className={btnGhost} disabled={busy} onClick={() => cancelReservation(r._id)}><FaTimes className="mr-1" /> Cancel</button>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {tab === 'fines' && fines && (
                        <div>
                            <div className="flex flex-wrap gap-3 mb-4">
                                <div className="bg-white border rounded-xl p-4 shadow-sm">
                                    <span className="text-xs font-semibold text-gray-500 uppercase">Outstanding</span>
                                    <div className="text-2xl font-black text-amber-600">₹{fines.outstanding}</div>
                                </div>
                                <div className="bg-white border rounded-xl p-4 shadow-sm">
                                    <span className="text-xs font-semibold text-gray-500 uppercase">Paid to date</span>
                                    <div className="text-2xl font-black text-emerald-600">₹{fines.paidTotal || 0}</div>
                                </div>
                                <div className="bg-white border rounded-xl p-4 shadow-sm">
                                    <span className="text-xs font-semibold text-gray-500 uppercase">Waived</span>
                                    <div className="text-2xl font-black text-sky-600">₹{fines.waivedTotal || 0}</div>
                                </div>
                            </div>
                            <div className="bg-white rounded-xl shadow-md overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                            <tr>
                                                <th className="px-4 py-3">Book</th>
                                                <th className="px-4 py-3">Reason</th>
                                                <th className="px-4 py-3 text-right">Amount</th>
                                                <th className="px-4 py-3">Date</th>
                                                <th className="px-4 py-3">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {(fines.fines || []).length === 0 ? <EmptyRow colSpan={5} message="No fines. Great job!" /> :
                                                fines.fines.map(f => (
                                                    <tr key={f._id} className="hover:bg-gray-50">
                                                        <td className="px-4 py-3">{f.book ? f.book.title : '—'}</td>
                                                        <td className="px-4 py-3"><StatusPill status={f.reason} /></td>
                                                        <td className="px-4 py-3 text-right font-bold">₹{f.amount}</td>
                                                        <td className="px-4 py-3">{formatDate(f.createdAt)}</td>
                                                        <td className="px-4 py-3"><StatusPill status={f.status} /></td>
                                                    </tr>
                                                ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {tab === 'notifications' && (
                        <div className="bg-white rounded-xl shadow-md p-5">
                            {notifications.length === 0 ? <p className="text-sm text-gray-400">No library notifications yet.</p> : (
                                <ul className="divide-y divide-gray-100">
                                    {notifications.map(n => (
                                        <li key={n._id} className="py-3">
                                            <div className="flex items-center gap-2">
                                                <span className="font-semibold text-sm">{n.title}</span>
                                                <span className="text-xs text-gray-400 ml-auto">{formatDate(n.createdAt)}</span>
                                            </div>
                                            <p className="text-sm text-gray-600 mt-1">{n.message}</p>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}
                </>
            )}

            {detail && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn" onClick={() => setDetail(null)}>
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100" onClick={e => e.stopPropagation()}>
                        <div className="bg-gradient-to-r from-blue-700 via-indigo-600 to-indigo-700 px-6 py-5 text-white">
                            <div className="flex justify-between items-start">
                                <div>
                                    <span className="text-[10px] uppercase tracking-wider font-extrabold text-blue-200">Book Details</span>
                                    <h2 className="text-lg font-black text-white mt-0.5">{detail.title}</h2>
                                    <p className="text-indigo-200 text-xs mt-0.5">
                                        {detail.author || 'Unknown Author'} · {detail.category || 'General'} · <span className="font-mono">{detail.bookId}</span>
                                    </p>
                                </div>
                                <button
                                    onClick={() => setDetail(null)}
                                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
                                >
                                    <FaTimes size={13} />
                                </button>
                            </div>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <AvailabilityPill book={detail} />
                                <StatusPill status={detail.status} />
                            </div>
                            {detail.description && (
                                <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                                    {detail.description}
                                </p>
                            )}
                            <div className="grid grid-cols-4 gap-2.5 text-center">
                                {[['Available', detail.availableCopies], ['Issued', detail.issuedCopies], ['Reserved', detail.reservedCopies], ['Total Copies', detail.totalCopies]].map(([label, value]) => (
                                    <div key={label} className="bg-slate-50 border border-slate-100 rounded-xl p-2.5">
                                        <div className="text-base font-black text-slate-900">{value ?? 0}</div>
                                        <div className="text-[9px] uppercase font-bold text-slate-400 mt-0.5">{label}</div>
                                    </div>
                                ))}
                            </div>
                            {(detail.copies || []).length > 0 && (
                                <div>
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Accessioned Copies</h3>
                                    <div className="overflow-y-auto max-h-36 border border-slate-200 rounded-xl divide-y divide-slate-100">
                                        {(detail.copies || []).map(c => (
                                            <div key={c._id} className="flex items-center justify-between px-3.5 py-2 text-xs">
                                                <span className="font-mono text-slate-600 font-semibold">{c.copyCode || c.copyNumber || '—'}</span>
                                                <StatusPill status={c.status} />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                                <button
                                    onClick={() => setDetail(null)}
                                    className="px-4 py-2 text-xs font-bold border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-100 transition"
                                >
                                    Close
                                </button>
                                <button
                                    disabled={busy || detail.availableCopies === 0}
                                    onClick={() => reserve(detail._id)}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl shadow-md shadow-indigo-100 transition disabled:opacity-50"
                                >
                                    <FaBookmark size={10} /> Place Reservation
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SelfServiceLibrary;