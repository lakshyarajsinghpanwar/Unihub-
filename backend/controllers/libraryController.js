const mongoose = require('mongoose');
const Book = require('../models/Book');
const BookCopy = require('../models/BookCopy');
const LibraryMember = require('../models/LibraryMember');
const LibraryLoan = require('../models/LibraryLoan');
const BookReservation = require('../models/BookReservation');
const LibraryFine = require('../models/LibraryFine');
const LibrarySetting = require('../models/LibrarySetting');
const Notification = require('../models/Notification');
const User = require('../models/User');

const asyncHandler = fn => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

const badRequest = (res, message) => { res.status(400); throw new Error(message); };
const notFound = (res, message) => { res.status(404); throw new Error(message); };
const isObjectId = id => mongoose.Types.ObjectId.isValid(id);
const escapeRegex = str => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const DAY_MS = 24 * 60 * 60 * 1000;

// ─────────────────────────────────────────────────────────────────────────────
// Shared helpers
// ─────────────────────────────────────────────────────────────────────────────

const getSettings = async () => {
    let settings = await LibrarySetting.findOne({ singleton: 'library' });
    if (!settings) {
        settings = await LibrarySetting.create({ singleton: 'library' });
    }
    return settings;
};

const notifyLibraryUser = async (userId, title, message, createdBy) => {
    if (!userId) return null;
    const user = await User.findById(userId).select('role');
    if (!user) return null;
    return Notification.create({
        title,
        message,
        targetRole: user.role,
        targetUser: userId,
        source: 'library',
        createdBy: createdBy || null
    });
};

const memberLimitFor = (member, settings, role) => {
    if (member && member.maxLoansOverride > 0) return member.maxLoansOverride;
    return settings.maxLoans[role] || 5;
};

const loanDurationFor = (settings, role) => {
    return settings.loanDurationDays[role] || 14;
};

const deriveMembershipId = (user) => {
    if (user.role === 'student' && user.enrollmentNo) return `MEM-${user.enrollmentNo}`;
    if (user.staffId) return `MEM-${user.staffId}`;
    return `MEM-${String(user._id).slice(-8).toUpperCase()}`;
};

const ensureMember = async (user) => {
    let member = await LibraryMember.findOne({ user: user._id });
    if (!member) {
        member = await LibraryMember.create({
            user: user._id,
            membershipId: deriveMembershipId(user),
            status: 'Active'
        });
    }
    return member;
};

// Attach copy-count breakdowns to a list of book docs using actual copy data.
const attachCopyCounts = async (books) => {
    if (!Array.isArray(books)) books = [books];
    books = books.map(b => (b && typeof b.toObject === 'function') ? b.toObject() : b).filter(Boolean);
    const ids = books.map(b => b._id).filter(Boolean);
    if (!ids.length) return books;
    const rows = await BookCopy.aggregate([
        { $match: { book: { $in: ids } } },
        { $group: {
            _id: '$book',
            total: { $sum: 1 },
            available: { $sum: { $cond: [{ $eq: ['$status', 'Available'] }, 1, 0] } },
            issued: { $sum: { $cond: [{ $eq: ['$status', 'Issued'] }, 1, 0] } },
            reserved: { $sum: { $cond: [{ $eq: ['$status', 'Reserved'] }, 1, 0] } },
            damaged: { $sum: { $cond: [{ $eq: ['$status', 'Damaged'] }, 1, 0] } },
            lost: { $sum: { $cond: [{ $eq: ['$status', 'Lost'] }, 1, 0] } },
            retired: { $sum: { $cond: [{ $eq: ['$status', 'Retired'] }, 1, 0] } }
        } }
    ]);
    const map = {};
    rows.forEach(r => { map[String(r._id)] = r; });
    return books.map(b => {
        const c = map[String(b._id)];
        return {
            ...b,
            totalCopies: (c && c.total) || 0,
            availableCopies: (c && c.available) || 0,
            issuedCopies: (c && c.issued) || 0,
            reservedCopies: (c && c.reserved) || 0,
            damagedCopies: (c && c.damaged) || 0,
            lostCopies: (c && c.lost) || 0,
            retiredCopies: (c && c.retired) || 0,
            hasAvailable: !!((c && c.available) || 0)
        };
    });
};

const bookSearchOr = (search) => {
    const s = search.trim();
    const re = { $regex: escapeRegex(s), $options: 'i' };
    return [
        { title: re },
        { author: re },
        { isbn: re },
        { bookId: re },
        { publisher: re },
        { category: re },
        { subject: re }
    ];
};

// Auto-expire approved reservations whose pickup window has passed, releasing
// any locked copy so the next approved (waiting) reservation can be served.
const expireStaleReservations = async () => {
    const settings = await getSettings();
    const cut = Date.now() - (settings.reservationExpiryDays || 3) * DAY_MS;
    const stale = await BookReservation.find({
        status: 'Approved',
        approvedDate: { $lte: new Date(cut) }
    });
    for (const r of stale) {
        const userId = r.user;
        const bookTitle = await releasedTitle(r.book);
        r.status = 'Expired';
        r.resolvedDate = new Date();
        r.cancelReason = 'Pickup window expired';
        await r.save();
        if (r.copy) {
            await BookCopy.findByIdAndUpdate(r.copy, { status: 'Available', condition: 'Good' });
        }
        if (userId) await notifyLibraryUser(userId, 'Reservation expired', `Your reservation was not collected in time and has expired.${bookTitle ? ` Book: ${bookTitle}` : ''}`, null);
        if (r.book) await releaseNextReservation(r.book);
    }
    return stale.length;
};

const releasedTitle = async (bookId) => {
    if (!bookId) return '';
    const b = await Book.findById(bookId).select('title').lean();
    return b ? b.title : '';
};

// After a copy becomes Available, try to fulfill the earliest approved
// reservation that does not yet hold a copy (queue progression).
const releaseNextReservation = async (bookId, session = null) => {
    if (!bookId) return null;
    const next = await BookReservation.findOne({ book: bookId, status: 'Approved', copy: { $exists: false } })
        .sort({ createdAt: 1 });
    if (!next) return null;
    const available = await BookCopy.findOne({ book: bookId, status: 'Available' }).sort({ copyNumber: 1 }).session(session);
    if (!available) return null;
    next.copy = available._id;
    await next.save({ session });
    await BookCopy.findByIdAndUpdate(available._id, { status: 'Reserved' }, { session });
    const book = await Book.findById(bookId).select('title').lean();
    await notifyLibraryUser(next.user, 'Book available for pickup', `A copy of "${book ? book.title : 'your reserved book'}" is now available for pickup. Please collect it before the reservation expires.`, null);
    return next;
};

const queuePositions = async (reservations) => {
    // Group non-resolved reservations per book and assign derived positions.
    // `book` may be a populated object (from a `.populate()` + `.lean()` list)
    // or a raw ObjectId; normalize to ids before querying.
    const toId = r => (r.book && typeof r.book === 'object' ? r.book._id : r.book);
    const books = [...new Set(reservations.map(toId).filter(Boolean))];
    const positionMap = {};
    if (books.length) {
        const all = await BookReservation.find({
            book: { $in: books },
            status: { $in: ['Pending', 'Approved'] }
        }).sort({ createdAt: 1 }).select('book').lean();
        all.forEach((r, idx) => {
            const key = String(r.book);
            positionMap[key] = positionMap[key] || {};
            positionMap[key][String(r._id)] = idx + 1;
        });
    }
    return reservations.map(r => ({
        ...r,
        queuePosition: positionMap[String(r.book)]?.[String(r._id)] || null
    }));
};

// ─────────────────────────────────────────────────────────────────────────────
// Settings
// ─────────────────────────────────────────────────────────────────────────────

const getSettingsHandler = asyncHandler(async (req, res) => {
    const settings = await getSettings();
    res.json(settings);
});

