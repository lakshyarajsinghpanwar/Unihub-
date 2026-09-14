const User = require('../models/User');
const FeeStructure = require('../models/FeeStructure');
const StudentFee = require('../models/StudentFee');
const FeeTransaction = require('../models/FeeTransaction');
const FeeAlert = require('../models/FeeAlert');
const Notification = require('../models/Notification');
const Program = require('../models/Program');
const Course = require('../models/Course');
const Department = require('../models/Department');
const Specialization = require('../models/Specialization');
const AcademicYear = require('../models/AcademicYear');
const { gateway } = require('../services/paymentGateway');

// Default due window used when a fee account is auto-generated.
const DEFAULT_DUE_DAYS = 30;

// Academic session derived from the calendar (session rolls over in June).
const deriveAcademicYear = (d = new Date()) => {
    const startYear = d.getMonth() >= 5 ? d.getFullYear() : d.getFullYear() - 1;
    return `${startYear}-${startYear + 1}`;
};

// Lazily provision the student's fee account for the CURRENT session
// (their enrolled semester within the derived academic year), derived from the
// active fee structure for their program/course/department/specialization/semester.
// This ensures student fees are resolved using their complete academic profile.
const ensureCurrentSessionFee = async (student) => {
    const academicYear = deriveAcademicYear();
    const semester = Number(student.semester) || 1;
    const program = student.programs || student.program || 'UG';
    const course = student.course;
    const department = student.department;
    const specialization = student.studentSpecialization || student.specialization || 'Core';

    const existing = await StudentFee.findOne({ student: student._id, academicYear, semester });
    if (existing) {
        if (!existing.specialization || existing.specialization !== specialization) {
            existing.specialization = specialization;
            if (program && !existing.program) existing.program = program;
            await existing.save();
        }
        return existing;
    }

    // 1. Try finding exact fee structure matching complete academic scope
    let structures = await FeeStructure.find({
        academicYear,
        semester,
        department,
        course,
        program,
        specialization,
        isActive: true
    });

    // 2. Fallback to 'Core' specialization if specific specialization does not have separate fee structure
    if (structures.length === 0 && specialization !== 'Core') {
        structures = await FeeStructure.find({
            academicYear,
            semester,
            department,
            course,
            program,
            specialization: 'Core',
            isActive: true
        });
    }

    // 3. Fallback without program constraint if legacy record exists
    if (structures.length === 0) {
        structures = await FeeStructure.find({
            academicYear,
            semester,
            department,
            course,
            isActive: true
        });
    }

    if (structures.length === 0) return null;

    const resolvedProgram = structures.find(s => s.program)?.program || program;
    const resolvedSpecialization = structures.find(s => s.specialization)?.specialization || specialization;

    return StudentFee.create({
        student: student._id,
        academicYear,
        semester,
        department,
        course,
        program: resolvedProgram,
        specialization: resolvedSpecialization,
        division: student.division,
        components: structures.map(s => ({ name: s.name, amount: s.amount, paidAmount: 0 })),
        totalFees: structures.reduce((sum, s) => sum + s.amount, 0),
        paidAmount: 0,
        dueDate: new Date(Date.now() + DEFAULT_DUE_DAYS * 86400000),
        status: 'Pending',
        updatedBy: student._id
    });
};

// ── Authoritative status derivation ──────────────────────────────────────────
const computeFeeStatus = (fee) => {
    if (fee.waived) return 'Waived';
    if (!fee.totalFees || fee.totalFees <= 0) return 'Pending';
    const paid = fee.paidAmount || 0;
    if (paid >= fee.totalFees) return 'Paid';
    if (paid > 0) return 'Partially Paid';
    if (fee.dueDate && new Date(fee.dueDate) < new Date(Date.now() - 86400000)) return 'Overdue';
    return 'Pending';
};

// Recompute paidAmount from the authoritative set of successful transactions
// and keep the stored status in sync.
const recomputeFeeFromTransactions = async (fee) => {
    const txns = await FeeTransaction.find({ studentFee: fee._id, status: 'success' }).lean();
    const paid = txns.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    fee.paidAmount = paid;
    const remaining = Math.max(0, (fee.totalFees || 0) - paid);
    for (const component of fee.components || []) {
        const alloc = Math.min(component.amount, remaining);
        component.paidAmount = component.amount - alloc;
    }
    fee.status = computeFeeStatus(fee);
};

const refreshStoredStatus = async (fee) => {
    const effective = computeFeeStatus(fee);
    if (fee.status !== effective) {
        fee.status = effective;
        await fee.save();
    }
    return effective;
};

const getFeeByStudent = (studentId, academicYear, semester) =>
    StudentFee.findOne({ student: studentId, academicYear, semester });

const notFound = (res, message) => {
    res.status(404);
    throw new Error(message || 'Resource not found');
};

const badRequest = (res, message) => {
    res.status(400);
    throw new Error(message);
};

// @desc   Get fee structure library (for the Student Fees / billing workflow)
const getFeeStructures = async (req, res) => {
    const { program, department, course, specialization, semester, academicYear, active, search } = req.query;
    const filter = {};
    if (program) filter.program = program;
    if (department) filter.department = department;
    if (course) filter.course = course;
    if (specialization) filter.specialization = specialization;
    if (semester) filter.semester = Number(semester);
    if (academicYear) filter.academicYear = academicYear;
    if (active !== undefined && active !== '') filter.isActive = active === 'true';
    if (search) {
        filter.$or = [
            { name: new RegExp(search, 'i') },
            { department: new RegExp(search, 'i') },
            { course: new RegExp(search, 'i') },
            { program: new RegExp(search, 'i') },
            { specialization: new RegExp(search, 'i') }
        ];
    }
    const structures = await FeeStructure.find(filter).sort({ program: 1, course: 1, department: 1, semester: 1, name: 1 });
    res.json(structures);
};

