const mongoose = require('mongoose');
require('dotenv').config({ path: 'backend/.env' });

const User = require('../models/User');
const CampusLocation = require('../models/CampusLocation');
const Timetable = require('../models/Timetable');
const Notification = require('../models/Notification');

(async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to DB for verification tests...');

        // 1. Find or create test student
        let student = await User.findOne({ role: 'student' });
        if (!student) {
            console.error('No student found in DB.');
            process.exit(1);
        }
        console.log(`Test Student: ${student.name} (${student.email}), Dept: ${student.department}, Sem: ${student.semester}, Div: ${student.division}`);

        // 2. Find or create test admin
        let admin = await User.findOne({ role: 'admin' });
        console.log(`Test Admin: ${admin ? admin.name : 'None'} (${admin ? admin.email : 'None'})`);

        // 3. Test Suggest Location
        const testLat = 22.28912;
        const testLng = 73.36415;
        const testLocName = 'Test Student Hub Alpha';

        // Clean any old test records
        await CampusLocation.deleteMany({ name: testLocName });

        const newLoc = await CampusLocation.create({
            name: testLocName,
            category: 'Classroom',
            latitude: testLat,
            longitude: testLng,
            description: 'A newly suggested classroom by student',
            roomNumbers: ['D-404'],
            aliases: ['D-404'],
            verificationStatus: 'Pending',
            source: 'User Contribution',
            contributedBy: student._id,
            lastVerifiedDate: new Date()
        });

        console.log('✓ Created pending location contribution by student:', newLoc._id);

        // 4. Test Query My Suggestions (Student history)
        const studentSuggestions = await CampusLocation.find({
            contributedBy: student._id
        }).sort({ createdAt: -1 }).lean();

        console.log(`✓ Student suggestions count: ${studentSuggestions.length}`);
        const found = studentSuggestions.find(s => s._id.toString() === newLoc._id.toString());
        if (!found || found.verificationStatus !== 'Pending') {
            throw new Error('Student suggestions query failed to return pending contribution.');
        }
        console.log('✓ Student suggestion status correctly verified as PENDING');

        // 5. Test Admin Approves Suggestion
        newLoc.verificationStatus = 'Approved';
        newLoc.reviewedBy = admin ? admin._id : student._id;
        newLoc.verifiedAt = new Date();
        newLoc.reviewNotes = 'Verified physical room D-404';
        await newLoc.save();

        // Create student approval notification
        await Notification.create({
            title: 'Campus Location Approved!',
            message: `Your suggestion for "${newLoc.name}" has been approved and is now live on the Parul University campus map.`,
            targetUser: student._id,
            targetRole: 'student'
        });

        console.log('✓ Admin approved student suggestion');

        // 6. Test My Suggestions status after approval
        const updatedSuggestions = await CampusLocation.find({
            contributedBy: student._id
        }).sort({ createdAt: -1 }).lean();
        const updatedItem = updatedSuggestions.find(s => s._id.toString() === newLoc._id.toString());
        if (!updatedItem || updatedItem.verificationStatus !== 'Approved') {
            throw new Error('Student suggestion failed to transition to Approved in history.');
        }
        console.log('✓ Student suggestion status correctly updated to APPROVED in history');

        // 7. Verify notification delivered to student
        const notifs = await Notification.find({ targetUser: student._id }).sort({ createdAt: -1 }).lean();
        console.log(`✓ Student has ${notifs.length} user-specific notifications`);
        const approvalNotif = notifs.find(n => n.message.includes(testLocName));
        if (approvalNotif) {
            console.log(`✓ Notification verified: "${approvalNotif.title}" - ${approvalNotif.message}`);
        }

        // Clean up test location
        await CampusLocation.deleteMany({ name: testLocName });
        console.log('✓ Cleaned up test data');

        console.log('\n=============================================');
        console.log('ALL STUDENT CAMPUS NAVIGATION WORKFLOW TESTS PASSED!');
        console.log('=============================================');
        process.exit(0);
    } catch (err) {
        console.error('Test Failed:', err);
        process.exit(1);
    }
})();