const updateSettingsHandler = asyncHandler(async (req, res) => {
    const { maxLoans, loanDurationDays, renewalLimit, maxReservationsPerUser, overdueFinePerDay, damageFine, lostFine, reservationExpiryDays } = req.body;
    const settings = await getSettings();
    if (maxLoans) {
        if (maxLoans.student !== undefined) settings.maxLoans.student = Number(maxLoans.student) || 0;
        if (maxLoans.faculty !== undefined) settings.maxLoans.faculty = Number(maxLoans.faculty) || 0;
        if (maxLoans.staff !== undefined) settings.maxLoans.staff = Number(maxLoans.staff) || 0;
    }
    if (loanDurationDays) {
        if (loanDurationDays.student !== undefined) settings.loanDurationDays.student = Number(loanDurationDays.student) || 1;
        if (loanDurationDays.faculty !== undefined) settings.loanDurationDays.faculty = Number(loanDurationDays.faculty) || 1;
        if (loanDurationDays.staff !== undefined) settings.loanDurationDays.staff = Number(loanDurationDays.staff) || 1;
    }
    if (renewalLimit !== undefined) settings.renewalLimit = Number(renewalLimit) || 0;
    if (maxReservationsPerUser !== undefined) settings.maxReservationsPerUser = Number(maxReservationsPerUser) || 1;
    if (overdueFinePerDay !== undefined) settings.overdueFinePerDay = Number(overdueFinePerDay) || 0;
    if (damageFine !== undefined) settings.damageFine = Number(damageFine) || 0;
    if (lostFine !== undefined) settings.lostFine = Number(lostFine) || 0;
    if (reservationExpiryDays !== undefined) settings.reservationExpiryDays = Number(reservationExpiryDays) || 1;
    settings.updatedBy = req.user._id;
    await settings.save();
    res.json(settings);
});

// ─────────────────────────────────────────────────────────────────────────────
// Catalog (shared, any authenticated user)
// ─────────────────────────────────────────────────────────────────────────────

const getCatalog = asyncHandler(async (req, res) => {
    const { search = '', category = '', language = '', status = '', availableOnly = 'false', page = 1, perPage = 50 } = req.query;
    const match = {};
    if (status) {
        match.status = status;
    } else if (req.user && ['student', 'faculty'].includes(req.user.role)) {
        match.status = 'Active';
    }
    if (search && String(search).trim()) {
        match.$or = bookSearchOr(String(search));
    }
    if (category) match.category = category;
    if (language) match.language = language;

    const [books, total] = await Promise.all([
        Book.find(match).sort({ title: 1 }).skip((Number(page) - 1) * Number(perPage)).limit(Number(perPage)).lean(),
        Book.countDocuments(match)
    ]);
    let enriched = await attachCopyCounts(books);
    if (String(availableOnly) === 'true') {
        enriched = enriched.filter(b => b.hasAvailable);
    }
    const categories = await Book.distinct('category');

    // Compute catalog summary for titles matching the filter
    const summary = enriched.reduce((acc, b) => ({
        titles: acc.titles + 1,
        availableCopies: acc.availableCopies + (b.availableCopies || 0),
        issuedCopies: acc.issuedCopies + (b.issuedCopies || 0),
        reservedCopies: acc.reservedCopies + (b.reservedCopies || 0),
        totalCopies: acc.totalCopies + (b.totalCopies || 0)
    }), { titles: 0, availableCopies: 0, issuedCopies: 0, reservedCopies: 0, totalCopies: 0 });

    res.json({ books: enriched, total, page: Number(page), perPage: Number(perPage), categories, summary });
});

const getCatalogBookById = asyncHandler(async (req, res) => {
    const book = await Book.findById(req.params.id).lean();
    if (!book) return notFound(res, 'Book not found');
    const [enriched, copies] = await Promise.all([
        attachCopyCounts([book]),
        BookCopy.find({ book: book._id }).sort({ copyNumber: 1 }).lean()
    ]);
    const liveRes = await BookReservation.countDocuments({ book: book._id, status: { $in: ['Pending', 'Approved'] } });
    res.json({ ...enriched[0], copies, liveReservations: liveRes });
});

// ─────────────────────────────────────────────────────────────────────────────
// Books (librarian)
// ─────────────────────────────────────────────────────────────────────────────

const getBooks = asyncHandler(async (req, res) => {
    const { search = '', category = '', language = '', status = '', page = 1, perPage = 50 } = req.query;
    const match = {};
    if (search && String(search).trim()) match.$or = bookSearchOr(String(search));
    if (category) match.category = category;
    if (language) match.language = language;
    if (status) match.status = status;

    const [books, total] = await Promise.all([
        Book.find(match).sort({ title: 1 }).skip((Number(page) - 1) * Number(perPage)).limit(Number(perPage)).lean(),
        Book.countDocuments(match)
    ]);
    const enriched = await attachCopyCounts(books);
    const categories = await Book.distinct('category');
    res.json({ books: enriched, total, page: Number(page), perPage: Number(perPage), categories });
});

const createBook = asyncHandler(async (req, res) => {
    const { bookId, isbn, title, author, publisher, edition, category, subject, language, publicationYear, shelfLocation, description, copies = 0 } = req.body;
    if (!bookId || !title) return badRequest(res, 'bookId and title are required');

    if (!/^[A-Za-z0-9-]{1,50}$/.test(String(bookId))) {
        return badRequest(res, 'Book ID may only contain letters, numbers and hyphens');
    }
    const exists = await Book.findOne({ bookId: { $regex: `^${escapeRegex(bookId)}$`, $options: 'i' } });
    if (exists) return badRequest(res, `A book with ID "${bookId}" already exists`);

    const book = await Book.create({
        bookId: String(bookId).toUpperCase(),
        isbn: isbn || '',
        title,
        author: author || '',
        publisher: publisher || '',
        edition: edition || '',
        category: category || '',
        subject: subject || '',
        language: language || 'English',
        publicationYear: publicationYear || undefined,
        shelfLocation: shelfLocation || '',
        description: description || '',
        createdBy: req.user._id
    });

    if (Number(copies) > 0) {
        await createCopiesForBook(book, Number(copies), { condition: 'Good', notes: '' });
    }
    const [enriched] = await attachCopyCounts([book]);
    res.status(201).json(enriched);
});

const createCopiesForBook = async (book, count, opts = {}) => {
    const highest = await BookCopy.findOne({ book: book._id }).sort({ copyNumber: -1 }).select('copyNumber').lean();
    const max = highest?.copyNumber || 0;
    const docs = [];
    for (let i = 0; i < count; i++) {
        const n = max + i + 1;
        docs.push({
            book: book._id,
            copyCode: `${book.bookId}-${String(n).padStart(2, '0')}`,
            copyNumber: n,
            status: 'Available',
            condition: opts.condition || 'Good',
            notes: opts.notes || ''
        });
    }
    return BookCopy.insertMany(docs);
};

const updateBook = asyncHandler(async (req, res) => {
    const book = await Book.findById(req.params.id);
    if (!book) return notFound(res, 'Book not found');
    const { isbn, title, author, publisher, edition, category, subject, language, publicationYear, shelfLocation, description } = req.body;
    if (title) book.title = title;
    if (isbn !== undefined) book.isbn = isbn;
    if (author !== undefined) book.author = author;
    if (publisher !== undefined) book.publisher = publisher;
    if (edition !== undefined) book.edition = edition;
    if (category !== undefined) book.category = category;
    if (subject !== undefined) book.subject = subject;
    if (language !== undefined) book.language = language;
    if (publicationYear !== undefined) book.publicationYear = publicationYear;
    if (shelfLocation !== undefined) book.shelfLocation = shelfLocation;
    if (description !== undefined) book.description = description;
    await book.save();
    const [enriched] = await attachCopyCounts([book]);
    res.json(enriched);
});

