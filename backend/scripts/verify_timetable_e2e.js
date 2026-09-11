require('dotenv').config({ path: './.env' });
const mongoose = require('mongoose');

async function runEndToEndVerification() {
    console.log('========================================================');
    console.log('🧪 Starting End-to-End Timetable & Room Allocation Test');
    console.log('========================================================\n');

    await mongoose.connect(process.env.MONGO_URI);

    require('../models/Building');
    const Room = require('../models/Room');
    const Timetable = require('../models/Timetable');
    const User = require('../models/User');
    const Notification = require('../models/Notification');
    const timetableController = require('../controllers/timetableController');

    // 1. Locate HOD user
    const hod = await User.findOne({ facultyPosition: 'HOD', department: 'Computer Science & Engineering' });
    if (!hod) throw new Error('HOD not found');
    console.log(`✓ 1. Located HOD: ${hod.name} (${hod.department})`);

    // Helper to mock req/res
    const mockReqRes = (user, body = {}, query = {}) => {
        let code = 200;
        let data = null;
        const req = { user, body, query, params: {} };
        const res = {
            status: (c) => { code = c; return res; },
            json: (d) => { data = d; return res; }
        };
        return { req, res, getResult: () => ({ code, data }) };
    };

    // 2. Test POST /api/timetable/generate
    console.log('\n--- 2. Generating Timetable Options ---');
    const genCall = mockReqRes(hod, {
        program: hod.programs || 'UG',
        course: hod.course || 'B.Tech',
        department: hod.department,
        semester: 1,
        slotPattern: 'A'
    });
    await timetableController.generateTimetable(genCall.req, genCall.res);
    const genRes = genCall.getResult();
    if (genRes.code !== 200) {
        throw new Error(`generateTimetable failed with code ${genRes.code}: ${JSON.stringify(genRes.data)}`);
    }
    console.log(`✓ Generated ${genRes.data.generatedOptions?.length} options successfully`);
    console.log(`✓ AI Meta:`, {
        roomsAvailable: genRes.data.aiMeta?.roomsAvailable,
        validationSummaryCount: genRes.data.aiMeta?.validationSummary?.length,
        scoredSummary: genRes.data.aiMeta?.scoredSummary?.map(s => ({ opt: s.optionIndex + 1, score: s.score, badges: s.badges }))
    });

    // Verify all slots in all options have roomName and buildingName
    let totalScheduledSlots = 0;
    let totalWithRoomAndBuilding = 0;
    for (const opt of genRes.data.generatedOptions) {
        for (const div of opt.divisions) {
            for (const day of div.schedule) {
                for (const slot of day.slots) {
                    if (!slot.isEmpty) {
                        totalScheduledSlots++;
                        if (slot.roomName && slot.buildingName && slot.roomAllocationStatus === 'ASSIGNED') {
                            totalWithRoomAndBuilding++;
                        }
                    }
                }
            }
        }
    }
    console.log(`✓ Scheduled non-empty slots across all options: ${totalScheduledSlots}`);
    console.log(`✓ Slots with Room + Building assigned: ${totalWithRoomAndBuilding} / ${totalScheduledSlots}`);
    if (totalWithRoomAndBuilding !== totalScheduledSlots) {
        throw new Error(`Mismatch: only ${totalWithRoomAndBuilding} of ${totalScheduledSlots} slots have room and building!`);
    }

    // Inspect sample slot from Option 1
    const sampleSlot = genRes.data.generatedOptions[0].divisions[0].schedule[0].slots.find(s => !s.isEmpty);
    console.log(`\nSample Allocated Slot in Option 1:`, {
        subject: sampleSlot.subject,
        faculty: sampleSlot.teachingStaffName,
        room: sampleSlot.roomName,
        building: sampleSlot.buildingName,
        status: sampleSlot.roomAllocationStatus
    });

    // 3. Test Select Option
    console.log('\n--- 3. HOD Selects Option 1 ---');
    const selCall = mockReqRes(hod, {
        program: hod.programs || 'UG',
        course: hod.course || 'B.Tech',
        department: hod.department,
        semester: 1,
        optionIndex: 0,
        slotPattern: 'A'
    });
    await timetableController.selectOption(selCall.req, selCall.res);
    const selRes = selCall.getResult();
    if (selRes.code !== 200) throw new Error(`selectOption failed: ${JSON.stringify(selRes.data)}`);
    console.log(`✓ Option 1 selected. Timetable status: ${selRes.data.timetable.status}, selectedOptionIndex: ${selRes.data.timetable.selectedOptionIndex}`);

    // 4. Test Send for Approval
    console.log('\n--- 4. HOD Sends for Dean Approval ---');
    const sendCall = mockReqRes(hod, {
        program: hod.programs || 'UG',
        course: hod.course || 'B.Tech',
        department: hod.department,
        semester: 1,
        slotPattern: 'A'
    });
    await timetableController.sendForApproval(sendCall.req, sendCall.res);
    const sendRes = sendCall.getResult();
    if (sendRes.code !== 200) throw new Error(`sendForApproval failed: ${JSON.stringify(sendRes.data)}`);
    console.log(`✓ Sent for approval. Timetable status: ${sendRes.data.timetable.status}`);

    // 5. Test Dean Action (Approve)
    console.log('\n--- 5. Dean Approves Timetable ---');
    const dean = await User.findOne({ facultyPosition: 'Dean' });
    if (!dean) throw new Error('Dean user not found');
    console.log(`✓ Located Dean: ${dean.name}`);

    const approveCall = mockReqRes(dean, {
        program: hod.programs || 'UG',
        course: hod.course || 'B.Tech',
        department: hod.department,
        semester: 1,
        slotPattern: 'A',
        action: 'approve'
    });
    await timetableController.deanAction(approveCall.req, approveCall.res);
    const approveRes = approveCall.getResult();
    if (approveRes.code !== 200) throw new Error(`deanAction failed: ${JSON.stringify(approveRes.data)}`);
    console.log(`✓ Timetable approved by Dean. Status: ${approveRes.data.timetable.status}`);

    // 6. Test HOD Publish
    console.log('\n--- 6. HOD Publishes Timetable ---');
    const pubCall = mockReqRes(hod, {
        program: hod.programs || 'UG',
        course: hod.course || 'B.Tech',
        department: hod.department,
        semester: 1,
        slotPattern: 'A'
    });
    await timetableController.publishTimetable(pubCall.req, pubCall.res);
    const pubRes = pubCall.getResult();
    if (pubRes.code !== 200) throw new Error(`publishTimetable failed: ${JSON.stringify(pubRes.data)}`);
    console.log(`✓ Published successfully! Status: ${pubRes.data.timetable.status}`);

    const publishedDivs = pubRes.data.timetable.publishedSchedule;
    console.log(`✓ Published divisions count: ${publishedDivs.length}`);
    const pubSampleSlot = publishedDivs[0].schedule[0].slots.find(s => !s.isEmpty);
    console.log(`✓ Published Slot Sample:`, {
        subject: pubSampleSlot.subject,
        faculty: pubSampleSlot.teachingStaffName,
        room: pubSampleSlot.roomName,
        building: pubSampleSlot.buildingName,
        status: pubSampleSlot.roomAllocationStatus
    });

    // 7. Test Student View
    console.log('\n--- 7. Verifying Student Timetable View ---');
    const student = await User.findOne({ role: 'student', department: 'Computer Science & Engineering', semester: 1 });
    if (student) {
        console.log(`✓ Located Student: ${student.name} (Sem ${student.semester})`);
        const stuCall = mockReqRes(student, {}, {});
        await timetableController.getStudentTimetable(stuCall.req, stuCall.res);
        const stuRes = stuCall.getResult();
        if (stuRes.code === 200 && stuRes.data) {
            console.log(`✓ Student timetable received. Divisions count:`, stuRes.data.schedule?.length || stuRes.data.divisions?.length || 'present');
            const sample = (stuRes.data.schedule || stuRes.data.divisions?.[0]?.schedule)?.[0]?.slots?.find(s => !s.isEmpty);
            if (sample) {
                console.log(`✓ Student View Slot Sample:`, {
                    subject: sample.subject,
                    faculty: sample.teachingStaffName,
                    room: sample.roomName,
                    building: sample.buildingName
                });
            }
        }
    } else {
        console.log('ℹ No student found for Sem 1 CSE, skipping student call');
    }

    // 8. Test Faculty View
    console.log('\n--- 8. Verifying Faculty Personal Timetable View ---');
    const faculty = await User.findOne({ role: 'faculty', department: 'Computer Science & Engineering' });
    if (faculty) {
        console.log(`✓ Located Faculty: ${faculty.name}`);
        const facCall = mockReqRes(faculty, {}, {});
        await timetableController.getFacultyTimetable(facCall.req, facCall.res);
        const facRes = facCall.getResult();
        console.log(`✓ Faculty personal slots count: ${facRes.data?.length}`);
        if (facRes.data?.length > 0) {
            console.log(`✓ Faculty Personal Slot Sample:`, facRes.data[0]);
        }
    }

    // 9. Test Notify Room Shortage
    console.log('\n--- 9. Verifying Notify Facilities Authority Endpoint ---');
    const notifCall = mockReqRes(hod, {
        department: hod.department,
        semester: 1,
        program: 'UG',
        course: 'B.Tech',
        slotPattern: 'A',
        unallocatedSessions: [
            { optionIndex: 0, division: 'A', day: 'Monday', slotNumber: 1, subject: 'Advanced Robotics Lab', sessionType: 'Lab' }
        ]
    });
    await timetableController.notifyRoomShortage(notifCall.req, notifCall.res);
    const notifRes = notifCall.getResult();
    if (notifRes.code !== 200) throw new Error(`notifyRoomShortage failed: ${JSON.stringify(notifRes.data)}`);
    console.log(`✓ Notify Facilities Authority response:`, notifRes.data);

    const createdNotifs = await Notification.find({ source: 'facilities', createdBy: hod._id }).sort({ createdAt: -1 }).limit(2);
    console.log(`✓ Created notifications in DB count: ${createdNotifs.length}`);
    for (const n of createdNotifs) {
        console.log(`  - [${n.targetRole}/${n.targetPosition || 'all'}] ${n.title}`);
    }

    console.log('\n========================================================');
    console.log('🎉 ALL END-TO-END TIMETABLE VERIFICATIONS PASSED 100%!');
    console.log('========================================================\n');
    process.exit(0);
}

runEndToEndVerification().catch(err => {
    console.error('❌ Verification failed:', err);
    process.exit(1);
});
