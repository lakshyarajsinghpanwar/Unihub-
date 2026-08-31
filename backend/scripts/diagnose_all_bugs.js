/**
 * Diagnostic for all 5 critical failing AI queries
 * Run: node backend/scripts/diagnose_all_bugs.js
 */
require('dotenv').config({ path: 'backend/.env' });
const mongoose = require('mongoose');
const User = require('../models/User');
const ExamSchedule = require('../models/ExamSchedule');
const StudentFee = require('../models/StudentFee');
const FeeTransaction = require('../models/FeeTransaction');
const HostelLeave = require('../models/HostelLeave');
const HostelAllocation = require('../models/HostelAllocation');
const CourseAllocation = require('../models/CourseAllocation');
const Timetable = require('../models/Timetable');

async function diagnose() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for Full Bug Diagnostic...\n');

    const rahul = await User.findOne({ email: '20261050001@university.edu', role: 'student' }).lean();
    if (!rahul) { console.error('Student not found'); process.exit(1); }
    console.log(`Student: ${rahul.name} | Dept: ${rahul.department} | Sem: ${rahul.semester} | Div: ${rahul.division}\n`);

    // ── BUG 1/3: Timetable — slots detail ──────────────────────────────────
    console.log('=== TIMETABLE STRUCTURE ===');
    const tt = await Timetable.findOne({ department: rahul.department, semester: rahul.semester, status: 'published' }).lean();
    if (!tt) { console.log('No published timetable'); }
    else {
        const divSched = (tt.publishedSchedule || []).find(d => d.division === rahul.division);
        if (!divSched) { console.log(`No schedule for div ${rahul.division}`); }
        else {
            divSched.schedule.forEach(day => {
                const nonEmpty = (day.slots || []).filter(s => !s.isEmpty);
                if (nonEmpty.length) {
                    console.log(`\n${day.day}:`);
                    nonEmpty.forEach((s, i) => {
                        console.log(`  Slot${i+1}: subject="${s.subject}" time="${s.time}" faculty="${s.teachingStaffName}" room="${s.roomName}" isLab=${s.isLab} isEmpty=${s.isEmpty}`);
                    });
                }
            });
        }
    }
    console.log('');

    // ── BUG 6-11: Exam data ─────────────────────────────────────────────────
    console.log('=== EXAM SCHEDULE: OLD BROKEN QUERY (dept+sem only) ===');
    const allDeptExams = await ExamSchedule.find({ department: rahul.department, semester: rahul.semester }).lean();
    console.log(`Returns: ${allDeptExams.length} exams (wrong - no division filter, no subject validation)`);
    
    console.log('\n=== EXAM SCHEDULE: CORRECT QUERY (dept+sem+div+status) ===');
    const divExams = await ExamSchedule.find({
        department: rahul.department,
        semester: rahul.semester,
        division: rahul.division,
        status: { $in: ['published', 'approved'] }
    }).sort({ examDate: 1 }).lean();
    console.log(`Returns: ${divExams.length} exams for division ${rahul.division}`);
    divExams.forEach((e, i) => {
        console.log(`  ${i+1}. subject="${e.subject}" type="${e.examType}" date="${e.examDate}" startTime="${e.startTime}" endTime="${e.endTime}" venue="${e.venue}" status="${e.status}"`);
    });
    
    // Get student's enrolled subjects for cross-validation
    const enrolledSubjects = await CourseAllocation.find({
        department: rahul.department, semester: rahul.semester,
        divisions: rahul.division, isActive: true
    }).lean();
    const enrolledNames = new Set(enrolledSubjects.map(s => s.subjectName.toLowerCase()));
    console.log(`\nStudent enrolled subjects: [${[...enrolledNames].join(', ')}]`);
    
    const validExams = divExams.filter(e => enrolledNames.has(e.subject.toLowerCase()));
    console.log(`Exams matching student enrollment: ${validExams.length}`);
    console.log('');

    // ── BUG 12-13: Fee data ─────────────────────────────────────────────────
    console.log('=== FEE DATA ===');
    const fee = await StudentFee.findOne({ student: rahul._id }).lean();
    console.log('StudentFee record fields:');
    if (fee) {
        console.log(`  totalFees: ${fee.totalFees}`);
        console.log(`  totalAmount: ${fee.totalAmount}`);
        console.log(`  paidAmount: ${fee.paidAmount}`);
        console.log(`  dueAmount: ${fee.dueAmount}`);
        console.log(`  pendingAmount: ${fee.pendingAmount}`);
        console.log(`  status: ${fee.status}`);
        console.log(`  academicYear: ${fee.academicYear}`);
        console.log(`  All keys: ${Object.keys(fee).join(', ')}`);
    } else {
        console.log('  No StudentFee record found');
    }
    
    const transactions = await FeeTransaction.find({ student: rahul._id }).sort({ paymentDate: -1 }).lean();
    console.log(`\nFeeTransaction records: ${transactions.length}`);
    transactions.forEach((t, i) => {
        console.log(`  ${i+1}. amount=${t.amount} status=${t.status} paymentDate="${t.paymentDate}" transactionDate="${t.transactionDate}" receiptNumber="${t.receiptNumber}" referenceId="${t.referenceId}"`);
        console.log(`       All keys: ${Object.keys(t).join(', ')}`);
    });
    console.log('');

    // ── BUG 15-17: Hostel Leave ─────────────────────────────────────────────
    console.log('=== HOSTEL LEAVE MODEL FIELDS ===');
    const leaves = await HostelLeave.find({ student: rahul._id }).lean();
    console.log(`HostelLeave records: ${leaves.length}`);
    if (leaves.length > 0) {
        const l = leaves[0];
        console.log(`  Sample leave keys: ${Object.keys(l).join(', ')}`);
        console.log(`  fromDate: ${l.fromDate}, toDate: ${l.toDate}`);
        console.log(`  type: ${l.type}, reason: ${l.reason}, status: ${l.status}`);
    } else {
        console.log('  No leave records found — checking schema field names from HostelLeave model...');
        // Test field names from model: fromDate/toDate, type (not leaveType/startDate/endDate)
        console.log('  HostelLeave model fields: fromDate, toDate, type (Leave/Outpass), reason, hostel, hostelName, floorNumber, roomNumber');
    }
    
    const allocation = await HostelAllocation.findOne({ student: rahul._id, status: { $in: ['Allocated', 'Active'] } }).lean();
    console.log(`\nHostelAllocation: ${allocation ? JSON.stringify({ hostel: allocation.hostel, roomNumber: allocation.roomNumber, bedNumber: allocation.bedNumber, floor: allocation.floor, status: allocation.status }) : 'Not found'}`);
    console.log('');

    await mongoose.connection.close();
    console.log('Diagnostic complete.');
}

diagnose().catch(e => { console.error(e); process.exit(1); });