const setBookStatus = asyncHandler(async (req, res) => {
    const { status } = req.body;
    if (!['Active', 'Inactive', 'Retired'].includes(status)) return badRequest(res, 'Invalid status');
    const book = await Book.findById(req.params.id);
    if (!book) return notFound(res, 'Book not found');
    if (status === 'Retired') {
        const issued = await BookCopy.findOne({ book: book._id, status: 'Issued' });
        if (issued) return badRequest(res, 'Cannot retire a book while copies are issued');
        await BookCopy.updateMany({ book: book._id, status: { $nin: ['Issued'] } }, { status: 'Retired' });
    }
    book.status = status;
    await book.save();
    res.json(book);
});

const addCopies = asyncHandler(async (req, res) => {
    const book = await Book.findById(req.params.id);
    if (!book) return notFound(res, 'Book not found');
    const count = Number(req.body.count);
    if (!Number.isInteger(count) || count < 1 || count > 100) return badRequest(res, 'Provide a valid copy count (1-100)');
    const condition = ['Good', 'Damaged'].includes(req.body.condition) ? req.body.condition : 'Good';
    const created = await createCopiesForBook(book, count, { condition, notes: req.body.notes || '' });
    const [enriched] = await attachCopyCounts([book]);
    res.status(201).json({ copies: created, book: enriched });
});

const getCopies = asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.bookId) filter.book = req.query.bookId;
    if (req.query.status) filter.status = req.query.status;
    const copies = await BookCopy.find(filter).sort({ copyNumber: 1 })
        .populate('book', 'bookId title author')
        .lean();
    res.json(copies);
});

// Physical copy status transitions: only allow transitions that preserve
// inventory consistency (an issued copy is always tied to an active loan).
const updateCopy = asyncHandler(async (req, res) => {
    const copy = await BookCopy.findById(req.params.id).populate('book', 'bookId title');
    if (!copy) return notFound(res, 'Copy not found');
    const { status, condition, notes } = req.body;
    const next = status || copy.status;

    if (next === 'Issued' || next === 'Reserved') {
        return badRequest(res, `Copy "${copy.copyCode}" cannot be manually set to "${next}"; use the issue/reservation workflow`);
    }

    if (next === copy.status && condition === undefined && notes === undefined) {
        return res.json(copy);
    }

    if (next === 'Damaged' || next === 'Lost') {
        // If currently issued, close the loan first (treated as damaged/lost return).
        if (copy.status === 'Issued') {
            const loan = await LibraryLoan.findOne({ copy: copy._id, status: 'Active' });
            if (loan) {
                await doReturn(req, loan, next, req.user._id, notes || `Marked ${next.toLowerCase()} from copy management`);
                copy.status = next;
                copy.condition = next;
                if (notes !== undefined) copy.notes = notes;
                await copy.save();
                return res.json({ copy, loan });
            }
        }
        // Release any reservation holding this copy.
        if (copy.status === 'Reserved') {
            const resv = await BookReservation.findOne({ copy: copy._id, status: 'Approved' });
            if (resv) {
                resv.copy = undefined;
                resv.status = 'Pending';
                await resv.save();
            }
        }
        copy.status = next;
        copy.condition = next;
        if (notes !== undefined) copy.notes = notes;
        await copy.save();
        return res.json(copy);
    }

    if (next === 'Retired') {
        if (copy.status === 'Issued') {
            return badRequest(res, `Copy "${copy.copyCode}" is issued. Return it before retiring.`);
        }
        if (copy.status === 'Reserved') {
            await BookReservation.updateMany({ copy: copy._id, status: 'Approved' }, { $unset: { copy: 1 }, status: 'Pending' });
        }
        copy.status = 'Retired';
        if (condition !== undefined) copy.condition = condition || copy.condition;
        if (notes !== undefined) copy.notes = notes;
        await copy.save();
        return res.json(copy);
    }

    if (next === 'Available') {
        // Only restorable from a non-circulating state.
        if (copy.status === 'Issued') {
            return badRequest(res, `Copy "${copy.copyCode}" is issued. Use the return workflow instead.`);
        }
        if (copy.status === 'Reserved') {
            return badRequest(res, `Copy "${copy.copyCode}" is held for a reservation.`);
        }
        if (['Damaged', 'Lost'].includes(copy.status)) {
            copy.status = 'Available';
            copy.condition = condition === 'Damaged' || condition === 'Lost' ? condition : 'Good';
            if (notes !== undefined) copy.notes = notes;
            await copy.save();
            await releaseNextReservation(copy.book);
            return res.json(copy);
        }
    }

    if (condition !== undefined) copy.condition = condition;
    if (notes !== undefined) copy.notes = notes;
    await copy.save();
    res.json(copy);
});

// ─────────────────────────────────────────────────────────────────────────────
// Loans (librarian)
// ─────────────────────────────────────────────────────────────────────────────

const getLoans = asyncHandler(async (req, res) => {
    const { search = '', status = '' } = req.query;
    const filter = { status: status || 'Active' };
    let loans = await LibraryLoan.find(filter).sort({ issueDate: -1 })
        .populate('user', 'name email enrollmentNo staffId department role')
        .populate('book', 'bookId title author')
        .populate('copy', 'copyCode copyNumber')
        .lean()
        .limit(500);

    if (search && String(search).trim()) {
        const s = String(search).trim().toLowerCase();
        loans = loans.filter(l =>
            (l.user && (String(l.user.name || '').toLowerCase().includes(s) || String(l.user.email || '').toLowerCase().includes(s) || String(l.user.enrollmentNo || '').toLowerCase().includes(s) || String(l.user.staffId || '').toLowerCase().includes(s))) ||
            (l.book && (String(l.book.title || '').toLowerCase().includes(s) || String(l.book.bookId || '').toLowerCase().includes(s))) ||
            (l.copy && String(l.copy.copyCode || '').toLowerCase().includes(s))
        );
    }

    if (filter.status === 'Active') {
        const now = Date.now();
        loans = loans.map(l => ({ ...l, overdue: l.dueDate && new Date(l.dueDate).getTime() < now, overdueDays: l.dueDate ? Math.max(0, Math.ceil((now - new Date(l.dueDate).getTime()) / DAY_MS)) : 0 }));
    }
    res.json(loans);
});

const getLoanHistory = asyncHandler(async (req, res) => {
    const loans = await LibraryLoan.find({ status: 'Returned' }).sort({ returnedDate: -1 }).limit(500)
        .populate('user', 'name email enrollmentNo staffId department role')
        .populate('book', 'bookId title author')
        .populate('copy', 'copyCode copyNumber')
        .populate('returnedBy', 'name')
        .lean();
    res.json(loans);
});

const buildIssuePayload = async (req) => {
    const { user, copy, dueDate, issueDate } = req.body;
    if (!user || !isObjectId(user)) return { error: 'A valid user is required' };
    if (!copy || !isObjectId(copy)) return { error: 'A valid physical copy is required' };

    const userDoc = await User.findById(user);
    if (!userDoc) return { error: 'User does not exist' };
    if (!['student', 'faculty', 'staff'].includes(userDoc.role)) return { error: 'Only students, teaching staff and non-teaching staff can borrow books' };

    const copyDoc = await BookCopy.findById(copy).populate('book', 'bookId title status');
    if (!copyDoc) return { error: 'Physical copy not found' };
    if (copyDoc.status !== 'Available') return { error: `Copy "${copyDoc.copyCode}" is not available (${copyDoc.status})` };
    if (copyDoc.book && copyDoc.book.status !== 'Active') return { error: `Book "${copyDoc.book.title}" is not active` };

    const settings = await getSettings();
    const member = await ensureMember(userDoc);
    if (member.status !== 'Active') return { error: `Library membership is ${member.status}. Contact the library to borrow books.` };

    const activeCount = await LibraryLoan.countDocuments({ user: userDoc._id, status: 'Active' });
    const limit = memberLimitFor(member, settings, userDoc.role);
    if (activeCount >= limit) return { error: `Borrowing limit reached (${limit} active loans)` };

    const effectiveDue = dueDate ? new Date(dueDate) : null;
    if (effectiveDue && (!Number.isFinite(effectiveDue.getTime()) || effectiveDue.getTime() <= Date.now())) {
        return { error: 'Due date must be in the future' };
    }
    const computedDue = effectiveDue || new Date(Date.now() + loanDurationFor(settings, userDoc.role) * DAY_MS);
    const issue = issueDate ? new Date(issueDate) : new Date();

    return {
        userDoc, copyDoc, member, settings,
        issue: Number.isFinite(issue.getTime()) ? issue : new Date(),
        due: computedDue
    };
};

