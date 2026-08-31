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
        <div>
            <h1 className="text-3xl font-bold mb-6 flex items-center gap-3"><FaBook className="text-primary" /> My Library</h1>

            <div className="flex flex-wrap gap-1 bg-gray-100 rounded-lg p-1 mb-6 overflow-x-auto">
                {TABS.map(t => (
                    <button key={t.key} onClick={() => setTab(t.key)}
                        className={`inline-flex items-center px-4 py-1.5 rounded-md text-sm font-semibold whitespace-nowrap ${tab === t.key ? 'bg-white shadow text-primary' : 'text-gray-600'}`}>
                        {t.icon}{t.label}
                    </button>
                ))}
            </div>

            {loading ? <LoadingRow colSpan={5} /> : (
                <>
                    {tab === 'overview' && overview && (
                        <div>
                            {!overview.member || overview.member.status !== 'Active' ? (
                                <div className="bg-amber-50 border border-amber-200 text-amber-700 rounded-xl p-4 mb-6 text-sm">
                                    You do not have an active library membership yet. It is activated automatically by the librarian on your first loan or reservation.
                                </div>
                            ) : null}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                                <div className="bg-white border rounded-xl p-4 shadow-sm">
                                    <div className="text-2xl font-black">{overview.activeLoans.length}<span className="text-sm text-gray-400">/{overview.borrowingLimit}</span></div>
                                    <div className="text-xs font-semibold text-gray-500 uppercase mt-1">Active Loans</div>
                                </div>
                                <div className="bg-white border rounded-xl p-4 shadow-sm">
                                    <div className="text-2xl font-black text-rose-600">{overview.overdueCount}</div>
                                    <div className="text-xs font-semibold text-gray-500 uppercase mt-1">Overdue</div>
                                </div>
                                <div className="bg-white border rounded-xl p-4 shadow-sm">
                                    <div className="text-2xl font-black">{overview.activeReservations.length}</div>
                                    <div className="text-xs font-semibold text-gray-500 uppercase mt-1">Reservations</div>
                                </div>
                                <div className="bg-white border rounded-xl p-4 shadow-sm">
                                    <div className="text-2xl font-black text-amber-600">₹{overview.outstandingFine}</div>
                                    <div className="text-xs font-semibold text-gray-500 uppercase mt-1">Outstanding Fine</div>
                                </div>
                            </div>
                            {isMember && (
                                <div className="flex gap-2 mb-6 flex-wrap">
                                    <button className={btnPrimary} onClick={() => setTab('catalog')}><FaBook className="mr-1" /> Browse Catalog</button>
                                    <button className={btnGhost} onClick={() => setTab('loans')}><FaClock className="mr-1" /> View My Loans</button>
                                </div>
                            )}
                            <div className="bg-white rounded-xl shadow-md p-5">
                                <h2 className="font-bold mb-3">Due Date & Fine Rules</h2>
                                <p className="text-sm text-gray-600">Loan duration: <b>{overview.loanDurationDays} days</b>. Borrowing limit: <b>{overview.borrowingLimit} active loans</b>. Overdue charges are calculated by the library per configured rules and shown in the Fines tab.</p>
                            </div>
                        </div>
                    )}

                    {tab === 'catalog' && (
                        <div>
                            <div className="flex items-center gap-2 mb-4 flex-wrap">
                                <div className="relative">
                                    <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input value={catalogSearch} onChange={e => setCatalogSearch(e.target.value)} placeholder="Search by title, author, ISBN…" className={inputCls + ' pl-9 w-80'} />
                                </div>
                                <select value={catalogCategory} onChange={e => setCatalogCategory(e.target.value)} className={inputCls + ' w-48'}>
                                    <option value="">All Categories</option>
                                    {(catalog?.categories || []).map(c => <option key={c} value={c}>{c}</option>)}
                                </select>
                            </div>
                            <div className="bg-white rounded-xl shadow-md overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                            <tr>
                                                <th className="px-4 py-3">Book</th>
                                                <th className="px-4 py-3">Author</th>
                                                <th className="px-4 py-3">Category</th>
                                                <th className="px-4 py-3 text-center">Availability</th>
                                                <th className="px-4 py-3 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {(catalog?.books || []).length === 0 ? <EmptyRow colSpan={5} message="No books found." /> :
                                                catalog.books.map(b => (
                                                    <tr key={b._id} className="hover:bg-gray-50">
                                                        <td className="px-4 py-3">
                                                            <button className="font-semibold text-indigo-700 hover:underline" onClick={() => openDetail(b._id)}>{b.title}</button>
                                                            <div className="text-xs text-gray-500">{b.bookId}</div>
                                                        </td>
                                                        <td className="px-4 py-3">{b.author || '—'}</td>
                                                        <td className="px-4 py-3">{b.category || '—'}</td>
                                                        <td className="px-4 py-3 text-center">
                                                            <AvailabilityPill book={b} />
                                                            <div className="text-xs text-gray-500 mt-1">{b.availableCopies}/{b.totalCopies} copies free</div>
                                                        </td>
                                                        <td className="px-4 py-3 text-right">
                                                            <button className={btnPrimary} disabled={busy} onClick={() => reserve(b._id)}><FaBookmark className="mr-1" /> Reserve</button>
                                                        </td>
                                                    </tr>
                                                ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <p className="text-xs text-gray-400 mt-2">{catalog?.total || 0} titles · click a book title for details and copies.</p>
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
                <div className={modalBackdrop} onClick={() => setDetail(null)}>
                    <div className={modalPanel} onClick={e => e.stopPropagation()}>
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <h2 className="text-xl font-bold text-indigo-700">{detail.title}</h2>
                                <p className="text-sm text-gray-600 mt-1">{detail.author || ''} · {detail.category || ''} · {detail.bookId}</p>
                            </div>
                            <div className="flex flex-col items-end gap-1">
                                <AvailabilityPill book={detail} />
                                <StatusPill status={detail.status} />
                            </div>
                        </div>
                        {detail.description && <p className="text-sm text-gray-600 mt-2">{detail.description}</p>}
                        <div className="grid grid-cols-4 gap-2 mt-4 text-center">
                            {[['Available', detail.availableCopies], ['Issued', detail.issuedCopies], ['Reserved', detail.reservedCopies], ['Total', detail.totalCopies]].map(([label, value]) => (
                                <div key={label} className="bg-gray-50 rounded-lg p-2">
                                    <div className="text-lg font-black">{value ?? 0}</div>
                                    <div className="text-[10px] uppercase font-semibold text-gray-500">{label}</div>
                                </div>
                            ))}
                        </div>
                        {(detail.copies || []).length > 0 && (
                            <div className="mt-4">
                                <h3 className="text-xs font-bold uppercase tracking-wide text-gray-400 mb-2">Copies</h3>
                                <div className="overflow-y-auto max-h-40 border rounded-lg divide-y divide-gray-100">
                                    {(detail.copies || []).map(c => (
                                        <div key={c._id} className="flex items-center justify-between px-4 py-2 text-sm">
                                            <span className="font-mono text-xs text-gray-600">{c.copyCode || c.copyNumber || '—'}</span>
                                            <StatusPill status={c.status} />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                        <div className="flex justify-end mt-5">
                            <button className={btnPrimary} disabled={busy} onClick={() => reserve(detail._id)}><FaBookmark className="mr-1" /> Reserve Book</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SelfServiceLibrary;