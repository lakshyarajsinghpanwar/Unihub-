import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { 
    FaPlus, FaSearch, FaPencilAlt, FaEye, FaSpinner, FaBan, FaTrashAlt, 
    FaCheck, FaBook, FaBarcode, FaMapMarkerAlt, FaTimes, FaLayerGroup, FaUndo
} from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, LibraryHeader, LibraryMetricStrip,
    inputCls, labelCls, btnPrimary, btnGhost, btnDanger, modalBackdrop, modalPanel,
    EmptyRow, LoadingRow
} from './LibraryShared';

const emptyForm = {
    bookId: '', isbn: '', title: '', author: '', publisher: '', edition: '',
    category: '', subject: '', language: 'English', publicationYear: '', shelfLocation: '', description: '', copies: 0
};

const BookInventory = () => {
    const config = useAuthConfig();
    const [books, setBooks] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState({ category: '', language: '', status: '' });
    const [modal, setModal] = useState(null); // 'add' | 'edit' | 'details'
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);
    const [selectedBook, setSelectedBook] = useState(null);
    const [copies, setCopies] = useState([]);
    const [copyAddForm, setCopyAddForm] = useState({ count: 1, condition: 'Good', notes: '' });
    const [retiringBook, setRetiringBook] = useState(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (search.trim()) params.set('search', search.trim());
            if (filter.category) params.set('category', filter.category);
            if (filter.language) params.set('language', filter.language);
            if (filter.status) params.set('status', filter.status);
            params.set('perPage', '200');
            const res = await fetch(`${LIBRARY_API}/books?${params.toString()}`, config);
            const data = await res.json();
            setBooks(Array.isArray(data.books) ? data.books : []);
            setCategories(Array.isArray(data.categories) ? data.categories : []);
        } catch (err) {
            toast.error(err.message || 'Failed to load books');
        } finally {
            setLoading(false);
        }
    }, [config, search, filter]);

    useEffect(() => {
        const t = setTimeout(load, 250);
        return () => clearTimeout(t);
    }, [load]);

    const openAdd = () => { setForm(emptyForm); setModal('add'); };

    const openEdit = (b) => {
        setSelectedBook(b);
        setForm({
            bookId: b.bookId, isbn: b.isbn || '', title: b.title, author: b.author || '',
            publisher: b.publisher || '', edition: b.edition || '', category: b.category || '',
            subject: b.subject || '', language: b.language || 'English', publicationYear: b.publicationYear || '',
            shelfLocation: b.shelfLocation || '', description: b.description || '', copies: 0
        });
        setModal('edit');
    };

    const openDetails = async (b) => {
        setSelectedBook(b);
        setCopyAddForm({ count: 1, condition: 'Good', notes: '' });
        setModal('details');
        try {
            const res = await fetch(`${LIBRARY_API}/copies?bookId=${b._id}`, config);
            const json = await res.json();
            setCopies(Array.isArray(json) ? json : []);
        } catch (err) {
            toast.error(err.message || 'Failed to load copies');
        }
    };

    const saveBook = async () => {
        const cleanId = form.bookId.trim().toUpperCase();
        const cleanTitle = form.title.trim();
        if (!cleanId || !cleanTitle) { 
            toast.error('Book ID and Title are required'); 
            return; 
        }

        if (!/^[A-Za-z0-9-]{1,50}$/.test(cleanId)) {
            toast.error('Book ID may only contain letters, numbers, and hyphens');
            return;
        }

        if (form.publicationYear) {
            const yr = Number(form.publicationYear);
            const currentYr = new Date().getFullYear();
            if (!Number.isInteger(yr) || yr < 1000 || yr > currentYr + 1) {
                toast.error(`Please enter a valid publication year (between 1000 and ${currentYr + 1})`);
                return;
            }
        }

        if (modal === 'add' && form.copies && Number(form.copies) < 0) {
            toast.error('Initial copies cannot be negative');
            return;
        }

        setSaving(true);
        try {
            if (modal === 'add') {
                const res = await fetch(`${LIBRARY_API}/books`, {
                    method: 'POST', ...config,
                    headers: { 'Content-Type': 'application/json', ...config.headers },
                    body: JSON.stringify({ 
                        ...form, 
                        bookId: cleanId,
                        title: cleanTitle,
                        publicationYear: form.publicationYear ? Number(form.publicationYear) : undefined, 
                        copies: Number(form.copies) || 0 
                    })
                });
                const json = await res.json();
                if (!res.ok) throw new Error(json.message || 'Failed to create book');
                toast.success(`Book "${json.title}" created with ${json.totalCopies || 0} copies`);
            } else {
                const res = await fetch(`${LIBRARY_API}/books/${selectedBook._id}`, {
                    method: 'PUT', ...config,
                    headers: { 'Content-Type': 'application/json', ...config.headers },
                    body: JSON.stringify({ 
                        ...form, 
                        title: cleanTitle,
                        publicationYear: form.publicationYear ? Number(form.publicationYear) : undefined 
                    })
                });
                const json = await res.json();
                if (!res.ok) throw new Error(json.message || 'Failed to update book');
                toast.success(`Book "${json.title}" updated`);
            }
            setModal(null);
            load();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    const setBookStatus = async (b, status) => {
        try {
            const res = await fetch(`${LIBRARY_API}/books/${b._id}/status`, {
                method: 'POST', ...config,
                headers: { 'Content-Type': 'application/json', ...config.headers },
                body: JSON.stringify({ status })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Status update failed');
            toast.success(`Book marked ${status}`);
            setRetiringBook(null);
            load();
        } catch (err) {
            toast.error(err.message);
        }
    };

    const addCopies = async () => {
        const count = Number(copyAddForm.count);
        if (!Number.isInteger(count) || count < 1 || count > 100) { 
            toast.error('Copy count must be an integer between 1 and 100'); 
            return; 
        }
        setSaving(true);
        try {
            const res = await fetch(`${LIBRARY_API}/books/${selectedBook._id}/copies`, {
                method: 'POST', ...config,
                headers: { 'Content-Type': 'application/json', ...config.headers },
                body: JSON.stringify(copyAddForm)
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Failed to add copies');
            toast.success(`Added ${count} new copy/copies`);
            setCopies(Array.isArray(json.copies) ? json.copies : copies);
            if (json.book) setSelectedBook(json.book);
            setCopyAddForm({ count: 1, condition: 'Good', notes: '' });
            load();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    const patchCopy = async (c, status) => {
        try {
            const res = await fetch(`${LIBRARY_API}/copies/${c._id}`, {
                method: 'PATCH', ...config,
                headers: { 'Content-Type': 'application/json', ...config.headers },
                body: JSON.stringify({ status })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Copy update failed');
            toast.success(`Copy ${c.copyCode} status updated to ${status}`);
            openDetails(selectedBook);
            load();
        } catch (err) {
            toast.error(err.message);
        }
    };

    const totals = books.reduce((acc, b) => ({
        total: acc.total + (b.totalCopies || 0),
        available: acc.available + (b.availableCopies || 0),
        issued: acc.issued + (b.issuedCopies || 0),
        reserved: acc.reserved + (b.reservedCopies || 0),
        damaged: acc.damaged + (b.damagedCopies || 0),
        lost: acc.lost + (b.lostCopies || 0)
    }), { total: 0, available: 0, issued: 0, reserved: 0, damaged: 0, lost: 0 });

    const metricItems = [
        { label: 'Titles', value: books.length, color: 'text-gray-900', subtext: 'registered' },
        { label: 'Total Copies', value: totals.total, color: 'text-gray-900' },
        { label: 'Available', value: totals.available, color: 'text-emerald-700' },
        { label: 'Issued', value: totals.issued, color: 'text-sky-700' },
        { label: 'Reserved', value: totals.reserved, color: 'text-violet-700' },
        { label: 'Damaged / Lost', value: totals.damaged + totals.lost, color: 'text-rose-700' }
    ];

    return (
        <div className="space-y-4">
            {/* Header */}
            <LibraryHeader 
                title="Book Inventory"
                subtitle="Central book title catalog, classification records, and physical copy tracking."
                action={
                    <button onClick={openAdd} className={btnPrimary}>
                        <FaPlus className="text-xs" /> Add Book
                    </button>
                }
            />

            {/* Compact Metric Strip */}
            <LibraryMetricStrip items={metricItems} />

            {/* Compact Filter Toolbar */}
            <div className="bg-white border border-gray-200/90 rounded-xl p-2.5 flex items-center justify-between gap-2.5 flex-wrap shadow-2xs">
                <div className="relative flex-1 min-w-[220px]">
                    <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                    <input
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search title, author, ISBN, book ID…"
                        className={`${inputCls} pl-8 py-1 text-xs`}
                    />
                </div>
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                    <select 
                        value={filter.category} 
                        onChange={e => setFilter({ ...filter, category: e.target.value })} 
                        className="border border-gray-300 rounded-lg px-2.5 py-1 text-xs text-gray-900 bg-white shadow-2xs focus:outline-none focus:ring-1 focus:ring-blue-500 w-full sm:w-36 shrink-0"
                        aria-label="Filter by Category"
                    >
                        <option value="">All Categories</option>
                        {categories.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <select 
                        value={filter.language} 
                        onChange={e => setFilter({ ...filter, language: e.target.value })} 
                        className="border border-gray-300 rounded-lg px-2.5 py-1 text-xs text-gray-900 bg-white shadow-2xs focus:outline-none focus:ring-1 focus:ring-blue-500 w-full sm:w-32 shrink-0"
                        aria-label="Filter by Language"
                    >
                        <option value="">All Languages</option>
                        {['English', 'Hindi', 'Gujarati', 'Other'].map(l => <option key={l} value={l}>{l}</option>)}
                    </select>
                    <select 
                        value={filter.status} 
                        onChange={e => setFilter({ ...filter, status: e.target.value })} 
                        className="border border-gray-300 rounded-lg px-2.5 py-1 text-xs text-gray-900 bg-white shadow-2xs focus:outline-none focus:ring-1 focus:ring-blue-500 w-full sm:w-32 shrink-0"
                        aria-label="Filter by Status"
                    >
                        <option value="">All Statuses</option>
                        {['Active', 'Inactive', 'Retired'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    {(search || filter.category || filter.language || filter.status) && (
                        <button 
                            onClick={() => { setSearch(''); setFilter({ category: '', language: '', status: '' }); }}
                            className="px-2 py-1 text-xs text-gray-500 hover:text-gray-800 transition-colors"
                            title="Reset filters"
                        >
                            Reset
                        </button>
                    )}
                </div>
            </div>

            {/* Inventory Table */}
            <div className="bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-gray-50/75 border-b border-gray-200 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                            <tr>
                                <th className="px-3.5 py-2.5">Book ID</th>
                                <th className="px-3.5 py-2.5">Title / Author</th>
                                <th className="px-3.5 py-2.5">Category</th>
                                <th className="px-3.5 py-2.5 text-center">Total</th>
                                <th className="px-3.5 py-2.5 text-center">Avail</th>
                                <th className="px-3.5 py-2.5 text-center">Issued</th>
                                <th className="px-3.5 py-2.5 text-center">Resv</th>
                                <th className="px-3.5 py-2.5 text-center">Dmg/Lost</th>
                                <th className="px-3.5 py-2.5">Status</th>
                                <th className="px-3.5 py-2.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-gray-700">
                            {loading ? (
                                <LoadingRow colSpan={10} />
                            ) : books.length === 0 ? (
                                <EmptyRow colSpan={10} message="No books found matching the current criteria." />
                            ) : (
                                books.map(b => (
                                    <tr key={b._id} className="hover:bg-blue-50/20 transition-colors">
                                        <td className="px-3.5 py-2 font-mono font-semibold text-blue-700 whitespace-nowrap">
                                            {b.bookId}
                                        </td>
                                        <td className="px-3.5 py-2 max-w-xs">
                                            <div className="font-semibold text-gray-900 truncate" title={b.title}>
                                                {b.title}
                                            </div>
                                            <div className="text-[11px] text-gray-400 truncate">
                                                {b.author || 'Unknown author'}
                                                {b.isbn ? ` · ISBN ${b.isbn}` : ''}
                                            </div>
                                        </td>
                                        <td className="px-3.5 py-2 whitespace-nowrap text-gray-600">
                                            {b.category || '—'}
                                        </td>
                                        <td className="px-3.5 py-2 text-center font-bold text-gray-900">
                                            {b.totalCopies ?? 0}
                                        </td>
                                        <td className="px-3.5 py-2 text-center font-bold text-emerald-700">
                                            {b.availableCopies ?? 0}
                                        </td>
                                        <td className="px-3.5 py-2 text-center font-bold text-sky-700">
                                            {b.issuedCopies ?? 0}
                                        </td>
                                        <td className="px-3.5 py-2 text-center font-bold text-violet-700">
                                            {b.reservedCopies ?? 0}
                                        </td>
                                        <td className="px-3.5 py-2 text-center font-bold text-rose-700">
                                            {(b.damagedCopies ?? 0) + (b.lostCopies ?? 0)}
                                        </td>
                                        <td className="px-3.5 py-2 whitespace-nowrap">
                                            <StatusPill status={b.status} />
                                        </td>
                                        <td className="px-3.5 py-2 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5 justify-end">
                                                {/* View action: ONLY eye icon with title and aria-label */}
                                                <button
                                                    onClick={() => openDetails(b)}
                                                    title="View book details & copies"
                                                    aria-label={`View ${b.title} details and copies`}
                                                    className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                >
                                                    <FaEye size={13} />
                                                </button>
                                                {/* Edit action */}
                                                <button
                                                    onClick={() => openEdit(b)}
                                                    title="Edit book metadata"
                                                    aria-label={`Edit ${b.title}`}
                                                    className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded transition-colors"
                                                >
                                                    <FaPencilAlt size={12} />
                                                </button>
                                                {/* Status toggle */}
                                                {b.status === 'Active' ? (
                                                    <button
                                                        onClick={() => setBookStatus(b, 'Inactive')}
                                                        title="Deactivate book title"
                                                        aria-label={`Deactivate ${b.title}`}
                                                        className="p-1.5 text-amber-500 hover:text-amber-700 hover:bg-amber-50 rounded transition-colors"
                                                    >
                                                        <FaBan size={12} />
                                                    </button>
                                                ) : b.status === 'Inactive' ? (
                                                    <button
                                                        onClick={() => setBookStatus(b, 'Active')}
                                                        title="Reactivate book title"
                                                        aria-label={`Reactivate ${b.title}`}
                                                        className="p-1.5 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 rounded transition-colors"
                                                    >
                                                        <FaCheck size={12} />
                                                    </button>
                                                ) : null}
                                                {/* Retire action */}
                                                {b.status !== 'Retired' && (
                                                    <button
                                                        onClick={() => setRetiringBook(b)}
                                                        title="Retire book title from catalog"
                                                        aria-label={`Retire ${b.title}`}
                                                        className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded transition-colors"
                                                    >
                                                        <FaTrashAlt size={12} />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Retire Book Confirmation Modal */}
            {retiringBook && (
                <div className={modalBackdrop} onClick={() => setRetiringBook(null)}>
                    <div className={`${modalPanel} max-w-sm`} onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-2.5 text-rose-600 mb-2">
                            <FaTrashAlt size={16} />
                            <h3 className="text-sm font-bold text-gray-900">Confirm Book Retirement</h3>
                        </div>
                        <p className="text-xs text-gray-600 leading-relaxed">
                            Are you sure you want to retire <span className="font-semibold text-gray-900">"{retiringBook.title}" ({retiringBook.bookId})</span>? 
                            All physical copies not currently issued will be marked as Retired.
                        </p>
                        <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-gray-100">
                            <button className={btnGhost} onClick={() => setRetiringBook(null)}>Cancel</button>
                            <button className={btnDanger} onClick={() => setBookStatus(retiringBook, 'Retired')}>
                                Confirm Retire
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add / Edit Book Modal */}
            {(modal === 'add' || modal === 'edit') && (
                <div className={modalBackdrop} onClick={() => setModal(null)}>
                    <div className={`${modalPanel} max-w-2xl`} onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
                            <div>
                                <h2 className="text-base font-bold text-gray-900">
                                    {modal === 'add' ? 'Add New Book' : `Edit Book — ${selectedBook?.bookId || ''}`}
                                </h2>
                                <p className="text-[11px] text-gray-400">
                                    {modal === 'add' ? 'Enter title details and optional initial physical copies.' : 'Update catalog metadata and shelf location.'}
                                </p>
                            </div>
                            <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600 p-1" aria-label="Close modal">
                                <FaTimes size={14} />
                            </button>
                        </div>

                        <div className="space-y-4 text-xs">
                            {/* 1. Identification */}
                            <div>
                                <div className="text-[10px] font-bold text-blue-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                                    <FaBarcode size={10} /> Identification
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className={labelCls}>Book ID *</label>
                                        <input 
                                            className={inputCls} 
                                            value={form.bookId} 
                                            disabled={modal === 'edit'} 
                                            onChange={e => setForm({ ...form, bookId: e.target.value.toUpperCase() })} 
                                            placeholder="e.g. LIB-CSE-101" 
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>ISBN</label>
                                        <input 
                                            className={inputCls} 
                                            value={form.isbn} 
                                            onChange={e => setForm({ ...form, isbn: e.target.value })} 
                                            placeholder="e.g. 978-0132350884" 
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={labelCls}>Title *</label>
                                        <input 
                                            className={inputCls} 
                                            value={form.title} 
                                            onChange={e => setForm({ ...form, title: e.target.value })} 
                                            placeholder="Complete title of the book" 
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={labelCls}>Author(s)</label>
                                        <input 
                                            className={inputCls} 
                                            value={form.author} 
                                            onChange={e => setForm({ ...form, author: e.target.value })} 
                                            placeholder="Author names, separated by comma" 
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* 2. Publication */}
                            <div className="pt-2 border-t border-gray-100">
                                <div className="text-[10px] font-bold text-blue-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                                    <FaBook size={10} /> Publication Details
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className={labelCls}>Publisher</label>
                                        <input 
                                            className={inputCls} 
                                            value={form.publisher} 
                                            onChange={e => setForm({ ...form, publisher: e.target.value })} 
                                            placeholder="e.g. Pearson, O'Reilly" 
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Edition</label>
                                        <input 
                                            className={inputCls} 
                                            value={form.edition} 
                                            onChange={e => setForm({ ...form, edition: e.target.value })} 
                                            placeholder="e.g. 2nd Edition" 
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Publication Year</label>
                                        <input 
                                            className={inputCls} 
                                            type="number" 
                                            value={form.publicationYear} 
                                            onChange={e => setForm({ ...form, publicationYear: e.target.value })} 
                                            placeholder="e.g. 2022" 
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Language</label>
                                        <select 
                                            className={inputCls} 
                                            value={form.language} 
                                            onChange={e => setForm({ ...form, language: e.target.value })}
                                        >
                                            {['English', 'Hindi', 'Gujarati', 'Other'].map(l => <option key={l} value={l}>{l}</option>)}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* 3. Classification & Inventory */}
                            <div className="pt-2 border-t border-gray-100">
                                <div className="text-[10px] font-bold text-blue-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                                    <FaLayerGroup size={10} /> Classification & Shelf Location
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className={labelCls}>Category</label>
                                        <input 
                                            className={inputCls} 
                                            value={form.category} 
                                            onChange={e => setForm({ ...form, category: e.target.value })} 
                                            placeholder="e.g. Computer Science" 
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Subject</label>
                                        <input 
                                            className={inputCls} 
                                            value={form.subject} 
                                            onChange={e => setForm({ ...form, subject: e.target.value })} 
                                            placeholder="e.g. Algorithms & Complexity" 
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Shelf / Location</label>
                                        <input 
                                            className={inputCls} 
                                            value={form.shelfLocation} 
                                            onChange={e => setForm({ ...form, shelfLocation: e.target.value })} 
                                            placeholder="e.g. Rack A-1, Shelf 3" 
                                        />
                                    </div>
                                    {modal === 'add' && (
                                        <div>
                                            <label className={labelCls}>Initial Copies to Generate</label>
                                            <input 
                                                className={inputCls} 
                                                type="number" 
                                                min="0" 
                                                max="100"
                                                value={form.copies} 
                                                onChange={e => setForm({ ...form, copies: e.target.value })} 
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* 4. Description */}
                            <div className="pt-2 border-t border-gray-100">
                                <label className={labelCls}>Brief Description / Abstract</label>
                                <textarea 
                                    className={inputCls} 
                                    rows="2" 
                                    value={form.description} 
                                    onChange={e => setForm({ ...form, description: e.target.value })} 
                                    placeholder="Synopsis, intended syllabus coverage, or edition remarks..."
                                />
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex justify-end gap-2 mt-5 pt-3 border-t border-gray-100">
                            <button className={btnGhost} onClick={() => setModal(null)} disabled={saving}>Cancel</button>
                            <button className={btnPrimary} disabled={saving} onClick={saveBook}>
                                {saving ? <><FaSpinner className="animate-spin text-xs" /> Saving…</> : modal === 'add' ? 'Create Book' : 'Update Book'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Book Details & Copy Management Modal */}
            {modal === 'details' && selectedBook && (
                <div className={modalBackdrop} onClick={() => setModal(null)}>
                    <div className={`${modalPanel} max-w-4xl`} onClick={e => e.stopPropagation()}>
                        {/* Modal Header */}
                        <div className="flex items-start justify-between pb-3 border-b border-gray-100 mb-3">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                        {selectedBook.bookId}
                                    </span>
                                    <h2 className="text-base font-bold text-gray-900">{selectedBook.title}</h2>
                                    <StatusPill status={selectedBook.status} />
                                </div>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    {selectedBook.author ? `By ${selectedBook.author}` : 'Unknown author'}
                                    {selectedBook.publisher ? ` · ${selectedBook.publisher}` : ''}
                                    {selectedBook.publicationYear ? ` (${selectedBook.publicationYear})` : ''}
                                </p>
                            </div>
                            <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600 p-1" aria-label="Close modal">
                                <FaTimes size={14} />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                            {/* Left Column: Book Information */}
                            <div className="lg:col-span-1 bg-gray-50/75 border border-gray-200/80 rounded-lg p-3 space-y-2.5 text-xs">
                                <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider border-b border-gray-200/70 pb-1.5">
                                    Book Information
                                </div>
                                <div className="space-y-1.5">
                                    <div>
                                        <span className="text-gray-400 text-[10px] uppercase block font-semibold">Category</span>
                                        <span className="font-medium text-gray-800">{selectedBook.category || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400 text-[10px] uppercase block font-semibold">Subject</span>
                                        <span className="font-medium text-gray-800">{selectedBook.subject || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400 text-[10px] uppercase block font-semibold">ISBN</span>
                                        <span className="font-mono text-gray-800">{selectedBook.isbn || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400 text-[10px] uppercase block font-semibold">Edition & Language</span>
                                        <span className="font-medium text-gray-800">{selectedBook.edition || '1st'} · {selectedBook.language || 'English'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-400 text-[10px] uppercase block font-semibold">Shelf Location</span>
                                        <span className="font-semibold text-gray-900 flex items-center gap-1 mt-0.5">
                                            <FaMapMarkerAlt className="text-blue-500 text-[10px]" />
                                            {selectedBook.shelfLocation || 'Unassigned'}
                                        </span>
                                    </div>
                                    {selectedBook.description && (
                                        <div>
                                            <span className="text-gray-400 text-[10px] uppercase block font-semibold">Description</span>
                                            <p className="text-[11px] text-gray-600 mt-0.5 leading-relaxed">
                                                {selectedBook.description}
                                            </p>
                                        </div>
                                    )}
                                </div>
                                <div className="pt-2 border-t border-gray-200/70 flex justify-between items-center text-[11px] text-gray-500">
                                    <span>Total copies: <b className="text-gray-900">{selectedBook.totalCopies ?? copies.length}</b></span>
                                    <span>Available: <b className="text-emerald-700">{selectedBook.availableCopies ?? copies.filter(c => c.status === 'Available').length}</b></span>
                                </div>
                            </div>

                            {/* Right Column: Physical Copies & Add Copies Form */}
                            <div className="lg:col-span-2 space-y-3">
                                {/* Sub-form to Add Copies */}
                                <div className="bg-blue-50/40 border border-blue-100 rounded-lg p-3">
                                    <div className="text-[10px] font-bold text-blue-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                                        <FaPlus size={9} /> Add Physical Copies
                                    </div>
                                    <div className="flex items-end gap-2 flex-wrap">
                                        <div className="w-20">
                                            <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Count</label>
                                            <input 
                                                className={`${inputCls} py-1 text-xs`} 
                                                type="number" 
                                                min="1" 
                                                max="100" 
                                                value={copyAddForm.count} 
                                                onChange={e => setCopyAddForm({ ...copyAddForm, count: e.target.value })} 
                                            />
                                        </div>
                                        <div className="w-28">
                                            <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Condition</label>
                                            <select 
                                                className={`${inputCls} py-1 text-xs`} 
                                                value={copyAddForm.condition} 
                                                onChange={e => setCopyAddForm({ ...copyAddForm, condition: e.target.value })}
                                            >
                                                <option value="Good">Good</option>
                                                <option value="Damaged">Damaged</option>
                                            </select>
                                        </div>
                                        <div className="flex-1 min-w-[120px]">
                                            <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Acquisition Notes</label>
                                            <input 
                                                className={`${inputCls} py-1 text-xs`} 
                                                value={copyAddForm.notes} 
                                                onChange={e => setCopyAddForm({ ...copyAddForm, notes: e.target.value })} 
                                                placeholder="Optional batch note" 
                                            />
                                        </div>
                                        <button 
                                            className={btnPrimary} 
                                            disabled={saving} 
                                            onClick={addCopies}
                                        >
                                            {saving ? <FaSpinner className="animate-spin text-xs" /> : <><FaPlus size={10} /> Add Copies</>}
                                        </button>
                                    </div>
                                </div>

                                {/* Physical Copies Table */}
                                <div className="border border-gray-200 rounded-lg overflow-hidden">
                                    <div className="overflow-x-auto max-h-[38vh] overflow-y-auto">
                                        <table className="w-full text-left border-collapse text-xs">
                                            <thead className="bg-gray-50 border-b border-gray-200 text-[10px] font-bold text-gray-500 uppercase tracking-wider sticky top-0">
                                                <tr>
                                                    <th className="px-3 py-2">Copy Code</th>
                                                    <th className="px-3 py-2 text-center">#</th>
                                                    <th className="px-3 py-2">Status</th>
                                                    <th className="px-3 py-2">Condition</th>
                                                    <th className="px-3 py-2 text-right">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100 text-gray-700">
                                                {copies.length === 0 ? (
                                                    <EmptyRow colSpan={5} message="No physical copies registered for this title." />
                                                ) : (
                                                    copies.map(c => (
                                                        <tr key={c._id} className="hover:bg-gray-50/60 transition-colors">
                                                            <td className="px-3 py-1.5 font-mono font-semibold text-blue-700">
                                                                {c.copyCode}
                                                            </td>
                                                            <td className="px-3 py-1.5 text-center text-gray-500 text-[11px]">
                                                                {c.copyNumber}
                                                            </td>
                                                            <td className="px-3 py-1.5">
                                                                <StatusPill status={c.status} />
                                                            </td>
                                                            <td className="px-3 py-1.5">
                                                                <StatusPill status={c.condition} />
                                                            </td>
                                                            <td className="px-3 py-1.5 text-right whitespace-nowrap">
                                                                {c.status === 'Available' && (
                                                                    <div className="inline-flex items-center gap-1.5 text-[11px]">
                                                                        <button 
                                                                            title="Mark copy as damaged" 
                                                                            onClick={() => patchCopy(c, 'Damaged')} 
                                                                            className="text-amber-600 hover:text-amber-800 font-medium cursor-pointer"
                                                                        >
                                                                            Damage
                                                                        </button>
                                                                        <span className="text-gray-300">·</span>
                                                                        <button 
                                                                            title="Mark copy as lost" 
                                                                            onClick={() => patchCopy(c, 'Lost')} 
                                                                            className="text-rose-600 hover:text-rose-800 font-medium cursor-pointer"
                                                                        >
                                                                            Lost
                                                                        </button>
                                                                        <span className="text-gray-300">·</span>
                                                                        <button 
                                                                            title="Retire physical copy" 
                                                                            onClick={() => patchCopy(c, 'Retired')} 
                                                                            className="text-gray-400 hover:text-gray-700 font-medium cursor-pointer"
                                                                        >
                                                                            Retire
                                                                        </button>
                                                                    </div>
                                                                )}
                                                                {(c.status === 'Damaged' || c.status === 'Lost') && (
                                                                    <div className="inline-flex items-center gap-1.5 text-[11px]">
                                                                        <button 
                                                                            title="Restore copy to available" 
                                                                            onClick={() => patchCopy(c, 'Available')} 
                                                                            className="text-emerald-700 hover:text-emerald-900 font-medium cursor-pointer flex items-center gap-1"
                                                                        >
                                                                            <FaUndo size={9} /> Restore
                                                                        </button>
                                                                        <span className="text-gray-300">·</span>
                                                                        <button 
                                                                            title="Retire copy" 
                                                                            onClick={() => patchCopy(c, 'Retired')} 
                                                                            className="text-gray-400 hover:text-gray-700 font-medium cursor-pointer"
                                                                        >
                                                                            Retire
                                                                        </button>
                                                                    </div>
                                                                )}
                                                                {(c.status === 'Issued' || c.status === 'Reserved') && (
                                                                    <span className="text-[11px] text-gray-400 font-medium">In circulation</span>
                                                                )}
                                                                {c.status === 'Retired' && (
                                                                    <span className="text-[11px] text-gray-400 font-medium">Retired</span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="flex justify-end pt-3 border-t border-gray-100 mt-4">
                            <button className={btnGhost} onClick={() => setModal(null)}>Close</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BookInventory;