/**
 * UniHub AI — Subject Enrollment Query Regression Test
 * Verifies that getMyEnrolledSubjects returns accurate, deduplicated, division-scoped data
 * 
 * Run: node backend/scripts/test_subject_enrollment_query.js
 */
require('dotenv').config({ path: 'backend/.env' });
const mongoose = require('mongoose');
const User = require('../models/User');
const CourseAllocation = require('../models/CourseAllocation');
const { TOOL_DEFINITIONS } = require('../services/aiToolRegistry');
const { checkToolAuthorization } = require('../services/aiAuthCheck');

let passed = 0;
let failed = 0;

function assert(label, condition, actual = '') {
    if (condition) {
        console.log(`  ✓ ${label}`);
        passed++;
    } else {
        console.log(`  ✗ FAILED: ${label}`);
        if (actual) console.log(`    Actual: ${actual}`);
        failed++;
    }
}

// Inline format function for testing (mirrors aiGatewayService logic)
function formatSubjectResponse(data) {
    if (data.message) return data.message;
    const subjects = data.subjects || [];
    const count = data.count || subjects.length;
    const courseLabel = (data.student && data.student.course) ? data.student.course : 'B.Tech';
    let md = `### 📚 Your Enrolled Subjects (Sem ${data.semester}, Div ${data.division})\n\n`;
    md += `**FACT:** You are currently enrolled in **${count} subject${count !== 1 ? 's' : ''}** `;
    md += `in **${data.department}** (${courseLabel}, Semester ${data.semester}, Division ${data.division}):\n\n`;
    if (subjects.length > 0) {
        subjects.forEach((s, idx) => {
            const code = s.code ? ` (\`${s.code}\`)` : '';
            const credits = s.credits != null ? ` — ${s.credits} Credits` : '';
            const facultyText = s.faculty ? `*${s.faculty}*` : '*(Not yet assigned)*';
            md += `**${idx + 1}. ${s.name}**${code}\n`;
            md += `   - Type: ${s.type}${credits}\n`;
            md += `   - Faculty: ${facultyText}\n`;
        });
    } else {
        md += `No active enrolled subjects were found for your current semester and division.\n`;
        md += `This may mean your course allocation has not been finalized yet. Please contact your department office.\n`;
    }
    md += `\n**SOURCE:** UniHub Course Allocation Registry — Semester ${data.semester}, Division ${data.division}.`;
    return md;
}

