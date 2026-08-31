/**
 * Diagnostic: Trace exact subject query for Rahul Nishad
 * Run: node backend/scripts/diagnose_subject_query.js
 */
require('dotenv').config({ path: 'backend/.env' });
const mongoose = require('mongoose');
const User = require('../models/User');
const Subject = require('../models/Subject');
const CourseAllocation = require('../models/CourseAllocation');
const Timetable = require('../models/Timetable');

async function diagnose() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for Subject Diagnostic...\n');

    // 1. Fetch Rahul's actual student record
    const student = await User.findOne({ email: '20261050001@university.edu', role: 'student' })
        .select('name email department course programs semester division studentSpecialization year')
        .lean();

    if (!student) {
        console.error('Student not found!');
        process.exit(1);
    }

    console.log('=== STUDENT PROFILE ===');
    console.log(`Name:           ${student.name}`);
    console.log(`Department:     ${student.department}`);
    console.log(`Course:         ${student.course}`);
    console.log(`Program:        ${student.programs}`);
    console.log(`Semester:       ${student.semester}`);
    console.log(`Year:           ${student.year}`);
    console.log(`Division:       ${student.division}`);
    console.log(`Specialization: ${student.studentSpecialization || 'Core'}`);
    console.log('');

    // 2. OLD BROKEN QUERY (what the tool was doing)
    console.log('=== OLD BROKEN QUERY: Subject.find({ department, semester }) ===');
    const oldSubjects = await Subject.find({
        department: student.department,
        semester: student.semester
    }).lean();
    console.log(`Returns: ${oldSubjects.length} subjects (WRONG — entire master curriculum for dept+semester)`);
    console.log('');

    // 3. AUTHORITATIVE QUERY via CourseAllocation (correct approach)
    console.log('=== AUTHORITATIVE QUERY: CourseAllocation (dept + sem + division + active) ===');
    const allocations = await CourseAllocation.find({
        department: student.department,
        semester: student.semester,
        divisions: student.division,
        isActive: true
    }).populate('faculty', 'name').lean();

    console.log(`Returns: ${allocations.length} allocations`);
    if (allocations.length > 0) {
        allocations.forEach((a, i) => {
            console.log(`  ${i+1}. ${a.subjectName} (${a.subjectCode || 'N/A'}) — ${a.subjectType} — ${a.credits} credits — Faculty: ${a.faculty?.name || 'Not assigned'} — Divisions: [${a.divisions.join(', ')}]`);
        });
    }
    console.log('');

    // 4. Check for duplicates
    const names = allocations.map(a => a.subjectName);
    const uniqueNames = [...new Set(names)];
    if (names.length !== uniqueNames.length) {
        console.log(`⚠️  DUPLICATE SUBJECTS DETECTED: ${names.length} allocations but only ${uniqueNames.length} unique names`);
        const dups = names.filter((name, idx) => names.indexOf(name) !== idx);
        console.log(`   Duplicates: ${[...new Set(dups)].join(', ')}`);
    } else {
        console.log(`✓  No duplicates in CourseAllocation results`);
    }
    console.log('');

    // 5. Query WITHOUT division filter to see cross-division contamination
    console.log('=== QUERY WITHOUT DIVISION FILTER (would show cross-division contamination) ===');
    const withoutDivision = await CourseAllocation.find({
        department: student.department,
        semester: student.semester,
        isActive: true
    }).lean();
    console.log(`Returns: ${withoutDivision.length} allocations (would cause cross-division contamination)`);
    console.log('');

    // 6. Check Subject master for comparison
    console.log('=== SUBJECT MASTER vs COURSE ALLOCATION ===');
    console.log(`Subject master (dept+sem): ${oldSubjects.length} records`);
    console.log(`CourseAllocation (dept+sem+div): ${allocations.length} records`);
    console.log('');

    // 7. Check timetable subjects for this division
    console.log('=== TIMETABLE SUBJECTS FOR DIVISION ===');
    const tt = await Timetable.findOne({
        department: student.department,
        semester: student.semester,
        status: 'published'
    }).lean();

    if (!tt) {
        console.log('No published timetable found');
    } else {
        const divSched = (tt.publishedSchedule || []).find(d => d.division === student.division);
        if (!divSched) {
            console.log(`No schedule found for division ${student.division}`);
        } else {
            const ttSubjects = new Set();
            const ttFaculty = {};
            (divSched.schedule || []).forEach(day => {
                (day.slots || []).forEach(slot => {
                    if (!slot.isEmpty && slot.subject) {
                        ttSubjects.add(slot.subject);
                        if (slot.teachingStaffName) ttFaculty[slot.subject] = slot.teachingStaffName;
                    }
                });
            });
            console.log(`Timetable unique subjects for ${student.division}: ${ttSubjects.size}`);
            [...ttSubjects].forEach(s => console.log(`  - ${s}${ttFaculty[s] ? ` (${ttFaculty[s]})` : ''}`));
        }
    }

    await mongoose.connection.close();
    console.log('\nDiagnostic complete.');
}

diagnose().catch(e => { console.error(e); process.exit(1); });