const validateAcademicCombination = async (res, { program, course, department, specialization, semester }) => {
    if (!program || !course || !department || !semester) {
        badRequest(res, 'Program, course, department, and semester are required');
    }

    const programDoc = await Program.findOne({ name: program.trim(), isActive: true });
    if (!programDoc) {
        badRequest(res, `Program "${program}" does not exist or is inactive in academic master data`);
    }

    const courseDoc = await Course.findOne({ name: course.trim(), program: program.trim(), isActive: true });
    if (!courseDoc) {
        badRequest(res, `Course "${course}" is not configured for program "${program}" in academic master data`);
    }

    const deptDoc = await Department.findOne({ name: department.trim(), isActive: true });
    if (!deptDoc) {
        badRequest(res, `Department "${department}" does not exist or is inactive in academic master data`);
    }

    const specName = (specialization || 'Core').trim();
    if (specName !== 'Core') {
        const specDoc = await Specialization.findOne({ name: specName, department: department.trim(), isActive: true });
        if (!specDoc) {
            badRequest(res, `Specialization "${specName}" is not configured for department "${department}" in academic master data`);
        }
    }

    const semNum = Number(semester);
    const maxSem = courseDoc?.totalSemesters || 12;
    if (isNaN(semNum) || semNum < 1 || semNum > maxSem) {
        badRequest(res, `Semester must be between 1 and ${maxSem} for ${course}`);
    }

    return { program: program.trim(), course: course.trim(), department: department.trim(), specialization: specName, semester: semNum };
};

const createFeeStructure = async (req, res) => {
    const { department, course, program, specialization, semester, academicYear, name, amount } = req.body;
    if (!name || !name.trim()) badRequest(res, 'Fee component name is required');
    if (amount === undefined || amount === null || isNaN(Number(amount))) badRequest(res, 'Valid amount is required');
    if (Number(amount) < 0) badRequest(res, 'Amount cannot be negative');
    if (!academicYear || !academicYear.trim()) badRequest(res, 'Academic year is required');

    const validated = await validateAcademicCombination(res, { program, course, department, specialization, semester });

    const existing = await FeeStructure.findOne({
        program: validated.program,
        course: validated.course,
        department: validated.department,
        specialization: validated.specialization,
        semester: validated.semester,
        academicYear: academicYear.trim(),
        name: name.trim()
    });

    if (existing) {
        badRequest(res, 'Fee structure already exists for this academic combination.');
    }

    const structure = await FeeStructure.create({
        program: validated.program,
        course: validated.course,
        department: validated.department,
        specialization: validated.specialization,
        semester: validated.semester,
        academicYear: academicYear.trim(),
        name: name.trim(),
        amount: Number(amount),
        isActive: true,
        createdBy: req.user._id
    });

    res.status(201).json(structure);
};

const deactivateFeeStructure = async (req, res) => {
    const structure = await FeeStructure.findById(req.params.id);
    if (!structure) notFound(res, 'Fee structure not found');
    structure.isActive = false;
    structure.updatedBy = req.user._id;
    await structure.save();
    res.json({ message: 'Fee component deactivated', structure });
};

const updateFeeStructure = async (req, res) => {
    const structure = await FeeStructure.findById(req.params.id);
    if (!structure) notFound(res, 'Fee structure not found');
    const { name, amount, department, course, program, specialization, semester, academicYear, isActive } = req.body;

    const targetProgram = program || structure.program || 'UG';
    const targetCourse = course || structure.course;
    const targetDept = department || structure.department;
    const targetSpec = specialization !== undefined ? specialization : (structure.specialization || 'Core');
    const targetSem = semester !== undefined && semester !== null && semester !== '' ? Number(semester) : structure.semester;
    const targetYear = academicYear || structure.academicYear;
    const targetName = name ? name.trim() : structure.name;

    const validated = await validateAcademicCombination(res, {
        program: targetProgram,
        course: targetCourse,
        department: targetDept,
        specialization: targetSpec,
        semester: targetSem
    });

    let nextAmount = structure.amount;
    if (amount !== undefined && amount !== null && !isNaN(Number(amount))) {
        if (Number(amount) < 0) badRequest(res, 'Amount cannot be negative');
        nextAmount = Number(amount);
    }

    const clash = await FeeStructure.findOne({
        program: validated.program,
        course: validated.course,
        department: validated.department,
        specialization: validated.specialization,
        semester: validated.semester,
        academicYear: targetYear.trim(),
        name: targetName,
        _id: { $ne: structure._id }
    });
    if (clash) badRequest(res, 'Fee structure already exists for this academic combination.');

    structure.name = targetName;
    structure.program = validated.program;
    structure.course = validated.course;
    structure.department = validated.department;
    structure.specialization = validated.specialization;
    structure.semester = validated.semester;
    structure.academicYear = targetYear.trim();
    structure.amount = nextAmount;
    if (isActive !== undefined) structure.isActive = !!isActive;
    structure.updatedBy = req.user._id;
    await structure.save();
    res.json({ message: 'Fee component updated', structure });
};

const activateFeeStructure = async (req, res) => {
    const structure = await FeeStructure.findById(req.params.id);
    if (!structure) notFound(res, 'Fee structure not found');
    const conflict = await FeeStructure.findOne({
        program: structure.program,
        department: structure.department,
        course: structure.course,
        specialization: structure.specialization || 'Core',
        semester: structure.semester,
        academicYear: structure.academicYear,
        name: structure.name,
        isActive: true,
        _id: { $ne: structure._id }
    });
    if (conflict) badRequest(res, 'An active component already exists for this class and academic year');
    structure.isActive = true;
    structure.updatedBy = req.user._id;
    await structure.save();
    res.json({ message: 'Fee component activated', structure });
};

// @desc   Roll a whole academic year's active structures forward to a new year
const duplicateFeeStructures = async (req, res) => {
    const { sourceAcademicYear, targetAcademicYear, semester, department, program, course, specialization } = req.body;
    if (!sourceAcademicYear || !targetAcademicYear) badRequest(res, 'Source and target academic years are required');
    if (sourceAcademicYear === targetAcademicYear) badRequest(res, 'Source and target academic years must differ');

    const sourceFilter = { academicYear: sourceAcademicYear, isActive: true };
    if (semester !== undefined && semester !== '') sourceFilter.semester = Number(semester);
    if (department) sourceFilter.department = department;
    if (program) sourceFilter.program = program;
    if (course) sourceFilter.course = course;
    if (specialization) sourceFilter.specialization = specialization;

    const sources = await FeeStructure.find(sourceFilter);
    if (sources.length === 0) badRequest(res, 'No active fee structures found for the source academic year');

    let created = 0;
    let skipped = 0;
    for (const s of sources) {
        const existing = await FeeStructure.findOne({
            program: s.program || 'UG',
            course: s.course,
            department: s.department,
            specialization: s.specialization || 'Core',
            semester: s.semester,
            academicYear: targetAcademicYear,
            name: s.name
        });
        if (existing) { skipped += 1; continue; }
        await FeeStructure.create({
            program: s.program || 'UG',
            course: s.course,
            department: s.department,
            specialization: s.specialization || 'Core',
            semester: s.semester,
            academicYear: targetAcademicYear,
            name: s.name,
            amount: s.amount,
            isActive: true,
            createdBy: req.user._id
        });
        created += 1;
    }
    res.status(201).json({
        message: `Duplicated ${created} active component(s) to ${targetAcademicYear}${skipped ? ` (${skipped} already existed)` : ''}`,
        created,
        skipped
    });
};

