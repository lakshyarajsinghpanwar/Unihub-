import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { FaSearch, FaBook, FaLayerGroup, FaCheckCircle, FaClock } from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, StatCard, formatDate,
    inputCls, EmptyRow, LoadingRow, modalBackdrop, modalPanel
} from './LibraryShared';

const SearchCatalog = () => {
    const config = useAuthConfig();
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');
    const [categories, setCategories] = useState([]);
    const [books, setBooks] = useState([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [detail, setDetail] = useState(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (search.trim()) params.set('search', search.trim());
            if (category) params.set('category', category);
            params.set('perPage', '100');
            const res = await fetch(`${LIBRARY_API}/catalog?${params.toString()}`, config);
            const json = await res.json();
            setBooks(Array.isArray(json.books) ? json.books : []);
            setTotal(json.total || 0);
            if (Array.isArray(json.categories)) setCategories(json.categories);
        } catch (err) {
            toast.error(err.message || 'Failed to load catalog');
        } finally {
            setLoading(false);
        }
    }, [config, search, category]);

    useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);

    const openDetail = async (id) => {
        try {
            const res = await fetch(`${LIBRARY_API}/catalog/${id}`, config);
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Failed to load book');
            setDetail(json);
        } catch (err) { toast.error(err.message); }
    };

    const availableTotal = books.reduce((s, b) => s + (b.availableCopies || 0), 0);
    const issuedTotal = books.reduce((s, b) => s + (b.issuedCopies || 0), 0);

    return (
        <div>
            <h1 className="text-3xl font-bold mb-6 flex items-center gap-3"><FaSearch className="text-primary" /> Search Catalog</h1>

            <div className="grid grid-cols-3 gap-4 mb-6">
                <StatCard label="Titles" value={total} icon={<FaBook />} tone="bg-indigo-50 text-indigo-600" />
                <StatCard label="Available Copies" value={availableTotal} icon={<FaCheckCircle />} tone="bg-emerald-50 text-emerald-600" />
                <StatCard label="Issued Copies" value={issuedTotal} icon={<FaClock />} tone="bg-amber-50 text-amber-600" />
            </div>

            <div className="flex items-center gap-2 mb-4 flex-wrap">
                <div className="relative">
                    <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by title, author, ISBN, bookId…" className={inputCls + ' pl-9 w-96'} />
                </div>
                <select value={category} onChange={e => setCategory(e.target.value)} className={inputCls + ' w-52'}>
                    <option value="">All Categories</option>
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
            </div>

            <div className="bg-white rounded-xl shadow-md overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                            <tr>
                                <th className="px-4 py-3">Book</th>
                                <th className="px-4 py-3">Author / Publisher</th>
                                <th className="px-4 py-3">Category</th>
                                <th className="px-4 py-3 text-center">Available</th>
                                <th className="px-4 py-3 text-center">Issued</th>
                                <th className="px-4 py-3">Shelf</th>
                                <th className="px-4 py-3">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? <LoadingRow colSpan={7} /> : books.length === 0 ? <EmptyRow colSpan={7} message="No books match your search." /> :
                                books.map(b => (
                                    <tr key={b._id} className="hover:bg-gray-50 cursor-pointer" onClick={() => openDetail(b._id)}>
                                        <td className="px-4 py-3">
                                            <div className="font-semibold text-indigo-700">{b.title}</div>
                                            <div className="text-xs text-gray-500">{b.bookId}{b.isbn ? ` · ISBN ${b.isbn}` : ''}</div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div>{b.author || '—'}</div>
                                            <div className="text-xs text-gray-500">{[b.publisher, b.publicationYear].filter(Boolean).join(' · ') || ''}</div>
                                        </td>
                                        <td className="px-4 py-3">{b.category || '—'}</td>
                                        <td className="px-4 py-3 text-center">
                                            <span className={`font-bold ${b.availableCopies > 0 ? 'text-emerald-600' : 'text-rose-500'}`}>{b.availableCopies ?? 0}</span>
                                        </td>
                                        <td className="px-4 py-3 text-center font-bold">{b.issuedCopies ?? 0}</td>
                                        <td className="px-4 py-3 text-xs">{b.shelfLocation || '—'}</td>
                                        <td className="px-4 py-3"><StatusPill status={b.status} /></td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </div>
            </div>
            <p className="text-xs text-gray-400 mt-2">Click a row to view copies breakdown.</p>

            {detail && (
                <div className={modalBackdrop} onClick={() => setDetail(null)}>
                    <div className={modalPanel} onClick={e => e.stopPropagation()}>
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <h2 className="text-xl font-bold text-indigo-700">{detail.title}</h2>
                                <p className="text-sm text-gray-600 mt-1">{detail.author || ''} · {detail.category || ''} · {detail.bookId}</p>
                            </div>
                            <StatusPill status={detail.status} />
                        </div>
                        <p className="text-xs text-gray-500 mt-2">{[detail.publisher, detail.edition ? ('Ed. ' + detail.edition) : '', detail.publicationYear, detail.subject, detail.shelfLocation].filter(Boolean).join(' · ')}</p>
                        {detail.description && <p className="text-sm text-gray-600 mt-2">{detail.description}</p>}

                        <div className="grid grid-cols-4 gap-2 mt-4 text-center">
                            {[
                                ['Available', detail.availableCopies], ['Issued', detail.issuedCopies],
                                ['Reserved', detail.reservedCopies], ['Damaged', detail.damagedCopies],
                                ['Lost', detail.lostCopies], ['Total', detail.totalCopies]
                            ].map(([label, value]) => (
                                <div key={label} className="bg-gray-50 rounded-lg p-2">
                                    <div className="text-lg font-black">{value ?? 0}</div>
                                    <div className="text-[10px] uppercase font-semibold text-gray-500">{label}</div>
                                </div>
                            ))}
                            <div className="bg-amber-50 rounded-lg p-2">
                                <div className="text-lg font-black text-amber-600">{detail.liveReservations ?? 0}</div>
                                <div className="text-[10px] uppercase font-semibold text-gray-500">Live Reservations</div>
                            </div>
                        </div>

                        <div className="mt-4">
                            <h3 className="text-sm font-bold uppercase text-gray-500 mb-2"><FaLayerGroup className="mr-1" /> Copies</h3>
                            <table className="w-full text-xs">
                                <thead className="bg-gray-50 text-left text-gray-500 uppercase">
                                    <tr><th className="py-2 px-2">Copy</th><th className="py-2 px-2">Status</th><th className="py-2 px-2">Condition</th></tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {(Array.isArray(detail.copies) ? detail.copies : []).map(c => (
                                        <tr key={c._id}>
                                            <td className="py-2 px-2 font-mono">{c.copyCode}</td>
                                            <td className="py-2 px-2"><StatusPill status={c.status} /></td>
                                            <td className="py-2 px-2">{c.condition || 'Good'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SearchCatalog;