const issueLoan = async (req, res, payload) => {
    const session = await mongoose.startSession();
    try {
        let loan = null;
        await session.withTransaction(async () => {
            // Re-read inside the transaction so concurrent issues race safely.
            const copyNow = await BookCopy.findById(payload.copyDoc._id).session(session);
            if (!copyNow || copyNow.status !== 'Available') {
                throw new Error(`Copy "${payload.copyDoc.copyCode}" is no longer available`);
            }
            await BookCopy.findByIdAndUpdate(payload.copyDoc._id, { status: 'Issued' }, { session });

            // Check for a matching approved reservation to mark fulfilled.
            const reservation = await BookReservation.findOne({
                user: payload.userDoc._id,
                book: payload.copyDoc.book._id,
                status: 'Approved'
            }).session(session);

            loan = await LibraryLoan.create([{
                user: payload.userDoc._id,
                member: payload.member._id,
                book: payload.copyDoc.book._id,
                copy: payload.copyDoc._id,
                issueDate: payload.issue,
                dueDate: payload.due,
                issuedBy: req.user._id,
                source: reservation ? 'Reservation' : 'Issue'
            }], { session });

            if (reservation) {
                reservation.status = 'Issued';
                reservation.resolvedDate = new Date();
                await reservation.save({ session });
            }
        });
        await session.endSession();

        await notifyLibraryUser(payload.userDoc._id, 'Book issued', `You have borrowed "${payload.copyDoc.book.title}" (copy ${payload.copyDoc.copyCode}). Due date: ${payload.due.toDateString()}.`, req.user._id);
        return { loan: loan[0] || loan, user: payload.userDoc, copy: payload.copyDoc, due: payload.due };
    } catch (e) {
        if (session.inTransaction()) await session.abortTransaction();
        await session.endSession();
        throw e;
    }
};

const createLoan = asyncHandler(async (req, res) => {
    const payload = await buildIssuePayload(req);
    if (payload.error) return badRequest(res, payload.error);
    const result = await issueLoan(req, res, payload);
    const [enriched] = await attachCopyCounts([payload.copyDoc.book]);
    res.status(201).json({ loan: result.loan, due: result.due, book: payload.copyDoc.book, counts: enriched });
});

const renewLoan = asyncHandler(async (req, res) => {
    const loan = await LibraryLoan.findById(req.params.id).populate('user', 'name email role').populate('book', 'title bookId').populate('copy', 'copyCode');
    if (!loan) return notFound(res, 'Loan not found');
    if (loan.status !== 'Active') return badRequest(res, 'Only active loans can be renewed');

    const settings = await getSettings();
    if (loan.renewals >= settings.renewalLimit) return badRequest(res, `Renewal limit reached (${settings.renewalLimit})`);

    const now = Date.now();
    const dueTime = new Date(loan.dueDate).getTime();
    if (dueTime < now) return badRequest(res, 'This loan is overdue. Return the book before renewing.');

    loan.dueDate = new Date(dueTime + loanDurationFor(settings, loan.user.role) * DAY_MS);
    loan.renewals += 1;
    loan.renewedDate = new Date();
    await loan.save();

    await notifyLibraryUser(loan.user._id, 'Loan renewed', `Your loan of "${loan.book.title}" was renewed. New due date: ${loan.dueDate.toDateString()}.`, req.user._id);
    res.json(loan);
});

const doReturn = async (req, loanOrId, returnCondition, librarianId, notes) => {
    const loan = (loanOrId && typeof loanOrId === 'object' && loanOrId._id) ? loanOrId : await LibraryLoan.findById(loanOrId);
    if (!loan) return { error: 'Loan not found' };
    if (loan.status !== 'Active') return { error: 'Loan is already closed' };

    const condition = returnCondition || 'Good';
    const settings = await getSettings();
    const now = new Date();
    const dueTime = new Date(loan.dueDate).getTime();
    const daysOverdue = Math.max(0, Math.ceil((now.getTime() - dueTime) / DAY_MS));
    const overdueAmount = daysOverdue * settings.overdueFinePerDay;

    const fines = [];
    if (condition === 'Damaged') {
        const amount = overdueAmount + settings.damageFine;
        fines.push({ amount, reason: 'Damage', daysOverdue: condition === 'Damaged' ? daysOverdue : 0 });
    } else if (condition === 'Lost') {
        const amount = overdueAmount + settings.lostFine;
        fines.push({ amount, reason: 'Lost', daysOverdue });
    } else if (daysOverdue > 0) {
        fines.push({ amount: overdueAmount, reason: 'Overdue', daysOverdue });
    }

    const session = await mongoose.startSession();
    try {
        await session.withTransaction(async () => {
            const loanNow = await LibraryLoan.findById(loan._id).session(session);
            if (!loanNow || loanNow.status !== 'Active') throw new Error('Loan is already closed');

            loanNow.status = 'Returned';
            loanNow.returnedDate = now;
            loanNow.returnedBy = librarianId;
            loanNow.returnCondition = condition;
            if (notes) loanNow.notes = notes;
            await loanNow.save({ session });

            // Copy status reflects the return condition.
            if (condition === 'Damaged') await BookCopy.findByIdAndUpdate(loan.copy, { status: 'Damaged', condition: 'Damaged' }, { session });
            else if (condition === 'Lost') await BookCopy.findByIdAndUpdate(loan.copy, { status: 'Lost', condition: 'Lost' }, { session });
            else await BookCopy.findByIdAndUpdate(loan.copy, { status: 'Available', condition: 'Good' }, { session });

            for (const f of fines) {
                await LibraryFine.create([{
                    user: loan.user,
                    loan: loan._id,
                    book: loan.book,
                    copy: loan.copy,
                    amount: f.amount,
                    reason: f.reason,
                    daysOverdue: f.daysOverdue,
                    createdBy: librarianId
                }], { session });
            }
        });
        await session.endSession();
    } catch (e) {
        if (session.inTransaction()) await session.abortTransaction();
        await session.endSession();
        throw e;
    }

    // Outside transaction: progress the reservation queue on the returned copy.
    await releaseNextReservation(loan.book);

    if (fines.length) {
        const names = fines.map(f => f.reason).join(', ');
        await notifyLibraryUser(loan.user, `Fine generated (${names})`, `A fine of ₹${fines.reduce((s, f) => s + f.amount, 0)} has been recorded against your return of "${loan.book.title}".`, librarianId);
    } else {
        await notifyLibraryUser(loan.user, 'Book returned', `"${loan.book.title}" has been returned successfully. Thank you!`, librarianId);
    }

    return { loan: { ...loan.toObject(), returnedDate: now, returnCondition: condition }, fines, daysOverdue };
};

const returnLoan = asyncHandler(async (req, res) => {
    const { returnCondition = 'Good', notes } = req.body;
    const result = await doReturn(req, req.params.id, returnCondition, req.user._id, notes);
    if (result.error) return badRequest(res, result.error);
    res.json(result);
});

// ─────────────────────────────────────────────────────────────────────────────
// Fines (librarian)
// ─────────────────────────────────────────────────────────────────────────────