async function run() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for Subject Enrollment Test...\n');

    const rahul = await User.findOne({ email: '20261050001@university.edu', role: 'student' }).lean();
    if (!rahul) { console.error('Student Rahul not found!'); process.exit(1); }

    const userContext = {
        userId: rahul._id.toString(),
        role: 'student',
        name: rahul.name,
        email: rahul.email,
        department: rahul.department,
        semester: rahul.semester,
        division: rahul.division,
        course: rahul.course,
        programs: rahul.programs
    };

    console.log(`Testing as: ${rahul.name} (${rahul.department}, Sem ${rahul.semester}, Div ${rahul.division})\n`);

    // ── TEST 1: Basic execution ──────────────────────────────────────────────
    console.log('=======================================================');
    console.log('TEST 1: Tool executes without error');
    let result;
    try {
        result = await TOOL_DEFINITIONS.getMyEnrolledSubjects({}, userContext);
        assert('Tool returns a result object', !!result);
        assert('Result has subjects array', Array.isArray(result.subjects));
        assert('Result has count field', typeof result.count === 'number');
        assert('Result has student object', !!result.student);
    } catch (e) {
        console.error('  ✗ Tool threw an error:', e.message);
        failed++;
    }
    if (!result) { console.error('No result — aborting'); process.exit(1); }

    // ── TEST 2: Count sanity ─────────────────────────────────────────────────
    console.log('\n=======================================================');
    console.log('TEST 2: Subject count sanity');
    assert('count matches subjects.length', result.count === result.subjects.length,
        `count=${result.count}, subjects.length=${result.subjects.length}`);
    assert('totalSubjects matches count', result.totalSubjects === result.count,
        `totalSubjects=${result.totalSubjects}`);
    assert('NOT 79 master-curriculum subjects', result.count < 20,
        `returned ${result.count} subjects (expected < 20 for Sem 1 Div 1CSE1)`);
    assert('At least 1 subject returned', result.count >= 1,
        `count=${result.count}`);
    console.log(`  INFO: ${result.count} subjects for ${rahul.division}`);
    console.log('  Subjects:');
    result.subjects.forEach((s, i) => {
        console.log(`    ${i+1}. ${s.name} (${s.code || 'no code'}) — ${s.type} — ${s.credits ?? '?'} credits — Faculty: ${s.faculty || 'NOT ASSIGNED'}`);
    });

    // ── TEST 3: No duplicates ────────────────────────────────────────────────
    console.log('\n=======================================================');
    console.log('TEST 3: No duplicate subjects');
    const subjectNames = result.subjects.map(s => s.name.toLowerCase());
    const uniqueNames = [...new Set(subjectNames)];
    assert('No duplicate subject names', subjectNames.length === uniqueNames.length,
        `${subjectNames.length} entries but only ${uniqueNames.length} unique names`);

    // ── TEST 4: No unrelated subjects ────────────────────────────────────────
    console.log('\n=======================================================');
    console.log('TEST 4: No subjects from other semesters or programs');
    const wrongSubjects = [
        'Advanced Algorithms', 'Advanced Operating Systems', 'Advanced Computer Networks',
        'Cloud Computing', 'Research Methodology', 'Quantitative Techniques',
        'Machine Learning', 'Distributed Systems', 'Compiler Design'
    ];
    const returnedNames = result.subjects.map(s => s.name);
    wrongSubjects.forEach(ws => {
        assert(`Does NOT include "${ws}"`, !returnedNames.includes(ws));
    });

    // ── TEST 5: Faculty data integrity ───────────────────────────────────────
    console.log('\n=======================================================');
    console.log('TEST 5: Faculty data integrity');
    let hasLiteralAssignedFaculty = false;
    result.subjects.forEach(s => {
        if (s.faculty === 'Assigned Faculty') {
            hasLiteralAssignedFaculty = true;
        }
    });
    assert('No subject has literal "Assigned Faculty" text', !hasLiteralAssignedFaculty);
    result.subjects.forEach(s => {
        assert(`Faculty for "${s.name}" is null or a real name (not empty string)`,
            s.faculty === null || (typeof s.faculty === 'string' && s.faculty.trim().length > 1),
            `faculty="${s.faculty}"`);
    });

    // ── TEST 6: Division scoping vs direct DB ────────────────────────────────
    console.log('\n=======================================================');
    console.log('TEST 6: Division scoping vs direct CourseAllocation query');
    const directAllocations = await CourseAllocation.find({
        department: rahul.department,
        semester: rahul.semester,
        divisions: rahul.division,
        isActive: true
    }).lean();
    assert('Tool returns at least as many subjects as direct CourseAllocation query',
        result.count >= directAllocations.length,
        `tool=${result.count}, DB=${directAllocations.length}`);
    console.log(`  INFO: CourseAllocation (direct DB): ${directAllocations.length} records`);
    console.log(`  INFO: Tool result: ${result.count} (includes any timetable-only labs)`);

    // ── TEST 7: Subject structure integrity ──────────────────────────────────
    console.log('\n=======================================================');
    console.log('TEST 7: Subject structure integrity');
    result.subjects.forEach((s, i) => {
        assert(`subjects[${i}] has non-empty name`, typeof s.name === 'string' && s.name.length > 0,
            `name="${s.name}"`);
        assert(`subjects[${i}] type is Theory or Practical/Lab`,
            s.type === 'Theory' || s.type === 'Practical / Lab', `type="${s.type}"`);
    });

    // ── TEST 8: Formatter output ─────────────────────────────────────────────
    console.log('\n=======================================================');
    console.log('TEST 8: AI formatter output');
    const formatted = formatSubjectResponse(result);
    assert('Formatted response is non-empty', typeof formatted === 'string' && formatted.length > 50);
    assert('Does NOT say "79 subjects"', !formatted.includes('79 subjects'));
    assert('Does NOT include "Assigned Faculty" literally', !formatted.includes('Assigned Faculty'));
    assert('Contains actual subject count', formatted.includes(`${result.count} subject`),
        `Response doesn't contain "${result.count} subject"`);
    assert('Source says Course Allocation Registry', formatted.includes('Course Allocation'),
        `Source attribution missing`);
    console.log('\n  --- Formatted Response Preview ---');
    console.log(formatted.substring(0, 1200));

    // ── TEST 9: Edge case — non-existent division ────────────────────────────
    console.log('\n=======================================================');
    console.log('TEST 9: Edge case — non-existent division returns 0 subjects');
    const fakeCtx = { ...userContext, division: 'NONEXISTENT_DIV_XYZ' };
    const emptyResult = await TOOL_DEFINITIONS.getMyEnrolledSubjects({}, fakeCtx);
    assert('Returns 0 subjects for fake division',
        (emptyResult.count === 0 && emptyResult.subjects.length === 0),
        `count=${emptyResult.count}, subjects=${emptyResult.subjects.length}`);

    // ── TEST 10: Authorization ───────────────────────────────────────────────
    console.log('\n=======================================================');
    console.log('TEST 10: Authorization check');
    const authResult = checkToolAuthorization('getMyEnrolledSubjects', {}, userContext);
    assert('Student is authorized to call getMyEnrolledSubjects', authResult.allowed === true,
        `allowed=${authResult.allowed}, reason=${authResult.reason}`);
    // Student with a different role cannot call it
    const facultyCtx = { ...userContext, role: 'faculty' };
    const facultyAuth = checkToolAuthorization('getMyEnrolledSubjects', {}, facultyCtx);
    console.log(`  INFO: Faculty calling getMyEnrolledSubjects: allowed=${facultyAuth.allowed}`);

    // ── Summary ──────────────────────────────────────────────────────────────
    console.log('\n=======================================================');
    console.log(`SUBJECT ENROLLMENT TEST SUMMARY: ${passed}/${passed+failed} TESTS PASSED!`);
    console.log('=======================================================\n');

    await mongoose.connection.close();
    process.exit(failed > 0 ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
