const mongoose = require('mongoose');
const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const Notification = require('../models/Notification');
const TransportRoute = require('../models/TransportRoute');
const TransportRegistration = require('../models/TransportRegistration');

const API_BASE = 'http://localhost:5001/api';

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
    console.log('🧪 UNIHub — LIBRARIAN TRANSPORT REQUEST END-TO-END BACKEND TEST');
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

    try {
        // 1. Users
        const librarian = await User.findOne({ email: '20041040001@university.edu' });
        const tm = await User.findOne({ staffPosition: 'Transport Manager' });
        assert(librarian !== null, 'Librarian user exists', librarian?.name);
        assert(tm !== null, 'Transport Manager user exists', tm?.name);

        const libToken = jwt.sign(
            { id: librarian._id, role: librarian.role, staffPosition: librarian.staffPosition },
            process.env.JWT_SECRET || 'fallback_secret',
            { expiresIn: '1d' }
        );
        const tmToken = jwt.sign(
            { id: tm._id, role: tm.role, staffPosition: tm.staffPosition },
            process.env.JWT_SECRET || 'fallback_secret',
            { expiresIn: '1d' }
        );

        const libHeaders = { Authorization: `Bearer ${libToken}` };
        const tmHeaders = { Authorization: `Bearer ${tmToken}` };

        // 2. Security & Permissions check
        console.log('\n--- 2. Permissions Enforcement for Librarian ---');
        const vehRes = await api('/transport/vehicles', { headers: libHeaders });
        assert(vehRes.status === 403, 'Librarian blocked from GET /transport/vehicles (403 Forbidden)', `got ${vehRes.status}`);

        const routesMgrRes = await api('/transport/routes', { headers: libHeaders });
        assert(routesMgrRes.status === 403, 'Librarian blocked from GET /transport/routes (403 Forbidden)', `got ${routesMgrRes.status}`);

        const regQueueRes = await api('/transport/registrations', { headers: libHeaders });
        assert(regQueueRes.status === 403, 'Librarian blocked from GET /transport/registrations manager queue (403 Forbidden)', `got ${regQueueRes.status}`);

        // 3. Public Routes & My Registrations
        console.log('\n--- 3. Public Routes & Registrations for Librarian ---');
        const pubRoutesRes = await api('/transport/public/routes', { headers: libHeaders });
        assert(pubRoutesRes.status === 200, 'Librarian can read public active routes', `count: ${pubRoutesRes.data?.length}`);
        assert(Array.isArray(pubRoutesRes.data) && pubRoutesRes.data.length > 0, 'Active routes returned to Librarian');

        const testRoute = pubRoutesRes.data.find(r => r.routeNumber === 'R-02') || pubRoutesRes.data[0];
        console.log(`Using Route for test: ${testRoute.routeNumber} (${testRoute.origin} -> ${testRoute.destination})`);

        // Clean any existing registration for this test route so it can be submitted
        await TransportRegistration.deleteMany({ user: librarian._id, route: testRoute._id });

        // 4. Submit Transport Request as Librarian
        console.log('\n--- 4. Librarian Submits Transport Request ---');
        const submitRes = await api('/transport/registrations', {
            method: 'POST',
            headers: libHeaders,
            body: {
                route: testRoute._id,
                stop: testRoute.stops?.[0]?.name || testRoute.origin,
                pickupTime: '08:15',
                academicYear: '2026-2027'
            }
        });
        assert(submitRes.status === 201, 'Librarian successfully created transport request (201 Created)', JSON.stringify(submitRes.data));
        const createdRegId = submitRes.data?._id;

        // 5. Notification for Transport Manager
        console.log('\n--- 5. Transport Manager Notification Check ---');
        const tmNotif = await Notification.findOne({
            targetRole: 'staff',
            targetPosition: 'Transport Manager',
            source: 'transport',
            title: 'New Transport Request'
        }).sort({ createdAt: -1 });
        assert(tmNotif !== null, 'Notification created for Transport Manager');
        assert(tmNotif.message.includes('Pooja Shah') && tmNotif.message.toLowerCase().includes('librarian'), 'Notification includes Librarian details');

        // 6. Transport Manager Queue and Review
        console.log('\n--- 6. Transport Manager Processes Request ---');
        const mgrQueue = await api('/transport/registrations', { headers: tmHeaders });
        assert(mgrQueue.status === 200, 'Transport Manager fetches registrations queue');
        const foundInQueue = (mgrQueue.data || []).find(r => r._id === createdRegId);
        assert(foundInQueue !== undefined, 'Librarian request found in Transport Manager queue');
        assert(foundInQueue?.user?.staffPosition === 'Librarian', 'User staffPosition Librarian populated');

        // Approve
        const approveRes = await api(`/transport/registrations/${createdRegId}`, {
            method: 'PATCH',
            headers: tmHeaders,
            body: {
                status: 'Approved',
                reviewNote: 'Allocated seat for Library Staff duty route.'
            }
        });
        assert(approveRes.status === 200, 'Transport Manager approved request');

        // 7. Librarian sees updated status
        console.log('\n--- 7. Librarian Status Verification ---');
        const libMyRegs = await api('/transport/public/registrations', { headers: libHeaders });
        assert(libMyRegs.status === 200, 'Librarian fetches own registrations');
        const approvedReg = (libMyRegs.data || []).find(r => r._id === createdRegId);
        assert(approvedReg !== undefined, 'Approved registration found in Librarian list');
        assert(approvedReg.status === 'Approved', 'Status is Approved');
        assert(approvedReg.reviewNote === 'Allocated seat for Library Staff duty route.', 'Review note present');

        // 8. Librarian Notification
        console.log('\n--- 8. Librarian Notification Check ---');
        const libNotif = await Notification.findOne({
            targetUser: librarian._id,
            source: 'transport'
        }).sort({ createdAt: -1 });
        assert(libNotif !== null, 'Notification created for Librarian');
        assert(libNotif.title === 'Transport Registration Approved', 'Notification indicates Approved status');

        // 9. Cancellation Policy Check
        console.log('\n--- 9. Cancellation Policy Check ---');
        // Cannot cancel already Approved request
        const cancelApprovedRes = await api(`/transport/public/registrations/${createdRegId}/cancel`, {
            method: 'POST',
            headers: libHeaders
        });
        assert(cancelApprovedRes.status === 400, 'Policy correctly prevents cancelling an Approved request (400 Bad Request)');

        // Submit another request on route R-01 to test pending cancellation
        const route1 = pubRoutesRes.data.find(r => r.routeNumber === 'R-01');
        if (route1) {
            await TransportRegistration.deleteMany({ user: librarian._id, route: route1._id });
            const submitPending = await api('/transport/registrations', {
                method: 'POST',
                headers: libHeaders,
                body: {
                    route: route1._id,
                    stop: route1.stops?.[0]?.name || route1.origin,
                    pickupTime: '07:30',
                    academicYear: '2026-2027'
                }
            });
            assert(submitPending.status === 201, 'Submitted pending test request on R-01');
            const pendingId = submitPending.data?._id;

            const cancelPendingRes = await api(`/transport/public/registrations/${pendingId}/cancel`, {
                method: 'POST',
                headers: libHeaders
            });
            assert(cancelPendingRes.status === 200, 'Pending request successfully cancelled by requester');
            const cancelledReg = await TransportRegistration.findById(pendingId);
            assert(cancelledReg?.status === 'Cancelled', 'Registration record status is Cancelled in DB');
        }

    } finally {
        await mongoose.disconnect();
    }

    console.log('\n================================================================');
    console.log(`TOTAL PASSED: ${passed} | FAILED: ${failed}`);
    console.log('================================================================');
    if (failed > 0) process.exit(1);
}

run().catch(err => {
    console.error('Test execution error:', err);
    process.exit(1);
});