const getFines = asyncHandler(async (req, res) => {
    const { status = '', search = '', from = '', to = '' } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (from || to) {
        if (from || to) filter.createdAt = {};
        if (from) filter.createdAt.$gte = new Date(from);
        if (to) filter.createdAt.$lte = new Date(to + 'T23:59:59.999Z');
    }
    let fines = await LibraryFine.find(filter).sort({ createdAt: -1 }).limit(500)
        .populate('user', 'name email enrollmentNo staffId department role')
        .populate('book', 'bookId title author')
        .populate('copy', 'copyCode')
        .populate('waivedBy', 'name')
        .lean();
    if (search && String(search).trim()) {
        const s = String(search).trim().toLowerCase();
        fines = fines.filter(f =>
            (f.user && (String(f.user.name || '').toLowerCase().includes(s) || String(f.user.email || '').toLowerCase().includes(s) || String(f.user.enrollmentNo || '').toLowerCase().includes(s) || String(f.user.staffId || '').toLowerCase().includes(s))) ||
            (f.book && String(f.book.title || '').toLowerCase().includes(s))
        );
    }
    res.json(fines);
});

const payFine = asyncHandler(async (req, res) => {
    const fine = await LibraryFine.findById(req.params.id).populate('user', 'name email role').populate('book', 'title');
    if (!fine) return notFound(res, 'Fine not found');
    if (fine.status !== 'Outstanding') return badRequest(res, `Fine is already ${fine.status}`);
    fine.status = 'Paid';
    fine.paidAmount = fine.amount;
    fine.paidDate = new Date();
    await fine.save();
    await notifyLibraryUser(fine.user._id, 'Fine paid', `Your fine of ₹${fine.amount} (${fine.reason}) has been paid.`, req.user._id);
    res.json(fine);
});

const waiveFine = asyncHandler(async (req, res) => {
    const fine = await LibraryFine.findById(req.params.id).populate('user', 'name email role').populate('book', 'title');
    if (!fine) return notFound(res, 'Fine not found');
    if (fine.status !== 'Outstanding') return badRequest(res, `Fine is already ${fine.status}`);
    if (!req.body.reason) return badRequest(res, 'A waiver reason is required');
    fine.status = 'Waived';
    fine.waivedBy = req.user._id;
    fine.waiverReason = req.body.reason;
    await fine.save();
    await notifyLibraryUser(fine.user._id, 'Fine waived', `Your fine of ₹${fine.amount} (${fine.reason}) has been waived.`, req.user._id);
    res.json(fine);
});

// ─────────────────────────────────────────────────────────────────────────────
// Reservations (librarian)
// ─────────────────────────────────────────────────────────────────────────────

const getReservations = asyncHandler(async (req, res) => {
    await expireStaleReservations();
    const { status = '', search = '' } = req.query;
    const filter = {};
    if (status) filter.status = status;
    let reservations = await BookReservation.find(filter).sort({ createdAt: 1 }).limit(500)
        .populate('user', 'name email enrollmentNo staffId department role')
        .populate('book', 'bookId title author category')
        .populate('copy', 'copyCode copyNumber')
        .populate('handledBy', 'name')
        .lean();
    if (search && String(search).trim()) {
        const s = String(search).trim().toLowerCase();
        reservations = reservations.filter(r =>
            (r.user && (String(r.user.name || '').toLowerCase().includes(s) || String(r.user.email || '').toLowerCase().includes(s) || String(r.user.enrollmentNo || '').toLowerCase().includes(s) || String(r.user.staffId || '').toLowerCase().includes(s))) ||
            (r.book && (String(r.book.title || '').toLowerCase().includes(s) || String(r.book.bookId || '').toLowerCase().includes(s)))
        );
    }
    const withQueue = await queuePositions(reservations);
    res.json(withQueue);
});

const approveReservation = asyncHandler(async (req, res) => {
    const reservation = await BookReservation.findById(req.params.id).populate('book', 'title bookId').populate('user', 'name email role');
    if (!reservation) return notFound(res, 'Reservation not found');
    if (reservation.status !== 'Pending') return badRequest(res, `Only pending reservations can be approved (current: ${reservation.status})`);

    const settings = await getSettings();
    reservation.status = 'Approved';
    reservation.approvedDate = new Date();
    reservation.expiryDate = new Date(Date.now() + (settings.reservationExpiryDays || 3) * DAY_MS);
    reservation.handledBy = req.user._id;
    await reservation.save();

    await releaseNextReservation(reservation.book);

    const bookTitle = reservation.book ? reservation.book.title : 'your reserved book';
    await notifyLibraryUser(reservation.user._id, 'Reservation approved', `Your reservation for "${bookTitle}" has been approved${reservation.copy ? ' and a copy is available for pickup' : ''}.`, req.user._id);
    const updated = await BookReservation.findById(reservation._id)
        .populate('user', 'name email enrollmentNo staffId department role')
        .populate('book', 'bookId title author category')
        .populate('copy', 'copyCode copyNumber');
    res.json(updated);
});

const rejectReservation = asyncHandler(async (req, res) => {
    const reservation = await BookReservation.findById(req.params.id).populate('book', 'title').populate('user', 'name email role');
    if (!reservation) return notFound(res, 'Reservation not found');
    if (!['Pending', 'Approved'].includes(reservation.status)) return badRequest(res, `Reservation cannot be rejected (current: ${reservation.status})`);

    if (reservation.copy) {
        await BookCopy.findByIdAndUpdate(reservation.copy, { status: 'Available', condition: 'Good' });
        await releaseNextReservation(reservation.book);
    }
    reservation.status = 'Rejected';
    reservation.resolvedDate = new Date();
    reservation.cancelReason = req.body.reason || 'Rejected by librarian';
    reservation.handledBy = req.user._id;
    reservation.copy = undefined;
    await reservation.save();

    const bookTitle = reservation.book ? reservation.book.title : 'your reserved book';
    await notifyLibraryUser(reservation.user._id, 'Reservation rejected', `Your reservation for "${bookTitle}" was rejected. ${req.body.reason ? `Reason: ${req.body.reason}` : ''}`, req.user._id);
    res.json(reservation);
});

const cancelReservationLibrarian = asyncHandler(async (req, res) => {
    const reservation = await BookReservation.findById(req.params.id).populate('book', 'title');
    if (!reservation) return notFound(res, 'Reservation not found');
    if (!['Pending', 'Approved'].includes(reservation.status)) return badRequest(res, `Reservation cannot be cancelled (current: ${reservation.status})`);

    if (reservation.copy) {
        await BookCopy.findByIdAndUpdate(reservation.copy, { status: 'Available', condition: 'Good' });
        await releaseNextReservation(reservation.book);
    }
    reservation.status = 'Cancelled';
    reservation.resolvedDate = new Date();
    reservation.cancelReason = req.body.reason || 'Cancelled by librarian';
    reservation.handledBy = req.user._id;
    reservation.copy = undefined;
    await reservation.save();
    res.json(reservation);
});