// @desc   Generate (bill) student fee accounts from active fee structures
const generateStudentFees = async (req, res) => {
    const { academicYear, semester, department, division, course, program, specialization, dueDate } = req.body;
    if (!academicYear || !semester) badRequest(res, 'Academic year and semester are required');

    const structFilter = { academicYear, semester: Number(semester), isActive: true };
    if (department) structFilter.department = department;
    if (course) structFilter.course = course;
    if (program) structFilter.program = program;
    if (specialization) structFilter.specialization = specialization;

    const structures = await FeeStructure.find(structFilter);
    if (structures.length === 0) {
        badRequest(res, 'No active fee structures found for the selected academic scope');
    }

    const studentFilter = { role: 'student', semester: Number(semester) };
    if (department) studentFilter.department = department;
    if (course) studentFilter.course = course;
    if (division !== undefined && division !== '') studentFilter.division = division;

    const students = await User.find(studentFilter).select('_id name enrollmentNo department course programs semester division rollNumber studentSpecialization admissionYear');
    if (students.length === 0) badRequest(res, 'No students found for the selected scope');

    // Group active structures by exact scope: program|course|department|specialization
    const byScope = {};
    structures.forEach(s => {
        const key = `${s.program || 'UG'}|${s.course}|${s.department}|${s.specialization || 'Core'}`;
        if (!byScope[key]) byScope[key] = { program: s.program || 'UG', course: s.course, department: s.department, specialization: s.specialization || 'Core', components: [] };
        byScope[key].components.push({ name: s.name, amount: s.amount });
    });

    let created = 0;
    let updated = 0;
    const genDueDate = dueDate ? new Date(dueDate) : new Date(Date.now() + 30 * 86400000);

    for (const student of students) {
        const studentProg = student.programs || 'UG';
        const studentCourse = student.course;
        const studentDept = student.department;
        const studentSpec = student.studentSpecialization || 'Core';

        // Match exact scope first, then fallback to Core specialization
        let scope = byScope[`${studentProg}|${studentCourse}|${studentDept}|${studentSpec}`];
        if (!scope && studentSpec !== 'Core') {
            scope = byScope[`${studentProg}|${studentCourse}|${studentDept}|Core`];
        }
        // General course fallback if needed
        if (!scope) {
            const fallbackKey = Object.keys(byScope).find(k => k.startsWith(`${studentProg}|${studentCourse}|`));
            if (fallbackKey) scope = byScope[fallbackKey];
        }

        if (!scope || scope.components.length === 0) continue;

        const totalFees = scope.components.reduce((sum, c) => sum + c.amount, 0);
        const components = scope.components.map(c => ({ name: c.name, amount: c.amount, paidAmount: 0 }));

        let fee = await getFeeByStudent(student._id, academicYear, Number(semester));
        if (fee) {
            fee.components = components;
            fee.totalFees = totalFees;
            fee.department = studentDept;
            fee.course = studentCourse;
            fee.program = studentProg;
            fee.specialization = studentSpec;
            fee.division = student.division;
            fee.dueDate = fee.dueDate || genDueDate;
            fee.updatedBy = req.user._id;
            await recomputeFeeFromTransactions(fee);
            await fee.save();
            await refreshStoredStatus(fee);
            updated += 1;
        } else {
            fee = await StudentFee.create({
                student: student._id,
                academicYear,
                semester: Number(semester),
                department: studentDept,
                course: studentCourse,
                program: studentProg,
                specialization: studentSpec,
                division: student.division,
                components,
                totalFees,
                paidAmount: 0,
                dueDate: genDueDate,
                status: 'Pending',
                updatedBy: req.user._id
            });
            created += 1;
        }
    }

    res.status(201).json({ message: `Generated ${created} new and refreshed ${updated} fee account(s)`, created, updated, students: students.length });
};

// @desc   Officer list of student fee records (with filters + search)
const listStudentFees = async (req, res) => {
    const {
        search, department, course, program, specialization, academicYear, semester, division, status, waived
    } = req.query;

    const match = {};
    if (department) match.department = department;
    if (course) match.course = course;
    if (program) match.program = program;
    if (specialization) match.specialization = specialization;
    if (academicYear) match.academicYear = academicYear;
    if (semester) match.semester = Number(semester);
    if (division) match.division = division;

    const userMatch = search ? {
        $or: [
            { 'student.name': new RegExp(search, 'i') },
            { 'student.enrollmentNo': new RegExp(search, 'i') },
            { 'student.email': new RegExp(search, 'i') }
        ]
    } : null;

    const pipeline = [
        { $match: match },
        { $lookup: { from: 'users', localField: 'student', foreignField: '_id', as: 'student' } },
        { $unwind: { path: '$student', preserveNullAndEmptyArrays: false } },
        { $match: userMatch || {} }
    ];
    const fees = await StudentFee.aggregate(pipeline).sort({ createdAt: -1 });

    const rows = [];
    for (const fee of fees) {
        const effectiveStatus = computeFeeStatus(fee);
        if (effectiveStatus !== fee.status) {
            await StudentFee.updateOne({ _id: fee._id }, { $set: { status: effectiveStatus } });
        }
        if (status && effectiveStatus !== status) continue;
        if (waived !== undefined && (fee.waived !== (waived === 'true'))) continue;
        rows.push({
            _id: fee._id,
            student: {
                _id: fee.student._id,
                name: fee.student.name,
                enrollmentNo: fee.student.enrollmentNo,
                email: fee.student.email,
                division: fee.student.division,
                rollNumber: fee.student.rollNumber,
                studentSpecialization: fee.student.studentSpecialization || 'Core'
            },
            academicYear: fee.academicYear,
            semester: fee.semester,
            department: fee.department,
            course: fee.course,
            program: fee.program,
            specialization: fee.specialization || fee.student.studentSpecialization || 'Core',
            division: fee.division,
            components: fee.components,
            totalFees: fee.totalFees,
            paidAmount: fee.paidAmount,
            dueAmount: Math.max(0, (fee.totalFees || 0) - (fee.paidAmount || 0)),
            dueDate: fee.dueDate,
            status: effectiveStatus,
            waived: fee.waived,
            waivedAt: fee.waivedAt
        });
    }

    res.json(rows);
};

