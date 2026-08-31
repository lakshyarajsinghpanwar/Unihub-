import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { FaPlus, FaSearch, FaPencilAlt, FaCopy, FaEye, FaSpinner, FaBan, FaTrashAlt, FaCheck } from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, StatCard,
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
    const [modal, setModal] = useState(null); // 'add' | 'edit' | 'copies'
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);
    const [selectedBook, setSelectedBook] = useState(null);
    const [copies, setCopies] = useState([]);
    const [copyAddForm, setCopyAddForm] = useState({ count: 1, condition: 'Good', notes: '' });

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (search.trim()) params.set('search', search.trim());
            if (filter.category) params.set('category', filter.category);
            if (filter.language) params.set('language', filter.language);
            if (filter.status) params.set('status', filter.status);
            params.set('perPage', '200');
            const data = await (await fetch(`${LIBRARY_API}/books?${params.toString()}`, config)).json();
            setBooks(Array.isArray(data.books) ? data.books : []);
            setCategories(Array.isArray(data.categories) ? data.categories : []);
        } catch (err) {
            toast.error(err.message || 'Failed to load books');
        } finally {
            setLoading(false);
        }
    }, [config, search, filter]);

    useEffect(() => {
        const t = setTimeout(load, 300);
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

    const saveBook = async () => {
        if (!form.bookId || !form.title) { toast.error('Book ID and Title are required'); return; }
        setSaving(true);
        try {
            if (modal === 'add') {
                const res = await fetch(`${LIBRARY_API}/books`, {
                    method: 'POST', ...config,
                    headers: { 'Content-Type': 'application/json', ...config.headers },
                    body: JSON.stringify({ ...form, publicationYear: form.publicationYear ? Number(form.publicationYear) : undefined, copies: Number(form.copies) || 0 })
                });
                const json = await res.json();
                if (!res.ok) throw new Error(json.message || 'Failed to create book');
                toast.success(`Book "${json.title}" created with ${json.totalCopies || 0} copies`);
            } else {
                const res = await fetch(`${LIBRARY_API}/books/${selectedBook._id}`, {
                    method: 'PUT', ...config,
                    headers: { 'Content-Type': 'application/json', ...config.headers },
                    body: JSON.stringify({ ...form, publicationYear: form.publicationYear ? Number(form.publicationYear) : undefined })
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
            load();
        } catch (err) {
            toast.error(err.message);
        }
    };

    const openCopies = async (b) => {
        setSelectedBook(b);
        setCopyAddForm({ count: 1, condition: 'Good', notes: '' });
        setModal('copies');
        try {
            const res = await fetch(`${LIBRARY_API}/copies?bookId=${b._id}`, config);
            const json = await res.json();
            setCopies(Array.isArray(json) ? json : []);
        } catch (err) {
            toast.error(err.message || 'Failed to load copies');
        }
    };

    const addCopies = async () => {
        if (!Number(copyAddForm.count) || Number(copyAddForm.count) < 1) { toast.error('Copy count must be at least 1'); return; }
        setSaving(true);
        try {
            const res = await fetch(`${LIBRARY_API}/books/${selectedBook._id}/copies`, {
                method: 'POST', ...config,
                headers: { 'Content-Type': 'application/json', ...config.headers },
                body: JSON.stringify(copyAddForm)
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Failed to add copies');
            toast.success(`Added ${copyAddForm.count} copy/copies`);
            setCopies(Array.isArray(json.copies) ? json.copies : copies);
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
            toast.success(`Copy ${c.copyCode} → ${status}`);
            openCopies(selectedBook);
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

    return (
        <div>
            <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
                <h1 className="text-3xl font-bold">Book Inventory</h1>
                <div className="flex items-center gap-2 flex-wrap">
                    <div className="relative">
                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search title, author, ISBN, book ID…"
                            className={`${inputCls} pl-9 w-72`}
                        />
                    </div>
                    <button onClick={openAdd} className={btnPrimary}><FaPlus /> Add Book</button>
                </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-6">
                <StatCard label="Titles" value={books.length} icon={<FaCopy />} />
                <StatCard label="Total Copies" value={totals.total} icon={<FaCopy />} />
                <StatCard label="Available" value={totals.available} icon={<FaCheck />} tone="bg-emerald-50 text-emerald-600" />
                <StatCard label="Issued" value={totals.issued} icon={<FaCopy />} tone="bg-sky-50 text-sky-600" />
                <StatCard label="Reserved" value={totals.reserved} icon={<FaCopy />} tone="bg-violet-50 text-violet-600" />
                <StatCard label="Damaged/Lost" value={totals.damaged + totals.lost} icon={<FaBan />} tone="bg-rose-50 text-rose-600" />
            </div>

            <div className="flex gap-2 mb-4 flex-wrap">
                <select value={filter.category} onChange={e => setFilter({ ...filter, category: e.target.value })} className={inputCls + ' w-48'}>
                    <option value="">All Categories</option>
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={filter.language} onChange={e => setFilter({ ...filter, language: e.target.value })} className={inputCls + ' w-40'}>
                    <option value="">All Languages</option>
                    {['English', 'Hindi', 'Gujarati', 'Other'].map(l => <option key={l} value={l}>{l}</option>)}
                </select>
                <select value={filter.status} onChange={e => setFilter({ ...filter, status: e.target.value })} className={inputCls + ' w-40'}>
                    <option value="">All Statuses</option>
                    {['Active', 'Inactive', 'Retired'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
            </div>

            <div className="bg-white rounded-xl shadow-md overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                            <tr>
                                <th className="px-4 py-3">Book ID</th>
                                <th className="px-4 py-3">Title / Author</th>
                                <th className="px-4 py-3">Category</th>
                                <th className="px-4 py-3 text-center">Total</th>
                                <th className="px-4 py-3 text-center">Avail</th>
                                <th className="px-4 py-3 text-center">Issued</th>
                                <th className="px-4 py-3 text-center">Resv</th>
                                <th className="px-4 py-3 text-center">Dmg/Lost</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? <LoadingRow colSpan={10} /> : books.length === 0 ? <EmptyRow colSpan={10} message="No books found. Add your first book." /> :
                                books.map(b => (
                                    <tr key={b._id} className="hover:bg-gray-50">
                                        <td className="px-4 py-3 font-mono font-semibold text-primary">{b.bookId}</td>
                                        <td className="px-4 py-3">
                                            <div className="font-semibold text-gray-900">{b.title}</div>
                                            <div className="text-xs text-gray-500">{b.author || '—'}{b.isbn ? `  ·  ISBN ${b.isbn}` : ''}</div>
                                        </td>
                                        <td className="px-4 py-3">{b.category || '—'}</td>
                                        <td className="px-4 py-3 text-center font-semibold">{b.totalCopies ?? 0}</td>
                                        <td className="px-4 py-3 text-center text-emerald-600 font-semibold">{b.availableCopies ?? 0}</td>
                                        <td className="px-4 py-3 text-center text-sky-600 font-semibold">{b.issuedCopies ?? 0}</td>
                                        <td className="px-4 py-3 text-center text-violet-600 font-semibold">{b.reservedCopies ?? 0}</td>
                                        <td className="px-4 py-3 text-center text-rose-600 font-semibold">{(b.damagedCopies ?? 0) + (b.lostCopies ?? 0)}</td>
                                        <td className="px-4 py-3"><StatusPill status={b.status} /></td>
                                        <td className="px-4 py-3 text-right whitespace-nowrap">
                                            <button title="View & manage copies" onClick={() => openCopies(b)} className="text-primary hover:text-indigo-700 mx-1"><FaEye /></button>
                                            <button title="Edit book info" onClick={() => openEdit(b)} className="text-gray-500 hover:text-gray-800 mx-1"><FaPencilAlt /></button>
                                            {b.status === 'Active'
                                                ? <button title="Deactivate" onClick={() => setBookStatus(b, 'Inactive')} className="text-amber-500 hover:text-amber-700 mx-1"><FaBan /></button>
                                                : b.status === 'Inactive'
                                                    ? <button title="Reactivate" onClick={() => setBookStatus(b, 'Active')} className="text-emerald-500 hover:text-emerald-700 mx-1"><FaCheck /></button>
                                                    : null}
                                            {b.status !== 'Retired' && <button title="Retire" onClick={() => setBookStatus(b, 'Retired')} className="text-rose-500 hover:text-rose-700 mx-1"><FaTrashAlt /></button>}
                                        </td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {(modal === 'add' || modal === 'edit') && (
                <div className={modalBackdrop} onClick={() => setModal(null)}>
                    <div className={modalPanel} onClick={e => e.stopPropagation()}>
                        <h2 className="text-xl font-bold mb-4">{modal === 'add' ? 'Add New Book' : `Edit Book — ${selectedBook ? selectedBook.bookId : ''}`}</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div><label className={labelCls}>Book ID *</label><input className={inputCls} value={form.bookId} disabled={modal === 'edit'} onChange={e => setForm({ ...form, bookId: e.target.value.toUpperCase() })} placeholder="e.g. LIB-CSE-101" /></div>
                            <div><label className={labelCls}>ISBN</label><input className={inputCls} value={form.isbn} onChange={e => setForm({ ...form, isbn: e.target.value })} /></div>
                            <div><label className={labelCls}>Title *</label><input className={inputCls} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
                            <div><label className={labelCls}>Author(s)</label><input className={inputCls} value={form.author} onChange={e => setForm({ ...form, author: e.target.value })} /></div>
                            <div><label className={labelCls}>Publisher</label><input className={inputCls} value={form.publisher} onChange={e => setForm({ ...form, publisher: e.target.value })} /></div>
                            <div><label className={labelCls}>Edition</label><input className={inputCls} value={form.edition} onChange={e => setForm({ ...form, edition: e.target.value })} /></div>
                            <div><label className={labelCls}>Category</label><input className={inputCls} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="e.g. Computer Science" /></div>
                            <div><label className={labelCls}>Subject</label><input className={inputCls} value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} /></div>
                            <div><label className={labelCls}>Language</label>
                                <select className={inputCls} value={form.language} onChange={e => setForm({ ...form, language: e.target.value })}>
                                    {['English', 'Hindi', 'Gujarati', 'Other'].map(l => <option key={l} value={l}>{l}</option>)}
                                </select>
                            </div>
                            <div><label className={labelCls}>Publication Year</label><input className={inputCls} type="number" value={form.publicationYear} onChange={e => setForm({ ...form, publicationYear: e.target.value })} /></div>
                            <div><label className={labelCls}>Shelf / Location</label><input className={inputCls} value={form.shelfLocation} onChange={e => setForm({ ...form, shelfLocation: e.target.value })} placeholder="e.g. Rack A-1" /></div>
                            {modal === 'add' && <div><label className={labelCls}>Initial Copies</label><input className={inputCls} type="number" min="0" value={form.copies} onChange={e => setForm({ ...form, copies: e.target.value })} /></div>}
                        </div>
                        <div className="mt-3"><label className={labelCls}>Description</label><textarea className={inputCls} rows="2" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
                        <div className="flex justify-end gap-2 mt-5">
                            <button className={btnGhost} onClick={() => setModal(null)}>Cancel</button>
                            <button className={btnPrimary} disabled={saving} onClick={saveBook}>{saving ? <><FaSpinner className="animate-spin" /> Saving…</> : 'Save Book'}</button>
                        </div>
                    </div>
                </div>
            )}

            {modal === 'copies' && selectedBook && (
                <div className={modalBackdrop} onClick={() => setModal(null)}>
                    <div className={modalPanel + ' max-w-3xl'} onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-2">
                            <h2 className="text-xl font-bold">{selectedBook.title}</h2>
                            <button className={btnGhost} onClick={() => setModal(null)}>Close</button>
                        </div>
                        <div className="text-sm text-gray-500 mb-4">
                            <span className="font-mono font-semibold text-primary">{selectedBook.bookId}</span>
                            {selectedBook.author ? ` · ${selectedBook.author}` : ''} · Shelf: {selectedBook.shelfLocation || '—'}
                        </div>

                        <div className="bg-gray-50 border rounded-lg p-3 mb-4">
                            <div className="flex items-end gap-2 flex-wrap">
                                <div><label className={labelCls}>Add Copies</label><input className={inputCls + ' w-24'} type="number" min="1" value={copyAddForm.count} onChange={e => setCopyAddForm({ ...copyAddForm, count: e.target.value })} /></div>
                                <div><label className={labelCls}>Condition</label>
                                    <select className={inputCls} value={copyAddForm.condition} onChange={e => setCopyAddForm({ ...copyAddForm, condition: e.target.value })}>
                                        <option value="Good">Good</option><option value="Damaged">Damaged</option>
                                    </select>
                                </div>
                                <div className="flex-1"><label className={labelCls}>Notes</label><input className={inputCls} value={copyAddForm.notes} onChange={e => setCopyAddForm({ ...copyAddForm, notes: e.target.value })} placeholder="Optional" /></div>
                                <button className={btnPrimary} disabled={saving} onClick={addCopies}>{saving ? <FaSpinner className="animate-spin" /> : <><FaPlus /> Add Copies</>}</button>
                            </div>
                        </div>

                        <div className="overflow-x-auto max-h-[50vh] overflow-y-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500 sticky top-0">
                                    <tr>
                                        <th className="px-4 py-2">Copy Code</th>
                                        <th className="px-4 py-2">#</th>
                                        <th className="px-4 py-2">Status</th>
                                        <th className="px-4 py-2">Condition</th>
                                        <th className="px-4 py-2 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {copies.length === 0 ? <EmptyRow colSpan={5} message="No physical copies yet." /> :
                                        copies.map(c => (
                                            <tr key={c._id}>
                                                <td className="px-4 py-2 font-mono font-semibold text-primary">{c.copyCode}</td>
                                                <td className="px-4 py-2">{c.copyNumber}</td>
                                                <td className="px-4 py-2"><StatusPill status={c.status} /></td>
                                                <td className="px-4 py-2"><StatusPill status={c.condition} /></td>
                                                <td className="px-4 py-2 text-right whitespace-nowrap">
                                                    {c.status === 'Available' && <>
                                                        <button title="Mark damaged" onClick={() => patchCopy(c, 'Damaged')} className="text-amber-500 hover:text-amber-700 mx-1">Damage</button>
                                                        <button title="Mark lost" onClick={() => patchCopy(c, 'Lost')} className="text-rose-500 hover:text-rose-700 mx-1">Lost</button>
                                                        <button title="Retire copy" onClick={() => patchCopy(c, 'Retired')} className="text-gray-400 hover:text-gray-700 mx-1">Retire</button>
                                                    </>}
                                                    {(c.status === 'Damaged' || c.status === 'Lost') && <>
                                                        <button onClick={() => patchCopy(c, 'Available')} className="text-emerald-500 hover:text-emerald-700 mx-1">Restore</button>
                                                        <button title="Retire" onClick={() => patchCopy(c, 'Retired')} className="text-gray-400 hover:text-gray-700 mx-1">Retire</button>
                                                    </>}
                                                    {(c.status === 'Issued' || c.status === 'Reserved') && <span className="text-xs text-gray-400">In circulation</span>}
                                                </td>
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

export default BookInventory;