const issueReservation = asyncHandler(async (req, res) => {
    const reservation = await BookReservation.findById(req.params.id);
    if (!reservation) return notFound(res, 'Reservation not found');
    if (reservation.status !== 'Approved') return badRequest(res, `Only approved reservations can be issued (current: ${reservation.status})`);

    // Try to use the locked copy; otherwise assign the next available copy.
    let copyId = reservation.copy;
    if (!copyId) {
        const available = await BookCopy.findOne({ book: reservation.book, status: 'Available' }).sort({ copyNumber: 1 });
        if (!available) return badRequest(res, 'No available copy for this reservation at the moment');
        copyId = available._id;
    }

    const userDoc = await User.findById(reservation.user);
    const member = await ensureMember(userDoc);
    if (member.status !== 'Active') return badRequest(res, `Library membership is ${member.status}`);

    const copyDoc = await BookCopy.findById(copyId).populate('book', 'bookId title status');
    if (copyDoc.status === 'Available') {
        // lock the copy for this reservation before issuing (not yet reserved)
    } else if (copyDoc.status !== 'Reserved') {
        return badRequest(res, `Copy "${copyDoc.copyCode}" is not issuable (${copyDoc.status})`);
    }

    const settings = await getSettings();
    const activeCount = await LibraryLoan.countDocuments({ user: userDoc._id, status: 'Active' });
    const limit = memberLimitFor(member, settings, userDoc.role);
    if (activeCount >= limit) return badRequest(res, `Borrowing limit reached (${limit} active loans)`);

    const due = req.body.dueDate ? new Date(req.body.dueDate) : new Date(Date.now() + loanDurationFor(settings, userDoc.role) * DAY_MS);

    let createdLoan = null;
    const session = await mongoose.startSession();
    try {
        await session.withTransaction(async () => {
            const copyNow = await BookCopy.findById(copyId).session(session);
            if (!copyNow || (copyNow.status !== 'Available' && copyNow.status !== 'Reserved')) {
                throw new Error(`Copy "${copyDoc.copyCode}" is no longer issuable`);
            }
            await BookCopy.findByIdAndUpdate(copyId, { status: 'Issued' }, { session });

            createdLoan = await LibraryLoan.create([{
                user: reservation.user,
                member: member._id,
                book: reservation.book,
                copy: copyId,
                issueDate: new Date(),
                dueDate: due,
                issuedBy: req.user._id,
                source: 'Reservation'
            }], { session });

            reservation.status = 'Issued';
            reservation.resolvedDate = new Date();
            reservation.copy = copyId;
            await reservation.save({ session });
        });
        await session.endSession();
    } catch (e) {
        if (session.inTransaction()) await session.abortTransaction();
        await session.endSession();
        throw e;
    }

    await notifyLibraryUser(reservation.user, 'Book issued', `You have borrowed "${copyDoc.book.title}" (copy ${copyDoc.copyCode}). Due date: ${due.toDateString()}.`, req.user._id);
    res.status(201).json({ reservation, loan: createdLoan ? createdLoan[0] : null, due, book: copyDoc.book, copy: copyDoc });
});

// ─────────────────────────────────────────────────────────────────────────────
// Members (librarian)
// ─────────────────────────────────────────────────────────────────────────────

const getMembers = asyncHandler(async (req, res) => {
    const { search = '', status = '', role = '' } = req.query;
    const userMatch = {};
    if (role) userMatch.role = role;
    if (search && String(search).trim()) {
        const s = String(search).trim();
        userMatch.$or = [
            { name: { $regex: escapeRegex(s), $options: 'i' } },
            { email: { $regex: escapeRegex(s), $options: 'i' } },
            { enrollmentNo: { $regex: escapeRegex(s), $options: 'i' } },
            { staffId: { $regex: escapeRegex(s), $options: 'i' } }
        ];
    }
    const users = await User.find(userMatch).select('name email enrollmentNo staffId role department facultyPosition staffPosition studentStatus')
        .sort({ name: 1 }).limit(500).lean();

    const ids = users.map(u => u._id);
    const [members, activeLoansAgg, outstandingFinesAgg] = await Promise.all([
        ids.length ? LibraryMember.find({ user: { $in: ids } }).lean() : [],
        ids.length ? LibraryLoan.aggregate([
            { $match: { user: { $in: ids }, status: 'Active' } },
            { $group: { _id: '$user', count: { $sum: 1 } } }
        ]) : [],
        ids.length ? LibraryFine.aggregate([
            { $match: { user: { $in: ids }, status: 'Outstanding' } },
            { $group: { _id: '$user', total: { $sum: '$amount' } } }
        ]) : []
    ]);

    const memberMap = {};
    members.forEach(m => { memberMap[String(m.user)] = m; });
    const loanMap = {};
    activeLoansAgg.forEach(l => { loanMap[String(l._id)] = l.count; });
    const fineMap = {};
    outstandingFinesAgg.forEach(f => { fineMap[String(f._id)] = f.total; });

    const list = users
        .filter(u => {
            if (!status) return true;
            return (memberMap[String(u._id)]?.status || 'none') === status;
        })
        .map(u => {
            const m = memberMap[String(u._id)] || null;
            return {
                ...u,
                membership: m,
                libraryMember: !!m,
                activeLoans: loanMap[String(u._id)] || 0,
                outstandingFine: fineMap[String(u._id)] || 0
            };
        });

    res.json(list);
});

const getMemberById = asyncHandler(async (req, res) => {
    const member = await LibraryMember.findById(req.params.id);
    if (!member) return notFound(res, 'Library member not found');
    const user = await User.findById(member.user).select('-password');
    if (!user) return notFound(res, 'User not found');
    const settings = await getSettings();

    const [activeLoans, returnedLoans, reservations, fines] = await Promise.all([
        LibraryLoan.find({ user: user._id, status: 'Active' })
            .populate('book', 'bookId title author').populate('copy', 'copyCode copyNumber').sort({ issueDate: -1 }).lean(),
        LibraryLoan.find({ user: user._id, status: 'Returned' })
            .populate('book', 'bookId title author').populate('copy', 'copyCode').sort({ returnedDate: -1 }).limit(100).lean(),
        BookReservation.find({ user: user._id, status: { $in: ['Pending', 'Approved'] } })
            .populate('book', 'bookId title author').populate('copy', 'copyCode').sort({ createdAt: 1 }).lean(),
        LibraryFine.find({ user: user._id, status: 'Outstanding' }).sort({ createdAt: -1 }).populate('book', 'title').lean()
    ]);

    const outstanding = fines.reduce((s, f) => s + f.amount, 0);
    const roleLimit = settings.maxLoans[user.role] || 5;
    res.json({
        user: { _id: user._id, name: user.name, email: user.email, enrollmentNo: user.enrollmentNo, staffId: user.staffId, role: user.role, department: user.department, facultyPosition: user.facultyPosition, staffPosition: user.staffPosition },
        member,
        limits: { role: roleLimit, effective: member.maxLoansOverride || roleLimit, loanDurationDays: settings.loanDurationDays[user.role] || 14 },
        activeLoans: activeLoans.map(l => ({ ...l, overdue: l.dueDate && new Date(l.dueDate).getTime() < Date.now() })),
        history: returnedLoans,
        reservations,
        fines,
        outstanding
    });
});

const setMemberStatus = asyncHandler(async (req, res) => {
    const member = await LibraryMember.findById(req.params.id);
    if (!member) return notFound(res, 'Library member not found');
    const { status } = req.body;
    if (!['Active', 'Inactive', 'Suspended'].includes(status)) return badRequest(res, 'Invalid membership status');
    member.status = status;
    if (req.body.maxLoansOverride !== undefined) member.maxLoansOverride = Number(req.body.maxLoansOverride) || null;
    member.updatedBy = req.user._id;
    await member.save();
    await notifyLibraryUser(member.user, 'Library membership updated', `Your library membership is now ${status}.`, req.user._id);
    res.json(member);
});

// ─────────────────────────────────────────────────────────────────────────────
// Self-service (students & teaching staff)
// ─────────────────────────────────────────────────────────────────────────────

