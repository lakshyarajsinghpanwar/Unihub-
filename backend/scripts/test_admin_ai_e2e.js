/**
 * End-to-End Verification of UniHub AI Administrator Core Capabilities
 */
require('dotenv').config();
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const API_BASE = 'http://localhost:5001/api';

async function runTests() {
    console.log('=== STARTING UNIHUB AI ADMINISTRATOR E2E VERIFICATION ===\n');

    await mongoose.connect(process.env.MONGO_URI);
    const User = require('../models/User');
    const DocumentRequirement = require('../models/DocumentRequirement');
    const Subject = require('../models/Subject');
    const AcademicEvent = require('../models/AcademicEvent');

    const admin = await User.findOne({ role: 'admin' });
    if (!admin) throw new Error('Admin not found');
    const token = jwt.sign({ id: admin._id }, process.env.JWT_SECRET || 'secret', { expiresIn: '1d' });
    console.log(`[AUTH] Authenticated as Admin: ${admin.name} (${admin.email})\n`);

    const chat = async (message, pendingAction = null) => {
        const res = await fetch(`${API_BASE}/ai/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ message, pendingAction })
        });
        if (!res.ok) {
            const err = await res.text();
            throw new Error(`Chat API HTTP ${res.status}: ${err}`);
        }
        return await res.json();
    };

    const executeAction = async (actionType, summary) => {
        const res = await fetch(`${API_BASE}/ai/execute-action`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ actionType, params: summary })
        });
        if (!res.ok) {
            const err = await res.text();
            throw new Error(`Execute API HTTP ${res.status}: ${err}`);
        }
        return await res.json();
    };

    let passed = 0;
    let failed = 0;

    const assert = (condition, testName, detail = '') => {
        if (condition) {
            console.log(`✅ [PASS] ${testName}`);
            if (detail) console.log(`   ${detail}`);
            passed++;
        } else {
            console.error(`❌ [FAIL] ${testName}`);
            if (detail) console.error(`   ${detail}`);
            failed++;
        }
    };

    // TEST 1: Security Officer lookup
    console.log('\n--- TEST 1: Security Officer Lookup ---');
    const res1 = await chat('List all Security Officers');
    assert(
        res1.message && res1.message.includes('Security Officer') && res1.message.includes('Vikram Singh'),
        'List all Security Officers returns real Security Officer records',
        `Response snippet: ${res1.message.slice(0, 180).replace(/\n/g, ' ')}...`
    );

    // TEST 2: CSE Teaching Staff lookup
    console.log('\n--- TEST 2: CSE Teaching Staff Lookup ---');
    const res2 = await chat('Show Teaching Staff of CSE');
    assert(
        res2.message && res2.message.includes('Teaching Staff: Computer Science & Engineering') && (res2.message.includes('Jay Shah') || res2.message.includes('LakshyaRaj')),
        'Show Teaching Staff of CSE returns real faculty members',
        `Response snippet: ${res2.message.slice(0, 180).replace(/\n/g, ' ')}...`
    );

    // TEST 3: Pending document verification status
    console.log('\n--- TEST 3: Pending Document Verification Status ---');
    const res3 = await chat('How many pending document verifications?');
    assert(
        res3.message && res3.message.includes('Document Verification') && res3.message.includes('Awaiting Review'),
        'Pending document verifications query returns real counts',
        `Response snippet: ${res3.message.slice(0, 180).replace(/\n/g, ' ')}...`
    );

    // TEST 4: Document requirement creation (Multi-Turn Step-by-Step)
    console.log('\n--- TEST 4: Document Requirement Creation (Step-by-step & Execution) ---');
    // Step 4a: Ask without fields
    const res4a = await chat('Add a document requirement');
    assert(
        res4a.pendingAction && res4a.pendingAction.tool === 'prepareAdminDocumentRequirement' && res4a.pendingAction.readyToExecute === false,
        'Step 1: Identifies operation and asks for required fields',
        `Response prompt: ${res4a.message.slice(0, 140).replace(/\n/g, ' ')}...`
    );

    // Step 4b: Provide fields
    const uniqueDocCode = `e2e_cert_${Date.now()}`;
    const res4b = await chat(`Name: E2E Test Certificate, Code: ${uniqueDocCode}, Role: student, Verifier: Registrar, Window: 10 days, Mandatory: Yes`, res4a.pendingAction);
    assert(
        res4b.preparedAction && res4b.preparedAction.actionType === 'CREATE_DOCUMENT_REQUIREMENT' && res4b.preparedAction.isComplete === true,
        'Step 2: Collects fields and shows confirmation card',
        `Confirmation: ${res4b.preparedAction?.confirmationMessage}`
    );

    // Step 4c: Execute confirmed action
    const res4c = await executeAction(res4b.preparedAction.actionType, res4b.preparedAction.summary);
    assert(
        res4c.success === true && res4c.documentRequirement && res4c.documentRequirement.code === uniqueDocCode,
        'Step 3: Confirmed action creates real document requirement in DB',
        `Created Doc Req: ${res4c.documentRequirement?.name} (${res4c.documentRequirement?.code})`
    );

    // Clean up created test document requirement
    await DocumentRequirement.deleteOne({ code: uniqueDocCode });

    // TEST 5: CSE Timetable query
    console.log('\n--- TEST 5: CSE Timetable Query ---');
    const res5 = await chat('Show the CSE timetable');
    assert(
        res5.message && res5.message.includes('Timetable: Computer Science & Engineering') && res5.message.includes('Published & Active'),
        'Show the CSE timetable returns actual published timetable with slots',
        `Response snippet: ${res5.message.slice(0, 200).replace(/\n/g, ' ')}...`
    );

    // TEST 6: Academic Calendar Event Creation (Step-by-step & Confirmation)
    console.log('\n--- TEST 6: Academic Calendar Event Creation ---');
    const res6a = await chat('Create an academic calendar event');
    assert(
        res6a.pendingAction && res6a.pendingAction.tool === 'prepareAdminCalendarEvent' && !res6a.pendingAction.readyToExecute,
        'Step 1: Identifies event creation and requests missing event title & date',
        `Prompt: ${res6a.message.slice(0, 140).replace(/\n/g, ' ')}...`
    );

    const testEventTitle = `Annual Tech Symposium ${Date.now()}`;
    const res6b = await chat(`${testEventTitle} on 25 October 2026`, res6a.pendingAction);
    assert(
        res6b.preparedAction && res6b.preparedAction.actionType === 'CREATE_CALENDAR_EVENT' && res6b.preparedAction.summary.title === testEventTitle,
        'Step 2: Validates input and presents confirmation card',
        `Confirmation: ${res6b.preparedAction?.confirmationMessage}`
    );

    const res6c = await executeAction(res6b.preparedAction.actionType, res6b.preparedAction.summary);
    assert(
        res6c.success === true && res6c.event && res6c.event.title === testEventTitle,
        'Step 3: Confirmed action creates real AcademicEvent in DB',
        `Created Event: ${res6c.event?.title} on ${res6c.event?.startDate}`
    );

    // Clean up test event
    await AcademicEvent.deleteOne({ title: testEventTitle });

    // TEST 7: Subject Creation & Query
    console.log('\n--- TEST 7: Subject Master Creation & Query ---');
    const res7a = await chat('Create a new subject');
    assert(
        res7a.pendingAction && res7a.pendingAction.tool === 'prepareAdminSubject' && !res7a.pendingAction.readyToExecute,
        'Step 1: Identifies subject creation and requests required Subject Master fields',
        `Prompt: ${res7a.message.slice(0, 140).replace(/\n/g, ' ')}...`
    );

    const uniqueSubCode = `E2E${Math.floor(100 + Math.random() * 900)}`;
    const res7b = await chat(`Subject Name: Advanced Machine Learning Systems, Code: ${uniqueSubCode}, Program: UG, Course: B.Tech, Department: Computer Science & Engineering, Year: 3, Semester: 5, Credits: 4, Type: Theory`, res7a.pendingAction);
    assert(
        res7b.preparedAction && res7b.preparedAction.actionType === 'CREATE_SUBJECT' && res7b.preparedAction.summary.subjectCode === uniqueSubCode,
        'Step 2: Validates subject fields and presents confirmation card',
        `Confirmation: ${res7b.preparedAction?.confirmationMessage}`
    );

    const res7c = await executeAction(res7b.preparedAction.actionType, res7b.preparedAction.summary);
    assert(
        res7c.success === true && res7c.subject && res7c.subject.subjectCode === uniqueSubCode,
        'Step 3: Confirmed action creates real Subject in DB',
        `Created Subject: ${res7c.subject?.subjectName} (${res7c.subject?.subjectCode})`
    );

    // Clean up test subject
    await Subject.deleteOne({ subjectCode: uniqueSubCode });

    // Query subjects
    const res7d = await chat('Show subjects of CSE');
    assert(
        res7d.message && res7d.message.includes('Subject Master Registry') && res7d.message.includes('registered subjects'),
        'Subject Master query returns real subject records',
        `Response snippet: ${res7d.message.slice(0, 160).replace(/\n/g, ' ')}...`
    );

    // TEST 8: Campus Route / Distance Query
    console.log('\n--- TEST 8: Campus Route & Distance Query ---');
    const res8a = await chat('Give me the route from L Block to D Block');
    assert(
        res8a.message && res8a.message.includes('834') && res8a.message.includes('3 min'),
        'Route query calculates real walking distance (834m) and time (3 min) from L Block to D Block',
        `Response snippet: ${res8a.message.slice(0, 180).replace(/\n/g, ' ')}...`
    );

    const res8b = await chat('What is the distance between L and D Block?');
    assert(
        res8b.message && res8b.message.includes('834'),
        'Distance query calculates real distance between L and D Block',
        `Response snippet: ${res8b.message.slice(0, 180).replace(/\n/g, ' ')}...`
    );

    // TEST 9: Campus Building / Floor Query
    console.log('\n--- TEST 9: Campus Building / Floor Query ---');
    const res9 = await chat('How many floors does A Block have?');
    assert(
        res9.message && res9.message.includes('A - Block') && res9.message.includes('3'),
        'Campus Facilities query retrieves real number of floors (3) for A Block',
        `Response snippet: ${res9.message.slice(0, 180).replace(/\n/g, ' ')}...`
    );

    console.log('\n============================================================');
    console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
    console.log('============================================================\n');

    await mongoose.disconnect();
    process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(err => {
    console.error('Fatal test runner error:', err);
    process.exit(1);
});
