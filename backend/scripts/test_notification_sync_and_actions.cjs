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
    console.log('🎯 NOTIFICATION SYNC & ACTION NAVIGATION VERIFICATION');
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

    let pcrNotif = null;
    let calendarNotif = null;

    try {
        const admin = await User.findOne({ role: 'admin' });
        const student = await User.findOne({ role: 'student' });
        assert(admin !== null, 'Found admin user', admin?.email);
        assert(student !== null, 'Found student user', student?.email);

        const adminToken = jwt.sign(
            { id: admin._id, role: admin.role, adminRole: admin.adminRole, permissions: admin.permissions },
            process.env.JWT_SECRET || 'secret123',
            { expiresIn: '1d' }
        );
        const studentToken = jwt.sign(
            { id: student._id, role: student.role },
            process.env.JWT_SECRET || 'secret123',
            { expiresIn: '1d' }
        );

        // 1. Initial Unread Count for Admin
        console.log('\n--- 1. Admin Unread Count & Feed Baseline ---');
        const initialCountRes = await api('/notifications/unread-count', {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        assert(initialCountRes.ok && typeof initialCountRes.data?.count === 'number',
            'Admin unread-count returns valid number', JSON.stringify(initialCountRes.data));
        const baselineCount = initialCountRes.data.count;
        console.log(`  ℹ️  Admin initial unread count: ${baselineCount}`);

        // 2. Create Profile Correction Notification targeting Admin
        console.log('\n--- 2. Create Profile Correction Notification with Action Metadata ---');
        pcrNotif = await Notification.create({
            title: 'Profile Correction Request (PCR-790004)',
            message: `${student.name} requested correction for Phone Number.`,
            targetRole: 'admin',
            source: 'profile_request',
            targetType: 'profile_request',
            targetId: 'PCR-790004',
            actionLabel: 'Review Request',
            createdBy: student._id
        });
        assert(pcrNotif !== null, 'Created PCR notification in MongoDB');

        // Check Admin unread count increased by 1
        const afterPcrCountRes = await api('/notifications/unread-count', {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        assert(afterPcrCountRes.data.count === baselineCount + 1,
            `Admin unread count increased from ${baselineCount} to ${baselineCount + 1}`,
            `Actual: ${afterPcrCountRes.data.count}`);

        // Check Admin feed includes PCR notification with targetType and targetId
        const adminFeedRes = await api('/notifications/admin', {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        const foundPcr = adminFeedRes.data?.find(n => n._id === pcrNotif._id.toString());
        assert(foundPcr !== undefined, 'PCR notification appears in Admin notification feed');
        assert(foundPcr?.targetType === 'profile_request', 'targetType === profile_request preserved');
        assert(foundPcr?.targetId === 'PCR-790004', 'targetId === PCR-790004 preserved');
        assert(foundPcr?.isRead === false, 'Newly created notification isRead === false');

        // 3. Mark PCR notification as Read
        console.log('\n--- 3. Mark As Read State Synchronization ---');
        const markReadRes = await api(`/notifications/${pcrNotif._id}/read`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        assert(markReadRes.ok && markReadRes.data?.isRead === true, 'Mark as read returns isRead: true');

        const afterReadCountRes = await api('/notifications/unread-count', {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        assert(afterReadCountRes.data.count === baselineCount,
            `Admin unread count decreased back to ${baselineCount}`,
            `Actual: ${afterReadCountRes.data.count}`);

        // 4. Mark PCR notification as Unread again
        console.log('\n--- 4. Mark As Unread State Synchronization ---');
        const markUnreadRes = await api(`/notifications/${pcrNotif._id}/unread`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        assert(markUnreadRes.ok && markUnreadRes.data?.isRead === false, 'Mark as unread returns isRead: false');

        const afterUnreadCountRes = await api('/notifications/unread-count', {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        assert(afterUnreadCountRes.data.count === baselineCount + 1,
            `Admin unread count increased back to ${baselineCount + 1}`,
            `Actual: ${afterUnreadCountRes.data.count}`);

        // 5. Create Academic Calendar Notification
        console.log('\n--- 5. Create Academic Calendar Notification ---');
        calendarNotif = await Notification.create({
            title: '📅 New Event Published: Official Academic Calendar for 2026-2027 - Semester I',
            message: 'A new Academic event "Official Academic Calendar" has been published.',
            targetRole: 'all',
            source: 'calendar',
            targetType: 'academic_calendar',
            actionLabel: 'Open Calendar',
            createdBy: admin._id
        });
        assert(calendarNotif !== null, 'Created Academic Calendar notification');

        const adminFeedRes2 = await api('/notifications/admin', {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        const foundCal = adminFeedRes2.data?.find(n => n._id === calendarNotif._id.toString());
        assert(foundCal !== undefined, 'Calendar notification appears in Admin feed');
        assert(foundCal?.targetType === 'academic_calendar', 'Calendar notification has targetType === academic_calendar');

        // 6. Test Mark All As Read
        console.log('\n--- 6. Mark All As Read ---');
        const markAllRes = await api('/notifications/mark-all-read', {
            method: 'PUT',
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        assert(markAllRes.ok, 'PUT /mark-all-read returns 200 OK');

        const allReadCountRes = await api('/notifications/unread-count', {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        assert(allReadCountRes.data.count === 0, 'Unread count is 0 after mark-all-read');

        // 7. Cleanup
        console.log('\n--- 7. Cleanup Test Notifications ---');
        await Notification.findByIdAndDelete(pcrNotif._id);
        await Notification.findByIdAndDelete(calendarNotif._id);
        console.log('  🧹 Cleaned up test notifications');

    } catch (err) {
        console.error('Test execution failed:', err);
    } finally {
        await mongoose.disconnect();
    }

    console.log('\n================================================================');
    console.log(`RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log('================================================================\n');
}

run();
