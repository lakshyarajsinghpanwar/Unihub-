import { useEffect, useState, useCallback, useMemo } from 'react';
import { toast } from 'react-toastify';
import { FaHandshake, FaSearch, FaSpinner, FaUndo, FaCheckCircle, FaExclamationTriangle, FaBook, FaUserCheck, FaCalendarAlt } from 'react-icons/fa';
import {
    LIBRARY_API, useAuthConfig, StatusPill, formatDate, toDateInput, userLabel,
    LibraryHeader, LibraryMetricStrip, inputCls, labelCls, btnPrimary, btnGhost, EmptyRow, LoadingRow
} from './LibraryShared';

const IssueBooks = () => {
    const config = useAuthConfig();
    const [loans, setLoans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [users, setUsers] = useState([]);
    const [books, setBooks] = useState([]);
    const [copies, setCopies] = useState([]);
    const [loadingCopies, setLoadingCopies] = useState(false);
    const [form, setForm] = useState({ 
        user: '', 
        book: '', 
        copy: '', 
        issueDate: toDateInput(new Date()), 
        dueDate: '' 
    });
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

    useEffect(() => {
        const t = setTimeout(loadLoans, 250);
        return () => clearTimeout(t);
    }, [loadLoans]);

    const loadBooks = useCallback(async () => {
        try {
            const res = await fetch(`${LIBRARY_API}/catalog?perPage=300`, config);
            const json = await res.json();
            setBooks(Array.isArray(json.books) ? json.books.filter(b => (b.availableCopies || 0) > 0) : []);
        } catch (err) {
            console.warn('Failed to fetch books', err);
        }
    }, [config]);

    const loadUsers = useCallback(async () => {
        try {
            const res = await fetch(`${LIBRARY_API}/members?perPage=300`, config);
            const json = await res.json();
            setUsers(Array.isArray(json) ? json : []);
        } catch (err) {
            console.warn('Failed to fetch library members', err);
        }
    }, [config]);

    useEffect(() => {
        loadBooks();
        loadUsers();
    }, [loadBooks, loadUsers]);

    // When book changes, load available physical copies
    useEffect(() => {
        if (!form.book) {
            setCopies([]);
            return;
        }
        setLoadingCopies(true);
        fetch(`${LIBRARY_API}/copies?bookId=${form.book}&status=Available`, config)
            .then(r => r.json())
            .then(json => {
                const avail = Array.isArray(json) ? json.filter(c => c.status === 'Available') : [];
                setCopies(avail);
                if (avail.length === 1) {
                    setForm(prev => ({ ...prev, copy: avail[0]._id }));
                }
            })
            .catch(() => setCopies([]))
            .finally(() => setLoadingCopies(false));
    }, [form.book, config]);

    const selectedUser = useMemo(() => {
        return users.find(u => String(u._id) === String(form.user));
    }, [users, form.user]);

    const selectedBook = useMemo(() => {
        return books.find(b => String(b._id) === String(form.book));
    }, [books, form.book]);

    // Auto-calculate suggested due date based on user role
    useEffect(() => {
        if (!form.issueDate) return;
        const issue = new Date(form.issueDate);
        if (isNaN(issue.getTime())) return;
        
        const days = selectedUser?.role === 'faculty' ? 28 : 14;
        const defaultDue = new Date(issue.getTime() + days * 24 * 60 * 60 * 1000);
        setForm(prev => ({ ...prev, dueDate: toDateInput(defaultDue) }));
    }, [form.issueDate, selectedUser?.role]);

    const isMemberEligible = useMemo(() => {
        if (!selectedUser) return true;
        if (selectedUser.membership && selectedUser.membership.status !== 'Active') return false;
        return true;
    }, [selectedUser]);

    const issue = async () => {
        if (!form.user) {
            toast.error('Please select a library member');
            return;
        }
        if (!form.copy) {
            toast.error('Please select an available physical copy');
            return;
        }
        if (!isMemberEligible) {
            toast.error(`Member is ${selectedUser?.membership?.status || 'inactive'}. Books cannot be issued.`);
            return;
        }

        setSaving(true);
        try {
            const res = await fetch(`${LIBRARY_API}/loans`, {
                method: 'POST', ...config,
                headers: { 'Content-Type': 'application/json', ...config.headers },
                body: JSON.stringify({
                    user: form.user,
                    copy: form.copy,
                    issueDate: form.issueDate || undefined,
                    dueDate: form.dueDate || undefined
                })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Issue failed');
            toast.success(`Book issued successfully — Due: ${formatDate(json.due)}`);
            setForm({
                user: '',
                book: '',
                copy: '',
                issueDate: toDateInput(new Date()),
                dueDate: ''
            });
            setCopies([]);
            loadLoans();
            loadBooks();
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
            toast.success(`Loan renewed — New due date: ${formatDate(json.dueDate)}`);
            loadLoans();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setRenewing(null);
        }
    };

    const overdueCount = loans.filter(l => l.overdue).length;
    const dueSoonCount = loans.filter(l => !l.overdue && l.dueDate && (new Date(l.dueDate).getTime() - Date.now() < 2 * 24 * 60 * 60 * 1000)).length;

    const metricItems = [
        { label: 'Active Loans', value: loans.length, color: 'text-gray-900', subtext: 'in circulation' },
        { label: 'Overdue Loans', value: overdueCount, color: overdueCount > 0 ? 'text-rose-700' : 'text-gray-900', subtext: 'require return' },
        { label: 'Due Within 48h', value: dueSoonCount, color: dueSoonCount > 0 ? 'text-amber-700' : 'text-gray-900' },
        { label: 'Borrowable Titles', value: books.length, color: 'text-emerald-700', subtext: 'available copies' }
    ];

    return (
        <div className="space-y-4">
            {/* Header */}
            <LibraryHeader
                title="Issue Books & Active Loans"
                subtitle="Circulation desk checkout, borrowing validation, and active loan tracking."
            />

            {/* Compact Metric Strip */}
            <LibraryMetricStrip items={metricItems} />

            {/* 2-Column Responsive Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Left: Issue a Book Form (4 columns) */}
                <div className="lg:col-span-4 bg-white border border-gray-200/90 rounded-xl p-4 shadow-2xs space-y-3">
                    <div className="flex items-center gap-2 pb-2.5 border-b border-gray-100">
                        <div className="p-1.5 bg-blue-50 text-blue-700 rounded-md">
                            <FaHandshake size={13} />
                        </div>
                        <div>
                            <h2 className="text-xs font-bold text-gray-900 uppercase tracking-wide">Checkout Book</h2>
                            <p className="text-[11px] text-gray-400">Issue available copy to a member</p>
                        </div>
                    </div>

                    <div className="space-y-2.5 text-xs">
                        {/* 1. Member Select */}
                        <div>
                            <label className={labelCls}>Library Member *</label>
                            <select 
                                className={inputCls} 
                                value={form.user} 
                                onChange={e => setForm({ ...form, user: e.target.value })}
                                aria-label="Select Library Member"
                            >
                                <option value="">Select eligible member…</option>
                                {users.map(u => (
                                    <option key={u._id} value={u._id}>
                                        {userLabel(u)} [{u.role || 'Member'}]{u.membership?.status === 'Suspended' ? ' - SUSPENDED' : ''}
                                    </option>
                                ))}
                            </select>
                            {selectedUser && !isMemberEligible && (
                                <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1 font-medium">
                                    <FaExclamationTriangle size={10} /> Member status is {selectedUser.membership?.status}. Issue is locked.
                                </p>
                            )}
                            {selectedUser && isMemberEligible && selectedUser.role && (
                                <p className="text-[11px] text-emerald-700 mt-0.5 font-medium flex items-center gap-1">
                                    <FaCheckCircle size={10} /> {selectedUser.role === 'faculty' ? 'Faculty Member (28-day standard loan)' : 'Student / Staff (14-day standard loan)'}
                                </p>
                            )}
                        </div>

                        {/* 2. Book Select */}
                        <div>
                            <label className={labelCls}>Book Title (Available Copies Only) *</label>
                            <select 
                                className={inputCls} 
                                value={form.book} 
                                onChange={e => setForm({ ...form, book: e.target.value, copy: '' })}
                                aria-label="Select Book Title"
                            >
                                <option value="">Select book with available stock…</option>
                                {books.map(b => (
                                    <option key={b._id} value={b._id}>
                                        {b.bookId} — {b.title} ({b.availableCopies} available)
                                    </option>
                                ))}
                            </select>
                            {selectedBook && (
                                <p className="text-[11px] text-gray-500 mt-0.5">
                                    Shelf: <span className="font-semibold text-gray-700">{selectedBook.shelfLocation || 'Main Stacks'}</span>
                                </p>
                            )}
                        </div>

                        {/* 3. Physical Copy Select */}
                        <div>
                            <label className={labelCls}>Physical Copy *</label>
                            <select 
                                className={inputCls} 
                                value={form.copy} 
                                disabled={!form.book || loadingCopies}
                                onChange={e => setForm({ ...form, copy: e.target.value })}
                                aria-label="Select Physical Copy"
                            >
                                <option value="">
                                    {loadingCopies ? 'Loading copies…' : !form.book ? 'Select a book first' : copies.length === 0 ? 'No available copies' : 'Select physical copy code…'}
                                </option>
                                {copies.map(c => (
                                    <option key={c._id} value={c._id}>
                                        {c.copyCode} (Copy #{c.copyNumber} · Condition: {c.condition})
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* 4. Issue and Due Dates */}
                        <div className="grid grid-cols-2 gap-2 pt-1">
                            <div>
                                <label className={labelCls}>Issue Date</label>
                                <input 
                                    type="date" 
                                    className={inputCls} 
                                    value={form.issueDate} 
                                    onChange={e => setForm({ ...form, issueDate: e.target.value })} 
                                />
                            </div>
                            <div>
                                <label className={labelCls}>Due Date</label>
                                <input 
                                    type="date" 
                                    className={inputCls} 
                                    value={form.dueDate} 
                                    onChange={e => setForm({ ...form, dueDate: e.target.value })} 
                                />
                            </div>
                        </div>

                        {/* Submit Button */}
                        <div className="pt-2">
                            <button 
                                className={`${btnPrimary} w-full justify-center py-2 text-xs font-bold`} 
                                disabled={saving || !form.user || !form.copy || !isMemberEligible} 
                                onClick={issue}
                            >
                                {saving ? <><FaSpinner className="animate-spin text-xs" /> Processing Issue…</> : <><FaHandshake /> Complete Checkout</>}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Right: Current Active Loans Table (8 columns) */}
                <div className="lg:col-span-8 space-y-2.5">
                    {/* Search bar */}
                    <div className="bg-white border border-gray-200/90 rounded-xl p-2.5 flex items-center justify-between gap-2 shadow-2xs">
                        <div className="relative flex-1">
                            <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                            <input 
                                value={search} 
                                onChange={e => setSearch(e.target.value)} 
                                placeholder="Search active loans by borrower, book title, or copy code…" 
                                className={`${inputCls} pl-8 py-1 text-xs`} 
                            />
                        </div>
                        {search && (
                            <button 
                                onClick={() => setSearch('')} 
                                className="text-xs text-gray-400 hover:text-gray-700 px-2 py-1"
                            >
                                Clear
                            </button>
                        )}
                    </div>

                    {/* Table */}
                    <div className="bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead className="bg-gray-50/75 border-b border-gray-200 text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                                    <tr>
                                        <th className="px-3.5 py-2.5">Member</th>
                                        <th className="px-3.5 py-2.5">Book / Copy</th>
                                        <th className="px-3.5 py-2.5">Issued</th>
                                        <th className="px-3.5 py-2.5">Due Date</th>
                                        <th className="px-3.5 py-2.5 text-center">Renewals</th>
                                        <th className="px-3.5 py-2.5">Status</th>
                                        <th className="px-3.5 py-2.5 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 text-gray-700">
                                    {loading ? (
                                        <LoadingRow colSpan={7} />
                                    ) : loans.length === 0 ? (
                                        <EmptyRow colSpan={7} message="No active book loans currently in circulation." />
                                    ) : (
                                        loans.map(l => {
                                            const isDueSoon = !l.overdue && l.dueDate && (new Date(l.dueDate).getTime() - Date.now() < 2 * 24 * 60 * 60 * 1000);
                                            return (
                                                <tr key={l._id} className="hover:bg-blue-50/20 transition-colors">
                                                    <td className="px-3.5 py-2 max-w-[150px]">
                                                        <div className="font-semibold text-gray-900 truncate">
                                                            {l.user ? l.user.name : '—'}
                                                        </div>
                                                        <div className="text-[10px] text-gray-400 truncate">
                                                            {l.user?.enrollmentNo || l.user?.staffId || l.user?.email || ''}
                                                        </div>
                                                    </td>
                                                    <td className="px-3.5 py-2 max-w-[180px]">
                                                        <div className="font-semibold text-gray-900 truncate" title={l.book?.title}>
                                                            {l.book ? l.book.title : '—'}
                                                        </div>
                                                        <div className="text-[10px] font-mono text-blue-700 truncate">
                                                            {l.copy?.copyCode || ''}
                                                        </div>
                                                    </td>
                                                    <td className="px-3.5 py-2 text-gray-500 whitespace-nowrap">
                                                        {formatDate(l.issueDate)}
                                                    </td>
                                                    <td className="px-3.5 py-2 whitespace-nowrap">
                                                        <span className={l.overdue ? 'text-rose-700 font-bold' : isDueSoon ? 'text-amber-700 font-semibold' : 'text-gray-700 font-medium'}>
                                                            {formatDate(l.dueDate)}
                                                        </span>
                                                        {l.overdue && (
                                                            <span className="ml-1 text-[10px] font-bold text-rose-600">
                                                                (+{l.overdueDays}d)
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-3.5 py-2 text-center text-gray-600 font-medium">
                                                        {l.renewals || 0}
                                                    </td>
                                                    <td className="px-3.5 py-2 whitespace-nowrap">
                                                        {l.overdue ? (
                                                            <StatusPill status="Overdue" />
                                                        ) : isDueSoon ? (
                                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border bg-amber-50 text-amber-700 border-amber-200">
                                                                Due Soon
                                                            </span>
                                                        ) : (
                                                            <StatusPill status="Active" />
                                                        )}
                                                    </td>
                                                    <td className="px-3.5 py-2 text-right whitespace-nowrap">
                                                        <button 
                                                            className={`${btnGhost} py-1 text-[11px]`} 
                                                            disabled={renewing === l._id || l.overdue} 
                                                            onClick={() => renew(l._id)}
                                                            title={l.overdue ? 'Cannot renew overdue loan' : 'Extend loan due date'}
                                                        >
                                                            {renewing === l._id ? <FaSpinner className="animate-spin text-[10px]" /> : <><FaUndo size={9} /> Renew</>}
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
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