import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { FaHandshake, FaSearch, FaSpinner, FaUndo } from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, formatDate, toDateInput, userLabel,
    inputCls, labelCls, btnPrimary, btnGhost, EmptyRow, LoadingRow
} from './LibraryShared';

const IssueBooks = () => {
    const config = useAuthConfig();
    const [loans, setLoans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [users, setUsers] = useState([]);
    const [books, setBooks] = useState([]);
    const [copies, setCopies] = useState([]);
    const [form, setForm] = useState({ user: '', book: '', copy: '', issueDate: '', dueDate: '' });
    const [saving, setSaving] = useState(false);
    const [renewing, setRenewing] = useState(null);

    const loadLoans = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (search.trim()) params.set('search', search.trim());
            const res = await fetch(`${LIBRARY_API}/loans?status=Active&${params.toString()}`, config);
            const json = await res.json();
            setLoans(Array.isArray(json) ? json : []);
        } catch (err) {
            toast.error(err.message || 'Failed to load loans');
        } finally {
            setLoading(false);
        }
    }, [config, search]);

    useEffect(() => { const t = setTimeout(loadLoans, 300); return () => clearTimeout(t); }, [loadLoans]);

    const loadBooks = useCallback(async () => {
        try {
            const res = await fetch(`${LIBRARY_API}/catalog?perPage=300`, config);
            const json = await res.json();
            setBooks(Array.isArray(json.books) ? json.books.filter(b => (b.availableCopies || 0) > 0) : []);
        } catch (err) { /* silent */ }
    }, [config]);

    const loadUsers = useCallback(async () => {
        try {
            const res = await fetch(`${LIBRARY_API}/members?perPage=300`, config);
            const json = await res.json();
            setUsers(Array.isArray(json) ? json : []);
        } catch (err) { /* silent */ }
    }, [config]);

    useEffect(() => { loadBooks(); loadUsers(); }, [loadBooks, loadUsers]);

    useEffect(() => {
        if (!form.book) { setCopies([]); return; }
        fetch(`${LIBRARY_API}/copies?bookId=${form.book}`, config)
            .then(r => r.json())
            .then(json => setCopies(Array.isArray(json) ? json.filter(c => c.status === 'Available') : []))
            .catch(() => setCopies([]));
    }, [form.book, config]);

    const issue = async () => {
        if (!form.user || !form.copy) { toast.error('Select a member and an available copy'); return; }
        setSaving(true);
        try {
            const res = await fetch(`${LIBRARY_API}/loans`, {
                method: 'POST', ...config,
                headers: { 'Content-Type': 'application/json', ...config.headers },
                body: JSON.stringify({ user: form.user, copy: form.copy, issueDate: form.issueDate || undefined, dueDate: form.dueDate || undefined })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Issue failed');
            toast.success(`Issued to ${userLabel(selectedUser)} — due ${formatDate(json.due)}`);
            setForm({ user: '', book: '', copy: '', issueDate: '', dueDate: '' });
            setCopies([]);
            loadLoans(); loadBooks();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    const renew = async (loanId) => {
        setRenewing(loanId);
        try {
            const res = await fetch(`${LIBRARY_API}/loans/${loanId}/renew`, {
                method: 'POST', ...config,
                headers: { 'Content-Type': 'application/json', ...config.headers },
                body: JSON.stringify({})
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Renewal failed');
            toast.success(`Loan renewed. New due date ${formatDate(json.dueDate)}`);
            loadLoans();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setRenewing(null);
        }
    };

    const selectedUser = users.find(u => String(u._id) === String(form.user));

    return (
        <div>
            <h1 className="text-3xl font-bold mb-6">Issue Books</h1>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-white rounded-xl shadow-md p-5 lg:col-span-1">
                    <h2 className="text-lg font-bold mb-4 flex items-center gap-2"><FaHandshake className="text-primary" /> Issue a Book</h2>
                    <div className="space-y-3">
                        <div>
                            <label className={labelCls}>Library Member *</label>
                            <select className={inputCls} value={form.user} onChange={e => setForm({ ...form, user: e.target.value })}>
                                <option value="">Select member…</option>
                                {users.map(u => (
                                    <option key={u._id} value={u._id}>
                                        {userLabel(u)}{u.membership ? ` (${u.membership.status})` : ' (no membership)'}
                                    </option>
                                ))}
                            </select>
                            {selectedUser && selectedUser.membership && selectedUser.membership.status !== 'Active' && (
                                <p className="text-xs text-rose-600 mt-1">Membership is {selectedUser.membership.status}. Issue not allowed.</p>
                            )}
                        </div>
                        <div>
                            <label className={labelCls}>Book (available copies only) *</label>
                            <select className={inputCls} value={form.book} onChange={e => setForm({ ...form, book: e.target.value, copy: '' })}>
                                <option value="">Select book…</option>
                                {books.map(b => (
                                    <option key={b._id} value={b._id}>{b.bookId} — {b.title} ({b.availableCopies} avail)</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className={labelCls}>Physical Copy *</label>
                            <select className={inputCls} value={form.copy} onChange={e => setForm({ ...form, copy: e.target.value })}>
                                <option value="">Select copy…</option>
                                {copies.map(c => (
                                    <option key={c._id} value={c._id}>{c.copyCode}</option>
                                ))}
                            </select>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div><label className={labelCls}>Issue Date</label><input type="date" className={inputCls} value={form.issueDate} onChange={e => setForm({ ...form, issueDate: e.target.value })} /></div>
                            <div><label className={labelCls}>Due Date</label><input type="date" className={inputCls} value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })} /></div>
                        </div>
                        <button className={btnPrimary + ' w-full justify-center'} disabled={saving} onClick={issue}>
                            {saving ? <><FaSpinner className="animate-spin" /> Issuing…</> : 'Issue Book'}
                        </button>
                        {!selectedUser?.membership && <p className="text-xs text-amber-600">Member has not been activated yet. Manage from Library Members.</p>}
                    </div>
                </div>

                <div className="lg:col-span-2">
                    <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
                        <h2 className="text-lg font-bold">Current Loans {loans.filter(l => l.overdue).length > 0 && <span className="text-xs text-rose-600 font-semibold">({loans.filter(l => l.overdue).length} overdue)</span>}</h2>
                        <div className="relative">
                            <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by user, book or copy…" className={inputCls + ' pl-9 w-64'} />
                        </div>
                    </div>
                    <div className="bg-white rounded-xl shadow-md overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                                    <tr>
                                        <th className="px-4 py-3">Member</th>
                                        <th className="px-4 py-3">Book / Copy</th>
                                        <th className="px-4 py-3">Issued</th>
                                        <th className="px-4 py-3">Due</th>
                                        <th className="px-4 py-3">Renewals</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {loading ? <LoadingRow colSpan={7} /> : loans.length === 0 ? <EmptyRow colSpan={7} message="No active loans." /> :
                                        loans.map(l => (
                                            <tr key={l._id} className="hover:bg-gray-50">
                                                <td className="px-4 py-3">
                                                    <div className="font-semibold">{l.user ? l.user.name : '—'}</div>
                                                    <div className="text-xs text-gray-500">{l.user ? (l.user.email || l.user.enrollmentNo || l.user.staffId) : ''}</div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="font-semibold">{l.book ? l.book.title : '—'}</div>
                                                    <div className="text-xs font-mono text-gray-500">{l.copy ? l.copy.copyCode : ''}</div>
                                                </td>
                                                <td className="px-4 py-3">{formatDate(l.issueDate)}</td>
                                                <td className="px-4 py-3"><span className={l.overdue ? 'text-rose-600 font-semibold' : ''}>{formatDate(l.dueDate)}{l.overdue ? ` (+${l.overdueDays}d)` : ''}</span></td>
                                                <td className="px-4 py-3">{l.renewals}</td>
                                                <td className="px-4 py-3">{l.overdue ? <StatusPill status="Overdue" /> : <StatusPill status="Active" />}</td>
                                                <td className="px-4 py-3 text-right">
                                                    <button className={btnGhost} disabled={renewing === l._id || l.overdue} onClick={() => renew(l._id)}>
                                                        {renewing === l._id ? <FaSpinner className="animate-spin" /> : <><FaUndo className="mr-1" /> Renew</>}
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default IssueBooks;