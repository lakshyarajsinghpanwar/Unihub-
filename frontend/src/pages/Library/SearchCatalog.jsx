import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { FaSearch, FaEye, FaTimes, FaLayerGroup, FaBook, FaExclamationTriangle } from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, LibraryHeader, LibraryMetricStrip,
    inputCls, btnGhost, btnIcon, EmptyRow, LoadingRow, modalBackdrop, modalPanel, LibraryErrorState
} from './LibraryShared';

const SearchCatalog = () => {
    const config = useAuthConfig();
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');
    const [status, setStatus] = useState('');
    const [categories, setCategories] = useState([]);
    const [books, setBooks] = useState([]);
    const [summary, setSummary] = useState({ titles: 0, availableCopies: 0, issuedCopies: 0, totalCopies: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [detail, setDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams();
            if (search.trim()) params.set('search', search.trim());
            if (category) params.set('category', category);
            if (status) params.set('status', status);
            params.set('perPage', '100');
            const res = await fetch(`${LIBRARY_API}/catalog?${params.toString()}`, config);
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Failed to load catalog');
            
            const bks = Array.isArray(json.books) ? json.books : [];
            setBooks(bks);
            if (Array.isArray(json.categories)) setCategories(json.categories);

            // Reconcile summary with backend summary or computed dataset
            if (json.summary) {
                setSummary(json.summary);
            } else {
                setSummary({
                    titles: bks.length,
                    availableCopies: bks.reduce((s, b) => s + (b.availableCopies || 0), 0),
                    issuedCopies: bks.reduce((s, b) => s + (b.issuedCopies || 0), 0),
                    totalCopies: bks.reduce((s, b) => s + (b.totalCopies || 0), 0)
                });
            }
        } catch (err) {
            setError(err.message || 'Failed to load catalog');
            toast.error(err.message || 'Failed to load catalog');
        } finally {
            setLoading(false);
        }
    }, [config, search, category, status]);

    useEffect(() => {
        const t = setTimeout(load, 300);
        return () => clearTimeout(t);
    }, [load]);

    const openDetail = async (id, e) => {
        if (e) e.stopPropagation();
        setDetailLoading(true);
        setDetail({ _id: id });
        try {
            const res = await fetch(`${LIBRARY_API}/catalog/${id}`, config);
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Failed to load book copies breakdown');
            setDetail(json);
        } catch (err) {
            toast.error(err.message);
            setDetail(null);
        } finally {
            setDetailLoading(false);
        }
    };

    const metricItems = [
        { label: 'Titles in Catalog', value: summary.titles, color: 'text-gray-900', subtext: 'indexed' },
        { label: 'Available Copies', value: summary.availableCopies, color: 'text-emerald-700', subtext: 'ready to loan' },
        { label: 'Issued Copies', value: summary.issuedCopies, color: 'text-sky-700', subtext: 'on loan' },
        { label: 'Total Copies', value: summary.totalCopies, color: 'text-gray-900', subtext: 'physical' }
    ];

    return (
        <div className="space-y-4">
            {/* Compact Header */}
            <LibraryHeader
                title="Search Catalog"
                subtitle="Search titles, authors, and classification records with physical copy availability."
            />

            {/* Compact Reconciled Metric Strip */}
            <LibraryMetricStrip items={metricItems} />

            {/* Compact Filter Toolbar */}
            <div className="bg-white border border-gray-200/90 rounded-xl p-2.5 flex items-center justify-between gap-2.5 flex-wrap shadow-2xs">
                <div className="relative flex-1 min-w-[240px]">
                    <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                    <input
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search title, author, ISBN, book ID…"
                        className={`${inputCls} pl-8 py-1 text-xs`}
                    />
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <select
                        value={category}
                        onChange={e => setCategory(e.target.value)}
                        className={`${inputCls} w-44 py-1 text-xs`}
                    >
                        <option value="">All Categories</option>
                        {categories.map(c => (
                            <option key={c} value={c}>{c}</option>
                        ))}
                    </select>

                    <select
                        value={status}
                        onChange={e => setStatus(e.target.value)}
                        className={`${inputCls} w-36 py-1 text-xs`}
                    >
                        <option value="">All Statuses</option>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                        <option value="Retired">Retired</option>
                    </select>
                </div>
            </div>

            {/* Error State */}
            {error && <LibraryErrorState message={error} onRetry={load} />}

            {/* Catalog Table */}
            <div className="bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                        <thead className="bg-gray-50/80 text-gray-500 font-semibold border-b border-gray-200 uppercase tracking-wider text-[10px]">
                            <tr>
                                <th className="px-3.5 py-2.5">Book Title & Identification</th>
                                <th className="px-3 py-2.5">Author / Publisher</th>
                                <th className="px-3 py-2.5">Category</th>
                                <th className="px-2.5 py-2.5 text-center">Available</th>
                                <th className="px-2.5 py-2.5 text-center">Issued</th>
                                <th className="px-3 py-2.5">Shelf Location</th>
                                <th className="px-3 py-2.5">Status</th>
                                <th className="px-3 py-2.5 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <LoadingRow colSpan={8} />
                            ) : books.length === 0 ? (
                                <EmptyRow colSpan={8} message="No books match the search criteria." />
                            ) : (
                                books.map(b => (
                                    <tr
                                        key={b._id}
                                        onClick={(e) => openDetail(b._id, e)}
                                        className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                                    >
                                        <td className="px-3.5 py-2.5">
                                            <div className="font-semibold text-blue-950 truncate max-w-[260px]" title={b.title}>
                                                {b.title}
                                            </div>
                                            <div className="text-[11px] text-gray-500 font-mono mt-0.5">
                                                {b.bookId}{b.isbn ? ` · ISBN ${b.isbn}` : ''}
                                            </div>
                                        </td>
                                        <td className="px-3 py-2.5">
                                            <div className="text-gray-900 font-medium truncate max-w-[180px]">{b.author || '—'}</div>
                                            <div className="text-[11px] text-gray-400 truncate max-w-[180px]">
                                                {[b.publisher, b.publicationYear].filter(Boolean).join(' · ') || '—'}
                                            </div>
                                        </td>
                                        <td className="px-3 py-2.5 text-gray-600">
                                            {b.category || '—'}
                                        </td>
                                        <td className="px-2.5 py-2.5 text-center">
                                            <span className={`font-bold ${b.availableCopies > 0 ? 'text-emerald-700' : 'text-gray-400'}`}>
                                                {b.availableCopies ?? 0}
                                            </span>
                                        </td>
                                        <td className="px-2.5 py-2.5 text-center font-bold text-sky-700">
                                            {b.issuedCopies ?? 0}
                                        </td>
                                        <td className="px-3 py-2.5 text-gray-600 font-mono text-[11px]">
                                            {b.shelfLocation || '—'}
                                        </td>
                                        <td className="px-3 py-2.5">
                                            <StatusPill status={b.status} />
                                        </td>
                                        <td className="px-3 py-2.5 text-right" onClick={e => e.stopPropagation()}>
                                            <button
                                                type="button"
                                                onClick={(e) => openDetail(b._id, e)}
                                                className={btnIcon}
                                                title="View Book Details & Copies"
                                                aria-label="View book details and copies"
                                            >
                                                <FaEye className="text-xs" />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Book Details & Copies Breakdown Modal */}
            {detail && (
                <div className={modalBackdrop} onClick={() => setDetail(null)}>
                    <div
                        className={`${modalPanel} max-w-2xl`}
                        onClick={e => e.stopPropagation()}
                        role="dialog"
                        aria-labelledby="catalog-detail-title"
                    >
                        {detailLoading ? (
                            <div className="py-12 text-center text-xs text-gray-400 font-medium">
                                <span className="inline-flex items-center gap-2">
                                    <span className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                                    Loading book copies breakdown…
                                </span>
                            </div>
                        ) : detail.title ? (
                            <div className="space-y-4">
                                {/* Modal Header */}
                                <div className="flex items-start justify-between gap-3 pb-3 border-b border-gray-200">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h2 id="catalog-detail-title" className="text-base font-bold text-gray-900 tracking-tight">
                                                {detail.title}
                                            </h2>
                                            <StatusPill status={detail.status} />
                                        </div>
                                        <p className="text-xs text-gray-500 font-mono mt-0.5">
                                            {detail.bookId}{detail.isbn ? ` · ISBN ${detail.isbn}` : ''}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setDetail(null)}
                                        className="text-gray-400 hover:text-gray-600 p-1 rounded-md transition-colors cursor-pointer"
                                        aria-label="Close details"
                                    >
                                        <FaTimes className="text-sm" />
                                    </button>
                                </div>

                                {/* Book Information Grid */}
                                <div className="bg-gray-50/70 border border-gray-200/80 rounded-xl p-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                                    <div>
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Author</span>
                                        <span className="font-medium text-gray-800">{detail.author || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Publisher</span>
                                        <span className="font-medium text-gray-800">{detail.publisher || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Edition / Year</span>
                                        <span className="font-medium text-gray-800">
                                            {[detail.edition ? `Ed. ${detail.edition}` : null, detail.publicationYear].filter(Boolean).join(' · ') || '—'}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Category</span>
                                        <span className="font-medium text-gray-800">{detail.category || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Subject</span>
                                        <span className="font-medium text-gray-800">{detail.subject || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Shelf / Location</span>
                                        <span className="font-mono text-gray-800">{detail.shelfLocation || '—'}</span>
                                    </div>
                                    {detail.description && (
                                        <div className="col-span-2 sm:col-span-3 pt-1 border-t border-gray-200/60">
                                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-0.5">Description</span>
                                            <p className="text-gray-600 leading-relaxed">{detail.description}</p>
                                        </div>
                                    )}
                                </div>

                                {/* Reconciled Copy Counts Grid */}
                                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
                                    <div className="bg-emerald-50/80 border border-emerald-100 rounded-lg p-2">
                                        <div className="text-base font-bold text-emerald-700">{detail.availableCopies ?? 0}</div>
                                        <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mt-0.5">Available</div>
                                    </div>
                                    <div className="bg-sky-50/80 border border-sky-100 rounded-lg p-2">
                                        <div className="text-base font-bold text-sky-700">{detail.issuedCopies ?? 0}</div>
                                        <div className="text-[10px] font-bold text-sky-600 uppercase tracking-wider mt-0.5">Issued</div>
                                    </div>
                                    <div className="bg-violet-50/80 border border-violet-100 rounded-lg p-2">
                                        <div className="text-base font-bold text-violet-700">{detail.reservedCopies ?? 0}</div>
                                        <div className="text-[10px] font-bold text-violet-600 uppercase tracking-wider mt-0.5">Reserved</div>
                                    </div>
                                    <div className="bg-amber-50/80 border border-amber-100 rounded-lg p-2">
                                        <div className="text-base font-bold text-amber-700">{detail.damagedCopies ?? 0}</div>
                                        <div className="text-[10px] font-bold text-amber-600 uppercase tracking-wider mt-0.5">Damaged</div>
                                    </div>
                                    <div className="bg-rose-50/80 border border-rose-100 rounded-lg p-2">
                                        <div className="text-base font-bold text-rose-700">{detail.lostCopies ?? 0}</div>
                                        <div className="text-[10px] font-bold text-rose-600 uppercase tracking-wider mt-0.5">Lost</div>
                                    </div>
                                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-2">
                                        <div className="text-base font-bold text-gray-800">{detail.totalCopies ?? 0}</div>
                                        <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mt-0.5">Total Copies</div>
                                    </div>
                                </div>

                                {/* Physical Copies Table */}
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-1.5">
                                        <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                                            <FaLayerGroup className="text-blue-600" /> Physical Copies ({Array.isArray(detail.copies) ? detail.copies.length : 0})
                                        </h3>
                                        {detail.liveReservations > 0 && (
                                            <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                                                {detail.liveReservations} Active Reservation{detail.liveReservations > 1 ? 's' : ''}
                                            </span>
                                        )}
                                    </div>

                                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                                        <table className="w-full text-xs text-left">
                                            <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-200 uppercase tracking-wider text-[10px]">
                                                <tr>
                                                    <th className="px-3 py-2">Copy Code</th>
                                                    <th className="px-3 py-2">Status</th>
                                                    <th className="px-3 py-2">Condition</th>
                                                    <th className="px-3 py-2">Location</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {Array.isArray(detail.copies) && detail.copies.length > 0 ? (
                                                    detail.copies.map(c => (
                                                        <tr key={c._id} className="hover:bg-gray-50/50">
                                                            <td className="px-3 py-2 font-mono font-medium text-gray-900">{c.copyCode}</td>
                                                            <td className="px-3 py-2">
                                                                <StatusPill status={c.status} />
                                                            </td>
                                                            <td className="px-3 py-2 text-gray-700">{c.condition || 'Good'}</td>
                                                            <td className="px-3 py-2 font-mono text-[11px] text-gray-500">{c.shelfLocation || detail.shelfLocation || '—'}</td>
                                                        </tr>
                                                    ))
                                                ) : (
                                                    <EmptyRow colSpan={4} message="No physical copies recorded for this title." />
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {/* Modal Footer */}
                                <div className="flex justify-end pt-2 border-t border-gray-200">
                                    <button
                                        type="button"
                                        onClick={() => setDetail(null)}
                                        className={btnGhost}
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="py-8 text-center text-xs text-gray-500">
                                Failed to load book details.
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default SearchCatalog;