const getMyOverview = asyncHandler(async (req, res) => {
    const user = req.user;
    const settings = await getSettings();
    const member = await LibraryMember.findOne({ user: user._id });

    const [activeLoans, returnedCount, activeReservations, outstandingFines] = await Promise.all([
        LibraryLoan.find({ user: user._id, status: 'Active' })
            .populate('book', 'bookId title author category').populate('copy', 'copyCode').sort({ issueDate: -1 }).lean(),
        LibraryLoan.countDocuments({ user: user._id, status: 'Returned' }),
        BookReservation.find({ user: user._id, status: { $in: ['Pending', 'Approved'] } })
            .populate('book', 'bookId title author').populate('copy', 'copyCode').sort({ createdAt: 1 }).lean(),
        LibraryFine.aggregate([{ $match: { user: user._id, status: 'Outstanding' } }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }])
    ]);

    const now = Date.now();
    const overdueLoans = activeLoans.filter(l => l.dueDate && new Date(l.dueDate).getTime() < now);
    const roleLimit = settings.maxLoans[user.role] || 5;

    res.json({
        member,
        role: user.role,
        activeLoans: activeLoans.map(l => ({ ...l, overdue: l.dueDate && new Date(l.dueDate).getTime() < now })),
        overdueCount: overdueLoans.length,
        returnedCount,
        activeReservations: activeReservations.map(r => ({ _id: r._id, book: r.book, copy: r.copy, status: r.status, queuePosition: null })),
        borrowingLimit: roleLimit,
        loanDurationDays: settings.loanDurationDays[user.role] || 14,
        outstandingFine: (outstandingFines[0] && outstandingFines[0].total) || 0,
        outstandAndCount: (outstandingFines[0] && { total: outstandingFines[0].total, count: outstandingFines[0].count }) || { total: 0, count: 0 }
    });
});

const getMyLoans = asyncHandler(async (req, res) => {
    const settings = await getSettings();
    const renewalLimit = settings.renewalLimit || 0;
    const durationDays = settings.loanDurationDays[req.user.role] || 14;
    const loans = await LibraryLoan.find({ user: req.user._id, status: 'Active' }).sort({ issueDate: -1 })
        .populate('book', 'bookId title author category language shelfLocation').populate('copy', 'copyCode copyNumber').lean();
    const now = Date.now();
    res.json(loans.map(l => {
        const due = l.dueDate ? new Date(l.dueDate).getTime() : null;
        const overdue = !!due && due < now;
        const overdueDays = l.dueDate ? Math.max(0, Math.ceil((now - due) / DAY_MS)) : 0;
        const daysRemaining = l.dueDate ? Math.ceil((due - now) / DAY_MS) : durationDays;
        const renewalsLeft = Math.max(0, renewalLimit - (l.renewals || 0));
        return {
            ...l,
            overdue,
            overdueDays,
            daysRemaining,
            renewalsLeft,
            loanDurationDays: durationDays,
            renewalAvailable: !overdue && renewalsLeft > 0
        };
    }));
});

const getMyHistory = asyncHandler(async (req, res) => {
    const loans = await LibraryLoan.find({ user: req.user._id, status: 'Returned' }).sort({ returnedDate: -1 })
        .populate('book', 'bookId title author category').populate('copy', 'copyCode').lean();
    const fines = await LibraryFine.find({ user: req.user._id, loan: { $in: loans.map(l => l._id) } }).lean();
    const fineMap = {};
    fines.forEach(f => {
        if (f.loan) (fineMap[String(f.loan)] = fineMap[String(f.loan)] || []).push(f);
    });
    res.json(loans.map(l => ({ ...l, fines: fineMap[String(l._id)] || [] })));
});

const getMyFines = asyncHandler(async (req, res) => {
    const fines = await LibraryFine.find({ user: req.user._id }).sort({ createdAt: -1 })
        .populate('book', 'bookId title author').populate('loan', 'dueDate returnedDate').lean();
    const outstanding = fines.filter(f => f.status === 'Outstanding').reduce((s, f) => s + f.amount, 0);
    const paidTotal = fines.filter(f => f.status === 'Paid').reduce((s, f) => s + (f.paidAmount || f.amount), 0);
    const waivedTotal = fines.filter(f => f.status === 'Waived').reduce((s, f) => s + f.amount, 0);
    res.json({ fines, outstanding, paidTotal, waivedTotal });
});

const getMyReservations = asyncHandler(async (req, res) => {
    const reservations = await BookReservation.find({ user: req.user._id }).sort({ createdAt: -1 })
        .populate('book', 'bookId title author category subject shelfLocation')
        .populate('copy', 'copyCode copyNumber')
        .lean();
    const withQueue = await queuePositions(reservations);
    res.json(withQueue);
});

const createReservation = asyncHandler(async (req, res) => {
    const { book } = req.body;
    if (!book || !isObjectId(book)) return badRequest(res, 'A valid book is required');
    const bookDoc = await Book.findById(book);
    if (!bookDoc) return notFound(res, 'Book not found');
    if (bookDoc.status !== 'Active') return badRequest(res, 'This book is not available for reservation');

    const active = await BookReservation.countDocuments({ user: req.user._id, status: { $in: ['Pending', 'Approved'] } });
    const settings = await getSettings();
    if (active >= settings.maxReservationsPerUser) {
        return badRequest(res, `Reservation limit reached (${settings.maxReservationsPerUser} active reservations)`);
    }
    const dup = await BookReservation.findOne({ user: req.user._id, book, status: { $in: ['Pending', 'Approved'] } });
    if (dup) return badRequest(res, 'You already have an active reservation for this book');

    const reservation = await BookReservation.create({ user: req.user._id, book });
    const enriched = await BookReservation.findById(reservation._id).populate('book', 'bookId title author category');
    res.status(201).json(enriched);
});

const cancelMyReservation = asyncHandler(async (req, res) => {
    const reservation = await BookReservation.findOne({ _id: req.params.id, user: req.user._id });
    if (!reservation) return notFound(res, 'Reservation not found');
    if (!['Pending', 'Approved'].includes(reservation.status)) return badRequest(res, `Reservation cannot be cancelled (current: ${reservation.status})`);

    if (reservation.copy) {
        await BookCopy.findByIdAndUpdate(reservation.copy, { status: 'Available', condition: 'Good' });
        await releaseNextReservation(reservation.book);
    }
    reservation.status = 'Cancelled';
    reservation.resolvedDate = new Date();
    reservation.cancelReason = 'Cancelled by user';
    reservation.copy = undefined;
    await reservation.save();
    res.json(reservation);
});

const getMyNotifications = asyncHandler(async (req, res) => {
    const user = req.user;
    const ors = [
        { targetUser: user._id },
        { targetUser: { $exists: false }, targetRole: 'all' },
        { targetUser: { $exists: false }, targetRole: user.role }
    ];
    const notifications = await Notification.find({ source: 'library', $or: ors })
        .sort({ createdAt: -1 }).limit(100)
        .populate('createdBy', 'name')
        .lean();
    res.json(notifications);
});

// ─────────────────────────────────────────────────────────────────────────────
// Librarian notifications feed
// ─────────────────────────────────────────────────────────────────────────────

const getLibraryNotifications = asyncHandler(async (req, res) => {
    const notifications = await Notification.find({ source: 'library' }).sort({ createdAt: -1 }).limit(200)
        .populate('createdBy', 'name')
        .populate('targetUser', 'name email enrollmentNo staffId')
        .lean();
    res.json(notifications);
});

// ─────────────────────────────────────────────────────────────────────────────
// Reports
// ─────────────────────────────────────────────────────────────────────────────

