const mongoose = require('mongoose');
const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const Notification = require('../models/Notification');

const API_BASE = 'http://[::1]:5001/api';

async function api(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const res = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {})
        },
        body: options.body ? JSON.stringify(options.body) : undefined
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, ok: res.ok, data };
}

async function run() {
    console.log('================================================================');
    console.log('🔔 UNIHub — UNIFIED NOTIFICATIONS SYSTEM END-TO-END VERIFICATION');
    console.log('================================================================\n');

    await mongoose.connect(process.env.MONGO_URI);

    let passed = 0;
    let failed = 0;
    const assert = (cond, name, detail = '') => {
        if (cond) {
            console.log(`  ✅ PASS: ${name}`);
            passed++;
        } else {
            console.error(`  ❌ FAIL: ${name} — ${detail}`);
            failed++;
        }
    };

    let testNotif = null;

    try {
        // 1. Fetch Users
        console.log('--- 1. Fetch Test Users & Generate Tokens ---');
        const student = await User.findOne({ role: 'student' });
        const faculty = await User.findOne({ role: 'faculty' });
        const staff = await User.findOne({ role: 'staff' });
        const admin = await User.findOne({ role: 'admin' });

        assert(student !== null, 'Found student user', student?.email);
        assert(faculty !== null, 'Found faculty user', faculty?.email);
        assert(staff !== null, 'Found staff user', staff?.email);
        assert(admin !== null, 'Found admin user', admin?.email);

        const makeToken = (u) => jwt.sign(
            { id: u._id, role: u.role, facultyPosition: u.facultyPosition, staffPosition: u.staffPosition, adminRole: u.adminRole },
            process.env.JWT_SECRET || 'fallback_secret',
            { expiresIn: '1d' }
        );

        const sToken = makeToken(student);
        const fToken = makeToken(faculty);
        const stToken = makeToken(staff);
        const aToken = makeToken(admin);

        const sHeaders = { Authorization: `Bearer ${sToken}` };
        const fHeaders = { Authorization: `Bearer ${fToken}` };
        const stHeaders = { Authorization: `Bearer ${stToken}` };
        const aHeaders = { Authorization: `Bearer ${aToken}` };

        // 2. Test unread-count endpoint for all roles
        console.log('\n--- 2. Unread Count Endpoint ---');
        const [sCountRes, fCountRes, stCountRes] = await Promise.all([
            api('/notifications/unread-count', { headers: sHeaders }),
            api('/notifications/unread-count', { headers: fHeaders }),
            api('/notifications/unread-count', { headers: stHeaders })
        ]);

        assert(sCountRes.ok && typeof sCountRes.data.count === 'number', 'Student unread-count returns valid number', `count: ${sCountRes.data?.count}`);
        assert(fCountRes.ok && typeof fCountRes.data.count === 'number', 'Faculty unread-count returns valid number', `count: ${fCountRes.data?.count}`);
        assert(stCountRes.ok && typeof stCountRes.data.count === 'number', 'Staff unread-count returns valid number', `count: ${stCountRes.data?.count}`);

        // 3. Test feed retrieval and computed isRead property
        console.log('\n--- 3. Role-scoped Feed Retrieval with computed isRead ---');
        const sFeedRes = await api('/notifications/student', { headers: sHeaders });
        assert(sFeedRes.ok && Array.isArray(sFeedRes.data), 'Student feed returns array of notifications');
        if (sFeedRes.data.length > 0) {
            const sample = sFeedRes.data[0];
            assert(typeof sample.isRead === 'boolean', 'Feed notification has boolean isRead field', `isRead: ${sample.isRead}`);
        }

        // 4. Create a dedicated test notification visible to all students
        console.log('\n--- 4. Create Notification & Verify Real-time Visibility ---');
        testNotif = await Notification.create({
            title: 'Automated E2E Test Notification',
            message: 'Testing unified read/unread, delete, and badge sync across UniHub dashboards.',
            targetRole: 'student',
            source: 'general',
            createdBy: admin._id,
            readBy: [],
            dismissedBy: []
        });
        assert(testNotif !== null, 'Created test notification in database', testNotif._id.toString());

        // Check student feed contains test notification
        const sFeedAfterCreate = await api('/notifications/student', { headers: sHeaders });
        const foundNotif = sFeedAfterCreate.data.find(n => n._id === testNotif._id.toString());
        assert(foundNotif !== undefined, 'Test notification appears in student feed');
        assert(foundNotif?.isRead === false, 'Newly created notification has isRead === false');

        // Check unread count reflects the new unread notification
        const countAfterCreate = await api('/notifications/unread-count', { headers: sHeaders });
        assert(countAfterCreate.data.count >= 1, 'Student unread count >= 1 after new notification');

        // 5. Test Mark as Read
        console.log('\n--- 5. Mark as Read ---');
        const markReadRes = await api(`/notifications/${testNotif._id}/read`, { method: 'PUT', headers: sHeaders });
        assert(markReadRes.ok && markReadRes.data.isRead === true, 'PUT /:id/read returns success with isRead === true');

        // Verify DB persistence of readBy
        const dbNotifAfterRead = await Notification.findById(testNotif._id);
        const isReadInDb = dbNotifAfterRead.readBy.some(id => id.toString() === student._id.toString());
        assert(isReadInDb === true, 'Student ID successfully added to readBy in MongoDB');

        // Verify feed returns isRead === true
        const sFeedAfterRead = await api('/notifications/student', { headers: sHeaders });
        const notifAfterRead = sFeedAfterRead.data.find(n => n._id === testNotif._id.toString());
        assert(notifAfterRead?.isRead === true, 'Student feed returns isRead: true for read notification');

        // Verify unread count decremented
        const countAfterRead = await api('/notifications/unread-count', { headers: sHeaders });
        assert(countAfterRead.data.count === countAfterCreate.data.count - 1, 'Student unread count decreased by 1');

        // 6. Test Mark as Unread
        console.log('\n--- 6. Mark as Unread ---');
        const markUnreadRes = await api(`/notifications/${testNotif._id}/unread`, { method: 'PUT', headers: sHeaders });
        assert(markUnreadRes.ok && markUnreadRes.data.isRead === false, 'PUT /:id/unread returns success with isRead === false');

        // Verify DB persistence of removal from readBy
        const dbNotifAfterUnread = await Notification.findById(testNotif._id);
        const isStillReadInDb = dbNotifAfterUnread.readBy.some(id => id.toString() === student._id.toString());
        assert(isStillReadInDb === false, 'Student ID successfully removed from readBy in MongoDB');

        // Verify feed returns isRead === false
        const sFeedAfterUnread = await api('/notifications/student', { headers: sHeaders });
        const notifAfterUnread = sFeedAfterUnread.data.find(n => n._id === testNotif._id.toString());
        assert(notifAfterUnread?.isRead === false, 'Student feed returns isRead: false for unread notification');

        // 7. Test Mark All as Read
        console.log('\n--- 7. Mark All as Read ---');
        const markAllRes = await api('/notifications/mark-all-read', { method: 'PUT', headers: sHeaders });
        assert(markAllRes.ok, 'PUT /mark-all-read returns 200 OK', markAllRes.data.message);

        const countAfterMarkAll = await api('/notifications/unread-count', { headers: sHeaders });
        assert(countAfterMarkAll.data.count === 0, 'Unread count is 0 after mark-all-read');

        const sFeedAfterMarkAll = await api('/notifications/student', { headers: sHeaders });
        const allRead = sFeedAfterMarkAll.data.every(n => n.isRead === true);
        assert(allRead === true, 'Every notification in student feed is now marked isRead === true');

        // 8. Test Single Notification Dismiss (Delete for User)
        console.log('\n--- 8. Single Notification Dismiss (Soft Delete for User) ---');
        const dismissRes = await api(`/notifications/${testNotif._id}/dismiss`, { method: 'PUT', headers: sHeaders });
        assert(dismissRes.ok, 'PUT /:id/dismiss returns 200 OK');

        // Verify DB has student in dismissedBy
        const dbNotifAfterDismiss = await Notification.findById(testNotif._id);
        const isDismissedInDb = dbNotifAfterDismiss.dismissedBy.some(id => id.toString() === student._id.toString());
        assert(isDismissedInDb === true, 'Student ID added to dismissedBy in MongoDB');

        // Verify notification is excluded from student's feed
        const sFeedAfterDismiss = await api('/notifications/student', { headers: sHeaders });
        const dismissedFound = sFeedAfterDismiss.data.find(n => n._id === testNotif._id.toString());
        assert(dismissedFound === undefined, 'Dismissed notification no longer appears in student feed');

        // 9. Cross-User Isolation Check
        console.log('\n--- 9. Cross-User Isolation Verification ---');
        // Another student should not have this notification dismissed
        const otherStudent = await User.findOne({ role: 'student', _id: { $ne: student._id } });
        if (otherStudent) {
            const osToken = makeToken(otherStudent);
            const osHeaders = { Authorization: `Bearer ${osToken}` };
            const osFeed = await api('/notifications/student', { headers: osHeaders });
            const osNotif = osFeed.data.find(n => n._id === testNotif._id.toString());
            assert(osNotif !== undefined, "Other student still sees the notification (not dismissed for other users)");
        } else {
            console.log('  ℹ️ Single student in DB, skipping multi-student isolation test');
        }

    } catch (err) {
        console.error('Unhandled error during test run:', err);
        failed++;
    } finally {
        // Cleanup test notification
        if (testNotif) {
            await Notification.deleteOne({ _id: testNotif._id });
            console.log('\n🧹 Cleaned up test notification');
        }
        await mongoose.disconnect();
    }

    console.log('\n================================================================');
    console.log(`RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log('================================================================\n');

    process.exit(failed > 0 ? 1 : 0);
}

run();