const getStudentFeeDetail = async (req, res) => {
    const student = await User.findById(req.params.studentId).select('-password');
    if (!student) notFound(res, 'Student not found');
    const fees = await StudentFee.find({ student: student._id }).sort({ academicYear: -1, semester: -1 });
    const results = [];
    for (const fee of fees) {
        await refreshStoredStatus(fee);
        const transactions = await FeeTransaction.find({ studentFee: fee._id })
            .sort({ paymentDate: -1 }).lean();
        results.push({
            fee: {
                _id: fee._id,
                academicYear: fee.academicYear,
                semester: fee.semester,
                components: fee.components,
                totalFees: fee.totalFees,
                paidAmount: fee.paidAmount,
                dueAmount: Math.max(0, (fee.totalFees || 0) - (fee.paidAmount || 0)),
                dueDate: fee.dueDate,
                status: computeFeeStatus(fee),
                waived: fee.waived
            },
            transactions: transactions.map(t => ({
                _id: t._id,
                amount: t.amount,
                referenceId: t.referenceId,
                paymentMode: t.paymentMode,
                paymentDate: t.paymentDate,
                status: t.status,
                note: t.note,
                receiptNumber: t.receiptNumber
            }))
        });
    }
    res.json({ student: { _id: student._id, name: student.name, enrollmentNo: student.enrollmentNo, email: student.email, department: student.department, course: student.course, semester: student.semester, division: student.division, programs: student.programs }, fees: results });
};

// @desc   Update fee account administrative fields (e.g. due date)
const updateStudentFee = async (req, res) => {
    const fee = await StudentFee.findById(req.params.id);
    if (!fee) notFound(res, 'Fee account not found');
    const { dueDate } = req.body;
    if (dueDate) {
        fee.dueDate = new Date(dueDate);
        fee.status = computeFeeStatus(fee);
        fee.updatedBy = req.user._id;
        await fee.save();
    }
    await refreshStoredStatus(fee);
    res.json(fee);
};

const waiveStudentFee = async (req, res) => {
    const fee = await StudentFee.findById(req.params.id);
    if (!fee) notFound(res, 'Fee account not found');
    if (fee.waived) badRequest(res, 'Fee is already waived');
    fee.waived = true;
    fee.status = 'Waived';
    fee.waivedBy = req.user._id;
    fee.waivedAt = new Date();
    fee.updatedBy = req.user._id;
    await fee.save();
    res.json(fee);
};