const getReports = asyncHandler(async (req, res) => {
    const { from = '', to = '', department = '', userCategory = '', category = '' } = req.query;
    const loanMatch = {};
    if (from || to) {
        loanMatch.issueDate = {};
        if (from) loanMatch.issueDate.$gte = new Date(from);
        if (to) loanMatch.issueDate.$lte = new Date(to + 'T23:59:59.999Z');
    }

    const fineMatch = {};
    if (from || to) {
        fineMatch.createdAt = {};
        if (from) fineMatch.createdAt.$gte = new Date(from);
        if (to) fineMatch.createdAt.$lte = new Date(to + 'T23:59:59.999Z');
    }

    const [counts, mostBorrowed, byDepartment, byCategory, monthly, copyHealth, memberCount, fineSummaryAgg, fineStats] = await Promise.all([
        (async () => {
            const copyAgg = await BookCopy.aggregate([
                { $group: { _id: null,
                    allTotal: { $sum: 1 },
                    activeTotal: { $sum: { $cond: [{ $ne: ['$status', 'Retired'] }, 1, 0] } },
                    available: { $sum: { $cond: [{ $eq: ['$status', 'Available'] }, 1, 0] } },
                    issued: { $sum: { $cond: [{ $eq: ['$status', 'Issued'] }, 1, 0] } },
                    reserved: { $sum: { $cond: [{ $eq: ['$status', 'Reserved'] }, 1, 0] } },
                    damaged: { $sum: { $cond: [{ $eq: ['$status', 'Damaged'] }, 1, 0] } },
                    lost: { $sum: { $cond: [{ $eq: ['$status', 'Lost'] }, 1, 0] } },
                    retired: { $sum: { $cond: [{ $eq: ['$status', 'Retired'] }, 1, 0] } }
                } }
            ]);
            const books = await Book.countDocuments({ status: { $ne: 'Retired' } });
            const overdueLoans = await LibraryLoan.countDocuments({ ...loanMatch, status: 'Active', dueDate: { $lt: new Date() } });
            const c = copyAgg[0] || { allTotal: 0, activeTotal: 0, available: 0, issued: 0, reserved: 0, damaged: 0, lost: 0, retired: 0 };
            return {
                books,
                total: c.activeTotal,
                allCopies: c.allTotal,
                available: c.available,
                issued: c.issued,
                reserved: c.reserved,
                damaged: c.damaged,
                lost: c.lost,
                retired: c.retired,
                overdueLoans
            };
        })(),
        LibraryLoan.aggregate([
            { $match: loanMatch },
            { $lookup: { from: 'books', localField: 'book', foreignField: '_id', as: 'b' } },
            { $unwind: { path: '$b', preserveNullAndEmptyArrays: true } },
            { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'u' } },
            { $unwind: { path: '$u', preserveNullAndEmptyArrays: true } },
            ...(category ? [{ $match: { 'b.category': category } }] : []),
            ...(department ? [{ $match: { 'u.department': department } }] : []),
            ...(userCategory ? [{ $match: { 'u.role': userCategory } }] : []),
            { $group: {
                _id: '$book',
                title: { $first: '$b.title' },
                bookId: { $first: '$b.bookId' },
                author: { $first: '$b.author' },
                category: { $first: '$b.category' },
                count: { $sum: 1 }
            } },
            { $sort: { count: -1, title: 1 } },
            { $limit: 10 }
        ]).then(rows => rows.map(r => ({ book: { _id: r._id, title: r.title, bookId: r.bookId, author: r.author, category: r.category }, count: r.count }))),
        LibraryLoan.aggregate([
            { $match: loanMatch },
            { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'u' } },
            { $unwind: { path: '$u', preserveNullAndEmptyArrays: true } },
            ...(department ? [{ $match: { 'u.department': department } }] : []),
            ...(userCategory ? [{ $match: { 'u.role': userCategory } }] : []),
            { $group: { _id: { $ifNull: ['$u.department', 'Unassigned'] }, count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 10 }
        ]),
        LibraryLoan.aggregate([
            { $match: loanMatch },
            { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'u' } },
            { $unwind: { path: '$u', preserveNullAndEmptyArrays: true } },
            ...(department ? [{ $match: { 'u.department': department } }] : []),
            ...(userCategory ? [{ $match: { 'u.role': userCategory } }] : []),
            { $group: { _id: { $ifNull: ['$u.role', 'Unassigned'] }, count: { $sum: 1 } } }
        ]),
        LibraryLoan.aggregate([
            { $match: loanMatch },
            { $lookup: { from: 'books', localField: 'book', foreignField: '_id', as: 'b' } },
            { $unwind: { path: '$b', preserveNullAndEmptyArrays: true } },
            { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'u' } },
            { $unwind: { path: '$u', preserveNullAndEmptyArrays: true } },
            ...(category ? [{ $match: { 'b.category': category } }] : []),
            ...(department ? [{ $match: { 'u.department': department } }] : []),
            ...(userCategory ? [{ $match: { 'u.role': userCategory } }] : []),
            { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$issueDate' } }, count: { $sum: 1 } } },
            { $sort: { _id: 1 } },
            { $limit: 12 }
        ]),
        BookCopy.aggregate([
            { $match: { status: { $in: ['Damaged', 'Lost'] } } },
            { $lookup: { from: 'books', localField: 'book', foreignField: '_id', as: 'b' } },
            { $unwind: { path: '$b', preserveNullAndEmptyArrays: true } },
            { $project: { copyCode: 1, status: 1, condition: 1, title: '$b.title', bookId: '$b.bookId', updatedAt: 1 } },
            { $sort: { updatedAt: -1 } },
            { $limit: 50 }
        ]),
        LibraryMember.countDocuments({ status: 'Active' }),
        LibraryFine.aggregate([
            { $match: fineMatch },
            { $group: {
                _id: null,
                outstandingAmount: { $sum: { $cond: [{ $eq: ['$status', 'Outstanding'] }, '$amount', 0] } },
                paidAmount: { $sum: { $cond: [{ $eq: ['$status', 'Paid'] }, '$amount', 0] } },
                waivedAmount: { $sum: { $cond: [{ $eq: ['$status', 'Waived'] }, '$amount', 0] } },
                totalAmount: { $sum: '$amount' },
                outstandingCount: { $sum: { $cond: [{ $eq: ['$status', 'Outstanding'] }, 1, 0] } },
                paidCount: { $sum: { $cond: [{ $eq: ['$status', 'Paid'] }, 1, 0] } },
                waivedCount: { $sum: { $cond: [{ $eq: ['$status', 'Waived'] }, 1, 0] } },
                totalCount: { $sum: 1 }
            } }
        ]),
        LibraryFine.aggregate([
            { $match: fineMatch },
            { $group: { _id: '$status',
                outstandingAmount: { $sum: { $cond: [{ $eq: ['$status', 'Outstanding'] }, '$amount', 0] } },
                paidAmount: { $sum: { $cond: [{ $eq: ['$status', 'Paid'] }, '$amount', 0] } },
                waivedAmount: { $sum: { $cond: [{ $eq: ['$status', 'Waived'] }, '$amount', 0] } },
                count: { $sum: 1 } } }
        ])
    ]);

    const departments = await User.distinct('department').where('department').ne(null).ne('');
    const bookCategories = await Book.distinct('category');

    const fineSummary = fineSummaryAgg[0] || {
        outstandingAmount: 0,
        paidAmount: 0,
        waivedAmount: 0,
        totalAmount: 0,
        outstandingCount: 0,
        paidCount: 0,
        waivedCount: 0,
        totalCount: 0
    };

    res.json({
        counts: { ...counts, activeMembers: memberCount, fineStats, fineSummary },
        mostBorrowed,
        byDepartment,
        byCategory,
        monthlyIssues: monthly,
        copyHealth,
        filters: { departments, bookCategories }
    });
});

module.exports = {
    getSettingsHandler,
    updateSettingsHandler,
    getCatalog,
    getCatalogBookById,
    getBooks,
    createBook,
    updateBook,
    setBookStatus,
    addCopies,
    getCopies,
    updateCopy,
    getLoans,
    getLoanHistory,
    createLoan,
    renewLoan,
    returnLoan,
    getFines,
    payFine,
    waiveFine,
    getReservations,
    approveReservation,
    rejectReservation,
    cancelReservationLibrarian,
    issueReservation,
    getMembers,
    getMemberById,
    setMemberStatus,
    getMyOverview,
    getMyLoans,
    getMyHistory,
    getMyFines,
    getMyReservations,
    createReservation,
    cancelMyReservation,
    getMyNotifications,
    getLibraryNotifications,
    getReports
};