// @desc   Record a fee payment (success or failed) against a student's account
const recordPayment = async (req, res) => {
    const { studentId, academicYear, semester, amount, paymentMode, referenceId, paymentDate, note, status } = req.body;
    if (!studentId || !academicYear || !semester || amount === undefined || amount === null) {
        badRequest(res, 'Student, academic year, semester and amount are required');
    }
    if (Number(amount) <= 0) badRequest(res, 'Payment amount must be greater than zero');

    const student = await User.findOne({ _id: studentId, role: 'student' });
    if (!student) notFound(res, 'Student not found');

    const fee = await getFeeByStudent(studentId, academicYear, Number(semester));
    if (!fee) badRequest(res, `No fee account exists for ${student.name} (${academicYear}, Sem ${semester}). Generate student fees first.`);

    const feeDue = Math.max(0, (fee.totalFees || 0) - (fee.paidAmount || 0));
    if (fee.waived) badRequest(res, 'Cannot record a payment against a waived fee account');
    if (Number(amount) > feeDue) {
        badRequest(res, `Payment amount (₹${Number(amount).toLocaleString('en-IN')}) cannot exceed the outstanding balance (₹${feeDue.toLocaleString('en-IN')})`);
    }

    const txnStatus = status === 'failed' ? 'failed' : 'success';
    const feeTransaction = new FeeTransaction({
        student: student._id,
        studentFee: fee._id,
        academicYear: String(academicYear),
        semester: Number(semester),
        amount: Number(amount),
        paymentMode: paymentMode || 'Other',
        channel: 'offline',
        paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
        status: txnStatus,
        note: note || '',
        recordedBy: req.user._id
    });

    if (referenceId) {
        const dup = await FeeTransaction.findOne({ referenceId });
        if (dup) badRequest(res, `Transaction reference ${referenceId} already exists`);
        feeTransaction.referenceId = String(referenceId);
    } else {
        feeTransaction.referenceId = `TXN-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    }

    await feeTransaction.save();

    if (txnStatus === 'success') {
        await recomputeFeeFromTransactions(fee);
        await fee.save();
        await refreshStoredStatus(fee);
        await Notification.create({
            title: 'Fee Payment Received',
            message: `Payment of ₹${Number(amount).toLocaleString('en-IN')} for Sem ${fee.semester} (${fee.academicYear}) has been received. Reference: ${feeTransaction.referenceId}`,
            targetRole: 'student',
            targetUser: student._id,
            source: 'finance',
            createdBy: req.user._id
        });
    }

    res.status(201).json({
        transaction: feeTransaction,
        fee: {
            _id: fee._id,
            totalFees: fee.totalFees,
            paidAmount: fee.paidAmount,
            dueAmount: Math.max(0, (fee.totalFees || 0) - (fee.paidAmount || 0)),
            status: computeFeeStatus(fee),
            waived: fee.waived
        }
    });
};

// @desc   Student initiates an online payment for their own fee account
// @route   POST /api/finance/me/payments/initiate
const initiateOnlinePayment = async (req, res) => {
    const { studentFeeId, amount, paymentMode } = req.body;
    if (!studentFeeId || amount === undefined || amount === null || !paymentMode) {
        badRequest(res, 'Fee account, amount and payment mode are required');
    }
    const fee = await StudentFee.findById(studentFeeId);
    if (!fee || String(fee.student) !== String(req.user._id)) {
        notFound(res, 'Fee account not found for your profile');
    }
    if (fee.waived) badRequest(res, 'Cannot pay a waived fee account');
    const total = Number(fee.totalFees) || 0;
    const paid = Number(fee.paidAmount) || 0;
    const due = Math.max(0, total - paid);
    if (due <= 0) badRequest(res, 'This fee account has no outstanding balance');
    const amt = Number(amount);
    if (!(amt > 0)) badRequest(res, 'Payment amount must be greater than zero');
    if (amt > due) badRequest(res, `Amount cannot exceed the outstanding balance (₹${due})`);
    if (!gateway.availableMethods.includes(paymentMode)) {
        badRequest(res, `Payment method ${paymentMode} is not supported`);
    }
    // A single in-flight online payment per fee account prevents double-charging.
    const inflight = await FeeTransaction.findOne({ studentFee: fee._id, status: 'pending', channel: 'online' });
    if (inflight) badRequest(res, 'An online payment for this fee account is already in progress');

    const g = await gateway.createTransaction({ amount: amt, paymentMode });
    const transaction = await FeeTransaction.create({
        student: fee.student,
        studentFee: fee._id,
        academicYear: fee.academicYear,
        semester: fee.semester,
        amount: amt,
        paymentMode,
        channel: 'online',
        status: 'pending',
        referenceId: g.referenceId,
        paymentDate: new Date()
    });

    res.status(201).json({
        message: 'Payment initiated',
        gateway: { name: gateway.name, sandbox: gateway.sandbox },
        transaction: {
            _id: transaction._id,
            referenceId: transaction.referenceId,
            amount: transaction.amount,
            paymentMode: transaction.paymentMode,
            status: transaction.status
        },
        fee: { _id: fee._id, totalFees: total, paidAmount: paid, dueAmount: due, status: computeFeeStatus(fee) }
    });
};

// @desc   Student executes the initiated online payment (sandbox gateway)
// @route   POST /api/finance/me/payments/:id/execute
const executeOnlinePayment = async (req, res) => {
    const transaction = await FeeTransaction.findById(req.params.id);
    if (!transaction) notFound(res, 'Payment not found');
    if (String(transaction.student) !== String(req.user._id)) {
        notFound(res, 'Payment not found for your profile');
    }
    if (transaction.channel !== 'online') badRequest(res, 'This is not an online payment');
    if (transaction.status !== 'pending') badRequest(res, `Payment is already ${transaction.status}`);

    const fee = await StudentFee.findById(transaction.studentFee);
    if (!fee) notFound(res, 'Fee account not found');
    if (fee.waived) badRequest(res, 'Cannot pay a waived fee account');

    const result = await gateway.execute({
        referenceId: transaction.referenceId,
        amount: transaction.amount,
        paymentMode: transaction.paymentMode,
        simulate: req.body.simulate
    });

    transaction.status = result.status === 'success' ? 'success' : 'failed';
    if (result.status === 'failed') transaction.note = result.reason;
    await transaction.save();

    const title = result.status === 'success' ? 'Fee Payment Successful' : 'Fee Payment Failed';
    const summary = `Payment of ₹${Number(transaction.amount).toLocaleString('en-IN')} for Sem ${transaction.semester} (${transaction.academicYear}) via ${transaction.paymentMode} ${result.status === 'success' ? 'was successful' : 'could not be completed'}. Reference: ${transaction.referenceId}`;
    await Notification.create({
        title,
        message: summary,
        targetRole: 'student',
        targetUser: req.user._id,
        source: 'finance',
        createdBy: req.user._id
    });

    if (result.status === 'success') {
        await recomputeFeeFromTransactions(fee);
        await fee.save();
        await refreshStoredStatus(fee);
        // A successful online payment receives its receipt immediately.
        transaction.receiptNumber = await generateReceiptNumber();
        transaction.receiptIssuedAt = new Date();
        await transaction.save();
    }

    res.json({
        message: result.status === 'success' ? 'Payment successful' : 'Payment failed',
        gateway: result,
        status: transaction.status,
        receiptNumber: transaction.receiptNumber || null,
        fee: {
            _id: fee._id,
            totalFees: fee.totalFees,
            paidAmount: fee.paidAmount,
            dueAmount: Math.max(0, (fee.totalFees || 0) - (fee.paidAmount || 0)),
            status: computeFeeStatus(fee),
            waived: fee.waived
        },
        transaction
    });
};

const generateReceiptNumber = async () => {
    const year = new Date().getFullYear();
    for (let attempt = 0; attempt < 100; attempt += 1) {
        const count = await FeeTransaction.countDocuments({
            receiptNumber: { $ne: null },
            createdAt: {
                $gte: new Date(`${year}-01-01`),
                $lt: new Date(`${year + 1}-01-01`)
            }
        });
        const seq = count + 1 + attempt;
        const candidate = `RCP-${year}-${String(seq).padStart(5, '0')}`;
        const exists = await FeeTransaction.findOne({ receiptNumber: candidate });
        if (!exists) return candidate;
    }
    throw new Error('Unable to allocate a unique receipt number');
};

// @desc   Generate a receipt for a successful payment (reprint returns existing)
const generateReceipt = async (req, res) => {
    const { transactionId } = req.body;
    if (!transactionId) badRequest(res, 'Transaction id is required');

    const transaction = await FeeTransaction.findById(transactionId).populate('student', 'name enrollmentNo department course').populate('recordedBy', 'name staffId position');
    if (!transaction) notFound(res, 'Transaction not found');

    if (transaction.status !== 'success') {
        badRequest(res, 'Receipts can only be generated for successful payments (this transaction is ' + transaction.status + ')');
    }

    if (transaction.receiptNumber) {
        res.json({
            reprint: true,
            message: 'Receipt already issued. Reprinting existing receipt.',
            receipt: buildReceipt(transaction)
        });
        return;
    }

    transaction.receiptNumber = await generateReceiptNumber();
    transaction.receiptIssuedAt = new Date();
    await transaction.save();

    res.status(201).json({ reprint: false, message: 'Receipt generated', receipt: buildReceipt(transaction) });
};

const buildReceipt = (t) => ({
    receiptNumber: t.receiptNumber,
    transactionId: t._id,
    student: {
        name: t.student?.name || '',
        enrollmentNo: t.student?.enrollmentNo || '',
        department: t.student?.department || '',
        course: t.student?.course || ''
    },
    academicYear: t.academicYear,
    semester: t.semester,
    amount: t.amount,
    referenceId: t.referenceId,
    paymentMode: t.paymentMode,
    paymentDate: t.paymentDate,
    status: t.status,
    paymentStatus: t.status === 'success' ? 'Successful' : t.status,
    receivedBy: t.recordedBy && t.recordedBy.name
        ? { _id: t.recordedBy._id, name: t.recordedBy.name, staffId: t.recordedBy.staffId, position: t.recordedBy.position }
        : (t.recordedBy || undefined),
    receiptIssuedAt: t.receiptIssuedAt || t.createdAt
});

const listReceipts = async (req, res) => {
    const { search, academicYear, semester } = req.query;
    const filter = { receiptNumber: { $ne: null } };
    if (academicYear) filter.academicYear = academicYear;
    if (semester) filter.semester = Number(semester);
    let txns = await FeeTransaction.find(filter)
        .populate('student', 'name enrollmentNo department course division')
        .populate('recordedBy', 'name staffId position')
        .sort({ receiptIssuedAt: -1 });
    if (search) {
        const rx = new RegExp(search, 'i');
        txns = txns.filter(t =>
            (t.student && (rx.test(t.student.name) || rx.test(t.student.enrollmentNo) || rx.test(t.student.email || ''))) ||
            (t.receiptNumber && rx.test(t.receiptNumber))
        );
    }
    res.json(txns.map(t => buildReceipt(t)));
};

const getReceipt = async (req, res) => {
    const transaction = await FeeTransaction.findById(req.params.id).populate('student', 'name enrollmentNo department course division email').populate('recordedBy', 'name staffId position');
    if (!transaction) notFound(res, 'Transaction not found');
    if (!transaction.receiptNumber) badRequest(res, 'No receipt has been generated for this transaction yet');
    res.json({ receipt: buildReceipt(transaction) });
};

// @desc   Filterable transaction history (Fee Tracking + reports source)
const listTransactions = async (req, res) => {
    const { search, academicYear, semester, department, course, status, channel, paymentMode, from, to } = req.query;
    const match = {};
    if (academicYear) match.academicYear = academicYear;
    if (semester) match.semester = Number(semester);
    if (status) match.status = status;
    if (channel) match.channel = channel;
    if (paymentMode) match.paymentMode = paymentMode;
    if (from || to) {
        match.paymentDate = {};
        if (from) match.paymentDate.$gte = new Date(from);
        if (to) match.paymentDate.$lte = new Date(to);
    }

    const pipeline = [
        { $match: match },
        { $lookup: { from: 'users', localField: 'student', foreignField: '_id', as: 'student' } },
        { $unwind: { path: '$student', preserveNullAndEmptyArrays: false } }
    ];
    if (department) pipeline.push({ $match: { 'student.department': department } });
    if (course) pipeline.push({ $match: { 'student.course': course } });
    if (search) {
        pipeline.push({ $match: {
            $or: [
                { 'student.name': new RegExp(search, 'i') },
                { 'student.enrollmentNo': new RegExp(search, 'i') }
            ]
        } });
    }
    pipeline.push({ $sort: { paymentDate: -1 } });

    const txns = await FeeTransaction.aggregate(pipeline);
    res.json(txns.map(t => ({
        _id: t._id,
        student: {
            _id: t.student._id,
            name: t.student.name,
            enrollmentNo: t.student.enrollmentNo,
            department: t.student.department,
            course: t.student.course
        },
        academicYear: t.academicYear,
        semester: t.semester,
        amount: t.amount,
        referenceId: t.referenceId,
        paymentMode: t.paymentMode,
        channel: t.channel,
        paymentDate: t.paymentDate,
        status: t.status,
        note: t.note,
        receiptNumber: t.receiptNumber
    })));
};

// @desc   Aggregate fee statistics + report breakdowns (never hardcoded)
const getStatistics = async (req, res) => {
    const { academicYear, semester, department, course, division, from, to } = req.query;

    const allFees = await StudentFee.find({}).lean();
    for (const fee of allFees) {
        const effective = computeFeeStatus(fee);
        if (fee.status !== effective) {
            await StudentFee.updateOne({ _id: fee._id }, { $set: { status: effective } });
            fee.status = effective;
        }
    }

    const inScope = allFees.filter(fee => {
        if (academicYear && fee.academicYear !== academicYear) return false;
        if (semester && Number(fee.semester) !== Number(semester)) return false;
        if (department && fee.department !== department) return false;
        if (course && fee.course !== course) return false;
        if (division && fee.division !== division) return false;
        return true;
    });

    const inScopeFeeIds = new Set(inScope.map(f => String(f._id)));
    const inScopeStudentIds = new Set(inScope.map(f => String(f.student)));

    const inTxnScope = (await FeeTransaction.find({ status: 'success' }).lean())
        .filter(t => {
            if (academicYear && t.academicYear !== academicYear) return false;
            if (semester && Number(t.semester) !== Number(semester)) return false;
            if (t.studentFee) {
                return inScopeFeeIds.has(String(t.studentFee));
            }
            return inScopeStudentIds.has(String(t.student));
        });

    let totalBilled = 0;
    let totalPendingSum = 0;
    let totalOverdue = 0;
    let paidStudents = 0;
    let partiallyPaidStudents = 0;
    let pendingStudents = 0;
    let overdueStudents = 0;

    const byDepartment = {};
    const byCourse = {};
    const bySemester = {};
    const byFeeType = {};

    const txnByStudent = {};
    for (const t of inTxnScope) {
        const sid = String(t.student);
        txnByStudent[sid] = (txnByStudent[sid] || 0) + (t.amount || 0);
    }

    for (const fee of inScope) {
        const due = Math.max(0, (fee.totalFees || 0) - (fee.paidAmount || 0));
        const collected = fee.paidAmount || 0;
        totalBilled += fee.totalFees || 0;
        if (fee.status === 'Overdue') {
            totalOverdue += due;
            overdueStudents += 1;
        }
        if (fee.status === 'Paid') {
            paidStudents += 1;
        } else if (fee.status === 'Partially Paid') {
            partiallyPaidStudents += 1;
        } else if (fee.status === 'Pending') {
            pendingStudents += 1;
        }
        if (fee.status === 'Pending' || fee.status === 'Partially Paid' || fee.status === 'Overdue') {
            totalPendingSum += due;
        }

        const push = (bucket, key) => {
            if (!key) return;
            if (!bucket[key]) bucket[key] = { billed: 0, collected: 0, pending: 0, overdue: 0 };
            bucket[key].billed += fee.totalFees || 0;
            bucket[key].collected += collected;
            bucket[key].pending += due;
            if (fee.status === 'Overdue') bucket[key].overdue += due;
        };
        push(byDepartment, fee.department);
        push(byCourse, fee.course);
        push(bySemester, fee.semester ? `Sem ${fee.semester}` : null);

        for (const c of fee.components || []) {
            if (!byFeeType[c.name]) byFeeType[c.name] = { billed: 0 };
            byFeeType[c.name].billed += c.amount || 0;
        }
    }

    const totalCollected = inScope.reduce((sum, f) => sum + (Number(f.paidAmount) || 0), 0);

    let collectedInRange = totalCollected;
    if (from || to) {
        collectedInRange = inTxnScope.reduce((sum, t) => {
            const pd = new Date(t.paymentDate).getTime();
            if (from && pd < new Date(from).getTime()) return sum;
            if (to && pd > new Date(to).getTime()) return sum;
            return sum + (t.amount || 0);
        }, 0);
    }

    const summary = {
        totalBilled,
        totalCollected,
        totalPending: totalPendingSum,
        totalOverdue,
        collectionPercentage: totalBilled > 0 ? Number(((totalCollected / totalBilled) * 100).toFixed(2)) : 0,
        paidStudents,
        partiallyPaidStudents,
        pendingStudents,
        partialPendingStudents: partiallyPaidStudents + pendingStudents,
        overdueStudents
    };

    res.json({
        summary,
        byDepartment,
        byCourse,
        bySemester,
        byFeeType,
        dateRange: { from: from || null, to: to || null, collectedInRange }
    });
};

// @desc   Finance Officer sends fee alerts → shared Notification delivery
const sendFeeAlerts = async (req, res) => {
    const { title, message, audience, studentIds, academicYear, semester, department } = req.body;
    if (!['specific', 'pending', 'overdue'].includes(audience)) {
        badRequest(res, 'Audience must be specific, pending or overdue');
    }

    let recipients = [];
    if (audience === 'specific') {
        if (!Array.isArray(studentIds) || studentIds.length === 0) {
            badRequest(res, 'Select at least one student for a specific fee alert');
        }
        const users = await User.find({ _id: { $in: studentIds }, role: 'student' }).select('_id name');
        recipients = users;
    } else {
        const statusFilter = audience === 'overdue' ? 'Overdue' : { $in: ['Pending', 'Partially Paid'] };
        const feeFilter = { status: statusFilter };
        if (academicYear) feeFilter.academicYear = academicYear;
        if (semester) feeFilter.semester = Number(semester);
        if (department) feeFilter.department = department;
        const fees = await StudentFee.find(feeFilter).lean();
        const studentIdSet = [...new Set(fees.map(f => String(f.student)))];
        recipients = await User.find({ _id: { $in: studentIdSet }, role: 'student' }).select('_id name');
    }

    if (recipients.length === 0) {
        badRequest(res, 'No students match the selected alert audience');
    }

    // Duplicate-prevention: identical alert to the same audience within 5 minutes
    const alertTitle = title || 'Fee Payment Reminder';
    const recentDuplicate = await FeeAlert.findOne({
        title: alertTitle,
        audience,
        ...(academicYear ? { academicYear } : {}),
        ...(semester ? { semester: Number(semester) } : {}),
        ...(department ? { department } : {}),
        recipientCount: recipients.length,
        createdAt: { $gte: new Date(Date.now() - 5 * 60 * 1000) }
    });
    if (recentDuplicate) {
        badRequest(res, 'An identical fee alert was already sent to the same audience within the last 5 minutes. Wait before resending.');
    }

    const notifications = [];
    for (const student of recipients) {
        const fee = await getFeeByStudent(student._id, academicYear || undefined, semester ? Number(semester) : undefined);
        const dueAmt = fee ? Math.max(0, (fee.totalFees || 0) - (fee.paidAmount || 0)) : null;
        const dueDate = fee?.dueDate ? new Date(fee.dueDate).toLocaleDateString('en-IN') : 'the due date';
        const personalized = message && message.trim()
            ? message
            : `Your Semester ${fee?.semester || '?'} fee payment of ₹${dueAmt != null ? dueAmt.toLocaleString('en-IN') : '…'} is pending. Please complete payment before ${dueDate}.`;
        notifications.push({
            title: alertTitle,
            message: personalized,
            targetRole: 'student',
            targetUser: student._id,
            createdBy: req.user._id
        });
    }

    await Notification.insertMany(notifications);

    const alert = await FeeAlert.create({
        title: alertTitle,
        message: message || 'Fee payment reminder',
        audience,
        academicYear: academicYear || undefined,
        semester: semester !== undefined && semester !== null && semester !== '' ? Number(semester) : undefined,
        department: department || undefined,
        recipientStudents: recipients.map(r => r._id),
        recipientCount: recipients.length,
        createdBy: req.user._id
    });

    res.status(201).json({
        message: `Fee alert sent to ${recipients.length} student(s)`,
        sent: recipients.length,
        recipients: recipients.map(r => ({ _id: r._id, name: r.name })),
        alert
    });
};

const listFeeAlerts = async (req, res) => {
    // Exclude diagnostic probes / regression test alerts from production alert history
    const alerts = await FeeAlert.find({
        title: { $not: /^Guard Probe/i }
    })
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 });
    res.json(alerts);
};

// @desc   Student's own fee account(s) — same database the Finance Officer uses
const getMyFees = async (req, res) => {
    // Auto-provision the account for the student's current session whenever the
    // configured fee structure covers it (Part B: next-semester billing).
    await ensureCurrentSessionFee(req.user);
    const fees = await StudentFee.find({ student: req.user._id }).sort({ academicYear: -1, semester: -1 });
    const results = [];
    for (const fee of fees) {
        await refreshStoredStatus(fee);
        const transactions = await FeeTransaction.find({ studentFee: fee._id }).sort({ paymentDate: -1 }).lean();
        results.push({
            _id: fee._id,
            academicYear: fee.academicYear,
            semester: fee.semester,
            department: fee.department,
            course: fee.course,
            program: fee.program || req.user.programs || 'UG',
            specialization: fee.specialization || req.user.studentSpecialization || 'Core',
            division: fee.division,
            components: fee.components,
            totalFees: fee.totalFees,
            paidAmount: fee.paidAmount,
            dueAmount: Math.max(0, (fee.totalFees || 0) - (fee.paidAmount || 0)),
            dueDate: fee.dueDate,
            status: computeFeeStatus(fee),
            waived: fee.waived,
            transactions: transactions.map(t => ({
                _id: t._id,
                amount: t.amount,
                referenceId: t.referenceId,
                paymentMode: t.paymentMode,
                paymentDate: t.paymentDate,
                status: t.status,
                channel: t.channel,
                note: t.note,
                receiptNumber: t.receiptNumber
            }))
        });
    }
    res.json(results);
};

const getOptions = async (req, res) => {
    try {
        const [programsDb, coursesDb, deptsDb, specsDb, yearsDb] = await Promise.all([
            Program.find({ isActive: true }).sort({ name: 1 }).lean(),
            Course.find({ isActive: true }).sort({ name: 1 }).lean(),
            Department.find({ isActive: true }).sort({ name: 1 }).lean(),
            Specialization.find({ isActive: true }).sort({ name: 1 }).lean(),
            AcademicYear.find({ isActive: true }).sort({ label: -1 }).lean()
        ]);

        const hierarchy = programsDb.map(p => {
            const pCourses = coursesDb.filter(c => c.program === p.name);
            return {
                name: p.name,
                code: p.code,
                courses: pCourses.map(c => {
                    let cDepts = deptsDb.filter(d => d.courses && d.courses.includes(c.name));
                    if (cDepts.length === 0) cDepts = deptsDb;
                    return {
                        name: c.name,
                        code: c.code,
                        durationYears: c.durationYears || 4,
                        totalSemesters: c.totalSemesters || 8,
                        departments: cDepts.map(d => {
                            const dSpecs = specsDb.filter(s => s.department === d.name);
                            const specNames = dSpecs.map(s => s.name);
                            if (!specNames.includes('Core')) {
                                specNames.unshift('Core');
                            }
                            return {
                                name: d.name,
                                code: d.code,
                                shortForm: d.shortForm,
                                specializations: specNames
                            };
                        })
                    };
                })
            };
        });

        const academicYears = yearsDb.map(y => y.label);
        if (!academicYears.includes('2026-2027')) academicYears.unshift('2026-2027');
        if (!academicYears.includes('2027-2028')) academicYears.push('2027-2028');

        const programs = [...new Set(programsDb.map(p => p.name))];
        const courses = [...new Set(coursesDb.map(c => c.name))];
        const departments = [...new Set(deptsDb.map(d => d.name))];
        const specializations = ['Core', ...new Set(specsDb.map(s => s.name).filter(s => s !== 'Core'))];
        const semesters = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

        res.json({
            academicYears,
            semesters,
            departments,
            courses,
            programs,
            specializations,
            hierarchy,
            statuses: ['Pending', 'Partially Paid', 'Paid', 'Overdue', 'Waived']
        });
    } catch (err) {
        console.error('Error fetching finance options:', err);
        res.status(500).json({ message: 'Server error while fetching finance options' });
    }
};

// @desc    Get authoritative hostel fee status for a student from real Finance records
// @route   GET /api/finance/student-hostel-fee/:studentId
// @access  Private (Staff/Admin/Student)
const getHostelFeeStatus = async (req, res) => {
    try {
        const { studentId } = req.params;
        const studentFees = await StudentFee.find({ student: studentId }).sort({ createdAt: -1 });

        if (!studentFees || studentFees.length === 0) {
            return res.json({
                hasAccount: false,
                displayStatus: 'Hostel fee account not generated',
                status: 'Not Generated',
                totalFees: 0,
                paidAmount: 0,
                outstanding: 0,
                dueDate: null
            });
        }

        // Look for any component matching 'Hostel' across recorded sessions
        let hostelComponent = null;
        let parentFee = null;

        for (const fee of studentFees) {
            const comp = (fee.components || []).find(c => /hostel/i.test(c.name));
            if (comp) {
                hostelComponent = comp;
                parentFee = fee;
                break;
            }
        }

        if (!hostelComponent) {
            return res.json({
                hasAccount: false,
                displayStatus: 'Hostel fee account not generated',
                status: 'Not Generated',
                totalFees: 0,
                paidAmount: 0,
                outstanding: 0,
                dueDate: null
            });
        }

        const total = hostelComponent.amount || 0;
        const paid = hostelComponent.paidAmount || 0;
        const outstanding = Math.max(0, total - paid);

        let status = 'Pending';
        if (parentFee.waived) {
            status = 'Waived';
        } else if (paid >= total && total > 0) {
            status = 'Paid';
        } else if (paid > 0 && paid < total) {
            status = 'Partially Paid';
        } else if (parentFee.dueDate && new Date() > new Date(parentFee.dueDate) && outstanding > 0) {
            status = 'Overdue';
        }

        return res.json({
            hasAccount: true,
            displayStatus: status,
            status,
            totalFees: total,
            paidAmount: paid,
            outstanding,
            dueDate: parentFee.dueDate || null,
            academicYear: parentFee.academicYear,
            semester: parentFee.semester
        });
    } catch (err) {
        console.error('Error fetching hostel fee status:', err);
        res.status(500).json({ message: 'Failed to retrieve hostel fee status' });
    }
};

module.exports = {
    getFeeStructures,
    createFeeStructure,
    updateFeeStructure,
    activateFeeStructure,
    deactivateFeeStructure,
    duplicateFeeStructures,
    generateStudentFees,
    listStudentFees,
    getStudentFeeDetail,
    updateStudentFee,
    waiveStudentFee,
    recordPayment,
    initiateOnlinePayment,
    executeOnlinePayment,
    generateReceipt,
    listReceipts,
    getReceipt,
    listTransactions,
    getStatistics,
    sendFeeAlerts,
    listFeeAlerts,
    getMyFees,
    getOptions,
    getHostelFeeStatus
};